import { Badge } from "@/components/ui/badge";
import { TicketType } from "@/types";

const typeVariantMap: Record<TicketType, "task" | "bug" | "story"> = {
  "Task": "task",
  "Bug": "bug",
  "Story": "story",
};

interface TypeBadgeProps {
  type: TicketType;
  className?: string;
}

export function TypeBadge({ type, className }: TypeBadgeProps) {
  return (
    <Badge variant={typeVariantMap[type]} className={className}>
      {type}
    </Badge>
  );
}
