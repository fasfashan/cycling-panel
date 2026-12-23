/**
 * Stats stickers, drawn on a 2D canvas in the browser. This file has the green
 * cards and the shared drawing tools; the transparent ones are in clear.ts.
 *
 * Geometry is in the units of the owner's Figma frames (980 × 980) and the
 * numbers below are that file's own values. The green background is an export
 * of the same file, and so is its blurred copy used behind the glass.
 */
import type { StickerData } from "./data";

export const FRAME = 980;
const FRAME_RADIUS = 40;
const RADIUS = 37.5;
const BORDER = 1.75;
const AVATAR = 118.5;
/** The avatar sits this far outside the card's top left corner. */
export const AVATAR_OUT = 43;
/** Barlow Condensed: Figma's automatic line height, and its baseline. */
const LINE = 1.2;

type Ctx = CanvasRenderingContext2D;
type Matrix = [[number, number, number], [number, number, number]];
export type Assets = {
  family: string;
  background: HTMLImageElement;
  blurred: HTMLImageElement;
  texture: HTMLImageElement;
  avatar: HTMLImageElement | null;
};
export type Place = { name: string; region: string };
export type Scene = { ctx: Ctx; data: StickerData; place: Place; assets: Assets };

export function makeCanvas(w: number, h = w): [HTMLCanvasElement, Ctx] {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return [c, c.getContext("2d")!];
}

// ── Glass ──────────────────────────────────────────────────────────────

const SHEEN: Matrix = [[0.6349, 0.2673, 0], [-0.2673, 0.251, 0.5]];
const EDGE: Matrix = [[0.3071, 0.1347, 0.5], [-0.1347, 0.1214, 0.5]];
const LENS: Matrix = [[0.2692, -1.2205, 1.0948], [0.5487, 0.4177, -0.1739]];

const fade = (g: CanvasGradient, alpha: number) => {
  g.addColorStop(0, `rgba(255,255,255,${alpha})`);
  g.addColorStop(1, "rgba(255,255,255,0)");
  return g;
};

/** Figma linear gradient (its first matrix row) over a w × h box. */
function linear(ctx: Ctx, [[a, b, c]]: Matrix, w: number, h: number, alpha: number) {
  const [gx, gy] = [a / w, b / h];
  const k = 1 / (gx * gx + gy * gy);
  const [x0, y0] = [-c * gx * k, -c * gy * k];
  return fade(ctx.createLinearGradient(x0, y0, x0 + gx * k, y0 + gy * k), alpha);
}

/** Hairline outside the shape: bright at the top left, gone at the bottom right. */
function drawEdge(ctx: Ctx, shape: Path2D, w: number, h: number) {
  const k = ctx.getTransform().a;
  const m = BORDER * 2;
  const [c, o] = makeCanvas((w + m * 2) * k, (h + m * 2) * k);
  o.setTransform(k, 0, 0, k, m * k, m * k);
  o.lineWidth = BORDER * 2;
  o.stroke(shape);
  o.globalCompositeOperation = "source-in";
  o.save();
  const [a, b, d, e] = [EDGE[0][0] / w, EDGE[0][1] / h, EDGE[1][0] / w, EDGE[1][1] / h];
  const det = (a * e - b * d) * 2;
  o.transform(e / det, -d / det, -b / det, a / det, 0, 0);
  o.fillStyle = fade(o.createRadialGradient(0, 0, 0, 0, 0, 1), 0.7);
  o.fillRect(-4, -4, 8, 8);
  o.restore();
  o.globalCompositeOperation = "destination-out";
  o.fill(shape);
  ctx.drawImage(c, -m, -m, c.width / k, c.height / k);
}

