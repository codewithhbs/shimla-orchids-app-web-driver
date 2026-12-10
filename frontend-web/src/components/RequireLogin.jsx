'use client';
import { useEffect } from 'react';
import { useApp } from '@/context/Providers';
import { PageSpinner, Empty } from './ui';

export default function RequireLogin({ children, title = 'Please log in' }) {
  const { user, ready, requireLogin } = useApp();
  useEffect(() => { if (ready && !user) requireLogin(() => {}); }, [ready, user, requireLogin]);
  if (!ready) return <PageSpinner />;
  if (!user) return <div className="container-x"><Empty title={title} text="Log in with your mobile number to continue."><button className="btn-primary" onClick={() => requireLogin(() => {})}>Login / Sign up</button></Empty></div>;
  return children;
}
