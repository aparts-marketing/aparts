import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter/index.css";
import "../design-system/tokens.css";
import { BrandingAssetsPage } from "./BrandingAssetsPage";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrandingAssetsPage />
  </StrictMode>,
);
