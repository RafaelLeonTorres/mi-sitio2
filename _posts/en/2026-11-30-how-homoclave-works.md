---
title: "How Homoclave works: validating Mexico's CURP and RFC in .NET"
seo_title: "How Homoclave works: CURP and RFC in .NET"
description: "A dependency-free .NET library that explains why a CURP or an RFC is invalid, with the naming rules and tests against the tax authority's IDs."
lang: en
locale: en_US
ref: como-funciona-homoclave
date: 2026-11-30 09:00:00 -0600
permalink: /en/blog/how-homoclave-works/
image: /assets/img/blog/homoclave/og-en.png
tags: [.NET, C#, NuGet, CURP, RFC]
repo: https://github.com/RafaelLeonTorres/homoclave
---

[Homoclave](https://github.com/RafaelLeonTorres/homoclave) is a .NET library for two Mexican identifiers: the **CURP** (the population registry code) and the **RFC** (the taxpayer ID). Almost any system that registers people asks for them, and it is common to check them with nothing but a regular expression: that lets April 31st through and can't say what is wrong. The library explains each problem, reads what the ID says and checks that it matches the person. It is a portfolio project, so rather than listing features, this post covers how it is built and why I made each decision. The public API is in Spanish, like the domain.

> A well-formed ID doesn't prove that it exists or that it belongs to whoever presents it: only the population registry (RENAPO) and the tax authority (SAT) know that, and the library doesn't query either.

## What it does

- **Validates** the CURP and the RFC of individuals and companies, and returns every problem, each with a code, a message (in Spanish) and its severity.
- **Reads** the birth date, sex and state from a CURP, and the taxpayer type and *homoclave* from an RFC.
- **Compares** an ID with first names, surnames, birth date, sex and state, and says which part doesn't match.
- **Computes** the first 16 positions of the CURP and the probable RFC of an individual.

## What is inside an ID

<figure>
  <img src="{{ '/assets/img/blog/homoclave/partes-de-la-clave-en.webp' | relative_url }}" alt="The CURP RACW050729MMCSHNA2 split into its parts: RACW, letters from the name (positions 1 to 4); 050729, birth date (5 to 10); M, sex (11); MC, state (12 and 13); SHN, inner consonants (14 to 16); A, century (17); and 2, check digit (18). Below it, the RFC GODE561231GR8: GODE, name; 561231, birth date; GR, homoclave; and 8, check digit. Position 17 of the CURP and the RFC's homoclave are striped because the registry or the tax authority assigns them." width="780" height="366" loading="lazy">
  <figcaption>The parts of a CURP and an RFC. The striped ones don't come from the person's data.</figcaption>
</figure>

Almost everything comes from the person's data. Two things don't: position 17 of the CURP, which the registry assigns to tell identical codes apart (and also encodes the century: a digit up to 1999, a letter from 2000 on), and the RFC's *homoclave*, assigned by the tax authority.

## A result that explains itself

`Validar` never throws: it returns the ID, if valid, and the list of problems.

```csharp
var resultado = Curp.Validar("RACW050431MMCSHNA2");
foreach (var problema in resultado.Errores)
{
    Console.WriteLine($"{problema.Codigo}: {problema.Mensaje}");
}
// FechaInexistente: La fecha de nacimiento 31/04/2005 no existe.
// DigitoVerificador: El dígito verificador no coincide:
//                    revisa que la CURP esté bien escrita.
```

Each problem is either an **error** (the ID is unusable) or a **warning** (it works, but something is unexpected). The most important case: a wrong RFC check digit is a warning by default, because there are RFCs in real use that don't satisfy it (the open-source library python-stdnum estimates around 1.5%). Even the generic ID `XAXX010101000` fails that calculation. If you need it strict, ask for it:

```csharp
Rfc.Validar(texto, new OpcionesDeRfc { ExigirDigitoVerificador = true });
```

## If it exists, it is valid

`Curp` and `Rfc` are immutable and can only be obtained by validating a string, so the rest of the program never has to check them again. Because they implement `IParsable`, ASP.NET Core binds them from the route, the query string or JSON, and an invalid ID gets a 400 with no extra code:

```csharp
app.MapGet("/contribuyentes/{rfc}", (Rfc rfc) => new { rfc, rfc.Tipo });
app.MapPost("/clientes", (Cliente cliente) => cliente.Rfc.Valor);

public sealed record Cliente(Rfc Rfc, Curp? Curp);
```

A detail that came out of the .NET analyzers: if `Parse(string)` is public next to `Parse(string, IFormatProvider)`, rule CA1305 asks for a culture on every call, including in the code of anyone who has that rule enabled. A CURP doesn't depend on culture, so the `IFormatProvider` versions became explicit interface implementations.

## Two blind spots

The CURP check digit is a sum of the first 17 characters, weighted from 18 down to 2, modulo 10:

```csharp
var suma = 0;
for (var i = 0; i < 17; i++)
{
    suma += AlfabetoCurp.IndexOf(primeros17[i]) * (18 - i);
}

return (char)('0' + ((10 - (suma % 10)) % 10));
```

Position 9, the tens digit of the day, weighs 10. And 10 times anything, modulo 10, is zero: **changing that character doesn't change the check digit**. `RACW050729…` and `RACW050719…` both end in 2. The RFC uses modulo 11 and has the same problem in its third position, which weighs 11. This isn't a flaw in the library but in how the IDs are designed, which is why it pays to compare them with the person's data:

```csharp
var correspondencia = curp.Comparar(datos);
// correspondencia.Diferencias says which part doesn't match, what was expected and what was found.
```

## The naming rules

The first four letters have more exceptions than you'd think: José and María don't count when there is another first name; particles such as "de la" or "von" are ignored; with a single surname, two of its letters are used; Ñ is kept in the RFC and becomes X in the CURP; and if the letters spell an offensive word, the CURP replaces the second one with X and the RFC, the fourth.

| Person | Letters |
|---|---|
| María Fernanda Escamilla Arroyo | `EAAF` |
| Juan de la Garza López | `GALJ` |
| Carlos Nieto (a single surname) | RFC `NICA`, CURP `NIXC` |
| Oscar Pérez Domínguez | RFC `PEDX`, CURP `PXDO` |

## Checking against the tax authority

The *homoclave* is derived from the full name: each letter becomes a two-digit number, pairs of digits are multiplied and the result is written in base 34. I checked the calculation against open-source libraries, but I also needed IDs that hadn't come out of any code. I had them at hand: the test certificates published by the SAT, the same ones [Comprobante]({{ '/en/blog/how-comprobante-works/' | relative_url }}) uses. Given the names of its five individuals (the date is part of the RFC itself), the library reproduces the letters, *homoclave* and check digit of all five. The classic textbook example too:

```csharp
Rfc.Calcular(new DatosDePersona
{
    Nombres = "Emma",
    PrimerApellido = "Gómez",
    SegundoApellido = "Díaz",
    FechaDeNacimiento = new DateOnly(1956, 12, 31),
}); // GODE561231GR8
```

Even so, the computed *homoclave* is presented as probable: the authority may assign a different one to avoid duplicates. That is why comparisons report it separately and don't count it as a mismatch.

## Less obvious decisions

- **Sex `X`.** The 2018 CURP regulation only mentions H and M, but the registry has issued codes with X (non-binary). Rejecting them would leave real people out.
- **The century.** The CURP stores it in position 17; the RFC doesn't, so `FechaProbable()` picks the most recent one that isn't in the future.
- **Decomposed Ñ.** Some systems send it as an N followed by a combining tilde (NFD); it is recomposed before validating.
- **"Today".** A future birth date is rejected against the current UTC date, which is never behind Mexico's.

## A package with no dependencies

The library is built once, for `net8.0`, and tested on .NET 8, 10 and 11. It depends on no packages: `System.Text.Json` and `DataAnnotations` ship with .NET. It is trim and AOT compatible, and its JSON converters work with the source generator. The package carries XML documentation, Source Link, symbols and passes the SDK's package validation. The publishing workflow uses *Trusted Publishing*: when a tag is created, nuget.org hands GitHub Actions a temporary key, so there are no stored API keys.

## Tests and CI

- **145 tests** with xUnit: reference IDs from external sources, the naming rules, matching, JSON, `DataAnnotations` and a real running ASP.NET Core API.
- **3,000 made-up people** with a fixed seed: everything the library computes must validate and match whoever produced it.
- GitHub Actions runs them on Linux and Windows, runs the sample and builds the package.

## Try it

With the .NET 11 SDK:

```bash
git clone https://github.com/RafaelLeonTorres/homoclave
cd homoclave
dotnet run --project samples/Homoclave.Ejemplo
```

With no arguments, the sample walks through the library; with arguments, it validates the IDs you pass (for example, `-- RACW050729MMCSHNA2 GODE561231GR8`).

<figure>
  <img src="{{ '/assets/img/blog/homoclave/ejemplo.webp' | relative_url }}" alt="The sample's output in the terminal, in Spanish like the library's messages. Validate: a valid CURP of a woman born in the State of Mexico; another one that is invalid because April 31, 2005 doesn't exist and the check digit doesn't match; two valid RFCs, one with a warning that the check digit doesn't match; and a company's RFC. Compare: the CURP matches the person's data, but not if the state were Jalisco. Calculate: the first 16 positions of the CURP and the probable RFC." width="780" height="540" loading="lazy">
  <figcaption>The walkthrough's output (the library's messages are in Spanish): validate, compare with a person's data, and calculate.</figcaption>
</figure>

## What's next

Publishing the package on nuget.org. Deliberately left out: computing a company's RFC from its legal name, .NET Framework, and integration packages for FluentValidation or Entity Framework (the README shows how to do it in a few lines).

The code is at [github.com/RafaelLeonTorres/homoclave](https://github.com/RafaelLeonTorres/homoclave).

*The people in the examples are made up, come from public documentation or are the tax authority's test IDs.*
