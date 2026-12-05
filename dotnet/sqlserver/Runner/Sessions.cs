using System.Diagnostics;
using System.Text.RegularExpressions;
using Microsoft.Data.SqlClient;

// La concurrencia: una corrida con `Sessions` corre cada lote en la conexión (sesión) que le toca, todas a
// la misma base temporal, en el orden del script. Es determinista porque nunca deja correr dos lotes a la
// vez por casualidad:
//
//   - un lote se lanza y se espera a que termine;
//   - si el servidor lo muestra esperando un bloqueo de otra sesión (de forma sostenida: no un tropiezo de
//     un instante), se deja esperando y el script sigue con el lote siguiente, que normalmente es el de la
//     sesión que lo desbloquea;
//   - antes de cada lote se deja que las demás sesiones terminen lo que el lote anterior pudo desbloquear;
//   - un lote de una sesión que sigue esperando espera primero a que esa sesión termine (así se ve cómo
//     acaba un interbloqueo: el servidor elige una víctima y la otra sesión sigue);
//   - al final todo tiene que haber terminado, y si algo sigue bloqueado el programa falla en lugar de
//     colgarse o de inventar una salida.
//
// La salida de un lote que esperó queda en el lugar de su lote en el script (no en el orden en que
// terminó) y lleva `Waited`. Las conexiones se cierran al terminar y lo que quedó abierto se deshace.
static partial class Runner
{
    /// <summary>Cuánto se espera, como máximo, a que un lote o una sesión que espera termine.</summary>
    const int PatienceMilliseconds = 30_000;

    /// <summary>Cuánto tiempo seguido tiene que verse bloqueado un lote para darlo por esperando.</summary>
    const int BlockedMilliseconds = 150;

    sealed class Session(string name, SqlConnection connection, List<Message> messages, int spid) : IDisposable
    {
        public string Name { get; } = name;
        public SqlConnection Connection { get; } = connection;
        public List<Message> Messages { get; } = messages;
        public int Spid { get; } = spid;

        /// <summary>El lote que sigue corriendo (bloqueado) en esta sesión, y su lugar en el script.</summary>
        public Task<BatchOutput>? Pending { get; set; }
        public int PendingIndex { get; set; }

        /// <summary>Si el lote pendiente ya se vio esperando un bloqueo.</summary>
        public bool Waiting { get; set; }

        public void Dispose() => Connection.Dispose();
    }

    static List<BatchOutput> RunSessions(string connectionString, string database, Run run)
    {
        if (run.Sessions is null || run.Sessions.Count != run.Batches.Count || run.Sessions.Any(s => string.IsNullOrEmpty(s)))
            throw new ArgumentException($"{run.Id}: cada lote necesita su sesión.");
        var slots = new BatchOutput?[run.Batches.Count];
        var sessions = new Dictionary<string, Session>();
        var monitor = new SqlConnectionStringBuilder(connectionString) { InitialCatalog = "master" };
        using var watcher = new SqlConnection(monitor.ConnectionString);
        watcher.Open();
        try
        {
            for (var i = 0; i < run.Batches.Count; i++)
            {
                var name = run.Sessions[i]!;
                if (!sessions.TryGetValue(name, out var session))
                {
                    var connection = OpenSession(connectionString, database, out var messages);
                    using var command = new SqlCommand("SELECT @@SPID", connection);
                    session = new Session(name, connection, messages, Convert.ToInt32(command.ExecuteScalar()));
                    sessions[name] = session;
                }
                // Una sesión que sigue esperando no puede empezar otro lote hasta terminar el anterior.
                if (session.Pending is not null) Finish(session, slots, run.Id);
                // Lo que el lote anterior desbloqueó se resuelve antes de seguir.
                foreach (var other in sessions.Values.Where(s => s.Pending is not null))
                    Settle(other, watcher, slots, run.Id);

                var index = i;
                var task = Task.Run(() => RunBatch(session.Connection, session.Messages, database, run.Batches[index]) with { Session = name });
                session.Pending = task;
                session.PendingIndex = i;
                Settle(session, watcher, slots, run.Id);
            }
            foreach (var session in sessions.Values.Where(s => s.Pending is not null))
                Finish(session, slots, run.Id);
            // El identificador de proceso del servidor cambia en cada corrida y es de la máquina: los
            // mensajes que lo traen (el 1205 del interbloqueo) hablan de 51, 52... en el orden de las sesiones.
            var stable = sessions.Values.Select((s, i) => (s.Spid, Number: 51 + i)).ToDictionary(x => x.Spid, x => x.Number);
            return [.. slots.Select(slot => Anonymized(
                slot ?? throw new InvalidOperationException($"{run.Id}: un lote no terminó."), stable))];
        }
        finally
        {
            foreach (var session in sessions.Values) session.Dispose();
        }
    }

    /// <summary>
    /// Espera a que el lote pendiente de la sesión termine, o a que el servidor lo muestre bloqueado de forma
    /// sostenida; en el primer caso guarda su salida y en el segundo lo deja esperando.
    /// </summary>
    static void Settle(Session session, SqlConnection watcher, BatchOutput?[] slots, string run)
    {
        if (session.Pending is null) return;
        var clock = Stopwatch.StartNew();
        long? blockedSince = session.Waiting ? 0 : null;
        while (!session.Pending.Wait(20))
        {
            if (clock.ElapsedMilliseconds > PatienceMilliseconds)
                throw new TimeoutException($"{run}: la sesión {session.Name} no terminó ni quedó bloqueada.");
            if (WaitingForLock(watcher, session.Spid))
            {
                blockedSince ??= clock.ElapsedMilliseconds;
                if (clock.ElapsedMilliseconds - blockedSince >= BlockedMilliseconds)
                {
                    // Sigue esperando: se marca para que, cuando termine, su salida diga que esperó.
                    session.Waiting = true;
                    return;
                }
            }
            else blockedSince = null;
        }
        Collect(session, slots);
    }

    /// <summary>Espera, sin más condición, a que el lote pendiente de la sesión termine.</summary>
    static void Finish(Session session, BatchOutput?[] slots, string run)
    {
        if (session.Pending is null) return;
        if (!session.Pending.Wait(PatienceMilliseconds))
            throw new TimeoutException($"{run}: la sesión {session.Name} sigue bloqueada y nada la desbloquea.");
        Collect(session, slots);
    }

    static void Collect(Session session, BatchOutput?[] slots)
    {
        slots[session.PendingIndex] = session.Pending!.Result with { Waited = session.Waiting };
        session.Pending = null;
        session.Waiting = false;
    }

    [GeneratedRegex(@"Process ID (\d+)")]
    private static partial Regex ProcessIds();

    static BatchOutput Anonymized(BatchOutput output, Dictionary<int, int> stable) => output with
    {
        Messages = [.. output.Messages.Select(message => message with
        {
            Text = ProcessIds().Replace(message.Text, match =>
                $"Process ID {(stable.TryGetValue(int.Parse(match.Groups[1].Value), out var number) ? number : 0)}"),
        })],
    };

    /// <summary>Si la sesión tiene una petición esperando un bloqueo que tiene otra sesión.</summary>
    static bool WaitingForLock(SqlConnection watcher, int spid)
    {
        using var command = new SqlCommand(
            "SELECT COUNT(*) FROM sys.dm_exec_requests WHERE session_id = @spid AND blocking_session_id > 0", watcher);
        command.Parameters.AddWithValue("@spid", spid);
        return Convert.ToInt32(command.ExecuteScalar()) > 0;
    }
}
