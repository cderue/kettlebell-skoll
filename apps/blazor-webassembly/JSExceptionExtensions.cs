using Microsoft.JSInterop;

namespace KettlebellSkoll.Blazor;

/// <summary>Helpers for showing JavaScript interop errors to the user.</summary>
public static class JSExceptionExtensions
{
    /// <summary>Returns the JavaScript error message without the stack trace that Blazor appends to it.</summary>
    /// <param name="exception">The interop exception.</param>
    /// <returns>The first line of the error message.</returns>
    public static string UserMessage(this JSException exception)
    {
        var message = exception.Message.AsSpan().Trim();
        var newline = message.IndexOfAny('\r', '\n');
        return (newline >= 0 ? message[..newline] : message).Trim().ToString();
    }
}
