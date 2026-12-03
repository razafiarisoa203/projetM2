// Croquis d'alignement (page jointe au procès-verbal).
//
// Dessin SCHÉMATIQUE généré à partir des données du dossier : la parcelle,
// la voie publique, la ligne d'alignement et le cartouche d'identification.
// Aucune cote n'est inventée : les dimensions de la parcelle ne sont pas
// connues, le tracé est donc proportionné à la superficie et non coté.
// Le tracé définitif est implanté sur le terrain par le service technique.
//
// `doc` est un jsPDF ; la fonction dessine sur la page COURANTE (A4 portrait).

import {
  borneName,
  buildParcelShape,
  buildable,
} from "./parcelShape";

const CENTER = 105;
const L = 15; // marge gauche
const R = 195; // bord droit

const GREY_ROAD = 226;
const RED: [number, number, number] = [200, 30, 30];
const GREEN: [number, number, number] = [30, 110, 55];
const BAND_FILL: [number, number, number] = [250, 214, 214];
const ZONE_FILL: [number, number, number] = [226, 241, 226];
const BLUE: [number, number, number] = [30, 70, 160];

const DASH = {
  none: [],
  dashed: [2.2, 1.6],
  dashDot: [5, 1.4, 0.9, 1.4],
  dotted: [0.6, 1.4],
} as const;


const fmtM = (n) => Number(n).toFixed(2).replace(".", ",");

/** Trace un polygone fermé (coordonnées absolues en mm) */
const polygon = (doc, pts, style) => {
  const [x0, y0] = pts[0];
  const rel = pts.slice(1).map(([x, y], i) => [x - pts[i][0], y - pts[i][1]]);
  doc.lines(rel, x0, y0, [1, 1], style, true);
};

