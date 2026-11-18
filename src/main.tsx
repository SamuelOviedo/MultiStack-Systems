import { createRoot } from "react-dom/client";
import { inject } from '@vercel/analytics';
import { analyticsBeforeSend } from "@/lib/vercelInsights";
import App from "./App.tsx";
import "./index.css";

inject({ beforeSend: analyticsBeforeSend });

createRoot(document.getElementById("root")!).render(<App />);
