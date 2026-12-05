---
title: "POO en C# moderno: encapsulación real, composición y pattern matching"
seo_title: "POO en C# moderno: encapsulación y composición"
description: "Los cuatro pilares de la POO en código de producción: clases que protegen sus reglas, composición en vez de herencia, records y pattern matching."
lang: es
locale: es_MX
ref: poo-csharp-moderno
date: 2024-07-23 18:10:00 -0600
permalink: /blog/poo-csharp-moderno/
last_modified_at: 2026-12-03 10:00:00 -0600
tags: [C#, POO, Diseño]
redirect_from:
  - /post3.html
---

Encapsulación, abstracción, herencia y polimorfismo son el punto de partida. En código de producción importa otra cosa: que las clases protejan sus reglas y que un cambio de negocio toque pocos archivos. Este post revisa cada pilar con ejemplos de C# 15 y .NET 11.

## Encapsulación: proteger reglas, no esconder campos

Encapsular no es poner `get; set;` a todo. Esta clase compila, pero cualquiera puede dejarla en un estado inválido:

```csharp
public class Receta
{
    public string Folio { get; set; } = "";
    public DateOnly Vigencia { get; set; }
    public List<LineaReceta> Lineas { get; set; } = new();
}
```

Nada impide una vigencia anterior a la emisión, un medicamento repetido o reemplazar la lista completa desde fuera. La versión encapsulada valida al construirse y solo permite cambios que respetan las reglas:

```csharp
public sealed class Receta
{
    private readonly List<LineaReceta> _lineas = [];

    public Receta(string folio, DateOnly fechaEmision, int diasVigencia)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(folio);
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(diasVigencia);

        Folio = folio;
        FechaEmision = fechaEmision;
        Vigencia = fechaEmision.AddDays(diasVigencia);
    }

    public string Folio { get; }
    public DateOnly FechaEmision { get; }
    public DateOnly Vigencia { get; }
    public IReadOnlyList<LineaReceta> Lineas => _lineas;

    public bool EstaVigente(DateOnly hoy) => hoy <= Vigencia;

    public void AgregarMedicamento(string clave, int piezas)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(piezas);

        if (_lineas.Any(l => l.Clave == clave))
            throw new InvalidOperationException($"El medicamento {clave} ya está en la receta.");

        _lineas.Add(new LineaReceta(clave, piezas));
    }
}

public sealed record LineaReceta(string Clave, int Piezas);
```

La regla "no se repite un medicamento" vive en un solo lugar. Si mañana cambia, cambias un método, no cada pantalla que agrega medicamentos.

Cuando la regla es de una sola propiedad, no hace falta un método. Desde C# 14, la palabra clave `field` se refiere al campo que el compilador genera para la propiedad, así que puedes validar en el `set` sin declararlo a mano:

```csharp
public sealed class Medicamento
{
    public required string Clave { get; init; }

    public int Existencia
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

`required` obliga a dar la clave al crear el objeto (`new Medicamento { Clave = "010.000.0104" }`) e `init` impide cambiarla después. La existencia sí cambia, pero nunca a un número negativo.

## Objetos de valor: un tipo para cada concepto

`AgregarMedicamento(string clave, int piezas)` acepta cualquier texto como clave: una cadena vacía, un folio pegado por error o la misma clave con un espacio de más, que la regla de duplicados ya no reconoce. Cuando un concepto del dominio tiene reglas, merece su propio tipo:

```csharp
public sealed record ClaveMedicamento
{
    public ClaveMedicamento(string valor)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(valor);
        Valor = valor.Trim().ToUpperInvariant();
    }

    public string Valor { get; }

    public override string ToString() => Valor;
}

public sealed record LineaReceta(ClaveMedicamento Clave, int Piezas);
```

Con `AgregarMedicamento(ClaveMedicamento clave, int piezas)` ya no hay forma de pasar un texto sin validar, y como el record compara por valor, `" 010.000.0104"` y `"010.000.0104"` son la misma clave para la regla de duplicados. Tampoco se pueden confundir el orden de dos argumentos que antes eran `string`. Es la idea de [Homoclave]({{ '/blog/como-funciona-homoclave/' | relative_url }}), mi librería de CURP y RFC: una `Curp` solo existe si es válida, así que el resto del programa no tiene que volver a revisarla.

## Abstracción: depender de lo que algo hace

Abstraer es exponer lo esencial y ocultar el cómo. Un caso clásico es la fecha actual: si el código llama a `DateTime.Now`, no puedes probar qué pasa el día que vence una receta. Desde .NET 8 existe `TimeProvider`, una abstracción del reloj lista para inyectar:

```csharp
public sealed class ServicioDispensacion(TimeProvider reloj)
{
    public bool PuedeDispensar(Receta receta)
    {
        var hoy = DateOnly.FromDateTime(reloj.GetLocalNow().DateTime);
        return receta.EstaVigente(hoy);
    }
}
```

En producción registras `TimeProvider.System`; en las pruebas usas `FakeTimeProvider` (paquete `Microsoft.Extensions.TimeProvider.Testing`) y fijas la fecha que necesites.

## Herencia y composición

La herencia sirve para relaciones "es un" con reglas compartidas, pero las jerarquías profundas se vuelven frágiles: un cambio en la clase base rompe a todas las hijas. Cuando lo que varía es un comportamiento, la composición suele ser mejor. Por ejemplo, reglas de precio que se combinan:

```csharp
public interface IReglaPrecio
{
    decimal Aplicar(decimal precio);
}

