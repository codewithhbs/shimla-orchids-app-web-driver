import { Suspense } from 'react';
import SupportView from '@/app/account/support/SupportView';
import RequireLogin from '@/components/RequireLogin';

export const metadata = { title: 'Vendor support', robots: { index: false } };

export default function Page() {
  return (
    <div className="container-x py-4 sm:py-8">
      <RequireLogin title="Log in to contact support"><Suspense><SupportView /></Suspense></RequireLogin>
    </div>
  );
}
