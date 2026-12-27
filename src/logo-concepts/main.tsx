import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter/index.css";
import "../design-system/tokens.css";
import { LogoConceptsPage } from "./LogoConceptsPage";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <LogoConceptsPage />
  </StrictMode>,
);
