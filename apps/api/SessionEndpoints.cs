using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace KettlebellSkoll.Api;

internal static class SessionEndpoints
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    internal static void MapSessionEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/api/sessions").RequireAuthorization().RequireRateLimiting("sessions");
        group.MapGet("", GetSessionsAsync).WithName("GetSessions");
        group.MapPost("/sync", SyncAsync).WithName("SyncSessions");
    }

    private static async Task<Results<Ok<IReadOnlyList<SessionRecord>>, ValidationProblem>> GetSessionsAsync(
        ClaimsPrincipal principal, WorkoutDbContext database, CancellationToken cancellationToken, int skip = 0, int take = 50)
    {
        if (skip < 0 || take is < 1 or > 100)
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["pagination"] = ["skip must be non-negative and take between 1 and 100."] });
        var userId = principal.FindFirstValue(ClaimTypes.NameIdentifier)!;
        return TypedResults.Ok(await LoadSessionsAsync(database, userId, skip, take, cancellationToken));
    }

    private static async Task<Results<Ok<SyncResponse>, ValidationProblem>> SyncAsync(
        SyncRequest request, ClaimsPrincipal principal, WorkoutDbContext database, CancellationToken cancellationToken)
    {
        if (request.Sessions is null || request.Sessions.Count > 100 || request.Sessions.Any(session =>
                session is null || !Validator.TryValidateObject(session, new ValidationContext(session), null, true)
                || string.IsNullOrWhiteSpace(session.Id) || session.Date == default
                || session.RepsPerMinute is null || session.RepsPerMinute.Any(count => count < 0)))
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["sessions"] = ["Supply at most 100 valid workouts with an identifier, date and non-negative repetition counts."] });

        var userId = principal.FindFirstValue(ClaimTypes.NameIdentifier)!;
        var pushed = 0;
        await using var transaction = await database.Database.BeginTransactionAsync(cancellationToken);
        foreach (var session in request.Sessions.DistinctBy(session => session.Id, StringComparer.Ordinal).OrderBy(session => session.Id, StringComparer.Ordinal))
        {
            var payload = JsonSerializer.Serialize(session, JsonOptions);
            var date = session.Date.ToUniversalTime();
            pushed += await database.Database.ExecuteSqlInterpolatedAsync($"""
                INSERT INTO "Sessions" ("UserId", "Id", "Date", "Payload")
                VALUES ({userId}, {session.Id}, {date}, CAST({payload} AS jsonb))
                ON CONFLICT ("UserId", "Id") DO NOTHING
                """, cancellationToken);
        }
        await transaction.CommitAsync(cancellationToken);
        var total = await database.Sessions.CountAsync(session => session.UserId == userId, cancellationToken);
        var sessions = await LoadSessionsAsync(database, userId, 0, 50, cancellationToken);
        return TypedResults.Ok(new SyncResponse(pushed, total, sessions));
    }

    private static async Task<IReadOnlyList<SessionRecord>> LoadSessionsAsync(
        WorkoutDbContext database, string userId, int skip, int take, CancellationToken cancellationToken)
    {
        var payloads = await database.Sessions.AsNoTracking().Where(session => session.UserId == userId)
            .OrderByDescending(session => session.Date).ThenBy(session => session.Id)
            .Skip(skip).Take(take).Select(session => session.Payload).ToListAsync(cancellationToken);
        return payloads.Select(payload => JsonSerializer.Deserialize<SessionRecord>(payload, JsonOptions)!).ToList();
    }
}