using System.Globalization;
using Microsoft.AspNetCore.Components;
using Microsoft.JSInterop;

namespace KettlebellSkoll.Blazor;

/// <summary>Represents the active interface language and its change version.</summary>
/// <param name="Code">The language code, either <c>en</c> or <c>fr</c>.</param>
/// <param name="Revision">A monotonically increasing value used to notify cascading consumers.</param>
public sealed record LanguageState(string Code, long Revision);

/// <summary>Loads and persists the interface language using the Angular-compatible browser key.</summary>
public sealed class LocalizationService(IJSRuntime js)
{
    private const string StorageKey = "half-snatch-lang";
    private static readonly CultureInfo French = CultureInfo.GetCultureInfo("fr-FR");
    private static readonly CultureInfo English = CultureInfo.GetCultureInfo("en-US");

    /// <summary>Raised after the active language changes.</summary>
    public event Action? Changed;

    /// <summary>Gets the current language state.</summary>
    public LanguageState Current { get; private set; } = new("fr", 0);

    /// <summary>Gets the culture used to format dates for the active language.</summary>
    public CultureInfo Culture => Current.Code == "fr" ? French : English;

    /// <summary>Loads the saved language, defaulting to French like the Angular source app.</summary>
    public async Task InitializeAsync()
    {
        try
        {
            var saved = await js.InvokeAsync<string?>("localStorage.getItem", StorageKey);
            if (saved is "en" or "fr")
            {
                Current = Current with { Code = saved };
            }
            await js.InvokeVoidAsync("skollLanguage.apply", Current.Code);
        }
        catch (JSException)
        {
        }
    }

    /// <summary>Toggles between English and French and persists the choice.</summary>
    public async Task ToggleAsync()
    {
        var code = Current.Code == "fr" ? "en" : "fr";
        Current = new LanguageState(code, Current.Revision + 1);
        try
        {
            await js.InvokeVoidAsync("localStorage.setItem", StorageKey, code);
            await js.InvokeVoidAsync("skollLanguage.apply", code);
        }
        catch (JSException)
        {
        }
        Changed?.Invoke();
    }

    /// <summary>Returns the English or French text for the active interface language.</summary>
    /// <param name="english">The English text.</param>
    /// <param name="french">The French text.</param>
    /// <param name="languageCode">Optional language override.</param>
    /// <returns>The text for the selected language.</returns>
    public string Translate(string english, string french, string? languageCode = null) =>
        (languageCode ?? Current.Code) == "fr" ? french : english;

    /// <summary>Formats a local date and time, such as "Dec 22, 2026 · 09:30" or "22 déc. 2026 · 09:30".</summary>
    /// <param name="value">The timestamp to format.</param>
    /// <param name="languageCode">Optional language override.</param>
    /// <returns>The formatted local date and time.</returns>
    public string FormatDateTime(DateTimeOffset value, string? languageCode = null)
    {
        var local = value.ToLocalTime();
        return (languageCode ?? Current.Code) == "fr"
            ? local.ToString("d MMM yyyy · HH:mm", French)
            : local.ToString("MMM d, yyyy · HH:mm", English);
    }

    /// <summary>Returns the abbreviated weekday name for the active language.</summary>
    /// <param name="day">The date whose weekday is formatted.</param>
    /// <param name="languageCode">Optional language override.</param>
    /// <returns>The abbreviated weekday name.</returns>
    public string ShortDayName(DateTime day, string? languageCode = null) =>
        day.ToString("ddd", (languageCode ?? Current.Code) == "fr" ? French : English);
}

/// <summary>Provides language-aware text helpers to Razor page components.</summary>
public abstract class LocalizedComponentBase : ComponentBase
{
    /// <summary>Gets the localization service.</summary>
    [Inject]
    protected LocalizationService Localization { get; set; } = default!;

    /// <summary>Gets the current cascaded language state.</summary>
    [CascadingParameter]
    protected LanguageState? Language { get; set; }

    /// <summary>Returns a localized text value for the current page language.</summary>
    /// <param name="english">The English text.</param>
    /// <param name="french">The French text.</param>
    /// <returns>The text for the selected language.</returns>
    protected string T(string english, string french) =>
        Localization.Translate(english, french, Language?.Code);

    /// <summary>Formats a local date and time for the current page language.</summary>
    /// <param name="value">The timestamp to format.</param>
    /// <returns>The formatted local date and time.</returns>
    protected string D(DateTimeOffset value) => Localization.FormatDateTime(value, Language?.Code);
}