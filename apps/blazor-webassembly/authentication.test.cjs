const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const vm = require("node:vm");

function client(response) {
    const calls = [];
    const context = {
        URL,
        URLSearchParams,
        window: { location: { origin: "https://app.example" }, sessionStorage: {} },
        fetch: async (url, options) => {
            calls.push({ url: String(url), options });
            return { ok: true, json: async () => response };
        }
    };
    vm.runInNewContext(readFileSync(join(__dirname, "wwwroot", "authentication.js"), "utf8"), context);
    return { auth: context.window.skollAuth, calls };
}

test("rejects remote HTTP before making a request", async () => {
    const { auth, calls } = client({ mode: "OpenIddict" });
    await assert.rejects(auth.getConfig("http://example.com"), /must use HTTPS/);
    assert.equal(calls.length, 0);
});

test("requires a same-origin Static Web Apps backend", async () => {
    const { auth } = client({ mode: "StaticWebApps" });
    await assert.rejects(auth.getConfig("https://api.example"), /same origin/);
});

test("rejects an OpenIddict issuer on a different origin", async () => {
    const { auth } = client({ mode: "OpenIddict", issuer: "https://other.example/api/" });
    await assert.rejects(auth.getConfig("https://api.example"), /API origin/);
});

test("registers only with the selected OpenIddict API", async () => {
    const { auth, calls } = client({ mode: "OpenIddict", issuer: "https://api.example/api/" });
    await auth.register("https://api.example", "athlete@example.com", "long-password");
    assert.equal(calls[1].url, "https://api.example/api/auth/register");
    assert.equal(calls[1].options.method, "POST");
});

test("the published service worker bypasses authentication routes", async () => {
    let fetchHandler;
    const self = {
        origin: "https://app.example",
        assetsManifest: { version: "test", assets: [] },
        importScripts() {},
        addEventListener(name, handler) { if (name === "fetch") fetchHandler = handler; }
    };
    const networkResponse = {};
    const context = {
        self,
        URL,
        fetch: async () => networkResponse,
        caches: { open: () => { throw new Error("Authentication route reached the cache"); } }
    };
    vm.runInNewContext(readFileSync(join(__dirname, "wwwroot", "service-worker.published.js"), "utf8"), context);
    for (const path of ["/.auth/login/aad", "/api/connect/authorize"]) {
        let response;
        fetchHandler({ request: { url: `https://app.example${path}`, method: "GET", mode: "navigate" }, respondWith(value) { response = value; } });
        assert.equal(await response, networkResponse);
    }
});