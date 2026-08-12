# Progress — NDOOO E-Commerce Platform

**Terakhir diupdate**: 2026-08-12
**Referensi**: [`PRD_1.md`](./PRD_1.md) · [`design_handoff_ndooo_storefront/`](./design_handoff_ndooo_storefront/) · [`design_handoff_admin_panel/`](./design_handoff_admin_panel/)

---

## Status Ringkas

| Bagian | Status | Keterangan |
|---|---|---|
| Storefront (customer-facing) UI | ✅ Selesai, **disambung ke API** | Next.js app di `storefront/`, 7 layar sesuai design handoff — katalog/PDP/cart/checkout/tracking/search semua baca-tulis ke API asli |
| Admin Panel UI | ✅ Selesai, **disambung ke API** | Next.js app di `admin/`, 12 modul — semua baca-tulis ke API asli; role switcher diganti sesi login sungguhan |
| Skema database (Bagian 3 PRD) | ✅ Selesai, **migration ter-apply** | PostgreSQL (Supabase) + Prisma di `packages/db/`, seluruh tabel Bagian 3 PRD + FTS/pg_trgm. Migration sudah di-apply ke Supabase project sungguhan dan diisi seed data — lihat §E |
| Backend inti (business logic) | ✅ Selesai | `packages/core/` — pajak, ongkir/volumetrik, inventory ledger, promo, order state machine, auth, provider Midtrans/Biteship |
| Backend API — Admin | ✅ Selesai | Route handlers Next.js di `admin/src/app/api/**`, lengkap dengan auth+RBAC+audit log. Ditambah `api/theme*` (baru, lihat §D) |
| Backend API — Storefront | ✅ Selesai | Route handlers Next.js di `storefront/src/app/api/**` — katalog, cart quote, checkout, tracking, webhook |
| Frontend disambung ke backend baru | ✅ Selesai | UI kedua app sudah `fetch()` ke API asli, bukan mock lagi — detail di §D |
| Integrasi Midtrans/Biteship sungguhan | ⚠️ Kerangka siap, kredensial belum | Provider class sudah manggil API asli begitu server_key/API key diisi di admin; sebelum itu jalan pakai Mock provider otomatis. Checkout storefront sekarang sudah memanggil endpoint ini (lihat §D) |

**Ringkasnya**: sesi sebelumnya menambahkan **database dan backend** di atas UI yang sudah ada. Sesi berikutnya **menyambungkan frontend ke backend itu** (§D) — auth admin sungguhan (bukan localStorage), semua 12 modul admin dan seluruh alur storefront (katalog → PDP → cart → checkout → tracking) sekarang baca/tulis ke API asli — **dan kemudian diverifikasi jalan sungguhan** lawan Supabase Postgres nyata (§E): migrate + seed berhasil, satu pesanan penuh berhasil ditempatkan → dibayar → status order berubah → stok ledger berkurang. Sesi ini menambahkan 3 grafik analytics di Dashboard admin, lalu menjalankan **code review menyeluruh 8-sudut-pandang** (§F) yang menemukan (dan sudah memperbaiki) satu gap yang lolos dari verifikasi sebelumnya — halaman Lacak Pesanan ternyata masih 100% mock, kelewat karena agent penulisnya kehabisan sesi — plus tiga bug/celah lain (secret sesi placeholder, refund yang bisa "confirmed" tanpa order ikut pindah status, crash 500 di kalkulasi ongkir). Sisa temuan review (bukan bug aktif, tapi risiko nyata) didokumentasikan sebagai backlog terprioritaskan di §F.2. Ini menuntaskan **Fase 0** dan sebagian besar **Fase 1** PRD (Bagian 12) dari sisi kode maupun operasional dasar — dengan catatan jujur bahwa "sudah diverifikasi" sebelumnya berarti API-nya jalan, bukan berarti tidak ada bug lain; §F.2 adalah daftar yang belum tentu ketahuan kalau tidak direview ulang.

> **Catatan penamaan brand**: Storefront pakai data sampel "NDOOO" (dari `design_handoff_ndooo_storefront/`), sedangkan Admin Panel pakai data sampel "Kalya & Co." (dari `design_handoff_admin_panel/`) — dua handoff desain terpisah dengan brand contoh berbeda. Belum disatukan karena masih tahap frontend/mock; saat backend & `StoreSetting` nyata dibangun, satu nama brand final tinggal dipakai konsisten di kedua app.

---

## Yang Sudah Dikerjakan

## A. Storefront (`storefront/`)

### 1. Setup Proyek
- Scaffold Next.js 16 (App Router) + TypeScript + Tailwind v4 di `storefront/` (lokasi: `d:\ecommerce\storefront`)
- Struktur sesuai rencana stack PRD Bagian 11 (storefront terpisah, siap masuk Turborepo nanti)

### 2. Design System — "Classical"
- Token warna, tipografi (Cormorant Garamond + Lora via `next/font/google`), radius, shadow dipetakan dari `_ds/styles.css` ke Tailwind `@theme` di `src/app/globals.css`
- Komponen dasar: `Badge`, `Plate` (placeholder foto produk bergaya matted/sepia), `StarRating`, `ProductCard`, `Container`, tombol outline (`btnPrimary`/`btnSecondary`/`btnDark`/`btnGhost`) — semua di `src/components/`

### 3. Layar yang Dibangun (7 layar sesuai handoff)

| Layar | Rute | File utama |
|---|---|---|
| Homepage | `/` | `src/app/page.tsx` |
| Category / Collection | `/collection/[new\|sale\|preorder\|all]`, `/c/[category]` | `src/components/listing-client.tsx` |
| Product Detail (PDP) | `/p/[slug]` | `src/components/pdp-client.tsx` |
| Cart | `/keranjang` | `src/app/keranjang/page.tsx` |
| Checkout | `/checkout` | `src/app/checkout/page.tsx` |
| Order Tracking | `/lacak-pesanan` | `src/components/tracking-client.tsx` |
| Search | `/cari` | `src/components/search-client.tsx` |

Plus Header (nav sticky + badge keranjang) dan Footer persist di semua halaman (kecuali footer di-skip pada Checkout, sesuai desain).

