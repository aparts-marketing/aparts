import { useNavigate } from "react-router-dom";
import { BrandLogo } from "../brand";
import { Button, Card } from "../design-system/components";

/**
 * Branded 404 page rendered for unknown application routes.
 */
export function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center py-8 sm:py-12">
      <Card
        padding="lg"
        className="flex w-full flex-col items-center gap-4 text-center"
      >
        <BrandLogo variant="light" width={152} />

        <div className="flex flex-col gap-1.5">
          <span className="ds-numeric text-[12px] font-semibold uppercase tracking-[0.06em] text-fg-brand">
            Error 404
          </span>
          <h1
            data-testid="not-found-heading"
            className="text-[22px] font-bold leading-7 tracking-[-0.025em] text-fg-primary"
          >
            Page not found
          </h1>
          <p className="text-[14px] leading-5 text-fg-secondary">
            The page you are looking for does not exist or may have been moved.
          </p>
        </div>

        <Button
          variant="primary"
          onClick={() => navigate("/", { replace: true })}
        >
          Go to Home
        </Button>
      </Card>
    </div>
  );
}
