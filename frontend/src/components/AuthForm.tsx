'use client';

import Link from 'next/link';
import { useState } from 'react';
import { apiFetch } from '@/lib/api';
import { Spinner } from '@/components/Spinner';

const inputCls =
  'w-full rounded-lg border border-[#E2E6F5] bg-[#F8F9FF] px-3 py-2.5 text-sm text-[#172554] focus:border-[#3F51A8] focus:bg-white focus:outline-none';

export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const isRegister = mode === 'register';
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (isRegister && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const path = isRegister ? '/api/auth/register' : '/api/auth/login';
      const data = await apiFetch<{ token: string; user: { role: 'customer' | 'admin' } }>(path, {
        method: 'POST',
        body: JSON.stringify({
          email,
          phone: isRegister ? phone : undefined,
          password,
        }),
      });
      localStorage.setItem('ottp_token', data.token);
      localStorage.removeItem('ottp_admin_token');
      const next = new URLSearchParams(window.location.search).get('next');
      if (data.user.role === 'admin') {
        window.location.href = next && next.startsWith('/admin') ? next : '/admin';
      } else {
        window.location.href =
          next && next.startsWith('/') && !next.startsWith('/admin') ? next : '/';
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-sm px-4 py-14">
      <div className="rounded-2xl border border-[#E2E6F5] bg-white p-6 shadow-xs">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#3F51A8] text-[11px] font-bold text-white">
            OT
          </span>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#8B5CF6]">
            OTTP Nepal Account
          </span>
        </div>

        <h1 className="mt-4 text-xl font-bold text-[#172554]">
          {isRegister ? 'Create your account' : 'Sign in to OTTP'}
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          {isRegister
            ? 'Register to place NPR orders and access your credentials.'
            : 'View your active subscriptions and payment status.'}
        </p>

        {error && (
          <p className="mt-4 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs font-medium text-red-700">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Email</label>
            <input
              type="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputCls}
            />
          </div>

          {isRegister && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Phone Number (+977)
              </label>
              <input
                type="tel"
                required
                placeholder="+977-98XXXXXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className={inputCls}
              />
            </div>
          )}

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-medium text-slate-700">Password</label>
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="text-[11px] font-medium text-[#3F51A8] hover:underline"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
            <input
              type={showPassword ? 'text' : 'password'}
              required
              minLength={6}
              placeholder="Minimum 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputCls}
            />
          </div>

          {isRegister && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Confirm Password</label>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                placeholder="Re-enter password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className={inputCls}
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#3F51A8] py-2.5 text-sm font-semibold text-white transition hover:bg-[#334391] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading && <Spinner />}
            {loading ? (isRegister ? 'Creating account...' : 'Signing in...') : isRegister ? 'Create account' : 'Sign in'}
          </button>
        </form>

        <div className="mt-5 border-t border-[#E2E6F5] pt-4 text-center text-xs text-slate-600">
          {isRegister ? (
            <>
              Already have an account?{' '}
              <Link href="/login" className="font-semibold text-[#3F51A8] hover:underline">
                Sign in
              </Link>
            </>
          ) : (
            <>
              New to OTTP Nepal?{' '}
              <Link href="/register" className="font-semibold text-[#3F51A8] hover:underline">
                Create an account
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

