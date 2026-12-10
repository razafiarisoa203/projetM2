import { useContext, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { loginWithYaho, registerWithYaho } from "../auth/authActions";
import { AuthContext } from "../context/AuthContext";
import { getHomeRouteForUser } from "../utils/roleUtils";
import {
  Map,
  BarChart3,
  Moon,
  Sun,
  Languages,
  CircleHelp,
  ArrowRight,
  Layers,
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Route,
  Lightbulb,
  Droplets,
  GraduationCap,
  HeartPulse,
  Building2,
  MapPinned,
  Activity,
} from "lucide-react";

import mdat from "../assets/logo/MDAT.webp";
import logoUF from "../assets/logo/logoUF.webp";
import oatf from "../assets/logo/OATF.webp";
import pnud from "../assets/logo/pnudlogo.webp";
import republique from "../assets/logo/REPUBLIQUE.webp";

const GREEN = "#269745";
const GREEN_DARK = "#1e7a38";
const FONT = { fontFamily: "'Space Grotesk', system-ui, sans-serif" };

const PARTNERS = [
  { label: "MDAT", logo: mdat },
  { label: "UF", logo: logoUF },
  { label: "OATF", logo: oatf },
  { label: "PNUD", logo: pnud },
  { label: "République", logo: republique },
];

const KPIS = [
  { key: "kpi1", value: "1 247", label: "Communes couvertes", icon: MapPinned, tone: "green" },
  { key: "kpi2", value: "3 842", label: "Infrastructures suivies", icon: Building2, tone: "blue" },
  { key: "kpi3", value: "128", label: "Projets prioritaires", icon: AlertTriangle, tone: "amber" },
  { key: "kpi4", value: "86%", label: "Taux de résolution", icon: CheckCircle2, tone: "emerald" },
];

const MODULES = [
  {
    key: "m1",
    icon: Map,
    title: "Carte interactive",
    desc: "Localisez les infrastructures, visualisez leur état et croisez les couches territoriales pour comprendre les enjeux sur le terrain.",
  },
  {
    key: "m2",
    icon: BarChart3,
    title: "Analyse & priorisation",
    desc: "Comparez les indicateurs, identifiez les zones critiques et hiérarchisez les investissements selon l'impact et l'urgence.",
  },
  {
    key: "m3",
    icon: Activity,
    title: "Suivi des interventions",
    desc: "Suivez l'avancement des projets, mesurez les délais de traitement et évaluez l'efficacité des actions menées.",
  },
];

const INFRA_TYPES = [
  { key: "infraRoad", label: "Voirie", icon: Route },
  { key: "infraLight", label: "Éclairage", icon: Lightbulb },
  { key: "infraWater", label: "Eau", icon: Droplets },
  { key: "infraSchool", label: "Éducation", icon: GraduationCap },
  { key: "infraHealth", label: "Santé", icon: HeartPulse },
  { key: "infraPublic", label: "Équipements publics", icon: Building2 },
];

const toneStyles = {
  green: { bg: "rgba(38,151,69,.12)", color: GREEN },
  blue: { bg: "rgba(59,130,246,.12)", color: "#2563eb" },
  amber: { bg: "rgba(245,158,11,.14)", color: "#b45309" },
  emerald: { bg: "rgba(16,185,129,.12)", color: "#059669" },
};

function MapPreview({ t }) {
  const markers = [
    { cx: 120, cy: 95, color: "#22c55e", r: 6 },
    { cx: 260, cy: 70, color: "#f59e0b", r: 6 },
    { cx: 340, cy: 150, color: "#22c55e", r: 6 },
    { cx: 200, cy: 185, color: "#ef4444", r: 7 },
    { cx: 430, cy: 110, color: "#22c55e", r: 6 },
    { cx: 470, cy: 210, color: "#f59e0b", r: 6 },
    { cx: 90, cy: 220, color: "#22c55e", r: 6 },
  ];
  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-200/60 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ backgroundColor: "rgba(38,151,69,.12)", color: GREEN }}>
            <Map size={16} />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">{t("portal.mapTitle", "Vue cartographique")}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{t("portal.mapSubtitle", "Infrastructures urbaines · Région Analamanga")}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            {t("portal.live", "En direct")}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_180px]">
        <div className="relative bg-slate-50 dark:bg-slate-950/40">
          <svg viewBox="0 0 560 300" className="h-[280px] w-full sm:h-[320px]" role="img" aria-label={t("portal.mapTitle", "Vue cartographique")}>
            <defs>
              <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="currentColor" strokeWidth="0.6" className="text-slate-200 dark:text-slate-800" />
              </pattern>
            </defs>
            <rect width="560" height="300" fill="url(#grid)" />
            <path d="M40 250 L120 210 L180 230 L250 170 L330 190 L420 130 L520 150" fill="none" stroke="#94a3b8" strokeWidth="2" strokeDasharray="5 4" />
            <path d="M0 120 L140 110 L220 140 L320 90 L430 100 L560 70" fill="none" stroke="#64748b" strokeWidth="3" strokeLinecap="round" />
            <path d="M160 0 L170 80 L210 140 L200 220 L240 300" fill="none" stroke="#64748b" strokeWidth="2.5" strokeLinecap="round" />
            <g fill="rgba(38,151,69,.10)" stroke="rgba(38,151,69,.45)" strokeWidth="1.5">
              <polygon points="60,40 170,30 190,110 90,130" />
              <polygon points="280,40 400,30 440,120 320,140 260,100" />
              <polygon points="360,170 500,150 520,260 390,270" />
            </g>
            {markers.map((m, i) => (
              <g key={i}>
                <circle cx={m.cx} cy={m.cy} r={m.r + 7} fill={m.color} opacity="0.15" />
                <circle cx={m.cx} cy={m.cy} r={m.r} fill={m.color} stroke="white" strokeWidth="2" />
              </g>
            ))}
            <g transform="translate(350,52)">
              <rect x="0" y="0" rx="8" ry="8" width="150" height="52" fill="white" className="dark:fill-slate-800" stroke="#e2e8f0" />
              <circle cx="16" cy="18" r="5" fill="#ef4444" />
              <text x="28" y="22" fontSize="10" fill="#0f172a" fontWeight="600">Route RN7</text>
              <text x="28" y="40" fontSize="9" fill="#64748b">{t("portal.mapAlert", "Priorité haute · dégradation")}</text>
            </g>
          </svg>
          <div className="absolute bottom-3 left-3 flex gap-2">
            <div className="inline-flex items-center gap-1 rounded-md bg-white/95 px-2 py-1 text-[10px] text-slate-600 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900/95 dark:text-slate-300 dark:ring-slate-700">
              <Layers size={12} style={{ color: GREEN }} />
              {t("portal.layers", "3 couches actives")}
            </div>
          </div>
        </div>

        <div className="border-t border-slate-200 p-4 dark:border-slate-800 lg:border-l lg:border-t-0">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{t("portal.legend", "État des infrastructures")}</p>
          <ul className="mt-3 space-y-3 text-xs">
            <li className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300"><span className="h-2.5 w-2.5 rounded-full bg-green-500" />{t("portal.statusGood", "Fonctionnel")}</span>
              <span className="font-medium text-slate-900 dark:text-white">68%</span>
            </li>
            <li className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300"><span className="h-2.5 w-2.5 rounded-full bg-amber-500" />{t("portal.statusWatch", "À surveiller")}</span>
              <span className="font-medium text-slate-900 dark:text-white">21%</span>
            </li>
            <li className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300"><span className="h-2.5 w-2.5 rounded-full bg-red-500" />{t("portal.statusCritical", "Critique")}</span>
              <span className="font-medium text-slate-900 dark:text-white">11%</span>
            </li>
          </ul>
          <div className="mt-5 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{t("portal.priorityTitle", "Priorité du jour")}</p>
            <p className="mt-2 text-sm font-medium text-slate-900 dark:text-white">{t("portal.priorityValue", "12 interventions à planifier")}</p>
            <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400"><Clock3 size={12} />{t("portal.priorityHint", "Basé sur l'urgence et l'impact")}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
