"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BadgeCheck,
  Bell,
  Building2,
  Camera,
  CheckCircle2,
  Clock,
  MapPin,
  Moon,
  Package,
  PhoneCall,
  Plus,
  Radio,
  Search,
  SearchX,
  ShieldCheck,
  Siren,
  Sparkles,
  Store,
  Sun,
  Warehouse,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import ContactModal from "./ContactModal";
import PassModal from "./PassModal";
import SosModal from "./SosModal";
import VendorInventoryCrud from "./VendorInventoryCrud";
import {
  analyzePhotoPartSearch,
  claimSosRequest,
  fetchNodes,
  fetchSosRequests,
  searchParts,
} from "@/lib/api";
import {
  availabilityBadgeClass,
  CLUSTERS,
  type NodeItem,
  type SearchResultItem,
  type SosRequestItem,
} from "@/lib/types";

const SpareMap = dynamic(() => import("./SpareMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full min-h-[420px] flex items-center justify-center bg-[#F4F6F9] dark:bg-[#1C222D] text-xs font-mono text-slate-500 rounded-3xl">
      Loading Nagpur MIDC Map...
    </div>
  ),
});

const QUICK_CHIPS = [
  "6205 brg",
  "prox sensor",
  "v belt b52",
  "solenoid valve",
  "25a contactor",
];

type ActiveView = "landing" | "engineer" | "vendor";

