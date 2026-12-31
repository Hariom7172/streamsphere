import { Download } from "lucide-react";
import { useMembership } from "../context/useMembership";
import { useAction } from "../hooks/useResource";
import { ActionError } from "./common/Feedback";
import api from "../services/api";
import MembershipLink from "./MembershipLink";

export default function CreatorExport() {
  const { plan, refresh } = useMembership();
  const action = useAction();
  function download() {
    action.run(async () => {
      try {
        const response = await api.get("/payments/export", { responseType:"blob" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(response.data);
        link.download = "streamsphere-views.csv";
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 10000);
      } catch (error) {
        refresh();
        throw error;
      }
    });
  }
  return <div className="row">
    <MembershipLink />
    {!!plan?.exportLimit && <button className="btn secondary" disabled={action.pending} onClick={download}>
      <Download size={16} />Export top {plan.exportLimit} views (CSV)
    </button>}
    <ActionError action={action} />
  </div>;
}
