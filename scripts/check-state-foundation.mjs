import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { build } from "esbuild";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const bundle = await build({
  stdin: { contents: 'export { EmptyState, ErrorState, LoadingState } from "@/shared/States"; export { DataTable } from "@/shared/DataTable"; export { Button } from "@/shared/Button"; export { classifyRequestError } from "@/shared/state-error";', resolveDir: process.cwd(), loader: "tsx" },
  alias: { "@": `${process.cwd()}/src` },
  bundle: true, platform: "node", format: "cjs", packages: "external", write: false, jsx: "automatic",
});
const mod = { exports: {} };
new Function("module", "exports", "require", bundle.outputFiles[0].text)(mod, mod.exports, createRequire(import.meta.url));
const { EmptyState, ErrorState, LoadingState, DataTable, Button, classifyRequestError } = mod.exports;
const render = (Component, props) => renderToStaticMarkup(React.createElement(Component, props));
const empty = render(EmptyState, { title: "Belum ada resource" });
assert.match(empty, /<svg/);
assert.match(empty, /Belum ada resource/);
const error = render(ErrorState, { onRetry() {} });
assert.match(error, /role="alert"/);
assert.match(error, /<svg/);
assert.match(error, /Coba lagi/);
assert.doesNotMatch(render(ErrorState, {}), /Coba lagi/);
assert.match(render(LoadingState, {}), /aria-busy="true"/);
const filtered = render(DataTable, { columns: [], rows: [], onReset() {}, empty: { title: "Belum ada resource" } });
assert.match(filtered, /Tidak ada hasil/);
assert.match(filtered, /Reset filter/);
assert.match(filtered, /<svg/);
const unfiltered = render(DataTable, { columns: [], rows: [], empty: { title: "Belum ada resource" } });
assert.match(unfiltered, /Belum ada resource/);
assert.doesNotMatch(unfiltered, /Tidak ada hasil/);
const pending = render(Button, { loading: true, loadingLabel: "Menyimpan", children: "Simpan" });
assert.match(pending, /disabled=""/);
assert.match(pending, /aria-busy="true"/);
assert.match(pending, /aria-label="Menyimpan"/);
assert.match(pending, /animate-spin/);
assert.match(pending, /motion-reduce:animate-none/);
assert.match(pending, /invisible/);
const idle = render(Button, { children: "Simpan" });
assert.doesNotMatch(idle, /disabled=""/);
assert.doesNotMatch(idle, /animate-spin/);
const http = (status, data = {}, headers = {}) => ({ isAxiosError: true, response: { status, data, headers } });
assert.equal(classifyRequestError({ isAxiosError: true, code: "ERR_NETWORK" }, false).kind, "offline");
assert.equal(classifyRequestError({ isAxiosError: true, code: "ERR_NETWORK" }, true).kind, "error");
assert.equal(classifyRequestError({ isAxiosError: true, code: "ERR_CANCELED" }, false).kind, "error");
assert.equal(classifyRequestError(http(401)).retryAllowed, false);
assert.equal(classifyRequestError(http(403)).title, "Akses dibatasi");
assert.equal(classifyRequestError(http(403, { error_code: "TENANT_SUSPENDED" })).title, "Akun dalam mode baca saja");
assert.equal(classifyRequestError(http(404)).kind, "missing");
assert.equal(classifyRequestError(http(503)).kind, "error");
assert.equal(classifyRequestError(http(429), true, 1000).retryAt, undefined);
assert.equal(classifyRequestError(http(429, {}, { "retry-after": "10" }), true, 1000).retryAt, 11000);
assert.equal(classifyRequestError(http(429, {}, { "retry-after": "bad" }), true, 1000).retryAt, undefined);
assert.equal(classifyRequestError(http(429, { data: { retry_after_seconds: 5 } }), true, 1000).retryAt, 6000);
assert.doesNotMatch(render(ErrorState, { error: http(401), onRetry() {} }), /Coba lagi/);
console.log("State foundation checks passed");
