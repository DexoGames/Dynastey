import { createRoot } from "react-dom/client";
import { Root } from "./Root";
import { startCounting } from "./account/dexo-count.js";
import "./styles/globals.css";

startCounting("dynastey");
createRoot(document.getElementById("root")!).render(<Root />);
