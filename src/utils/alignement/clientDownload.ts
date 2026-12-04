/**
 * Téléchargement PV + croquis officiels côté client.
 * Charge alignment + terrain + topographie (mêmes APIs que la commune).
 */
import {
  downloadOfficialDocuments,
  downloadPvAlignement,
  downloadCroquisAlignement,
} from "./pvAlignement";
import { alignmentService } from "../../services/api/alignmentService";

/** Normalise le statut */
export function isTraiteStatus(alignment) {
  const n = String(alignment?.statut_alignement || alignment?.status || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[_-]+/g, " ")
    .trim();
  return n === "traite" || n.startsWith("traite ") || n.includes("regularis");
}

/**
 * Construit le dossier complet (alignment + terrain + topo) pour la génération PDF.
 * @param {object|string|number} alignmentOrId
 */
export async function loadFullDossier(alignmentOrId) {
  const id =
    typeof alignmentOrId === "object" && alignmentOrId
      ? alignmentOrId.id_align || alignmentOrId.id || alignmentOrId._raw?.id_align
      : alignmentOrId;

  if (!id) {
    throw new Error("Identifiant d'alignement manquant.");
  }

  // Chemin principal : 3 APIs comme côté commune
  if (typeof alignmentService.getFullDossierForDocuments === "function") {
    try {
      const dossier = await alignmentService.getFullDossierForDocuments(id);
      if (dossier && (dossier.id_align || dossier._raw || dossier.referenceAlignement != null || dossier.statut_alignement)) {
        return dossier;
      }
    } catch (e) {
      console.warn("[clientDownload] getFullDossierForDocuments échoué, repli:", e?.message || e);
    }
  }

  // Repli : détail API unique
  try {
    const full = await alignmentService.getAlignmentDetails?.(id);
    const data = full?.data?.data ?? full?.data ?? full;
    if (data && typeof data === "object") {
      return {
        ...data,
        _raw: { ...data, terrain: data.terrain, topographie: data.topographie || data.topo },
      };
    }
  } catch {
    /* ignore */
  }

  try {
    const full = await alignmentService.getAlignmentById(id);
    const data = full?.data?.data ?? full?.data ?? full;
    if (data && typeof data === "object") {
      return {
        ...data,
        _raw: { ...data, terrain: data.terrain, topographie: data.topographie || data.topo },
      };
    }
  } catch (e) {
    console.warn("[clientDownload] getAlignmentById échoué:", e?.message || e);
  }

  // Dernier repli : objet liste fourni
  if (typeof alignmentOrId === "object" && alignmentOrId) {
    return { ...alignmentOrId, _raw: alignmentOrId };
  }

  throw new Error("Impossible de charger le dossier d'alignement.");
}

/**
 * Charge le dossier complet puis télécharge PV + croquis.
 */
export async function downloadPvAndCroquis(alignmentOrId) {
  const dossier = await loadFullDossier(alignmentOrId);
  console.log("[clientDownload] dossier pour PDF:", {
    id: dossier.id_align || dossier.id,
    ref: dossier.referenceAlignement || dossier.administratif?.reference,
    hasTerrain: !!(dossier.terrain && Object.keys(dossier.terrain).length),
    hasTopo: !!(dossier.topographie || dossier.topo),
    chef: dossier.chef_service_technique || dossier.service_technique,
    maire: dossier.maire,
  });
  return downloadOfficialDocuments(dossier);
}

/** PV seul */
export async function downloadPvOnly(alignmentOrId) {
  const dossier = await loadFullDossier(alignmentOrId);
  return downloadPvAlignement(dossier);
}

/** Croquis seul */
export async function downloadCroquisOnly(alignmentOrId) {
  const dossier = await loadFullDossier(alignmentOrId);
  return downloadCroquisAlignement(dossier);
}
