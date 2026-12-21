import React from 'react';
import { Activity, ShieldCheck } from 'lucide-react';

export const AuthLayout: React.FC<{
  title: string;
  subtitle: string;
  children: React.ReactNode;
}> = ({ title, subtitle, children }) => {
  return (
    <div className="grid min-h-screen lg:grid-cols-12">
      <div className="hidden flex-col justify-between bg-navy-900 p-10 text-white lg:col-span-5 lg:flex xl:col-span-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-clinical-600 text-white shadow-sm">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <p className="font-display text-lg font-bold tracking-tight">MetroCare Hospital</p>
            <p className="text-xs text-navy-200">Colombo 07 • Sri Lanka</p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-navy-700 bg-navy-800/80 px-3 py-1 text-xs font-medium text-clinical-200">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Patients &amp; Hospital Care Portal</span>
          </div>
          <h2 className="font-display text-3xl font-bold leading-tight text-white">
            Connected healthcare, built for patients and specialists.
          </h2>
          <p className="text-sm leading-relaxed text-navy-200">
            Book specialist appointments, view verified laboratory reports and digital
            prescriptions, settle bills securely online, and coordinate clinical care in one
            trusted platform.
          </p>
        </div>

        <p className="text-xs text-navy-300">
          24/7 Emergency &amp; Patient Desk: +94 11 269 1111 • No. 250, Ward Place, Colombo 07
        </p>
      </div>

      <div className="flex flex-col items-center justify-center bg-slate-50 px-6 py-12 lg:col-span-7 xl:col-span-8">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-900 text-white">
                <Activity className="h-5 w-5" />
              </div>
              <span className="font-display text-lg font-bold text-navy-900">MetroCare HMS</span>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-7 shadow-card sm:p-8">
            <h1 className="font-display text-2xl font-bold text-navy-900">{title}</h1>
            <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>
            <div className="mt-6">{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
};
