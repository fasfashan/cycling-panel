# DESIGN.md

Arah desain Pasa Berlari (repo: cycling-panel). Ditulis dari jawaban pemilik
(Fasha), 26 Oktober 2026. Direvisi 23 Desember 2026: panel pindah dari sepeda
ke lari, dengan 4 referensi visual dari pemilik (lihat "Referensi").

Dial: ENERGY 3 / RHYTHM 3 / MOTION 2

---

## Identitas

Panel pribadi untuk satu pelari yang menuju Half Marathon JRF, 23 Oktober 2027.
Tujuannya satu: tahu sesi hari ini dan apakah latihannya jalan.

## Karakter

**Logbook pribadi.** Jujur, sederhana, terasa seperti catatan sendiri, bukan
produk yang sedang jualan.

## Mood dan dial

Hidup di layout, tenang di gerak.

| Dial | Nilai | Artinya di panel ini |
|---|---|---|
| ENERGY | 3 | Komposisi berani: ada elemen yang benar-benar dominan per layar |
| RHYTHM | 3 | Section saling kontras, bukan card seragam berulang |
| MOTION | 2 | Hanya transisi dan count-up yang punya alasan. Tanpa animasi masuk terkoreografi, tanpa loop. Hormati `prefers-reduced-motion` |

## Platform dan layout

**Mobile saja.** Seluruh layout dibatasi lebar layar HP (maks sekitar 430px)
dan diletakkan di tengah, juga saat dibuka di desktop. Tidak ada layout desktop
terpisah. Navigasi utama berupa bottom nav.

## Tema

**Gelap saja.** Tidak ada mode terang.

> Catatan antislop (R-21): tema gelap tetap tanpa toggle adalah pilihan pemilik,
> dicatat sebagai override yang disengaja.

## Warna

**Terinspirasi Strava, bukan meniru.** Nuansa gelap dan energik; aksen oranye
digeser sedikit dari oranye Strava (`#FC4C02`) supaya tidak terlihat seperti
brand Strava.

Token di bawah dipakai di app (`app/globals.css`). Di kode, oranye bernama
`brand`:

```
bg        #121212   latar aplikasi
surface   #1C1C1E   panel
raised    #262629   elemen di atas panel
line      #303034   pembatas
text      #F2F2F2   teks utama
muted     #A3A3A8   teks sekunder
accent    #FF6B2C   oranye: sesi yang harus dilari, lari terbaru, PR
ok        #3ECF8E   status aman
caution   #F5B83D   status hati-hati
rest      #F47272   status rehat dan peringatan
```

Blok oranye penuh hanya untuk satu hal: sesi lari yang belum dikerjakan di Hari ini.
Begitu selesai, bloknya jadi gelap dan yang oranye tinggal garis rutenya.

Status tidak pernah hanya lewat warna: selalu ada label teks.

## Tipografi

Font tetap, penggunaannya dibatasi.

| Peran | Font | Aturan |
|---|---|---|
| Display / heading | Space Grotesk | — |
| Body / UI | Hanken Grotesk | — |
| Angka | JetBrains Mono, tabular | **Hanya untuk angka hero**, bukan semua angka |
| Label | — | Label uppercase dengan tracking lebar **dikurangi** |

## Bahasa dan nada

**Bahasa Indonesia santai** di seluruh UI.

## Coaching

Saran pelatih **selalu tampil**. Saran adalah inti tab Hari ini.

Info penting di saran (jarak, RPE, batas aman, lonjakan volume) ditampilkan
sebagai **angka yang di-highlight**, bukan teks bebas. Kalimat hanya untuk
konteks.

## Struktur per layar

| Layar | Arah |
|---|---|
| Hari ini (`/`) | Strip 7 hari, kalimat coach, lalu satu blok sesi: target sebagai hero, langkah di bawahnya |
| Program (`/program`) | Posisi di 44 minggu, bar 4 fase, long run per minggu yang bisa diketuk, isi minggu itu |
| Lari (`/activities`) | Daftar per minggu dengan bentuk rute; detail: rute besar, jarak, split, decoupling |
| Progres (`/trends`) | Pace di HR 145 sebagai hero, km vs rencana, batas long run, rekor |
| Sepatu (`/gear`) dan Arsip sepeda (`/arsip`) | Dibuka dari Progres, tidak punya tab sendiri |

## Stiker statistik (`/activities/[id]/stiker`)

Desain milik pemilik di Figma. Ada 11 stiker dengan data dan istilah yang sama
seperti Strava, font Barlow Condensed, dalam dua gaya:

- **Transparan** (default, section "Stiker transparan, angka pixel 5x7"): tanpa
  background, ukuran gambar mengikuti isi supaya angkanya tetap besar di story.
  Angka pixel 5×7 yang digambar sendiri, label dan satuan SemiBold, semuanya
  putih dengan bayangan hitam tipis. Tanggal di chip tetap Barlow Condensed
- **Hijau** (section "Stiker background hijau", 980×980): background bergaris,
  kartu kaca di tengah

Aturan keduanya:

- Data yang tidak ada (kalori, HR, rute) dihilangkan, bukan diisi nol
- KM splits lebih dari 12 baris dibagi dua kolom
- Avatar: foto yang dipilih di HP, lalu foto profil Strava, lalu tanpa avatar.
  Di gaya transparan, avatar menempati sudut rute yang kosong
- Lokasi diketik sendiri, karena API Strava tidak memberikannya
- Ganti warna gaya hijau: ekspor ulang `background.webp` dan `background-blur.webp` di `public/sticker/`

## Motif identitas

**Garis rute.** Bentuk lari digambar tanpa peta di belakangnya. App ini tidak
punya login, jadi nama jalan dan patokan lokasi sengaja tidak ditampilkan.

## Referensi

Empat gambar dari pemilik, 23 Desember 2026. Yang diambil struktur, bukan warna:

| Referensi | Yang diambil |
|---|---|
| Rencana 10K (ungu) | Progres program per minggu, bar rencana vs lari |
| PACE (monokrom) | Jarak besar dengan statistik di sampingnya, bentuk rute di daftar |
| Today / Tempo Run (lime) | Strip hari, target pace sebagai hero, urutan pemanasan–inti–pendinginan |
| Daily activity (terang) | Satu aksen oranye di permukaan netral |

## Belum diputuskan

- Stiker khusus PR: stiker statistik sudah ada, versi PR belum dibahas
- PWA: rencana pemilik, belum dibuat (butuh ikon app dan manifest)
