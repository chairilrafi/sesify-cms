import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { build } from "esbuild";

const bundle = await build({
  entryPoints: ["src/features/billing-portal/billing-flow.ts"],
  bundle: true,
  platform: "node",
  format: "cjs",
  packages: "external",
  write: false,
});
const mod = { exports: {} };
new Function("module", "exports", "require", bundle.outputFiles[0].text)(mod, mod.exports, createRequire(import.meta.url));
const { billingOrderState, billingAttemptReducer, initialBillingAttempt } = mod.exports;
const order = { id: "order-1", status: "pending", payment_method: "gateway", gateway_pay_url: "https://example.test" };
assert.equal(billingOrderState(order), "pending_gateway");
assert.equal(billingOrderState({ ...order, status: "active" }), "active");
assert.equal(billingOrderState({ ...order, status: "scheduled" }), "unknown");
assert.equal(billingOrderState({ ...order, payment_method: "manual" }), "proof_required");
assert.equal(billingOrderState({ ...order, payment_method: "manual", proof_url: "proof" }), "pending_approval");
let s = billingAttemptReducer(initialBillingAttempt, { type: "creating" });
s = billingAttemptReducer(s, { type: "created", order: { ...order, payment_method: "manual" } });
s = billingAttemptReducer(s, { type: "uploading" });
s = billingAttemptReducer(s, { type: "upload_failed" });
assert.equal(s.order.id, "order-1");
assert.equal(s.phase, "upload_failed");
assert.equal(billingAttemptReducer(s, { type: "creating" }), s);
s = billingAttemptReducer(s, { type: "refreshed", order: { ...order, payment_method: "manual" } });
assert.equal(s.phase, "order_created");
assert.equal(billingAttemptReducer(s, { type: "refreshed", order: { ...order, id: "another" } }), s);
s = billingAttemptReducer(s, { type: "refreshed", order: { ...order, status: "active" } });
assert.equal(billingOrderState(s.order), "active");
s = billingAttemptReducer(s, { type: "uploading" });
assert.equal(billingAttemptReducer(s, { type: "uploaded", order: { ...order, id: "another" } }), s);
s = billingAttemptReducer(initialBillingAttempt, { type: "creating" });
s = billingAttemptReducer(s, { type: "create_failed" });
assert.equal(s.phase, "reconcile");
assert.equal(billingAttemptReducer(s, { type: "creating" }), s);
assert.equal(billingAttemptReducer(s, { type: "reconciled", order: null }).phase, "reconcile");
assert.equal(billingAttemptReducer(s, { type: "reconciled", order }).phase, "order_created");
console.log("Billing flow checks passed");
