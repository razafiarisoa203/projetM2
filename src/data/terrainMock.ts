export type TerrainType = "Urbain" | "Rural";
export type TerrainNature = "Terrain nu" | "Bâti";
export type StatutFoncier = "Titré" | "Cadastré" | "Certifié" | "Non titré";
export type DocumentStatus = "Disponible" | "Non fourni";

export interface TerrainDocument {
  type: string;
  obligation: string;
  status: DocumentStatus;
  fileName?: string;
  fileSize?: string;
}

export interface Terrain {
  id: string;
  designation: string;
  registeredAt: string;
  region: string;
  district: string;
  commune: string;
  fokontany: string;
  localisation: string;
  surface: number;
  type: TerrainType;
  nature: TerrainNature;
  statutFoncier: StatutFoncier;
  usageActuel: string;
  reference?: string;
  geometrie: string;
  documents: TerrainDocument[];
}

export const TERRAIN_DOCUMENTS_TEMPLATE: TerrainDocument[] = [
  {
    type: "Plan de situation du terrain",
    obligation: "Obligatoire",
    status: "Non fourni",
  },
  {
    type: "Plan de délimitation / plan parcellaire",
    obligation: "Obligatoire",
    status: "Non fourni",
  },
  {
    type: "Titre foncier ou certificat foncier",
    obligation: "Selon le statut foncier",
    status: "Non fourni",
  },
  {
    type: "Certificat de situation juridique",
    obligation: "Si terrain titré et requis",
    status: "Non fourni",
  },
  {
    type: "Procès-verbal de bornage",
    obligation: "Si disponible ou requis",
    status: "Non fourni",
  },
  {
    type: "Plan topographique",
    obligation: "Selon la procédure",
    status: "Non fourni",
  },
  {
    type: "Photographies du terrain",
    obligation: "Obligatoire pour le recensement terrain",
    status: "Non fourni",
  },
  {
    type: "Autre pièce justificative",
    obligation: "Facultatif",
    status: "Non fourni",
  },
];

