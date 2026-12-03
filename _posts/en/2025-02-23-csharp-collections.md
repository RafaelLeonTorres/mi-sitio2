---
title: "C# collections: choosing by cost and concurrency"
seo_title: "C# collections: cost and concurrency"
description: "What each operation costs in List, Dictionary, HashSet, and concurrent collections, when to use Channel or FrozenDictionary, and an N+1 fixed."
lang: en
locale: en_US
ref: colecciones-csharp
date: 2025-02-23 10:20:00 -0600
permalink: /en/blog/csharp-collections/
last_modified_at: 2026-12-03 10:00:00 -0600
image: /assets/img/og-en.png
tags: [C#, .NET, Performance]
---

You choose a collection by the operations you will run most often, not by habit. `List<T>` is an excellent default, but searching it inside a loop can turn a process that takes seconds into one that takes minutes. This post summarizes what each operation costs, when a different structure pays off, and what recent versions added, up to .NET 11.

## What each operation costs

| Collection | Find | Add | Remove | Use it for |
|---|---|---|---|---|
| `List<T>` | O(n) by value, O(1) by index | Amortized O(1) at the end | O(n) | Sequences you walk through entirely |
| `Dictionary<TKey, TValue>` | Average O(1) by key | Average O(1) | Average O(1) | Lookups by key |
| `HashSet<T>` | Average O(1) | Average O(1) | Average O(1) | Membership and duplicates |
| `SortedDictionary<TKey, TValue>` | O(log n) | O(log n) | O(log n) | Keys that must stay sorted |
| `OrderedDictionary<TKey, TValue>` | Average O(1) by key and by index | O(1) at the end | O(n) | Keys in the order they arrived |
| `Queue<T>` / `Stack<T>` | — | O(1) | O(1) | FIFO / LIFO processing |
| `PriorityQueue<TElement, TPriority>` | O(1) for the top item | O(log n) | O(log n) | Processing by priority |

The "average O(1)" of dictionaries depends on a good `GetHashCode`. With string keys, always set the comparer (`StringComparer.Ordinal` or `OrdinalIgnoreCase`) instead of relying on the default.

`OrderedDictionary<TKey, TValue>` arrived in .NET 9 as the generic version of the old `OrderedDictionary`: it looks up by key like any dictionary and also keeps insertion order, which `Dictionary` doesn't promise. It fits the steps of a process or the columns of a report:

```csharp
var steps = new OrderedDictionary<string, TimeSpan>(StringComparer.Ordinal)
{
    ["Download"] = TimeSpan.FromSeconds(4),
    ["Validate"] = TimeSpan.FromSeconds(1),
    ["Load"] = TimeSpan.FromSeconds(9),
};

steps["Validate"] = TimeSpan.FromSeconds(2);      // updating keeps the order
Console.WriteLine(string.Join(" → ", steps.Keys)); // Download → Validate → Load
Console.WriteLine(steps.IndexOf("Load"));          // 2
```

## A real case: an N+1 solved with a dictionary

A report walks through thousands of inventory movements and, for each one, queries its stock record. It works in development with 50 rows and takes minutes in production.

```csharp
// Before: one query per movement (N+1)
foreach (var movement in movements)
{
    var stock = await db.Stock
        .FirstOrDefaultAsync(s => s.Id == movement.StockId, ct);

    rows.Add(new ReportRow(movement, stock));
}
```

The fix is to load what you need at once and look it up in memory:

```csharp
// After: a single query and O(1) lookups in memory
var ids = movements.Select(m => m.StockId).Distinct().ToList();

var stockById = await db.Stock
    .AsNoTracking()
    .Where(s => ids.Contains(s.Id))
    .ToDictionaryAsync(s => s.Id, ct);

foreach (var movement in movements)
{
    stockById.TryGetValue(movement.StockId, out var stock);
    rows.Add(new ReportRow(movement, stock));
}
```

EF Core translates `ids.Contains(...)` into a single parameterized query (depending on the version, with `OPENJSON` or a list of parameters). Even so, if the list grows to tens of thousands of ids, process it in batches to avoid huge queries.

## HashSet: membership and duplicates

When validating a bulk upload, finding repeated keys with `List.Contains` is O(n²). `HashSet<T>.Add` returns `false` if the item already existed, so the check takes a single pass:

```csharp
HashSet<string> keys = [with(StringComparer.OrdinalIgnoreCase)];

foreach (var row in excelRows)
{
    if (!keys.Add(row.Key))
        errors.Add($"Row {row.Number}: the key {row.Key} is duplicated.");
}
```

The first line uses something new in C# 15: with `with(...)` at the start, a collection expression passes arguments to the constructor, so the comparer no longer forces you out of the short syntax. The same goes for capacity: `List<ReportRow> rows = [with(capacity: movements.Count)];`.

## Counting and summing without building the dictionary by hand

Many dictionaries exist only to count or sum by key. Since .NET 9, LINQ has `CountBy` and `AggregateBy`, which do it in a single pass and without `GroupBy`'s groups, which keep every element of each key in memory:

```csharp
foreach (var (type, count) in movements.CountBy(m => m.Type))
    Console.WriteLine($"{type}: {count}");   // In: 1, Out: 2, Adjustment: 1

var balances = movements.AggregateBy(m => m.Code, 0m, (balance, m) => balance + m.Quantity);
```

And if you need the row number while iterating, `Index()` gives it to you without a separate counter: `foreach (var (number, row) in rows.Index())`.

## Queues, stacks, and priorities

`Queue<T>` processes items in arrival order and `Stack<T>` in reverse order (handy for undo or depth-first traversals). When the order depends on a priority, use `PriorityQueue<TElement, TPriority>`: it serves the lowest priority value first.

```csharp
var pending = new PriorityQueue<string, int>();
pending.Enqueue("Monthly report", 3);
pending.Enqueue("Urgent prescription", 1);
pending.Enqueue("Nightly backup", 5);

while (pending.TryDequeue(out var task, out var priority))
    Console.WriteLine($"{priority}: {task}"); // 1, 3, 5
```

## Concurrency: pick the tool first, then the collection

**`ConcurrentDictionary`** works for caches shared across threads. Careful: the `GetOrAdd` factory can run more than once if two threads request the same key at the same time. If creating the value is expensive, wrap it in `Lazy<T>`:

```csharp
private readonly ConcurrentDictionary<string, Lazy<Task<Rate>>> _rates = new();

public Task<Rate> GetRateAsync(string key) =>
    _rates.GetOrAdd(key, k => new Lazy<Task<Rate>>(() => LoadRateAsync(k))).Value;
```

If the task fails, the `Lazy` holding the exception stays in the cache; remove it with `TryRemove` to allow another attempt.

**`Channel<T>`** is the modern option for producer-consumer scenarios. With a bounded capacity, the producer waits when the consumer falls behind instead of filling up memory:

```csharp
var channel = Channel.CreateBounded<Order>(new BoundedChannelOptions(100)
{
    FullMode = BoundedChannelFullMode.Wait
});

// Producer
await channel.Writer.WriteAsync(order, ct);

// Consumer
await foreach (var next in channel.Reader.ReadAllAsync(ct))
{
    await processor.ProcessAsync(next, ct);
}
```

One warning: when contention is low, a plain `Dictionary` guarded by a `lock` is usually simpler and faster. Concurrent collections are not something to use "just in case." Since .NET 9, the lock has its own type, `System.Threading.Lock`, which is more efficient than locking on an `object`, and the `lock` statement recognizes it with the same syntax:

```csharp
private readonly Lock _gate = new();
private readonly Dictionary<string, int> _counts = new(StringComparer.Ordinal);

public void Record(string key)
{
    lock (_gate)
    {
        ref var count = ref CollectionsMarshal.GetValueRefOrAddDefault(_counts, key, out _);
        count++;
    }
}
```

`CollectionsMarshal.GetValueRefOrAddDefault` returns a reference to the value (creating it if it didn't exist), so the increment does a single lookup instead of two. The reference stops being valid as soon as the dictionary changes, so use it right away.

## Immutable and frozen collections

For catalogs built once and read millions of times, `FrozenDictionary` and `FrozenSet` (since .NET 8) optimize reads in exchange for slower creation:

```csharp
private static readonly FrozenDictionary<string, string> States =
    new Dictionary<string, string>
    {
        ["GT"] = "Guanajuato",
        ["JC"] = "Jalisco",
        ["DF"] = "Mexico City",
    }.ToFrozenDictionary(StringComparer.OrdinalIgnoreCase);
```

To share state that must not change between components, `ImmutableArray<T>` and `ImmutableDictionary<TKey, TValue>` guarantee nobody modifies it by accident.

## Looking up without creating strings

When reading a large file, every `Substring` you take to look up a key creates a string that is thrown away right after. Since .NET 9, a dictionary with `string` keys accepts lookups with `ReadOnlySpan<char>`, which points to a slice of the text without copying it:

```csharp
var prices = new Dictionary<string, decimal>(StringComparer.OrdinalIgnoreCase)
{
    ["010.000.0104"] = 35.50m,
};
var byText = prices.GetAlternateLookup<ReadOnlySpan<char>>();

ReadOnlySpan<char> line = "010.000.0104,2";
if (byText.TryGetValue(line[..line.IndexOf(',')], out var price))
    Console.WriteLine(price); // 35.50
```

It works with .NET's string comparers; a custom one would have to implement `IAlternateEqualityComparer`. `HashSet<string>` and `ConcurrentDictionary` have the same method.

## Exposing collections without losing control

- Return `IReadOnlyList<T>` or `IReadOnlyCollection<T>` instead of `List<T>`: callers can read but can't add or remove.
- If you know the final size, reserve the capacity: `new List<ReportRow>(movements.Count)` (or `[with(capacity: movements.Count)]`) avoids reallocations.
- Don't materialize a whole query with `ToList()` just to filter it in memory afterward; filter in the query.

## Common mistakes

- `List.Contains` or `Any` inside a loop: O(n²) that nobody notices in development.
- Modifying a collection while iterating it with `foreach` (`InvalidOperationException`).
- String-keyed dictionaries without an explicit comparer.
- Using `ConcurrentDictionary` where there is no real concurrency.
- Counting with `GroupBy(...).Select(g => g.Count())`: `CountBy` gives the same result without keeping each group's elements.
- Looking up the same key twice (`ContainsKey` and then the indexer) when `TryGetValue` is enough.

## Summary

| If you need to… | Use |
|---|---|
| Iterate in order and access by index | `List<T>` |
| Look up by key | `Dictionary<TKey, TValue>` |
| Look up by key and keep arrival order | `OrderedDictionary<TKey, TValue>` |
| Count or sum by key | `CountBy` and `AggregateBy` |
| Check whether something already exists | `HashSet<T>` |
| Process by priority | `PriorityQueue<TElement, TPriority>` |
| Produce and consume across threads | `Channel<T>` |
| Share a cache across threads | `ConcurrentDictionary` (with `Lazy<T>` if values are expensive) |
| Read a static catalog very often | `FrozenDictionary<TKey, TValue>` |
