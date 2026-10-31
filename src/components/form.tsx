import type { ComponentProps } from "react";

const control =
  "w-full rounded-sm border border-line-2 bg-surface px-[13px] py-[11px] text-ink outline-none transition focus:border-jade focus:ring-3 focus:ring-jade/20";

export function TextField({ id, label, hint, ...input }: { id: string; label: string; hint?: string } & ComponentProps<"input">) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-xs font-semibold text-ink-2">
        {label}
      </label>
      <input id={id} name={id} className={control} {...input} />
      {hint && <p className="text-xs text-ink-3">{hint}</p>}
    </div>
  );
}

export function TextArea({ id, label, ...rest }: { id: string; label: string } & ComponentProps<"textarea">) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-xs font-semibold text-ink-2">
        {label}
      </label>
      <textarea id={id} name={id} className={`${control} min-h-[110px] resize-y`} {...rest} />
    </div>
  );
}

export function SelectField({ id, label, children, ...rest }: { id: string; label: string } & ComponentProps<"select">) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-xs font-semibold text-ink-2">
        {label}
      </label>
      <select id={id} name={id} className={control} {...rest}>
        {children}
      </select>
    </div>
  );
}