export const MOCK_TERRAINS: Terrain[] = [
  {
    id: "TRN-2026-00124",
    designation: "Parcelle Ankeniheny",
    registeredAt: "05/11/2026",
    region: "Analamanga",
    district: "Antananarivo Atsimondrano",
    commune: "Tanjombato",
    fokontany: "Ankeniheny",
    localisation:
      "À proximité de la voie locale d'Ankeniheny, à environ 100 m du carrefour de Tanjombato. Indication illustrative, non certifiée.",
    surface: 250,
    type: "Urbain",
    nature: "Terrain nu",
    statutFoncier: "Titré",
    usageActuel: "Habitation",
    reference: "MATAC-TRN-8K4M2",
    geometrie: "Polygone fermé · 4 sommets",
    documents: [
      {
        type: "Plan de situation du terrain",
        obligation: "Obligatoire",
        status: "Disponible",
        fileName: "plan-situation.pdf",
        fileSize: "1,2 Mo",
      },
      {
        type: "Plan de délimitation / plan parcellaire",
        obligation: "Obligatoire",
        status: "Disponible",
        fileName: "plan-parcellaire.pdf",
        fileSize: "2,4 Mo",
      },
      {
        type: "Titre foncier ou certificat foncier",
        obligation: "Selon le statut foncier",
        status: "Disponible",
        fileName: "titre-foncier.pdf",
        fileSize: "850 Ko",
      },
      {
        type: "Certificat de situation juridique",
        obligation: "Si terrain titré et requis",
        status: "Non fourni",
      },
      {
        type: "Procès-verbal de bornage",
        obligation: "Si disponible ou requis",
        status: "Disponible",
        fileName: "pv-bornage.pdf",
        fileSize: "640 Ko",
      },
      {
        type: "Plan topographique",
        obligation: "Selon la procédure",
        status: "Non fourni",
      },
      {
        type: "Photographies du terrain",
        obligation: "Obligatoire pour le recensement terrain",
        status: "Disponible",
        fileName: "photos-terrain.zip",
        fileSize: "4,8 Mo",
      },
      {
        type: "Autre pièce justificative",
        obligation: "Facultatif",
        status: "Non fourni",
      },
    ],
  },
  {
    id: "TRN-2026-00123",
    designation: "Parcelle Ivato",
    registeredAt: "04/11/2026",
    region: "Analamanga",
    district: "Antananarivo Atsimondrano",
    commune: "Ivato",
    fokontany: "Ivato",
    localisation: "Ivato · Analamanga",
    surface: 480,
    type: "Urbain",
    nature: "Terrain nu",
    statutFoncier: "Cadastré",
    usageActuel: "Habitation",
    geometrie: "Polygone fermé · 4 sommets",
    documents: TERRAIN_DOCUMENTS_TEMPLATE,
  },
  {
    id: "TRN-2026-00122",
    designation: "Verger Ambohidratrimo",
    registeredAt: "04/11/2026",
    region: "Analamanga",
    district: "Ambohidratrimo",
    commune: "Ambohidratrimo",
    fokontany: "Ambohidratrimo",
    localisation: "Ambohidratrimo · Analamanga",
    surface: 1200,
    type: "Rural",
    nature: "Terrain nu",
    statutFoncier: "Certifié",
    usageActuel: "Agriculture",
    geometrie: "Polygone fermé · 4 sommets",
    documents: TERRAIN_DOCUMENTS_TEMPLATE,
  },
  {
    id: "TRN-2026-00121",
    designation: "Lot Ankadivato",
    registeredAt: "04/11/2026",
    region: "Analamanga",
    district: "Antananarivo Renivohitra",
    commune: "Antananarivo",
    fokontany: "Ankadivato",
    localisation: "Ankadivato · Analamanga",
    surface: 360,
    type: "Urbain",
    nature: "Bâti",
    statutFoncier: "Titré",
    usageActuel: "Habitation",
    geometrie: "Polygone fermé · 4 sommets",
    documents: TERRAIN_DOCUMENTS_TEMPLATE,
  },
  {
    id: "TRN-2026-00120",
    designation: "Rizière Alasora",
    registeredAt: "04/11/2026",
    region: "Analamanga",
    district: "Antananarivo Avaradrano",
    commune: "Alasora",
    fokontany: "Alasora",
    localisation: "Alasora · Analamanga",
    surface: 800,
    type: "Rural",
    nature: "Terrain nu",
    statutFoncier: "Non titré",
    usageActuel: "Agriculture",
    geometrie: "Polygone fermé · 4 sommets",
    documents: TERRAIN_DOCUMENTS_TEMPLATE,
  },
  {
    id: "TRN-2026-00119",
    designation: "Parcelle Andoharanofotsy",
    registeredAt: "04/11/2026",
    region: "Analamanga",
    district: "Antananarivo Atsimondrano",
    commune: "Andoharanofotsy",
    fokontany: "Andoharanofotsy",
    localisation: "Andoharanofotsy · Analamanga",
    surface: 410,
    type: "Urbain",
    nature: "Terrain nu",
    statutFoncier: "Titré",
    usageActuel: "Habitation",
    geometrie: "Polygone fermé · 4 sommets",
    documents: TERRAIN_DOCUMENTS_TEMPLATE,
  },
];

export function getTerrainById(id: string): Terrain | undefined {
  return MOCK_TERRAINS.find((t) => t.id === id);
}

export function getTerrainStats(terrains: Terrain[]) {
  const total = terrains.length;
  const urbains = terrains.filter((t) => t.type === "Urbain").length;
  const ruraux = terrains.filter((t) => t.type === "Rural").length;
  const superficie = terrains.reduce((sum, t) => sum + t.surface, 0);
  return { total, urbains, ruraux, superficie };
}
