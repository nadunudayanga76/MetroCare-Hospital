import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldOff } from 'lucide-react';
import { Button } from '@/components/common/Button';

export const ForbiddenPage: React.FC = () => (
  <div className="flex min-h-[65vh] flex-col items-center justify-center p-6 text-center">
    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
      <ShieldOff className="h-7 w-7" />
    </div>
    <h1 className="mt-4 text-2xl font-bold text-navy-900">Access Restricted</h1>
    <p className="mt-2 max-w-md text-sm text-slate-600">
      Your current hospital role does not have permission to view this resource. If you believe this
      is an error, contact your System Administrator.
    </p>
    <Link to="/dashboard" className="mt-6">
      <Button>Return to Dashboard</Button>
    </Link>
  </div>
);

export const NotFoundPage: React.FC = () => (
  <div className="flex min-h-[65vh] flex-col items-center justify-center p-6 text-center">
    <p className="font-display text-5xl font-extrabold text-navy-200">404</p>
    <h1 className="mt-2 text-2xl font-bold text-navy-900">Page Not Found</h1>
    <p className="mt-2 max-w-md text-sm text-slate-600">
      The requested hospital module or page could not be found.
    </p>
    <Link to="/dashboard" className="mt-6">
      <Button>Go to Dashboard</Button>
    </Link>
  </div>
);
