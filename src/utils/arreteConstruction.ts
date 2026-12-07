// src/modules/commune/permis-construction/utils/arreteConstruction.ts
//
// Génération + téléchargement de l'ARRÊTÉ « AUTORISATION DE CONSTRUIRE » (PDF).
// Même principe que le PV d'alignement :
//  - données du permis : API construction (demandeur, travaux, surface, date de demande…)
//  - données rattachées via `referenceAlignement` : API alignement → terrain → topographie
//    (région, district, commune, fokontany, titre, superficie, maire…)
//  - QR du Maire : même format que le QR du PV d'alignement, avec le Maire qui a signé l'alignement
//
// Aucune valeur fictive : une donnée absente de l'API est laissée en pointillés « ………… »
// pour être complétée à la main (champsManquants est tracé en console).
import { jsPDF } from "jspdf";
import QRCode from "qrcode";
import api from "../services/api/axios.config"; // axios instance (default export)
import { alignmentService } from "../services/api/alignmentService";
import { resolveLogo } from "./alignement/pvAlignement";

/**
 * Paramètres propres à la commune (textes juridiques du modèle officiel).
 * À renseigner une fois : tant qu'un champ est vide, il reste en pointillés dans l'arrêté.
 */
export const ARRETE_CONFIG = {
  /** "Commune Rurale" ou "Commune Urbaine" (en-tête + préfixe CR / CU du numéro) */
  typeCommune: "Commune Rurale",
  /** Code court du numéro d'arrêté (ex. "Bga" → …/CR-Bga). Vide = 3 premières lettres de la commune */
  codeCommune: "",
  /** Tribunal administratif ayant proclamé les résultats (ex. "Toliara") */
  tribunalAdministratif: "n°129/ELEC.COM du 10 Janvier 2020",
  /** Ex. "n°129/ELEC.COM du 10 Janvier 2020" */
  jugementElections: "n°009/20/CR-Bga/CC du 03 Février 2020",
  /** Ex. "n°009/20/CR-Bga/CC du 03 Février 2020" */
  deliberationTaux: "n°017/20/CR-Bga du 28 Février 2020",
  /** Ex. "n°017/20/CR-Bga du 28 Février 2020" */
  arreteTaux: "n°017/20/CR-Bga du 28 Février 2020",
};

const BLANK = "………………";
const BLANK_SHORT = "……………";

const clean = (v) => {
  const s = String(v ?? "").trim();
  return s && s !== "_" && s !== "—" && s !== "null" && s !== "undefined" ? s : "";
};
const pick = (...vals) => vals.map(clean).find(Boolean) || "";

const unwrap = (value) => {
  let r = value;
  for (let i = 0; i < 3; i += 1) {
    if (r && typeof r === "object" && !Array.isArray(r) && "data" in r) {
      r = r.data;
      continue;
    }
    break;
  }
  return r && typeof r === "object" && !Array.isArray(r) ? r : {};
};

const MONTHS = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre",
];

