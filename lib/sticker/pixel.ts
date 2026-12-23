/**
 * The 5×7 pixel numerals of the transparent stickers, from the owner's Figma
 * section "Stiker transparan, angka pixel 5x7". Units stay in the web font.
 */
import { measure, text } from "./draw";
import type { Scene } from "./draw";

const GLYPHS: Record<string, string[]> = {
  "0": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  "1": ["010", "110", "010", "010", "010", "010", "111"],
  "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  ".": ["00", "00", "00", "00", "00", "11", "11"],
  ":": ["00", "11", "11", "00", "11", "11", "00"],
};

const parts = (value: string) => value.match(/[\d.:]+|[^\d.:\s]+/g) ?? [];
const isNumber = (part: string) => /\d/.test(part);
const unitSize = (p: number) => Math.max(30, p * 5.2);
const cells = (part: string) => [...part].reduce((sum, ch) => sum + GLYPHS[ch][0].length + 1, -1);
/** A unit sits close to its number; the next number starts a wider gap away. */
const gapBefore = (part: string, i: number, p: number) => (i === 0 ? 0 : isNumber(part) ? p * 2.5 : p);

/** Width of a value like "37m 17s" when one pixel of its digits is `p` units. */
export function pixelWidth(s: Scene, value: string, p: number): number {
  return parts(value).reduce(
    (sum, part, i) =>
      sum + gapBefore(part, i, p) + (isNumber(part) ? cells(part) * p : measure(s, part, unitSize(p), 600)),
    0,
  );
}

type Options = { p: number; align?: "left" | "center" | "right"; max?: number };

/** `bottom` is the baseline shared by digits and units. Shrinks to fit `max`. */
export function pixelText(s: Scene, value: string, x: number, bottom: number, { p, align = "left", max }: Options) {
  const full = pixelWidth(s, value, p);
  const size = max && full > max ? (p * max) / full : p;
  const width = pixelWidth(s, value, size);
  let at = align === "left" ? x : align === "right" ? x - width : x - width / 2;

  parts(value).forEach((part, i) => {
    at += gapBefore(part, i, size);
    if (!isNumber(part)) {
      const unit = unitSize(size);
      text(s, part, at, bottom - unit, { size: unit, weight: 600 });
      at += measure(s, part, unit, 600);
      return;
    }
    // One path per number, so no seams show between neighbouring pixels.
    s.ctx.beginPath();
    for (const ch of part) {
      GLYPHS[ch].forEach((line, y) => {
        for (const run of line.matchAll(/1+/g)) {
          s.ctx.rect(at + run.index * size, bottom - (7 - y) * size, run[0].length * size, size);
        }
      });
      at += (GLYPHS[ch][0].length + 1) * size;
    }
    at -= size;
    s.ctx.fillStyle = "#fff";
    s.ctx.fill();
  });
}
