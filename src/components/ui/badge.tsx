import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground hover:bg-primary/80",
        secondary: "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
        destructive: "border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/80",
        outline: "text-foreground",
        // Status variants
        backlog: "border-transparent bg-muted text-muted-foreground",
        "in-progress": "border-transparent bg-primary/10 text-primary",
        "in-review": "border-transparent bg-purple-100 text-purple-700",
        blocked: "border-transparent bg-destructive/10 text-destructive",
        done: "border-transparent bg-green-100 text-green-700",
        // Priority variants
        low: "border-transparent bg-muted text-muted-foreground",
        medium: "border-transparent bg-amber-100 text-amber-700",
        high: "border-transparent bg-orange-100 text-orange-700",
        critical: "border-transparent bg-destructive/10 text-destructive",
        // Type variants
        task: "border-transparent bg-primary/10 text-primary",
        bug: "border-transparent bg-destructive/10 text-destructive",
        story: "border-transparent bg-green-100 text-green-700",
        // Role variants
        admin: "border-transparent bg-primary/10 text-primary",
        manager: "border-transparent bg-purple-100 text-purple-700",
        teamlead: "border-transparent bg-amber-100 text-amber-700",
        member: "border-transparent bg-green-100 text-green-700",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