/** 16 Décembre 2020 (date absente/invalide → date du jour) */
const formatDateLong = (value) => {
  const d = value ? new Date(value) : new Date();
  const date = Number.isNaN(d.getTime()) ? new Date() : d;
  return `${String(date.getDate()).padStart(2, "0")} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
};

const formatNumber = (v) => {
  const s = clean(v);
  if (!s) return "";
  const n = Number(s.replace(/\s/g, "").replace(",", "."));
  if (!Number.isFinite(n)) return s;
  const [int, dec = ""] = n.toFixed(2).split(".");
  const d = dec.replace(/0+$/, "");
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, " ") + (d ? `,${d}` : "");
};

const normalizeKey = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z]+/g, " ")
    .trim();

/** Région → ancienne province (en-tête du modèle : « PROVINCE DE TOLIARA ») */
const PROVINCE_BY_REGION = {
  analamanga: "Antananarivo",
  vakinankaratra: "Antananarivo",
  itasy: "Antananarivo",
  bongolava: "Antananarivo",
  diana: "Antsiranana",
  sava: "Antsiranana",
  sofia: "Mahajanga",
  boeny: "Mahajanga",
  betsiboka: "Mahajanga",
  melaky: "Mahajanga",
  "alaotra mangoro": "Toamasina",
  atsinanana: "Toamasina",
  analanjirofo: "Toamasina",
  "amoron i mania": "Fianarantsoa",
  "haute matsiatra": "Fianarantsoa",
  "vatovavy fitovinany": "Fianarantsoa",
  vatovavy: "Fianarantsoa",
  fitovinany: "Fianarantsoa",
  "atsimo atsinanana": "Fianarantsoa",
  ihorombe: "Fianarantsoa",
  menabe: "Toliara",
  "atsimo andrefana": "Toliara",
  androy: "Toliara",
  anosy: "Toliara",
};

const provinceOf = (region) => PROVINCE_BY_REGION[normalizeKey(region)] || "";

/**
 * Récupère l'alignement rattaché au permis (par sa référence), avec terrain + topographie.
 * Retourne null si la référence est absente ou si l'API ne répond pas (arrêté généré quand même).
 */
export async function fetchAlignementContext(referenceAlignement) {
  const ref = clean(referenceAlignement);
  if (!ref) return null;
  try {
    // Même chaîne API que la commune :
    // by-reference → alignment/:id → serviceterrain/terrains → servicetopographie/topos
    if (typeof alignmentService.getFullContextByReference === "function") {
      const full = await alignmentService.getFullContextByReference(ref);
      if (full) return full;
    }
    // Repli : by-reference puis enrichissement manuel
    const base =
      (await alignmentService.getAlignmentByReference?.(ref)) ||
      (await alignmentService.getConstructionByReference?.(ref));
    if (!base) return null;
    const id = base?.id_align ?? base?.id;
    if (id && /^\d+$/.test(String(id))) {
      try {
        if (typeof alignmentService.getFullDossierForDocuments === "function") {
          return await alignmentService.getFullDossierForDocuments(id);
        }
        return await alignmentService.getAlignmentDetails(id);
      } catch (e) {
        console.warn("[arreteConstruction] détail alignement KO:", e?.message || e);
      }
    }
    return { ...base, _raw: base };
  } catch (e) {
    console.warn("[arreteConstruction] alignement introuvable:", e?.response?.status || e?.message);
    return null;
  }
}

/**
 * Construit les données de l'arrêté.
 * @param dossier  détail construction (celui de getConstructionById, `_raw` = entité API)
 * @param alignement  résultat de fetchAlignementContext (peut être null)
 */
export function buildArreteData(dossier, alignement = null) {
  const c = dossier?._raw || dossier || {};
  // Compatible commune (_raw) et client getFullDossierForDocuments (top-level + _raw)
  const al = alignement?._raw || alignement || {};
  const terrain = al.terrain || alignement?.terrain || {};
  const topo = al.topographie || al.topo || alignement?.topographie || alignement?.topo || {};
  const manquants = [];
  const need = (key, value, fallback = BLANK) => {
    const v = clean(value);
    if (v) return v;
    manquants.push(key);
    return fallback;
  };

  const commune = need("commune", terrain.commune);
  const region = need("region", terrain.region, "");
  const district = pick(terrain.district);
  const fokontany = need("fokontany", pick(terrain.fokontany, terrain.fokotany, al.fokotany), BLANK_SHORT);
  const adresse = pick(terrain.localisation_adresse, c.zoneImplantation);

  const proprietaire = need(
    "proprietaire",
    `${clean(c.civiliteProprietaire)} ${clean(c.nomProprietaire)}`.trim()
  );

  const dateDecision = c.updated_at || c.created_at;
  const year = (() => {
    const d = new Date(dateDecision || Date.now());
    return String((Number.isNaN(d.getTime()) ? new Date() : d).getFullYear()).slice(-2);
  })();

  const isUrbaine = /urbaine/i.test(ARRETE_CONFIG.typeCommune);
  const code =
    clean(ARRETE_CONFIG.codeCommune) ||
    (clean(terrain.commune)
      ? clean(terrain.commune).replace(/\s+/g, "").slice(0, 3).replace(/^./, (ch) => ch.toUpperCase())
      : "");
  const numero =
    pick(c.numeroArrete, c.numero_arrete, c.referenceConstruction) ||
    `${String(c.id_const ?? "").padStart(3, "0")}/${year}/${isUrbaine ? "CU" : "CR"}${code ? `-${code}` : ""}`;

  const maire = need("maire", pick(al.maire, c.maire), "");
  const dateFait = formatDateLong(dateDecision);

  return {
    numero,
    typeCommune: ARRETE_CONFIG.typeCommune,
    province: provinceOf(region),
    region,
    district,
    commune,
    fokontany,
    adresse,
    proprietaire,
    natureTravaux: pick(c.natureTravaux),
    affectation: pick(c.typeAffectation),
    surface: formatNumber(c.surfacePlancherProjet),
    titre: pick(topo.num_titre, topo.titre),
    superficieTerrain: formatNumber(topo.superficie),
    referenceAlignement: pick(c.referenceAlignement, al.referenceAlignement),
    dateDemande: formatDateLong(c.created_at),
    dateFait,
    lieu: commune,
    maire,
    champsManquants: manquants,
  };
}

/** Même format de QR que le PV d'alignement (texte de signature), signé par le Maire de l'alignement */
export const arreteQrPayload = (d) =>
  [
    "Arrêté d'autorisation de construire MATAC",
    `N° ${d.numero}`,
    d.referenceAlignement ? `Réf. alignement ${d.referenceAlignement}` : null,
    "Le Maire",
    d.maire || "",
    `Fait le ${d.dateFait}`,
  ]
    .filter((l) => l !== null)
    .join("\n");

const qrDataUrl = (content) =>
  QRCode.toDataURL(content, { errorCorrectionLevel: "M", margin: 0, width: 200 });

/** Phrase décrivant la construction autorisée (le modèle officiel écrit « m2 ») */
const describeTravaux = (d) => {
  let s = "un bâtiment";
  if (d.affectation) s += ` à usage « ${d.affectation} »`;
  if (d.surface) s += `, d'une surface de plancher de ${d.surface} m2`;
  if (d.natureTravaux) s += ` (nature des travaux : ${d.natureTravaux.toLowerCase()})`;
  return s;
};

