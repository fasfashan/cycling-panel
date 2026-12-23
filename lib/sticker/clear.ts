/**
 * The transparent stickers: the same content as the green ones, without the
 * background or glass. Each canvas is only as big as its content, so the
 * numbers stay large once the sticker is pasted on a story.
 *
 * Sizes come from the owner's Figma section "Stiker transparan, angka pixel 5x7".
 */
import {
  AVATAR_OUT, LABEL, drawAvatar, fastestShare, makeCanvas, measure, route, rounded, text, ticketPath,
} from "./draw";
import type { Scene } from "./draw";
import type { Stat } from "./data";
import { pixelText, pixelWidth } from "./pixel";

/** Leaves room for the shadow. */
const PAD = 24;
const SEMI = 600;
const BOLD = 700;

type Layout = { w: number; h: number; paint: () => void };

/** The avatar on its own row, where Strava puts its logo. Returns where the content starts. */
const headH = (s: Scene) => (s.assets.avatar ? 116 : 0);
const head = (s: Scene) => drawAvatar(s, PAD, PAD, 96);

/** Label left, value right, both centered on a row. */
function statRows(s: Scene, stats: Stat[], x: number, y: number, w: number, p: number, rowH: number, pitch: number) {
  stats.forEach(({ label, value }, i) => {
    const middle = y + i * pitch + rowH / 2;
    text(s, label, x, middle - 21, { size: LABEL, weight: SEMI });
    pixelText(s, value, x + w, middle + p * 3.5, { p, align: "right", max: w - 130 });
  });
}

function allStats(s: Scene): Layout {
  const { stats } = s.data;
  const top = PAD + headH(s);
  return {
    w: 420 + PAD * 2,
    h: top + stats.length * 97 - 4 + PAD,
    paint: () => {
      head(s);
      statRows(s, stats, PAD, top, 420, 8, 93, 97);
    },
  };
}

function threeStats(s: Scene): Layout {
  const stats = s.data.stats.slice(0, 3);
  const top = PAD + headH(s);
  return {
    w: Math.max(...stats.map((x) => pixelWidth(s, x.value, 12))) + PAD * 2,
    h: top + stats.length * 172 - 32 + PAD,
    paint: () => {
      head(s);
      stats.forEach(({ label, value }, i) => {
        text(s, label, PAD, top + i * 172, { size: LABEL, weight: SEMI });
        pixelText(s, value, PAD, top + i * 172 + 140, { p: 12 });
      });
    },
  };
}

function statGrid(s: Scene): Layout {
  const { stats } = s.data;
  const top = PAD + headH(s);
  return {
    w: 500 + PAD * 2,
    h: top + Math.ceil(stats.length / 2) * 131 - 28 + PAD,
    paint: () => {
      head(s);
      stats.forEach(({ label, value }, i) => {
        const [x, y] = [PAD + (i % 2) * 262, top + Math.floor(i / 2) * 131];
        text(s, label, x, y, { size: LABEL, weight: SEMI });
        pixelText(s, value, x, y + 103, { p: 7, max: 238 });
      });
    },
  };
}

function splits(s: Scene): Layout {
  const rows = s.data.splits;
  const columns = rows.length > 12 ? 2 : 1;
  const perColumn = Math.ceil(rows.length / columns);
  const [colW, gap, pitch] = [480, 48, 63];
  const titleH = s.assets.avatar ? 88 : 67;
  const top = PAD + titleH + 20;
  return {
    w: columns * colW + (columns - 1) * gap + PAD * 2,
    h: top + perColumn * pitch - 4 + PAD,
    paint: () => {
      drawAvatar(s, PAD, PAD, 88);
      text(s, "KM Splits", PAD + (s.assets.avatar ? 108 : 0), PAD + (titleH - 67) / 2, { size: 56, weight: BOLD });
      const share = fastestShare(rows);
      rows.forEach((r, i) => {
        const x = PAD + Math.floor(i / perColumn) * (colW + gap);
        const y = top + (i % perColumn) * pitch;
        text(s, r.km, x, y + 8.4, { size: LABEL, weight: SEMI });
        s.ctx.fillStyle = share(r) === 1 ? "#fff" : "rgba(255,255,255,0.7)";
        s.ctx.beginPath();
        s.ctx.roundRect(x + 42, y + 19, 298 * share(r), 21, 5.2);
        s.ctx.fill();
        pixelText(s, r.pace, x + colW, y + 50.5, { p: 6, align: "right" });
      });
    },
  };
}

