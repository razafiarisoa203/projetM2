// Conversion WGS84 (latitude / longitude en degrés) <-> Laborde Madagascar (X / Y en mètres).
//
// Laborde Madagascar = EPSG:29702 « Tananarive (Paris) / Laborde Grid » :
// projection oblique de Mercator (Hotine, variante B), ellipsoïde international 1924,
// origine 18,9°S / 44,1°E (méridien de Paris), azimut 18,9°, k0 = 0,9995,
// X0 = 400 000 m, Y0 = 800 000 m. Décalage de datum Tananarive → WGS84 :
// (-189, -242, -91) m. Précision attendue : quelques mètres.
// Aucune dépendance externe.

const RAD = Math.PI / 180;

// Ellipsoïde international 1924 (Hayford)
const A_INTL = 6378388;
const F_INTL = 1 / 297;
const E2_INTL = F_INTL * (2 - F_INTL);
const E_INTL = Math.sqrt(E2_INTL);
// WGS84
const A_WGS = 6378137;
const F_WGS = 1 / 298.257223563;
const E2_WGS = F_WGS * (2 - F_WGS);

// Paramètres de la grille
const LAT_C = -18.9 * RAD;
const LON_C = 44.1 * RAD; // par rapport à Paris
const ALPHA_C = 18.9 * RAD;
const GAMMA_C = 18.9 * RAD;
const K_C = 0.9995;
const FE = 400000;
const FN = 800000;
const PARIS = 2.337229166666667 * RAD; // Paris / Greenwich
const SHIFT = { dx: -189, dy: -242, dz: -91 }; // Tananarive -> WGS84

// Constantes de la projection (calculées une fois)
const e = E_INTL;
const sinC = Math.sin(LAT_C);
const cosC = Math.cos(LAT_C);
const B = Math.sqrt(1 + (E2_INTL * cosC ** 4) / (1 - E2_INTL));
const A = (A_INTL * B * K_C * Math.sqrt(1 - E2_INTL)) / (1 - E2_INTL * sinC * sinC);
const tFn = (phi: number) =>
  Math.tan(Math.PI / 4 - phi / 2) /
  Math.pow((1 - e * Math.sin(phi)) / (1 + e * Math.sin(phi)), e / 2);
const T0 = tFn(LAT_C);
let D = (B * Math.sqrt(1 - E2_INTL)) / (cosC * Math.sqrt(1 - E2_INTL * sinC * sinC));
if (D * D < 1) D = 1;
const F = D + Math.sqrt(D * D - 1) * Math.sign(LAT_C);
const H = F * Math.pow(T0, B);
const G = (F - 1 / F) / 2;
const GAMMA0 = Math.asin(Math.sin(ALPHA_C) / D);
const LON0 = LON_C - Math.asin(G * Math.tan(GAMMA0)) / B;
const UC = (A / B) * Math.atan2(Math.sqrt(D * D - 1), Math.cos(ALPHA_C)) * Math.sign(LAT_C);

// ——— Datum : géodésique <-> géocentrique ———
const toGeocentric = (lat: number, lon: number, a: number, e2: number) => {
  const s = Math.sin(lat);
  const n = a / Math.sqrt(1 - e2 * s * s);
  return {
    x: n * Math.cos(lat) * Math.cos(lon),
    y: n * Math.cos(lat) * Math.sin(lon),
    z: n * (1 - e2) * s,
  };
};
const fromGeocentric = (x: number, y: number, z: number, a: number, e2: number) => {
  const p = Math.hypot(x, y);
  let lat = Math.atan2(z, p * (1 - e2));
  for (let i = 0; i < 8; i++) {
    const s = Math.sin(lat);
    const n = a / Math.sqrt(1 - e2 * s * s);
    lat = Math.atan2(z + e2 * n * s, p);
  }
  return { lat, lon: Math.atan2(y, x) };
};

/** WGS84 (degrés) → Laborde Madagascar (mètres) */
export function wgs84ToLaborde(latDeg: number, lonDeg: number): { x: number; y: number } {
  const g = toGeocentric(latDeg * RAD, lonDeg * RAD, A_WGS, E2_WGS);
  // Tananarive = WGS84 - shift
  const t = fromGeocentric(g.x - SHIFT.dx, g.y - SHIFT.dy, g.z - SHIFT.dz, A_INTL, E2_INTL);
  const phi = t.lat;
  const lam = t.lon - PARIS; // longitude / Paris

  const Q = H / Math.pow(tFn(phi), B);
  const S = (Q - 1 / Q) / 2;
  const T = (Q + 1 / Q) / 2;
  const V = Math.sin(B * (lam - LON0));
  const U = (-V * Math.cos(GAMMA0) + S * Math.sin(GAMMA0)) / T;
  const v = (A * Math.log((1 - U) / (1 + U))) / (2 * B);
  const u =
    (A * Math.atan2(S * Math.cos(GAMMA0) + V * Math.sin(GAMMA0), Math.cos(B * (lam - LON0)))) / B -
    Math.abs(UC) * Math.sign(LAT_C);
  return {
    x: v * Math.cos(GAMMA_C) + u * Math.sin(GAMMA_C) + FE,
    y: u * Math.cos(GAMMA_C) - v * Math.sin(GAMMA_C) + FN,
  };
}

/** Laborde Madagascar (mètres) → WGS84 (degrés) */
export function labordeToWgs84(x: number, y: number): { lat: number; lon: number } {
  const dx = x - FE;
  const dy = y - FN;
  const v = dx * Math.cos(GAMMA_C) - dy * Math.sin(GAMMA_C);
  const u = dy * Math.cos(GAMMA_C) + dx * Math.sin(GAMMA_C) + Math.abs(UC) * Math.sign(LAT_C);
  const Qp = Math.exp((-B * v) / A);
  const Sp = (Qp - 1 / Qp) / 2;
  const Tp = (Qp + 1 / Qp) / 2;
  const Vp = Math.sin((B * u) / A);
  const Up = (Vp * Math.cos(GAMMA0) + Sp * Math.sin(GAMMA0)) / Tp;
  const tp = Math.pow(H / Math.sqrt((1 + Up) / (1 - Up)), 1 / B);
  let phi = Math.PI / 2 - 2 * Math.atan(tp);
  for (let i = 0; i < 10; i++) {
    phi =
      Math.PI / 2 -
      2 * Math.atan(tp * Math.pow((1 - e * Math.sin(phi)) / (1 + e * Math.sin(phi)), e / 2));
  }
  const lam =
    LON0 - Math.atan2(Sp * Math.cos(GAMMA0) - Vp * Math.sin(GAMMA0), Math.cos((B * u) / A)) / B;

  // Tananarive (Paris) -> WGS84
  const g = toGeocentric(phi, lam + PARIS, A_INTL, E2_INTL);
  const w = fromGeocentric(g.x + SHIFT.dx, g.y + SHIFT.dy, g.z + SHIFT.dz, A_WGS, E2_WGS);
  return { lat: w.lat / RAD, lon: w.lon / RAD };
}
