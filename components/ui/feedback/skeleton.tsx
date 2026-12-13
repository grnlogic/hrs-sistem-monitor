import type React from "react"
import { cn } from "@/lib/utils"

function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-lg bg-[var(--sunken)] border border-[var(--line)]", className)} {...props} />
}

export { Skeleton }
