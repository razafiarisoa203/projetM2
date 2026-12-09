import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export type InfraStatus = "fonctionnel" | "a_surveiller" | "critique";
export type InfraType = "voirie" | "eclairage" | "eau" | "education" | "sante";

export type Infrastructure = {
  id: number;
  name: string;
  type: InfraType;
  status: InfraStatus;
  commune: string;
  lat: number;
  lng: number;
  priority: "Haute" | "Moyenne" | "Basse";
  detail: string;
};

export const STATUS_COLORS: Record<InfraStatus, string> = {
  fonctionnel: "#22c55e",
  a_surveiller: "#f59e0b",
  critique: "#ef4444",
};

export const STATUS_LABELS: Record<InfraStatus, string> = {
  fonctionnel: "Fonctionnel",
  a_surveiller: "À surveiller",
  critique: "Critique",
};

export const TYPE_LABELS: Record<InfraType, string> = {
  voirie: "Voirie",
  eclairage: "Éclairage",
  eau: "Eau",
  education: "Éducation",
  sante: "Santé",
};

type Props = {
  items: Infrastructure[];
  selectedId?: number | null;
  onSelect?: (item: Infrastructure) => void;
  height?: string;
};

export default function InfrastructureMap({ items, selectedId, onSelect, height = "420px" }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, { zoomControl: true }).setView([-18.8792, 47.5079], 12);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    setTimeout(() => map.invalidateSize(), 0);
    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();

    items.forEach((item) => {
      const color = STATUS_COLORS[item.status];
      const isSelected = item.id === selectedId;
      const marker = L.circleMarker([item.lat, item.lng], {
        radius: isSelected ? 10 : 7,
        color: isSelected ? "#0f172a" : "#ffffff",
        weight: isSelected ? 3 : 2,
        fillColor: color,
        fillOpacity: 0.95,
      });

      marker.bindTooltip(
        `<div style="font-size:12px"><strong>${item.name}</strong><br/>${TYPE_LABELS[item.type]} · ${STATUS_LABELS[item.status]}</div>`,
        { direction: "top", offset: [0, -6] }
      );

      marker.on("click", () => onSelect?.(item));
      marker.addTo(layer);
    });

    if (items.length > 0) {
      const bounds = L.latLngBounds(items.map((i) => [i.lat, i.lng] as [number, number]));
      map.fitBounds(bounds.pad(0.25), { maxZoom: 14, animate: false });
    }
    setTimeout(() => map.invalidateSize(), 0);
  }, [items, selectedId, onSelect]);

  return <div ref={containerRef} style={{ height, width: "100%" }} className="rounded-xl" />;
}
