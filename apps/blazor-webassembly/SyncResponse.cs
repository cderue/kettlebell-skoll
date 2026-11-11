namespace KettlebellSkoll.Blazor;

/// <summary>Response returned by the session synchronization endpoint.</summary>
public sealed class SyncResponse
{
    /// <summary>Gets or sets the number of sessions accepted by the server.</summary>
    public int Pushed { get; set; }

    /// <summary>Gets or sets the total number of sessions on the server.</summary>
    public int Total { get; set; }

    /// <summary>Gets or sets the server's canonical merged session set.</summary>
    public List<SessionRecord> Sessions { get; set; } = [];
}