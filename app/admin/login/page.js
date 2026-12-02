'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import api from '../../../lib/api';
import { clearAdminSession, hasValidAdminToken } from '../../../lib/adminSession';

export default function AdminLoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [stage, setStage] = useState('form'); // 'form' | 'otp'
  const [form, setForm] = useState({
    name: '',
    username: '',
    email: '',
    organization: '',
    password: '',
    captchaVerified: false
  });
  const [otp, setOtp] = useState('');
  const [otpEmail, setOtpEmail] = useState('');
  const [otpExpiresAt, setOtpExpiresAt] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (hasValidAdminToken()) {
      router.replace('/admin/dashboard');
      return;
    }
    clearAdminSession({ forceRedirect: false });
  }, [router]);

  const handleChange = (field) => (event) => {
    const value = field === 'captchaVerified' ? event.target.checked : event.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  useEffect(() => {
    if (stage !== 'otp' || !otpExpiresAt) return undefined;
    const updateCountdown = () => setSecondsLeft(Math.max(0, Math.ceil((otpExpiresAt - Date.now()) / 1000)));
    updateCountdown();
    const timer = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(timer);
  }, [stage, otpExpiresAt]);

  const handleLogin = async () => {
    setError('');
    setLoading(true);
    try {
      const response = await api.post('/api/auth/login', {
        username: form.username,
        password: form.password,
        captchaVerified: form.captchaVerified
      });
      setOtpEmail(response.data.email || 'your email address');
      setOtpExpiresAt(response.data.expiresAt || Date.now() + 10 * 60 * 1000);
      setOtp('');
      setStage('otp');
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async () => {
    setError('');
    setLoading(true);
    try {
      const response = await api.post('/api/auth/register', {
        name: form.name,
        username: form.username,
        email: form.email,
        organization: form.organization,
        password: form.password,
        captchaVerified: form.captchaVerified
      });
      setOtpEmail(response.data.email || form.email);
      setOtpExpiresAt(response.data.expiresAt || Date.now() + 10 * 60 * 1000);
      setOtp('');
      setStage('otp');
    } catch (err) {
      setError(err.response?.data?.error || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/api/auth/verify-otp', { username: form.username.trim().toLowerCase(), otp });
      localStorage.setItem('adminToken', res.data.token);
      if (res.data.user) {
        localStorage.setItem('adminUser', JSON.stringify(res.data.user));
      }
      router.push('/admin/dashboard');
    } catch (err) {
      setError(err.response?.data?.error || 'OTP verification failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="page-shell surface-grid">
      <div className="page-wrap">
        <section className="grid gap-3 lg:grid-cols-[0.95fr_1.05fr]">
          <div className="card order-1 fade-rise lg:order-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="section-title text-xl">
                {stage === 'otp' ? 'OTP Verification' : mode === 'login' ? 'Examiner Sign In' : 'Create Examiner Account'}
              </h2>
              {stage === 'form' && (
                <div className="panel-tabs">
                  <button
                    type="button"
                    className={`tab-chip ${mode === 'login' ? 'tab-chip-active' : ''}`}
                    onClick={() => { setMode('login'); setError(''); }}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    className={`tab-chip ${mode === 'register' ? 'tab-chip-active' : ''}`}
                    onClick={() => { setMode('register'); setError(''); }}
                  >
                    Register
                  </button>
                </div>
              )}
            </div>
            <p className="mt-1 text-compact text-slate-500">
              {stage === 'otp'
                ? 'Enter the 6-digit OTP sent to your email.'
                : mode === 'login'
                  ? 'Enter credentials and request OTP.'
                  : 'Create an institutional examiner account to build and host assessments.'}
            </p>

            {stage === 'form' && (
              <div className="mt-4 space-y-2.5">
                {mode === 'register' && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div>
                      <label className="label">Full Name</label>
                      <input className="input" value={form.name} onChange={handleChange('name')} placeholder="Dr. A. Sharma" />
                    </div>
                    <div>
                      <label className="label">Organization (Optional)</label>
                      <input className="input" value={form.organization} onChange={handleChange('organization')} placeholder="Dept. of CS" />
                    </div>
                  </div>
                )}
                <div className={mode === 'register' ? 'grid gap-2 sm:grid-cols-2' : ''}>
                  <div>
                    <label className="label">Username</label>
                    <input className="input" value={form.username} onChange={handleChange('username')} placeholder="examiner_id" />
                  </div>
                  {mode === 'register' && (
                    <div>
                      <label className="label">Email Address</label>
                      <input className="input" type="email" value={form.email} onChange={handleChange('email')} placeholder="name@org.edu" />
                    </div>
                  )}
                </div>
                <div>
                  <label className="label">Password</label>
                  <div className="relative">
                    <input
                      className="input pr-16"
                      type={showPassword ? 'text' : 'password'}
                      value={form.password}
                      onChange={handleChange('password')}
                      placeholder="Min 6 characters"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    >
                      {showPassword ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>
                <label className="flex items-center gap-2 rounded-xl border border-[rgba(29,114,255,0.12)] bg-[rgba(29,114,255,0.05)] px-3 py-2 text-xs text-slate-600">
                  <input type="checkbox" checked={form.captchaVerified} onChange={handleChange('captchaVerified')} />
                  CAPTCHA placeholder confirmed
                </label>
                {error && <p className="text-xs text-red-600">{error}</p>}
                <button
                  className="btn-primary w-full"
                  onClick={mode === 'login' ? handleLogin : handleRegister}
                  disabled={loading}
                >
                  {loading ? 'Sending OTP...' : mode === 'login' ? 'Continue' : 'Create Account & Send OTP'}
                </button>
              </div>
            )}

            {stage === 'otp' && (
              <div className="mt-4 space-y-3">
                <div className="glass-banner">
                  <p className="text-xs text-slate-600">OTP sent to <span className="font-semibold text-slate-900">{otpEmail}</span>. Check your inbox and enter it below.</p>
                  <p className="mt-1 text-xs text-slate-500">This OTP expires in {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')} (10 minutes after sending).</p>
                </div>
                <div>
                  <label className="label">One-Time Password</label>
                  <input className="input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="6-digit code" />
                </div>
                {error && <p className="text-xs text-red-600">{error}</p>}
                <div className="flex gap-2">
                  <button className="btn-outline" onClick={() => setStage('form')} disabled={loading}>Back</button>
                  <button className="btn-accent flex-1" onClick={handleVerifyOtp} disabled={loading}>
                    {loading ? 'Verifying...' : 'Unlock Dashboard'}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="card-strong order-2 fade-rise lg:order-1">
            <div className="space-y-4">
              <div className="badge-orange">Admin Access</div>
              <h1 className="hero-title text-2xl md:text-4xl">Sign in fast.</h1>
              <p className="hero-subtitle">
                Password, CAPTCHA confirmation, and OTP keep access locked without making the screen tall.
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="stat-card">
                  <p className="section-kicker">Secure Layer 1</p>
                  <p className="mt-2 text-sm font-semibold">Stored admin identity and password hash validation.</p>
                </div>
                <div className="stat-card">
                  <p className="section-kicker">Secure Layer 2</p>
                  <p className="mt-2 text-sm font-semibold">Email OTP before the dashboard opens.</p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
