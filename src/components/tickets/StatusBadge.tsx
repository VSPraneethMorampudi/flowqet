import { Badge } from "@/components/ui/badge";
import { TicketStatus } from "@/types";

const statusVariantMap: Record<TicketStatus, "backlog" | "in-progress" | "in-review" | "blocked" | "done"> = {
  "Backlog": "backlog",
  "In Progress": "in-progress",
  "In Review": "in-review",
  "Blocked": "blocked",
  "Done": "done",
};

interface StatusBadgeProps {
  status: TicketStatus;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  return (
    <Badge variant={statusVariantMap[status]} className={className}>
      {status}
    </Badge>
  );
}
