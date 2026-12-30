import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import Recovery from "./components/common/Recovery";
import Viewer from "./viewing";

createRoot(document.getElementById("root")).render(
  <BrowserRouter><Recovery><Viewer /></Recovery></BrowserRouter>
);
