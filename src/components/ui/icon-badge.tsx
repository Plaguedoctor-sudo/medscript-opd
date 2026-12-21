import * as React from "react"
import type { LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * Colour-coded symbol tile used across clinical modules so each domain has a
 * consistent, recognisable icon and accent colour (bright but clinical).
 */
export type IconTone =
  | "sky"
  | "teal"
  | "emerald"
  | "violet"
  | "purple"
  | "indigo"
  | "cyan"
  | "amber"
  | "orange"
  | "rose"
  | "slate"

const toneStyles: Record<IconTone, string> = {
  sky: "from-sky-500 to-blue-600 shadow-sky-500/25",
  teal: "from-teal-500 to-cyan-600 shadow-teal-500/25",
  emerald: "from-emerald-500 to-green-600 shadow-emerald-500/25",
  violet: "from-violet-500 to-purple-600 shadow-violet-500/25",
  purple: "from-purple-500 to-fuchsia-600 shadow-purple-500/25",
  indigo: "from-indigo-500 to-blue-600 shadow-indigo-500/25",
  cyan: "from-cyan-500 to-sky-600 shadow-cyan-500/25",
  amber: "from-amber-500 to-orange-600 shadow-amber-500/25",
  orange: "from-orange-500 to-rose-500 shadow-orange-500/25",
  rose: "from-rose-500 to-pink-600 shadow-rose-500/25",
  slate: "from-slate-600 to-slate-800 shadow-slate-600/25",
}

const sizeStyles = {
  sm: "size-8 rounded-lg [&_svg]:size-4",
  md: "size-10 rounded-xl [&_svg]:size-5",
  lg: "size-12 rounded-2xl [&_svg]:size-6",
} as const

export interface IconBadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  icon: LucideIcon
  tone?: IconTone
  size?: keyof typeof sizeStyles
}

function IconBadge({
  icon: Icon,
  tone = "teal",
  size = "md",
  className,
  ...props
}: IconBadgeProps) {
  return (
    <div
      data-slot="icon-badge"
      className={cn(
        "inline-flex shrink-0 items-center justify-center bg-gradient-to-br text-white ring-1 ring-white/20 shadow-md",
        toneStyles[tone],
        sizeStyles[size],
        className
      )}
      {...props}
    >
      <Icon aria-hidden="true" />
    </div>
  )
}

export { IconBadge }