### 4. Logika Bisnis yang Direplikasi dari PRD (di sisi frontend/mock)
- **Pajak (PRD §8.3)**: urutan hitung subtotal → diskon → DPP → harga jual (÷1,11) → DPP nilai lain (×11/12) → PPN (×12%) — `src/lib/tax.ts`
- **Ongkir (PRD §9.2)**: subsidi gratis ongkir dengan batas (`SHIPPING_SUBSIDY_CAP`) — `src/lib/shipping.ts`
- **Pre-order Opsi A (PRD §10.2)**: keranjang menolak campur Ready Stock + Pre-Order, dengan banner peringatan — `src/lib/cart-context.tsx`
- **Varian PDP (PRD §5.2)**: harga/stok/gambar berubah sesuai varian dipilih; ukuran stok 0 tetap tampil tapi disabled (bukan disembunyikan)
- **Pencarian + sinonim (PRD §4)**: fallback `hodie`→`hoodie`, `sendal`→`sandal`, dll — `src/lib/products.ts`
- **Reservasi per metode bayar (PRD §3.2)**: catatan durasi (QRIS/GoPay 15 menit, VA 6 jam) ditampilkan di checkout — belum ada reservasi stok sungguhan (butuh backend)
- **JSON-LD Product schema (PRD §17.2)** untuk SEO di tiap PDP

### 5. Verifikasi
- `npm run build` — lulus, semua rute ke-generate (SSG untuk produk/kategori/koleksi)
- `npm run lint` — lulus, 0 error/warning
- Dicek visual via headless browser (desktop + mobile 375px) di semua 7 layar — cocok dengan desain, tanpa console error

## B. Admin Panel (`admin/`)

### 1. Setup Proyek
- Scaffold Next.js 16 (App Router) + TypeScript + Tailwind v4 di `admin/` (lokasi: `d:\ecommerce\admin`), deploy terpisah dari storefront sesuai PRD §7/§11
- Design system tokennya **identik** dengan storefront (file sumbernya sama persis, `design_handoff_admin_panel/design-system/` == `design_handoff_ndooo_storefront/_ds/`)

### 2. Design System — kelas komponen di-porting apa adanya
- Token di `src/app/globals.css`, sama seperti storefront, ditambah ramp `accent-2` dan `--color-muted` (didefinisikan sendiri — token ini dipakai di seluruh prototype tapi tidak pernah benar-benar dideklarasikan di `styles.css` sumbernya, jadi diturunkan dari formula `.text-muted` yang sudah ada)
- Kelas komponen (`.btn`/`.btn-primary`/`.card`/`.tag`/`.field`+`.input`/`.seg`+`.seg-opt`/`.table`/`.dialog`) di-porting langsung dari `design-system/styles.css`, dipakai langsung sebagai className (bukan dibungkus jadi komponen React terpisah) — sesuai instruksi handoff "reuse as-is"

### 3. Modul yang Dibangun (12 modul + shell sesuai handoff)

| Modul | Rute | Akses Peran |
|---|---|---|
| Dashboard | `/` | Owner, Manager, Staff |
| Produk (list + detail) | `/produk`, `/produk/[id]` | Owner, Manager |
| Kategori & Collection | `/kategori-collection` | Owner, Manager |
| Inventory | `/inventory` | Owner, Manager, Staff |
| Order (list + detail) | `/order`, `/order/[id]` | Owner, Manager, Staff |
| Promo | `/promo` | Owner, Manager |
| Pengiriman | `/pengiriman` | Owner, Manager |
| Pembayaran | `/pembayaran` | Owner saja |
| Pajak | `/pajak` | Owner saja |
| Tampilan Toko | `/tampilan-toko` | Owner, Manager |
| Pengaturan | `/pengaturan` | Owner saja |
| Laporan | `/laporan` | Owner, Manager |

Sidebar (250px, sticky) berisi brand, segmented control Owner/Manager/Staff, nav yang ter-filter otomatis sesuai peran, dan catatan status PKP — persis struktur di handoff.

### 4. Logika & Aturan PRD yang Direplikasi
- **Role gating (PRD §7.2)**: `RoleContext` (`src/lib/role-context.tsx`) + `moduleAllowedForRole()` — nav ter-filter per peran, dan navigasi langsung ke URL yang tidak diizinkan otomatis di-redirect ke Dashboard (`AdminShell`)
- **Staff tidak bisa ubah harga (PRD §7.2)**: kolom harga varian di halaman detail produk jadi read-only untuk Staff, kelas pajak juga disabled
- **NOT NULL berat/dimensi (PRD §3.1/§9.1)**: sel berat & dimensi varian tampil bold warna accent-700 dengan teks "BELUM DIISI" kalau kosong — sinyal visual bahwa produk begini akan ditolak sistem
- **Ledger stok, bukan edit langsung (PRD §3.2)**: dialog "Sesuaikan Stok" di Inventory mewajibkan alasan + qty non-nol, submit menambah baris ke riwayat pergerakan (append-only) baru stok ter-update — bukan edit field stok langsung
- **Refund manual VA/QRIS (PRD §15.2)**: kartu Refund Manual di Order Detail (hanya muncul untuk order berstatus tertentu) mewajibkan nama bank/rekening/pemilik sebelum submit; **khusus disembunyikan untuk peran Staff** sesuai rekomendasi PRD ("Owner dan Manager, bukan Staff")
- **Pajak inklusif (PRD §8.3)**: Order Detail menghitung DPP & PPN efektif 11% langsung dari `(subtotal-discount)/1.11`, dan modul Pajak menampilkan tabel contoh perhitungan yang sama persis dengan PRD
- **`is_pkp` default off (PRD §14.A)**: toggle PKP di modul Pajak default nonaktif dengan catatan "toko berjalan tanpa memungut PPN sampai flag ini dinyalakan"

### 5. Verifikasi
- `npm run build` — lulus, semua rute ke-generate (SSG untuk detail produk & order)
- `npm run lint` — lulus, 0 error/warning
- Dicek visual via headless browser di semua 12 modul + dialog stock adjustment + switching role (Owner/Manager/Staff) — nav ter-filter benar, redirect saat Staff akses URL Owner-only juga teruji bekerja, tanpa console error

## C. Database & Backend (`packages/db/`, `packages/core/`, `admin/src/app/api/**`, `storefront/src/app/api/**`)

### 1. Struktur Monorepo
- Root `package.json` dengan npm workspaces (`admin`, `storefront`, `packages/*`) — `storefront/` dan `admin/` sekarang berbagi satu `node_modules` dan dua package internal:
  - `@ndooo/db` — Prisma schema + client singleton
  - `@ndooo/core` — semua logika bisnis (framework-agnostic, tidak bergantung Next.js)
