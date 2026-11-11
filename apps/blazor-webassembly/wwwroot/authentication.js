window.skollAuth = (() => {
    const pendingKey = "skoll-oidc-pending";
    const managerFor = (baseUrl, config) => new oidc.UserManager({
        authority: config.issuer,
        client_id: config.clientId,
        redirect_uri: new URL("/sync", window.location.origin).href,
        response_type: "code",
        scope: "openid profile",
        automaticSilentRenew: false,
        loadUserInfo: false,
        userStore: new oidc.WebStorageStateStore({ store: window.sessionStorage })
    });

    async function getConfig(baseUrl) {
        const apiUrl = new URL(baseUrl);
        if (apiUrl.protocol !== "https:" && !(apiUrl.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(apiUrl.hostname)))
            throw new Error("The API must use HTTPS except on localhost.");
        const response = await fetch(new URL("/api/auth/config", baseUrl));
        if (!response.ok) throw new Error("Unable to load authentication configuration.");
        const config = await response.json();
        if (config.mode === "StaticWebApps" && new URL(baseUrl).origin !== window.location.origin)
            throw new Error("Static Web Apps authentication requires the API on the same origin.");
        if (config.mode === "OpenIddict" && new URL(config.issuer).origin !== new URL(baseUrl).origin)
            throw new Error("The OpenID Connect issuer must use the API origin.");
        return config;
    }

    async function completeSignIn() {
        const baseUrl = sessionStorage.getItem(pendingKey);
        if (!baseUrl || !new URLSearchParams(location.search).has("state")) return;
        const config = await getConfig(baseUrl);
        if (config.mode !== "OpenIddict") throw new Error("Authentication mode changed during sign-in.");
        await managerFor(baseUrl, config).signinRedirectCallback();
        sessionStorage.removeItem(pendingKey);
        history.replaceState(null, "", location.pathname);
    }

    async function signIn(baseUrl, email, password) {
        const config = await getConfig(baseUrl);
        if (config.mode !== "OpenIddict") throw new Error("OpenIddict is not enabled for this API.");
        const response = await fetch(new URL("/api/auth/login?useCookies=true", baseUrl), {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password })
        });
        if (!response.ok) throw new Error("Sign-in failed. Check your credentials.");
        sessionStorage.setItem(pendingKey, baseUrl);
        await managerFor(baseUrl, config).signinRedirect();
    }

    async function register(baseUrl, email, password) {
        const config = await getConfig(baseUrl);
        if (config.mode !== "OpenIddict") throw new Error("OpenIddict is not enabled for this API.");
        const response = await fetch(new URL("/api/auth/register", baseUrl), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password })
        });
        if (!response.ok) throw new Error("Account creation failed. Check the email and password requirements.");
    }

    async function token(baseUrl) {
        const config = await getConfig(baseUrl);
        if (config.mode !== "OpenIddict") return null;
        const user = await managerFor(baseUrl, config).getUser();
        return user && !user.expired ? user.access_token : null;
    }

    async function signOut(baseUrl) {
        const config = await getConfig(baseUrl);
        if (config.mode !== "OpenIddict") return;
        await managerFor(baseUrl, config).removeUser();
        const response = await fetch(new URL("/api/auth/logout", baseUrl), {
            method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: "{}"
        });
        if (!response.ok) throw new Error("Unable to sign out of the identity provider.");
    }

    return { getConfig, completeSignIn, signIn, register, token, signOut };
})();