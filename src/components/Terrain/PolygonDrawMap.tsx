import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet-draw/dist/leaflet.draw.css";
import "leaflet-draw";
import { Eraser, Map as MapIcon, Upload } from "lucide-react";
import { arePointsInsideBoundary, getBoundaryMaskGeoJSON, isPointInsideBoundary, type LatLngPoint } from "../../utils/mapUtils";

export type { LatLngPoint };

type PolygonDrawMapProps = {
  /** Points du polygone (fermé ou non) */
  value?: LatLngPoint[];
  /** Appelé à chaque création / édition / suppression */
  onChange?: (points: LatLngPoint[], areaM2: number) => void;
  /** Hauteur CSS de la carte */
  height?: string;
  /** Centre initial */
  center?: [number, number];
  /** Zoom initial */
  zoom?: number;
  /** Label affiché sur le polygone */
  label?: string;
  /** Désactive le dessin */
  readOnly?: boolean;
  /** Polygone de référence (ex. topo), affiché en lecture seule */
  readOnlyPolygon?: LatLngPoint[];
  /** Position ponctuelle de référence (ex. coordonnées du topo) */
  referencePoint?: LatLngPoint;
  /** Limite administrative à mettre en évidence */
  boundaryFeature?: unknown;
  /** Libellé de la limite affiché sur la carte */
  boundaryLabel?: string;
  /** Zoom maximum lors du cadrage sur la limite */
  boundaryMaxZoom?: number;
  /** Appelé quand une action carte est refusée car hors du territoire sélectionné */
  onOutsideBoundary?: (message: string) => void;
};

/** Surface approximative d'un polygone en m² (projection équirectangulaire locale). */
export function computePolygonAreaM2(points: LatLngPoint[]): number {
  if (!points || points.length < 3) return 0;
  const R = 6378137; // rayon terrestre (m)
  const toRad = (d: number) => (d * Math.PI) / 180;
  const lats = points.map((p) => p.lat);
  const meanLat = lats.reduce((a, b) => a + b, 0) / lats.length;
  const cosLat = Math.cos(toRad(meanLat));

  // Projection locale en mètres
  const xy = points.map((p) => ({
    x: toRad(p.lng) * R * cosLat,
    y: toRad(p.lat) * R,
  }));

  let area = 0;
  for (let i = 0; i < xy.length; i++) {
    const j = (i + 1) % xy.length;
    area += xy[i].x * xy[j].y - xy[j].x * xy[i].y;
  }
  return Math.abs(area / 2);
}

function pointsFromLayer(layer: L.Layer): LatLngPoint[] {
  // @ts-expect-error leaflet polygon
  const latlngs = layer.getLatLngs?.()?.[0] ?? layer.getLatLngs?.() ?? [];
  const flat = Array.isArray(latlngs[0]) ? latlngs[0] : latlngs;
  return (flat as L.LatLng[]).map((ll) => ({ lat: ll.lat, lng: ll.lng }));
}

/**
 * Carte Leaflet avec dessin de polygone (leaflet-draw) + import GeoJSON.
 */
