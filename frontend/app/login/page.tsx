"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Lock, ShieldCheck, Truck, Warehouse, Wrench, Zap } from "lucide-react";
import { useAuth } from "@/components/AuthContext";
import { DEMO_CREDENTIALS, getDefaultRouteForRole } from "@/lib/auth";

function LoginForm() {
  const { user, ready, login } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next");
  const roleHint = searchParams.get("role");

  const [email, setEmail] = useState(
    roleHint === "vendor"
      ? "vendor@sparepulse.demo"
      : roleHint === "delivery"
        ? "rider1@sparepulse.demo"
        : "customer@sparepulse.demo"
  );
  const [password, setPassword] = useState("demo123");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!ready || !user) return;
    if (nextPath && nextPath.startsWith(`/${user.role}`)) {
      router.replace(nextPath);
    } else {
      router.replace(getDefaultRouteForRole(user.role));
    }
  }, [ready, user, nextPath, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    const res = await login(email, password);
    if (!res.ok || !res.user) {
      setError(res.error || "Invalid credentials.");
      setSubmitting(false);
      return;
    }
    const target =
      nextPath && nextPath.startsWith(`/${res.user.role}`)
        ? nextPath
        : getDefaultRouteForRole(res.user.role);
    router.replace(target);
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] dark:bg-[#0B0E14] flex flex-col justify-between p-4 sm:p-6">
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between py-2">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#12161F] dark:bg-[#1C222D] flex items-center justify-center">
            <Zap className="w-4 h-4 text-[#D9232D]" />
          </div>
          <span className="text-lg font-bold tracking-tight text-[#12161F] dark:text-white">
            spare<span className="text-[#D9232D]">pulse</span>
          </span>
        </Link>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#12161F] dark:hover:text-white"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to home</span>
        </Link>
      </header>

      <main className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-center my-8">
        {/* Left: Login Form */}
        <section className="lg:col-span-6 bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-[0_6px_30px_rgba(18,22,31,0.05)] p-7 sm:p-9 space-y-6">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold mb-3">
              <Lock className="w-3 h-3" />
              <span>Supabase Auth &bull; Role-Protected</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#12161F] dark:text-white">
              Sign in to SparePulse
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Access your role-protected Customer, Vendor, or Delivery workspace.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Email address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="customer@sparepulse.demo"
                className="w-full px-4 py-2.5 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] text-[#12161F] dark:text-white border border-slate-200 dark:border-slate-700 rounded-2xl focus:outline-none focus:bg-white dark:focus:bg-[#12161F] focus:border-[#D9232D]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="demo123"
                className="w-full px-4 py-2.5 text-sm bg-[#F4F6F9] dark:bg-[#1C222D] text-[#12161F] dark:text-white border border-slate-200 dark:border-slate-700 rounded-2xl focus:outline-none focus:bg-white dark:focus:bg-[#12161F] focus:border-[#D9232D]"
              />
            </div>

            {error && (
              <div className="px-4 py-2.5 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs font-medium text-[#D9232D]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#D9232D] hover:bg-[#B91C1C] disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
            >
              <span>{submitting ? "Signing in..." : "Sign in"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </section>

        {/* Right: One-Click Demo Credentials */}
        <section className="lg:col-span-6 space-y-4">
          <div className="px-1">
            <h2 className="text-sm font-semibold text-[#12161F] dark:text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#D9232D]" />
              <span>Demo accounts (click to autofill)</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              All demo accounts use password <code className="font-mono font-semibold text-[#12161F] dark:text-white">demo123</code>.
            </p>
          </div>

          <div className="space-y-3">
            {DEMO_CREDENTIALS.map((cred) => {
              const isCustomer = cred.role === "customer";
              const isDelivery = cred.role === "delivery";
              const isSelected = email.toLowerCase() === cred.email.toLowerCase();
              return (
                <button
                  key={cred.email}
                  type="button"
                  onClick={() => {
                    setEmail(cred.email);
                    setPassword(cred.password);
                    setError("");
                  }}
                  className={`w-full text-left bg-white dark:bg-[#12161F] rounded-2xl border p-4 transition-all cursor-pointer flex items-center justify-between gap-3 ${
                    isSelected
                      ? "border-[#D9232D] ring-2 ring-[#D9232D]/15"
                      : "border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-600"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        isCustomer
                          ? "bg-red-50 dark:bg-red-950/50 text-[#D9232D]"
                          : isDelivery
                            ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400"
                            : "bg-[#F4F6F9] dark:bg-[#1C222D] text-[#12161F] dark:text-white"
                      }`}
                    >
                      {isCustomer ? (
                        <Wrench className="w-5 h-5" />
                      ) : isDelivery ? (
                        <Truck className="w-5 h-5" />
                      ) : (
                        <Warehouse className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#12161F] dark:text-white truncate">
                        {cred.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {cred.organization} &bull; {cred.designation}
                      </div>
                      <div className="text-[11px] font-mono text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                        {cred.email}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase shrink-0 ${
                      isCustomer
                        ? "bg-red-50 dark:bg-red-950/50 text-[#D9232D]"
                        : isDelivery
                          ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400"
                          : "bg-slate-100 dark:bg-[#1C222D] text-slate-700 dark:text-slate-200"
                    }`}
                  >
                    {cred.role}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="max-w-5xl w-full mx-auto text-center text-xs text-slate-400 py-2">
        SparePulse Nagpur &bull; Supabase Auth &amp; server-side role isolation
      </footer>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F4F6F9] dark:bg-[#0B0E14] text-sm text-slate-500">
          Loading login...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
