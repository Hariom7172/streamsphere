import test from "node:test";
import assert from "node:assert/strict";
import { createTestCheckout } from "../sandbox/checkout.js";

test("sandbox checkout is test-only and requests one recurring price", async () => {
  const settings = { key: "sk_test_dummy", price: "price_dummy", requestId: "demo-run-1" };
  let calls = 0;
  async function provider(url, request) {
    calls++;
    assert.equal(url, "https://api.stripe.com/v1/checkout/sessions");
    assert.equal(request.headers["Idempotency-Key"], settings.requestId);
    assert.equal(request.body.get("mode"), "subscription");
    assert.equal(request.body.get("line_items[0][price]"), settings.price);
    assert.equal(request.body.get("line_items[0][quantity]"), "1");
    return Response.json({ id: "cs_test_mock", livemode: false, url: "https://checkout.stripe.com/mock" });
  }
  await assert.rejects(createTestCheckout({ ...settings, key: "invalid" }, provider));
  assert.equal(calls, 0);
  assert.equal(await createTestCheckout(settings, provider), "https://checkout.stripe.com/mock");
  assert.equal(calls, 1);
  await assert.rejects(createTestCheckout(settings, async () => Response.json({ livemode: true })));
  await assert.rejects(createTestCheckout(settings, async () => new Response(null, { status: 500 })));
});