- `next.config.ts` di kedua app di-set `transpilePackages` + `turbopack.root` ke root repo — perlu, karena `admin/` dan `storefront/` masing-masing punya `.git` sendiri yang bikin Turbopack salah deteksi root project (lihat komentar di file).
- Belum full Turborepo (PRD §11 menyebut ini) — cukup npm workspaces untuk sekarang, cukup untuk berbagi tipe & DB client. Upgrade ke Turborepo (build pipeline/caching) bisa menyusul kalau dibutuhkan.

### 2. Skema Database (`packages/db/prisma/schema.prisma`)
Implementasi 1:1 dari PRD Bagian 3, termasuk seluruh "aturan wajib":
- Harga & stok di `Variant`, bukan `Product`. Uang selalu `Int` (rupiah).
- `InventoryMovement` append-only + `StockReservation` dengan TTL per metode bayar (§3.2).
- `Order`/`OrderItem` menyimpan snapshot (nama produk, label varian, harga, `tax_class`, `tax_config_json`) — tidak pernah join ke `Product`/`Variant` untuk order lama.
- `location_id` ada dari hari pertama di ledger (§3.2), meski UI multi-gudang belum dibangun.
- `RefundRequest` (§15.2), `SearchSynonym` + `SearchQueryLog` (§4), `AuditLog` (§7.2/§13) — semua eksplisit disebut PRD tapi tidak diformalkan sebagai tabel di Bagian 3, jadi ditambahkan sesuai deskripsi teks PRD di bagian lain.
- Tambahan pragmatis di luar PRD (didokumentasikan di komentar schema): `PaymentGatewayConfig`, `ShippingProviderConfig`, `ShippingCourier` (kredensial modul Pembayaran/Pengiriman disebut PRD §7.1 tapi skemanya tidak dirinci), dan `OrderItem.tax_class` (snapshot supaya invoice lama tidak berubah kalau `Product.tax_class` diedit belakangan).
- Full-text search (§4): `pg_trgm` + generated `tsvector` column dengan GIN index, ditulis manual di migration kedua (Prisma belum bisa memodelkan generated tsvector column secara native).

### 3. Migration
- **Sudah di-apply** ke Postgres Supabase sungguhan dan di-seed — lihat §E untuk detail koneksi (session pooler IPv4, `sslmode=require`) dan insiden pemulihan migrasi yang perlu diketahui sebelum menjalankan `prisma migrate` lagi di project ini.
- **Kalau perlu apply ulang di environment lain, jalankan dari root:**
  ```
  npm run db:migrate   # = prisma migrate dev — HATI-HATI, lihat §E.2 sebelum pakai kalau migration sudah pernah apply
  npm run db:seed      # isi data contoh (8 produk sama seperti mock storefront, 4 akun admin, promo DISKON10, dst.)
  ```
- Login admin hasil seed: `sari@ndooo.id` (owner), `yoga@ndooo.id` (manager), `indah@ndooo.id`/`bimo@ndooo.id` (staff) — password `Ndooo@2026` untuk semua, dicetak juga di output `db:seed`.

### 4. Logika Bisnis (`packages/core/src/`)
| File | Isi |
|---|---|
| `tax.ts` | Kalkulasi PPN per baris sesuai urutan §8.3, hormat `tax_class` (standard/luxury/exempt) & flag `is_pkp` |
| `shipping.ts` | Berat volumetrik (§9.1), subsidi gratis ongkir berbatas (§9.2) |
| `inventory.ts` | Available stock dari ledger, reservasi stok + TTL, commit reservasi jadi sale saat `paid` |
| `order-number.ts` | Format `INV/20260811/0001` |
| `promo.ts` + `checkout.ts` | Evaluasi promo (§3.5) + rakit total order (subtotal→diskon→pajak→ongkir, §8.3) |
| `order-status.ts` | State machine order (§3.3 + §15.1 pembatalan + §15.3 stock_shortfall + §15.4 retur) |
| `rbac.ts` | Role gating per modul (cerminan `admin/src/lib/nav.ts`) + staff tidak bisa ubah harga (§7.2) + refund cuma Owner/Manager (§15.2) |
| `auth.ts` | Hash password Argon2id, sesi JWT httpOnly, TOTP untuk 2FA Owner |
| `providers/payment.ts`, `providers/shipping.ts` | Interface pluggable — `MidtransSnapProvider`/`BiteshipProvider` manggil API asli, otomatis fallback ke `Mock*Provider` kalau kredensial belum diisi di admin |
| `search.ts` | FTS (`websearch_to_tsquery`) dulu, fallback trigram similarity, log semua query (§4) |

### 5. API — Admin (`admin/src/app/api/`)
Auth (`/auth/login`, `/logout`, `/me`, `/totp`), Produk & Varian, Kategori & Collection, Inventory (+ penyesuaian stok wajib alasan), Order (+ transisi status tervalidasi, input resi, refund manual), Promo, Settings (toko/pajak/gateway pembayaran + "Uji Koneksi"/aggregator kurir), Admin Users (Owner only), Audit Log, Reports (dashboard + ekspor CSV rekap PPN). Semua endpoint sensitif menulis ke `AuditLog` dan digerbang oleh role sesuai §7.2.

### 6. API — Storefront (`storefront/src/app/api/`)
`products`, `products/[slug]`, `search`, `cart/quote` (preview total tanpa membuat order), `shipping/rates`, `checkout` (reservasi stok → buat order → panggil payment provider), `orders/track` (nomor order + email, tanpa login), `webhooks/payment` (idempotent + verifikasi signature), plus `internal/release-expired-reservations` (job pelepas reservasi, dipanggil scheduler eksternal karena BullMQ/Redis belum di-setup) dan `mock-payment/[orderNumber]` (halaman dev pengganti redirect Midtrans selama kredensial sandbox belum ada).

### 7. Verifikasi
- `npx prisma validate` — lulus. Migration di-generate offline via `prisma migrate diff` (tidak butuh koneksi DB) karena kredensial Postgres belum dikonfirmasi user.
- `npm run build` di kedua app — lulus (termasuk typecheck TypeScript penuh, bukan cuma `tsc --noEmit`).
- `npm run lint` di kedua app — lulus, 0 error/warning.
- **Belum bisa diverifikasi**: query nyata ke database (butuh `DATABASE_URL` valid), maupun uji end-to-end checkout→webhook→stok berkurang.

## D. Penyambungan Frontend ke Backend (sesi ini)

Scope sesi ini: sambungkan UI kedua app (yang sebelumnya baca mock data) ke API yang sudah dibangun di bagian C. Dikerjakan lewat beberapa agent paralel per modul, dengan foundation auth admin dikerjakan duluan (modul lain bergantung padanya).

