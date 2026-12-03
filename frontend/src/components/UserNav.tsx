'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiFetch, getToken } from '@/lib/api';

interface UserInfo {
  id: string;
  email: string;
  phone: string | null;
  role: 'customer' | 'admin';
}

export function UserNav() {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!getToken()) {
      setChecked(true);
      return;
    }
    apiFetch<{ user: UserInfo }>('/api/auth/me')
      .then((d) => setUser(d.user))
      .catch(() => {
        localStorage.removeItem('ottp_token');
        setUser(null);
      })
      .finally(() => setChecked(true));
  }, []);

  function signOut() {
    localStorage.removeItem('ottp_token');
    setUser(null);
    window.location.href = '/';
  }

  if (!checked) {
    return <div className="h-7 w-20 rounded-lg bg-[#F8F9FF]" />;
  }

  if (user) {
    return (
      <div className="flex items-center gap-2">
        <Link
          href={user.role === 'admin' ? '/admin' : '/dashboard'}
          className="hidden rounded-lg border border-[#E2E6F5] bg-[#F8F9FF] px-2.5 py-1.5 text-xs font-medium text-[#172554] hover:bg-[#E2E6F5]/60 sm:inline-block"
        >
          {user.role === 'admin' ? `Admin · ${user.email}` : user.email}
        </Link>
        <button
          onClick={signOut}
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100"
        >
          Logout
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Link
        href="/login"
        className="rounded-lg border border-[#E2E6F5] bg-white px-3 py-1.5 text-xs font-semibold text-[#172554] transition hover:bg-[#F8F9FF]"
      >
        Sign in
      </Link>
      <Link
        href="/register"
        className="rounded-lg bg-[#3F51A8] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#334391]"
      >
        Register
      </Link>
    </div>
  );
}

