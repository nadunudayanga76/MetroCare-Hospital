import React from 'react';
import { AlertCircle, CheckCircle2, Info, Loader2, ShieldAlert } from 'lucide-react';
import { cn } from '@/utils/cn';

export const Spinner: React.FC<{ size?: 'sm' | 'md' | 'lg'; className?: string }> = ({
  size = 'md',
  className
}) => {
  const sizes = { sm: 'h-4 w-4', md: 'h-6 w-6', lg: 'h-9 w-9' };
  return <Loader2 className={cn('animate-spin text-clinical-600', sizes[size], className)} />;
};

export const FullPageLoader: React.FC<{ message?: string }> = ({
  message = 'Loading clinical workspace...'
}) => (
  <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6">
    <Spinner size="lg" />
    <p className="mt-3 text-sm font-medium text-slate-600">{message}</p>
  </div>
);

type AlertVariant = 'info' | 'success' | 'warning' | 'error';

const alertStyles: Record<AlertVariant, { container: string; icon: React.ReactNode }> = {
  info: {
    container: 'border-sky-200 bg-sky-50 text-sky-900',
    icon: <Info className="h-5 w-5 text-sky-600" />
  },
  success: {
    container: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    icon: <CheckCircle2 className="h-5 w-5 text-emerald-600" />
  },
  warning: {
    container: 'border-amber-200 bg-amber-50 text-amber-900',
    icon: <ShieldAlert className="h-5 w-5 text-amber-600" />
  },
  error: {
    container: 'border-red-200 bg-red-50 text-red-900',
    icon: <AlertCircle className="h-5 w-5 text-red-600" />
  }
};

export const Alert: React.FC<{
  variant?: AlertVariant;
  title?: string;
  children: React.ReactNode;
  className?: string;
}> = ({ variant = 'info', title, children, className }) => {
  const style = alertStyles[variant];
  return (
    <div
      role="alert"
      className={cn('flex gap-3 rounded-lg border px-4 py-3 text-sm', style.container, className)}
    >
      <span className="mt-0.5 shrink-0">{style.icon}</span>
      <div>
        {title && <p className="font-semibold">{title}</p>}
        <div className={cn(title && 'mt-0.5 opacity-90')}>{children}</div>
      </div>
    </div>
  );
};