/** Bornes A, B, C… : cercle + lettre décalée vers l'extérieur du polygone */
const drawBornes = (doc, pts, radius = 1.1) => {
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  doc.setFont("times", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(0);
  pts.forEach(([x, y], i) => {
    doc.setFillColor(255);
    doc.setDrawColor(0);
    doc.setLineWidth(0.4);
    doc.circle(x, y, radius, "FD");
    const vx = x - cx;
    const vy = y - cy;
    const len = Math.hypot(vx, vy) || 1;
    const tx = x + (vx / len) * 3.6;
    const ty = y + (vy / len) * 3.6 + 1.1;
    doc.setFillColor(255);
    doc.circle(tx, ty - 1.05, 1.9, "F"); // pastille blanche : lettre lisible sur la ligne rouge / la carte
    doc.setTextColor(0);
    doc.text(borneName(i), tx, ty, { align: "center" });
  });
};

/** Hachures à 45° à l'intérieur d'un polygone */
const hatch = (doc, pts, spacing = 1.7, color = [80, 140, 90]) => {
  const cs = pts.map((p) => p[0] + p[1]);
  const lo = Math.min(...cs);
  const hi = Math.max(...cs);
  doc.setDrawColor(...color);
  doc.setLineWidth(0.15);
  doc.setLineDashPattern([], 0);
  for (let c = lo + spacing; c < hi; c += spacing) {
    const hits = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const ca = a[0] + a[1];
      const cb = b[0] + b[1];
      if ((ca - c) * (cb - c) < 0) {
        const t = (c - ca) / (cb - ca);
        hits.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    }
    hits.sort((u, v) => u[0] - v[0]);
    for (let k = 0; k + 1 < hits.length; k += 2) {
      doc.line(hits[k][0], hits[k][1], hits[k + 1][0], hits[k + 1][1]);
    }
  }
};

const parcelInfo = (d) => {
  const recul = toNumber(d.distanceAlignement, 3);
  const superficie = toNumber(d.superficieNum ?? d.superficie, 450);
  const shape = buildParcelShape(String(d.reference ?? ""), superficie);
  return { recul, superficie, shape, bz: buildable(shape, recul) };
};

const zoneText = (bz) =>
  bz.zone ? `Zone constructible env. ${Math.round(bz.area)} m²` : "Aucune zone constructible (recul > terrain)";

const toNumber = (v, fallback) => {
  const n = Number(String(v ?? "").replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

const fit = (doc, value, maxWidth) => {
  // Coupe proprement un texte trop long pour une cellule du cartouche
  const s = String(value ?? "—");
  if (doc.getTextWidth(s) <= maxWidth) return s;
  let out = s;
  while (out.length > 1 && doc.getTextWidth(out + "…") > maxWidth) out = out.slice(0, -1);
  return out + "…";
};

function drawSchematic(doc, d, fx, fy, fw, fh) {
  // Voie publique (bande en bas du cadre)
  const roadH = 22;
  const roadY = fy + fh - roadH;
  doc.setFillColor(GREY_ROAD);
  doc.rect(fx + 0.2, roadY, fw - 0.4, roadH - 0.2, "F");
  // Axe de la voie
  doc.setDrawColor(90);
  doc.setLineWidth(0.3);
  doc.setLineDashPattern([...DASH.dashed], 0);
  doc.line(fx + 4, roadY + roadH / 2, fx + fw - 4, roadY + roadH / 2);
  doc.setLineDashPattern([...DASH.none], 0);
  doc.setFont("times", "bold");
  doc.setFontSize(9);
  doc.setTextColor(70);
  doc.text("VOIE PUBLIQUE", fx + fw / 2, roadY + roadH / 2 - 2.2, { align: "center" });
  doc.setFont("times", "italic");
  doc.setFontSize(7.5);
  doc.text("axe de la voie", fx + fw - 6, roadY + roadH / 2 + 3.6, { align: "right" });

  // Parcelle (forme indicative) posée sur le bord de la voie ; recul d'alignement
  // appliqué à la façade (côté voie) UNIQUEMENT, à l'intérieur de la parcelle.
  const { recul, shape, bz } = parcelInfo(d);
  const parcelBottom = roadY - 5;
  const maxW = 104;
  const maxH = parcelBottom - (fy + 44); // sous l'encart d'identification
  const scale = Math.min(maxW / shape.w, maxH / shape.h);
  const bw = shape.w * scale;
  const ox = fx + (fw - bw) / 2;
  const oy = parcelBottom - shape.h * scale;
  const toMm = ([x, y]) => [ox + x * scale, oy + y * scale];
  const poly = shape.pts.map(toMm);
  const px = ox;
  const py = oy;
  const pw = bw;
  const ph = shape.h * scale;

  // Parcelles voisines (pointillés)
  const nw = Math.min(30, (fw - bw) / 2 - 6);
  if (nw > 8) {
    doc.setDrawColor(130);
    doc.setLineWidth(0.3);
    doc.setLineDashPattern([...DASH.dashed], 0);
    doc.rect(ox - nw - 2, py + 4, nw, ph - 4);
    doc.rect(ox + bw + 2, py + 4, nw, ph - 4);
    doc.setLineDashPattern([...DASH.none], 0);
    doc.setFont("times", "italic");
    doc.setFontSize(7.5);
    doc.setTextColor(120);
    doc.text("Parcelle voisine", ox - nw / 2 - 2, py + 4 + (ph - 4) / 2, { align: "center" });
    doc.text("Parcelle voisine", ox + bw + 2 + nw / 2, py + 4 + (ph - 4) / 2, { align: "center" });
  }

  // Parcelle étudiée : toute la parcelle en « bande de recul », puis la zone constructible par-dessus
  doc.setFillColor(...BAND_FILL);
  doc.setDrawColor(0);
  doc.setLineWidth(0.8);
  polygon(doc, poly, "FD");
  const zmm = bz.zone ? bz.zone.map(toMm) : null;
  if (zmm) {
    doc.setFillColor(...ZONE_FILL);
    polygon(doc, zmm, "F");
    hatch(doc, zmm);
    // Ligne d'alignement : contour décalé du recul vers l'intérieur, tout autour
    doc.setDrawColor(...RED);
    doc.setLineWidth(0.6);
    doc.setLineDashPattern([...DASH.dashDot], 0);
    polygon(doc, zmm, "S");
    doc.setLineDashPattern([...DASH.none], 0);
  }
  doc.setDrawColor(0);
  doc.setLineWidth(0.8);
  polygon(doc, poly, "S");
  drawBornes(doc, poly);

  // Encart d'identification (hors de la parcelle, pour ne pas masquer la zone constructible)
  const bx = fx + 3;
  const by = fy + 10;
  doc.setFillColor(255);
  doc.setDrawColor(150);
  doc.setLineWidth(0.2);
  doc.rect(bx, by, 84, 30, "FD");
  doc.setTextColor(0);
  doc.setFont("times", "bold");
  doc.setFontSize(10);
  doc.text("PARCELLE", bx + 2.5, by + 5);
  doc.setFont("times", "normal");
  doc.setFontSize(8.5);
  doc.text(fit(doc, `Titre : ${d.titre}`, 79), bx + 2.5, by + 9.8);
  doc.text(fit(doc, `Propriétaire : ${d.nomTerrain}`, 79), bx + 2.5, by + 14);
  doc.text(`Superficie : ${d.superficie} m²`, bx + 2.5, by + 18.2);
  doc.setFontSize(8);
  doc.text(fit(doc, `X : ${d.x}   Y : ${d.y}`, 79), bx + 2.5, by + 22.2);
  doc.setFont("times", "bold");
  doc.setTextColor(...(bz.zone ? GREEN : RED));
  doc.text(fit(doc, zoneText(bz), 79), bx + 2.5, by + 27);
  doc.setTextColor(0);

  // Cote du recul : flèche bleue entre la limite (façade) et la ligne d'alignement
  if (bz.arrow) {
    const ax = ox + bz.arrow.x * scale;
    const y1 = oy + bz.arrow.y0 * scale;
    const y2 = oy + bz.arrow.y1 * scale;
    doc.setDrawColor(...BLUE);
    doc.setFillColor(...BLUE);
    doc.setLineWidth(0.35);
    if (y1 - y2 > 4) {
      doc.line(ax, y2 + 1.8, ax, y1 - 1.8);
      doc.triangle(ax, y2 + 0.3, ax - 0.9, y2 + 2.1, ax + 0.9, y2 + 2.1, "F");
      doc.triangle(ax, y1 - 0.3, ax - 0.9, y1 - 2.1, ax + 0.9, y1 - 2.1, "F");
    }
    doc.setFont("times", "italic");
    doc.setFontSize(7.5);
    doc.setTextColor(...BLUE);
    doc.text(`recul ${fmtM(recul)} m`, ax + 2.5, (y1 + y2) / 2 + 1);
    if (y1 - y2 >= 8) {
      doc.setFont("times", "bold");
      doc.setTextColor(...RED);
      doc.text("LIGNE D'ALIGNEMENT", ax - 2.5, (y1 + y2) / 2 + 1, { align: "right" });
    }
  }

  // Flèche du nord (indicative)
  const nx = fx + fw - 12;
  const ny = fy + 16;
  doc.setDrawColor(0);
  doc.setFillColor(0);
  doc.setLineWidth(0.5);
  doc.line(nx, ny + 9, nx, ny - 2);
  doc.triangle(nx, ny - 6, nx - 2.2, ny, nx + 2.2, ny, "F");
  doc.setTextColor(0);
  doc.setFont("times", "bold");
  doc.setFontSize(10);
  doc.text("N", nx, ny + 14, { align: "center" });
  doc.setFont("times", "italic");
  doc.setFontSize(6.5);
  doc.text("(indicatif)", nx, ny + 17.5, { align: "center" });

  // Échelle
  doc.setFont("times", "italic");
  doc.setFontSize(7.5);
  doc.setTextColor(90);
  doc.text("Échelle : non définie (croquis schématique, forme indicative)", fx + 4, fy + 6);
}

/** Fond OSM géoréférencé : parcelle à l'échelle réelle (superficie), échelle graphique, nord vrai */
function drawMapFrame(doc, d, map, fx, fy, fw, fh) {
  doc.addImage(map.dataUrl, "JPEG", fx, fy, fw, fh, undefined, "FAST");
  doc.setDrawColor(60);
  doc.setLineWidth(0.4);
  doc.setLineDashPattern([], 0);
  doc.rect(fx, fy, fw, fh);

  const mmPerM = fw / (map.widthPx * map.mPerPx);
  const superficie = toNumber(d.superficieNum ?? d.superficie, 450);
  const shape = buildParcelShape(String(d.reference ?? ""), superficie);
  const { recul, bz } = parcelInfo(d);

  // Orientation : façade parallèle à la voie OSM la plus proche et tournée vers elle
  // (sinon façade vers le bas de la page). Rotation autour du centre de l'emprise,
  // placé au centre du cadre (= point du terrain).
  const road = map.road || null;
  const theta = road ? road.theta : 0;
  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);
  const ccx = fx + fw / 2;
  const ccy = fy + fh / 2;
  const toMm = ([x, y]) => {
    const dx = x - shape.w / 2;
    const dy = y - shape.h / 2;
    return [ccx + (dx * cosT - dy * sinT) * mmPerM, ccy + (dx * sinT + dy * cosT) * mmPerM];
  };
  const poly = shape.pts.map(toMm);
  const polyBottom = Math.max(...poly.map((p) => p[1]));

  const withOpacity = (opacity, fn) => {
    try {
      doc.setGState(new doc.GState({ opacity }));
      fn();
    } finally {
      try {
        doc.setGState(new doc.GState({ opacity: 1 }));
      } catch {
        /* ignore */
      }
    }
  };
  const whiteBox = (x, y, w, h) => {
    doc.setFillColor(255);
    doc.setDrawColor(150);
    doc.setLineWidth(0.2);
    doc.rect(x, y, w, h, "FD");
  };

  // Parcelle (indicative) : remplissage translucide + contour avec liseré blanc
  withOpacity(0.3, () => {
    doc.setFillColor(255, 214, 0);
    polygon(doc, poly, "F");
  });
  // Bande de recul (rose, tout autour) puis zone constructible (verte hachurée)
  const zmm = bz.zone ? bz.zone.map(toMm) : null;
  withOpacity(0.45, () => {
    doc.setFillColor(...BAND_FILL);
    polygon(doc, poly, "F");
    if (zmm) {
      doc.setFillColor(...ZONE_FILL);
      polygon(doc, zmm, "F");
    }
  });
  if (zmm) hatch(doc, zmm, 1.3, GREEN);
  doc.setDrawColor(255);
  doc.setLineWidth(1.6);
  polygon(doc, poly, "S");
  doc.setDrawColor(0);
  doc.setLineWidth(0.6);
  polygon(doc, poly, "S");

  // Ligne d'alignement : contour décalé du recul vers l'intérieur, tout autour
  if (zmm) {
    doc.setDrawColor(255);
    doc.setLineWidth(1.4);
    polygon(doc, zmm, "S");
    doc.setDrawColor(...RED);
    doc.setLineWidth(0.7);
    doc.setLineDashPattern([...DASH.dashDot], 0);
    polygon(doc, zmm, "S");
    doc.setLineDashPattern([], 0);
  }
  const lbl = `LIGNE D'ALIGNEMENT · recul ${fmtM(recul)} m tout autour`;
  doc.setFont("times", "bold");
  doc.setFontSize(7.5);
  const lw = doc.getTextWidth(lbl) + 3;
  whiteBox(ccx - lw / 2, polyBottom + 4.6, lw, 4.4);
  doc.setTextColor(...RED);
  doc.text(lbl, ccx, polyBottom + 7.7, { align: "center" });
  const zl = zoneText(bz);
  const zw = doc.getTextWidth(zl) + 3;
  whiteBox(ccx - zw / 2, polyBottom + 9.4, zw, 4.4);
  doc.setTextColor(...(bz.zone ? GREEN : RED));
  doc.text(zl, ccx, polyBottom + 12.5, { align: "center" });

  // Bornes
  drawBornes(doc, poly, 0.9);

  // Encart d'identification de la parcelle
  const bx = fx + 3;
  const by = fy + 3;
  whiteBox(bx, by, 78, 24);
  doc.setTextColor(0);
  doc.setFont("times", "bold");
  doc.setFontSize(9.5);
  doc.text("PARCELLE", bx + 2.5, by + 5);
  doc.setFont("times", "normal");
  doc.setFontSize(8.5);
  doc.text(fit(doc, `Titre : ${d.titre}`, 73), bx + 2.5, by + 9.6);
  doc.text(fit(doc, `Propriétaire : ${d.nomTerrain}`, 73), bx + 2.5, by + 13.8);
  doc.text(`Superficie : ${d.superficie} m²`, bx + 2.5, by + 18);
  doc.setFontSize(7.5);
  doc.text(
    `Lat ${Number(d.geo?.lat).toFixed(6)}  ·  Lon ${Number(d.geo?.lon).toFixed(6)}`,
    bx + 2.5,
    by + 22
  );

  // Nord vrai (la carte est orientée nord en haut)
  const nx = fx + fw - 10;
  const ny = fy + 14;
  whiteBox(nx - 7, fy + 3, 14, 25);
  doc.setFillColor(0);
  doc.setDrawColor(0);
  doc.setLineWidth(0.5);
  doc.line(nx, ny + 6, nx, ny - 2);
  doc.triangle(nx, ny - 6, nx - 2.2, ny, nx + 2.2, ny, "F");
  doc.setFont("times", "bold");
  doc.setFontSize(10);
  doc.text("N", nx, ny + 11.5, { align: "center" });

  // Échelle graphique réelle
  const nice = [5, 10, 20, 50, 100, 200, 500];
  const barM = [...nice].reverse().find((m) => m * mmPerM <= 42) ?? 5;
  const barMm = barM * mmPerM;
  const sx = fx + 3;
  const sy = fy + fh - 11;
  whiteBox(sx, sy, barMm + 9, 8);
  doc.setDrawColor(0);
  doc.setLineWidth(0.5);
  doc.line(sx + 4, sy + 5, sx + 4 + barMm, sy + 5);
  doc.line(sx + 4, sy + 3.4, sx + 4, sy + 6.6);
  doc.line(sx + 4 + barMm, sy + 3.4, sx + 4 + barMm, sy + 6.6);
  doc.setFont("times", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(0);
  doc.text(`${barM} m`, sx + 4 + barMm / 2, sy + 2.8, { align: "center" });

  // Attribution OSM (obligatoire)
  const attr = "© OpenStreetMap contributors";
  doc.setFont("times", "normal");
  doc.setFontSize(6.5);
  const aw = doc.getTextWidth(attr) + 2.5;
  whiteBox(fx + fw - aw - 1, fy + fh - 5.2, aw, 4.2);
  doc.text(attr, fx + fw - aw / 2 - 1, fy + fh - 2.2, { align: "center" });
}

/**
 * Dessine le croquis sur la page courante.
 * @param doc    instance jsPDF
 * @param d      données du PV (voir buildPvData)
 * @param logo   logo PNG (data-URL) optionnel pour l'en-tête
 * @param map    fond OSM géoréférencé (voir croquisMap.fetchMapBackground) ; sinon schéma
 */
export function drawCroquis(doc, d, logo = null, map = null) {
  // ——— En-tête ———
  let y = 10;
  if (logo) {
    doc.addImage(logo, "PNG", CENTER - 9, y, 18, 15, undefined, "FAST");
    y += 19;
  } else {
    y += 4;
  }
  doc.setTextColor(0);
  doc.setFont("times", "bold");
  doc.setFontSize(14);
  doc.text("CROQUIS D'ALIGNEMENT", CENTER, y, { align: "center" });
  y += 6;
  doc.setFont("times", "normal");
  doc.setFontSize(10.5);
  doc.text(`Annexe au procès-verbal N° ${d.reference}`, CENTER, y, { align: "center" });
  y += 5.5;
  doc.setFontSize(9.5);
  doc.text(
    `Région de ${d.region}  ·  District de ${d.district}  ·  Commune de ${d.commune}`,
    CENTER,
    y,
    { align: "center" }
  );

  // ——— Cadre du dessin ———
  const fx = L;
  const fy = y + 6;
  const fw = R - L; // 180
  const fh = 138;
  doc.setDrawColor(60);
  doc.setLineWidth(0.4);
  doc.setLineDashPattern([...DASH.none], 0);
  doc.rect(fx, fy, fw, fh);

  if (map) drawMapFrame(doc, d, map, fx, fy, fw, fh);
  else drawSchematic(doc, d, fx, fy, fw, fh);

  // ——— Légende ———
  const ly = fy + fh + 6;
  doc.setTextColor(0);
  doc.setFont("times", "bold");
  doc.setFontSize(9.5);
  doc.text("Légende", L, ly);
  const items = [
    { label: "Limite de la parcelle", kind: "line", color: [0, 0, 0], width: 0.8, dash: DASH.none },
    { label: `Ligne d'alignement (recul ${fmtM(toNumber(d.distanceAlignement, 3))} m tout autour)`, kind: "line", color: RED, width: 0.6, dash: DASH.dashDot },
    { label: "Zone constructible (hachures)", kind: "zone" },
    { label: "Bande de recul (non constructible)", kind: "band" },
    { label: "Axe de la voie", kind: "line", color: [90, 90, 90], width: 0.3, dash: DASH.dashed },
    { label: "Parcelles voisines", kind: "line", color: [130, 130, 130], width: 0.3, dash: DASH.dashed },
  ];
  doc.setFont("times", "normal");
  doc.setFontSize(8.5);
  const shownItems = map ? items.slice(0, 4) : items;
  shownItems.forEach((it: any, i) => {
    const colX = L + (i % 2) * 90;
    const rowY = ly + 5.5 + Math.floor(i / 2) * 5;
    if (it.kind === "line") {
      doc.setDrawColor(...(it.color as [number, number, number]));
      doc.setLineWidth(it.width);
      doc.setLineDashPattern([...it.dash], 0);
      doc.line(colX, rowY - 1, colX + 14, rowY - 1);
      doc.setLineDashPattern([...DASH.none], 0);
    } else {
      const sw = [
        [colX, rowY - 2.6],
        [colX + 14, rowY - 2.6],
        [colX + 14, rowY + 0.4],
        [colX, rowY + 0.4],
      ];
      doc.setFillColor(...(it.kind === "zone" ? ZONE_FILL : BAND_FILL));
      doc.setDrawColor(120);
      doc.setLineWidth(0.2);
      polygon(doc, sw, "FD");
      if (it.kind === "zone") hatch(doc, sw, 1.7);
    }
    doc.setTextColor(0);
    doc.text(it.label, colX + 17, rowY);
  });

  // ——— Cartouche d'identification ———
  const cy = ly + 19;
  const ch = 35;
  doc.setDrawColor(60);
  doc.setLineWidth(0.4);
  doc.rect(L, cy, R - L, ch);
  doc.line(CENTER, cy, CENTER, cy + ch);
  doc.setFontSize(8.5);
  const colW = CENTER - L - 30;
  const rowsL = [
    ["Titre", d.titre],
    ["Propriétaire", d.nomTerrain],
    ["Superficie", `${d.superficie} m²`],
    ["Coordonnées", `X ${d.x} · Y ${d.y}`],
    ["Adresse", d.adresse],
    ["Recul", `${fmtM(toNumber(d.distanceAlignement, 3))} m (tout autour de la parcelle)`],
  ];
  const rowsR = [
    ["Demandeur", d.demandeur],
    ["Commune", d.commune],
    ["Fokontany", d.fokontany],
    ["Référence", d.reference],
    ["Date", d.date],
    ["Constructible", parcelInfo(d).bz.zone ? `env. ${Math.round(parcelInfo(d).bz.area)} m²` : "aucune zone"],
  ];
  const drawRows = (rows, x0) =>
    rows.forEach(([k, v], i) => {
      const yy = cy + 5.4 + i * 5.2;
      doc.setFont("times", "bold");
      doc.text(`${k} :`, x0, yy);
      doc.setFont("times", "normal");
      doc.text(fit(doc, v, colW), x0 + 25, yy);
    });
  drawRows(rowsL, L + 3);
  drawRows(rowsR, CENTER + 3);

  // ——— Signatures ———
  const sy = cy + ch + 8;
  doc.setFont("times", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(0);
  doc.text("Établi par le chef du service technique", L, sy);
  doc.text("Vu et approuvé : Le Maire", R, sy, { align: "right" });
  doc.setFont("times", "bold");
  doc.text(fit(doc, d.chef, 80), L, sy + 15);
  doc.text(fit(doc, d.maire, 80), R, sy + 15, { align: "right" });
  doc.setDrawColor(120);
  doc.setLineWidth(0.25);
  doc.line(L, sy + 12, L + 60, sy + 12);
  doc.line(R - 60, sy + 12, R, sy + 12);

  // ——— Mention ———
  doc.setFont("times", "italic");
  doc.setFontSize(7.5);
  doc.setTextColor(100);
  const footer = map
    ? "Fond de carte OpenStreetMap ; parcelle à l'échelle selon sa superficie (forme indicative" +
      (map.road ? ", façade orientée sur la voie OSM la plus proche" : "") +
      "). Tracé définitif implanté par le service technique."
    : "Croquis schématique établi à partir des données du dossier ; le tracé définitif est implanté sur le terrain par le service technique.";
  doc.text(doc.splitTextToSize(footer, R - L), CENTER, 288.5, { align: "center" });
  doc.setTextColor(0);
}
