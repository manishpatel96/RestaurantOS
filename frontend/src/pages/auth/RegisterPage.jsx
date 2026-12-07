import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { Button, Card, Input } from '../../components/ui/Primitives';

export function RegisterPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    restaurantName: '',
    branchName: '',
    address: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/auth/register', form);
      setSession(res.data.data);
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative overflow-hidden min-h-screen bg-gradient-to-br from-slate-950 via-[#1a100b] to-brand-950 flex items-center justify-center p-4 sm:p-6">
      <div className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full bg-brand-500/20 blur-3xl animate-float-slow" />
      <div className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-amber-500/15 blur-3xl animate-float-slow" />

      <Card className="relative z-10 w-full max-w-lg rounded-3xl overflow-hidden border border-white/15 shadow-2xl animate-scale-pop">
        <div className="bg-gradient-to-r from-slate-950 via-[#1f130d] to-[#2c1509] px-7 py-6 text-white">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-brand-500 to-amber-500 flex items-center justify-center font-display font-extrabold text-lg shadow-lg shadow-brand-500/25">
                R
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-[11px] font-bold text-emerald-300">
                14-Day Free SaaS Trial
              </span>
            </div>
            <Link
              to="/"
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold text-amber-200 transition-colors"
            >
              ← Home
            </Link>
          </div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-white">
            Launch Your Restaurant on RestaurantOS
          </h1>
          <p className="text-xs sm:text-sm text-orange-100/75 mt-1">
            Provision an isolated multi-branch workspace with QR menu, POS &amp; live KDS in seconds.
          </p>
        </div>

        <div className="p-7 space-y-5 bg-white">
          {error && (
            <div className="animate-scale-pop p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Owner Full Name"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              />
              <Input
                label="Phone"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <Input
              label="Work Email"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <Input
              label="Password (min 6 chars)"
              type="password"
              required
              minLength={6}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Restaurant Name"
                required
                value={form.restaurantName}
                onChange={(e) => setForm({ ...form, restaurantName: e.target.value })}
              />
              <Input
                label="Main Branch Name"
                placeholder="e.g. Indiranagar"
                value={form.branchName}
                onChange={(e) => setForm({ ...form, branchName: e.target.value })}
              />
            </div>
            <Input
              label="Address"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
            <Button type="submit" disabled={loading} className="w-full py-3 rounded-2xl">
              {loading ? 'Provisioning Tenant...' : 'Create Restaurant Account'}
            </Button>
          </form>

          <p className="text-center text-xs text-slate-500">
            Already have an account?{' '}
            <Link to="/login" className="text-brand-600 font-bold hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </Card>
    </div>
  );
}
