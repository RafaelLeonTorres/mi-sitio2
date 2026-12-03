---
title: "Cómo funciona Homoclave: validar la CURP y el RFC en .NET"
seo_title: "Cómo funciona Homoclave: CURP y RFC en .NET"
description: "Una librería .NET sin dependencias que explica por qué una CURP o un RFC no son válidos, con las reglas de los nombres y las pruebas contra el SAT."
lang: es
locale: es_MX
ref: como-funciona-homoclave
date: 2026-11-30 09:00:00 -0600
permalink: /blog/como-funciona-homoclave/
image: /assets/img/blog/homoclave/og-es.png
tags: [.NET, C#, NuGet, CURP, RFC]
repo: https://github.com/RafaelLeonTorres/homoclave
---

[Homoclave](https://github.com/RafaelLeonTorres/homoclave) es una librería de .NET para la **CURP** y el **RFC** de México. Casi cualquier sistema que da de alta personas los pide, y es común revisarlos solo con una expresión regular: eso deja pasar un 31 de abril y no sabe decir qué está mal. La librería explica cada problema, lee lo que dice la clave y comprueba que corresponda a la persona. Es un proyecto de portafolio, así que en este post, más que listar funciones, cuento cómo está armado y por qué tomé cada decisión.

> Una clave bien formada no prueba que exista ni que sea de quien la presenta: eso solo lo saben RENAPO y el SAT, y la librería no consulta a ninguno.

## Qué hace

- **Valida** la CURP y el RFC de personas físicas y morales, y regresa todos los problemas, cada uno con un código, un mensaje en español y su gravedad.
- **Lee** la fecha de nacimiento, el sexo y la entidad de una CURP, y el tipo de persona y la homoclave de un RFC.
- **Compara** una clave con nombre, apellidos, fecha, sexo y entidad, y dice qué parte no coincide.
- **Calcula** las primeras 16 posiciones de la CURP y el RFC probable de una persona física.

## Qué hay dentro de una clave

<figure>
  <img src="{{ '/assets/img/blog/homoclave/partes-de-la-clave-es.webp' | relative_url }}" alt="La CURP RACW050729MMCSHNA2 dividida en sus partes: RACW, letras del nombre (posiciones 1 a 4); 050729, fecha de nacimiento (5 a 10); M, sexo (11); MC, entidad (12 y 13); SHN, consonantes internas (14 a 16); A, siglo (17), y 2, dígito verificador (18). Debajo, el RFC GODE561231GR8: GODE, nombre; 561231, nacimiento; GR, homoclave, y 8, dígito verificador. El carácter 17 de la CURP y la homoclave del RFC van rayados porque los asigna RENAPO o el SAT." width="780" height="392" loading="lazy">
  <figcaption>Las partes de una CURP y de un RFC. Las rayadas no salen de los datos de la persona.</figcaption>
</figure>

Casi todo sale de los datos de la persona. Dos cosas no: el carácter 17 de la CURP, que RENAPO asigna para distinguir claves iguales (y que de paso dice el siglo: dígito hasta 1999, letra desde 2000), y la homoclave del RFC, que asigna el SAT.

## Un resultado que explica

`Validar` nunca lanza una excepción: regresa la clave, si es válida, y la lista de problemas.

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

Cada problema es un **error** (la clave no sirve) o una **advertencia** (sirve, pero algo no es lo esperado). El caso más importante: el dígito verificador del RFC es advertencia por omisión, porque hay RFC en uso que no lo cumplen (la librería abierta python-stdnum calcula que alrededor del 1.5 %). Ni el genérico `XAXX010101000` pasa ese cálculo. Quien lo necesite estricto puede pedirlo:

```csharp
Rfc.Validar(texto, new OpcionesDeRfc { ExigirDigitoVerificador = true });
```

## Si existe, es válida

`Curp` y `Rfc` son inmutables y solo se obtienen validando un texto, así que el resto del programa no tiene que volver a revisarlos. Como implementan `IParsable`, ASP.NET Core los enlaza desde la ruta, la consulta o el JSON, y una clave inválida responde 400 sin escribir nada más:

```csharp
app.MapGet("/contribuyentes/{rfc}", (Rfc rfc) => new { rfc, rfc.Tipo });
app.MapPost("/clientes", (Cliente cliente) => cliente.Rfc.Valor);

public sealed record Cliente(Rfc Rfc, Curp? Curp);
```

Un detalle que salió del analizador de .NET: si `Parse(string)` es público junto a `Parse(string, IFormatProvider)`, la regla CA1305 pide pasar la cultura en cada llamada, también en el código de quien tenga esa regla activa. Una CURP no depende de la cultura, así que las versiones con `IFormatProvider` quedaron como implementación explícita de la interfaz.

## Dos puntos ciegos

El dígito de la CURP es una suma de los primeros 17 caracteres con pesos de 18 a 2, módulo 10:

```csharp
var suma = 0;
for (var i = 0; i < 17; i++)
{
    suma += AlfabetoCurp.IndexOf(primeros17[i]) * (18 - i);
}

return (char)('0' + ((10 - (suma % 10)) % 10));
```

La posición 9, la decena del día, pesa 10. Y 10 por cualquier número, módulo 10, es cero: **cambiar ese carácter no cambia el dígito**. `RACW050729…` y `RACW050719…` terminan en 2. El RFC usa módulo 11 y le pasa lo mismo en la tercera posición, que pesa 11. No es una falla de la librería sino de cómo están hechas las claves, y por eso conviene compararlas con los datos de la persona:

```csharp
var correspondencia = curp.Comparar(datos);
// correspondencia.Diferencias dice qué parte no coincide, lo esperado y lo encontrado.
```

## Las reglas de los nombres

Las primeras cuatro letras tienen más excepciones de las que parece: José y María no cuentan si hay otro nombre; las partículas como "de la" o "von" se ignoran; con un solo apellido se toman dos letras de él; la Ñ se conserva en el RFC y se vuelve X en la CURP; y si las letras forman una palabra inconveniente, la CURP cambia la segunda por X y el RFC, la cuarta.

| Persona | Letras |
|---|---|
| María Fernanda Escamilla Arroyo | `EAAF` |
| Juan de la Garza López | `GALJ` |
| Carlos Nieto (un solo apellido) | RFC `NICA`, CURP `NIXC` |
| Oscar Pérez Domínguez | RFC `PEDX`, CURP `PXDO` |

## Contrastar con el SAT

La homoclave sale del nombre completo: cada letra se vuelve un número de dos cifras, se multiplican pares de cifras y el resultado se escribe en base 34. El cálculo lo contrasté con librerías abiertas, pero necesitaba además claves que no hubieran salido de ningún código. Las tenía a la mano: los certificados de prueba que publica el SAT, los mismos que usa [Comprobante]({{ '/blog/como-funciona-comprobante/' | relative_url }}). Con el nombre de sus cinco personas físicas (la fecha va en el propio RFC), la librería reproduce las letras, la homoclave y el dígito de los cinco. También el ejemplo clásico:

```csharp
Rfc.Calcular(new DatosDePersona
{
    Nombres = "Emma",
    PrimerApellido = "Gómez",
    SegundoApellido = "Díaz",
    FechaDeNacimiento = new DateOnly(1956, 12, 31),
}); // GODE561231GR8
```

Aun así, la homoclave calculada se presenta como probable: el SAT puede asignar otra para que no haya dos iguales. Por eso, al comparar, se informa aparte y no cuenta como diferencia.

## Decisiones que no son obvias

- **Sexo `X`.** El instructivo de la CURP de 2018 solo menciona H y M, pero RENAPO ha expedido claves con X (no binario). Rechazarlas dejaría fuera a personas reales.
- **El siglo.** La CURP lo guarda en el carácter 17; el RFC no, así que `FechaProbable()` toma el más reciente que no quede en el futuro.
- **La Ñ descompuesta.** Algunos sistemas la mandan como una N más una tilde suelta (forma NFD); se recompone antes de validar.
- **"Hoy".** Un nacimiento futuro se rechaza contra la fecha en UTC, que nunca va atrás de la de México.

## Un paquete sin dependencias

La librería se compila una sola vez, para `net8.0`, y se prueba en .NET 8, 10 y 11. No depende de ningún paquete: `System.Text.Json` y `DataAnnotations` vienen en .NET. Es compatible con recorte y AOT, y sus conversores de JSON funcionan con el generador de código. El paquete lleva documentación XML, Source Link, símbolos y pasa la validación de paquetes del SDK. El flujo de publicación usa *Trusted Publishing*: al crear una etiqueta, nuget.org le entrega a GitHub Actions una llave temporal, así que no hay llaves de API guardadas.

## Pruebas y CI

- **145 pruebas** con xUnit: claves de referencia de fuentes externas, las reglas de los nombres, la correspondencia, JSON, `DataAnnotations` y una API de ASP.NET Core levantada de verdad.
- **3,000 personas inventadas** con semilla fija: todo lo que la librería calcula debe validarse y corresponder a quien lo originó.
- GitHub Actions las corre en Linux y en Windows, ejecuta el ejemplo y arma el paquete.

## Cómo probarlo

Con el SDK de .NET 11:

```bash
git clone https://github.com/RafaelLeonTorres/homoclave
cd homoclave
dotnet run --project samples/Homoclave.Ejemplo
```

Sin argumentos, el ejemplo hace un recorrido por la librería; con argumentos, valida las claves que le pases (por ejemplo, `-- RACW050729MMCSHNA2 GODE561231GR8`).

<figure>
  <img src="{{ '/assets/img/blog/homoclave/ejemplo.webp' | relative_url }}" alt="Salida del ejemplo en la terminal. Validar: una CURP válida de una mujer nacida en el Estado de México; otra que no es válida porque el 31 de abril de 2005 no existe y el dígito verificador no coincide; dos RFC válidos, uno con la advertencia de que el dígito verificador no coincide, y el RFC de una persona moral. Comparar: la CURP corresponde a los datos de la persona, pero no si la entidad fuera Jalisco. Calcular: las primeras 16 posiciones de la CURP y el RFC probable." width="780" height="540" loading="lazy">
  <figcaption>La salida del recorrido: validar, comparar con los datos de una persona y calcular.</figcaption>
</figure>

## Lo que sigue

Publicar el paquete en nuget.org. Quedaron fuera a propósito el cálculo del RFC de una persona moral a partir de su razón social, .NET Framework y paquetes de integración con FluentValidation o Entity Framework (el README muestra cómo hacerlo en pocas líneas).

El código está en [github.com/RafaelLeonTorres/homoclave](https://github.com/RafaelLeonTorres/homoclave).

*Las personas de los ejemplos son inventadas, vienen de documentación pública o son las claves de prueba del SAT.*
