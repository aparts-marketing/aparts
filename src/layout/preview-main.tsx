import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter/index.css";
import "../design-system/tokens.css";
import { LayoutPreviewPage } from "./LayoutPreviewPage";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <LayoutPreviewPage />
  </StrictMode>,
);