export default function PolygonDrawMap({
  value,
  onChange,
  height = "320px",
  center = [-18.9792, 47.5325], // Tanjombato / Antananarivo
  zoom = 15,
  label,
  readOnly = false,
  readOnlyPolygon,
  referencePoint,
  boundaryFeature,
  boundaryLabel,
  boundaryMaxZoom = 17,
  onOutsideBoundary,
}: PolygonDrawMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const drawnItemsRef = useRef<L.FeatureGroup | null>(null);
  const drawControlRef = useRef<L.Control.Draw | null>(null);
  const readOnlyLayerRef = useRef<L.Polygon | null>(null);
  const referenceMarkerRef = useRef<L.CircleMarker | null>(null);
  const boundaryLayerRef = useRef<L.GeoJSON | null>(null);
  const boundaryMaskRef = useRef<L.GeoJSON | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [vertexCount, setVertexCount] = useState(value?.length ?? 0);
  const [drawing, setDrawing] = useState(false);
  const drawingRef = useRef(false);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onOutsideBoundaryRef = useRef(onOutsideBoundary);
  onOutsideBoundaryRef.current = onOutsideBoundary;
  const boundaryFeatureRef = useRef(boundaryFeature);
  boundaryFeatureRef.current = boundaryFeature;
  const referenceLat = referencePoint?.lat;
  const referenceLng = referencePoint?.lng;

  const setDrawingState = (next: boolean) => {
    drawingRef.current = next;
    setDrawing(next);
  };

  const emit = (points: LatLngPoint[]) => {
    setVertexCount(points.length);
    const area = computePolygonAreaM2(points);
    onChangeRef.current?.(points, area);
  };

  const clearLayers = () => {
    drawnItemsRef.current?.clearLayers();
    emit([]);
  };

  const rejectOutsideBoundary = (message: string) => {
    onOutsideBoundaryRef.current?.(message);
  };

  const isInsideSelectedBoundary = (point: LatLngPoint): boolean => {
    const boundary = boundaryFeatureRef.current;
    if (!boundary) return true;
    return isPointInsideBoundary(point, boundary);
  };

  const setPolygonFromPoints = (points: LatLngPoint[]) => {
    if (!mapRef.current || !drawnItemsRef.current) return;
    drawnItemsRef.current.clearLayers();
    if (points.length < 3) {
      emit([]);
      return;
    }
    const latlngs = points.map((p) => L.latLng(p.lat, p.lng));
    const polygon = L.polygon(latlngs, {
      color: "#10b981",
      weight: 2,
      fillColor: "#34d399",
      fillOpacity: 0.35,
    });
    drawnItemsRef.current.addLayer(polygon);
    mapRef.current.fitBounds(polygon.getBounds(), { padding: [24, 24] });
    emit(points);
  };

  // Init map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      zoomControl: true,
      attributionControl: true,
    }).setView(center, zoom);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap",
    }).addTo(map);

    // Satellite option (Google) as secondary base — keep OSM as default for reliability
    // User can still see the parcel clearly at zoom 15+

    const drawnItems = new L.FeatureGroup();
    map.addLayer(drawnItems);
    drawnItemsRef.current = drawnItems;

    if (!readOnly) {
      const drawControl = new L.Control.Draw({
        position: "topright",
        draw: {
          polygon: {
            allowIntersection: false,
            showArea: true,
            shapeOptions: {
              color: "#10b981",
              weight: 2,
              fillColor: "#34d399",
              fillOpacity: 0.35,
            },
          },
          polyline: false,
          rectangle: false,
          circle: false,
          circlemarker: false,
          marker: false,
        },
        edit: {
          featureGroup: drawnItems,
          remove: true,
        },
      });
      map.addControl(drawControl);
      drawControlRef.current = drawControl;

      map.on(L.Draw.Event.CREATED, (e: L.LeafletEvent) => {
        const event = e as L.DrawEvents.Created;
        const points = pointsFromLayer(event.layer);
        if (boundaryFeatureRef.current && !arePointsInsideBoundary(points, boundaryFeatureRef.current)) {
          rejectOutsideBoundary(
            "Le polygone doit être entièrement situé à l'intérieur du territoire administratif sélectionné."
          );
          setDrawingState(false);
          return;
        }
        drawnItems.clearLayers();
        drawnItems.addLayer(event.layer);
        emit(points);
        setDrawingState(false);
      });

      map.on(L.Draw.Event.EDITED, (e: L.LeafletEvent) => {
        const event = e as L.DrawEvents.Edited;
        let points: LatLngPoint[] = [];
        event.layers.eachLayer((layer) => {
          points = pointsFromLayer(layer);
        });
        if (boundaryFeatureRef.current && !arePointsInsideBoundary(points, boundaryFeatureRef.current)) {
          rejectOutsideBoundary(
            "La modification est refusée : le polygone doit rester à l'intérieur du territoire administratif sélectionné."
          );
          if (value && value.length >= 3) {
            setPolygonFromPoints(value);
          }
          return;
        }
        emit(points);
      });

      map.on(L.Draw.Event.DELETED, () => {
        emit([]);
      });

      map.on(L.Draw.Event.DRAWSTART, () => setDrawingState(true));
      map.on(L.Draw.Event.DRAWSTOP, () => setDrawingState(false));
      map.on("draw:drawvertex", (e: L.LeafletEvent) => {
        const event = e as L.DrawEvents.DrawVertex;
        const layers = event.layers?.getLayers?.() ?? [];
        const last = layers[layers.length - 1] as L.Marker | undefined;
        const latlng = last?.getLatLng?.();
        if (!latlng) return;
        const point = { lat: latlng.lat, lng: latlng.lng };
        if (!isInsideSelectedBoundary(point)) {
          last?.remove?.();
          rejectOutsideBoundary(
            "Ce sommet est en dehors du territoire administratif sélectionné. Veuillez choisir un point à l'intérieur."
          );
        }
      });
      map.on("click", (e: L.LeafletMouseEvent) => {
        if (!boundaryFeatureRef.current || drawingRef.current) return;
        const point = { lat: e.latlng.lat, lng: e.latlng.lng };
        if (!isInsideSelectedBoundary(point)) {
          rejectOutsideBoundary(
            "Le point sélectionné est en dehors du territoire administratif sélectionné."
          );
        }
      });
    }

    mapRef.current = map;

    // Initial value
    if (value && value.length >= 3) {
      setPolygonFromPoints(value);
    }

    // Fix tiles size after mount
    setTimeout(() => map.invalidateSize(), 100);

    return () => {
      map.remove();
      mapRef.current = null;
      drawnItemsRef.current = null;
      drawControlRef.current = null;
      readOnlyLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync external value (optional)
  useEffect(() => {
    if (!mapRef.current || !drawnItemsRef.current) return;
    if (!value || value.length < 3) return;
    // Avoid loop: only apply if different length
    const current = drawnItemsRef.current.getLayers()[0];
    if (current) {
      const pts = pointsFromLayer(current);
      if (pts.length === value.length) return;
    }
    setPolygonFromPoints(value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  // Polygone de référence (topo) : affiché sans être éditable ni supprimable
  useEffect(() => {
    if (!mapRef.current) return;
    if (readOnlyLayerRef.current) {
      mapRef.current.removeLayer(readOnlyLayerRef.current);
      readOnlyLayerRef.current = null;
    }
    if (!readOnlyPolygon || readOnlyPolygon.length < 3) return;

    const latlngs = readOnlyPolygon.map((p) => L.latLng(p.lat, p.lng));
    const polygon = L.polygon(latlngs, {
      color: "#2563eb",
      weight: 2,
      dashArray: "6 4",
      fillColor: "#60a5fa",
      fillOpacity: 0.15,
      interactive: false,
    }).addTo(mapRef.current);
    readOnlyLayerRef.current = polygon;
    mapRef.current.fitBounds(polygon.getBounds(), { padding: [24, 24] });
  }, [readOnlyPolygon]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    boundaryLayerRef.current?.removeFrom(map);
    boundaryLayerRef.current = null;
    boundaryMaskRef.current?.removeFrom(map);
    boundaryMaskRef.current = null;
    if (!boundaryFeature) return;

    try {
      const mask = getBoundaryMaskGeoJSON(boundaryFeature);
      if (mask) {
        const maskLayer = L.geoJSON(mask, {
          style: () => ({
            stroke: false,
            fillColor: "#0f172a",
            fillOpacity: 0.15,
            className: "territory-outside-mask",
          }),
          interactive: false,
        }).addTo(map);
        boundaryMaskRef.current = maskLayer;
      }

      const layer = L.geoJSON(boundaryFeature as Parameters<typeof L.geoJSON>[0], {
        style: () => ({
          color: "#f59e0b",
          weight: 3,
          opacity: 0.95,
          fillColor: "#fbbf24",
          fillOpacity: 0.06,
          dashArray: "7 5",
        }),
        interactive: false,
      }).addTo(map);
      boundaryLayerRef.current = layer;
      boundaryMaskRef.current?.bringToBack();
      layer.bringToFront();
      drawnItemsRef.current?.bringToFront();

      const bounds = layer.getBounds();
      if (bounds.isValid() && !drawingRef.current) {
        map.fitBounds(bounds, {
          padding: [28, 28],
          maxZoom: boundaryMaxZoom,
        });
      }
    } catch (error) {
      console.error("Impossible d'afficher la limite administrative:", error);
    }

    return () => {
      boundaryLayerRef.current?.removeFrom(map);
      boundaryLayerRef.current = null;
      boundaryMaskRef.current?.removeFrom(map);
      boundaryMaskRef.current = null;
    };
  }, [boundaryFeature, boundaryMaxZoom]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    referenceMarkerRef.current?.removeFrom(map);
    referenceMarkerRef.current = null;
    if (referenceLat === undefined || referenceLng === undefined) return;

    const marker = L.circleMarker(
      [referenceLat, referenceLng],
      {
        radius: 7,
        color: "#ffffff",
        weight: 2,
        fillColor: "#dc2626",
        fillOpacity: 1,
      }
    )
      .bindTooltip("Position du topo")
      .addTo(map);
    referenceMarkerRef.current = marker;

    const polygon = drawnItemsRef.current?.getLayers()[0];
    if (polygon instanceof L.Polygon) {
      map.fitBounds(polygon.getBounds().extend(marker.getLatLng()), {
        padding: [24, 24],
      });
    } else {
      map.panTo(marker.getLatLng());
    }

    return () => {
      marker.removeFrom(map);
      if (referenceMarkerRef.current === marker) {
        referenceMarkerRef.current = null;
      }
    };
  }, [referenceLat, referenceLng]);

  const startDraw = () => {
    if (!mapRef.current || readOnly) return;
    // @ts-expect-error leaflet-draw internal
    const drawer = new L.Draw.Polygon(mapRef.current, {
      allowIntersection: false,
      shapeOptions: {
        color: "#10b981",
        weight: 2,
        fillColor: "#34d399",
        fillOpacity: 0.35,
      },
    });
    drawer.enable();
    setDrawingState(true);
  };

  const handleImportFile = async (file: File | null) => {
    if (!file) return;
    const text = await file.text();
    const name = file.name.toLowerCase();

    try {
      let points: LatLngPoint[] = [];

      if (name.endsWith(".json") || name.endsWith(".geojson")) {
        const geo = JSON.parse(text);
        const coords =
          geo?.geometry?.coordinates?.[0] ??
          geo?.features?.[0]?.geometry?.coordinates?.[0] ??
          geo?.coordinates?.[0];
        if (!coords) throw new Error("GeoJSON invalide");
        points = coords.map((c: number[]) => ({ lat: c[1], lng: c[0] }));
        // Remove closing duplicate if present
        if (
          points.length > 1 &&
          points[0].lat === points[points.length - 1].lat &&
          points[0].lng === points[points.length - 1].lng
        ) {
          points = points.slice(0, -1);
        }
      } else if (name.endsWith(".kml")) {
        const parser = new DOMParser();
        const xml = parser.parseFromString(text, "text/xml");
        const coordNode =
          xml.querySelector("Polygon coordinates") ||
          xml.querySelector("coordinates");
        if (!coordNode?.textContent) throw new Error("KML sans coordonnées");
        points = coordNode.textContent
          .trim()
          .split(/\s+/)
          .map((pair) => {
            const [lng, lat] = pair.split(",").map(Number);
            return { lat, lng };
          })
          .filter((p) => !Number.isNaN(p.lat) && !Number.isNaN(p.lng));
        if (
          points.length > 1 &&
          points[0].lat === points[points.length - 1].lat &&
          points[0].lng === points[points.length - 1].lng
        ) {
          points = points.slice(0, -1);
        }
      } else {
        throw new Error("Format non supporté (GeoJSON ou KML)");
      }

      if (points.length < 3) throw new Error("Polygone trop petit");
      if (boundaryFeatureRef.current && !arePointsInsideBoundary(points, boundaryFeatureRef.current)) {
        rejectOutsideBoundary(
          "Le polygone importé est en dehors du territoire administratif sélectionné."
        );
        return;
      }
      setPolygonFromPoints(points);
    } catch (err) {
      console.error(err);
      alert(
        err instanceof Error
          ? err.message
          : "Impossible d'importer ce fichier de géométrie."
      );
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-3">
      {!readOnly && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={startDraw}
            className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-sm font-medium transition-colors ${
              drawing
                ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                : "border-gray-300 dark:border-gray-600 text-gray-800 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-gray-700"
            }`}
          >
            <MapIcon className="w-4 h-4" />
            {drawing ? "Cliquez sur la carte…" : "Dessiner le polygone"}
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 text-sm font-medium text-gray-800 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-gray-700"
          >
            <Upload className="w-4 h-4" />
            Importer un polygone
          </button>
          <button
            type="button"
            onClick={clearLayers}
            className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 text-sm font-medium text-gray-800 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-gray-700"
          >
            <Eraser className="w-4 h-4" />
            Effacer le tracé
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".geojson,.json,.kml"
            className="hidden"
            onChange={(e) => handleImportFile(e.target.files?.[0] ?? null)}
          />
        </div>
      )}

      <div
        className="relative rounded-xl border border-emerald-100 dark:border-emerald-900/40 overflow-hidden z-0"
        style={{ height }}
      >
        <div ref={containerRef} className="w-full h-full" />
        {label && (
          <div className="pointer-events-none absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/90 dark:bg-gray-900/80 text-xs text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 z-[1000]">
            <MapIcon className="w-3.5 h-3.5" />
            {label}
          </div>
        )}
        {boundaryLabel && (
          <div className="pointer-events-none absolute bottom-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/90 dark:bg-gray-900/80 text-xs text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-700 z-[1000]">
            Limites : {boundaryLabel}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500 dark:text-gray-400">
        <span className="inline-flex items-center gap-1.5">
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              vertexCount >= 3 ? "bg-emerald-500" : "bg-gray-400"
            }`}
          />
          {vertexCount >= 3
            ? `Polygone · ${vertexCount} sommets`
            : "Aucun polygone — dessinez ou importez (GeoJSON / KML)"}
        </span>
        <span>Cliquez pour placer les sommets, double-clic pour fermer</span>
      </div>
    </div>
  );
}