### 1. Auth Admin — sesi sungguhan menggantikan localStorage
- `admin/src/lib/role-context.tsx` — `RoleProvider` sekarang menyimpan sesi asli (`{id, email, role}`) yang diambil server-side lewat `getSession()` di `admin/src/app/layout.tsx` (bukan lagi toggle role client-side).
- `admin/src/app/login/page.tsx` — halaman login baru (email + password + kode TOTP kalau akun 2FA), manggil `POST /api/auth/login`.
- `admin/src/components/admin-shell.tsx` — role switcher segmented control dihapus, diganti tampilan "masuk sebagai {email}" + tombol Keluar; redirect otomatis ke `/login` kalau belum ada sesi (client-side, sama pola dengan redirect role-mismatch yang sudah ada sebelumnya).
- Tidak pakai `middleware.ts` — `verifySessionToken`/`ADMIN_SESSION_SECRET` datang dari `@ndooo/core` yang barrel-export-nya menyeret `@node-rs/argon2` (native addon, tidak jalan di Edge runtime Next middleware), jadi guard sesi dilakukan di server layout + client-side redirect, bukan middleware.

### 2. Storefront — seluruh alur beli tersambung ke API
- `src/lib/products.ts` — mock `PRODUCTS` array dihapus total, isinya sekarang murni fungsi normalisasi (`toCatalogProduct`, `getBadgeLabel`, dst.) di atas data dari API.
- `src/lib/catalog.ts` (baru) — akses Prisma langsung dari Server Component (homepage, collection, category, PDP) supaya tidak perlu self-fetch HTTP ke API route sendiri saat SSR; field-for-field sama dengan response API. Client component (cart, checkout, search, tracking) tetap manggil API route asli lewat `fetch()`.
- `src/lib/cart-context.tsx` — cart di-re-key total dari mock `{productId, size, color}` ke `{variantId, qty}` sesuai model `Variant` sungguhan; masih localStorage (guest cart, PRD §5.1), tapi promo code sekarang divalidasi ke `POST /api/cart/quote`, bukan tabel hardcode.
- `src/lib/use-cart-quote.ts` (baru) — hook debounce yang manggil `POST /api/cart/quote` sebagai satu-satunya sumber kebenaran subtotal/diskon/pajak/ongkir (PRD §8.3), dipakai di halaman Keranjang dan Checkout.
- PDP (`pdp-client.tsx`) — selector varian ditulis ulang generik mengikuti `ProductOption`/`ProductOptionValue` (bukan hardcode size+warna), kombinasi stok 0 tetap tampil tapi disabled (PRD §5.2).
- Checkout (`checkout/page.tsx`) — alur penuh: form alamat → `POST /api/shipping/rates` → pilih kurir → `POST /api/checkout` → redirect ke `payment.redirectUrl` atau `/mock-payment/[orderNumber]` kalau masih pakai Mock provider. Centang persetujuan ETA pre-order (PRD §10.2) sekarang wajib dan divalidasi server (`PREORDER_CONSENT_REQUIRED`).
- Search (`cari/page.tsx` + `search-client.tsx`) — debounce ke `GET /api/search`; endpoint itu sendiri diperluas (di `storefront/src/app/api/search/route.ts`, bukan di `packages/core`) supaya hasil FTS/trigram (yang aslinya cuma `{id,name,slug,rank}`) dilengkapi data produk penuh buat render `ProductCard`, plus field `synonymTarget` buat banner "menampilkan hasil untuk 'hoodie'" (PRD §4).
- Lacak pesanan (`tracking-client.tsx`) — ⚠️ **agent yang mengerjakan ini kehabisan sesi sebelum sampai sini** (lihat catatan interupsi sesi di riwayat kerja); halaman sempat tetap 100% mock (nomor order/status hardcode, submit cuma cek field nggak kosong) sampai ketahuan lewat `/code-review` dan diperbaiki di §F.1 — sekarang benar manggil `GET /api/orders/track?orderNumber=&email=`, tanpa login sesuai PRD §5.1.

### 3. Admin — 12 modul tersambung ke API
Produk (+varian), Kategori & Collection, Inventory (penyesuaian stok wajib alasan), Order (list/detail/ubah status/input resi/refund manual), Promo, Pengiriman, Pembayaran (+"Uji Koneksi"), Pajak (+toggle `is_pkp` default off, PRD §14.A), Pengaturan (info toko + akun admin + 2FA + log audit), Dashboard, Laporan (+ekspor CSV rekap PPN), Tampilan Toko — semua diganti dari import `src/lib/data.ts` ke `fetch()` API asli. Tipe response API didefinisikan lokal per modul di `src/lib/api/*.ts` (bukan di `data.ts`/`types.ts` yang lama, biar tidak konflik antar modul yang dikerjakan paralel).

Aturan yang tetap dijaga saat pindah ke data asli: Staff tidak bisa ubah harga/kelas pajak, refund manual cuma muncul untuk Owner/Manager (`canApproveRefund`), status order cuma bisa pindah sesuai state machine (`packages/core/order-status.ts`, kalau tidak server menolak dengan `INVALID_TRANSITION`), penyesuaian stok wajib alasan + qty bukan nol.

### 4. Baru dibangun — API Theme/Homepage Section (sebelumnya belum ada sama sekali)
`Theme`/`HomepageSection` sudah ada di skema (Bagian 3.6 PRD) tapi belum ada route handler-nya. Ditambahkan mengikuti konvensi route lain (`withErrorHandling`, `requireModule("theme")`, `logAdminAction`):
- `GET /api/theme` — draft Theme + sections terurut posisi.
- `PATCH /api/theme/sections` — update posisi/visibility per section (dipakai tombol naik/turun & toggle tampil di `/tampilan-toko`).
- `POST /api/theme/publish` — draft → published (PRD §6.3, tidak pernah edit production langsung).

Editor Design Tokens (warna/font/shape) di halaman yang sama **belum** disambung — belum ada PATCH untuk `tokensJson` dan belum jelas bentuk datanya dari seed; dibiarkan sebagai demo statis dengan catatan di UI.

### 5. Verifikasi
- `npm run lint` — lulus 0 error/warning di `admin/` dan `storefront/`.
- `npm run build` — lulus penuh (typecheck + generate) di kedua app.
- Jalan sungguhan lawan database live — **sudah diverifikasi**, lihat §E.

