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

    /// <summary>Raised after the active language changes.</summary>
    public event Action? Changed;

    /// <summary>Gets the current language state.</summary>
    public LanguageState Current { get; private set; } = new("fr", 0);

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
}