function startTime(s: Scene): Layout {
  const x = PAD + (s.assets.avatar ? 146 : 0);
  return {
    w: x + pixelWidth(s, s.data.start, 20) + PAD,
    h: 244,
    paint: () => {
      drawAvatar(s, PAD, (244 - 118) / 2, 118);
      text(s, "Start time", x, PAD, { size: LABEL, weight: SEMI });
      pixelText(s, s.data.start, x, PAD + 196, { p: 20 });
    },
  };
}

function location(s: Scene): Layout {
  const { name, region } = s.place;
  const x = PAD + (s.assets.avatar ? 146 : 0);
  const max = 760;
  const h = 126 + (region ? 42 : 0) + PAD * 2;
  return {
    w: x + Math.min(max, Math.max(measure(s, name, 104.8, BOLD), region ? measure(s, region, LABEL, SEMI) : 0)) + PAD,
    h,
    paint: () => {
      drawAvatar(s, PAD, (h - 118) / 2, 118);
      text(s, name, x, PAD, { size: 104.8, weight: BOLD, max });
      if (region) text(s, region, x, PAD + 126, { size: LABEL, weight: SEMI, max });
    },
  };
}

function chips(s: Scene): Layout {
  const { stats, date } = s.data;
  const [H, INSET, GAP] = [113, 39, 12];
  // The date mixes letters and digits, so it stays in the web font.
  const items = [{ label: "", value: date.full }, ...stats].map((c) => {
    const labelW = c.label ? measure(s, c.label, 48, SEMI) + 14 : 0;
    return { ...c, labelW, w: INSET * 2 + labelW + (c.label ? pixelWidth(s, c.value, 6) : measure(s, c.value, 56, BOLD)) };
  });
  const rows = [items.slice(0, 1)];
  for (let i = 1; i < items.length; i += 2) rows.push(items.slice(i, i + 2));
  const lead = s.assets.avatar ? 107 + GAP : 0;
  return {
    w: Math.max(...rows.map((r, i) => (i ? 0 : lead) + r.reduce((sum, c) => sum + c.w + GAP, -GAP))) + PAD * 2,
    h: rows.length * (H + GAP) - GAP + PAD * 2,
    paint: () => {
      drawAvatar(s, PAD, PAD + 3, 107);
      rows.forEach((row, i) => {
        const y = PAD + i * (H + GAP);
        let x = PAD + (i ? 0 : lead);
        for (const c of row) {
          s.ctx.save();
          s.ctx.translate(x + 1.5, y + 1.5);
          s.ctx.strokeStyle = "#fff";
          s.ctx.lineWidth = 3;
          s.ctx.stroke(rounded(c.w - 3, H - 3, (H - 3) / 2));
          s.ctx.restore();
          if (c.label) {
            text(s, c.label, x + INSET, y + 27.5, { size: 48, weight: SEMI });
            pixelText(s, c.value, x + INSET + c.labelW, y + H / 2 + 21, { p: 6 });
          } else text(s, c.value, x + INSET, y + 23, { size: 56, weight: BOLD });
          x += c.w + GAP;
        }
      });
    },
  };
}

/** The route with the avatar in a corner it leaves empty, or above it when none is. */
function routeBox(s: Scene, maxW: number, maxH: number, stroke: number, size: number) {
  const shape = s.data.route!;
  const k = Math.min(maxW / (shape.width || 1e-6), maxH / (shape.height || 1e-6));
  const [rw, rh] = [shape.width * k, shape.height * k];
  const [w, h] = [Math.max(rw + stroke, size), Math.max(rh + stroke, size)];
  const [ox, oy] = [(w - rw) / 2, (h - rh) / 2];
  const points = shape.points.map(([x, y]) => [ox + x * k, oy + y * k]);
  const near = (cx: number, cy: number) =>
    points.some(([x1, y1], i) => {
      const [x0, y0] = points[Math.max(0, i - 1)];
      const [dx, dy] = [x1 - x0, y1 - y0];
      const t = Math.max(0, Math.min(1, ((cx - x0) * dx + (cy - y0) * dy) / (dx * dx + dy * dy || 1)));
      return Math.hypot(cx - x0 - t * dx, cy - y0 - t * dy) < size / 2 + stroke / 2 + 6;
    });
  const corners = [[0, 0], [w - size, 0], [0, h - size], [w - size, h - size]];
  const free = corners.find(([x, y]) => !near(x + size / 2, y + size / 2));
  const above = s.assets.avatar && !free ? size + 20 : 0;
  return {
    w,
    h: h + above,
    paint: (x: number, y: number) => {
      const [ax, ay] = free ?? [0, 0];
      drawAvatar(s, x + ax, y + ay, size);
      route(s, x + ox, y + above + oy, rw, rh, stroke);
    },
  };
}

