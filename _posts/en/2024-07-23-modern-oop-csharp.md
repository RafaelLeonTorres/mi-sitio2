---
title: "Modern OOP in C#: real encapsulation, composition, and pattern matching"
seo_title: "Modern OOP in C#: encapsulation, composition"
description: "The four pillars of OOP in production code: classes that protect their rules, composition over inheritance, records, and pattern matching."
lang: en
locale: en_US
ref: poo-csharp-moderno
date: 2024-07-23 18:10:00 -0600
permalink: /en/blog/modern-oop-csharp/
last_modified_at: 2026-12-03 10:00:00 -0600
image: /assets/img/og-en.png
tags: [C#, OOP, Design]
---

Encapsulation, abstraction, inheritance, and polymorphism are the starting point. In production code, something else matters: classes that protect their rules, and business changes that touch few files. This post revisits each pillar with C# 15 and .NET 11 examples.

## Encapsulation: protect rules, not just fields

Encapsulation is not adding `get; set;` to everything. This class compiles, but anyone can leave it in an invalid state:

```csharp
public class Prescription
{
    public string Number { get; set; } = "";
    public DateOnly ValidUntil { get; set; }
    public List<PrescriptionLine> Lines { get; set; } = new();
}
```

Nothing prevents an expiration date before the issue date, a repeated medication, or replacing the whole list from outside. The encapsulated version validates on construction and only allows changes that respect the rules:

```csharp
public sealed class Prescription
{
    private readonly List<PrescriptionLine> _lines = [];

    public Prescription(string number, DateOnly issuedOn, int validDays)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(number);
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(validDays);

        Number = number;
        IssuedOn = issuedOn;
        ValidUntil = issuedOn.AddDays(validDays);
    }

    public string Number { get; }
    public DateOnly IssuedOn { get; }
    public DateOnly ValidUntil { get; }
    public IReadOnlyList<PrescriptionLine> Lines => _lines;

    public bool IsValidOn(DateOnly today) => today <= ValidUntil;

    public void AddMedication(string code, int units)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(units);

        if (_lines.Any(l => l.Code == code))
            throw new InvalidOperationException($"Medication {code} is already in the prescription.");

        _lines.Add(new PrescriptionLine(code, units));
    }
}

public sealed record PrescriptionLine(string Code, int Units);
```

The rule "a medication can't be repeated" lives in one place. If it changes tomorrow, you change one method, not every screen that adds medications.

When the rule belongs to a single property, you don't need a method. Since C# 14, the `field` keyword refers to the field the compiler generates for the property, so you can validate in the `set` without declaring it by hand:

```csharp
public sealed class Medication
{
    public required string Code { get; init; }

    public int Stock
    {
        get;
        set
        {
            ArgumentOutOfRangeException.ThrowIfNegative(value);
            field = value;
        }
    }
}
```

`required` forces you to give the code when creating the object (`new Medication { Code = "010.000.0104" }`), and `init` prevents changing it afterwards. The stock does change, but never to a negative number.

## Value objects: one type per concept

`AddMedication(string code, int units)` accepts any text as a code: an empty string, a prescription number pasted by mistake, or the same code with an extra space, which the duplicate rule no longer recognizes. When a domain concept has rules, it deserves its own type:

```csharp
public sealed record MedicationCode
{
    public MedicationCode(string value)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(value);
        Value = value.Trim().ToUpperInvariant();
    }

    public string Value { get; }

    public override string ToString() => Value;
}

public sealed record PrescriptionLine(MedicationCode Code, int Units);
```

With `AddMedication(MedicationCode code, int units)` there is no way to pass unvalidated text, and since the record compares by value, `" 010.000.0104"` and `"010.000.0104"` are the same code for the duplicate rule. You also can't swap two arguments that used to be `string`. It's the idea behind [Homoclave]({{ '/en/blog/how-homoclave-works/' | relative_url }}), my library for Mexico's CURP and RFC: a `Curp` only exists if it's valid, so the rest of the program doesn't have to check it again.

## Abstraction: depend on what something does

Abstraction means exposing what matters and hiding the how. A classic case is the current date: if the code calls `DateTime.Now`, you can't test what happens on the day a prescription expires. Since .NET 8 there is `TimeProvider`, an injectable clock abstraction:

```csharp
public sealed class DispensingService(TimeProvider clock)
{
    public bool CanDispense(Prescription prescription)
    {
        var today = DateOnly.FromDateTime(clock.GetLocalNow().DateTime);
        return prescription.IsValidOn(today);
    }
}
```

In production you register `TimeProvider.System`; in tests you use `FakeTimeProvider` (from the `Microsoft.Extensions.TimeProvider.Testing` package) and set whatever date you need.

## Inheritance and composition

Inheritance fits "is a" relationships with shared rules, but deep hierarchies become fragile: a change in the base class breaks every child. When what varies is a behavior, composition is usually better. For example, pricing rules that combine:

```csharp
public interface IPriceRule
{
    decimal Apply(decimal price);
}

public sealed class PercentageDiscount(decimal percentage) : IPriceRule
{
    public decimal Apply(decimal price) => price * (1 - percentage / 100m);
}

public sealed class MinimumPrice(decimal minimum) : IPriceRule
{
    public decimal Apply(decimal price) => Math.Max(price, minimum);
}

public sealed class PriceCalculator(IEnumerable<IPriceRule> rules)
{
    public decimal Calculate(decimal basePrice) =>
        rules.Aggregate(basePrice, (price, rule) => rule.Apply(price));
}
```

A new rule is a new class; nothing has to inherit from anything, and existing rules stay untouched. Use inheritance when you truly share rules and identity, and mark as `sealed` what isn't designed to be inherited.

C# 14 adds another way to add behavior without inheritance: extension members, which now include properties as well as methods:

```csharp
public static class PrescriptionDisplay
{
    extension(Prescription prescription)
    {
        public int DaysLeft(DateOnly today) => prescription.ValidUntil.DayNumber - today.DayNumber;

        public string Summary =>
            $"{prescription.Number}: {prescription.Lines.Count} medication(s), expires {prescription.ValidUntil:yyyy-MM-dd}";
    }
}
```

`prescription.Summary` reads like any other property, but it isn't part of the class and can't touch its private state. Use them for reading or display conveniences; a business rule belongs inside the class that protects it, not in an extension someone can forget to call.

## Polymorphism and pattern matching

Polymorphism means treating different objects through the same interface, with each one responding with its own implementation. Modern C# gives you two tools, and it pays to choose based on what will change more:

- **Virtual methods or interfaces:** when new types are added often and operations are few.
- **Pattern matching over a closed hierarchy:** when types are stable and operations keep growing.

```csharp
public closed record Payment(decimal Amount);
public sealed record CashPayment(decimal Amount) : Payment(Amount);
public sealed record CardPayment(decimal Amount, string Last4) : Payment(Amount);
public sealed record TransferPayment(decimal Amount, string Reference) : Payment(Amount);

public static string Describe(Payment payment) => payment switch
{
    CashPayment { Amount: > 10_000m } => "Cash: requires authorization",
    CashPayment                       => "Cash",
    CardPayment c                     => $"Card ending in {c.Last4}",
    TransferPayment t                 => $"Transfer {t.Reference}",
};
```

The `switch` keeps the decision in one place instead of scattering `if (payment is ...)` throughout the code. The `closed` keyword (C# 15) is what makes it safe: the direct children of `Payment` can only be declared in the same assembly, so the compiler knows every case. With an `abstract record` you needed a `_ => throw` arm, and a new payment type failed only in production; with `closed`, if you add `VoucherPayment` tomorrow, every `switch` that doesn't handle it raises warning CS8509 at compile time and names the missing case.

To combine types that don't share a base class (one might come from another package), C# 15 has unions; I cover them in [what's new in .NET 11]({{ '/en/blog/whats-new-dotnet-11/' | relative_url }}).

## Records: value equality and immutability

A `record` compares by value and is copied with `with`, which makes it ideal for DTOs, messages, and value objects:

```csharp
var original = new CardPayment(1_250m, "4417");
var adjusted = original with { Amount = 1_200m };

Console.WriteLine(original == adjusted);                        // False
Console.WriteLine(original == new CardPayment(1_250m, "4417")); // True
```

Two warnings:

- A `record` holding a `List<T>` isn't truly immutable: the list can still change.
- EF Core entities have identity and are tracked by reference; model them as classes, not records.

## Class, record, or struct?

| Type | Use it when | Example |
|---|---|---|
| `class` | It has identity and a lifecycle | `Prescription`, `Order` |
| `record` | It's a value or a message: two instances with the same data are equal | DTOs, events, `PrescriptionLine` |
| `record struct` | It's a small, heavily used value | Coordinates, date ranges |
| `closed record` | It's a fixed family of cases the compiler should know | `Payment`, order states |

## Common mistakes

- Public setters on every property: the class can't protect its rules.
- Inheritance just to reuse code; that's what composition is for.
- `protected` fields that expose internal state to every child class.
- Checking types with `is` in many places instead of polymorphism or a central `switch`.
- A `switch` with `_ => throw` over a hierarchy that could be `closed`: the forgotten case shows up in production instead of at compile time.
- Loose strings and numbers where there's a concept with rules (a code, a number, an amount): nothing stops you from passing them unvalidated or in the wrong order.
- Static `Utils` classes that hold business rules far from the data they protect.