### 6. Digariskan sengaja di luar scope (bukan lupa)
- Laporan: widget "Produk Terlaris" dan ekspor CSV "Omzet per Periode"/"Produk Mati" — tidak ada endpoint agregat yang menyediakan datanya; ditandai "Belum tersedia"/"Segera Hadir" di UI, bukan dipalsukan dari data lain.
- Tampilan Toko: editor Design Tokens (lihat §D.4).
- Homepage storefront section-builder — hero/banner/testimonial masih konten statis; hanya bagian yang menampilkan *produk* (New Arrival, Best Seller) yang disambung ke `/api/products`. Merender homepage penuh dari `Theme`/`HomepageSection` (§6.2 PRD) belum dikerjakan — butuh endpoint publik storefront yang belum ada (baru API admin-nya yang dibangun di §D.4).

## E. Database Live & Verifikasi End-to-End (sesi ini, setelah §D)

Setelah `DATABASE_URL` diisi user (Supabase), migration di-apply dan seluruh alur diuji sungguhan lewat `curl` terhadap kedua dev server (bukan cuma build/typecheck).

### 1. Koneksi Supabase — dua jebakan yang perlu diketahui
- **Direct connection Supabase itu IPv6-only** (`db.<project-ref>.supabase.co`) — DNS-nya cuma punya AAAA record, tidak ada A record. Kalau jaringan/ISP tidak dukung IPv6 (umum di Indonesia), koneksi `P1001: Can't reach database server` terus meski password benar. **Solusi: pakai Session Pooler** (`aws-0-<region>.pooler.supabase.com:5432`, username `postgres.<project-ref>`), yang IPv4-compatible dan cukup untuk `prisma migrate` (beda dengan Transaction Pooler port 6543 yang tidak mendukung prepared statement/advisory lock yang dibutuhkan migrate).
- **Karakter `@` di password harus di-percent-encode jadi `%40`** dalam connection string URI — kalau tidak, parser bingung membedakan akhir userinfo vs awal host (ada dua `@` di string). Simpan `DATABASE_URL` final dengan password sudah di-encode di ketiga file `.env`/`.env.local`.
- Sempat juga macet di negosiasi SSL (`schema-engine-windows.exe` connect TCP sukses tapi hang, tidak pernah error maupun lanjut) — ditambahkan `sslmode=require&connect_timeout=15` di connection string supaya handshake eksplisit dan gagal cepat kalau macet lagi, bukan hang tanpa batas.

### 2. Insiden migrasi — hampir salah pakai command
`packages/db/package.json`'s `db:migrate` = `prisma migrate dev`, yang **mendeteksi drift** antara `schema.prisma` dan migration history lalu bisa auto-generate migration baru. Karena `schema.prisma` sengaja tidak memodelkan kolom `search_vector` (generated tsvector, ditulis manual di migration `20260811000001_search_indexes` — lihat §C.2), `migrate dev` mengira ada drift dan auto-generate migration korektif yang mencoba `ALTER COLUMN search_vector DROP DEFAULT` pada generated column — **ditolak Postgres** (`P3018`, error 42601), migrasi gagal separuh jalan (sempat men-drop index `products_search_vector_idx` sebelum error).

**Pemulihan yang dilakukan**: hapus folder migration korektif yang salah (`20260811152325_init`), buat ulang index yang sempat ke-drop lewat `prisma db execute`, tandai migration gagal itu `prisma migrate resolve --rolled-back`, verifikasi `prisma migrate status` kembali bersih ("Database schema is up to date!", cuma 2 migration asli). **Untuk ke depannya: jangan pakai `prisma migrate dev` di project ini untuk apply migration yang sudah ditulis** — pakai `prisma migrate deploy` (apply-only, tanpa drift-detection/auto-generate) supaya insiden ini tidak terulang.

### 3. Seed — berhasil
`npm run db:seed` sukses: 8 produk, 40 varian, 4 akun admin (`sari@ndooo.id` owner / `Ndooo@2026`, dst. — lihat §C.3), 1 promo (`DISKON10`), 6 kategori, 1 baris `StoreSetting` (default non-PKP sesuai PRD §14.A).

### 4. Uji end-to-end (lewat `curl`, dev server admin di :3000 & storefront di :3001)
Semua langkah di bawah dites lawan Supabase sungguhan, bukan mock:
1. `GET /` storefront → 200, `GET /api/products` → data produk asli dari DB.
2. `POST /api/auth/login` (admin, akun seed `sari@ndooo.id`) → 200, cookie sesi JWT ter-set, role `owner` benar.
3. `GET /api/reports/dashboard` (admin, pakai cookie sesi) → data asli (produk stok menipis dari seed, dll).
4. `POST /api/cart/quote` (variant asli) → subtotal benar, **`taxIdr: 0`** — mengonfirmasi default non-PKP (PRD §14.A) benar-benar berlaku end-to-end, bukan cuma di kode.
5. `POST /api/shipping/rates` → dapat opsi kurir dari provider (Mock, karena kredensial Biteship belum diisi).
6. `POST /api/checkout` → order dibuat (`INV/20260811/0001`), redirect ke `/mock-payment/...`.
7. `POST /api/dev/mock-pay` (simulasi webhook settled) → status order pindah `pending_payment → paid`, tercatat di `OrderStatusLog`.
8. **Inventory ledger**: baris baru `reason: "sale", delta: -1` muncul di `InventoryMovement` untuk varian yang dibeli, `stockOnHand` berkurang sesuai — append-only, bukan edit langsung, persis PRD §3.2.
9. `GET /api/orders/track?orderNumber=...&email=...` (tanpa login) → order + status + item tampil, sesuai PRD §5.1.
10. `PATCH /api/orders/[id]` (admin) — transisi valid `paid → processing` berhasil; transisi ilegal `processing → completed` **ditolak** (`INVALID_TRANSITION`) — state machine PRD §3.3 tegak lawan data nyata.

**Kesimpulan**: alur inti "satu pesanan nyata bisa masuk, dibayar, dan dihitung pajaknya dengan benar" (definisi selesai Fase 1, PRD §12) **terbukti jalan end-to-end**.

### 5. Bug ditemukan & diperbaiki lewat uji ini
`nextOrderNumber()` (§C.4) memformat nomor order dengan garis miring literal (`INV/20260811/0001`, sesuai contoh PRD §3.3) — tapi `MockPaymentProvider.createTransaction()` (`packages/core/src/providers/payment.ts`) membangun `redirectUrl: /mock-payment/${orderNumber}` **tanpa encode**, dan fallback URL di `storefront/src/app/checkout/page.tsx` juga sama. Karena rute `/mock-payment/[orderNumber]` cuma satu segment dinamis, order number yang mengandung `/` bikin URL-nya jadi beberapa segment sekaligus → **404**, gagal total di setiap alur checkout Mock provider (yang aktif dipakai sampai kredensial Midtrans asli diisi). Diperbaiki: keduanya sekarang `encodeURIComponent(orderNumber)` sebelum disisipkan ke path. Sudah diverifikasi ulang lewat `curl` (404 → 200) setelah fix, dan `npm run lint` tetap bersih.

