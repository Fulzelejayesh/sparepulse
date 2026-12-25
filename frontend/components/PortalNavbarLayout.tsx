"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  ClipboardList,
  Cpu,
  Inbox,
  LayoutDashboard,
  LogOut,
  Moon,
  Package,
  QrCode,
  Radio,
  Settings,
  ShieldAlert,
  Sun,
  Upload,
  Wrench,
  Zap,
} from "lucide-react";
import { useAuth } from "./AuthContext";
import {
  CustomerOverviewSkeleton,
  ImportSkeleton,
  InventorySkeleton,
  ListCardsSkeleton,
  MachinesSkeleton,
  ScanSkeleton,
  SettingsSkeleton,
  VendorOverviewSkeleton,
} from "./Skeletons";
import { canAccessRoute, getDefaultRouteForRole } from "@/lib/auth";
import type { UserRole } from "@/lib/types";

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  exact?: boolean;
  match?: string[];
}

const CUSTOMER_NAV: NavItem[] = [
  { href: "/customer", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/customer/machines", label: "Machines", icon: Cpu },
  { href: "/customer/blind-request", label: "Blind", icon: Package },
  { href: "/customer/listings", label: "Listings", icon: Upload },
  { href: "/customer/incoming", label: "Incoming", icon: Inbox },
  { href: "/customer/repairs", label: "Repairs", icon: Wrench },
  { href: "/customer/requests", label: "Requests", icon: ClipboardList },
];

const DELIVERY_NAV: NavItem[] = [
  { href: "/delivery", label: "Jobs", icon: Package, exact: true },
];

const VENDOR_NAV: NavItem[] = [
  {
    href: "/vendor",
    label: "Overview",
    icon: LayoutDashboard,
    exact: true,
    match: ["/vendor/analytics"],
  },
  { href: "/vendor/inventory", label: "Inventory", icon: Package },
  {
    href: "/vendor/requests",
    label: "Requests",
    icon: Inbox,
    match: ["/vendor/repairs", "/vendor/orders"],
  },
];

export default function PortalNavbarLayout({
  requiredRole,
  children,
}: {
  requiredRole: UserRole;
  children: ReactNode;
}) {
  const { user, ready, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [isDark, setIsDark] = useState(false);

  const desktopNavRef = useRef<HTMLDivElement | null>(null);
  const desktopItemRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const [desktopPill, setDesktopPill] = useState({ left: 0, width: 0, visible: false });

  const mobileNavRef = useRef<HTMLDivElement | null>(null);
  const mobileItemRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const [mobilePill, setMobilePill] = useState({ left: 0, width: 0, visible: false });
  const [activeTooltip, setActiveTooltip] = useState<string | null>(null);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const tooltipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const navItems =
    requiredRole === "customer"
      ? CUSTOMER_NAV
      : requiredRole === "delivery"
        ? DELIVERY_NAV
        : VENDOR_NAV;

  const isActive = useCallback(
    (item: NavItem) => {
      if (item.exact && pathname === item.href) return true;
      if (!item.exact && (pathname === item.href || pathname.startsWith(`${item.href}/`))) {
        return true;
      }
      if (item.match?.some((m) => pathname === m || pathname.startsWith(`${m}/`))) {
        return true;
      }
      return false;
    },
    [pathname]
  );

  const activeIndex = navItems.findIndex(isActive);

  const measurePills = useCallback(() => {
    if (activeIndex < 0) {
      setDesktopPill((p) => ({ ...p, visible: false }));
      setMobilePill((p) => ({ ...p, visible: false }));
      return;
    }

    const dContainer = desktopNavRef.current;
    const dEl = desktopItemRefs.current[activeIndex];
    if (dContainer && dEl) {
      const cRect = dContainer.getBoundingClientRect();
      const eRect = dEl.getBoundingClientRect();
      setDesktopPill({
        left: eRect.left - cRect.left,
        width: eRect.width,
        visible: true,
      });
    }

    const mContainer = mobileNavRef.current;
    const mEl = mobileItemRefs.current[activeIndex];
    if (mContainer && mEl) {
      const cRect = mContainer.getBoundingClientRect();
      const eRect = mEl.getBoundingClientRect();
      setMobilePill({
        left: eRect.left - cRect.left,
        width: eRect.width,
        visible: true,
      });
    }
  }, [activeIndex]);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains("dark"));
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (!user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [ready, user, pathname, router]);

  useEffect(() => {
    const id = requestAnimationFrame(measurePills);
    window.addEventListener("resize", measurePills);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("resize", measurePills);
    };
  }, [measurePills, ready, user]);

  useEffect(() => {
    return () => {
      if (tooltipTimerRef.current) clearTimeout(tooltipTimerRef.current);
    };
  }, []);

  const flashTooltip = (label: string) => {
    setActiveTooltip(label);
    if (tooltipTimerRef.current) clearTimeout(tooltipTimerRef.current);
    tooltipTimerRef.current = setTimeout(() => setActiveTooltip(null), 1300);
  };

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("sparepulse_theme", next ? "dark" : "light");
  };

  if (!ready || !user) {
    const renderRouteSkeleton = () => {
      if (pathname.startsWith("/customer/scan")) return <ScanSkeleton />;
      if (pathname.startsWith("/customer/machines")) return <MachinesSkeleton />;
      if (pathname.endsWith("/settings")) return <SettingsSkeleton />;
      if (pathname.startsWith("/vendor/inventory")) return <InventorySkeleton />;
      if (pathname.startsWith("/vendor/import")) return <ImportSkeleton />;
      if (pathname.startsWith("/vendor/requests")) return <ListCardsSkeleton withTabs />;
      if (pathname === "/vendor") return <VendorOverviewSkeleton />;
      if (pathname === "/customer") return <CustomerOverviewSkeleton />;
      return <ListCardsSkeleton />;
    };

    return (
      <div className="min-h-screen bg-[#F4F6F9] dark:bg-[#0B0E14] px-4 sm:px-6 lg:px-8 pt-6 max-w-7xl mx-auto">
        {renderRouteSkeleton()}
      </div>
    );
  }

  if (!canAccessRoute(user.role, pathname) || user.role !== requiredRole) {
    const fallback = getDefaultRouteForRole(user.role);
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F6F9] dark:bg-[#0B0E14] p-4">
        <div className="max-w-sm w-full bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200 dark:border-slate-800 p-7 text-center space-y-4">
          <ShieldAlert className="w-8 h-8 text-[#D9232D] mx-auto" />
          <h1 className="text-lg font-semibold">Access denied</h1>
          <p className="text-xs text-slate-500">
            This area is for <strong>{requiredRole}</strong> accounts only.
          </p>
          <Link
            href={fallback}
            className="inline-block px-5 py-2.5 rounded-full bg-[#12161F] dark:bg-white text-white dark:text-[#12161F] text-xs font-semibold"
          >
            Go back
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6F9] dark:bg-[#0B0E14] text-[#12161F] dark:text-slate-100">
      {/* Persistent Top Navbar â€” never unmounts on route switch */}
      <header className="sticky top-0 z-40 px-4 sm:px-6 lg:px-8 pt-3.5 pb-2 bg-[#F4F6F9]/85 dark:bg-[#0B0E14]/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          <Link
            href={getDefaultRouteForRole(requiredRole)}
            className="flex items-center gap-2 shrink-0"
          >
            <div className="w-9 h-9 rounded-xl bg-[#12161F] dark:bg-[#1C222D] flex items-center justify-center shadow-xs">
              <Zap className="w-4 h-4 text-[#D9232D]" />
            </div>
            <span className="text-lg font-bold tracking-tight leading-none">
              spare<span className="text-[#D9232D]">pulse</span>
            </span>
          </Link>

          <nav aria-label="Portal navigation" className="hidden lg:block">
            <div
              ref={desktopNavRef}
              className="relative inline-flex items-center gap-1 p-1.5 rounded-full bg-white dark:bg-[#12161F] border border-slate-200/80 dark:border-slate-800 shadow-[0_2px_14px_rgba(18,22,31,0.05)]"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-0 top-1.5 bottom-1.5 rounded-full bg-[#12161F] dark:bg-white shadow-xs transition-[transform,width,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
                style={{
                  transform: `translateX(${desktopPill.left}px)`,
                  width: desktopPill.width,
                  opacity: desktopPill.visible ? 1 : 0,
                }}
              />
              {navItems.map((item, idx) => {
                const active = isActive(item);
                const label =
                  requiredRole === "vendor" && item.href === "/vendor/requests"
                    ? "Repairs & Requests"
                    : item.label;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    ref={(el) => {
                      desktopItemRefs.current[idx] = el;
                    }}
                    className={`relative z-10 px-4 py-1.5 rounded-full text-sm font-medium transition-colors duration-200 whitespace-nowrap ${
                      active
                        ? "text-white dark:text-[#12161F]"
                        : "text-slate-600 dark:text-slate-300 hover:text-[#12161F] dark:hover:text-white"
                    }`}
                  >
                    {label}
                  </Link>
                );
              })}
            </div>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {requiredRole === "vendor" && (
              <Link
                href="/vendor/import"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#D9232D] hover:bg-[#B91C1C] text-white text-xs font-semibold shadow-xs transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import</span>
              </Link>
            )}

            {requiredRole === "customer" && (
              <Link
                href="/customer/scan"
                title="Scan machine QR"
                aria-label="Scan machine QR"
                className="w-9 h-9 rounded-full bg-[#D9232D] hover:bg-[#B91C1C] text-white flex items-center justify-center shadow-xs transition-colors"
              >
                <QrCode className="w-4 h-4" />
              </Link>
            )}

            <Link
              href={`/${requiredRole}/settings`}
              title="Settings"
              aria-label="Settings"
              className="w-9 h-9 rounded-full bg-white dark:bg-[#12161F] border border-slate-200/80 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-200 hover:text-[#D9232D] transition-colors"
            >
              <Settings className="w-4 h-4" />
            </Link>

            <button
              type="button"
              onClick={toggleTheme}
              title="Theme"
              aria-label="Toggle dark mode"
              className="w-9 h-9 rounded-full bg-white dark:bg-[#12161F] border border-slate-200/80 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-amber-400 cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setConfirmLogout(true)}
              title="Sign out"
              aria-label="Sign out"
              className="w-9 h-9 rounded-full bg-white dark:bg-[#12161F] border border-slate-200/80 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-200 hover:text-[#D9232D] cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Swapped page content only */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-28 lg:pb-10 space-y-6">
        {children}
      </main>

      {/* Persistent Minimal Mobile Floating Bottom Icon Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-5 left-1/2 -translate-x-1/2 z-40"
      >
        <div
          ref={mobileNavRef}
          className="relative flex items-center gap-1 p-1.5 rounded-full bg-white/95 dark:bg-[#12161F]/95 backdrop-blur-md border border-slate-200/80 dark:border-slate-700/80 shadow-[0_8px_24px_rgba(18,22,31,0.12)]"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-1.5 bottom-1.5 rounded-full bg-[#12161F] dark:bg-white transition-[transform,width,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
            style={{
              transform: `translateX(${mobilePill.left}px)`,
              width: mobilePill.width,
              opacity: mobilePill.visible ? 1 : 0,
            }}
          />

          {navItems.map((item, idx) => {
            const active = isActive(item);
            const Icon = item.icon;
            const showTip = activeTooltip === item.label;
            return (
              <div key={item.href} className="relative flex items-center justify-center">
                <span
                  role="tooltip"
                  className={`pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap bg-[#12161F] dark:bg-white text-white dark:text-[#12161F] border border-slate-700/40 dark:border-slate-200 shadow-md transition-all duration-200 ${
                    showTip
                      ? "opacity-100 -translate-y-0.5 scale-100"
                      : "opacity-0 translate-y-1 scale-95"
                  }`}
                >
                  {item.label}
                  <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 rotate-45 bg-[#12161F] dark:bg-white" />
                </span>

                <Link
                  href={item.href}
                  ref={(el) => {
                    mobileItemRefs.current[idx] = el;
                  }}
                  onClick={() => flashTooltip(item.label)}
                  onMouseEnter={() => setActiveTooltip(item.label)}
                  onMouseLeave={() => setActiveTooltip(null)}
                  onFocus={() => setActiveTooltip(item.label)}
                  onBlur={() => setActiveTooltip(null)}
                  aria-label={item.label}
                  className={`relative z-10 w-11 h-11 rounded-full flex items-center justify-center transition-colors duration-200 ${
                    active
                      ? "text-white dark:text-[#12161F]"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  <Icon className="w-[18px] h-[18px]" />
                </Link>
              </div>
            );
          })}
        </div>
      </nav>

      {/* Sign Out Confirmation Modal */}
      {confirmLogout && (
        <div
          className="fixed inset-0 z-[1080] bg-[#12161F]/50 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmLogout(false);
          }}
        >
          <div className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200 dark:border-slate-700 max-w-xs w-full p-6 space-y-4 shadow-2xl text-center">
            <div className="w-11 h-11 rounded-full bg-red-50 dark:bg-red-950/50 text-[#D9232D] flex items-center justify-center mx-auto">
              <LogOut className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold">Sign out?</h3>
              <p className="text-xs text-slate-500 mt-1">
                You&apos;ll need to sign in again to access your portal.
              </p>
            </div>
            <div className="flex gap-2 justify-center pt-1">
              <button
                type="button"
                onClick={() => setConfirmLogout(false)}
                className="flex-1 py-2.5 rounded-full bg-[#F4F6F9] dark:bg-[#1C222D] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmLogout(false);
                  logout();
                  router.push("/login");
                }}
                className="flex-1 py-2.5 rounded-full bg-[#D9232D] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
