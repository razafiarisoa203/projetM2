import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  ETAT_LABELS,
  getDomain,
  type InfraEtat,
  type Infrastructure,
} from "../../role/gestionnaireprojet/types";

export const TOLIARA_1_CENTER: [number, number] = [-23.3568, 43.6662];

export const ETAT_COLORS: Record<InfraEtat, string> = {
  bon: "#22c55e",
  moyen: "#f59e0b",
  degrade: "#f97316",
  hors_service: "#ef4444",
};

export const DOMAIN_COLORS: Record<string, string> = {
  routes: "#0284c7",
  infrastructures: "#7c3aed",
  environnement: "#059669",
  assainissement: "#0891b2",
  marches: "#d97706",
};

type Props = {
  items: Infrastructure[];
  canManage: boolean;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  onMapClick?: (lat: number, lng: number) => void;
  height?: string;
};

export default function ToliaraMap({ items, canManage, selectedId, onSelect, onMapClick, height = "520px" }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const clickRef = useRef(onMapClick);
  const selectRef = useRef(onSelect);
  const manageRef = useRef(canManage);

  clickRef.current = onMapClick;
  selectRef.current = onSelect;
  manageRef.current = canManage;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, { zoomControl: true }).setView(TOLIARA_1_CENTER, 13);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 19,
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);

    map.on("click", (e: L.LeafletMouseEvent) => {
      if (!manageRef.current) return;
      clickRef.current?.(e.latlng.lat, e.latlng.lng);
    });

    mapRef.current = map;
    setTimeout(() => map.invalidateSize(), 0);

    const resizeObserver = new ResizeObserver(() => map.invalidateSize());
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    if (canManage) {
      containerRef.current?.classList.add("cursor-crosshair");
    } else {
      containerRef.current?.classList.remove("cursor-crosshair");
    }

    layer.clearLayers();

    const located = items.filter(
      (i) => typeof i.lat === "number" && typeof i.lng === "number",
    );

    located.forEach((item) => {
      const isSelected = item.id === selectedId;
      const color = DOMAIN_COLORS[item.domain] ?? ETAT_COLORS[item.etat];
      const marker = L.circleMarker([item.lat as number, item.lng as number], {
        radius: isSelected ? 11 : 8,
        color: isSelected ? "#0f172a" : "#ffffff",
        weight: isSelected ? 3 : 2,
        fillColor: color,
        fillOpacity: 0.95,
      });

      const domain = getDomain(item.domain);
      marker.bindTooltip(
        `<div style="font-size:12px"><strong>${item.name}</strong><br/>${domain.label} · ${ETAT_LABELS[item.etat]}</div>`,
        { direction: "top", offset: [0, -8] },
      );

      marker.bindPopup(
        `<div style="font-size:12px;min-width:160px">
          <div style="font-weight:600;margin-bottom:2px">${item.name}</div>
          <div style="color:#64748b">${item.code}</div>
          <div style="margin-top:4px">${domain.label} · ${item.type}</div>
          <div style="color:#64748b">${item.location || "Localisation non renseignée"}</div>
          <div style="margin-top:4px">État : <strong>${ETAT_LABELS[item.etat]}</strong></div>
        </div>`,
      );

      marker.on("click", (e) => {
        L.DomEvent.stopPropagation(e);
        selectRef.current?.(item.id);
      });
      marker.addTo(layer);
    });

    if (located.length > 0) {
      const bounds = L.latLngBounds(located.map((i) => [i.lat as number, i.lng as number] as [number, number]));
      map.fitBounds(bounds.pad(0.3), { maxZoom: 14, animate: false });
    } else {
      map.setView(TOLIARA_1_CENTER, 13, { animate: false });
    }
    setTimeout(() => map.invalidateSize(), 0);
  }, [items, canManage, selectedId]);

  return <div ref={containerRef} style={{ height, width: "100%" }} className="overflow-hidden rounded-xl" />;
}