## F. Code Review Menyeluruh (`/code-review`) & Perbaikan

User menjalankan `/code-review` lokal (8 agent paralel: line-by-line scan, cross-file tracer, removed-behavior audit, altitude/arsitektur, conventions, reuse/duplikasi, efficiency, simplification) atas full diff kedua app (~27.500 baris, 127 file — praktis seluruh codebase, karena `admin/` dan `storefront/` masing-masing baru 1 commit). Temuan lengkap ada di riwayat sesi; ringkasannya di bawah, dipisah antara **yang sudah diperbaiki sesi ini** dan **backlog yang didokumentasikan tapi belum disentuh**.

### 1. Diperbaiki sesi ini (diverifikasi ulang lewat `curl` lawan Supabase live)

- **`storefront/src/components/tracking-client.tsx` benar-benar 100% mock** — ini yang paling serius: halaman Lacak Pesanan tidak pernah memanggil `/api/orders/track` sama sekali (padahal endpoint-nya sudah ada dan sudah lulus tes di §E.4 poin 9 — tapi itu tes API langsung lewat `curl`, bukan lewat UI-nya). Submit form cuma cek dua field nggak kosong lalu menampilkan order palsu hardcode (`INV/20260811/0142`, status "Dikirim", resi `JNE0298471123`) — nomor order/email **apa pun** diterima. Gap ini kelewat karena agent yang menulis halaman ini kehabisan sesi (lihat interupsi sesi di riwayat), dan verifikasi saya sebelumnya cuma nge-test API-nya langsung, bukan komponennya. **Diperbaiki**: sekarang fetch `GET /api/orders/track`, render status asli (termasuk cabang non-happy-path: `cancelled`/`refunded`/`stock_shortfall`/`waiting_stock`), item/resi/alamat/total dari data sungguhan, pesan error yang jelas kalau order/email nggak cocok.
- **`ADMIN_SESSION_SECRET`/`INTERNAL_JOB_SECRET` masih literal placeholder** (`"change-me-to-a-long-random-string"`) di `.env.local` kedua app — bukan cuma fallback dev yang nggak kepake, tapi benar-benar dipakai buat nandatangani JWT sesi admin & mengotorisasi job internal di instance yang lagi jalan. Siapa pun yang baca kode ini (open source-style) bisa forge cookie sesi admin `role: owner` yang valid. **Diperbaiki**: digenerate random 48-byte base64url per secret, diisi ke `admin/.env.local` dan `storefront/.env.local`.
- **`admin/src/app/api/orders/[id]/refund/route.ts` — refund bisa "confirmed" padahal order gagal pindah status** — kode lama update `RefundRequest.status = "confirmed"` duluan, baru SETELAH itu cek `canTransitionOrderStatus(order.status, "refunded")`; kalau order-nya nggak dalam status yang bisa pindah ke `refunded` (mis. masih `processing`), pengecekan gagal **secara diam-diam** — nggak ada error, refund tetap ke-mark "confirmed", order tetap di status lama, jadi dua record saling nggak konsisten tanpa jejak audit yang jelas. **Diperbaiki**: validasi transisi dipindah SEBELUM nulis apa pun, dibungkus `$transaction` biar refund+order+status-log berubah atomik. **Diuji dua arah**: order di `processing` → confirm refund ditolak `400 INVALID_TRANSITION`, refund tetap `transferred` (bukan kepaksa "confirmed"); order dipindah ke `shipped` dulu → confirm refund berhasil, order jadi `refunded` & refund jadi `confirmed` bareng.
- **`storefront/src/app/api/shipping/rates/route.ts` — crash 500 kalau `variantId` nggak valid** — beda dengan `/api/cart/quote` & `/api/checkout` yang sama-sama validasi "semua variant ketemu" dan balas `404`, route ini langsung `variants.find(...)!` tanpa guard (dan nggak filter `isActive: true`), jadi variant yang nggak ada/nggak aktif bikin `TypeError` mentah ketangkep `withErrorHandling` sebagai `500 INTERNAL_ERROR`. **Diperbaiki**: filter `isActive: true` + guard jumlah sama seperti dua route lain, balas `404 SOME_VARIANTS_NOT_FOUND` konsisten.

Keempatnya sudah lulus `npm run lint` + `npm run build` (kedua app, 0 error) dan diverifikasi ulang lewat `curl` langsung ke dev server (bukan cuma baca kode) setelah fix.

### 2. Backlog — didokumentasikan, belum dikerjakan (urutan kasar berdasar risiko)

**Keamanan/korektnes:**
- Sesi admin nggak dicek ulang ke DB tiap request — men-nonaktifkan/demote admin lewat `DELETE`/`PATCH /api/admin-users/[id]` nggak langsung mencabut cookie sesi yang sudah beredar (JWT tetap valid sampai `maxAge` 12 jam habis). Perlu keputusan desain: query DB tiap request (lebih aman, lebih lambat) vs. daftar token yang dicabut (butuh state tambahan).
- `POST /api/admin-users` bikin akun `role: owner` baru tanpa `totpSecret` — kontradiksi comment "Owner wajib 2FA (§7.2)" di `login/route.ts`; owner baru bisa login cuma pakai password sampai dia setup 2FA sendiri (nggak dipaksa).
- `/api/dev/mock-pay` cuma dijaga `NODE_ENV !== "production"` — kalau staging kebetulan jalan dengan `NODE_ENV=development`/`test` tapi bisa diakses publik, siapa pun yang tahu/nebak nomor order bisa "bayar"-kan order orang lain.
- `/api/internal/release-expired-reservations` pakai `!==` biasa buat bandingin secret (bukan constant-time), dan nggak ada rate limit.
- Race kondisi pada `usageLimitTotal`/`usageLimitPerCustomer` promo — cek jumlah redemption dan insert redemption baru nggak satu transaction/lock, dua checkout bersamaan bisa sama-sama lolos buat promo sekali-pakai.
- `POST /api/checkout` diam-diam skip diskon kalau `resolvePromoForCart` balikin `null` (mis. promo dihapus di antara quote terakhir dan klik bayar) — beda dengan `/api/cart/quote` yang balas `404 PROMO_NOT_FOUND`; pembeli kena harga penuh tanpa pemberitahuan padahal ringkasan sebelumnya nunjukkin diskon.
- `preorderEtaDate` order diambil dari varian PO **pertama** yang ketemu (`variants.find(...)`, tanpa `orderBy`), bukan ETA terjauh — order dengan >1 produk PO beda ETA bisa nyimpen ETA yang lebih awal dari yang sebenarnya.
- Nggak ada security header (CSP, `X-Frame-Options`, HSTS, dst.) di `next.config.ts` atau `middleware.ts` manapun.

