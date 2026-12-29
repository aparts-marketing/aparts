import { useAuth } from "../auth/AuthContext";
import { CloudCustomers } from "../cloud-customers/CloudCustomers";
import { createCustomerRepository } from "../customers/repository/customerRepository";
import { createCustomerLedgerRepository } from "../customers/repository/customerLedgerRepository";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  CustomersPage,
  type CustomerModuleSection,
} from "../customers/CustomersPage";
import { useFinancialPrivacy } from "../home/useFinancialPrivacy";
import { customerPaths, hasInternalHistory } from "./routes";

export default function CustomerRoutePage({
  section,
}: {
  section: CustomerModuleSection;
}) {
  const user = useAuth().session!.user;
  const location = useLocation();
  if (user.isDemo) return <DemoCustomers section={section} />;
  if (user.role !== "owner") return <p>Owner access required.</p>;
  return (
    <CloudCustomers
      key={user.id + location.pathname + location.search}
      userId={user.id}
      section={section}
    />
  );
}

function DemoCustomers({ section }: { section: CustomerModuleSection }) {
  const [hidden, setHidden] = useFinancialPrivacy();
  const location = useLocation();
  const navigate = useNavigate();
  const accountId = location.state?.customerAccountId ?? null;

  function goBack() {
    if (hasInternalHistory()) navigate(-1);
    else
      navigate(accountId || section !== "customers" ? "/customers" : "/more", {
        replace: true,
      });
  }

  return (
    <>
      <div className="mb-2 flex min-h-touch items-center justify-between gap-2 text-sm">
        {!accountId && (
          <button
            type="button"
            onClick={goBack}
            className="ds-focus-ring inline-flex min-h-touch items-center gap-1.5 rounded-md font-semibold text-fg-brand"
          >
            <ArrowLeft size={18} aria-hidden="true" /> Back
          </button>
        )}
        <span className="ml-auto text-xs text-fg-secondary">
          Sample data · This browser only
        </span>
        <button
          type="button"
          className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md text-fg-secondary hover:bg-surface-subtle"
          aria-label={hidden ? "Show amounts" : "Hide amounts"}
          onClick={() => setHidden((previous) => !previous)}
        >
          {hidden ? <EyeOff size={19} /> : <Eye size={19} />}
        </button>
      </div>
      <CustomersPage
        repository={createCustomerRepository({ integrated: true })}
        ledgerRepository={createCustomerLedgerRepository({ integrated: true })}
        role="owner"
        hideFinancialAmounts={hidden}
        navigation={{
          section,
          accountId,
          changeSection: (next) => navigate(customerPaths[next]),
          openDetails: (id) =>
            navigate(location.pathname, {
              state: { customerAccountId: id },
              replace: !!accountId,
            }),
          closeDetails: goBack,
        }}
      />
    </>
  );
}
