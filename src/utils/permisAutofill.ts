// src/utils/permisAutofill.ts
//
// Remplissage automatique du formulaire « Permis de construction » à partir de l'API :
// alignement (référence saisie) → terrain → topographie.
// Aucune valeur inventée : seuls les champs réellement renvoyés par l'API sont remplis.

const clean = (v) => {
  const s = String(v ?? "").trim();
  return s && s !== "_" && s !== "—" && s !== "null" && s !== "undefined" ? s : "";
};
const pick = (...vals) => vals.map(clean).find(Boolean) || "";

const num = (v) => {
  const s = clean(v);
  if (!s) return "";
  const n = Number(s.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? String(n) : "";
};

/**
 * @param full  résultat de alignmentService.getFullDossierForDocuments (alignement + terrain + topo)
 *              ou simple alignement (terrain/topo absents → champs terrain non remplis)
 * @returns {{ values: Record<string,string>, idAlign: any, idMandataire: any }}
 */
export function buildAutofillFromAlignment(full) {
  const al = full?._raw && !full?.nom_demandaire ? { ...full._raw, ...full } : full || {};
  const terrain = al.terrain || al._raw?.terrain || {};
  const topo = al.topographie || al.topo || al._raw?.topographie || al._raw?.topo || {};

  // Le demandeur n'est le propriétaire que si la qualité n'est pas « mandataire »
  const isMandataire = String(al.qualite_demandeur || "").toLowerCase() === "mandataire";
  const demandeurSiProprio = (v) => (isMandataire ? "" : v);

  const nomDemandeur = [al.prenom_mandataire, al.nom_demandaire]
    .map(clean)
    .filter(Boolean)
    .join(" ");
  const nomProprietaire = isMandataire
    ? pick(al.nom_proprietaire, nomDemandeur)
    : pick(nomDemandeur, al.nom_proprietaire);

  const adresseTerrain = pick(terrain.localisation_adresse, terrain.adresse);
  const superficie = num(pick(topo.superficie, terrain.superficie));
  const commune = pick(terrain.commune);
  const fokontany = pick(terrain.fokontany, terrain.fokotany);

  // --- Statut du terrain : Titre / Cadastre / Certificat foncier ---
  const statutFoncier = `${clean(terrain.statut_foncier)} ${clean(terrain.type_terrain)}`.toLowerCase();
  let idterrain = "";
  if (clean(topo.num_titre) || clean(terrain.titre)) idterrain = "Titre";
  else if (/certificat/.test(statutFoncier)) idterrain = "certificat Foncier";
  else if (clean(topo.num_parcelle) || /cadastr/.test(statutFoncier)) idterrain = "Cadastre";

  const values = {
    // Propriétaire
    nomProprietaire,
    // Le champ CIN du formulaire est numérique : on retire espaces / points / tirets
    cinProprietaire: pick(al.cin_proprietaire, demandeurSiProprio(al.cin_passeport_demandaire)).replace(
      /[\s.\-]/g,
      ""
    ),
    telProprietaire: pick(
      al.contact_proprietaire,
      al.telephone_proprietaire,
      demandeurSiProprio(al.telephone_demandaire)
    ),
    emailProprietaire: pick(al.email_proprietaire, demandeurSiProprio(al.email_demandaire)),
    adresseProprietaire: pick(al.adresse_proprietaire, demandeurSiProprio(al.adresse_demandaire)),
    // Terrain
    idterrain,
    numeroTitre: pick(topo.num_titre),
    proprietaireTitre: idterrain === "Titre" ? nomProprietaire : "",
    adresseTitre: idterrain === "Titre" ? adresseTerrain : "",
    superficieTitre: idterrain === "Titre" ? superficie : "",
    numeroParcelle: pick(topo.num_parcelle),
    section: pick(topo.section_dite),
    canton: pick(topo.caton),
    adresseParcelle: idterrain === "Cadastre" ? adresseTerrain : "",
    superficieParcelle: idterrain === "Cadastre" ? superficie : "",
    proprietaireCertificat: idterrain === "certificat Foncier" ? nomProprietaire : "",
    communeDelivrance: idterrain === "certificat Foncier" ? commune : "",
    fokontanyCertificat: idterrain === "certificat Foncier" ? fokontany : "",
    adresseCertificat: idterrain === "certificat Foncier" ? adresseTerrain : "",
    superficieCertificat: idterrain === "certificat Foncier" ? superficie : "",
  };

  // On ne garde que ce que l'API a réellement fourni
  const filled = Object.fromEntries(Object.entries(values).filter(([, v]) => clean(v)));

  return {
    values: filled,
    idAlign: al.id_align ?? al.id ?? null,
    idMandataire: al.id_mandataire || al.idMandataire || al.mandataire || null,
  };
}