import Link from "next/link";
import { ArrowRight, Clock, Cpu, Package, QrCode, Search, ShieldCheck, Truck, Warehouse, Wrench, Zap } from "lucide-react";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6F9] dark:bg-[#0B0E14] text-[#12161F] dark:text-slate-100">
      <header className="sticky top-0 z-40 px-4 sm:px-6 lg:px-8 pt-4 pb-2 bg-[#F4F6F9]/85 dark:bg-[#0B0E14]/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#12161F] dark:bg-[#1C222D] flex items-center justify-center shadow-xs">
              <Zap className="w-4 h-4 text-[#D9232D]" />
            </div>
            <span className="text-lg font-bold tracking-tight">
              spare<span className="text-[#D9232D]">pulse</span>
            </span>
          </div>

          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#12161F] dark:bg-white text-white dark:text-[#12161F] text-xs sm:text-sm font-semibold shadow-xs"
          >
            <span>Sign in</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Hero Banner with faded right-side precision parts image */}
        <section className="bento-hero-surface relative overflow-hidden rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-[0_2px_20px_rgba(18,22,31,0.04)] p-7 sm:p-10 min-h-[300px] flex flex-col justify-between gap-6">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-full md:w-[68%] lg:w-[60%]"
            style={{
              maskImage:
                "linear-gradient(to right, transparent 0%, rgba(0,0,0,0.35) 28%, rgba(0,0,0,0.92) 72%, rgba(0,0,0,1) 100%)",
              WebkitMaskImage:
                "linear-gradient(to right, transparent 0%, rgba(0,0,0,0.35) 28%, rgba(0,0,0,0.92) 72%, rgba(0,0,0,1) 100%)",
            }}
          >
            <img
              src="/hero-spares.jpg"
              alt=""
              className="w-full h-full object-cover object-right opacity-90 dark:opacity-55 dark:mix-blend-luminosity"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#F8F9FC] via-[#F8F9FC]/35 to-transparent dark:from-[#161B26] dark:via-[#161B26]/55 dark:to-transparent" />
          </div>

          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 dark:bg-[#1C222D]/90 border border-slate-200/70 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200">
              <Clock className="w-3.5 h-3.5 text-[#D9232D]" />
              <span>Nagpur MIDC &bull; Hingna &bull; MIHAN &bull; Butibori</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 dark:bg-[#1C222D]/90 border border-slate-200/70 dark:border-slate-700 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Role-protected portals</span>
            </span>
          </div>

          <div className="relative z-10 max-w-2xl space-y-3">
            <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.08]">
              Machine lifecycle &amp; intelligent spare-part procurement.
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              Scan machine QR passports, identify failed components, verify compatible alternatives using rule-based spec matching, compare repair vs replacement total cost, and dispatch locally.
            </p>
          </div>
        </section>

        {/* Three Portal Sign-in Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-red-50 dark:bg-red-950/50 text-[#D9232D] flex items-center justify-center">
                <Wrench className="w-6 h-6" />
              </div>
              <h2 className="text-2xl font-semibold tracking-tight">Factory Customer Portal</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                Manage machine digital passports, scan QR codes, run rule-based compatibility checks, compare repair vs replacement costs, and initiate procurement or SOS requests.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {[
                  { label: "My Machines", icon: Cpu },
                  { label: "QR Scan", icon: QrCode },
                  { label: "Compatibility Engine", icon: Search },
                ].map((f) => (
                  <span
                    key={f.label}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F4F6F9] dark:bg-[#1C222D] text-xs font-medium text-slate-600 dark:text-slate-300"
                  >
                    <f.icon className="w-3 h-3 text-[#D9232D]" />
                    {f.label}
                  </span>
                ))}
              </div>
            </div>

            <Link
              href="/login?role=customer"
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-full bg-[#D9232D] hover:bg-[#B91C1C] text-white text-sm font-semibold shadow-sm transition-colors"
            >
              <span>Sign in as Customer</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#F4F6F9] dark:bg-[#1C222D] text-[#12161F] dark:text-white flex items-center justify-center">
                <Warehouse className="w-6 h-6" />
              </div>
              <h2 className="text-2xl font-semibold tracking-tight">Vendor &amp; Service Portal</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                Manage spare-part inventory with CRUD, bulk import Excel/CSV sheets with validation, offer repair services, fulfill procurement orders, and track dispatches.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {["Inventory CRUD", "Smart XLSX/CSV Import", "Repair Services"].map((label) => (
                  <span
                    key={label}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F4F6F9] dark:bg-[#1C222D] text-xs font-medium text-slate-600 dark:text-slate-300"
                  >
                    <Package className="w-3 h-3" />
                    {label}
                  </span>
                ))}
              </div>
            </div>

            <Link
              href="/login?role=vendor"
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-full bg-[#12161F] dark:bg-white hover:bg-[#1C222D] dark:hover:bg-slate-200 text-white dark:text-[#12161F] text-sm font-semibold shadow-sm transition-colors"
            >
              <span>Sign in as Vendor</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                <Truck className="w-6 h-6" />
              </div>
              <h2 className="text-2xl font-semibold tracking-tight">Neutral Delivery Portal</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                Handle direct and anonymous two-leg neutral-hub deliveries with opaque package codes, signed QR verification, and one-time handover codes.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {["Leg 1 & Leg 2 Split", "Opaque QR", "One-Time Code"].map((label) => (
                  <span
                    key={label}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F4F6F9] dark:bg-[#1C222D] text-xs font-medium text-slate-600 dark:text-slate-300"
                  >
                    <ShieldCheck className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                    {label}
                  </span>
                ))}
              </div>
            </div>

            <Link
              href="/login?role=delivery"
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition-colors"
            >
              <span>Sign in as Delivery</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </main>

      <footer className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pb-6 pt-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-xs text-slate-400">
        <span>SparePulse Nagpur &bull; Hingna MIDC &bull; MIHAN &bull; Butibori MIDC</span>
        <span className="font-mono text-[11px]">Next.js + Supabase Postgres &amp; Auth &bull; Anonymous two-leg delivery</span>
      </footer>
    </div>
  );
}
