import { Link } from "react-router-dom";
import PlanCards from "./PlanCards";
import { useMembership } from "../context/useMembership";
import { useAuth } from "../context/useAuth";
import { useAction } from "../hooks/useResource";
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

export default function PaymentSandbox({ pricing }) {
  const { user } = useAuth();
  const { data, error, saved, refresh, setPage, label } = useMembership();
  const action = useAction();
  const order = data?.openOrder;
  function checkout(plan) {
    const planId = plan?.id;
    const amount = plan?.amount ?? order?.amount;
    action.run(async () => {
      try {
        await loadCheckout();
        const { data: { data: order } } = await api.post("/payments/checkout", { planId });
        if (order.currency !== "INR" || order.amount !== amount || order.planId !== planId) throw new Error("Test order changed. Refresh your account.");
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
        if (result.payment && result.payment.razorpay_order_id !== order.orderId) {
          throw new Error("Checkout order mismatch");
        }
        const path = result.payment ? "verify" : result.cancelled ? "cancel" : "reconcile";
        const response = await api.post("/payments/" + path, {
          orderId: order.orderId, paymentId: result.payment?.razorpay_payment_id,
          signature: result.payment?.razorpay_signature,
        });
        toast("Test order · " + response.data.data.state);
      } finally { saved(); }
    });
  }
  const summary = <>
    <ActionError action={action} />
    {order && <div className="panel space-y-3">
      <p role="status">{order.entitled ? label + " active until " + new Date(order.expiresAt).toLocaleString("en-IN") :
        "Test order · " + order.state + ". Access starts only after verified capture."}</p>
      {["failed","cancelled"].includes(order.state) && <p>Resume the same order to retry. Switching plans is locked while a late payment is possible.</p>}
      {!order.orderId && <p>Waiting for order confirmation. Do not pay again.</p>}
      {!order.entitled && order.orderId && <div className="row">
        {!order.planId && <button className="btn" disabled={action.pending} onClick={() => checkout()}>Resume legacy order</button>}
        {["reconcile", ...(order.state === "pending" ? ["cancel"] : [])].map(path =>
          <button key={path} className="btn secondary" disabled={action.pending} onClick={() => action.run(async () => {
            await api.post("/payments/" + path, { orderId:order.orderId });
            saved();
          })}>{path === "cancel" ? "Cancel checkout" : "Check payment status"}</button>)}
      </div>}
    </div>}
  </>;
  if (pricing) return <PlanCards user={user} catalog={data} checkout={checkout} busy={action.pending}
    retry={refresh} error={error}>{summary}</PlanCards>;
  return <section className="panel space-y-4">
    <h2>Membership</h2>
    <Link className="link" to="/plans">{label ? label + " plan · " : ""}Compare plans</Link>
    {data?.enabled && <>
    {summary}
    <h3>Test payment history</h3>
    {data.items.length === 0 && <p>No test orders yet.</p>}
    {data.items.map(row => <div className="row" key={row.orderId || row.createdAt}>
      <span>{new Date(row.createdAt).toLocaleDateString()} · {row.planId || "Test"} · ₹{(row.amount/100).toFixed(2)} · {row.state}</span>
      {row.expiresAt && <span>Term ends {new Date(row.expiresAt).toLocaleDateString()}</span>}
      {row.orderId && <button className="btn secondary" disabled={action.pending} onClick={() => action.run(async () => {
        await api.post("/payments/reconcile", { orderId: row.orderId });
        saved();
      })}>Check status</button>}
    </div>)}
    <Pager data={data} onPage={setPage} />
    </>}
  </section>;
}
