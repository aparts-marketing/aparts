import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter/index.css";
import "./tokens.css";
import { DesignSystemPage } from "./DesignSystemPage";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <DesignSystemPage />
  </StrictMode>,
);
