import AccountShell from './AccountShell';
export const metadata = { title: 'My account', robots: { index: false } };
export default function Layout({ children }) { return <AccountShell>{children}</AccountShell>; }