const lieuTerrain = (d) => {
  const lieu = d.adresse && d.adresse.toLowerCase() !== String(d.fokontany).toLowerCase() ? d.adresse : "";
  const situation = lieu ? `sis à ${lieu}, fokontany ${d.fokontany}` : `sis au fokontany ${d.fokontany}`;
  return `un terrain ${situation}, ${d.typeCommune} ${d.commune}`;
};

/** Construit le PDF de l'arrêté (aucun réseau : tout est déjà résolu) */
export function buildArreteDocFromResolved(d, { logoPng, qrMaire } = {}) {
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const L = 18;
  const R = 192;
  const W = R - L;
  const center = 105;
  const LH = 4.7; // interligne
  let y = 10;

  const setFont = (style = "normal", size = 10) => {
    doc.setFont("times", style);
    doc.setFontSize(size);
  };

  /** Paragraphe (retours à la ligne automatiques), alignement gauche / centre */
  const para = (value, opts = {}) => {
    const { x = L, width = W, align = "left", lh = LH, indent = 0 } = opts;
    const lines = doc.splitTextToSize(String(value ?? ""), width - indent);
    lines.forEach((line, i) => {
      if (align === "center") doc.text(line, x + width / 2, y + i * lh, { align: "center" });
      else doc.text(line, x + indent, y + i * lh);
    });
    y += lines.length * lh;
  };

  /** « Libellé : » en gras suivi du texte normal sur la même ligne (retour à la ligne avec retrait) */
  const labelled = (label, body) => {
    setFont("bold", 10);
    doc.text(label, L, y);
    const labelW = doc.getTextWidth(`${label} `);
    setFont("normal", 10);
    const words = String(body).split(/\s+/);
    let line = "";
    let x = L + labelW;
    let first = true;
    const flush = () => {
      doc.text(line, first ? x : L, y);
      y += LH;
      first = false;
      line = "";
    };
    words.forEach((w) => {
      const test = line ? `${line} ${w}` : w;
      const limit = first ? R - (L + labelW) : W;
      if (doc.getTextWidth(test) > limit && line) {
        flush();
        line = w;
      } else {
        line = test;
      }
    });
    if (line) flush();
  };

  // --- En-tête : logo centré, collectivité à gauche -----------------------------------
  if (logoPng) doc.addImage(logoPng, "PNG", center - 12, y, 24, 20, undefined, "FAST");
  setFont("normal", 8);
  let hy = 31;
  const header = [
    d.province ? `PROVINCE DE ${d.province.toUpperCase()}` : null,
    d.region ? `REGION ${d.region.toUpperCase()}` : null,
    `${d.typeCommune.toUpperCase()} ${d.commune === BLANK ? "" : d.commune.toUpperCase()}`.trim(),
  ].filter(Boolean);
  header.forEach((h) => {
    doc.text(h, L, hy);
    hy += 3.8;
  });
  y = Math.max(hy, 33) + 8;

  // --- Titre -------------------------------------------------------------------------
  setFont("bold", 10.5);
  para(`AUTORISATION DE CONSTRUIRE n°${d.numero}`, { align: "center" });
  y += 1.5;
  setFont("bold", 10);
  para(
    `Portant autorisation à ${d.proprietaire}, de construire ${describeTravaux(d)} sur ${lieuTerrain(d)}`,
    { align: "center" }
  );
  y += 5;

  // --- Visas -------------------------------------------------------------------------
  setFont("bold", 10);
  para("LE MAIRE,");
  setFont("normal", 9.5);
  const vu = [
    "Vu la Constitution ;",
    "Vu la loi organique n°2014-018 du 14 Août 2014 régissant les compétences, les modalités d'organisation et de fonctionnement des Collectivités Territoriales Décentralisées, ainsi que celles de la gestion de leurs propres affaires ;",
    "Vu la loi 2014-020 du 27 Septembre 2014 relative aux ressources des Collectivités territoriales décentralisées, aux modalités d'élections ainsi qu'à l'organisation, au fonctionnement et aux attributions de leurs organes, modifiée et complétée par la loi n°2018-011 du 11 Juillet 2018 ;",
    "Vu la loi 2015-002 du 26 février 2015 complétant l'annexe n°01 de la loi n°2014-020 du 27 Septembre 2014 relative aux ressources des Collectivités territoriales décentralisées, aux modalités d'élections, ainsi qu'à l'organisation, au fonctionnement et aux attributions de leurs organes ;",
    `Vu le jugement du tribunal administratif de ${ARRETE_CONFIG.tribunalAdministratif || BLANK_SHORT} ${ARRETE_CONFIG.jugementElections || `n°${BLANK_SHORT} du ${BLANK_SHORT}`} portant proclamation officielle des résultats des élections communales ;`,
    `Vu la Délibération ${ARRETE_CONFIG.deliberationTaux || `n°${BLANK_SHORT} du ${BLANK_SHORT}`} fixant les taux des droits et ristournes pour l'octroi d'autorisations et permis de Construire, de déblai et remblai dans la ${d.typeCommune} ${d.commune} ;`,
    `Vu l'arrêté ${ARRETE_CONFIG.arreteTaux || `n°${BLANK_SHORT} du ${BLANK_SHORT}`} fixant les taux de droits et ristournes pour l'octroi d'autorisations et permis de Construire, de déblai et remblai dans la ${d.typeCommune} ${d.commune} ;`,
    d.referenceAlignement
      ? `Vu l'alignement et les prescriptions d'urbanisme sous la référence ${d.referenceAlignement} ;`
      : null,
    `Vu la demande du ${d.dateDemande} de ${d.proprietaire}, propriétaire de la Construction.`,
  ].filter(Boolean);
  vu.forEach((line) => {
    para(line, { indent: 6, lh: 4.4 });
    y += 0.8;
  });
  y += 3;

  // --- Dispositif --------------------------------------------------------------------
  setFont("bold", 10);
  para("PAR CES MOTIFS :", { align: "center" });
  y += 2;
  const terrainInfo = [
    d.titre ? `titre n°${d.titre}` : null,
    d.superficieTerrain ? `superficie ${d.superficieTerrain} m2` : null,
  ].filter(Boolean);
  labelled(
    "Article premier :",
    `Donne autorisation à ${d.proprietaire} de construire ${describeTravaux(d)} sur ${lieuTerrain(d)}${
      terrainInfo.length ? ` (${terrainInfo.join(", ")})` : ""
    }.`
  );
  y += 2;
  labelled(
    "Article 2 :",
    "Cette autorisation lui est délivrée pour servir et valoir ce que droit, et est délivrée à titre précaire et révocable ;"
  );
  y += 2;
  labelled(
    "Article 3 :",
    "sont et demeurent abrogées toutes dispositions antérieures contraires à la présente autorisation."
  );
  y += 7;

  // --- Date, destinataires, signature + QR du Maire ---------------------------------
  setFont("normal", 10);
  para(`Fait à ${d.lieu === BLANK ? BLANK_SHORT : d.lieu}, le ${d.dateFait}`, { x: L, width: W, align: "center" });
  y += 6;

  const blockY = Math.min(y, 238);
  setFont("bold", 7.5);
  doc.text("DESTINATAIRES :", L, blockY);
  setFont("normal", 7.5);
  [
    "- Exécutif, pour attributions et larges diffusions",
    "- L'intéressé, pour exécution",
    "- Chrono-Archives",
  ].forEach((t, i) => doc.text(t, L + 2, blockY + 4.5 + i * 4));

  setFont("bold", 11);
  doc.text("Le MAIRE", R - 22, blockY, { align: "center" });
  const QR = 28;
  if (qrMaire) doc.addImage(qrMaire, "PNG", R - 22 - QR / 2, blockY + 3, QR, QR, undefined, "FAST");
  setFont("bold", 9);
  if (d.maire) doc.text(d.maire, R - 22, blockY + 3 + QR + 5, { align: "center", maxWidth: 60 });

  return { doc, data: d };
}

