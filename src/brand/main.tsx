import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter/index.css";
import "../design-system/tokens.css";
import { LogoFinalPage } from "./LogoFinalPage";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <LogoFinalPage />
  </StrictMode>,
);
