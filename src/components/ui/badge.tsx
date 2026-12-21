import * as React from "react"
import { cn } from "@/lib/utils"

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "secondary" | "destructive" | "outline" | "success" | "warning" | "info";
}

function Badge({
  className,
  variant = "default",
  ...props
}: BadgeProps) {
  const variants: Record<NonNullable<BadgeProps["variant"]>, string> = {
    default: "bg-slate-900 text-white border-slate-900 hover:bg-slate-800",
    secondary: "bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100",
    destructive: "bg-rose-100 text-rose-900 border-rose-300 hover:bg-rose-200",
    outline: "text-slate-800 border-slate-300 bg-white",
    success: "bg-emerald-100 text-emerald-900 border-emerald-300 hover:bg-emerald-200",
    warning: "bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200",
    info: "bg-sky-100 text-sky-900 border-sky-300 hover:bg-sky-200",
  }

  return (
    <div
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
        variants[variant],
        className
      )}
      {...props}
    />
  )
}

export { Badge }
