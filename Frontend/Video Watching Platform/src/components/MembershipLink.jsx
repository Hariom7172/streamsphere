import { Link } from "react-router-dom";
import { useMembership } from "../context/useMembership";
export default function MembershipLink() {
  const { label } = useMembership();
  return <Link className="link" to="/plans">{label ? label + " plan" : "Membership plans"}</Link>;
}