public sealed class DescuentoPorcentaje(decimal porcentaje) : IReglaPrecio
{
    public decimal Aplicar(decimal precio) => precio * (1 - porcentaje / 100m);
}

public sealed class PrecioMinimo(decimal minimo) : IReglaPrecio
{
    public decimal Aplicar(decimal precio) => Math.Max(precio, minimo);
}

public sealed class CalculadoraPrecio(IEnumerable<IReglaPrecio> reglas)
{
    public decimal Calcular(decimal precioBase) =>
        reglas.Aggregate(precioBase, (precio, regla) => regla.Aplicar(precio));
}
```

Una regla nueva es una clase nueva; no hay que heredar de nada ni tocar las existentes. Usa herencia cuando de verdad compartes reglas e identidad (y marca como `sealed` lo que no está diseñado para heredarse).

C# 14 suma otra forma de agregar comportamiento sin heredar: los miembros de extensión, que ahora incluyen propiedades además de métodos:

```csharp
public static class RecetaPresentacion
{
    extension(Receta receta)
    {
        public int DiasRestantes(DateOnly hoy) => receta.Vigencia.DayNumber - hoy.DayNumber;

        public string Resumen =>
            $"{receta.Folio}: {receta.Lineas.Count} medicamento(s), vence el {receta.Vigencia:dd/MM/yyyy}";
    }
}
```

`receta.Resumen` se lee como una propiedad más, pero no es parte de la clase ni puede tocar su estado privado. Úsalos para conveniencias de lectura o de presentación; una regla de negocio debe vivir dentro de la clase que la protege, no en una extensión que alguien puede olvidar llamar.

## Polimorfismo y pattern matching

Polimorfismo es tratar objetos distintos a través de una misma interfaz y que cada uno responda con su propia implementación. En C# moderno tienes dos herramientas, y conviene elegir según qué va a cambiar más:

- **Métodos virtuales o interfaces:** cuando se agregan tipos nuevos con frecuencia y las operaciones son pocas.
- **Pattern matching sobre una jerarquía cerrada:** cuando los tipos son estables y lo que crece son las operaciones.

```csharp
public closed record Pago(decimal Monto);
public sealed record PagoEfectivo(decimal Monto) : Pago(Monto);
public sealed record PagoTarjeta(decimal Monto, string Ultimos4) : Pago(Monto);
public sealed record PagoTransferencia(decimal Monto, string Referencia) : Pago(Monto);

public static string Describir(Pago pago) => pago switch
{
    PagoEfectivo { Monto: > 10_000m } => "Efectivo: requiere autorización",
    PagoEfectivo                      => "Efectivo",
    PagoTarjeta t                     => $"Tarjeta terminación {t.Ultimos4}",
    PagoTransferencia t               => $"Transferencia {t.Referencia}",
};
```

El `switch` concentra la decisión en un solo lugar en vez de repartir `if (pago is ...)` por todo el código. La palabra `closed` (C# 15) es lo que lo vuelve seguro: los hijos directos de `Pago` solo pueden declararse en el mismo ensamblado, así que el compilador conoce todos los casos. Con un `abstract record` hacía falta un brazo `_ => throw`, y un tipo de pago nuevo fallaba hasta producción; con `closed`, si mañana agregas `PagoVales`, cada `switch` que no lo contemple marca el aviso CS8509 al compilar y dice qué caso falta.

Para juntar tipos que no comparten una clase base (uno puede venir de otro paquete), C# 15 tiene uniones; las explico en [las novedades de .NET 11]({{ '/blog/novedades-dotnet-11/' | relative_url }}).

## Records: igualdad por valor e inmutabilidad

Un `record` compara por valor y se copia con `with`, lo que lo hace ideal para DTOs, mensajes y objetos de valor:

```csharp
var original = new PagoTarjeta(1_250m, "4417");
var ajustado = original with { Monto = 1_200m };

Console.WriteLine(original == ajustado);                        // False
Console.WriteLine(original == new PagoTarjeta(1_250m, "4417")); // True
```

Dos advertencias:

- Un `record` con una `List<T>` adentro no es inmutable de verdad: la lista se puede modificar.
- Las entidades de EF Core tienen identidad y se rastrean por referencia; modélalas como clases, no como records.

## ¿Clase, record o struct?

| Tipo | Úsalo cuando | Ejemplo |
|---|---|---|
| `class` | Tiene identidad y ciclo de vida | `Receta`, `Pedido` |
| `record` | Es un valor o un mensaje: dos instancias con los mismos datos son iguales | DTOs, eventos, `LineaReceta` |
| `record struct` | Es un valor pequeño y muy usado | Coordenadas, rangos de fechas |
| `closed record` | Es una familia fija de casos que el compilador debe conocer | `Pago`, estados de un pedido |

## Errores comunes

- Setters públicos en todas las propiedades: la clase no puede proteger sus reglas.
- Herencia solo para reutilizar código; para eso está la composición.
- Campos `protected` que exponen el estado interno a todas las clases hijas.
- Preguntar el tipo con `is` en muchos lugares en vez de usar polimorfismo o un `switch` centralizado.
- Un `switch` con `_ => throw` sobre una jerarquía que podría ser `closed`: el caso olvidado aparece en producción y no al compilar.
- Cadenas y números sueltos donde hay un concepto con reglas (una clave, un folio, un monto): nada impide pasarlos sin validar o en el orden equivocado.
- Clases estáticas tipo `Utils` que concentran reglas de negocio lejos de los datos que protegen.
