import { Badge } from "@/components/ui/badge";
import { TicketPriority } from "@/types";

const priorityVariantMap: Record<TicketPriority, "low" | "medium" | "high" | "critical"> = {
  "Low": "low",
  "Medium": "medium",
  "High": "high",
  "Critical": "critical",
};

interface PriorityBadgeProps {
  priority: TicketPriority;
  className?: string;
}

export function PriorityBadge({ priority, className }: PriorityBadgeProps) {
  return (
    <Badge variant={priorityVariantMap[priority]} className={className}>
      {priority}
    </Badge>
  );
}
