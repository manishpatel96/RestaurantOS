import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export function Card({ children, className = '', ...props }) {
  return (
    <div
      className={`bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_14px_rgba(15,23,42,0.04)] hover:shadow-[0_10px_28px_rgba(15,23,42,0.07)] transition-shadow duration-300 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function PageHeader({
  icon: Icon,
  title,
  subtitle,
  badge,
  actions,
  accent = 'from-brand-500 to-brand-400',
}) {
  return (
    <div
      className="animate-fade-slide-up relative overflow-hidden rounded-3xl px-5 py-5 sm:px-7 sm:py-6 text-white shadow-xl shadow-slate-950/10 border border-white/10"
      style={{
        background: `linear-gradient(125deg, var(--brand-secondary, #171923) 0%, #0f172a 58%, rgb(var(--brand-900, 124 45 18)) 100%)`,
      }}
    >
      <div className="pointer-events-none absolute -right-14 -top-14 w-56 h-56 rounded-full bg-brand-500/20 blur-3xl animate-float-slow" />
      <div className="pointer-events-none absolute -left-10 -bottom-16 w-44 h-44 rounded-full bg-brand-400/15 blur-3xl" />

      <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          {Icon && (
            <span
              className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${accent} text-white flex items-center justify-center shadow-lg shadow-brand-500/25 shrink-0`}
            >
              <Icon className="w-6 h-6" />
            </span>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-white truncate">
                {title}
              </h1>
              {badge}
            </div>
            {subtitle && (
              <p className="text-xs sm:text-sm text-white/75 mt-1 leading-relaxed max-w-2xl">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {actions && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
        )}
      </div>
    </div>
  );
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  ...props
}) {
  const variants = {
    primary:
      'bg-gradient-to-r from-brand-600 via-brand-500 to-brand-400 hover:from-brand-700 hover:to-brand-500 text-white shadow-md shadow-brand-600/25 hover:shadow-lg hover:shadow-brand-600/30',
    secondary: 'bg-slate-900 hover:bg-slate-800 text-white shadow-sm',
    outline:
      'bg-white border border-slate-200 hover:border-brand-300 hover:bg-orange-50/40 text-slate-700 shadow-sm',
    glass:
      'bg-white/10 hover:bg-white/20 text-white border border-white/20 backdrop-blur-sm',
    ghost: 'hover:bg-slate-100 text-slate-600',
    danger:
      'bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-700 hover:to-red-700 text-white shadow-sm shadow-rose-600/20',
    success:
      'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-sm shadow-emerald-600/20',
  };
  const sizes = {
    sm: 'px-3 py-1.5 text-xs rounded-xl',
    md: 'px-4 py-2 text-sm rounded-xl',
    lg: 'px-5 py-2.5 text-base rounded-2xl',
  };
  return (
    <button
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 font-bold transition-all duration-200 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Badge({ children, tone = 'slate', className = '' }) {
  const tones = {
    slate: 'bg-slate-100 text-slate-700 border-slate-200',
    orange: 'bg-orange-50 text-orange-700 border-orange-200',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    amber: 'bg-amber-50 text-amber-700 border-amber-200',
    rose: 'bg-rose-50 text-rose-700 border-rose-200',
    sky: 'bg-sky-50 text-sky-700 border-sky-200',
    violet: 'bg-violet-50 text-violet-700 border-violet-200',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-semibold rounded-full border ${tones[tone] || tones.slate} ${className}`}
    >
      {children}
    </span>
  );
}

export function StatCard({ title, value, subtitle, icon: Icon, tone = 'orange', className = '' }) {
  const toneStyles = {
    orange: {
      icon: 'from-orange-500 to-amber-500 shadow-orange-500/25',
      orb: 'bg-orange-400/15',
      border: 'hover:border-orange-200',
    },
    emerald: {
      icon: 'from-emerald-500 to-teal-600 shadow-emerald-500/25',
      orb: 'bg-emerald-400/15',
      border: 'hover:border-emerald-200',
    },
    sky: {
      icon: 'from-sky-500 to-blue-600 shadow-sky-500/25',
      orb: 'bg-sky-400/15',
      border: 'hover:border-sky-200',
    },
    violet: {
      icon: 'from-violet-500 to-purple-600 shadow-violet-500/25',
      orb: 'bg-violet-400/15',
      border: 'hover:border-violet-200',
    },
    rose: {
      icon: 'from-rose-500 to-pink-600 shadow-rose-500/25',
      orb: 'bg-rose-400/15',
      border: 'hover:border-rose-200',
    },
  };
  const st = toneStyles[tone] || toneStyles.orange;
  return (
    <Card
      className={`group animate-fade-slide-up relative overflow-hidden p-5 flex items-start justify-between gap-4 transition-all duration-300 hover:-translate-y-0.5 ${st.border} ${className}`}
    >
      <div
        className={`pointer-events-none absolute -right-6 -bottom-6 w-24 h-24 rounded-full blur-2xl transition-opacity duration-300 opacity-60 group-hover:opacity-100 ${st.orb}`}
      />
      <div className="relative min-w-0">
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">{title}</p>
        <p className="font-display text-2xl sm:text-[26px] font-extrabold text-slate-900 mt-1.5 tabular-nums tracking-tight">
          {value}
        </p>
        {subtitle && <p className="text-xs text-slate-500 mt-1 font-medium">{subtitle}</p>}
      </div>
      {Icon && (
        <div
          className={`relative p-3 rounded-2xl bg-gradient-to-br text-white shadow-lg shrink-0 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3 ${st.icon}`}
        >
          <Icon className="w-5 h-5" />
        </div>
      )}
    </Card>
  );
}

export function Modal({ open, onClose, title, children, maxWidth = 'max-w-lg', placement = 'center' }) {
  useEffect(() => {
    if (!open) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  if (!open) return null;
  return createPortal(
    <div
      onClick={onClose}
      className={`fixed inset-0 z-50 flex justify-center bg-slate-950/65 backdrop-blur-md p-0 sm:p-4 animate-fade-in overflow-hidden ${
        placement === 'top'
          ? 'items-start px-3 pt-3 sm:px-4 sm:pt-5'
          : 'items-end sm:items-center'
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`bg-white ${
          placement === 'top' ? 'rounded-3xl' : 'rounded-t-3xl sm:rounded-3xl'
        } shadow-2xl border border-orange-100/80 w-full ${maxWidth} max-h-[92vh] flex flex-col overflow-hidden animate-scale-pop`}
      >
        <div
          className="relative overflow-hidden flex items-center justify-between px-6 py-4 text-white shrink-0"
          style={{
            background: `linear-gradient(125deg, var(--brand-secondary, #171923) 0%, #0f172a 60%, rgb(var(--brand-900, 124 45 18)) 100%)`,
          }}
        >
          <div className="pointer-events-none absolute -right-8 -top-8 w-28 h-28 rounded-full bg-brand-400/20 blur-2xl" />
          <h3 className="relative font-display text-base sm:text-lg font-extrabold tracking-tight text-white">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="relative w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white flex items-center justify-center transition-all hover:rotate-90"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 sm:p-6 overflow-y-auto custom-scrollbar">{children}</div>
      </div>
    </div>,
    document.body
  );
}

export function Input({ label, className = '', ...props }) {
  return (
    <div className="space-y-1.5">
      {label && <label className="block text-xs font-bold text-slate-700">{label}</label>}
      <input
        className={`w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-brand-500/12 focus:border-brand-500 transition-all ${className}`}
        {...props}
      />
    </div>
  );
}

export function Select({ label, children, className = '', ...props }) {
  return (
    <div className="space-y-1.5">
      {label && <label className="block text-xs font-bold text-slate-700">{label}</label>}
      <select
        className={`w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-slate-900 focus:outline-none focus:ring-4 focus:ring-brand-500/12 focus:border-brand-500 transition-all ${className}`}
        {...props}
      >
        {children}
      </select>
    </div>
  );
}
