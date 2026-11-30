import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
  CheckCircle2,
  ChevronRight,
  Eye,
  FileEdit,
  KeyRound,
  Map as MapIcon,
  MapPin,
  Pencil,
  Search,
  Trash2,
  XCircle,
} from "lucide-react";
import Sidebar from "../../components/Sidebar";
import HeaderDashboard from "../../components/HeaderDashboard";
import {
  terrainService,
  type TerrainRecord,
} from "../../services/api/terrainService";
import { regionService } from "../../services/api/regionService";
import { districtService } from "../../services/api/districtService";
import { communeService } from "../../services/api/communeService";
import { fokontanyService } from "../../services/api/fokontanyService";
import { topoService, type TopoData } from "../../services/api/topoService";

type StatusFilter = "tous" | "ACTIF" | "INACTIF";
type SelectOption = { id: string; name: string };
type AdminOptions = {
  regions: SelectOption[];
  districts: SelectOption[];
  communes: SelectOption[];
  fokontanys: SelectOption[];
};

const emptyAdminOptions: AdminOptions = {
  regions: [],
  districts: [],
  communes: [],
  fokontanys: [],
};

const optionsWithCurrent = ( 
  options: SelectOption[],
  currentId: string,
  currentName?: string
): SelectOption[] =>
  currentId && !options.some((option) => option.id === currentId)
    ? [{ id: currentId, name: currentName || currentId }, ...options]
    : options;

const formatSurface = (value?: number) =>
  value && value > 0 ? `${value.toLocaleString("fr-FR")} m²` : "—";

const statusBadge = (status: string) => {
  const actif = status === "ACTIF";
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${
        actif
          ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800"
          : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800"
      }`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          actif ? "bg-emerald-500" : "bg-amber-500"
        }`}
      />
      {status || "—"}
    </span>
  );
};