const MainContent = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [helpOpen, setHelpOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const actionsRef = useRef(null);
  const [dark, setDark] = useState(() => localStorage.getItem("darkMode") === "true");

  useEffect(() => {
    const onClickOutside = (e) => {
      if (actionsRef.current && !actionsRef.current.contains(e.target)) {
        setLangOpen(false);
        setHelpOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  useEffect(() => {
    const id = "font-space-grotesk";
    if (document.getElementById(id)) return;
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&display=swap";
    document.head.appendChild(link);
  }, []);

  const { user, refreshUser } = useContext(AuthContext) as any;
  const userName =
    user?.user_pseudo ||
    user?.username ||
    user?.name ||
    [user?.citizen_name, user?.citizen_lastname].filter(Boolean).join(" ") ||
    t("common.connected");

  const handleLogin = async () => {
    if (!user) {
      loginWithYaho();
      return;
    }
    let target = user;
    try {
      const fresh = await refreshUser?.();
      if (fresh) target = fresh;
    } catch (e) {
      console.warn("[Auth] Impossible de rafraîchir le rôle depuis la gateway:", e);
    }
    navigate(getHomeRouteForUser(target));
  };

  const toggleTheme = () => {
    const next = !dark;
    localStorage.setItem("darkMode", String(next));
    setDark(next);
  };

  const changeLanguage = (lng) => {
    i18n.changeLanguage(lng);
    setLangOpen(false);
  };

  const currentLang = (i18n.language || "fr").slice(0, 2);
  const iconBtn =
    "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-[#269745] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white";

  return (
    <div style={FONT} className="min-h-screen bg-slate-50 text-slate-900 transition-colors duration-300 dark:bg-slate-950 dark:text-white">
      {/* Top bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl text-white" style={{ backgroundColor: GREEN }}>
              <Map size={20} />
            </div>
            <div>
              <p className="text-lg font-bold leading-none tracking-tight">{t("portal.brandName", "SIG Urbain")}</p>
              <p className="mt-1 text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {t("portal.brandSubtitle", "Infrastructures urbaines & aide à la décision")}
              </p>
            </div>
          </div>

          <div ref={actionsRef} className="flex items-center gap-1">
            <div className="relative">
              <button type="button" onClick={() => { setLangOpen((v) => !v); setHelpOpen(false); }} aria-expanded={langOpen} aria-label={t("common.language", "Langue")} className={iconBtn}>
                <Languages size={16} />
                <span className="uppercase">{currentLang}</span>
              </button>
              {langOpen && (
                <ul role="menu" className="absolute right-0 top-full z-20 mt-2 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-sm shadow-lg dark:border-slate-700 dark:bg-slate-900">
                  {[{ code: "mg", label: "Malagasy" }, { code: "fr", label: "Français" }].map((l) => (
                    <li key={l.code} role="none">
                      <button type="button" role="menuitem" onClick={() => changeLanguage(l.code)} className={`block w-full px-4 py-2 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800 ${currentLang === l.code ? "font-semibold text-[#269745]" : "text-slate-700 dark:text-slate-300"}`}>
                        {l.label}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <button type="button" onClick={toggleTheme} className={iconBtn} aria-label={dark ? "Activer le thème clair" : "Activer le thème sombre"}>
              {dark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <div className="relative">
              <button type="button" onClick={() => { setHelpOpen((v) => !v); setLangOpen(false); }} aria-expanded={helpOpen} className={iconBtn}>
                <CircleHelp size={16} />
                <span className="hidden sm:inline">{t("portal.help", "Aide")}</span>
              </button>
              {helpOpen && (
                <div role="dialog" className="absolute right-0 top-full z-20 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-4 text-xs leading-relaxed text-slate-600 shadow-lg dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                  {t("portal.helpMessage", "Visualisez les infrastructures urbaines et accédez aux outils d'aide à la décision.")}
                </div>
              )}
            </div>
            <div className="ml-2 hidden h-6 w-px bg-slate-200 dark:bg-slate-800 sm:block" />
            {!user && (
              <button type="button" onClick={registerWithYaho} className="ml-1 hidden rounded-lg px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 sm:inline-flex">
                {t("portal.register", "Inscription")}
              </button>
            )}
            <button type="button" onClick={handleLogin} className="ml-1 inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1e7a38] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#269745]" style={{ backgroundColor: GREEN }}>
              {user ? userName : t("portal.login", "Se connecter")}
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_left,rgba(38,151,69,0.14),transparent_45%),radial-gradient(ellipse_at_bottom_right,rgba(59,130,246,0.10),transparent_40%)]" />
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-16">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-[#269745]/20 bg-[#269745]/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-[#1e7a38] dark:text-[#6fd08a]">
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: GREEN }} />
              {t("portal.tagline", "Décider mieux, aménager durablement.")}
            </p>
            <h1 className="mt-5 text-4xl font-bold leading-tight tracking-tight text-slate-900 dark:text-white sm:text-5xl">
              {t("portal.title1", "Piloter les infrastructures urbaines.")}
              <span className="block" style={{ color: GREEN }}>{t("portal.title2", "Décider grâce à la carte.")}</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-400">
              {t("portal.sideDescription", "Une plateforme cartographique d'aide à la décision pour planifier, suivre et optimiser les infrastructures urbaines à partir de données territoriales fiables.")}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button type="button" onClick={handleLogin} className="inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#1e7a38]" style={{ backgroundColor: GREEN }}>
                {t("portal.ctaExplore", "Accéder au tableau de bord")}
                <ArrowRight size={16} />
              </button>
              <a href="#modules" className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800">
                {t("portal.ctaLearn", "Découvrir les fonctionnalités")}
              </a>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-2"><CheckCircle2 size={14} style={{ color: GREEN }} />{t("portal.trust1", "Données territoriales centralisées")}</span>
              <span className="inline-flex items-center gap-2"><CheckCircle2 size={14} style={{ color: GREEN }} />{t("portal.trust2", "Vision opérationnelle en temps réel")}</span>
            </div>
          </div>
          <MapPreview t={t} />
        </div>
      </section>
      {/* KPI strip */}
      <section className="border-y border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{t("portal.statistics", "Indicateurs clés")}</p>
          <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {KPIS.map((k) => {
              const Icon = k.icon;
              const tone = toneStyles[k.tone];
              return (
                <div key={k.key} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ backgroundColor: tone.bg, color: tone.color }}>
                      <Icon size={20} />
                    </div>
                    <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">{k.value}</span>
                  </div>
                  <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">{t(`portal.${k.key}`, k.label)}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Modules */}
      <section id="modules" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: GREEN }}>{t("portal.modulesEyebrow", "Une vision complète du territoire")}</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">{t("portal.modulesTitle", "Tout ce qu'il faut pour décider")}</h2>
          <p className="mt-3 text-base leading-relaxed text-slate-600 dark:text-slate-400">
            {t("portal.modulesDesc", "Un tableau de bord conçu pour les décideurs publics : visualiser, analyser et prioriser les actions sur les infrastructures urbaines.")}
          </p>
        </div>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {MODULES.map((m) => {
            const Icon = m.icon;
            return (
              <article key={m.key} className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl" style={{ backgroundColor: "rgba(38,151,69,.12)", color: GREEN }}>
                  <Icon size={22} />
                </div>
                <h3 className="mt-4 text-lg font-semibold text-slate-900 dark:text-white">{t(`portal.${m.key}Title`, m.title)}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{t(`portal.${m.key}Desc`, m.desc)}</p>
              </article>
            );
          })}
        </div>
      </section>

      {/* Infrastructure domains + decision focus */}
      <section className="border-y border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/40">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: GREEN }}>{t("portal.domainsEyebrow", "Périmètre couvert")}</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">{t("portal.domainsTitle", "Toutes les infrastructures, un seul référentiel")}</h2>
            <p className="mt-3 text-base leading-relaxed text-slate-600 dark:text-slate-400">
              {t("portal.domainsDesc", "Centralisez les informations sur les équipements urbains pour disposer d'une base commune entre services techniques et décideurs.")}
            </p>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {INFRA_TYPES.map((it) => {
                const Icon = it.icon;
                return (
                  <div key={it.key} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 dark:border-slate-800 dark:bg-slate-900">
                    <Icon size={18} style={{ color: GREEN }} />
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-200">{t(`portal.${it.key}`, it.label)}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 dark:border-slate-800 dark:bg-slate-950/50">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{t("portal.decisionEyebrow", "Aide à la décision")}</p>
            <h3 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">{t("portal.decisionTitle", "Prioriser les interventions là où elles comptent")}</h3>
            <ul className="mt-6 space-y-4">
              {[
                { key: "d1", title: "Identifier les zones critiques", desc: "Repérez rapidement les infrastructures dégradées ou à risque grâce à des indicateurs visuels." },
                { key: "d2", title: "Planifier les investissements", desc: "Appuyez vos arbitrages budgétaires sur des données consolidées et comparables." },
                { key: "d3", title: "Mesurer l'impact des actions", desc: "Suivez l'évolution des indicateurs pour évaluer l'efficacité des politiques menées." },
              ].map((item, idx) => (
                <li key={item.key} className="flex gap-4">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white" style={{ backgroundColor: GREEN }}>{idx + 1}</div>
                  <div>
                    <p className="font-medium text-slate-900 dark:text-white">{t(`portal.${item.key}Title`, item.title)}</p>
                    <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{t(`portal.${item.key}Desc`, item.desc)}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl px-8 py-10 text-white sm:px-12 sm:py-12" style={{ backgroundColor: GREEN_DARK }}>
          <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
          <div className="absolute -bottom-16 left-1/3 h-48 w-48 rounded-full bg-white/5" />
          <div className="relative flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <div>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{t("portal.ctaTitle", "Prêt à piloter vos infrastructures ?")}</h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-emerald-50/90">
                {t("portal.ctaDesc", "Accédez au tableau de bord cartographique pour visualiser vos données et appuyer vos décisions.")}
              </p>
            </div>
            <button type="button" onClick={handleLogin} className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-[#1e7a38] transition-colors hover:bg-emerald-50">
              {user ? userName : t("portal.login", "Se connecter")}
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </section>

      {/* Partners */}
      <section className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <p className="text-center text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{t("portal.partners", "Nos partenaires institutionnels")}</p>
          <ul className="mt-6 flex flex-wrap items-center justify-center gap-x-10 gap-y-6">
            {PARTNERS.map((p) => (
              <li key={p.label} className="flex flex-col items-center gap-2">
                <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-slate-100 p-2 dark:bg-slate-100">
                  <img src={p.logo} alt={p.label} className="h-full w-full object-contain" />
                </div>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">{p.label}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <footer className="border-t border-slate-200 dark:border-slate-800">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-slate-500 dark:text-slate-400 sm:flex-row sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} {t("portal.footerOrg", "République de Madagascar")}</p>
          <p>{t("portal.brandSubtitle", "Infrastructures urbaines & aide à la décision")}</p>
        </div>
      </footer>
    </div>
  );
};

export default MainContent;