function drawDecoration(ctx: Ctx, w: number, h: number, texture: HTMLImageElement) {
  const s = Math.max(0.55, Math.min(w, h) / 750);

  // Soft-light grain, cropped like object-fit: cover.
  const k = Math.max(w / texture.naturalWidth, h / texture.naturalHeight);
  const [tw, th] = [texture.naturalWidth * k, texture.naturalHeight * k];
  const lens = () => {
    const [lw, lh] = [429 * s, 693 * s];
    ctx.save();
    ctx.transform(-1, 0, 0, 1, 351 * s, -326 * s);
    ctx.fillStyle = linear(ctx, LENS, lw, lh, 0.26);
    ctx.beginPath();
    ctx.ellipse(lw / 2, lh / 2, lw / 2, lh / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  ctx.save();
  ctx.globalCompositeOperation = "soft-light";
  ctx.globalAlpha = 0.2;
  ctx.drawImage(texture, (w - tw) / 2, (h - th) / 2, tw, th);
  ctx.restore();
  lens();

  ctx.strokeStyle = "rgba(255,255,255,0.06)";
  ctx.lineWidth = 4 * s;
  for (const [rw, rh, x, y] of [[677, 1017, 363, -616], [913, 1372, 443, -838]]) {
    ctx.save();
    ctx.transform(-0.9177, 0.3972, 0.1636, 0.9865, x * s + w - 750 * s, y * s);
    ctx.beginPath();
    ctx.ellipse((rw * s) / 2, (rh * s) / 2, (rw / 2 - 2) * s, (rh / 2 - 2) * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawGlass({ ctx, assets }: Scene, x: number, y: number, w: number, h: number, shape: Path2D, decorated: boolean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.save();
  ctx.clip(shape);
  ctx.drawImage(assets.blurred, -x, -y, FRAME, FRAME);
  ctx.fillStyle = linear(ctx, SHEEN, w, h, 0.34);
  ctx.fillRect(0, 0, w, h);
  if (decorated) drawDecoration(ctx, w, h, assets.texture);
  ctx.restore();
  drawEdge(ctx, shape, w, h);
  ctx.restore();
}

export const rounded = (w: number, h: number, r: number) => {
  const p = new Path2D();
  p.roundRect(0, 0, w, h, r);
  return p;
};

export function drawAvatar({ ctx, assets: { avatar } }: Scene, x: number, y: number, size: number) {
  if (!avatar) return;
  const k = Math.max(size / avatar.naturalWidth, size / avatar.naturalHeight);
  const [w, h] = [avatar.naturalWidth * k, avatar.naturalHeight * k];
  ctx.save();
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(avatar, x + (size - w) / 2, y + (size - h) / 2, w, h);
  ctx.restore();
}

/** Glass card in the middle of the frame, avatar on its corner. Returns its origin. */
function card(scene: Scene, w: number, h: number): { x: number; y: number } {
  const [x, y] = [(FRAME - w) / 2, (FRAME - h) / 2];
  drawGlass(scene, x, y, w, h, rounded(w, h, RADIUS), true);
  drawAvatar(scene, x - AVATAR_OUT, y - AVATAR_OUT, AVATAR);
  return { x, y };
}

// ── Text ───────────────────────────────────────────────────────────────

type Weight = 400 | 600 | 700;
type Text = { size: number; weight?: Weight; align?: CanvasTextAlign; max?: number };

function font({ ctx, assets }: Scene, size: number, weight: Weight) {
  ctx.font = `${weight} ${size}px ${assets.family}`;
}

export function measure(scene: Scene, value: string, size: number, weight: Weight = 400): number {
  font(scene, size, weight);
  return scene.ctx.measureText(value).width;
}

/** `y` is the top of the line box, as in Figma. Shrinks to fit `max`. */
export function text(scene: Scene, value: string, x: number, y: number, { size, weight = 400, align = "left", max }: Text) {
  const { ctx } = scene;
  const width = max ? measure(scene, value, size, weight) : 0;
  font(scene, max && width > max ? (size * max) / width : size, weight);
  ctx.textAlign = align;
  ctx.fillStyle = "#fff";
  ctx.fillText(value, x, y + size);
}

export const LABEL = 35;

/** Label left, value right, both centered on a row of the value's height. */
export function statRows(scene: Scene, stats: StickerData["stats"], x: number, y: number, w: number, size: number, pitch: number, labelWeight: Weight = 400) {
  stats.forEach(({ label, value }, i) => {
    const top = y + i * pitch;
    text(scene, label, x, top + ((size - LABEL) * LINE) / 2, { size: LABEL, weight: labelWeight });
    text(scene, value, x + w, top, { size, weight: 700, align: "right", max: w - 130 });
  });
}

/** Fits the route inside a box and centers it there. */
export function route({ ctx, data }: Scene, x: number, y: number, w: number, h: number, stroke: number) {
  const shape = data.route;
  if (!shape) return;
  const k = Math.min(w / (shape.width || 1e-6), h / (shape.height || 1e-6));
  const [ox, oy] = [x + (w - shape.width * k) / 2, y + (h - shape.height * k) / 2];
  ctx.beginPath();
  for (const [px, py] of shape.points) ctx.lineTo(ox + px * k, oy + py * k);
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = stroke;
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.stroke();
}

// ── Stickers ───────────────────────────────────────────────────────────

function allStats(scene: Scene) {
  const { stats } = scene.data;
  const pitch = 115.7;
  const { x, y } = card(scene, 607.5, 58.3 * 2 + 93 + (stats.length - 1) * pitch);
  statRows(scene, stats, x + 68.85, y + 58.3, 469.8, 77.76, pitch);
}

/** Bar length per split: 1 for the fastest, exaggerated so differences show, like on Strava. */
export function fastestShare(rows: StickerData["splits"]) {
  const seconds = rows.map((r) => r.seconds);
  const [fastest, slowest] = [Math.min(...seconds), Math.max(...seconds)];
  const spread = Math.min(0.65, (slowest - fastest) * 0.0127);
  return (r: { seconds: number }) => (slowest > fastest ? 1 - ((r.seconds - fastest) / (slowest - fastest)) * spread : 1);
}

function splits(scene: Scene) {
  const { ctx, data } = scene;
  const rows = data.splits;
  // One column as designed; long runs get a wider card with two.
  const columns = rows.length > 12 ? 2 : 1;
  const perColumn = Math.ceil(rows.length / columns);
  const k = Math.min(1, 585 / (perColumn * 73 - 14));
  const [padX, gap] = [74.2, 48];
  const w = columns === 1 ? 655 : 860;
  const listH = (perColumn * 73 - 14) * k;
  const { x, y } = card(scene, w, 84 + 67 + 35 + listH + 63);
  text(scene, "KM Splits", x + padX, y + 84, { size: 56, weight: 700 });

  const colW = (w - padX * 2 - gap * (columns - 1)) / columns;
  const share = fastestShare(rows);
  const barMax = colW - (42 + 116) * Math.max(k, 0.8);
  rows.forEach((r, i) => {
    const left = x + padX + Math.floor(i / perColumn) * (colW + gap);
    const top = y + 186 + (i % perColumn) * 73 * k;
    text(scene, r.km, left, top + 8.4 * k, { size: LABEL * k });
    ctx.fillStyle = share(r) === 1 ? "#fff" : "rgba(255,255,255,0.5)";
    ctx.beginPath();
    ctx.roundRect(left + 42 * Math.max(k, 0.8), top + 19 * k, barMax * share(r), 21 * k, 5.2 * k);
    ctx.fill();
    text(scene, r.pace, left + colW, top, { size: 48.9 * k, weight: 700, align: "right" });
  });
}

function startTime(scene: Scene) {
  const { x, y } = card(scene, 655, 406);
  text(scene, "Start time", x + 74.2, y + 84, { size: LABEL });
  text(scene, scene.data.start, x + 74.2, y + 126, { size: 192, weight: 700 });
}

function threeStats(scene: Scene) {
  const { x, y } = card(scene, 655, 698);
  scene.data.stats.slice(0, 3).forEach(({ label, value }, i) => {
    const top = y + 84 + i * 198;
    text(scene, label, x + 64, top, { size: LABEL });
    text(scene, value, x + 64, top + 28, { size: 120, weight: 700, max: 527 });
  });
}

function statGrid(scene: Scene) {
  const { stats } = scene.data;
  const { x, y } = card(scene, 655, 92 + Math.ceil(stats.length / 2) * 168 - 40 + 56);
  stats.forEach(({ label, value }, i) => {
    const left = x + 64 + (i % 2) * 275.5;
    const top = y + 92 + Math.floor(i / 2) * 168;
    text(scene, label, left, top, { size: LABEL });
    text(scene, value, left, top + 42, { size: 72, weight: 700, max: 251 });
  });
}

function routeAllStats(scene: Scene) {
  const { stats } = scene.data;
  const { x, y } = card(scene, 793.8, 590.6);
  route(scene, x + 69, y + 74.8, 252.2, 441, 6.6);
  const h = 71 + (stats.length - 1) * 82.76;
  statRows(scene, stats, x + 390.4, y + (590.6 - h) / 2, 341, 58.8, 82.76);
}

function chips(scene: Scene) {
  const { stats, date } = scene.data;
  const [H, PAD, GAP] = [107, 40, 16];
  const items = [{ label: "", value: date.full }, ...stats].map((s) => {
    const labelW = s.label ? measure(scene, s.label, 48) + 14 : 0;
    return { ...s, labelW, w: PAD * 2 + labelW + measure(scene, s.value, 56, 700) };
  });
  // The date shares its row with the avatar, the rest go in pairs.
  const rows = [items.slice(0, 1)];
  for (let i = 1; i < items.length; i += 2) rows.push(items.slice(i, i + 2));
  const lead = scene.assets.avatar ? H + GAP : 0;
  const width = Math.max(...rows.map((r, i) => (i ? 0 : lead) + r.reduce((s, c) => s + c.w + GAP, -GAP)));
  const left = (FRAME - width) / 2;
  let y = (FRAME - (rows.length * (H + GAP) - GAP)) / 2;
  drawAvatar(scene, left, y, H);
  rows.forEach((row, i) => {
    let x = left + (i ? 0 : lead);
    for (const chip of row) {
      drawGlass(scene, x, y, chip.w, H, rounded(chip.w, H, H / 2), false);
      if (chip.label) text(scene, chip.label, x + PAD, y + 24.5, { size: 48 });
      text(scene, chip.value, x + PAD + chip.labelW, y + 20, { size: 56, weight: 700 });
      x += chip.w + GAP;
    }
    y += H + GAP;
  });
}

function routeThreeStats(scene: Scene) {
  const { x, y } = card(scene, 655, 788);
  route(scene, x + 56, y + 70.8, 543, 489, 7.86);
  const cols = scene.data.stats.slice(0, 3).map((s) => ({
    ...s,
    w: Math.max(measure(scene, s.label, LABEL), measure(scene, s.value, 52.4, 700)),
  }));
  const gap = (543.2 - cols.reduce((s, c) => s + c.w, 0)) / (cols.length - 1);
  let left = x + 55.9;
  for (const c of cols) {
    text(scene, c.label, left + c.w / 2, y + 616.6, { size: LABEL, align: "center" });
    text(scene, c.value, left + c.w / 2, y + 662.1, { size: 52.4, weight: 700, align: "center" });
    left += c.w + gap;
  }
}

function location(scene: Scene) {
  const { ctx, place } = scene;
  const { x, y } = card(scene, 655, place.region ? 336.6 : 258);
  text(scene, place.name, x + 74.2, y + 76, { size: 104.8, weight: 700, max: 506.5 });
  if (!place.region) return;
  ctx.fillStyle = "rgba(255,255,255,0.4)";
  ctx.fillRect(x + 74.2, y + 223, 506.5, 1.7);
  text(scene, place.region, x + 74.2, y + 245.7, { size: LABEL, max: 506.5 });
}

export function ticketPath(w: number, h: number): Path2D {
  const [r, teeth] = [48, 10];
  const [base, step] = [h - 21.6, w / teeth];
  const p = new Path2D();
  p.moveTo(0, r);
  p.quadraticCurveTo(0, 0, r, 0);
  p.lineTo(w - r, 0);
  p.quadraticCurveTo(w, 0, w, r);
  p.lineTo(w, base);
  for (let i = 0; i < teeth; i++) {
    p.lineTo(w - step * (i + 0.5), h);
    p.lineTo(w - step * (i + 1), base);
  }
  p.closePath();
  return p;
}

function dateTicket(scene: Scene) {
  const { date } = scene.data;
  const [w, h] = [426, 744];
  const [x, y] = [(FRAME - w) / 2, (FRAME - h) / 2];
  drawGlass(scene, x, y, w, h, ticketPath(w, h), false);
  const mid = { align: "center" as const, max: w - 72 };
  text(scene, date.month, FRAME / 2, y + 87.6, { size: 67.2, ...mid });
  text(scene, date.day, FRAME / 2, y + 168.6, { size: 312, weight: 700, ...mid });
  text(scene, date.weekday, FRAME / 2, y + 542.6, { size: 76.8, weight: 700, ...mid });
  drawAvatar(scene, x - AVATAR_OUT, y - AVATAR_OUT, AVATAR);
}

function routeOnly(scene: Scene) {
  const shape = scene.data.route;
  if (!shape) return;
  const k = Math.min(575 / (shape.height || 1e-6), 620 / (shape.width || 1e-6));
  const [rw, rh] = [shape.width * k, shape.height * k];
  const [w, h] = [Math.max(330, rw + 115), Math.max(330, rh + 170)];
  const { x, y } = card(scene, w, h);
  route(scene, x + (w - rw) / 2, y + (h - rh) / 2, rw, rh, 10);
}

/** In the order they are offered. Names match the frames in Figma. */
export const STICKERS = [
  { id: "rute-tiga", name: "Rute + tiga statistik", draw: routeThreeStats, needs: "route" },
  { id: "rute-semua", name: "Rute + semua statistik", draw: routeAllStats, needs: "route" },
  { id: "semua", name: "Semua statistik", draw: allStats },
  { id: "tiga", name: "Tiga statistik", draw: threeStats },
  { id: "grid", name: "Grid statistik", draw: statGrid },
  { id: "chip", name: "Chip", draw: chips },
  { id: "splits", name: "KM splits", draw: splits, needs: "splits" },
  { id: "rute", name: "Rute", draw: routeOnly, needs: "route" },
  { id: "tanggal", name: "Tanggal", draw: dateTicket },
  { id: "jam", name: "Jam mulai", draw: startTime },
  { id: "lokasi", name: "Lokasi", draw: location },
] as const satisfies readonly { id: string; name: string; draw: (s: Scene) => void; needs?: "route" | "splits" }[];
export type Sticker = (typeof STICKERS)[number];

export function availableStickers(data: StickerData): Sticker[] {
  return STICKERS.filter((s) => {
    if (!("needs" in s)) return true;
    return s.needs === "route" ? data.route !== null : data.splits.length > 0;
  });
}

/** The green card on a square canvas, `px` wide. */
export function drawGreen(canvas: HTMLCanvasElement, sticker: Sticker, { data, place, assets }: Omit<Scene, "ctx">, px: number) {
  canvas.width = canvas.height = px;
  const ctx = canvas.getContext("2d")!;
  const k = canvas.width / FRAME;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.clearRect(0, 0, FRAME, FRAME);
  ctx.imageSmoothingQuality = "high";
  ctx.save();
  ctx.clip(rounded(FRAME, FRAME, FRAME_RADIUS));
  ctx.drawImage(assets.background, 0, 0, FRAME, FRAME);
  sticker.draw({ ctx, data, place, assets });
  ctx.restore();
}
