import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Icon, type IconName } from "./icon";

// Mirrors the Figma "Button" component: Style = Primary | Secondary | Glow, Size = Md | Sm.
type ButtonStyle = "primary" | "secondary" | "glow";
type ButtonSize = "md" | "sm";

const STYLE: Record<ButtonStyle, string> = {
  primary: "bg-jade text-on-accent hover:bg-jade-strong shadow-[0_6px_18px_-8px_var(--jade)]",
  secondary: "bg-surface text-ink border border-line-2 hover:border-jade",
  glow: "bg-glow text-night hover:brightness-110",
};
const SIZE: Record<ButtonSize, string> = {
  md: "px-4 py-2.5 text-sm",
  sm: "px-3 py-[7px] text-[13px]",
};

export function buttonClass(style: ButtonStyle = "primary", size: ButtonSize = "md") {
  return `inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-sm font-semibold transition active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 ${STYLE[style]} ${SIZE[size]}`;
}

type ButtonProps = ComponentProps<"button"> & { variant?: ButtonStyle; size?: ButtonSize; icon?: IconName };

export function Button({ variant = "primary", size = "md", icon, className = "", children, ...rest }: ButtonProps) {
  return (
    <button className={`${buttonClass(variant, size)} ${className}`} {...rest}>
      {icon && <Icon name={icon} size={size === "md" ? 16 : 14} />}
      {children}
    </button>
  );
}

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  icon,
  children,
}: {
  href: string;
  variant?: ButtonStyle;
  size?: ButtonSize;
  icon?: IconName;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={buttonClass(variant, size)}>
      {icon && <Icon name={icon} size={size === "md" ? 16 : 14} />}
      {children}
    </Link>
  );
}

// Mirrors the Figma "Status Chip" component. Color always comes with a text label.
export type Status = "not_started" | "in_progress" | "submitted" | "graded" | "missing" | "due_soon";

const CHIP: Record<Status, [string, string]> = {
  not_started: ["Not started", "bg-surface-2 text-ink-2 border border-line"],
  in_progress: ["In progress", "bg-blue-soft text-blue"],
  submitted: ["Submitted", "bg-sash-soft text-sash"],
  graded: ["Graded", "bg-jade-soft text-jade-strong"],
  missing: ["Missing", "bg-red-soft text-red"],
  due_soon: ["Due soon", "bg-gold-soft text-gold"],
};

export function StatusChip({ status, label }: { status: Status; label?: string }) {
  const [text, cls] = CHIP[status];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-[9px] py-[3px] text-xs font-semibold ${cls}`}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {label ?? text}
    </span>
  );
}

export function Card({ className = "", children }: { className?: string; children: ReactNode }) {
  return <section className={`min-w-0 rounded-md border border-line bg-surface p-5 ${className}`}>{children}</section>;
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[30px] font-bold leading-tight max-sm:text-2xl">{title}</h1>
        {description && <p className="mt-1 text-ink-2">{description}</p>}
      </div>
      {actions}
    </div>
  );
}

export function EmptyState({ icon, title, children }: { icon: IconName; title: string; children?: ReactNode }) {
  return (
    <Card className="grid justify-items-center gap-3 py-12 text-center">
      <span className="grid size-12 place-items-center rounded-md bg-jade-soft text-jade-strong">
        <Icon name={icon} size={22} />
      </span>
      <h2 className="text-lg font-semibold">{title}</h2>
      {children && <div className="max-w-[46ch] text-ink-2">{children}</div>}
    </Card>
  );
}