**Duplikasi/reuse:**
- Dua implementasi `ApiRequestError`+`apiFetch` yang identik (`admin/src/lib/api/client.ts` vs `http.ts`) — 5 halaman pakai satu, 3 halaman pakai yang lain.
- Mapping produk→JSON di-copy-paste 3× di storefront (`lib/catalog.ts`, `api/products/route.ts`, `api/search/route.ts`) — field baru harus diedit di tiga tempat, nggak ada compiler check kalau lupa satu.
- Cast `ctx as { params: Promise<{id:string}> }` di-copy 17× di 9 file route admin — belum ada helper `getRouteId(ctx)` terpusat.
- Logika clamp pagination (`Math.max(1, Number(...))`) di-copy 3× (`orders`, `products`, `audit-logs`) — dan ketiganya nggak validasi `NaN` (`?page=abc` bisa lolos jadi `NaN`).

**Efficiency:**
- Beberapa `await` berurutan yang independen di `checkout/route.ts` & `cart/quote/route.ts` (bisa `Promise.all`), termasuk reservasi stok per-item yang sekuensial (sampai 3× N round-trip DB per checkout).
- `CartProvider`'s context `value` nggak di-`useMemo`, bikin semua consumer re-render tiap perubahan state kecil.

**Simplification/dead code:**
- `storefront/src/lib/tax.ts` (`computeTax`) — nggak pernah diimport di mana pun; kalkulasi pajak asli ada di `packages/core` lewat `/api/cart/quote`.
- `storefront/src/lib/shipping.ts` — `SHIPPING_METHODS`/`SHIPPING_SUBSIDY_CAP`/dst. nggak dipakai lagi (ongkir asli dari `/api/shipping/rates`), cuma `PAYMENT_METHODS` yang masih relevan.
- `cart-context.tsx`'s `promoDiscountIdr` nggak pernah dibaca (checkout/keranjang pakai `useCartQuote().totals.discountIdr`) — berisiko jadi sumber angka yang beda kalau ada yang mulai makai.
- `order-detail-client.tsx`'s `refresh()` reset **semua** form draft (termasuk yang lagi diketik admin) tiap kali ada aksi nggak terkait (simpan catatan, ubah status) — bisa menghapus input yang belum disubmit.

**Altitude/arsitektur:**
- Dua implementasi RBAC independen (`packages/core/rbac.ts` vs `admin/src/lib/nav.ts`) yang harus dijaga manual tetap sinkron (comment-nya sendiri mengakui ini).
- `admin/src/app/api/audit-logs/route.ts` cek role manual (`session.role !== "owner"`) alih-alih `requireModule(...)` seperti 33 route admin lainnya.
- `getPaymentProvider()` hardcode `where: { provider: "midtrans" }` padahal skema `PaymentGatewayConfig` didesain multi-provider (`"midtrans" | "xendit"`) dan admin API-nya sudah terima provider apa saja.

**Infra:**
- `package-lock.json` terhapus di kedua app, dan `package-lock.json` root (yang sekarang beneran dipakai npm workspaces) nggak tercatat di git manapun karena `d:\ecommerce` bukan git repo.

---

## Yang BELUM Dikerjakan

Mengacu ke Fase PRD (Bagian 12):

### Fase 0 — Fondasi
- [x] Skema database PostgreSQL sungguhan (Bagian 3 PRD) — `packages/db/prisma/schema.prisma`, migration **sudah di-apply** ke Supabase + di-seed dan diverifikasi jalan (§E)
- [x] Monorepo (npm workspaces, shared `@ndooo/db`/`@ndooo/core`) — belum full Turborepo, lihat catatan di bagian C.1
- [x] Autentikasi admin sungguhan + sesi (JWT httpOnly, Argon2id, TOTP) — API + UI (`RoleProvider`, halaman `/login`) sudah sesi asli, bukan localStorage lagi (§D.1)
- [ ] Upload gambar (Cloudflare R2) — slot gambar di storefront & admin masih placeholder
- [ ] CI/CD

### Fase 1 — MVP
- [x] Storefront: katalog, PDP, cart, checkout — **UI + tersambung API** (§D.2)
- [x] Admin: produk & varian, kategori/collection, inventory, order, peran — **UI + tersambung API** (§D.3)
- [x] Backend order/inventory ledger nyata — API + ledger append-only + reservasi TTL di `packages/core`/API, **dan sekarang dipakai frontend kedua app** (§D.2/§D.3)
- [x] Kerangka integrasi Midtrans Snap & Biteship — provider class manggil API asli begitu kredensial diisi di admin (`/api/settings/payment-gateway`, `/api/settings/shipping-provider`), fallback ke Mock provider kalau belum. UI checkout storefront sekarang memanggil `/api/shipping/rates` + `/api/checkout` (§D.2). **Masih belum ada kredensial sandbox asli untuk dites end-to-end sungguhan.**
- [x] Modul pajak sungguhan — kalkulasi + flag `is_pkp` satu sumber (`StoreSetting.tax_settings_json` di DB); UI admin (Pajak) dan storefront (checkout, lewat `/api/cart/quote`) sekarang baca dari sini.
- [ ] Email transaksional
- [x] Guest checkout sungguhan — `POST /api/checkout` reservasi stok → buat `Order`+`OrderItem` → panggil payment provider, **dan form checkout storefront sekarang memanggil endpoint ini** (§D.2).
- [x] Reservasi stok dengan TTL per metode bayar — `packages/core/inventory.ts`, dipanggil di `/api/checkout`, dilepas otomatis di webhook + job `/api/internal/release-expired-reservations`
- [x] Audit log sungguhan — semua endpoint admin yang sensitif (harga, stok, pajak, status order, refund) menulis ke tabel `AuditLog`; UI admin (Pengaturan) sekarang menampilkan log ini sebagai tabel nyata, bukan pill statis (§D.3).

