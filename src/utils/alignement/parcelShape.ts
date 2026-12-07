// Forme indicative d'une parcelle : polygone irrégulier à 4–6 bornes dont l'aire
// est EXACTEMENT la superficie du dossier. Tant que l'API ne fournit pas les
// bornes réelles, la forme est tirée au hasard — mais de façon déterministe
// (graine = référence du dossier) pour qu'un même dossier donne toujours le même croquis.

export type Pt = [number, number];

export interface ParcelShape {
  /** Sommets en mètres, y vers le bas, origine = coin haut-gauche de l'emprise */
  pts: Pt[];
  /** Emprise (mètres) */
  w: number;
  h: number;
  /** Nombre de bornes */
  n: number;
  /** Ordonnée (m) de la façade sur voie : arête plate en bas de la parcelle */
  facadeY: number;
}

const hashSeed = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

const mulberry32 = (a: number) => () => {
  a |= 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export const polygonArea = (pts: Pt[]) => {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    s += x1 * y2 - x2 * y1;
  }
  return Math.abs(s) / 2;
};

export function buildParcelShape(seed: string, superficie: number): ParcelShape {
  const rnd = mulberry32(hashSeed(`${seed}|${Math.round(superficie)}`));
  const n = 4 + Math.floor(rnd() * 3); // 4, 5 ou 6 bornes
  const stretch = 1 + rnd() * 0.6; // allongement global (parcelle plus longue que large)
  const step = (2 * Math.PI) / n;
  const start = rnd() * step;

  // Points autour du centre : angles et rayons perturbés. On exige une parcelle CONVEXE
  // (c'est ce qui rend le recul « tout autour » exact) : tirages répétés jusqu'à l'obtenir.
  const isConvex = (q: Pt[]) => {
    let sign = 0;
    for (let i = 0; i < q.length; i++) {
      const a = q[i];
      const b = q[(i + 1) % q.length];
      const c = q[(i + 2) % q.length];
      const cr = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
      if (Math.abs(cr) < 1e-9) return false;
      const sg = Math.sign(cr);
      if (sign && sg !== sign) return false;
      sign = sg;
    }
    return true;
  };
  let pts: Pt[] = [];
  for (let attempt = 0; attempt < 60; attempt++) {
    const spread = attempt < 40 ? 0.42 : 0.1; // en dernier recours : presque régulier
    pts = [];
    for (let i = 0; i < n; i++) {
      const ang = start + i * step + (rnd() - 0.5) * step * 0.5;
      const r = 0.72 + rnd() * spread;
      pts.push([Math.cos(ang) * r * stretch, Math.sin(ang) * r]);
    }
    if (isConvex(pts)) break;
  }

  // Façade sur voie = plus longue arête de la moitié basse ; on la met à plat, en bas
  const cy = pts.reduce((s, p) => s + p[1], 0) / n;
  let best = 0;
  let bestLen = -1;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if ((a[1] + b[1]) / 2 >= cy && len > bestLen) {
      best = i;
      bestLen = len;
    }
  }
  const a = pts[best];
  const b = pts[(best + 1) % n];
  let rot = -Math.atan2(b[1] - a[1], b[0] - a[0]);
  const rotate = (p: Pt, ang: number): Pt => [
    p[0] * Math.cos(ang) - p[1] * Math.sin(ang),
    p[0] * Math.sin(ang) + p[1] * Math.cos(ang),
  ];
  pts = pts.map((p) => rotate(p, rot));
  // si le polygone se trouve sous l'arête, on le retourne de 180°
  const edgeY = (pts[best][1] + pts[(best + 1) % n][1]) / 2;
  const cyR = pts.reduce((s, p) => s + p[1], 0) / n;
  if (cyR > edgeY) pts = pts.map((p) => rotate(p, Math.PI));

  let facadeY = pts[best][1];

  // Mise à l'échelle : aire exacte = superficie
  const k = Math.sqrt(Math.max(superficie, 1) / polygonArea(pts));
  pts = pts.map((p) => [p[0] * k, p[1] * k] as Pt);
  facadeY *= k;

  const minX = Math.min(...pts.map((p) => p[0]));
  const minY = Math.min(...pts.map((p) => p[1]));
  pts = pts.map((p) => [p[0] - minX, p[1] - minY] as Pt);
  facadeY -= minY;
  // Numérotation : sens horaire (à l'écran), A = borne la plus haute à gauche
  let signed = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    signed += x1 * y2 - x2 * y1;
  }
  if (signed < 0) pts = [...pts].reverse(); // y vers le bas : signed > 0 = horaire
  let first = 0;
  pts.forEach((p, i) => {
    if (p[1] + p[0] * 0.15 < pts[first][1] + pts[first][0] * 0.15) first = i;
  });
  pts = [...pts.slice(first), ...pts.slice(0, first)];

  return {
    pts,
    w: Math.max(...pts.map((p) => p[0])),
    h: Math.max(...pts.map((p) => p[1])),
    n,
    facadeY,
  };
}

