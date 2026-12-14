"use client";

import { useEffect, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { CheckIcon, XIcon } from "@/components/icons";

/* ---------- Button ---------- */
type BtnVariant = "primary" | "secondary" | "ghost" | "danger" | "dangerGhost";
type BtnSize = "sm" | "md" | "lg";

const btnBase = "inline-flex items-center justify-center gap-1.5 font-medium rounded-md transition-colors duration-100 select-none whitespace-nowrap";
const btnVariants: Record<BtnVariant, string> = {
  primary: "bg-accent text-white hover:bg-accent-hover",
  secondary: "bg-bg-panel text-text-primary border border-border-strong hover:bg-bg-hover",
  ghost: "text-text-secondary hover:bg-bg-hover hover:text-text-primary",
  danger: "bg-danger text-white hover:opacity-90",
  dangerGhost: "text-danger hover:bg-red-50",
};
const btnSizes: Record<BtnSize, string> = {
  sm: "h-7 px-2.5 text-xs",
  md: "h-8 px-3 text-[13px]",
  lg: "h-9 px-4 text-sm",
};

export function Button({ variant = "secondary", size = "md", loading, className = "", children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: BtnSize; loading?: boolean }) {
  return (
    <button className={`${btnBase} ${btnVariants[variant]} ${btnSizes[size]} ${className}`} disabled={loading || props.disabled} {...props}>
      {loading ? <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden /> : null}
      {children}
    </button>
  );
}

export function IconButton({ label, className = "", children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button aria-label={label} title={label} className={`inline-flex h-7 w-7 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-bg-hover hover:text-text-primary ${className}`} {...props}>
      {children}
    </button>
  );
}

/* ---------- Fields ---------- */
const fieldCls = "w-full rounded-md border border-border-strong bg-bg-input px-2.5 py-1.5 text-[13px] text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25 disabled:opacity-60";

export function Field({ label, hint, error, htmlFor, children }: { label: string; hint?: string; error?: string; htmlFor: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={htmlFor} className="text-xs font-medium text-text-secondary">{label}</label>
      {children}
      {error ? <p className="text-xs text-danger" role="alert">{error}</p> : hint ? <p className="text-xs text-text-muted">{hint}</p> : null}
    </div>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${fieldCls} ${props.className ?? ""}`} />;
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${fieldCls} resize-y ${props.className ?? ""}`} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${fieldCls} ${props.className ?? ""}`} />;
}

export function Checkbox({ checked, onChange, label, ariaLabel }: { checked: boolean; onChange: (v: boolean) => void; label?: string; ariaLabel?: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={ariaLabel ?? label}
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-2"
    >
      <span className={`flex h-4 w-4 items-center justify-center rounded-[4px] border transition-colors ${checked ? "border-transparent bg-accent text-white" : "border-border-strong bg-bg-panel text-transparent"}`}>
        <CheckIcon size={11} strokeWidth={3} />
      </span>
      {label ? <span className="text-[13px]">{label}</span> : null}
    </button>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className="inline-flex items-center gap-2">
      <span className={`relative h-5 w-9 rounded-full transition-colors ${checked ? "bg-accent" : "bg-border-strong"}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${checked ? "left-[18px]" : "left-0.5"}`} />
      </span>
      <span className="text-[13px]">{label}</span>
    </button>
  );
}

/* ---------- Avatar / Badge ---------- */
const AVATAR_COLORS = ["#2383e2", "#2f9e6e", "#d9930d", "#d6456b", "#7b5ea7", "#0f8b8d", "#787774"];

export function Avatar({ name, size = 24, color }: { name: string; size?: number; color?: string }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "?";
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const bg = color ?? AVATAR_COLORS[hash % AVATAR_COLORS.length];
  return (
    <span aria-hidden className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white" style={{ width: size, height: size, background: bg, fontSize: Math.max(9, size * 0.38) }}>
      {initials}
    </span>
  );
}

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "accent" | "success" | "danger" | "warn" }) {
  const tones: Record<string, string> = {
    neutral: "bg-bg-active text-text-secondary",
    accent: "bg-accent/10 text-accent",
    success: "bg-emerald-50 text-emerald-700",
    danger: "bg-red-50 text-danger",
    warn: "bg-amber-50 text-amber-700",
  };
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${tones[tone]}`}>{children}</span>;
}

