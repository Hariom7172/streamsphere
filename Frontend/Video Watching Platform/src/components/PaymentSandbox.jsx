import { useState } from "react";
import { useAction, useResource } from "../hooks/useResource";
import { ActionError, Pager } from "./common/Feedback";
import { toast } from "../services/toast";
import api from "../services/api";

let checkoutScript;
function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  checkoutScript ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = resolve;
    script.onerror = () => { checkoutScript = null; reject(new Error("Checkout unavailable")); };
    document.head.append(script);
  });
  return checkoutScript;
}

export default function PaymentSandbox() {
  const [page, setPage] = useState(1);
  const feed = useResource("/payments/status?page=" + page);
  const action = useAction();
  const [choice, setChoice] = useState("plus");
  if (!feed.data?.enabled) return null;
  const { openOrder, plans = [] } = feed.data;
  const planId = openOrder ? openOrder.planId : plans.length ? choice : undefined;
  const plan = plans.find(item => item.id === planId);
  const amount = openOrder?.amount ?? plan?.amount ?? feed.data.amount;
  function checkout() {
    action.run(async () => {
      await loadCheckout();
      const { data: { data: order } } = await api.post("/payments/checkout", { planId });
      if (order.amount !== amount || order.planId !== planId) throw new Error("Test order changed. Refresh your account.");
      if (!order.key.startsWith("rzp_test_")) throw new Error("Only test keys are supported");
      const result = await new Promise(resolve => {
        const dialog = new window.Razorpay({
          key: order.key, amount: order.amount, currency: "INR", order_id: order.orderId,
          name: "StreamSphere · Test mode", description: "30-day sandbox membership " + (plan?.name || ""),
          handler: payment => resolve({ payment }),
          modal: { ondismiss: () => resolve({ cancelled: true }) },
          retry: { enabled: false },
        });
        dialog.on("payment.failed", () => { resolve({ failed: true }); dialog.close(); });
        dialog.open();
      });
      const path = result.payment ? "verify" : result.cancelled ? "cancel" : "reconcile";
      const response = await api.post("/payments/" + path, {
        orderId: order.orderId, paymentId: result.payment?.razorpay_payment_id,
        signature: result.payment?.razorpay_signature,
      });
      toast("Test order · " + response.data.data.state);
      feed.reload();
    });
  }
  return <section className="panel space-y-4">
    <h2>Test membership</h2>
    {!!plans.length && !openOrder && <label>Test plan
      <select className="field" disabled={action.pending} value={choice} onChange={e => setChoice(e.target.value)}>
        {plans.map(item => <option key={item.id} value={item.id}>{item.name} · ₹{item.amount / 100}</option>)}
      </select>
    </label>}
    <p>Razorpay sandbox · {plan?.name || "Legacy order"} · 30 days · ₹{(amount/100).toFixed(2)}. Test instruments only. Free follows are separate.</p>
    <p role="status">{feed.data.entitled ? "Test membership active" : "No active test membership"}</p>
    {!feed.data.entitled && <button className="btn" disabled={action.pending} onClick={checkout}>Open test checkout</button>}
    <ActionError action={action} />
    <h3>Test payment history</h3>
    {feed.data.items.length === 0 && <p>No test orders yet.</p>}
    {feed.data.items.map(row => <div className="row" key={row.orderId || row.createdAt}>
      <span>{new Date(row.createdAt).toLocaleDateString()} · {row.planId || "Test"} · ₹{(row.amount/100).toFixed(2)} · {row.state}</span>
      {row.expiresAt && <span>Term ends {new Date(row.expiresAt).toLocaleDateString()}</span>}
      {row.orderId && <button className="btn secondary" disabled={action.pending} onClick={() => action.run(async () => {
        await api.post("/payments/reconcile", { orderId: row.orderId });
        feed.reload();
      })}>Check status</button>}
    </div>)}
    <Pager data={feed.data} onPage={setPage} />
  </section>;
}