/** Nom des bornes : A, B, C, … */
export const borneName = (i: number) => String.fromCharCode(65 + i);

/**
 * Contour décalé vers l'extérieur de `dist` mètres (ligne d'alignement autour de la parcelle).
 * Les sommets doivent être en sens horaire à l'écran (c'est le cas de buildParcelShape).
 * Angles en onglet (mitre), limité à 3×dist pour éviter les pointes sur les angles très aigus.
 */
export function offsetPolygon(pts: Pt[], dist: number): Pt[] {
  const n = pts.length;
  const edges = pts.map((p, i) => {
    const q = pts[(i + 1) % n];
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const len = Math.hypot(dx, dy) || 1;
    const e: Pt = [dx / len, dy / len];
    const nrm: Pt = [e[1], -e[0]]; // normale extérieure (sens horaire, y vers le bas)
    return { o: [p[0] + nrm[0] * dist, p[1] + nrm[1] * dist] as Pt, e, nrm };
  });
  return pts.map((p, i) => {
    const a = edges[(i - 1 + n) % n];
    const b = edges[i];
    const cross = a.e[0] * b.e[1] - a.e[1] * b.e[0];
    let r: Pt;
    if (Math.abs(cross) < 1e-9) {
      r = [p[0] + b.nrm[0] * dist, p[1] + b.nrm[1] * dist];
    } else {
      const t = ((b.o[0] - a.o[0]) * b.e[1] - (b.o[1] - a.o[1]) * b.e[0]) / cross;
      r = [a.o[0] + a.e[0] * t, a.o[1] + a.e[1] * t];
    }
    const dx = r[0] - p[0];
    const dy = r[1] - p[1];
    const len = Math.hypot(dx, dy);
    const max = 3 * dist;
    if (len > max) r = [p[0] + (dx / len) * max, p[1] + (dy / len) * max];
    return r;
  });
}

/** Découpe un polygone convexe par le demi-plan { p : (p − q)·n ≥ 0 } (Sutherland–Hodgman) */
function clipHalfPlane(pts: Pt[], q: Pt, nrm: Pt): Pt[] {
  const f = (p: Pt) => (p[0] - q[0]) * nrm[0] + (p[1] - q[1]) * nrm[1];
  const out: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const fa = f(a);
    const fb = f(b);
    if (fa >= 0) out.push(a);
    if ((fa >= 0) !== (fb >= 0)) {
      const t = fa / (fa - fb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

export interface Buildable {
  /** Zone constructible = parcelle réduite de `recul` m sur TOUS les côtés (null si plus rien) */
  zone: Pt[] | null;
  /** Surface constructible (m²) */
  area: number;
  /** Surface de la bande de recul (m²) = superficie − constructible */
  bandArea: number;
  /** Cote du recul : flèche du bord de façade vers la ligne d'alignement (x, y0 → y1, en m) */
  arrow: { x: number; y0: number; y1: number } | null;
}

/**
 * Recul d'alignement TOUT AUTOUR de la parcelle (convexe) : la ligne d'alignement est le contour
 * de la parcelle décalé de `recul` mètres vers l'intérieur (intersection des demi-plans de
 * chaque côté, chacun décalé de `recul`). Ce qui est entre la limite et cette ligne est la
 * bande de recul (non constructible).
 */
export function buildable(shape: ParcelShape, recul: number): Buildable {
  const total = polygonArea(shape.pts);
  const n = shape.pts.length;
  let zone: Pt[] = shape.pts;
  if (recul > 1e-9) {
    for (let i = 0; i < n; i++) {
      const a = shape.pts[i];
      const b = shape.pts[(i + 1) % n];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const len = Math.hypot(dx, dy) || 1;
      const inward: Pt = [-dy / len, dx / len]; // sens horaire, y vers le bas
      zone = clipHalfPlane(zone, [a[0] + inward[0] * recul, a[1] + inward[1] * recul], inward);
      if (zone.length < 3) break;
    }
  }
  const area = zone.length >= 3 ? polygonArea(zone) : 0;
  const ok = zone.length >= 3 && area >= 0.5;

  // Cote : au milieu de la façade (arête plate en bas), de la limite vers la ligne
  let arrow: Buildable["arrow"] = null;
  if (ok && recul > 1e-9) {
    const yMid = shape.facadeY - recul / 2;
    const xs: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = shape.pts[i];
      const b = shape.pts[(i + 1) % n];
      if ((a[1] - yMid) * (b[1] - yMid) < 0) {
        xs.push(a[0] + ((b[0] - a[0]) * (yMid - a[1])) / (b[1] - a[1]));
      }
    }
    if (xs.length >= 2) {
      arrow = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y0: shape.facadeY, y1: shape.facadeY - recul };
    }
  }
  return { zone: ok ? zone : null, area: ok ? area : 0, bandArea: total - (ok ? area : 0), arrow };
}
