import { StatusBadge } from "../design-system/components";

export interface CategoryStatusBadgeProps {
  archived: boolean;
}

export function CategoryStatusBadge({ archived }: CategoryStatusBadgeProps) {
  return archived ? (
    <StatusBadge variant="neutral" dot>
      Archived
    </StatusBadge>
  ) : (
    <StatusBadge variant="success" dot>
      Active
    </StatusBadge>
  );
}