const TerrainListPage = () => {
  const navigate = useNavigate();
  const [terrains, setTerrains] = useState<TerrainRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [communeFilter, setCommuneFilter] = useState("toutes");
  const [statutFilter, setStatutFilter] = useState<StatusFilter>("tous");
  const [currentPage, setCurrentPage] = useState(1);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(
    typeof window !== "undefined" ? window.innerWidth < 1024 : false
  );
  const [editingTerrain, setEditingTerrain] = useState<TerrainRecord | null>(null);
  const [editForm, setEditForm] = useState({
    region_id: "",
    district_id: "",
    commune_id: "",
    fokontany_id: "",
    id_topo: "",
    status_terrain: "ACTIF",
  });
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [adminOptions, setAdminOptions] = useState<AdminOptions>(emptyAdminOptions);
  const [loadingAdmin, setLoadingAdmin] = useState({
    regions: false,
    districts: false,
    communes: false,
    fokontanys: false,
  });
  const [topoOptions, setTopoOptions] = useState<TopoData[]>([]);
  const [loadingTopoOptions, setLoadingTopoOptions] = useState(false);
  const [editTopoSurface, setEditTopoSurface] = useState<number | null>(null);
  const [loadingEditTopoSurface, setLoadingEditTopoSurface] = useState(false);

  useEffect(() => {
    const loadTerrains = async () => {
      setLoading(true);
      setLoadError("");
      try {
        setTerrains(await terrainService.getTerrains());
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Impossible de charger les terrains.";
        setLoadError(message);
        toast.error(message);
      } finally {
        setLoading(false);
      }
    };
    void loadTerrains();
  }, []);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 1024);
    window.addEventListener("resize", handleResize);
    handleResize();
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const toggleSidebar = () => {
    if (isMobile) setIsSidebarOpen((prev) => !prev);
  };

  useEffect(() => {
    if (!editingTerrain) return;
    const loadRegions = async () => {
      setLoadingAdmin((prev) => ({ ...prev, regions: true }));
      try {
        const data = await regionService.getRegions();
        setAdminOptions((prev) => ({
          ...prev,
          regions: data
            .map((r) => ({ id: String(r.id ?? r.region_id ?? ""), name: String(r.name ?? "") }))
            .filter((r) => r.id && r.name),
        }));
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Impossible de charger les régions."
        );
      } finally {
        setLoadingAdmin((prev) => ({ ...prev, regions: false }));
      }
    };
    void loadRegions();
  }, [editingTerrain]);

  useEffect(() => {
    const loadTopos = async () => {
      setLoadingTopoOptions(true);
      try {
        setTopoOptions(await topoService.getTopos());
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Impossible de charger les topos."
        );
      } finally {
        setLoadingTopoOptions(false);
      }
    };
    void loadTopos();
  }, []);

  useEffect(() => {
    if (!editingTerrain || !editForm.id_topo) {
      setEditTopoSurface(null);
      return;
    }

    const topoId = Number(editForm.id_topo);
    if (!Number.isInteger(topoId)) return;

    let cancelled = false;
    setLoadingEditTopoSurface(true);
    topoService
      .getTopoById(topoId)
      .then((topo) => {
        if (!cancelled) setEditTopoSurface(topo.superficie);
      })
      .catch(() => {
        if (cancelled) return;
        const localTopo = topoOptions.find((topo) => topo.id_topo === topoId);
        setEditTopoSurface(localTopo?.superficie ?? null);
      })
      .finally(() => {
        if (!cancelled) setLoadingEditTopoSurface(false);
      });

    return () => {
      cancelled = true;
    };
  }, [editingTerrain, editForm.id_topo, topoOptions]);

  useEffect(() => {
    if (!editingTerrain || !editForm.region_id) return;
    const loadDistricts = async () => {
      setLoadingAdmin((prev) => ({ ...prev, districts: true }));
      try {
        const data = await districtService.getDistrictsByRegion(editForm.region_id);
        setAdminOptions((prev) => ({
          ...prev,
          districts: data
            .map((d) => ({ id: String(d.district_id ?? d.id ?? ""), name: String(d.name ?? "") }))
            .filter((d) => d.id && d.name),
        }));
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Impossible de charger les districts."
        );
      } finally {
        setLoadingAdmin((prev) => ({ ...prev, districts: false }));
      }
    };
    void loadDistricts();
  }, [editingTerrain, editForm.region_id]);

  useEffect(() => {
    if (!editingTerrain || !editForm.district_id) return;
    const loadCommunes = async () => {
      setLoadingAdmin((prev) => ({ ...prev, communes: true }));
      try {
        const data = await communeService.getCommunesByDistrict(editForm.district_id);
        setAdminOptions((prev) => ({
          ...prev,
          communes: data.filter((c) => c.id && c.name),
        }));
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Impossible de charger les communes."
        );
      } finally {
        setLoadingAdmin((prev) => ({ ...prev, communes: false }));
      }
    };
    void loadCommunes();
  }, [editingTerrain, editForm.district_id]);

  useEffect(() => {
    if (!editingTerrain || !editForm.commune_id) return;
    const loadFokontanys = async () => {
      setLoadingAdmin((prev) => ({ ...prev, fokontanys: true }));
      try {
        const data = await fokontanyService.getFokontanyByCommune(editForm.commune_id);
        setAdminOptions((prev) => ({
          ...prev,
          fokontanys: data
            .map((f) => ({ id: String(f.fokontany_id ?? f.id ?? ""), name: String(f.name ?? "") }))
            .filter((f) => f.id && f.name),
        }));
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Impossible de charger les fokontany."
        );
      } finally {
        setLoadingAdmin((prev) => ({ ...prev, fokontanys: false }));
      }
    };
    void loadFokontanys();
  }, [editingTerrain, editForm.commune_id]);

  const openEdit = (terrain: TerrainRecord) => {
    setAdminOptions(emptyAdminOptions);
    setEditForm({
      region_id: terrain.region_id,
      district_id: terrain.district_id,
      commune_id: terrain.commune_id,
      fokontany_id: terrain.fokontany_id,
      id_topo: String(terrain.id_topo),
      status_terrain: terrain.status_terrain,
    });
    setEditingTerrain(terrain);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTerrain) return;

    const idTopo = Number(editForm.id_topo);
    if (!Number.isInteger(idTopo)) {
      toast.error("Le numéro de parcelle sélectionné est invalide.");
      return;
    }

    setSavingEdit(true);
    try {
      await terrainService.updateTerrain(editingTerrain.id_terrain, {
        region_id: editForm.region_id.trim(),
        district_id: editForm.district_id.trim(),
        commune_id: editForm.commune_id.trim(),
        fokontany_id: editForm.fokontany_id.trim(),
        id_topo: idTopo,
        status_terrain: editForm.status_terrain.trim(),
      });
      setTerrains((prev) =>
        prev.map((t) =>
          t.id_terrain === editingTerrain.id_terrain
            ? {
                ...t,
                region_id: editForm.region_id.trim(),
                district_id: editForm.district_id.trim(),
                commune_id: editForm.commune_id.trim(),
                fokontany_id: editForm.fokontany_id.trim(),
                id_topo: idTopo,
                status_terrain: editForm.status_terrain.trim(),
              }
            : t
        )
      );
      toast.success("Terrain modifié avec succès.");
      setEditingTerrain(null);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Impossible de modifier le terrain.";
      toast.error(message);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (terrain: TerrainRecord) => {
    if (!window.confirm(`Supprimer le terrain n°${terrain.id_terrain} ?`)) return;

    setDeletingId(terrain.id_terrain);
    try {
      await terrainService.deleteTerrain(terrain.id_terrain);
      setTerrains((prev) => prev.filter((t) => t.id_terrain !== terrain.id_terrain));
      toast.success("Terrain supprimé avec succès.");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Impossible de supprimer le terrain.";
      toast.error(message);
    } finally {
      setDeletingId(null);
    }
  };

  const modalInputClass =
    "h-10 w-full px-3 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-[#0B1220] text-sm text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500";

  const topoSelectOptions = topoOptions.map((topo) => ({
    id: String(topo.id_topo),
    label: `${topo.num_titre || `Topo n°${topo.id_topo}`}${
      topo.num_parcelle ? ` · Parcelle ${topo.num_parcelle}` : ""
    }`,
  }));
  if (editForm.id_topo && !topoSelectOptions.some((o) => o.id === editForm.id_topo)) {
    topoSelectOptions.unshift({ id: editForm.id_topo, label: `Topo n°${editForm.id_topo}` });
  }

  const topoSurfaceById = useMemo(
    () => new Map(topoOptions.map((topo) => [String(topo.id_topo), topo.superficie])),
    [topoOptions]
  );

  const communes = useMemo(
    () =>
      Array.from(
        new Map(
          terrains
            .filter((t) => t.commune_id)
            .map((t) => [
              t.commune_id,
              { id: t.commune_id, name: t.commune || t.commune_id },
            ])
        ).values()
      ).sort((a, b) => a.name.localeCompare(b.name)),
    [terrains]
  );

  const stats = useMemo(
    () => ({
      total: terrains.length,
      actifs: terrains.filter((t) => t.status_terrain === "ACTIF").length,
      inactifs: terrains.filter((t) => t.status_terrain === "INACTIF").length,
      communes: communes.length,
    }),
    [terrains, communes]
  );

  const filtered = useMemo(() => {
    return terrains.filter((t) => {
      const q = searchTerm.toLowerCase().trim();
      const matchesSearch =
        !q ||
        [
          t.id_terrain,
          t.region_id,
          t.district_id,
          t.commune_id,
          t.commune,
          t.fokontany_id,
          t.fokontany,
          t.region,
          t.district,
          t.status_terrain,
          t.id_topo,
          formatSurface(topoSurfaceById.get(String(t.id_topo))),
        ].some((value) => String(value).toLowerCase().includes(q));

      const matchesCommune =
        communeFilter === "toutes" || t.commune_id === communeFilter;
      const matchesStatut =
        statutFilter === "tous" || t.status_terrain === statutFilter;

      return matchesSearch && matchesCommune && matchesStatut;
    });
  }, [terrains, searchTerm, communeFilter, statutFilter, topoSurfaceById]);

  const itemsPerPage = 8;
  const totalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage));
  const page = Math.min(currentPage, totalPages);
  const paginated = filtered.slice(
    (page - 1) * itemsPerPage,
    page * itemsPerPage
  );

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#0B1220]">
      <HeaderDashboard toggleSidebar={toggleSidebar} isMobile={isMobile} />
      <Sidebar
        isSidebarOpen={isSidebarOpen}
        toggleSidebar={toggleSidebar}
        isMobile={isMobile}
      />

      <main
        className={`pt-24 pb-10 transition-all duration-300 ${
          isMobile ? "px-4" : "pl-72 pr-8"
        }`}
      >
        <div className="text-sm text-gray-500 dark:text-gray-400 mb-6 flex items-center gap-2">
          <span>Terrain</span>
          <ChevronRight className="w-4 h-4" />
          <span className="text-gray-800 dark:text-gray-200">Liste des terrains</span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl md:text-3xl font-semibold text-gray-900 dark:text-white">
              Gestion des terrains
            </h1>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Retrouvez vos terrains et centralisez leurs informations dans MATAC.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/terrain/ajouter-reference")}
            className="shrink-0 inline-flex items-center justify-center px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm font-medium text-gray-800 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
          >
            Acheter une référence
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
          {[
            {
              label: "Terrains enregistrés",
              value: String(stats.total),
              icon: <MapIcon className="w-5 h-5 text-emerald-500" />,
            },
            {
              label: "Terrains actifs",
              value: String(stats.actifs),
              icon: <CheckCircle2 className="w-5 h-5 text-emerald-500" />,
            },
            {
              label: "Terrains inactifs",
              value: String(stats.inactifs),
              icon: <XCircle className="w-5 h-5 text-amber-500" />,
            },
            {
              label: "Communes couvertes",
              value: String(stats.communes),
              icon: <MapPin className="w-5 h-5 text-emerald-500" />,
            },
          ].map((card) => (
            <div
              key={card.label}
              className="bg-white dark:bg-[#101A2E] rounded-xl border border-gray-100 dark:border-gray-700 p-5 shadow-sm"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm text-gray-500 dark:text-gray-400">
                  {card.label}
                </span>
                {card.icon}
              </div>
              <p className="text-3xl font-semibold text-gray-900 dark:text-white">
                {card.value}
              </p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
          <button
            type="button"
            onClick={() => navigate("/terrain/ajouter-reference")}
            className="group text-left bg-white dark:bg-[#101A2E] rounded-xl border border-gray-100 dark:border-gray-700 p-5 shadow-sm hover:border-emerald-300 dark:hover:border-emerald-700 transition-colors flex items-center gap-4"
          >
            <div className="w-11 h-11 rounded-full bg-emerald-50 dark:bg-emerald-900/30 flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-gray-900 dark:text-white">
                Ajouter par référence
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Récupérez les informations à partir d&apos;une référence achetée.
              </p>
            </div>
            <ChevronRight className="w-5 h-5 text-gray-400 group-hover:text-emerald-500 transition-colors" />
          </button>

          <button
            type="button"
            onClick={() => navigate("/terrain/ajouter")}
            className="group text-left bg-white dark:bg-[#101A2E] rounded-xl border border-gray-100 dark:border-gray-700 p-5 shadow-sm hover:border-emerald-300 dark:hover:border-emerald-700 transition-colors flex items-center gap-4"
          >
            <div className="w-11 h-11 rounded-full bg-emerald-50 dark:bg-emerald-900/30 flex items-center justify-center shrink-0">
              <FileEdit className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-gray-900 dark:text-white">
                Remplir le formulaire
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Renseignez les informations et joignez vos documents.
              </p>
            </div>
            <ChevronRight className="w-5 h-5 text-gray-400 group-hover:text-emerald-500 transition-colors" />
          </button>
        </div>

        <div className="bg-white dark:bg-[#101A2E] rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden">
          <div className="px-5 pt-5 pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-3">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                Mes terrains
              </h2>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                {filtered.length} terrain{filtered.length > 1 ? "s" : ""}
              </span>
            </div>
            <span className="text-xs text-gray-400">
              {loading
                ? "Chargement…"
                : loadError
                  ? "Erreur de chargement"
                  : "Données du backend"}
            </span>
          </div>

          <div className="px-5 pb-4 flex flex-col lg:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Rechercher un identifiant, une commune ou un fokontany..."
                className="w-full h-11 pl-10 pr-3 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-[#0B1220] text-sm text-gray-800 dark:text-gray-100 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500"
              />
            </div>
            <select
              value={communeFilter}
              onChange={(e) => {
                setCommuneFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="h-11 px-3 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-[#0B1220] text-sm text-gray-700 dark:text-gray-200"
            >
              <option value="toutes">Toutes les communes</option>
              {communes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={statutFilter}
              onChange={(e) => {
                setStatutFilter(e.target.value as StatusFilter);
                setCurrentPage(1);
              }}
              className="h-11 px-3 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-[#0B1220] text-sm text-gray-700 dark:text-gray-200"
            >
              <option value="tous">Tous les statuts</option>
              <option value="ACTIF">ACTIF</option>
              <option value="INACTIF">INACTIF</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-y border-gray-100 dark:border-gray-700 bg-gray-50/80 dark:bg-gray-800/50 text-left text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">
                  <th className="px-5 py-3 font-medium">Identifiant</th>
                  <th className="px-5 py-3 font-medium">Commune / Fokontany</th>
                  <th className="px-5 py-3 font-medium">Région / District</th>
                  <th className="px-5 py-3 font-medium">Superficie</th>
                  <th className="px-5 py-3 font-medium">Statut</th>
                  <th className="px-5 py-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-5 py-12 text-center text-gray-500 dark:text-gray-400"
                    >
                      Chargement des terrains…
                    </td>
                  </tr>
                ) : loadError ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-5 py-12 text-center text-red-600 dark:text-red-400"
                    >
                      {loadError}
                    </td>
                  </tr>
                ) : paginated.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-5 py-12 text-center text-gray-500 dark:text-gray-400"
                    >
                      Aucun terrain ne correspond à votre recherche.
                    </td>
                  </tr>
                ) : (
                  paginated.map((t, idx) => (
                    <tr
                      key={t.id_terrain}
                      className={`border-b border-gray-100 dark:border-gray-700/80 hover:bg-emerald-50/40 dark:hover:bg-emerald-900/10 transition-colors ${
                        idx % 2 === 0
                          ? "bg-white dark:bg-transparent"
                          : "bg-gray-50/40 dark:bg-gray-800/20"
                      }`}
                    >
                      <td className="px-5 py-4 font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                        #{t.id_terrain}
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-medium text-gray-900 dark:text-white">
                          {t.commune || t.commune_id || "—"}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                          Fokontany : {t.fokontany || t.fokontany_id || "—"}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="text-gray-900 dark:text-gray-100">
                          {t.district || t.district_id || "—"}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          Région : {t.region || t.region_id || "—"}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-gray-700 dark:text-gray-300 whitespace-nowrap">
                        {formatSurface(topoSurfaceById.get(String(t.id_topo)))}
                      </td>
                      <td className="px-5 py-4">{statusBadge(t.status_terrain)}</td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                          <Link
                            to={`/terrain/${t.id_terrain}`}
                            title="Voir le détail"
                            aria-label={`Voir le détail du terrain n°${t.id_terrain}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-emerald-200 dark:border-emerald-900/60 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                          >
                            <Eye className="w-4 h-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => openEdit(t)}
                            title="Modifier"
                            aria-label={`Modifier le terrain n°${t.id_terrain}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(t)}
                            disabled={deletingId === t.id_terrain}
                            title="Supprimer"
                            aria-label={`Supprimer le terrain n°${t.id_terrain}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-sm text-gray-500 dark:text-gray-400 border-t border-gray-100 dark:border-gray-700">
            <span>
              Affichage de{" "}
              {filtered.length === 0 ? 0 : (page - 1) * itemsPerPage + 1} à{" "}
              {Math.min(page * itemsPerPage, filtered.length)} sur{" "}
              {filtered.length} terrain{filtered.length > 1 ? "s" : ""}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-md border border-gray-200 dark:border-gray-600 disabled:opacity-40 hover:bg-gray-50 dark:hover:bg-gray-700"
              >
                Précédent
              </button>
              <span className="px-3 py-1.5 rounded-md bg-emerald-600 text-white text-sm font-medium">
                {page}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded-md border border-gray-200 dark:border-gray-600 disabled:opacity-40 hover:bg-gray-50 dark:hover:bg-gray-700"
              >
                Suivant
              </button>
            </div>
          </div>
        </div>
      </main>

      {editingTerrain && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Modifier le terrain n°${editingTerrain.id_terrain}`}
          onClick={() => {
            if (!savingEdit) setEditingTerrain(null);
          }}
        >
          <form
            onSubmit={handleSaveEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-xl bg-white dark:bg-[#101A2E] border border-gray-100 dark:border-gray-700 shadow-xl p-5"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                Modifier le terrain n°{editingTerrain.id_terrain}
              </h2>
              <button
                type="button"
                onClick={() => setEditingTerrain(null)}
                disabled={savingEdit}
                aria-label="Fermer"
                className="text-xl leading-none text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 disabled:opacity-50"
              >
                ×
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                  Région
                </label>
                <select
                  className={modalInputClass}
                  value={editForm.region_id}
                  onChange={(e) => {
                    setEditForm((prev) => ({
                      ...prev,
                      region_id: e.target.value,
                      district_id: "",
                      commune_id: "",
                      fokontany_id: "",
                    }));
                    setAdminOptions((prev) => ({
                      ...prev,
                      districts: [],
                      communes: [],
                      fokontanys: [],
                    }));
                  }}
                  disabled={loadingAdmin.regions}
                  required
                >
                  <option value="">
                    {loadingAdmin.regions ? "Chargement..." : "Sélectionner une région"}
                  </option>
                  {optionsWithCurrent(
                    adminOptions.regions,
                    editForm.region_id,
                    editingTerrain.region
                  ).map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                  District
                </label>
                <select
                  className={modalInputClass}
                  value={editForm.district_id}
                  onChange={(e) => {
                    setEditForm((prev) => ({
                      ...prev,
                      district_id: e.target.value,
                      commune_id: "",
                      fokontany_id: "",
                    }));
                    setAdminOptions((prev) => ({
                      ...prev,
                      communes: [],
                      fokontanys: [],
                    }));
                  }}
                  disabled={!editForm.region_id || loadingAdmin.districts}
                  required
                >
                  <option value="">
                    {loadingAdmin.districts
                      ? "Chargement..."
                      : "Sélectionner un district"}
                  </option>
                  {optionsWithCurrent(
                    adminOptions.districts,
                    editForm.district_id,
                    editingTerrain.district
                  ).map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                  Commune
                </label>
                <select
                  className={modalInputClass}
                  value={editForm.commune_id}
                  onChange={(e) => {
                    setEditForm((prev) => ({
                      ...prev,
                      commune_id: e.target.value,
                      fokontany_id: "",
                    }));
                    setAdminOptions((prev) => ({ ...prev, fokontanys: [] }));
                  }}
                  disabled={!editForm.district_id || loadingAdmin.communes}
                  required
                >
                  <option value="">
                    {loadingAdmin.communes
                      ? "Chargement..."
                      : "Sélectionner une commune"}
                  </option>
                  {optionsWithCurrent(
                    adminOptions.communes,
                    editForm.commune_id,
                    editingTerrain.commune
                  ).map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                  Fokontany
                </label>
                <select
                  className={modalInputClass}
                  value={editForm.fokontany_id}
                  onChange={(e) =>
                    setEditForm((prev) => ({
                      ...prev,
                      fokontany_id: e.target.value,
                    }))
                  }
                  disabled={!editForm.commune_id || loadingAdmin.fokontanys}
                  required
                >
                  <option value="">
                    {loadingAdmin.fokontanys
                      ? "Chargement..."
                      : "Sélectionner un fokontany"}
                  </option>
                  {optionsWithCurrent(
                    adminOptions.fokontanys,
                    editForm.fokontany_id,
                    editingTerrain.fokontany
                  ).map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                  Numéro de parcelle
                </label>
                <select
                  className={modalInputClass}
                  value={editForm.id_topo}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, id_topo: e.target.value }))
                  }
                  disabled={loadingTopoOptions}
                  required
                >
                  <option value="">
                    {loadingTopoOptions
                      ? "Chargement..."
                      : "Sélectionner un numéro de parcelle"}
                  </option>
                  {topoSelectOptions.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                  Superficie (m²)
                </label>
                <div className="h-10 w-full px-3 flex items-center rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-[#0B1220]/60 text-sm text-gray-800 dark:text-gray-100">
                  {loadingEditTopoSurface
                    ? "Chargement..."
                    : editTopoSurface && editTopoSurface > 0
                      ? editTopoSurface.toLocaleString("fr-FR")
                      : "—"}
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                  Statut du terrain
                </label>
                <select
                  className={modalInputClass}
                  value={editForm.status_terrain}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, status_terrain: e.target.value }))
                  }
                  required
                >
                  <option value="ACTIF">ACTIF</option>
                  <option value="INACTIF">INACTIF</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={() => setEditingTerrain(null)}
                disabled={savingEdit}
                className="px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 text-sm text-gray-800 dark:text-gray-100 disabled:opacity-50"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-medium"
              >
                {savingEdit ? "Enregistrement..." : "Enregistrer"}
              </button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
};

export default TerrainListPage;
