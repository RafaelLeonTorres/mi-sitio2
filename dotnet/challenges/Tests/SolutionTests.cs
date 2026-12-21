using Xunit;

[assembly: CollectionBehavior(DisableTestParallelization = true)]

namespace Challenges.Tests;

/// <summary>
/// Cada reto de C# contra el mismo núcleo que usa el motor del navegador: la solución de referencia
/// pasa todos sus casos y sus reglas, y el código inicial compila (el visitante empieza viendo casos,
/// no errores) pero no pasa, porque si pasara el reto no pediría nada. El código se resuelve al
/// idioma como lo ve la página —el del idioma y, si no lo trae, el de <c>shared</c>—; un reto que no
/// trae nada por idioma da dos combinaciones idénticas y se prueba una sola, la de <c>shared</c>.
/// </summary>
public sealed class SolutionTests
{
    /// <summary>Cada reto con cada idioma con el que se prueba.</summary>
    public static TheoryData<string, string> Combinations()
    {
        var data = new TheoryData<string, string>();
        foreach (var id in ChallengeData.CsharpIds())
            foreach (var language in ChallengeData.Languages(id))
                data.Add(id, language);
        return data;
    }

    [Theory]
    [MemberData(nameof(Combinations))]
    public async Task La_solucion_pasa_todos_los_casos(string id, string language)
    {
        var code = ChallengeData.Code(id, language, "solution");
        var run = await Collector.Run(ChallengeData.Request(id, code, language));
        var compilation = run.Compilation!;
        Assert.True(compilation.Compiled, $"{id} ({language}): {run.Describe()}");
        Assert.Null(compilation.Entry);
        Assert.All(compilation.Rules, rule => Assert.True(rule.Passed, $"{id} ({language}): {run.Describe()}"));
        Assert.NotEmpty(run.Cases);
        Assert.All(run.Cases, item => Assert.True(item.Passed, $"{id} ({language}): {run.Describe()}"));
    }

    [Theory]
    [MemberData(nameof(Combinations))]
    public async Task El_codigo_inicial_compila_y_no_pasa(string id, string language)
    {
        var code = ChallengeData.Code(id, language, "starter");
        var run = await Collector.Run(ChallengeData.Request(id, code, language));
        var compilation = run.Compilation!;
        Assert.True(compilation.Compiled, $"{id} ({language}): {run.Describe()}");
        Assert.Null(compilation.Entry);
        var everything = run.Cases.All(item => item.Passed) && compilation.Rules.All(rule => rule.Passed);
        Assert.False(everything, $"{id} ({language}): el código inicial ya resuelve el reto.");
    }
}