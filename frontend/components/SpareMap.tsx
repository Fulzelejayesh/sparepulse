"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import { Maximize2 } from "lucide-react";
import { CLUSTERS, type NodeItem, type SearchResultItem } from "@/lib/types";

interface SpareMapProps {
  allNodes: NodeItem[];
  results: SearchResultItem[];
  selectedLocation: string;
  clusterFilter: string;
  activeResultId: number | null;
  onSelectResult: (resultId: number) => void;
  fitTrigger: number;
}

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export default function SpareMap({
  allNodes,
  results,
  selectedLocation,
  clusterFilter,
  activeResultId,
  onSelectResult,
  fitTrigger,
}: SpareMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);
  const nodesLayerRef = useRef<L.LayerGroup | null>(null);
  const markersByNodeIdRef = useRef<Map<number, L.CircleMarker>>(new Map());
  const lastFitTriggerRef = useRef<number>(-1);
  const onSelectResultRef = useRef(onSelectResult);
  onSelectResultRef.current = onSelectResult;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, { zoomControl: true }).setView(
      [21.125, 78.99],
      13
    );

    const osmTileLayer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    });
    const esriFallbackLayer = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
      { attribution: "Tiles &copy; Esri", maxZoom: 19 }
    );

    let osmErrorCount = 0;
    let usingFallback = false;
    osmTileLayer.on("tileerror", () => {
      osmErrorCount += 1;
      if (!usingFallback && osmErrorCount >= 3) {
        usingFallback = true;
        map.removeLayer(osmTileLayer);
        esriFallbackLayer.addTo(map);
      }
    });
    osmTileLayer.addTo(map);

    userLayerRef.current = L.layerGroup().addTo(map);
    nodesLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const ro = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    ro.observe(containerRef.current);

    setTimeout(() => {
      map.invalidateSize({ animate: false });
    }, 100);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const userLayer = userLayerRef.current;
    const nodesLayer = nodesLayerRef.current;
    if (!map || !userLayer || !nodesLayer) return;

    userLayer.clearLayers();
    const userCoords = CLUSTERS[selectedLocation] || CLUSTERS["Hingna MIDC"];
    const userIcon = L.divIcon({
      className: "user-pulse-icon",
      html: `<div style="width:16px;height:16px;border-radius:9999px;background:#12161F;border:3px solid #ffffff;box-shadow:0 0 0 4px rgba(18,22,31,0.28);"></div>`,
      iconSize: [16, 16],
      iconAnchor: [8, 8],
    });
    L.marker([userCoords.lat, userCoords.lng], { icon: userIcon, zIndexOffset: 500 })
      .bindPopup(
        `<div style="font-size:12px;"><strong>Your Hub</strong><br/>${escapeHtml(selectedLocation)}</div>`
      )
      .addTo(userLayer);

    nodesLayer.clearLayers();
    markersByNodeIdRef.current.clear();

    const matchesByNode = new Map<number, SearchResultItem[]>();
    for (const item of results) {
      if (item.node_id === null) continue;
      const list = matchesByNode.get(item.node_id) || [];
      list.push(item);
      matchesByNode.set(item.node_id, list);
    }

    const boundsPoints: L.LatLngExpression[] = [];

    for (const node of allNodes) {
      const nodeMatches = matchesByNode.get(node.id) || [];
      const isMatch = nodeMatches.length > 0;
      if (!isMatch && clusterFilter && node.cluster !== clusterFilter) {
        continue;
      }

      const isSelectedNode =
        activeResultId !== null && nodeMatches.some((m) => m.id === activeResultId);

      const marker = L.circleMarker([node.lat, node.lng], {
        radius: isSelectedNode ? 11 : isMatch ? 8.5 : 5,
        color: isSelectedNode ? "#12161F" : isMatch ? "#FFFFFF" : "#64748B",
        weight: isSelectedNode ? 3 : isMatch ? 2 : 1.25,
        fillColor: isSelectedNode ? "#B91C1C" : isMatch ? "#D9232D" : "#94A3B8",
        fillOpacity: isMatch ? 0.95 : 0.55,
      });

      let popupHtml = `<div style="font-size:12px;min-width:210px;">
        <div style="font-weight:700;font-size:13px;">${escapeHtml(node.name)}</div>
        <div style="opacity:0.75;margin-bottom:6px;">${escapeHtml(node.node_type)} &bull; ${escapeHtml(node.cluster)}</div>`;

      if (isMatch) {
        const first = nodeMatches[0];
        popupHtml += `<div style="font-family:monospace;font-size:11px;color:#059669;font-weight:600;margin-bottom:6px;">
          ${first.distance_km} km away &bull; ~${first.pickup_eta_mins}m pickup ETA
        </div>
        <div style="border-top:1px solid #cbd5e1;padding-top:6px;">`;
        for (const m of nodeMatches.slice(0, 3)) {
          popupHtml += `<div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:2px;">
            <span style="font-family:monospace;font-size:11px;">${escapeHtml(m.raw_name)}</span>
            <span style="font-family:monospace;font-weight:700;color:${
              m.availability_type === "Emergency Borrow" ? "#D9232D" : "#059669"
            };">Qty ${m.quantity}</span>
          </div>`;
        }
        if (nodeMatches.length > 3) {
          popupHtml += `<div style="opacity:0.7;">+${nodeMatches.length - 3} more matching items</div>`;
        }
        popupHtml += `</div>`;
      } else {
        popupHtml += `<div style="font-family:monospace;font-size:11px;opacity:0.7;">${node.part_count} parts indexed</div>`;
      }
      popupHtml += `</div>`;

      marker.bindPopup(popupHtml);
      marker.on("click", () => {
        if (nodeMatches.length > 0) {
          onSelectResultRef.current(nodeMatches[0].id);
        }
      });
      marker.addTo(nodesLayer);
      markersByNodeIdRef.current.set(node.id, marker);

      if (isMatch) {
        boundsPoints.push([node.lat, node.lng]);
      }
    }

    if (lastFitTriggerRef.current !== fitTrigger) {
      lastFitTriggerRef.current = fitTrigger;
      if (boundsPoints.length > 0) {
        boundsPoints.push([userCoords.lat, userCoords.lng]);
        map.fitBounds(boundsPoints as L.LatLngBoundsExpression, {
          padding: [44, 44],
          maxZoom: 14,
        });
      } else {
        map.setView([userCoords.lat, userCoords.lng], userCoords.zoom);
      }
    }
  }, [allNodes, results, selectedLocation, clusterFilter, activeResultId, fitTrigger]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || activeResultId === null) return;
    const match = results.find((r) => r.id === activeResultId);
    if (!match) return;
    map.flyTo([match.lat, match.lng], 15, { duration: 0.45 });
    if (match.node_id === null) return;
    const marker = markersByNodeIdRef.current.get(match.node_id);
    if (marker) {
      setTimeout(() => marker.openPopup(), 240);
    }
  }, [activeResultId, results]);

  const handleFitBounds = () => {
    const map = mapRef.current;
    if (!map) return;
    const userCoords = CLUSTERS[selectedLocation] || CLUSTERS["Hingna MIDC"];
    const pts: L.LatLngExpression[] = results.map((r) => [r.lat, r.lng]);
    if (pts.length > 0) {
      pts.push([userCoords.lat, userCoords.lng]);
      map.fitBounds(pts as L.LatLngBoundsExpression, {
        padding: [44, 44],
        maxZoom: 14,
      });
    } else {
      map.setView([userCoords.lat, userCoords.lng], userCoords.zoom);
    }
  };

  return (
    <div className="relative w-full h-full">
      <div ref={containerRef} className="w-full h-full min-h-[400px] z-10" />

      <div className="absolute bottom-3.5 left-3.5 z-[400] bg-white/95 dark:bg-[#12161F]/95 backdrop-blur-xs border border-slate-200 dark:border-slate-700 rounded-md shadow-md px-3.5 py-2.5 text-xs space-y-1.5">
        <div className="font-mono font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-[10px]">
          Map Legend
        </div>
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200">
            <span className="w-2.5 h-2.5 rounded-full bg-[#D9232D] ring-2 ring-red-200 dark:ring-red-900 inline-block" />
            Match
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200">
            <span className="w-2.5 h-2.5 rounded-full bg-[#12161F] dark:bg-white ring-2 ring-slate-300 dark:ring-slate-600 inline-block" />
            Your Hub
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-500 dark:text-slate-400">
            <span className="w-2 h-2 rounded-full bg-slate-400 inline-block" />
            Other Unit
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={handleFitBounds}
        className="absolute top-3.5 right-3.5 z-[400] inline-flex items-center gap-1.5 bg-white dark:bg-[#12161F] hover:bg-slate-50 dark:hover:bg-[#1C222D] text-[#12161F] dark:text-white font-semibold text-xs px-3 py-2 rounded-md shadow-sm border border-slate-300 dark:border-slate-700 cursor-pointer"
      >
        <Maximize2 className="w-3.5 h-3.5 text-[#D9232D]" />
        <span>Fit Visible Pins</span>
      </button>
    </div>
  );
}
