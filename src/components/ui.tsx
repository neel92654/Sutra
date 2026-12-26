import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Database,
  Info,
  Search,
  X,
} from 'lucide-react';

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

export function StatusBadge({
  children,
  tone = 'neutral',
  withIcon = false,
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  withIcon?: boolean;
}) {
  const styles: Record<BadgeTone, string> = {
    neutral: 'bg-slate-100 text-[#172B3A] border-[#D7E0E8]',
    success: 'bg-[#DCFCE7] text-[#166534] border-[#86EFAC]',
    warning: 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]',
    danger: 'bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]',
    info: 'bg-[#DBEAFE] text-[#1E40AF] border-[#93C5FD]',
  };

  const Icon =
    tone === 'success'
      ? CheckCircle2
      : tone === 'warning'
      ? AlertTriangle
      : tone === 'danger'
      ? AlertCircle
      : tone === 'info'
      ? Info
      : null;

  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium ${styles[tone]}`}
    >
      {withIcon && Icon && <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      {children}
    </span>
  );
}

export function SourcePill({
  name,
  updated,
  onClick,
}: {
  name: string;
  updated?: string;
  onClick?: () => void;
}) {
  const Tag = onClick ? 'button' : 'span';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-md border border-[#718096]/60 bg-white px-2.5 py-1 text-xs text-[#475569] ${
        onClick
          ? 'transition-colors hover:border-[#0F5B66] hover:bg-[#E6F2F3] hover:text-[#123B52]'
          : ''
      }`}
    >
      <Database className="h-3.5 w-3.5 text-[#174A7E]" aria-hidden="true" />
      <span className="font-medium text-[#172B3A]">{name}</span>
      {updated && <span className="text-[#475569]">· {updated}</span>}
    </Tag>
  );
}

