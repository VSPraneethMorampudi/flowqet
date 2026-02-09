import { cn } from "@/lib/utils";
import { LucideIcon } from "lucide-react";

interface StatCardProps {
  label: string;
  value: string | number;
  icon?: LucideIcon;
  trend?: {
    value: number;
    positive: boolean;
  };
  className?: string;
  iconClassName?: string;
  onClick?: () => void;
}

export function StatCard({ label, value, icon: Icon, trend, className, iconClassName, onClick }: StatCardProps) {
  return (
    <div 
      className={cn(
        "bg-card border border-border rounded-lg md:rounded-xl p-3 md:p-5 transition-colors min-h-[100px] md:min-h-[120px] flex flex-col justify-between",
        onClick && "cursor-pointer hover:bg-accent hover:border-primary/30 active:bg-secondary/30",
        className
      )}
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={(e) => {
        if (onClick && (e.key === 'Enter' || e.key === ' ')) {
          onClick();
        }
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-xs md:text-sm text-muted-foreground mb-1 truncate">{label}</p>
          <p className="text-lg md:text-2xl font-semibold text-foreground">{value}</p>
          {trend && (
            <p
              className={cn(
                "text-xs mt-1",
                trend.positive ? "text-green-600" : "text-destructive"
              )}
            >
              {trend.positive ? "+" : ""}{trend.value}% from last week
            </p>
          )}
        </div>
        {Icon && (
          <div className={cn("p-2 md:p-2.5 rounded-lg bg-primary/10 flex-shrink-0", iconClassName)}>
            <Icon className="w-4 md:w-5 h-4 md:h-5 text-primary" />
          </div>
        )}
      </div>
    </div>
  );
}