export default function SparePulseApp({
  route = "landing",
}: {
  route?: ActiveView;
}) {
  const router = useRouter();
  const activeView = route;
  const [isDark, setIsDark] = useState(false);

  // Shared data
  const [allNodes, setAllNodes] = useState<NodeItem[]>([]);
  const [sosRequests, setSosRequests] = useState<SosRequestItem[]>([]);

  // Engineer state
  const [selectedLocation, setSelectedLocation] = useState("Hingna MIDC");
  const [clusterFilter, setClusterFilter] = useState("");
  const [query, setQuery] = useState("6205 brg");
  const [askInput, setAskInput] = useState("");
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [activeResultId, setActiveResultId] = useState<number | null>(null);
  const [fitTrigger, setFitTrigger] = useState(0);
  const [contactItem, setContactItem] = useState<SearchResultItem | null>(null);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [aiBanner, setAiBanner] = useState<{
    text: string;
    isError: boolean;
  } | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  // SOS state
  const [sosModalOpen, setSosModalOpen] = useState(false);
  const [passSos, setPassSos] = useState<SosRequestItem | null>(null);
  const [sosBroadcastBanner, setSosBroadcastBanner] = useState<string | null>(null);
  const mySosIdsRef = useRef<Set<number>>(new Set());

  // Vendor state
  const [vendorNodeId, setVendorNodeId] = useState<number | null>(null);
  const [onboardSelectId, setOnboardSelectId] = useState<number>(1);
  const [claimingId, setClaimingId] = useState<number | null>(null);
  const [vendorAddTrigger, setVendorAddTrigger] = useState(0);

  // Toast
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(null), 3800);
  }, []);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains("dark"));
    const savedVendor = Number(localStorage.getItem("sparepulse_vendor_node_id"));
    if (savedVendor) {
      setVendorNodeId(savedVendor);
      setOnboardSelectId(savedVendor);
    }
  }, []);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("sparepulse_theme", next ? "dark" : "light");
  };

  const loadNodes = useCallback(async () => {
    try {
      const data = await fetchNodes();
      setAllNodes(data.nodes || []);
      if (data.nodes?.length && !onboardSelectId) {
        setOnboardSelectId(data.nodes[0].id);
      }
    } catch (err) {
      console.error("Failed to fetch nodes:", err);
    }
  }, [onboardSelectId]);

  const runSearch = useCallback(
    async (qText: string, loc: string, cluster: string, refit = true) => {
      const coords = CLUSTERS[loc] || CLUSTERS["Hingna MIDC"];
      try {
        const data = await searchParts({
          q: qText,
          cluster: cluster || undefined,
          user_lat: coords.lat,
          user_lng: coords.lng,
        });
        setResults(data.results || []);
        setActiveResultId(null);
        if (refit) setFitTrigger((n) => n + 1);
      } catch (err) {
        console.error("Search failed:", err);
      }
    },
    []
  );

  const loadSos = useCallback(async () => {
    try {
      const data = await fetchSosRequests();
      setSosRequests(data.requests || []);
    } catch (err) {
      console.error("SOS load failed:", err);
    }
  }, []);

  useEffect(() => {
    loadNodes();
    loadSos();
  }, [loadNodes, loadSos]);

  useEffect(() => {
    const timer = setTimeout(() => {
      runSearch(query, selectedLocation, clusterFilter, true);
    }, 150);
    return () => clearTimeout(timer);
  }, [query, selectedLocation, clusterFilter, runSearch]);

  const handlePhotoSearch = async (file: File) => {
    setPhotoLoading(true);
    setAiBanner({
      text: "Analyzing part photo...",
      isError: false,
    });
    try {
      const data = await analyzePhotoPartSearch(file);
      const q = data.search_query || data.identified_part || "";
      setAiBanner({
        text: `Identified: ${data.identified_part} (${data.category}) → searching "${q}"`,
        isError: false,
      });
      if (q) setQuery(q);
    } catch (err) {
      setAiBanner({
        text: err instanceof Error ? err.message : "Failed to analyze image",
        isError: true,
      });
    } finally {
      setPhotoLoading(false);
    }
  };

  const handleClaimSos = async (sos: SosRequestItem) => {
    const nodeId = vendorNodeId || 1;
    setClaimingId(sos.id);
    try {
      const updated = await claimSosRequest(sos.id, nodeId);
      setSosRequests((prev) =>
        prev.map((s) => (s.id === updated.id ? updated : s))
      );
      showToast(`Issued Pickup Pass ${updated.pass_code} for ${updated.part_query}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to claim SOS");
    } finally {
      setClaimingId(null);
    }
  };

  const selectedVendorNode =
    allNodes.find((n) => n.id === vendorNodeId) || null;
  const openSosCount = sosRequests.filter((s) => s.status === "OPEN").length;
  const totalParts = allNodes.reduce((acc, n) => acc + (n.part_count || 0), 0);
  const totalUnits = allNodes.reduce((acc, n) => acc + (n.total_units || 0), 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6F9] dark:bg-[#0B0E14] text-[#12161F] dark:text-slate-100">
      {/* ==================== ROUTE-SPECIFIC FLOATING TOP NAVBAR ==================== */}
      <header className="sticky top-0 z-40 px-4 sm:px-6 lg:px-8 pt-4 pb-2 bg-[#F4F6F9]/85 dark:bg-[#0B0E14]/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          {/* Brand */}
          <Link
            href="/"
            className="flex items-center gap-2.5 shrink-0"
          >
            <div className="w-9 h-9 rounded-xl bg-[#12161F] dark:bg-[#1C222D] border border-slate-800/10 dark:border-slate-700 flex items-center justify-center shadow-xs">
              <Zap className="w-4 h-4 text-[#D9232D]" />
            </div>
            <span className="text-lg font-bold tracking-tight text-[#12161F] dark:text-white">
              spare<span className="text-[#D9232D]">pulse</span>
            </span>
          </Link>

          {/* Center Route Badge (separate UI for each route) */}
          {activeView !== "landing" && (
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white dark:bg-[#12161F] border border-slate-200/80 dark:border-slate-800 shadow-[0_2px_14px_rgba(18,22,31,0.05)]">
              <span
                className={`w-2 h-2 rounded-full ${activeView === "engineer" ? "bg-[#D9232D]" : "bg-[#12161F] dark:bg-emerald-400"
                  }`}
              />
              <span className="text-xs sm:text-sm font-semibold text-[#12161F] dark:text-white">
                {activeView === "engineer" ? "Engineer Portal" : "Vendor Portal"}
              </span>
              <span className="text-slate-300 dark:text-slate-700">|</span>
              <Link
                href="/"
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-[#D9232D] transition-colors"
              >
                <ArrowLeft className="w-3 h-3" />
                <span>Switch role</span>
              </Link>
            </div>
          )}

          {/* Right Utilities */}
          <div className="flex items-center gap-2 shrink-0">
            {activeView === "engineer" && (
              <>
                <div className="hidden md:flex items-center gap-2 px-3.5 py-2 rounded-full bg-white dark:bg-[#12161F] border border-slate-200/80 dark:border-slate-800 shadow-[0_2px_12px_rgba(18,22,31,0.04)] w-52 lg:w-60">
                  <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search spares..."
                    className="w-full bg-transparent text-xs text-[#12161F] dark:text-white placeholder-slate-400 focus:outline-none"
                  />
                  <span className="text-[10px] font-mono text-slate-400 bg-[#F4F6F9] dark:bg-[#1C222D] px-1.5 py-0.5 rounded-md border border-slate-200/70 dark:border-slate-700 shrink-0">
                    ⌘K
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSosModalOpen(true)}
                  title="Broadcast Urgent SOS"
                  className="relative w-9 h-9 rounded-full bg-white dark:bg-[#12161F] border border-slate-200/80 dark:border-slate-800 shadow-[0_2px_10px_rgba(18,22,31,0.04)] flex items-center justify-center text-slate-600 dark:text-slate-200 hover:text-[#D9232D] transition-colors cursor-pointer"
                >
                  <Bell className="w-4 h-4" />
                  {openSosCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#D9232D]" />
                  )}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle dark mode"
              title="Toggle dark mode"
              className="w-9 h-9 rounded-full bg-white dark:bg-[#12161F] border border-slate-200/80 dark:border-slate-800 shadow-[0_2px_10px_rgba(18,22,31,0.04)] flex items-center justify-center text-slate-600 dark:text-amber-400 hover:text-[#12161F] transition-colors cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {activeView === "vendor" && selectedVendorNode && (
              <div
                title={selectedVendorNode.name}
                className="w-9 h-9 rounded-full bg-[#12161F] dark:bg-[#D9232D] text-white text-xs font-bold flex items-center justify-center shadow-xs"
              >
                {selectedVendorNode.name.slice(0, 2).toUpperCase()}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ==================== MAIN CONTENT ==================== */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-10 space-y-6">
        {/* Greeting Header Row (shown on Engineer & Vendor routes) */}
        {activeView !== "landing" && (
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
            <div>
              <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#12161F] dark:text-white leading-tight">
                {activeView === "engineer"
                  ? "Factory Engineer Desk"
                  : selectedVendorNode
                    ? selectedVendorNode.name
                    : "Vendor Operations"}
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                {activeView === "engineer"
                  ? `Searching near ${selectedLocation}${clusterFilter ? ` (${clusterFilter} only)` : " across all Nagpur MIDCs"} • ${results.length} matches`
                  : selectedVendorNode
                    ? `${selectedVendorNode.cluster} • ${selectedVendorNode.node_type} • Manage live stock with instant CRUD`
                    : "Select your store once to start adding, editing, and deleting inventory"}
              </p>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {activeView === "vendor" && selectedVendorNode ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      localStorage.removeItem("sparepulse_vendor_node_id");
                      setVendorNodeId(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white dark:bg-[#12161F] border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium text-[#12161F] dark:text-white hover:bg-slate-50 dark:hover:bg-[#1C222D] shadow-xs transition-colors cursor-pointer"
                  >
                    <Store className="w-4 h-4 text-slate-500" />
                    <span>Switch shop</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setVendorAddTrigger((n) => n + 1)}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#12161F] dark:bg-[#D9232D] hover:bg-[#1C222D] dark:hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>New part</span>
                  </button>
                </>
              ) : activeView === "engineer" ? (
                <button
                  type="button"
                  onClick={() => setSosModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#D9232D] hover:bg-[#B91C1C] text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Broadcast SOS</span>
                </button>
              ) : null}
            </div>
          </div>
        )}

        {/* ==================== VIEW 1: DEDICATED ROLE SELECTION LANDING (/) ==================== */}
        {activeView === "landing" && (
          <div className="space-y-6 pt-2">
            {/* Hero Banner */}
            <section className="bento-hero-surface relative overflow-hidden rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-[0_2px_20px_rgba(18,22,31,0.04)] p-7 sm:p-10 min-h-[280px] flex flex-col justify-between gap-6">
              {/* Right-side themed image with smooth left-to-right fade */}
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
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 dark:bg-[#1C222D]/90 backdrop-blur-xs border border-slate-200/70 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200">
                  <Clock className="w-3.5 h-3.5 text-[#D9232D]" />
                  <span>Nagpur MIDC Grid &bull; Hingna &bull; MIHAN &bull; Butibori</span>
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 dark:bg-[#1C222D]/90 backdrop-blur-xs border border-slate-200/70 dark:border-slate-700 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>{allNodes.length} units &bull; {totalParts} spares ready</span>
                </span>
              </div>

              <div className="relative z-10 max-w-xl">
                <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-[#12161F] dark:text-white leading-[1.08]">
                  Zero downtime. Choose your workspace.
                </h1>
                <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-3 leading-relaxed">
                  Open SparePulse as a Factory Engineer to locate emergency spares on the map, or as a Vendor / Supplier to manage live inventory CRUD and respond to SOS alerts.
                </p>
              </div>
            </section>

            {/* Two Distinct Role Cards -> Separate Routes (/engineer and /vendor) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Open as Engineer */}
              <div className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-[0_2px_18px_rgba(18,22,31,0.04)] p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="w-12 h-12 rounded-2xl bg-red-50 dark:bg-red-950/50 text-[#D9232D] flex items-center justify-center">
                      <Wrench className="w-6 h-6" />
                    </div>
                    <span className="px-3 py-1 rounded-full text-xs font-semibold bg-red-50 dark:bg-red-950/50 text-[#D9232D]">
                      /engineer
                    </span>
                  </div>
                  <div>
                    <h2 className="text-2xl font-semibold tracking-tight text-[#12161F] dark:text-white">
                      Open as Factory Engineer
                    </h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                      Search nearby spare parts with fuzzy codes, inspect locations on the live map, call suppliers directly, or broadcast an urgent SOS.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {["Live Leaflet Map", "Photo Search", "Urgent SOS"].map((tag) => (
                      <span
                        key={tag}
                        className="px-3 py-1 rounded-full bg-[#F4F6F9] dark:bg-[#1C222D] text-xs font-medium text-slate-600 dark:text-slate-300"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <Link
                  href="/engineer"
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-full bg-[#D9232D] hover:bg-[#B91C1C] text-white text-sm font-semibold shadow-sm transition-colors"
                >
                  <span>Open Engineer Portal</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>

              {/* Open as Vendor */}
              <div className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-[0_2px_18px_rgba(18,22,31,0.04)] p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="w-12 h-12 rounded-2xl bg-[#F4F6F9] dark:bg-[#1C222D] text-[#12161F] dark:text-white flex items-center justify-center">
                      <Warehouse className="w-6 h-6" />
                    </div>
                    <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#F4F6F9] dark:bg-[#1C222D] text-slate-700 dark:text-slate-200">
                      /vendor
                    </span>
                  </div>
                  <div>
                    <h2 className="text-2xl font-semibold tracking-tight text-[#12161F] dark:text-white">
                      Open as Vendor / Supplier
                    </h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                      Add, edit, and delete your spare parts inventory in real time, claim open SOS alerts, and issue instant SP-XXXX pickup passes.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {["Inventory CRUD", "Live SOS Queue", "Pickup Passes"].map((tag) => (
                      <span
                        key={tag}
                        className="px-3 py-1 rounded-full bg-[#F4F6F9] dark:bg-[#1C222D] text-xs font-medium text-slate-600 dark:text-slate-300"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <Link
                  href="/vendor"
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-full bg-[#12161F] dark:bg-white hover:bg-[#1C222D] dark:hover:bg-slate-200 text-white dark:text-[#12161F] text-sm font-semibold shadow-sm transition-colors"
                >
                  <span>Open Vendor Portal</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            {/* Subtle Stats Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Verified Units</div>
                  <div className="text-2xl font-semibold tabular-nums mt-0.5">{allNodes.length}</div>
                </div>
                <div className="w-9 h-9 rounded-full bg-[#F4F6F9] dark:bg-[#1C222D] flex items-center justify-center text-slate-600 dark:text-slate-300">
                  <ShieldCheck className="w-4 h-4" />
                </div>
              </div>
              <div className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Indexed Spares</div>
                  <div className="text-2xl font-semibold tabular-nums mt-0.5">
                    {totalParts}{" "}
                    <span className="text-xs font-medium text-emerald-600">({totalUnits} pcs)</span>
                  </div>
                </div>
                <div className="w-9 h-9 rounded-full bg-[#F4F6F9] dark:bg-[#1C222D] flex items-center justify-center text-slate-600 dark:text-slate-300">
                  <Package className="w-4 h-4" />
                </div>
              </div>
              <div className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">Open SOS Alerts</div>
                  <div className="text-2xl font-semibold tabular-nums text-[#D9232D] mt-0.5">
                    {openSosCount}
                  </div>
                </div>
                <div className="w-9 h-9 rounded-full bg-red-50 dark:bg-red-950/50 flex items-center justify-center text-[#D9232D]">
                  <Siren className="w-4 h-4" />
                </div>
              </div>
            </div>

            {/* Soft Quick-Search Card */}
            <section className="bento-ask-surface rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex flex-wrap gap-2">
                {QUICK_CHIPS.slice(0, 3).map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => {
                      setQuery(chip);
                      router.push("/engineer");
                    }}
                    className="px-3 py-1.5 rounded-full bg-white/90 dark:bg-[#1C222D] border border-slate-200/80 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#D9232D] hover:text-[#D9232D] transition-colors cursor-pointer"
                  >
                    {chip}
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  router.push("/engineer");
                }}
                className="flex-1 flex items-center gap-2 bg-white dark:bg-[#12161F] border border-slate-200/80 dark:border-slate-700 rounded-full p-1.5 pl-3 shadow-xs"
              >
                <Sparkles className="w-4 h-4 text-[#D9232D] shrink-0" />
                <input
                  type="text"
                  value={askInput}
                  onChange={(e) => setAskInput(e.target.value)}
                  placeholder="Jump straight to a part search..."
                  className="w-full bg-transparent text-xs sm:text-sm text-[#12161F] dark:text-white placeholder-slate-400 focus:outline-none"
                />
                <button
                  type="submit"
                  aria-label="Open engineer search"
                  className="w-8 h-8 rounded-full bg-[#D9232D] hover:bg-[#B91C1C] text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
              </form>
            </section>
          </div>
        )}

        {/* ==================== VIEW 2: ENGINEER PORTAL ==================== */}
        {activeView === "engineer" && (
          <div className="space-y-5">
            {/* Search Command Card */}
            <section className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-[0_2px_16px_rgba(18,22,31,0.04)] p-4 sm:p-5 space-y-3.5">
              <div className="flex flex-col lg:flex-row gap-2.5">
                <div className="relative flex-1 flex items-center bg-[#F4F6F9] dark:bg-[#1C222D] rounded-full border border-slate-200/80 dark:border-slate-700 px-3.5 py-2 focus-within:bg-white dark:focus-within:bg-[#161B26] focus-within:border-[#12161F] dark:focus-within:border-slate-500 transition-colors">
                  <Search className="w-4 h-4 text-slate-400 shrink-0" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search bearing code, sensor, valve, or store shorthand..."
                    className="w-full px-3 bg-transparent text-sm text-[#12161F] dark:text-white placeholder-slate-400 focus:outline-none"
                  />
                  {query.trim() && (
                    <button
                      type="button"
                      onClick={() => setQuery("")}
                      className="text-xs font-medium text-slate-500 hover:text-[#12161F] dark:hover:text-white px-2 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handlePhotoSearch(f);
                      e.target.value = "";
                    }}
                  />
                  <button
                    type="button"
                    disabled={photoLoading}
                    onClick={() => photoInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-[#12161F] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#12161F] dark:text-white shrink-0 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5 text-[#D9232D]" />
                    <span className="hidden sm:inline">
                      {photoLoading ? "Analyzing..." : "Photo search"}
                    </span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={selectedLocation}
                    onChange={(e) => setSelectedLocation(e.target.value)}
                    className="px-4 py-2.5 rounded-full bg-[#F4F6F9] dark:bg-[#1C222D] border border-slate-200/80 dark:border-slate-700 text-xs font-medium text-[#12161F] dark:text-white focus:outline-none cursor-pointer"
                  >
                    <option value="Hingna MIDC">Hub: Hingna MIDC</option>
                    <option value="MIHAN">Hub: MIHAN</option>
                    <option value="Butibori MIDC">Hub: Butibori MIDC</option>
                  </select>
                  <select
                    value={clusterFilter}
                    onChange={(e) => setClusterFilter(e.target.value)}
                    className="px-4 py-2.5 rounded-full bg-[#F4F6F9] dark:bg-[#1C222D] border border-slate-200/80 dark:border-slate-700 text-xs font-medium text-[#12161F] dark:text-white focus:outline-none cursor-pointer"
                  >
                    <option value="">All clusters</option>
                    <option value="Hingna MIDC">Only Hingna</option>
                    <option value="MIHAN">Only MIHAN</option>
                    <option value="Butibori MIDC">Only Butibori</option>
                  </select>
                </div>
              </div>

              {aiBanner && (
                <div
                  className={`flex items-center justify-between gap-3 px-4 py-2 rounded-2xl text-xs font-medium border ${aiBanner.isError
                    ? "bg-red-50 border-red-200 text-[#D9232D]"
                    : "bg-emerald-50 border-emerald-200 text-emerald-800"
                    }`}
                >
                  <span>{aiBanner.text}</span>
                  <button
                    type="button"
                    onClick={() => setAiBanner(null)}
                    className="cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-1.5">
                {QUICK_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setQuery(chip)}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${query.trim().toLowerCase() === chip
                      ? "bg-[#12161F] dark:bg-[#D9232D] text-white"
                      : "bg-[#F4F6F9] dark:bg-[#1C222D] text-slate-600 dark:text-slate-300 hover:text-[#D9232D]"
                      }`}
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </section>

            {sosBroadcastBanner && (
              <div className="px-4 py-3 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-[#D9232D] text-xs font-medium flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <Radio className="w-4 h-4 shrink-0 animate-pulse" />
                  <span className="truncate">{sosBroadcastBanner}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSosBroadcastBanner(null)}
                  className="cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Split Bento Grid: Results List + Leaflet Map */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <section className="lg:col-span-6 bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-[0_2px_16px_rgba(18,22,31,0.04)] p-5 space-y-3">
                <div className="flex items-center justify-between pb-1">
                  <h2 className="text-base font-semibold text-[#12161F] dark:text-white">
                    Ranked matches
                  </h2>
                  <span className="px-2.5 py-1 rounded-full bg-[#12161F] dark:bg-[#1C222D] text-white text-[11px] font-mono font-semibold">
                    {results.length} found
                  </span>
                </div>

                <div className="space-y-2.5 max-h-[560px] overflow-y-auto custom-scrollbar pr-1">
                  {results.length === 0 ? (
                    <div className="rounded-2xl bg-[#F4F6F9] dark:bg-[#1C222D] p-10 text-center">
                      <SearchX className="w-6 h-6 text-slate-400 mx-auto mb-2" />
                      <div className="text-sm font-semibold text-[#12161F] dark:text-white">
                        No matching spares found
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Try a quick chip above or broadcast an urgent SOS.
                      </p>
                    </div>
                  ) : (
                    results.map((item, idx) => {
                      const isActive = activeResultId === item.id;
                      const isTop = idx === 0 && !isActive;
                      return (
                        <div
                          key={item.id}
                          onClick={() => setActiveResultId(item.id)}
                          className={`rounded-2xl p-4 cursor-pointer transition-all border ${isActive
                            ? "border-[#D9232D] bg-red-50/40 dark:bg-red-950/25 ring-2 ring-[#D9232D]/30"
                            : isTop
                              ? "bg-[#D9232D] text-white border-[#D9232D] shadow-sm"
                              : "bg-[#F4F6F9]/85 dark:bg-[#1C222D]/80 border-transparent hover:border-slate-300 dark:hover:border-slate-600"
                            }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5 mb-1">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${isTop
                                    ? "bg-white/20 text-white"
                                    : availabilityBadgeClass(item.availability_type)
                                    }`}
                                >
                                  {item.availability_type}
                                </span>
                                <span
                                  className={`text-[11px] font-mono ${isTop
                                    ? "text-white/85"
                                    : "text-slate-500 dark:text-slate-400"
                                    }`}
                                >
                                  {item.category} &bull; {item.quantity} pcs
                                </span>
                              </div>
                              <div className="text-sm font-semibold truncate">
                                {item.normalized_name}
                              </div>
                              <div
                                className={`text-xs mt-0.5 flex items-center gap-1 ${isTop
                                  ? "text-white/80"
                                  : "text-slate-500 dark:text-slate-400"
                                  }`}
                              >
                                <span className="truncate">{item.node_name}</span>
                                {item.verified && (
                                  <BadgeCheck className="w-3.5 h-3.5 shrink-0" />
                                )}
                              </div>
                            </div>

                            <div className="text-right shrink-0 space-y-1.5">
                              <div
                                className={`text-xs font-mono font-bold ${isTop
                                  ? "text-white"
                                  : "text-[#12161F] dark:text-white"
                                  }`}
                              >
                                {item.pickup_eta_mins}m &bull; {item.distance_km} km
                              </div>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActiveResultId(item.id);
                                  setContactItem(item);
                                }}
                                className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${isTop
                                  ? "bg-white text-[#D9232D]"
                                  : "bg-[#12161F] dark:bg-white text-white dark:text-[#12161F]"
                                  }`}
                              >
                                <PhoneCall className="w-3 h-3" />
                                <span>Call</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </section>

              <section className="lg:col-span-6 bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-[0_2px_16px_rgba(18,22,31,0.04)] overflow-hidden h-[460px] lg:h-[628px]">
                <SpareMap
                  allNodes={allNodes}
                  results={results}
                  selectedLocation={selectedLocation}
                  clusterFilter={clusterFilter}
                  activeResultId={activeResultId}
                  onSelectResult={(id) => setActiveResultId(id)}
                  fitTrigger={fitTrigger}
                />
              </section>
            </div>
          </div>
        )}

        {/* ==================== VIEW 3: VENDOR PORTAL (WITH FULL CRUD) ==================== */}
        {activeView === "vendor" && (
          <div>
            {!selectedVendorNode ? (
              <section className="max-w-lg mx-auto my-8 bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-[0_8px_30px_rgba(18,22,31,0.06)] p-7 sm:p-8 space-y-5">
                <div className="w-12 h-12 rounded-2xl bg-red-50 dark:bg-red-950/50 text-[#D9232D] flex items-center justify-center">
                  <Store className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-2xl font-semibold tracking-tight text-[#12161F] dark:text-white">
                    Which shop is yours?
                  </h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    Pick your Nagpur MIDC unit once to add, edit, and delete your
                    live inventory.
                  </p>
                </div>
                <select
                  value={onboardSelectId}
                  onChange={(e) => setOnboardSelectId(Number(e.target.value))}
                  className="w-full px-4 py-3 text-sm font-medium bg-[#F4F6F9] dark:bg-[#1C222D] text-[#12161F] dark:text-white border border-slate-200 dark:border-slate-700 rounded-2xl focus:outline-none focus:border-[#D9232D]"
                >
                  {allNodes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.name} ({n.cluster} &bull; {n.node_type})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const id = onboardSelectId || allNodes[0]?.id;
                    if (!id) return;
                    setVendorNodeId(id);
                    localStorage.setItem("sparepulse_vendor_node_id", String(id));
                    const node = allNodes.find((n) => n.id === id);
                    showToast(`Shop saved: ${node?.name || "Your Unit"}`);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#D9232D] hover:bg-[#B91C1C] text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Continue to inventory</span>
                </button>
              </section>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Left (8/12): Inventory CRUD Manager */}
                <div className="lg:col-span-8 space-y-5">
                  <VendorInventoryCrud
                    vendorNodeId={selectedVendorNode.id}
                    vendorNodeLabel={`${selectedVendorNode.cluster} • ${selectedVendorNode.node_type}`}
                    externalAddTrigger={vendorAddTrigger}
                    onInventoryChanged={async () => {
                      await loadNodes();
                      await runSearch(query, selectedLocation, clusterFilter, false);
                    }}
                    onToast={showToast}
                  />
                </div>

                {/* Right (4/12): Live SOS Dispatch Queue */}
                <div className="lg:col-span-4 space-y-5">
                  <section className="bg-white dark:bg-[#12161F] rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-[0_2px_16px_rgba(18,22,31,0.04)] p-5 sm:p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="text-lg font-semibold tracking-tight text-[#12161F] dark:text-white">
                        Live SOS queue
                      </h2>
                      <span className="px-2.5 py-1 rounded-full bg-red-50 dark:bg-red-950/60 text-[#D9232D] text-[11px] font-semibold">
                        {openSosCount} open
                      </span>
                    </div>

                    <div className="space-y-3 max-h-[560px] overflow-y-auto custom-scrollbar pr-1">
                      {sosRequests.length === 0 ? (
                        <div className="rounded-2xl bg-[#F4F6F9] dark:bg-[#1C222D] p-8 text-center text-xs text-slate-500">
                          No SOS requests right now.
                        </div>
                      ) : (
                        sosRequests.map((sos) => {
                          const isOpen = sos.status === "OPEN";
                          return (
                            <div
                              key={sos.id}
                              className={`rounded-2xl p-4 space-y-2.5 border ${isOpen
                                ? "bg-red-50/50 dark:bg-red-950/25 border-red-200/80 dark:border-red-900/60"
                                : "bg-[#F4F6F9] dark:bg-[#1C222D] border-transparent"
                                }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${isOpen
                                    ? "bg-[#D9232D] text-white"
                                    : "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400"
                                    }`}
                                >
                                  {isOpen ? sos.urgency : `PASS ${sos.pass_code}`}
                                </span>
                                <span className="text-[11px] font-mono text-slate-400">
                                  {String(sos.created_at || "").slice(11, 16)}
                                </span>
                              </div>
                              <div>
                                <div className="text-sm font-semibold text-[#12161F] dark:text-white">
                                  {sos.part_query}
                                </div>
                                <div className="text-xs text-slate-500 dark:text-slate-400">
                                  {sos.requester_name} &bull; {sos.requester_cluster}
                                </div>
                              </div>
                              {isOpen ? (
                                <button
                                  type="button"
                                  disabled={claimingId === sos.id}
                                  onClick={() => handleClaimSos(sos)}
                                  className="w-full py-2 rounded-full bg-[#D9232D] hover:bg-[#B91C1C] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
                                >
                                  {claimingId === sos.id
                                    ? "Issuing pass..."
                                    : "I have it — issue pass"}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setPassSos(sos)}
                                  className="w-full py-2 rounded-full bg-white dark:bg-[#12161F] border border-slate-200 dark:border-slate-700 text-[#12161F] dark:text-white text-xs font-semibold cursor-pointer"
                                >
                                  View pickup pass
                                </button>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </section>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Subtle Minimal Footer */}
      <footer className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pb-6 pt-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-xs text-slate-400">
        <span>
          SparePulse Nagpur &bull; Hingna MIDC &bull; MIHAN &bull; Butibori MIDC
        </span>
        <span className="font-mono text-[11px]">
          Local Mock Mode &bull; CRUD persisted in browser
        </span>
      </footer>

      {/* Modals */}
      <ContactModal item={contactItem} onClose={() => setContactItem(null)} />
      <SosModal
        open={sosModalOpen}
        initialQuery={query.trim()}
        initialCluster={selectedLocation}
        onClose={() => setSosModalOpen(false)}
        onCreated={(sos) => {
          mySosIdsRef.current.add(sos.id);
          setSosRequests((prev) =>
            prev.some((s) => s.id === sos.id) ? prev : [sos, ...prev]
          );
          setSosModalOpen(false);
          setSosBroadcastBanner(
            `Broadcasting to ${allNodes.length || 15} Nagpur units for "${sos.part_query}"`
          );
          showToast(`SOS broadcasted for "${sos.part_query}"`);
        }}
      />
      <PassModal
        sos={passSos}
        onClose={() => setPassSos(null)}
        onToast={showToast}
      />

      {/* Toast */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-[1100] bg-[#12161F] text-white border border-slate-700 shadow-xl rounded-full px-5 py-2.5 text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#D9232D] shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