export function Panel({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-lg border border-[#D7E0E8] bg-white ${className}`}>
      {children}
    </div>
  );
}

export function PanelHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D7E0E8] px-4 py-3.5">
      <div>
        <h2 className="text-[15px] font-semibold text-[#123B52]">{title}</h2>
        {subtitle && <p className="mt-0.5 text-[13px] text-[#475569]">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Button({
  children,
  onClick,
  variant = 'secondary',
  size = 'md',
  type = 'button',
  disabled = false,
  className = '',
  title,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'sm' | 'md';
  type?: 'button' | 'submit';
  disabled?: boolean;
  className?: string;
  title?: string;
}) {
  const variants = {
    primary:
      'bg-[#0F5B66] text-white border-[#0F5B66] hover:bg-[#0B464F] disabled:bg-slate-300 disabled:text-slate-700 disabled:border-slate-300',
    secondary:
      'bg-white text-[#172B3A] border-[#718096] hover:bg-[#F5F7FA] hover:border-[#123B52] disabled:opacity-60',
    ghost:
      'bg-transparent text-[#174A7E] border-transparent hover:bg-[#E6F2F3] hover:text-[#123B52] disabled:opacity-60',
  };
  const sizes = {
    sm: 'px-3 py-1.5 text-[13px]',
    md: 'px-4 py-2 text-[14px]',
  };
  return (
    <button
      type={type}
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-1.5 rounded-md border font-medium transition-colors ${variants[variant]} ${sizes[size]} ${className}`}
    >
      {children}
    </button>
  );
}

export function MetricCell({
  label,
  value,
  note,
  onClick,
}: {
  label: string;
  value: string;
  note?: string;
  onClick?: () => void;
}) {
  const interactive = Boolean(onClick);
  return (
    <div
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      onClick={onClick}
      onKeyDown={(e) => {
        if (onClick && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onClick();
        }
      }}
      className={`px-4 py-4 text-left ${
        interactive ? 'cursor-pointer transition-colors hover:bg-[#E6F2F3]/50' : ''
      }`}
    >
      <div className="text-[13px] font-medium text-[#475569]">{label}</div>
      <div className="tabular-nums mt-1 text-2xl font-semibold tracking-tight text-[#123B52]">
        {value}
      </div>
      {note && <div className="mt-1 text-xs text-[#475569]">{note}</div>}
    </div>
  );
}

export function QueryInput({
  value,
  onChange,
  onSubmit,
  placeholder = 'Ask a question about loans, branches, or reports...',
  size = 'md',
  autoFocus = false,
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  placeholder?: string;
  size?: 'md' | 'lg';
  autoFocus?: boolean;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
    >
      <div
        className={`flex flex-1 items-center rounded-lg border border-[#718096] bg-white transition-colors focus-within:border-[#0F5B66] focus-within:ring-2 focus-within:ring-[#0F5B66]/20 ${
          size === 'lg' ? 'px-3.5 py-2.5' : 'px-3 py-2'
        }`}
      >
        <Search className="mr-2.5 h-4 w-4 shrink-0 text-[#475569]" aria-hidden="true" />
        <input
          type="text"
          value={value}
          autoFocus={autoFocus}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-label="Ask Sutra a question"
          className={`w-full bg-transparent text-[#172B3A] placeholder:text-[#526071] focus:outline-none ${
            size === 'lg' ? 'text-[15px]' : 'text-[14px]'
          }`}
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="Clear query"
            className="ml-1 rounded p-1 text-[#475569] hover:bg-slate-100 hover:text-[#172B3A]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      <Button
        type="submit"
        variant="primary"
        className={size === 'lg' ? 'px-5 py-2.5 text-[14px]' : 'px-4 py-2 text-[14px]'}
      >
        <span>Find information</span>
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Button>
    </form>
  );
}

export function SimpleBarChart({
  data,
  unit = '',
  barColor = '#0F5B66',
}: {
  data: { label: string; value: number; subtitle?: string }[];
  unit?: string;
  barColor?: string;
}) {
  const max = Math.max(...data.map((d) => d.value), 1);

  return (
    <div className="space-y-3.5">
      {data.map((item) => {
        const pct = Math.max((item.value / max) * 100, item.value > 0 ? 4 : 0);
        return (
          <div key={item.label} className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2 text-[13px]">
              <span className="font-medium text-[#172B3A]">{item.label}</span>
              <span className="tabular-nums text-[#475569]">
                <strong className="font-semibold text-[#123B52]">
                  {item.value}
                  {unit}
                </strong>
                {item.subtitle ? (
                  <span className="ml-1.5 text-xs text-[#475569]">{item.subtitle}</span>
                ) : null}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full border border-[#D7E0E8] bg-[#F5F7FA]">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${pct}%`, backgroundColor: barColor }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function DualBarTrendChart({
  data,
}: {
  data: { month: string; pending: number; processed: number }[];
}) {
  const max = Math.max(...data.flatMap((d) => [d.pending, d.processed]), 1);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-4 text-xs font-medium text-[#475569]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#0F5B66]" />
          Processed
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#123B52]/40 border border-[#123B52]" />
          Pending at snapshot
        </span>
      </div>
      <div className="grid h-44 grid-cols-6 items-end gap-3 border-b border-[#718096] pb-2 pt-4">
        {data.map((d) => (
          <div key={d.month} className="flex h-full flex-col items-center justify-end gap-1.5">
            <div className="flex h-full w-full items-end justify-center gap-1">
              <div
                title={`${d.month}: ${d.processed} processed`}
                className="w-3.5 rounded-t bg-[#0F5B66] transition-all sm:w-4"
                style={{ height: `${Math.max((d.processed / max) * 100, 6)}%` }}
              />
              <div
                title={`${d.month}: ${d.pending} pending`}
                className="w-3.5 rounded-t border border-[#123B52] bg-[#123B52]/35 transition-all sm:w-4"
                style={{ height: `${Math.max((d.pending / max) * 100, 6)}%` }}
              />
            </div>
            <span className="text-xs font-medium text-[#475569]">{d.month}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#718096] bg-[#F5F7FA] px-6 py-10 text-center">
      <p className="text-[15px] font-semibold text-[#123B52]">{title}</p>
      <p className="mt-1 max-w-sm text-[13px] text-[#475569]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function DemoNoticeBanner({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#D7E0E8] bg-white text-[#475569] ${
        compact ? 'px-3 py-2 text-xs' : 'px-3.5 py-2.5 text-[13px]'
      }`}
    >
      <span className="flex items-start gap-2">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#174A7E]" aria-hidden="true" />
        <span>
          <span className="font-semibold text-[#172B3A]">Simulated workspace data:</span> All
          branches, loan applications, and source connections shown here are fictional demonstration
          records.
        </span>
      </span>
    </div>
  );
}

export function Toast({
  message,
  onDismiss,
}: {
  message: string | null;
  onDismiss: () => void;
}) {
  if (!message) return null;
  return (
    <div
      role="status"
      className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-lg border border-[#166534] bg-[#DCFCE7] px-4 py-2.5 text-[13px] font-medium text-[#166534] shadow-md"
    >
      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="ml-1 rounded p-0.5 hover:bg-emerald-200/70"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