/** Résout alignement + logo + QR puis construit le PDF */
export async function generateArreteDoc(dossier, options = {}) {
  const c = dossier?._raw || dossier || {};
  const alignement =
    options.alignement !== undefined
      ? options.alignement
      : await fetchAlignementContext(c.referenceAlignement);
  const d = buildArreteData(dossier, alignement);
  if (d.champsManquants.length) {
    console.info("[arreteConstruction] champs à compléter à la main:", d.champsManquants);
  }
  const [logoPng, qrMaire] = await Promise.all([
    resolveLogo(options).catch(() => null),
    qrDataUrl(arreteQrPayload(d)),
  ]);
  return buildArreteDocFromResolved(d, { logoPng, qrMaire });
}

const safeName = (v) => String(v || "dossier").replace(/[^a-zA-Z0-9_-]/g, "_");

/** Arrêté prêt à être téléchargé ou joint à un e-mail */
export async function generateArreteAttachment(dossier, options = {}) {
  const { doc, data } = await generateArreteDoc(dossier, options);
  const filename = `arrete_construction_${safeName(data.numero)}.pdf`;
  const blob = doc.output("blob");
  return {
    filename,
    file: new File([blob], filename, { type: "application/pdf" }),
    blob,
    data,
  };
}

/** Télécharge directement l'arrêté dans le navigateur */
export async function downloadArreteConstruction(dossier, options = {}) {
  const { doc, data } = await generateArreteDoc(dossier, options);
  const filename = `arrete_construction_${safeName(data.numero)}.pdf`;
  doc.save(filename);
  return { filename, data };
}