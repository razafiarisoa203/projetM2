import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapPin, Navigation } from "lucide-react";

// Géométries administratives (gateway)
import { fetchBoundaryGeometry, type BoundaryFeature } from "../../services/layer/boundaries";
import { useFokontany } from "../../hooks/useFokontany";
import { getBoundaryMaskGeoJSON, getBoundsFromGeoJSON, isPointInsideBoundary } from "../../utils/mapUtils";
import { topographieService, TopoData } from "../../services/api/topographieService";

// MODAL
import ZoneInfoModal from "../cartographie/zoningInfo";

export default function Carte() {
  const mapRef = useRef<L.Map | null>(null);
  const fokontanyLayerRef = useRef<L.GeoJSON | null>(null);
  const fokontanyMaskRef = useRef<L.GeoJSON | null>(null);
  const topoMarkerRef = useRef<L.Marker | null>(null);
  const boundaryRequestRef = useRef(0);
  const selectedBoundaryRef = useRef<BoundaryFeature | null>(null);

  const [selectedFokontany, setSelectedFokontany] = useState("");
  const [topos, setTopos] = useState<TopoData[]>([]);
  const [isZooming, setIsZooming] = useState(false);
  const [boundaryError, setBoundaryError] = useState(false);
  const [selectionError, setSelectionError] = useState("");

  const [lat, setLat] = useState("");
  const [lon, setLon] = useState("");
  const [surface, setSurface] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedPoint, setSelectedPoint] = useState<{ lat: number; lng: number } | null>(null);

  const { fokontanys, isLoading } = useFokontany();

  useEffect(() => {
    let cancelled = false;

    const loadTopos = async () => {
      const data = await topographieService.getTopos();
      if (cancelled) return;

      setTopos(data);

      const topo = data[0];
      if (!topo) return;

      const latitudeValue = topo.latitude ?? topo.latitude_y ?? topo.lat;
      const longitudeValue = topo.longitude ?? topo.longitude_x ?? topo.lon ?? topo.lng;
      const surfaceValue = topo.superficie ?? topo.surface ?? topo.area ?? topo.superficieTerrain;

      if (latitudeValue !== undefined && latitudeValue !== null) {
        setLat(String(latitudeValue));
      }
      if (longitudeValue !== undefined && longitudeValue !== null) {
        setLon(String(longitudeValue));
      }
      if (surfaceValue !== undefined && surfaceValue !== null) {
        setSurface(String(surfaceValue));
      }
    };

    loadTopos();

    return () => {
      cancelled = true;
    };
  }, []);

  /* ===============================
     INITIALISATION MAP
  ================================ */
  useEffect(() => {
    if (mapRef.current) return;

    const map = L.map("mapid").setView([-21.453611, 47.085833], 13);

    L.tileLayer("https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}", {
      attribution: "© Google",
    }).addTo(map);

    map.on("click", (e) => {
      const point = {
        lat: e.latlng.lat,
        lng: e.latlng.lng,
      };

      if (
        selectedBoundaryRef.current &&
        !isPointInsideBoundary(point, selectedBoundaryRef.current)
      ) {
        setSelectionError(
          "La sélection est refusée : le point est en dehors du fokontany sélectionné."
        );
        return;
      }

      setSelectionError("");
      setLat(e.latlng.lat.toFixed(6));
      setLon(e.latlng.lng.toFixed(6));
      setSelectedPoint(point);
      setModalOpen(true);
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  /* ===============================
     ZOOM FOKONTANY
  ================================ */
  const handleFokontanySelect = async (id: string) => {
    if (!mapRef.current) return;

    setSelectedFokontany(id);
    setBoundaryError(false);
    setSelectionError("");
    selectedBoundaryRef.current = null;

    if (fokontanyLayerRef.current) {
      mapRef.current.removeLayer(fokontanyLayerRef.current);
      fokontanyLayerRef.current = null;
    }
    if (fokontanyMaskRef.current) {
      mapRef.current.removeLayer(fokontanyMaskRef.current);
      fokontanyMaskRef.current = null;
    }

    if (!id) return;

    setIsZooming(true);
    const requestId = ++boundaryRequestRef.current;
    try {
      const feature = await fetchBoundaryGeometry("fokontany", id);
      if (requestId !== boundaryRequestRef.current) return;
      if (!feature) {
        setBoundaryError(true);
        return;
      }

      selectedBoundaryRef.current = feature;
      const bounds = getBoundsFromGeoJSON(feature);
      if (bounds) {
        mapRef.current.fitBounds(bounds, {
          padding: [20, 20],
          maxZoom: 18,
        });
      }

      const mask = getBoundaryMaskGeoJSON(feature);
      if (mask) {
        fokontanyMaskRef.current = L.geoJSON(mask, {
          style: {
            stroke: false,
            fillColor: "#0f172a",
            fillOpacity: 0.15,
            className: "territory-outside-mask",
          },
          interactive: false,
        }).addTo(mapRef.current);
      }

      fokontanyLayerRef.current = L.geoJSON(feature, {
        style: {
          fillColor: "#fbbf24",
          fillOpacity: 0.06,
          color: "#f59e0b",
          weight: 3,
        },
        interactive: false,
      }).addTo(mapRef.current);
      fokontanyMaskRef.current?.bringToBack();
      fokontanyLayerRef.current.bringToFront();
    } catch (err) {
      console.error("Erreur Fokontany:", err);
      setBoundaryError(true);
    } finally {
      setTimeout(() => setIsZooming(false), 500);
    }
  };

  /* ===============================
     RECHERCHE PAR COORD
  ================================ */
  const handleCoordSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!lat || !lon || !mapRef.current) return;

    const point = {
      lat: parseFloat(lat),
      lng: parseFloat(lon),
    };

    if (
      selectedBoundaryRef.current &&
      !isPointInsideBoundary(point, selectedBoundaryRef.current)
    ) {
      setSelectionError(
        "Les coordonnées saisies sont en dehors du fokontany sélectionné."
      );
      return;
    }

    setSelectionError("");
    mapRef.current.setView(point, 18);
    setSelectedPoint(point);
    setModalOpen(true);
  };

  return (
    <div className="flex flex-col h-full">
      {/* ================= CONTROLES ================= */}
      <div className="p-4 bg-white shadow-md">
        <div className="flex flex-wrap items-end gap-4">

          {/* Fokontany */}
          <div className="flex-1 min-w-[220px] space-y-2">
            <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
              <MapPin size={18} className="text-blue-600" />
              Fokontany
            </label>
            <select
              className="w-full border border-gray-300 px-4 py-2.5 rounded-lg focus:ring-2 focus:ring-blue-500"
              onChange={(e) => handleFokontanySelect(e.target.value)}
              value={selectedFokontany}
              disabled={isZooming || isLoading}
            >
              <option value="">
                {isLoading ? "Chargement des fokontanys..." : "-- Choisir --"}
              </option>
              {fokontanys.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
            {boundaryError && (
              <p className="text-xs text-red-600">
                Aucune limite géographique disponible pour ce fokontany.
              </p>
            )}
            {selectionError && (
              <p className="text-xs text-red-600">{selectionError}</p>
            )}
          </div>

          {/* Latitude */}
          <div className="flex-1 min-w-[180px] space-y-2">
            <label className="text-sm font-medium text-gray-700">Latitude</label>
            <input
              type="number"
              step="any"
              value={lat}
              onChange={(e) => setLat(e.target.value)}
              placeholder="-21.453611"
              className="w-full border border-gray-300 px-3 py-2.5 rounded-lg focus:ring-2 focus:ring-green-500"
            />
          </div>

          {/* Longitude */}
          <div className="flex-1 min-w-[180px] space-y-2">
            <label className="text-sm font-medium text-gray-700">Longitude</label>
            <input
              type="number"
              step="any"
              value={lon}
              onChange={(e) => setLon(e.target.value)}
              placeholder="47.085833"
              className="w-full border border-gray-300 px-3 py-2.5 rounded-lg focus:ring-2 focus:ring-green-500"
            />
          </div>

          {/* Bouton */}
          <button
            onClick={handleCoordSubmit}
            className="bg-green-600 text-white px-6 py-2.5 rounded-lg font-medium hover:bg-green-700 flex items-center gap-2"
          >
            <Navigation size={18} />
            Rechercher
          </button>
        </div>
      </div>

      {/* ================= CARTE ================= */}
      <div className="flex-1">
        <div id="mapid" className="h-full w-full" />
      </div>

      {/* ================= MODAL ================= */}
      <ZoneInfoModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        lng={selectedPoint?.lng}
        lat={selectedPoint?.lat}
      />
    </div>
  );
}