function routeOnly(s: Scene): Layout {
  const box = routeBox(s, 620, 575, 10, 112);
  return { w: box.w + PAD * 2, h: box.h + PAD * 2, paint: () => box.paint(PAD, PAD) };
}

function routeAllStats(s: Scene): Layout {
  const { stats } = s.data;
  const box = routeBox(s, 400, 441, 7, 88);
  const listH = 71 + (stats.length - 1) * 82.76;
  const h = Math.max(box.h, listH) + PAD * 2;
  return {
    w: PAD + box.w + 48 + 341 + PAD,
    h,
    paint: () => {
      box.paint(PAD, (h - box.h) / 2);
      statRows(s, stats, PAD + box.w + 48, (h - listH) / 2, 341, 7, 71, 82.76);
    },
  };
}

function routeThreeStats(s: Scene): Layout {
  const box = routeBox(s, 544, 489, 8, 96);
  const [gap, top] = [40, PAD + box.h + 24];
  const cols = s.data.stats.slice(0, 3).map((c) => ({
    ...c,
    w: Math.max(measure(s, c.label, LABEL, SEMI), pixelWidth(s, c.value, 7)),
  }));
  const rowW = cols.reduce((sum, c) => sum + c.w + gap, -gap);
  const inner = Math.max(rowW, box.w);
  return {
    w: inner + PAD * 2,
    h: top + 103 + PAD,
    paint: () => {
      box.paint(PAD + (inner - box.w) / 2, PAD);
      let x = PAD + (inner - rowW) / 2;
      for (const c of cols) {
        text(s, c.label, x + c.w / 2, top, { size: LABEL, weight: SEMI, align: "center" });
        pixelText(s, c.value, x + c.w / 2, top + 103, { p: 7, align: "center" });
        x += c.w + gap;
      }
    },
  };
}

function dateTicket(s: Scene): Layout {
  const { date } = s.data;
  const [w, h] = [426, 744];
  const out = PAD + (s.assets.avatar ? AVATAR_OUT : 0);
  return {
    w: out + w + PAD,
    h: out + h + PAD,
    paint: () => {
      s.ctx.save();
      s.ctx.translate(out, out);
      s.ctx.strokeStyle = "#fff";
      s.ctx.lineWidth = 4;
      s.ctx.lineJoin = "round";
      s.ctx.stroke(ticketPath(w, h));
      s.ctx.restore();
      const mid = { align: "center" as const, max: w - 72 };
      text(s, date.month, out + w / 2, out + 132.8, { size: 67.2, weight: SEMI, ...mid });
      pixelText(s, date.day, out + w / 2, out + 453.4, { p: 28, ...mid });
      text(s, date.weekday, out + w / 2, out + 497.4, { size: 76.8, weight: BOLD, ...mid });
      drawAvatar(s, PAD, PAD, 118);
    },
  };
}

const LAYOUTS = {
  "rute-tiga": routeThreeStats,
  "rute-semua": routeAllStats,
  semua: allStats,
  tiga: threeStats,
  grid: statGrid,
  chip: chips,
  splits,
  rute: routeOnly,
  tanggal: dateTicket,
  jam: startTime,
  lokasi: location,
};

/** Resizes the canvas to the sticker; `px` is its longest side. */
export function drawClear(canvas: HTMLCanvasElement, id: keyof typeof LAYOUTS, scene: Omit<Scene, "ctx">, px: number) {
  // Text can only be measured on a context, so lay out on a scratch one first.
  const measured = LAYOUTS[id]({ ...scene, ctx: makeCanvas(1)[1] });
  const k = px / Math.max(measured.w, measured.h);
  const [layer, ctx] = makeCanvas(measured.w * k, measured.h * k);
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.imageSmoothingQuality = "high";
  LAYOUTS[id]({ ...scene, ctx }).paint();

  canvas.width = layer.width;
  canvas.height = layer.height;
  const out = canvas.getContext("2d")!;
  // White text needs an edge on bright photos. The layer is drawn off canvas so
  // that only its shadow lands, then once more on top.
  for (const [y, blur, alpha] of [[2, 24, 0.45], [1, 4, 0.5]]) {
    out.save();
    out.shadowColor = `rgba(0,0,0,${alpha})`;
    out.shadowBlur = blur * k;
    out.shadowOffsetX = layer.width * 2;
    out.shadowOffsetY = y * k;
    out.drawImage(layer, -layer.width * 2, 0);
    out.restore();
  }
  out.drawImage(layer, 0, 0);
}