### Fase 2+ (sebagian besar belum disentuh)
- [ ] Akun pelanggan, wishlist, review terverifikasi (tabel `Customer`/`Review` sudah ada di skema, tapi login pelanggan & UI-nya belum dibangun)
- [ ] Homepage section builder — API admin (`GET/PATCH/POST /api/theme*`) dan UI admin `/tampilan-toko` sudah tersambung (baru dibangun sesi ini, §D.4), **tapi storefront belum merender homepage dari sana** — belum ada endpoint publik storefront untuk `Theme`/`HomepageSection`, dan editor Design Tokens di admin masih demo statis.
- [x] Promo engine sungguhan — tabel `Promotion`/`PromotionRedemption` + evaluasi lengkap (`packages/core/promo.ts`), dipanggil di `/api/cart/quote` & `/api/checkout`, seed berisi `DISKON10`. UI admin (modul Promo) dan storefront (kode promo di keranjang) sekarang sudah pakai API ini, bukan hardcode lagi.
- [x] Retur & refund — `RefundRequest` state machine (`requested→approved→transferred→confirmed/rejected`) di `/api/orders/[id]/refund`, gated Owner/Manager. UI admin (Order Detail) sekarang tersambung ke endpoint ini.
- [ ] Notifikasi WhatsApp

---

## Catatan Teknis Penting

**Storefront & Admin — status setelah frontend disambung ke backend (§D):**
- UI kedua app sudah `fetch()` ke API asli. `src/lib/products.ts` (storefront) sekarang cuma helper normalisasi, bukan sumber data. `src/lib/data.ts` (admin) sudah tidak dipakai modul manapun lagi — **belum dihapus** (masih ada file-nya, tinggal exports yang mubazir) karena beberapa pekerjaan wiring berjalan paralel lewat agent terpisah dan sengaja dibiarkan tidak saling utak-atik file bersama; aman dihapus kalau mau beres-beres, tapi belum divalidasi tidak ada import tersisa ke situ.
- **Cart storefront masih localStorage** (sesuai desain guest cart PRD §5.1), tapi sekarang di-key oleh `variantId` sungguhan dan preview total lewat `POST /api/cart/quote`, bukan lagi ngitung pajak/promo sendiri di client.
- **Role switcher admin sudah diganti** sesi asli dari cookie `/api/auth/login` (§D.1) — bukan localStorage lagi.
- Struktur rute storefront sudah mengikuti PRD §17.1 (`/p/[slug]`, `/c/[slug]`, `/cari`) — tidak ada migrasi URL yang dibutuhkan saat disambung ke API.
- `admin/src/lib/role-context.tsx` sengaja tidak pakai Next.js `middleware.ts` untuk guard sesi — lihat alasan (native addon Argon2 tidak jalan di Edge runtime) di §D.1.

**Database & Backend:**
- **Migration sudah di-apply** ke Supabase dan diverifikasi (§E) — DB-nya Postgres 15/16 Supabase, diakses lewat Session Pooler (bukan direct connection — lihat §E.1 kenapa). Kalau ganti provider Postgres lain, cek dulu apakah host-nya IPv4-reachable sebelum debug hal lain.
- Reservasi stok `reserveStock()` per baris item dipanggil sekuensial, bukan dalam satu transaction DB terkunci (`SELECT ... FOR UPDATE`) — cukup untuk MVP/trafik rendah, tapi ada window race condition kecil di trafik tinggi bersamaan. Catatan ini juga relevan untuk audit keamanan/concurrency berikutnya.
- Belum ada BullMQ/Redis (PRD §11 menyebutnya) — pelepasan reservasi kedaluwarsa lewat endpoint `/api/internal/release-expired-reservations` yang perlu dipanggil scheduler eksternal (cron OS atau Vercel Cron), bukan job queue asli.
- `admin/` dan `storefront/` masing-masing masih punya `.git` sendiri (bukan satu repo git di root) — kalau nanti mau disatukan jadi satu repo, `turbopack.root`/`outputFileTracingRoot` yang ditambahkan di `next.config.ts` sudah menangani resolusi monorepo terlepas dari struktur git-nya.

---

## Rekomendasi Langkah Berikutnya

1. ~~Isi `DATABASE_URL`, migrate, seed~~ — **selesai**, lihat §E.
2. ~~`/code-review` menyeluruh + perbaiki temuan kritis~~ — **selesai**, lihat §F.1 (tracking-client.tsx yang ternyata masih mock, secret sesi placeholder, bug refund silent-no-op, crash 500 di shipping/rates — semua diperbaiki & diverifikasi live).
3. **Kerjakan backlog §F.2**, urut risiko — mulai dari bagian "Keamanan/korektnes" (terutama: sesi admin nggak dicek ulang ke DB saat deaktivasi, owner baru bisa dibuat tanpa 2FA, checkout diam-diam skip diskon kalau promo hilang antara quote & bayar) sebelum masuk ke item duplikasi/efficiency/simplification yang risikonya lebih rendah.
4. **Uji lewat browser sungguhan** (bukan cuma `curl`) — belum pernah dibuka manual di browser: klik-klik UI admin (semua 12 modul) dan storefront (7 layar), termasuk re-test alur Lacak Pesanan yang baru diperbaiki di §F.1.
5. Daftar sandbox Midtrans & Biteship, isi kredensial lewat modul Pembayaran/Pengiriman admin, uji "Uji Koneksi" dan alur checkout beneran lewat gateway (bukan Mock provider lagi).
6. Rapikan sisa mock yang sudah tidak dipakai: hapus/kosongkan `admin/src/lib/data.ts` kalau sudah dipastikan tidak ada import tersisa (lihat catatan di §Catatan Teknis Penting).
7. Ganti `db:migrate` (script `prisma migrate dev`) jadi `prisma migrate deploy` untuk apply-only di project ini, atau model-kan `search_vector` dengan cara yang tidak memicu drift-detection — supaya insiden §E.2 tidak terulang saat migration berikutnya ditulis.
8. Homepage storefront: bangun endpoint publik `GET /api/homepage` (baca Theme yang `published` + sections-nya) dan render section-based sesuai PRD §6.2 — API admin-nya (`/api/theme*`) sudah ada dari §D.4, tinggal sisi baca publiknya.
9. Upload gambar (Cloudflare R2) — `ProductImage.storage_key` sudah ada di skema, tinggal diisi hasil upload asli, bukan `placeholder/*.jpg` dari seed.
10. Email transaksional (Resend/SES) dan job queue (BullMQ/Redis) untuk reservasi expiry, webhook retry, dsb.
