using System.Text.Json;
using Microsoft.JSInterop;

namespace KettlebellSkoll.Blazor;

internal sealed class WorkoutStore(IJSRuntime jsRuntime)
{
    private const string HistoryStorageKey = "half-snatch-history";
    private const int MaxHistoryEntries = 50;
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    internal async Task<List<SessionRecord>> LoadAsync()
    {
        return await LoadStateAsync(HistoryStorageKey, new List<SessionRecord>());
    }

    internal async Task<T> LoadStateAsync<T>(string key, T fallback)
    {
        try
        {
            var json = await jsRuntime.InvokeAsync<string?>("localStorage.getItem", key);
            return string.IsNullOrWhiteSpace(json)
                ? fallback
                : JsonSerializer.Deserialize<T>(json, JsonOptions) ?? fallback;
        }
        catch (JsonException)
        {
            return fallback;
        }
        catch (JSException)
        {
            return fallback;
        }
    }

    internal async Task SaveAsync(SessionRecord session)
    {
        var records = await LoadAsync();
        records.Insert(0, session);
        if (records.Count > MaxHistoryEntries)
            records.RemoveRange(MaxHistoryEntries, records.Count - MaxHistoryEntries);

        await ReplaceAsync(records);
    }

    internal async Task ReplaceAsync(IEnumerable<SessionRecord> sessions)
    {
        var records = sessions.OrderByDescending(item => item.Date).Take(MaxHistoryEntries).ToList();
        await SaveStateAsync(HistoryStorageKey, records);
    }

    internal async Task SaveStateAsync<T>(string key, T value)
    {
        var json = JsonSerializer.Serialize(value, JsonOptions);
        await jsRuntime.InvokeVoidAsync("localStorage.setItem", key, json);
    }

    internal async Task DeleteAsync(string id)
    {
        var records = await LoadAsync();
        records.RemoveAll(record => record.Id == id);
        await SaveStateAsync(HistoryStorageKey, records);
    }

    internal ValueTask ClearAsync() => jsRuntime.InvokeVoidAsync("localStorage.removeItem", HistoryStorageKey);
}