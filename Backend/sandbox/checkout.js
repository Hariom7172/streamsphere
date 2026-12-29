// Separate from the Express application. No live-mode keys, customer records or entitlements.
export async function createTestCheckout({ key, price, requestId }, transport = fetch) {
  if (!/^sk_test_[a-zA-Z0-9]+$/.test(key || "") || !/^price_[a-zA-Z0-9]+$/.test(price || "")) {
    throw new Error("Provide a Stripe sandbox key and a recurring sandbox price");
  }
  if (!/^[a-zA-Z0-9-]{8,80}$/.test(requestId || "")) throw new Error("Missing sandbox request ID");
  const body = new URLSearchParams({
    mode: "subscription",
    "line_items[0][price]": price,
    "line_items[0][quantity]": "1",
    success_url: "http://localhost:5173/?sandbox=returned",
    cancel_url: "http://localhost:5173/?sandbox=cancelled",
  });
  const response = await transport("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(10000),
    headers: { Authorization: "Bearer " + key, "Idempotency-Key": requestId },
    body,
  });
  if (!response.ok) throw new Error("Sandbox checkout unavailable");
  const session = await response.json();
  if (session.livemode !== false || !session.id?.startsWith("cs_test_") ||
      !session.url?.startsWith("https://checkout.stripe.com/")) throw new Error("Unexpected sandbox response");
  return session.url;
}
