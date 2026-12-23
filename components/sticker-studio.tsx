"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { drawClear } from "@/lib/sticker/clear";
import { availableStickers, drawGreen, makeCanvas } from "@/lib/sticker/draw";
import type { Assets, Place, Sticker } from "@/lib/sticker/draw";
import type { StickerData } from "@/lib/sticker/data";
import { cn } from "@/lib/utils";

type Look = "transparan" | "hijau";
const LOOKS: { id: Look; name: string }[] = [
  { id: "transparan", name: "Transparan" },
  { id: "hijau", name: "Hijau" },
];
/** Longest side of the saved image. */
const EXPORT_PX: Record<Look, number> = { transparan: 1600, hijau: 1080 };
const PREVIEW_PX = 1080;
const THUMB_PX = 240;
const AVATAR_PX = 256;
const AVATAR_KEY = "stiker-avatar";
const PLACE_KEY = "stiker-lokasi";

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("image"));
    img.src = src;
  });
}

const toBlob = (c: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error("blob"))), "image/png"));

/** Storage can be blocked or full; the sticker works without it. */
function remember(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}
function recall(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function recallPlace(): Place {
  try {
    const saved = JSON.parse(recall(PLACE_KEY) ?? "{}") as Partial<Place>;
    return { name: String(saved.name ?? ""), region: String(saved.region ?? "") };
  } catch {
    return { name: "", region: "" };
  }
}

/** A photo picked here wins, then the Strava profile photo. */
async function loadAvatar(): Promise<HTMLImageElement | null> {
  const saved = recall(AVATAR_KEY);
  if (saved) {
    const img = await loadImage(saved).catch(() => null);
    if (img) return img;
  }
  return loadImage("/api/avatar").catch(() => null);
}

type Drawing = { look: Look; sticker: Sticker; data: StickerData; place: Place; assets: Assets; px: number };

function draw(canvas: HTMLCanvasElement, { look, sticker, px, ...scene }: Drawing) {
  if (look === "hijau") drawGreen(canvas, sticker, scene, px);
  else drawClear(canvas, sticker.id, scene, px);
}

function StickerCanvas({ look, sticker, data, place, assets, px }: Drawing) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) draw(ref.current, { look, sticker, data, place, assets, px });
  }, [look, sticker, data, place, assets, px]);
  // The drawing sets the canvas size; transparent stickers aren't square.
  return <canvas ref={ref} aria-hidden className="block size-full object-contain" />;
}

