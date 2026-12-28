import { useNavigate } from "react-router-dom";
import { useFinancialPrivacy } from "../home/useFinancialPrivacy";
import { ReportsPage } from "../reports/ReportsPage";
import "../reports/reportsPrint.css";
import { hasInternalHistory } from "./routes";

export default function ReportsRoutePage() {
  const navigate = useNavigate();
  const [hidden, setHidden] = useFinancialPrivacy();
  return (
    <ReportsPage
      role="owner"
      initialHideAmounts={hidden}
      onPrivacyChange={setHidden}
      onBack={() =>
        hasInternalHistory()
          ? navigate(-1)
          : navigate("/more", { replace: true })
      }
    />
  );
}