/* ---------- Menu ---------- */
export function Menu({ open, onClose, children, align = "left" }: { open: boolean; onClose: () => void; children: ReactNode; align?: "left" | "right" }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    const onClick = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onClose(); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("mousedown", onClick); };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div ref={ref} role="menu" className={`dp-anim-pop absolute z-50 min-w-[180px] rounded-lg border border-border-subtle bg-bg-panel p-1 shadow-[var(--shadow-pop)] ${align === "right" ? "right-0" : "left-0"} top-full mt-1`}>
      {children}
    </div>
  );
}

export function MenuItem({ children, onClick, danger, disabled }: { children: ReactNode; onClick?: () => void; danger?: boolean; disabled?: boolean }) {
  return (
    <button type="button" role="menuitem" disabled={disabled} onClick={onClick} className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[13px] transition-colors hover:bg-bg-hover disabled:opacity-50 ${danger ? "text-danger" : "text-text-primary"}`}>
      {children}
    </button>
  );
}

/* ---------- Modal ---------- */
export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const prev = document.activeElement as HTMLElement | null;
    const t = setTimeout(() => panelRef.current?.querySelector<HTMLElement>("input,textarea,select,button")?.focus(), 30);
    return () => { document.removeEventListener("keydown", onKey); clearTimeout(t); prev?.focus?.(); };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto bg-black/35 p-4 pt-[8vh]" role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={panelRef} className={`dp-anim-pop w-full rounded-xl border border-border-subtle bg-bg-panel shadow-[var(--shadow-modal)] ${wide ? "max-w-[640px]" : "max-w-[440px]"}`}>
        <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3">
          <h2 className="text-sm font-semibold">{title}</h2>
          <IconButton label="Close dialog" onClick={onClose}><XIcon size={16} /></IconButton>
        </div>
        <div className="px-4 py-4">{children}</div>
      </div>
    </div>
  );
}

/* ---------- Toast ---------- */
export interface ToastItem { id: number; kind: "success" | "error" | "info"; message: string }

export function Toasts({ toasts, dismiss }: { toasts: ToastItem[]; dismiss: (id: number) => void }) {
  return (
    <div className="pointer-events-none fixed bottom-4 left-1/2 z-[100] flex w-full max-w-sm -translate-x-1/2 flex-col items-center gap-2 px-4" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} role="status" className={`dp-anim-fade pointer-events-auto flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-[13px] shadow-[var(--shadow-pop)] ${t.kind === "error" ? "bg-danger text-white" : "bg-text-primary text-white"}`}>
          <span className="flex-1">{t.message}</span>
          <button aria-label="Dismiss notification" onClick={() => dismiss(t.id)} className="opacity-80 hover:opacity-100"><XIcon size={14} /></button>
        </div>
      ))}
    </div>
  );
}

export function useToasts() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const push = (kind: ToastItem["kind"], message: string) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-2), { id, kind, message }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4200);
  };
  return { toasts, push, dismiss: (id: number) => setToasts((prev) => prev.filter((t) => t.id !== id)) };
}

/* ---------- States ---------- */
export function EmptyState({ icon, title, hint, action }: { icon: ReactNode; title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-10 text-center">
      <div className="text-text-muted">{icon}</div>
      <p className="text-sm font-medium text-text-primary">{title}</p>
      {hint ? <p className="max-w-[280px] text-xs text-text-muted">{hint}</p> : null}
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-10 text-center" role="alert">
      <p className="text-sm font-medium text-danger">Something went wrong</p>
      <p className="max-w-[320px] text-xs text-text-secondary">{message}</p>
      {onRetry ? <Button size="sm" onClick={onRetry}>Try again</Button> : null}
    </div>
  );
}

export function SkeletonGrid() {
  return (
    <div className="flex h-full flex-col gap-2 p-4" aria-label="Loading calendar">
      <div className="dp-skeleton h-6 w-48" />
      <div className="grid flex-1 grid-cols-7 gap-2">
        {Array.from({ length: 14 }).map((_, i) => <div key={i} className="dp-skeleton h-24" />)}
      </div>
    </div>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded border border-border-strong bg-bg-hover px-1.5 py-0.5 font-sans text-[11px] font-medium text-text-secondary">{children}</kbd>;
}