export function StickerStudio({ data, family, filename }: { data: StickerData; family: string; filename: string }) {
  const stickers = useMemo(() => availableStickers(data), [data]);
  const fileRef = useRef<HTMLInputElement>(null);
  const [current, setCurrent] = useState<Sticker>(stickers[0]);
  const [look, setLook] = useState<Look>("transparan");
  const [images, setImages] = useState<Omit<Assets, "avatar"> | null>(null);
  /** Undefined while Strava is still answering, null when there is none. */
  const [avatar, setAvatar] = useState<HTMLImageElement | null | undefined>(undefined);
  const assets = useMemo<Assets | null>(() => images && { ...images, avatar: avatar ?? null }, [images, avatar]);
  const [place, setPlace] = useState<Place>({ name: "", region: "" });
  const [failed, setFailed] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);

  useEffect(() => {
    let alive = true;
    // Only the real font. next/font lists an Arial-based fallback after it, and
    // on Android, which has no Arial, waiting for that one always fails.
    const [webFont] = family.split(",");
    Promise.all([
      loadImage("/sticker/background.webp"),
      loadImage("/sticker/background-blur.webp"),
      loadImage("/sticker/texture.webp"),
      // Canvas text doesn't trigger font loading by itself.
      document.fonts.load(`700 96px ${webFont}`),
      document.fonts.load(`600 40px ${webFont}`),
      document.fonts.load(`400 40px ${webFont}`),
    ])
      .then(([background, blurred, texture]) => {
        if (!alive) return;
        setPlace(recallPlace());
        setImages({ family, background, blurred, texture });
      })
      .catch(() => alive && setFailed(true));
    // Strava can be slow, so the photo joins later. One picked meanwhile stays.
    void loadAvatar().then((img) => alive && setAvatar((a) => a ?? img));
    return () => {
      alive = false;
    };
  }, [family]);

  const isPlace = current.id === "lokasi";
  const missingPlace = isPlace && !place.name.trim();
  // The empty location sticker still shows what goes where.
  const shownPlace = useMemo(
    () => (place.name.trim() ? { name: place.name.trim(), region: place.region.trim() } : { name: "Nama tempat", region: "Wilayah" }),
    [place],
  );

  function editPlace(next: Place) {
    setPlace(next);
    remember(PLACE_KEY, JSON.stringify(next));
  }

  async function pickAvatar(file: File | undefined) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImage(url);
      const [c, ctx] = makeCanvas(AVATAR_PX);
      const k = Math.max(AVATAR_PX / img.naturalWidth, AVATAR_PX / img.naturalHeight);
      const [w, h] = [img.naturalWidth * k, img.naturalHeight * k];
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, (AVATAR_PX - w) / 2, (AVATAR_PX - h) / 2, w, h);
      const small = c.toDataURL("image/jpeg", 0.9);
      setAvatar(await loadImage(small));
      remember(AVATAR_KEY, small);
      setMessage(null);
    } catch {
      setMessage({ text: "Foto ini nggak kebaca. Coba foto lain, format JPG atau PNG.", error: true });
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  /** Drawn fresh at full size, whatever the preview shows. */
  function render(): Promise<Blob> {
    if (!assets) return Promise.reject(new Error("not ready"));
    const [c] = makeCanvas(1);
    draw(c, { look, sticker: current, data, place: shownPlace, assets, px: EXPORT_PX[look] });
    return toBlob(c);
  }

  async function save() {
    try {
      const blob = await render();
      const file = new File([blob], `${filename}-${current.id}-${look}.png`, { type: "image/png" });
      // Phones get the share sheet (Instagram, Save Image); desktops a download.
      if (window.matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage({ text: "Tersimpan di folder unduhan." });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return; // share sheet closed
      setMessage({ text: "Gagal nyimpen stiker. Coba sekali lagi.", error: true });
    }
  }

  async function copy() {
    try {
      // Safari wants the promise itself, created inside the tap.
      await navigator.clipboard.write([new ClipboardItem({ "image/png": render() })]);
      setMessage({ text: "Stiker kesalin. Tinggal paste di story lo." });
    } catch {
      setMessage({ text: "Browser ini nggak bisa nyalin gambar. Pakai tombol Simpan.", error: true });
    }
  }

  if (failed) {
    return (
      <div className="mt-6">
        <p role="alert" className="text-sm leading-6">Gambar stiker gagal dimuat. Cek koneksi lo, terus muat ulang.</p>
        <button type="button" onClick={() => window.location.reload()} className="mt-4 h-12 w-full rounded-md border border-line text-[15px] font-semibold hover:bg-raised">
          Muat ulang
        </button>
      </div>
    );
  }

  const button = "flex h-12 items-center justify-center rounded-md text-[15px] font-semibold disabled:opacity-50";
  const field = "h-12 w-full rounded-md border border-line bg-surface px-3 text-base";
  const spoken = isPlace
    ? `${shownPlace.name}, ${shownPlace.region}`
    : data.stats.map((s) => `${s.label} ${s.value}`).join(", ");

  return (
    <div>
      <div role="group" aria-label="Gaya stiker" className="mt-5 grid grid-cols-2 gap-1 rounded-md bg-surface p-1">
        {LOOKS.map((l) => (
          <button
            key={l.id}
            type="button"
            aria-pressed={l.id === look}
            onClick={() => {
              setLook(l.id);
              setMessage(null);
            }}
            className={cn("h-11 rounded text-sm font-medium", l.id === look ? "bg-raised text-foreground" : "text-muted-foreground")}
          >
            {l.name}
          </button>
        ))}
      </div>
      <div
        role="img"
        aria-label={`Stiker ${current.name}, ${look}. ${spoken}`}
        className={cn("mx-auto mt-4 aspect-square w-full max-w-[min(100%,34dvh)] rounded-[4%] bg-surface", look === "transparan" && "p-3")}
      >
        {assets ? <StickerCanvas look={look} sticker={current} data={data} place={shownPlace} assets={assets} px={PREVIEW_PX} /> : null}
      </div>
      <p className="mt-3 text-center text-sm font-medium" aria-live="polite">
        {assets ? current.name : "Nyiapin stiker"}
      </p>

      <div role="group" aria-label="Pilih stiker" className="-mx-4 mt-3 flex snap-x gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none]">
        {stickers.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-label={s.name}
            aria-pressed={s.id === current.id}
            disabled={!assets}
            onClick={(e) => {
              setCurrent(s);
              setMessage(null);
              e.currentTarget.scrollIntoView({ block: "nearest", inline: "center" });
            }}
            className={cn("size-[76px] shrink-0 snap-center rounded-lg p-1", s.id === current.id ? "ring-2 ring-foreground" : "opacity-70")}
          >
            <span className="block aspect-square rounded bg-surface">
              {assets ? <StickerCanvas look={look} sticker={s} data={data} place={shownPlace} assets={assets} px={THUMB_PX} /> : null}
            </span>
          </button>
        ))}
      </div>

      {isPlace ? (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <label className="text-sm text-muted-foreground">
            Nama tempat
            <input value={place.name} maxLength={40} onChange={(e) => editPlace({ ...place, name: e.target.value })} className={cn(field, "mt-1 text-foreground")} />
          </label>
          <label className="text-sm text-muted-foreground">
            Wilayah
            <input value={place.region} maxLength={40} onChange={(e) => editPlace({ ...place, region: e.target.value })} className={cn(field, "mt-1 text-foreground")} />
          </label>
          {missingPlace ? <p className="col-span-2 text-sm text-muted-foreground">Isi nama tempatnya dulu. Strava nggak ngasih data ini ke panel.</p> : null}
        </div>
      ) : null}

      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" disabled={!assets || missingPlace} onClick={copy} className={cn(button, "border border-line hover:bg-raised")}>
          Salin
        </button>
        <button type="button" disabled={!assets || missingPlace} onClick={save} className={cn(button, "bg-brand text-background")}>
          Simpan
        </button>
      </div>
      <p role="status" className={cn("mt-3 text-sm empty:hidden", message?.error ? "text-rest" : "text-muted-foreground")}>
        {message?.text}
      </p>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          void pickAvatar(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <div className="mt-5 flex min-h-11 items-center justify-between gap-4 border-t border-line pt-4 text-sm">
        <p className="text-muted-foreground">
          {avatar === null ? "Foto profil Strava belum kebaca." : "Foto profil di stiker"}
        </p>
        <button type="button" disabled={!assets} onClick={() => fileRef.current?.click()} className="h-11 shrink-0 font-semibold disabled:opacity-50">
          {avatar === null ? "Pilih foto" : "Ganti foto"}
        </button>
      </div>
    </div>
  );
}
