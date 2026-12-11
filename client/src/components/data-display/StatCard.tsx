import React from 'react';
import { cn } from '@/utils/cn';

export interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  accent?: 'navy' | 'clinical' | 'sky' | 'amber' | 'emerald' | 'red';
  trend?: {
    label: string;
    positive?: boolean;
  };
  className?: string;
}

const accentBg = {
  navy: 'bg-navy-50 text-navy-900',
  clinical: 'bg-clinical-50 text-clinical-700',
  sky: 'bg-sky-50 text-sky-700',
  amber: 'bg-amber-50 text-amber-700',
  emerald: 'bg-emerald-50 text-emerald-700',
  red: 'bg-red-50 text-red-700'
};

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  accent = 'navy',
  trend,
  className
}) => {
  return (
    <div
      className={cn(
        'rounded-xl border border-slate-200/90 bg-white p-5 shadow-card transition-shadow hover:shadow-card-hover',
        className
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</p>
          <p className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {value}
          </p>
          {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
        </div>
        <div className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl', accentBg[accent])}>
          {icon}
        </div>
      </div>
      {trend && (
        <div className="mt-3 flex items-center gap-1.5 border-t border-slate-100 pt-2.5 text-xs">
          <span
            className={cn(
              'font-semibold',
              trend.positive === undefined
                ? 'text-slate-600'
                : trend.positive
                  ? 'text-emerald-700'
                  : 'text-red-600'
            )}
          >
            {trend.label}
          </span>
        </div>
      )}
    </div>
  );
};
