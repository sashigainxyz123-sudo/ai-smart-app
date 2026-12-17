import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import App from "./App.tsx";
import "./index.css";
import { registerSWUpdateHandler } from "./utils/appVersion";

const updateSW = registerSW({ immediate: true });
registerSWUpdateHandler(updateSW);

createRoot(document.getElementById("root")!).render(<App />);
