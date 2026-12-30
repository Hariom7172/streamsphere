import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import Recovery from "./components/common/Recovery";
import Viewer from "./viewing";
import ViewerAuthProvider from "./context/ViewerAuthProvider";

createRoot(document.getElementById("root")).render(
  <BrowserRouter><Recovery><ViewerAuthProvider><Viewer /></ViewerAuthProvider></Recovery></BrowserRouter>
);
