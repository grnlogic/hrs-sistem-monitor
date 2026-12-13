import type * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center rounded-md border px-2 py-0.5 text-[14px] font-medium focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:ring-offset-2",
  {
    variants: {
      variant: {
        default: "border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]",
        secondary: "border-[var(--line)] bg-[var(--sunken)] text-[var(--ink2)]",
        destructive: "border-[var(--danger)] bg-[var(--surface)] text-[var(--danger)]",
        outline: "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
)

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
