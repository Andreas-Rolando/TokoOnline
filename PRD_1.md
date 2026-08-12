# PRD — Platform E-Commerce Single-Brand

**Versi**: 3.1
**Tanggal**: Agustus 2026
**Status**: Semua keputusan terkunci — siap masuk Fase 0

---

## 0. Keputusan Terkunci

| # | Keputusan | Pilihan | Dampak utama |
|---|---|---|---|
| — | Model platform | Single-brand, satu toko | Tanpa escrow, komisi, izin PJP, seller onboarding |
| — | Kontrol branding | Satu brand, diatur owner | Theme settings, bukan theming engine multi-tenant |
| — | Alur dana | Langsung ke rekening merchant | Cukup gateway berlisensi |
| 1 | Jumlah SKU | < 5.000 | PostgreSQL FTS + pg_trgm. Tidak butuh search engine terpisah |
| 2 | Gudang | 1 sekarang, multi nanti | **Skema disiapkan sekarang, UI ditunda** |
| 3 | COD | Tidak ada, online only | Menghapus rekonsiliasi dana talangan kurir |
| 4 | PPN | Kena | Modul pajak masuk Fase 1 — lihat Bagian 8 |
| 5 | Jangkauan kirim | Seluruh Indonesia | Berat volumetrik jadi kritis — lihat Bagian 9 |
| 6 | Akun staf | Butuh | Naik dari Fase 3 ke Fase 1 |
| 7 | Pre-Order | Ya | **Penambahan scope terbesar — lihat Bagian 10** |

Dua jawaban lu menambah scope (PPN, PO), satu mengurangi (tanpa COD), sisanya netral. Bersih-bersih: **MVP bergeser dari ~3 bulan ke ~3,5–4 bulan.**

---

## 1. Ringkasan Produk

Toko online satu brand, dua aplikasi:

1. **Storefront** — situs publik, SEO-friendly, mobile-first
2. **Admin Panel** — kelola katalog, stok, order, promo, kurir, pajak, dan tampilan storefront

Deploy terpisah, berbagi database dan definisi tipe.

---

## 2. Struktur Navigasi

Level "toko" dari brief awal adalah pola marketplace dan tidak ada di model single-brand. Digantikan oleh:

```
Homepage
├── Collection  — kurasi jualan ("New Arrival", "Sale", "Pre-Order")
├── Category    — taksonomi katalog, hierarkis (Pria > Atasan > Kemeja)
└── Product Detail Page
    └── Variant (SKU) ← harga & stok hidup di sini
```

**Collection ≠ Category.** Category itu struktur katalog yang stabil. Collection itu alat merchandising yang berubah-ubah, bisa manual atau berbasis rule (`price < 100000 AND stock > 0`). Satu produk boleh masuk banyak collection, tapi satu category utama.

---

## 3. Data Model

Ini fondasi. Salah di sini = migrasi menyakitkan.

### 3.1 Katalog

```
Category
  id, parent_id (nullable), name, slug, position, is_active

Product
  id, name, slug, description_html, category_id,
  status (draft | active | archived),
  tax_class (standard | luxury | exempt),  -- default standard, lihat Bagian 8
  seo_title, seo_description,
  created_at, updated_at

ProductOption                          -- sumbu varian
  id, product_id, name ("Ukuran"), position

ProductOptionValue
  id, option_id, value ("L"), position

Variant                                -- SKU. HARGA & STOK ADA DI SINI
  id, product_id, sku (unique),
  price_idr (integer), compare_at_price_idr (nullable),
  cost_idr (nullable),
  weight_grams (integer, NOT NULL),
  length_cm, width_cm, height_cm,      -- NOT NULL, lihat Bagian 9
  barcode (nullable),
  is_preorder (default false),         -- lihat Bagian 10
  preorder_eta_date (nullable),
  preorder_quota (nullable),
  is_default, is_active

VariantOptionValue
  variant_id, option_value_id

ProductImage
  id, product_id, variant_id (nullable), storage_key, alt, position

Collection
  id, name, slug, type (manual | rule), rule_json (nullable), position

CollectionProduct
  collection_id, product_id, position
```

**Aturan wajib:**

- **Harga dan stok tidak pernah ada di `Product`.** Selalu di `Variant`. Produk tanpa varian tetap punya satu varian default. Retrofit product-level → variant-level menyeret order lama, stok, dan seluruh laporan historis.
- **Uang disimpan sebagai INTEGER rupiah.** Jangan float, jangan decimal. `price_idr = 150000` artinya Rp 150.000.
- **Semua timestamp UTC**, ditampilkan `Asia/Jakarta`.
- **`weight_grams` dan dimensi wajib diisi.** Bukan opsional. Lihat Bagian 9.

### 3.2 Inventory — Ledger + Multi-Lokasi

Stok **tidak pernah di-UPDATE langsung.** Stok adalah hasil penjumlahan ledger.

```
Location                               -- disiapkan sekarang, dipakai nanti
  id, code, name, address_json,
  is_default, is_active, is_sellable

InventoryMovement                      -- append-only
  id, variant_id, location_id,         -- ← location_id ADA DARI HARI PERTAMA
  delta (integer, bisa negatif),
  reason (restock | sale | return | adjustment | damage | correction | transfer),
  reference_type, reference_id,
  note, actor_user_id, created_at

StockReservation
  id, variant_id, location_id, qty, cart_id, expires_at, released_at
```

**Ini implementasi jawaban #2.** Kolom `location_id` ada dari awal dan diisi dengan satu lokasi default. UI multi-gudang tidak dibangun sekarang. Biayanya hari ini: hampir nol. Biayanya kalau ditunda: migrasi yang menyentuh setiap baris stok, setiap laporan, dan setiap logika fulfillment.

Yang **belum** diputuskan dan boleh ditunda ke Fase 4: lokasi mana yang memenuhi sebuah order, apakah storefront menampilkan stok agregat atau per lokasi, dan apakah satu order boleh dipecah lintas gudang. Ketiganya butuh skema di atas, bukan sebaliknya.

**Available stock** = `SUM(movements.delta)` − `SUM(reservasi aktif belum expired)`.

Simpan kolom cache `variant.stock_on_hand` untuk performa, di-update lewat job. Kalau cache dan ledger berbeda, **ledger yang menang**.

**Kenapa reservasi penting:** dua orang klik checkout untuk stok terakhir di detik yang sama. Tanpa reservasi, dua-duanya bayar, satu kecewa.

**Durasi reservasi mengikuti metode pembayaran, bukan angka tetap.** Ini koreksi dari versi sebelumnya dokumen ini, yang menetapkan 15 menit untuk semua metode — itu salah. Pembeli Virtual Account sering menerima nomor VA lalu membayar di ATM keesokan harinya. Reservasi 15 menit membuat stok mereka lepas sebelum sempat bayar, lalu pembayaran masuk untuk barang yang sudah terjual.

| Metode | Kedaluwarsa pembayaran | TTL reservasi |
|---|---|---|
| QRIS, GoPay, ShopeePay | 15 menit | 15 menit |
| Kartu kredit | Langsung | 5 menit |
| Virtual Account | **Set ke 6 jam**, jangan 24 jam | 6 jam |

TTL reservasi harus **sama persis** dengan kedaluwarsa pembayaran yang dikirim ke gateway. Kalau tidak sinkron, salah satu dari dua kegagalan pasti terjadi: stok lepas sebelum pembayaran ditutup (oversell), atau stok tertahan setelah pembayaran hangus (stok hantu).

**Kompromi VA:** default Midtrans 24 jam terlalu lama — satu pembeli yang tidak serius mengunci stok sehari penuh. Set 6 jam. Cukup untuk pembeli yang niat, cukup pendek untuk melindungi stok barang laris. Kalau produk lu stoknya melimpah, 24 jam tidak masalah — ini keputusan per-toko, jadi jadikan konfigurasi, bukan konstanta.

Reservasi dilepas otomatis lewat job saat `expires_at` lewat, dan **saat webhook `expire`/`cancel` masuk** — jangan hanya mengandalkan job.

### 3.3 Order

```
Customer
  id, email, phone, password_hash (nullable), email_verified_at,
  npwp (nullable)                      -- untuk pembeli badan usaha

Order
  id, order_number (INV/20260811/0001),
  customer_id (nullable — guest checkout),
  email, phone,
  status,
  fulfillment_type (ready | preorder | mixed),
  subtotal_idr, discount_idr, shipping_idr,
  tax_idr, grand_total_idr,
  tax_config_json,                     -- SNAPSHOT, lihat Bagian 8
  shipping_address_json,               -- SNAPSHOT
  preorder_eta_date (nullable),
  placed_at, updated_at

OrderItem
  id, order_id, variant_id, location_id,
  product_name, variant_label, sku,    -- SNAPSHOT
  unit_price_idr, qty, line_total_idr,
  line_discount_idr, line_tax_idr,
  is_preorder

OrderStatusLog
  id, order_id, from_status, to_status, actor_user_id, note, created_at
```

**Aturan wajib:** `OrderItem` menyimpan snapshot nama produk, label varian, harga, dan pajak saat transaksi. Jangan pernah join ke `Product`/`Variant` untuk menampilkan order lama. Kalau harga naik, tarif pajak berubah, atau produk dihapus, invoice historis harus tetap menunjukkan angka aslinya. Sama untuk alamat.

**Order status machine (tanpa COD, dengan PO):**

```
pending_payment ──▶ paid ──┬──▶ processing ──▶ shipped ──▶ delivered ──▶ completed
      │                    │         │             │
      │                    └──▶ waiting_stock ─────┘        (jalur pre-order)
      ▼                              │
   expired                           ▼
                                 cancelled ──▶ refunded
```

Transisi hanya maju sesuai panah. Setiap perubahan masuk `OrderStatusLog`.

### 3.4 Payment & Shipping

```
Payment
  id, order_id, gateway, gateway_reference (unique),
  method (qris | va_bca | va_bni | gopay | shopeepay | cc | ...),
  amount_idr, status (pending | settled | failed | expired | refunded),
  paid_at, raw_payload_json

Shipment
  id, order_id, courier_code, service_code, service_name,
  tracking_number, cost_idr,
  actual_weight_grams, volumetric_weight_grams, chargeable_weight_grams,
  status, shipped_at, delivered_at, raw_tracking_json
```

**Webhook payment harus idempotent.** Gateway mengirim notifikasi yang sama berkali-kali. Simpan `gateway_reference` unik, abaikan duplikat, verifikasi signature setiap kali. **Jangan pernah percaya status pembayaran dari redirect browser** — hanya webhook server-to-server yang sah.

### 3.5 Promo

```
Promotion
  id, name, code (nullable — null berarti otomatis),
  type (percentage | fixed_amount | free_shipping),
  value,
  applies_to (all | category | product | collection),
  applies_to_ids_json,
  min_subtotal_idr,
  max_discount_idr,                    -- WAJIB untuk tipe percentage
  max_shipping_subsidy_idr,            -- WAJIB untuk free_shipping, lihat Bagian 9
  excludes_preorder (default true),    -- lihat Bagian 10
  starts_at, ends_at,
  usage_limit_total, usage_limit_per_customer,
  is_stackable, is_active

PromotionRedemption
  id, promotion_id, order_id, customer_id (nullable), discount_idr, created_at
```

`max_discount_idr` wajib untuk diskon persentase. Tanpa itu, "diskon 50%" pada order Rp 20 juta memotong Rp 10 juta.

### 3.6 Tampilan & Pengaturan

```
StoreSetting                           -- satu baris
  store_name, logo_key, favicon_key,
  contact_email, contact_phone, whatsapp,
  address, social_links_json,
  policies_json,
  tax_settings_json                    -- lihat Bagian 8

Theme
  id, status (draft | published), tokens_json, published_at

HomepageSection
  id, theme_id, type, position, config_json, is_visible
```

### 3.7 Akun & Review

```
AdminUser
  id, email, password_hash, role, is_active,
  totp_secret (nullable), last_login_at

AuditLog
  id, actor_user_id, action, entity_type, entity_id,
  before_json, after_json, ip_address, created_at

Review
  id, product_id, order_item_id (WAJIB), customer_id,
  rating (1-5), body, status (pending | approved | rejected), created_at
```

Review wajib terikat `order_item_id`. Tanpa itu, kolom review jadi tempat spam dalam hitungan minggu.

---

## 4. Pencarian

Katalog di bawah 5.000 SKU, jadi **PostgreSQL full-text search sudah cukup.** Tidak perlu Meilisearch/Typesense — itu satu layanan tambahan untuk di-deploy, di-monitor, dan disinkronkan, tanpa manfaat nyata di skala ini.

Tapi FTS saja tidak cukup untuk e-commerce Indonesia. Tambahkan:

**Ekstensi `pg_trgm` untuk toleransi typo.** FTS bawaan tidak punya fuzzy matching. Pembeli mengetik "sepati", "adidass", "hodie" — tanpa trigram similarity, hasilnya nol dan mereka pergi. Kombinasikan: FTS untuk ranking utama, trigram sebagai fallback saat FTS kosong.

**Tabel sinonim manual.** Ini murah dan dampaknya besar:

```
SearchSynonym
  id, term, maps_to, is_active
```

Contoh yang wajib ada sejak awal: `hp` → `handphone`, `kaos` → `t-shirt`, `celana pendek` → `short`, `sendal` → `sandal`, `hodie` → `hoodie`. Isi ini dari log pencarian yang menghasilkan nol hasil.

**Catat semua query pencarian**, terutama yang nihil hasil. Itu daftar belanja produk gratis dan input untuk tabel sinonim.

---

## 5. Storefront

### 5.1 Halaman

| Halaman | Rendering | Catatan |
|---|---|---|
| Homepage | ISR | Section-based, dirakit dari admin |
| Category / Collection | ISR + client filter | Filter: harga, varian, ketersediaan, pre-order |
| Product Detail | ISR | Galeri, pemilih varian, stok/ETA, qty, review |
| Cart | Client | localStorage (guest) / DB (login) |
| Checkout | Server | Alamat → ongkir → bayar → konfirmasi |
| Order tracking | Server | Akses lewat nomor order + email, tanpa login |
| Search | Server | FTS + pg_trgm |
| Halaman statis | Static | Tentang, kontak, kebijakan retur & privasi |

### 5.2 Perilaku Varian di PDP

Saat pengguna memilih kombinasi varian:
- Harga berubah ke harga varian tersebut
- Stok berubah ke stok varian tersebut
- Gambar utama lompat ke gambar varian (kalau ada)
- Kalau varian pre-order, badge dan estimasi kirim muncul
- Kombinasi stok 0 tetap ditampilkan tapi disabled — **jangan disembunyikan**, itu bikin pengguna bingung kenapa opsi menghilang

### 5.3 Prinsip Desain

- **Mobile-first.** 70–80% traffic e-commerce Indonesia dari mobile. Desain di 375px dulu.
- **PDP adalah halaman terpenting.** Harga, stok, dan tombol beli terlihat tanpa scroll di mobile.
- **Gambar dioptimasi otomatis.** WebP/AVIF, lazy load, ukuran responsif, placeholder blur. Foto produk mentah bisa 5MB — itu membunuh konversi di jaringan seluler.
- Target LCP < 2,5 detik di 4G.

---

## 6. Sistem Branding

Karena cuma ada satu brand, ini **theme settings**, bukan theming engine. Jauh lebih sederhana.

### 6.1 Design Tokens

Disimpan JSON, di-inject sebagai CSS custom properties saat SSR:

```
Warna     : primary, primary-foreground, secondary, accent,
            background, surface, text, muted, border, success, danger
Tipografi : font-heading, font-body (daftar kurasi ~12 font), skala ukuran
Bentuk    : radius (sharp | soft | rounded), shadow (flat | subtle | elevated)
Layout    : lebar container, kerapatan spacing
```

Batasi ke daftar kurasi. Color picker bebas + font bebas = situs jelek dan tidak konsisten.

**Jangan bangun preset tema.** Ini koreksi dari versi sebelumnya dokumen ini, yang menyarankan 4–6 preset. Preset masuk akal di model Shopify, di mana ribuan merchant berbeda butuh titik awal berbeda. Lu punya **satu** brand yang akan memilih satu tampilan dan memakainya bertahun-tahun. Membangun enam preset berarti enam kali permukaan desain dan QA untuk lima tampilan yang tidak akan pernah dipakai.

Yang dibangun: **sistem token-nya** (supaya warna, font, dan radius bisa diubah lewat admin tanpa menyentuh kode) dan **satu tema yang didesain dengan benar — tema lu.** Kalau suatu saat ingin ganti suasana untuk kampanye, token-nya sudah ada.

### 6.2 Homepage Section Builder

Blok berurutan yang bisa di-drag:

| Section | Konfigurasi |
|---|---|
| Hero | Gambar/video, judul, subjudul, CTA |
| Banner Grid | 2–4 banner + link |
| Featured Collection | Pilih collection, jumlah item, grid/carousel |
| Product Carousel | Manual, atau otomatis (terbaru/terlaris) |
| Rich Text | WYSIWYG untuk cerita brand |
| Image + Text | Gambar kiri/kanan + teks |
| Testimonial | Kutipan + nama + foto |
| Newsletter | Form langganan |

### 6.3 Draft & Publish

Tema punya status `draft` dan `published`. Owner edit draft, lihat preview lewat URL rahasia, baru Publish. **Jangan biarkan edit langsung mengenai produksi** — satu salah klik warna saat jam ramai itu mahal. Simpan riwayat versi untuk rollback.

---

## 7. Admin Panel & Peran

Aplikasi terpisah dari storefront (subdomain `admin.`). JavaScript admin tidak ikut terkirim ke pembeli, dan permukaan serangan lebih kecil.

### 7.1 Modul

**Dashboard** — omzet hari/minggu/bulan, order per status, produk stok menipis, PO yang jatuh tempo, order terbaru.

**Produk** — CRUD, bulk import CSV, editor varian (generate kombinasi otomatis), upload gambar drag-drop, rich text editor, preview PDP, pengaturan pre-order.

**Kategori & Collection** — pohon kategori drag-drop, collection manual & rule-based.

**Inventory** — stok per varian, penyesuaian manual dengan alasan wajib, riwayat pergerakan, ambang stok menipis, bulk update.

**Order** — filter status, detail, ubah status, cetak invoice & label, input resi, catatan internal, antrian pre-order.

**Promo** — buat/edit, generate kode, atur periode & kuota, performa promo.

**Pengiriman** — kredensial aggregator, kurir aktif, alamat asal, aturan gratis ongkir, biaya penanganan.

**Pembayaran** — kredensial gateway (sandbox/production), metode aktif, riwayat transaksi, status webhook.

**Pajak** — lihat Bagian 8.

**Tampilan Toko** — theme editor + section builder.

**Pengaturan** — info toko, kebijakan, halaman statis, akun admin.

**Laporan** — omzet per periode, produk terlaris, produk mati, rekap PPN, ekspor CSV.

### 7.2 Peran (Fase 1, sesuai jawaban #6)

| Peran | Akses |
|---|---|
| **Owner** | Semua, termasuk kredensial pembayaran, pengaturan pajak, dan akun admin |
| **Manager** | Produk, order, promo, inventory, tampilan. **Tidak bisa** ubah kredensial pembayaran atau pajak |
| **Staff** | Order & inventory saja. Tidak bisa ubah harga |

Owner wajib 2FA (TOTP). Semua aksi sensitif — ubah harga, penyesuaian stok, ubah pengaturan pajak, ubah status order — masuk `AuditLog` dengan snapshot before/after.

Alasan audit log naik ke Fase 1 bareng peran: begitu ada lebih dari satu orang yang bisa mengubah harga dan stok, lu butuh jejak siapa mengubah apa. Menambahkannya belakangan berarti kehilangan riwayat periode paling rawan, yaitu bulan-bulan awal.

---

## 8. Modul Pajak (PPN)

Jawaban #4 membuat ini masuk Fase 1. Bagian ini yang paling mudah salah implementasi.

### 8.1 Tarif yang Berlaku

Strukturnya berlapis dan sering disalahpahami. Per Agustus 2026:

- Tarif nominal PPN adalah **12%**
- Untuk barang/jasa **non-mewah**, DPP memakai "nilai lain" sebesar **11/12 dari harga jual**
- Hasilnya: `12% × (11/12) = 11%` beban efektif
- Tarif **12% penuh** hanya untuk barang mewah (kendaraan bermotor, hunian mewah, dll. per PMK 131/2024)

**Implikasi engineering — jangan hardcode "11%".** Simpan dua angka terpisah:

```json
tax_settings_json = {
  "is_pkp": true,
  "npwp": "...",
  "nominal_rate_percent": 12,
  "dpp_factor_numerator": 11,
  "dpp_factor_denominator": 12,
  "price_display_mode": "inclusive",
  "shipping_is_taxable": false
}
```

Dua komponen ini bergerak independen. Kalau pemerintah mencabut mekanisme DPP nilai lain, yang berubah cuma `dpp_factor` — bukan seluruh kalkulasi. Kalau lu hardcode 11%, lu harus bongkar logika harga.

### 8.2 Apakah Lu Wajib Memungut PPN?

**Kewajiban memungut PPN muncul dari status PKP, bukan dari jenis usaha.** Ambang batasnya omzet **Rp 4,8 miliar dalam satu tahun buku.** Di bawah itu, pengusaha kecil tidak wajib dikukuhkan sebagai PKP dan **tidak memungut PPN sama sekali** — meski bisa mendaftar sukarela.

Ada juga jeda waktu yang sering disalahpahami: setelah omzet melampaui batas, kewajiban memungut baru efektif mulai masa pajak pertama **tahun buku berikutnya**, dengan kewajiban melapor ke KPP paling lambat akhir tahun buku saat batas terlampaui.

**Konsekuensi untuk produk:** flag `is_pkp` harus bisa dimatikan. Kalau toko lu belum PKP saat launch, seluruh modul pajak jalan dengan `tax_idr = 0` dan tidak ada baris PPN di invoice — tapi kodenya sudah siap, tinggal dinyalakan saat status berubah. Itu jauh lebih murah daripada menambahkan pajak ke sistem yang sudah punya ribuan order.

*Ini ringkasan teknis dari sumber publik, bukan nasihat pajak. Status PKP, klasifikasi barang mewah, dan perlakuan PPN atas ongkir wajib dikonfirmasi ke konsultan pajak sebelum Fase 1 selesai.*

### 8.3 Harga Inklusif, dan Urutan Perhitungan

**Pakai harga tax-inclusive.** Di ritel Indonesia, harga yang tampil adalah harga yang dibayar. Harga exclusive membuat angka di PDP berbeda dengan angka di checkout — itu penyebab cart abandonment.

Artinya `variant.price_idr` sudah termasuk PPN, dan pajak **diekstrak** untuk pelaporan, bukan ditambahkan.

**Urutan perhitungan wajib — diskon dulu, pajak belakangan:**

```
1. subtotal        = Σ (harga_varian × qty)
2. diskon          = hasil evaluasi promo
3. dasar_kena_pajak = subtotal − diskon
4. harga_jual      = dasar_kena_pajak / 1,11
5. dpp_nilai_lain  = harga_jual × 11/12
6. ppn             = dpp_nilai_lain × 12%
7. ongkir          = tarif kurir − subsidi
8. grand_total     = dasar_kena_pajak + ongkir
```

Contoh dengan angka bulat, subtotal Rp 111.000 tanpa diskon:

| Komponen | Nilai |
|---|---|
| Harga tampil (inklusif) | Rp 111.000 |
| Harga jual (DPP) | Rp 100.000 |
| DPP nilai lain (11/12) | Rp 91.667 |
| PPN (12% × DPP nilai lain) | Rp 11.000 |
| **Total dibayar** | **Rp 111.000** |

Pajak dihitung **setelah** diskon. Menghitung sebelum diskon berarti lu menyetorkan PPN atas uang yang tidak pernah lu terima.

**Pembulatan:** hitung pajak per baris, bulatkan tiap baris ke rupiah terdekat, lalu jumlahkan. Jangan hitung di level order lalu bagi balik ke baris — hasilnya tidak akan rekonsiliasi dengan faktur.

### 8.4 Yang TIDAK Perlu Dibangun

**Jangan bangun integrasi e-Faktur/Coretax DJP.** Ini jebakan klasik. API-nya berat, aturannya berubah, dan konsultan pajak lu sudah punya alurnya sendiri.

Yang lu butuhkan cuma **ekspor CSV rekap PPN per masa pajak**: tanggal, nomor order, NPWP pembeli (kalau ada), DPP, PPN, total. Serahkan ke akuntan. Ini setengah hari kerja, bukan setengah bulan.

### 8.5 Field yang Wajib Ada

- `Order.tax_config_json` — **snapshot** tarif dan faktor DPP saat transaksi. Tarif berubah, invoice lama harus tetap menunjukkan angka lamanya.
- `Order.tax_point_date` — tanggal terutangnya pajak. Untuk penjualan biasa ini tanggal penyerahan; untuk pre-order yang dibayar di muka, umumnya tanggal pembayaran. Konfirmasi ke akuntan.
- `Product.tax_class` — `standard` (efektif 11%), `luxury` (12% penuh), `exempt` (0%). Enum, bukan boolean, supaya ketiga kasus tertangani tanpa migrasi
- `Customer.npwp` — opsional saat checkout, dibutuhkan pembeli badan usaha

---

## 9. Pengiriman Seluruh Indonesia

Jawaban #5 membuat satu hal jadi kritis yang biasanya diabaikan.

### 9.1 Berat Volumetrik Bukan Opsional

Kurir Indonesia menagih berdasarkan **berat tertagih** = yang lebih besar antara berat aktual dan berat volumetrik:

```
berat_volumetrik_kg = (panjang_cm × lebar_cm × tinggi_cm) / 6000
```

Bantal seberat 400 gram dalam kardus 40×30×20 cm punya berat volumetrik 4 kg — **sepuluh kali** berat aktualnya. Kirim ke Jayapura, selisihnya ratusan ribu rupiah, dan lu yang menanggung.

**Karena itu `weight_grams`, `length_cm`, `width_cm`, dan `height_cm` bersifat NOT NULL di tabel `Variant`.** Admin panel harus menolak menyimpan produk aktif tanpa keempatnya. Ini terasa merepotkan saat input produk, dan itu memang disengaja — alternatifnya adalah kebocoran margin yang baru ketahuan tiga bulan kemudian.

Untuk keranjang berisi banyak item, kirim dimensi tiap item ke aggregator dan biarkan mereka menghitung. Jangan menjumlahkan dimensi secara manual.

### 9.2 Gratis Ongkir Harus Berbatas

"Gratis ongkir min. belanja Rp 200.000" ke Jakarta itu subsidi Rp 15.000. Ke Papua bisa Rp 250.000.

**Karena itu `max_shipping_subsidy_idr` wajib** untuk promo tipe `free_shipping`. Framing ke pembeli: "Gratis ongkir sampai Rp 20.000" — selisihnya ditanggung pembeli. Ini praktik standar di marketplace Indonesia dan pembeli sudah terbiasa.

### 9.3 Aggregator Kurir

**Biteship** (rekomendasi). Satu API untuk tarif real-time, pemesanan pickup, pelacakan, dan label. Mencakup JNE, J&T, SiCepat, Anteraja, Ninja, GoSend, GrabExpress, Paxel. Alternatif: Shipper, atau RajaOngkir Komerce kalau cuma butuh kalkulasi tarif.

Integrasi langsung ke tiap kurir butuh kontrak terpisah, komitmen volume, dan lima format API berbeda. Untuk toko baru, aggregator jelas menang.

Data wilayah (provinsi/kota/kecamatan/kodepos) ikut standar aggregator supaya ID wilayah konsisten.

---

## 10. Pre-Order

Jawaban #7 adalah penambahan scope terbesar. PO terdengar seperti "checkbox di form produk", padahal menyentuh stok, order, promo, pajak, dan komunikasi sekaligus.

### 10.1 Yang Berubah

**Katalog** — `is_preorder`, `preorder_eta_date`, `preorder_quota` di level varian. Kuota wajib: tanpa itu lu bisa menerima 500 pesanan untuk barang yang cuma bisa lu datangkan 100.

**Inventory** — stok tersedia untuk varian PO bisa negatif secara konseptual. Ledger menangani ini dengan baik, tapi UI admin harus membedakan "habis" dari "tersedia untuk pre-order". Dua-duanya `stock_on_hand = 0`, tapi artinya berlawanan.

**Order** — status `waiting_stock` sebelum `processing`. Order PO yang sudah dibayar duduk di sana sampai barang datang.

**Promo** — `excludes_preorder` default `true`. Barang PO umumnya margin tipis dan sudah jadi penarik minat; menumpuk diskon di atasnya biasanya merugikan.

**Pajak** — untuk barang yang dibayar sebelum diserahkan, saat terutangnya PPN umumnya jatuh pada tanggal pembayaran, bukan tanggal kirim. Artinya faktur terbit lebih awal dari pengiriman. Konfirmasi ke akuntan — ini mempengaruhi masa pajak mana yang menanggung transaksi tersebut.

### 10.2 Masalah Keranjang Campuran

Ini keputusan yang harus diambil sebelum menulis kode, bukan sesudah.

Pembeli memasukkan 1 barang ready stock dan 1 barang PO dengan ETA 6 minggu. Apa yang terjadi?

| Opsi | Konsekuensi |
|---|---|
| **A. Blokir pencampuran** | Paling sederhana. Keranjang menolak menggabungkan. Pembeli kesal tapi tidak ada kejutan |
| **B. Kirim serentak saat PO datang** | Satu ongkir, satu paket. Tapi barang ready-nya tertahan 6 minggu — sumber komplain |
| **C. Kirim terpisah** | Dua pengiriman, dua ongkir, dua resi. Paling ramah pembeli, paling mahal, dan `Order` butuh relasi one-to-many ke `Shipment` |

**Rekomendasi: Opsi A untuk MVP.** Pindah ke C di Fase 3 kalau data menunjukkan pembeli sering mencoba mencampur. Skema `Order → Shipment` sudah one-to-many, jadi pindah ke C nanti tidak butuh migrasi — cuma logika baru.

Apa pun pilihannya, **checkout harus menampilkan ETA secara mencolok** dan mewajibkan centang persetujuan untuk item PO. Sebagian besar sengketa pre-order berakar pada ekspektasi waktu yang tidak pernah dinyatakan jelas.

### 10.3 Kalau Barang PO Gagal Datang

Butuh kebijakan tertulis sebelum menerima rupiah pertama: batas keterlambatan yang memicu refund otomatis, apakah pembeli boleh membatalkan sepihak setelah ETA lewat, dan siapa yang menanggung biaya refund gateway. Tulis ini di halaman kebijakan sejak hari pertama.

Operasional: kirim pembaruan status ke pembeli PO setidaknya sekali per dua minggu, bahkan kalau tidak ada perkembangan. Kalau tidak, WA lu yang jadi tempat mereka bertanya.

---

## 11. Tech Stack

| Lapisan | Pilihan | Alasan |
|---|---|---|
| Storefront | Next.js (App Router) + TypeScript | SSR/ISR penting untuk SEO — traffic organik adalah kanal utama single-brand |
| Admin | Next.js terpisah, SPA-heavy | SEO tidak relevan, deploy terpisah |
| Styling | Tailwind + shadcn/ui | Design token cocok dengan CSS variables |
| Database | PostgreSQL 16 + `pg_trgm` | JSONB untuk config tema, FTS bawaan, transaksi kuat |
| ORM | Drizzle atau Prisma | Drizzle kalau ingin kontrol SQL; Prisma kalau ingin cepat |
| Cache & Queue | Redis + BullMQ | Webhook, email, expiry reservasi, sinkronisasi tracking |
| Storage | Cloudflare R2 | Tanpa biaya egress — penting untuk situs berat gambar |
| Payment | Midtrans Snap | Cakupan metode lokal terlengkap. Alternatif: Xendit |
| Shipping | Biteship | Tarif + pickup + tracking + label dalam satu API |
| Email | Resend atau AWS SES | Konfirmasi order, notifikasi kirim, update PO |
| Hosting | VPS Singapura/Jakarta + Cloudflare | Latensi ke pengguna Indonesia |
| Monorepo | Turborepo | Storefront + admin berbagi tipe & layer database |

Backend tidak dipisah jadi service sendiri. Di skala ini, Next.js server actions / route handlers sudah cukup. Memisah API jadi NestJS hanya menambah kompleksitas tanpa manfaat sampai traffic jauh lebih besar.

**Midtrans Snap** memakai hosted checkout, sehingga data kartu tidak pernah menyentuh server lu dan cakupan PCI DSS lu minimal (SAQ-A). Dana settle langsung ke rekening merchant, umumnya T+1 sampai T+2.

---

## 12. Fase & Estimasi

Asumsi: 1–2 developer berpengalaman, penuh waktu.

### Fase 0 — Fondasi (2–3 minggu)
Monorepo, skema database lengkap (termasuk `location_id`, field pajak, field PO), autentikasi admin + peran, upload gambar, shell admin, CI/CD.

### Fase 1 — MVP (8–10 minggu)
Produk + varian CRUD, kategori, ledger inventory + reservasi, storefront katalog + PDP, cart, guest checkout, Midtrans, tarif Biteship + berat volumetrik, **modul pajak**, **pre-order dasar (Opsi A)**, manajemen order, **peran staf + audit log**, email transaksional, theme settings dasar.

> **Definisi selesai:** satu pesanan nyata bisa masuk, dibayar, dihitung pajaknya dengan benar, dan dikirim tanpa intervensi manual.

### Fase 2 — Konversi & Konten (5–6 minggu)
Engine promo, akun pelanggan, wishlist, review terverifikasi, homepage section builder, pencarian + sinonim + log query nihil, GA4 + Meta Pixel, laporan & ekspor rekap PPN.

### Fase 3 — Operasional (5–6 minggu)
Alur retur & refund, notifikasi WhatsApp, PO keranjang campuran (Opsi C), pengiriman terpisah, laporan lanjutan.

### Fase 4 — Skala (sesuai kebutuhan)
UI multi-gudang, aturan alokasi stok per lokasi, transfer antar gudang, tampilan stok per lokasi di storefront.

**MVP realistis: 3,5–4 bulan.** Naik dari estimasi sebelumnya karena PPN, pre-order, dan peran staf semuanya masuk Fase 1. Kalau target lebih cepat, yang dipotong adalah Fase 2 — bukan kualitas Fase 1.

---

## 13. Keamanan & Kepatuhan

- HTTPS wajib, HSTS aktif
- 2FA (TOTP) untuk Owner
- Rate limiting di login, checkout, dan endpoint webhook
- Verifikasi signature + idempotency key untuk semua webhook
- Password di-hash dengan Argon2id
- Audit log untuk semua perubahan harga, stok, pajak, dan status order
- **UU PDP No. 27/2022** — regulasi privasi yang relevan untuk Indonesia (bukan GDPR): butuh kebijakan privasi, persetujuan eksplisit untuk pemasaran, mekanisme penghapusan data, dan prosedur pemberitahuan kebocoran
- Cakupan PCI DSS minimal (SAQ-A) selama pakai hosted checkout dan tidak pernah menyentuh data kartu
- Backup database harian **dengan uji restore berkala** — backup yang tidak pernah diuji restore itu bukan backup

*Ringkasan teknis, bukan nasihat hukum. Untuk PPN, status PKP, faktur pajak, dan kepatuhan UU PDP, konsultasikan dengan akuntan dan penasihat hukum.*

---

## 14. Keputusan Default

Enam item yang sebelumnya terbuka sekarang punya keputusan. Semuanya dipilih supaya **murah untuk dibalik** — kalau kondisi lu ternyata berbeda, yang berubah cuma nilai konfigurasi, bukan struktur kode.

### A. Status PKP saat launch → **Non-PKP**

`is_pkp = false`. Modul pajak tetap dibangun penuh di Fase 1, tapi jalan dengan `tax_idr = 0` dan tanpa baris PPN di invoice.

Alasan: toko baru hampir pasti mulai di bawah ambang Rp 4,8 miliar setahun. Selama masih di bawah itu, lu tidak wajib memungut PPN. Untuk toko B2C, tidak memungut PPN berarti pada harga jual yang sama margin lu ~11% lebih tebal, atau pada margin yang sama harga lu ~11% lebih murah dari pesaing yang sudah PKP.

Jangan mendaftar PKP sukarela tanpa alasan kuat. Pencabutan status PKP butuh omzet di bawah ambang selama dua tahun buku berturut-turut — jadi keputusan ini lengket.

**Kondisi yang membalik keputusan ini:**
- Lu jual ke pembeli badan usaha yang butuh faktur pajak untuk kredit pajak masukan mereka. Non-PKP bikin lu tidak menarik untuk mereka.
- Lu sudah PKP dari usaha yang berjalan. Kalau begitu, cukup ubah flag jadi `true` — tidak ada yang lain berubah.
- Lu banyak belanja dari pemasok PKP dengan margin tipis. Sebagai non-PKP, PPN yang lu bayar ke pemasok jadi biaya, bukan kredit. Kalau volume belanja besar dan margin tipis, hitungannya bisa berbalik.

### B. Ongkir kena PPN → **Ya** (`shipping_is_taxable = true`)

Ongkir yang lu tagihkan ke pembeli umumnya masuk ke dasar pengenaan pajak atas penyerahan barang — kecuali dalam skema penggantian murni, yang jarang terjadi di e-commerce.

Ini pilihan konservatif: kalau salah, lu kelebihan setor (bisa dikoreksi), bukan kurang setor (kena sanksi). Karena keputusan A bikin flag ini dorman sampai lu jadi PKP, biaya salahnya nol sekarang.

### C. Saat terutang PPN untuk pre-order → **Tanggal pembayaran**

`tax_point_date = payment.paid_at`. Aturan umumnya: pajak terutang saat penyerahan barang, **atau** saat pembayaran diterima bila pembayaran mendahului penyerahan. PO dibayar di muka, jadi pembayaran yang duluan.

Konsekuensi operasional: faktur untuk order PO masuk masa pajak saat dibayar, bukan saat dikirim. Kalau pembeli bayar akhir Maret dan barang datang Mei, transaksi itu masuk laporan Maret.

### D. Keterlambatan PO → **Opsi batal di H+14, refund otomatis di H+30**

Bukan refund otomatis di H+14. Banyak pembeli PO tetap mau menunggu; memaksa refund justru menghapus penjualan dan membuat mereka kesal.

| Hari setelah ETA | Aksi |
|---|---|
| H+7 | Kirim update proaktif, sebelum ditanya |
| H+14 | Tombol "Batalkan & refund" muncul di halaman order pembeli |
| H+30 | Refund otomatis penuh, tanpa perlu diminta |

Dua hal yang menyertai keputusan ini: **ETA ditulis sebagai tanggal, bukan rentang** ("15 Oktober", bukan "6–8 minggu") karena rentang selalu dibaca sebagai batas terpendek. Dan **biaya gateway atas transaksi asli umumnya tidak kembali saat refund** — anggarkan ~2–3% dari nilai order sebagai kerugian, dan set `preorder_quota` konservatif supaya ini jarang terjadi.

### E. Preset tema → **Tidak ada preset. Satu tema, didesain khusus.**

Lihat Bagian 6.1. Bangun sistem token-nya, isi dengan satu tema yang benar-benar didesain untuk brand lu.

Yang mendesain: **sewa desainer, jangan serahkan ke developer.** Lingkupnya kecil — palet warna, pasangan font, dan tiga layar kunci (homepage, PDP, checkout) dalam bentuk komprehensif. Ini justru bagian yang lu sebut paling lu pedulikan di brief awal, dan biayanya kecil dibanding total project.

Waktunya: paralel dengan Fase 0, supaya token-nya siap saat storefront mulai dibangun.

### F. Barang mewah → **Tidak ada** (semua produk `tax_class = standard`)

Kategori barang mewah yang kena PPN 12% penuh per PMK 131/2024 itu spesifik: kendaraan bermotor, hunian mewah, pesawat udara, kapal pesiar, balon udara, peluru senjata api. Barang ritel biasa — fashion, kecantikan, F&B, elektronik konsumen, perabot — tidak masuk, seberapa pun mahal harganya.

Karena `tax_class` sudah berupa enum, kalau suatu saat ada produk yang masuk kategori mewah, tinggal ubah nilai di satu produk. Tanpa migrasi.

> ⚠️ **A, B, C, dan F adalah default teknis dari sumber publik, bukan nasihat pajak.** Semuanya aman dijalankan selama `is_pkp = false`, karena tidak ada PPN yang dipungut. **Sebelum flag itu dinyalakan**, keempatnya wajib dikonfirmasi ke konsultan pajak. Itu titik di mana kesalahan mulai berbiaya.

---

## 15. Pembatalan, Refund & Kasus Tepi

Bagian ini absen dari versi sebelumnya. Semua skenario di bawah akan terjadi di bulan pertama.

### 15.1 Pembatalan Sebelum Dikirim

Paling sering terjadi, paling murah ditangani, paling sering lupa dibangun.

| Status order | Boleh batal? | Mekanisme |
|---|---|---|
| `pending_payment` | Ya, sendiri | Tombol batal di halaman order. Reservasi langsung dilepas |
| `paid` | Ya, sendiri, dalam 1 jam | Otomatis. Refund diproses |
| `processing` | Perlu persetujuan admin | Barang mungkin sudah dipacking |
| `shipped` dan seterusnya | Tidak | Arahkan ke alur retur |

Jendela satu jam setelah bayar itu penting: sebagian besar penyesalan pembeli terjadi dalam menit-menit pertama. Membiarkan mereka membatalkan sendiri jauh lebih murah daripada percakapan WA.

### 15.2 Refund Tidak Bisa Dibalik untuk Semua Metode

**Ini kejutan operasional yang paling sering luput.** Kartu kredit dan sebagian e-wallet bisa di-refund lewat API gateway. **Virtual Account dan QRIS tidak bisa** — tidak ada mekanisme membalikkan transfer masuk. Refund-nya harus **transfer manual** dari rekening lu.

Konsekuensi konkret:

- Butuh tabel `RefundRequest` dengan field **nama bank, nomor rekening, dan nama pemilik** yang diisi pembeli
- Butuh status: `requested → approved → transferred → confirmed`
- Butuh bukti transfer yang diunggah admin
- Butuh peran: siapa yang boleh menyetujui refund? **Rekomendasi: Owner dan Manager, bukan Staff**

Karena mayoritas transaksi e-commerce Indonesia lewat VA dan QRIS, **jalur manual ini adalah jalur utama, bukan pengecualian.** Bangun UI-nya dengan benar di Fase 2, jangan tunda ke Fase 3.

**Biaya gateway atas transaksi asli umumnya tidak kembali saat refund.** Anggarkan 2–3% nilai order sebagai kerugian per refund.

### 15.3 Bayar Sukses Tapi Stok Habis

Jarang, tapi pasti terjadi: reservasi kedaluwarsa, orang lain membeli, lalu webhook pembayaran masuk.

**Kebijakan yang direkomendasikan:** jangan pernah tolak pembayaran secara diam-diam. Order tetap dibuat dengan status khusus `stock_shortfall`, admin dapat notifikasi, dan pembeli ditawari tiga pilihan dalam 24 jam — tunggu restock, ganti varian lain, atau refund penuh. Default kalau tidak ada respons dalam 3 hari: refund penuh.

Menolak dan langsung refund otomatis terasa "bersih" secara teknis tapi kehilangan penjualan yang sebenarnya masih bisa diselamatkan.

### 15.4 Retur Setelah Diterima

**Kebijakan yang direkomendasikan:**

- Jendela retur **7 hari** sejak barang diterima
- Alasan yang diterima tanpa syarat: barang rusak, salah kirim, tidak sesuai deskripsi → **ongkir balik ditanggung toko**
- Alasan "berubah pikiran": diterima kalau segel/label utuh → **ongkir balik ditanggung pembeli**
- Barang yang tidak bisa diretur harus **dinyatakan di PDP**, bukan cuma di halaman kebijakan
- Refund diproses maksimal 3 hari kerja setelah barang diterima kembali dan lolos pemeriksaan

Retur sebagian (2 dari 3 item) harus didukung sejak awal. Skema `OrderItem` sudah memungkinkan ini — logikanya yang perlu dibangun.

Setiap retur yang diterima menghasilkan `InventoryMovement` dengan `reason = 'return'`, bukan penyesuaian manual. Barang rusak masuk sebagai `damage` ke lokasi terpisah, jangan dikembalikan ke stok jual.

### 15.5 Produk Tidak Pernah Dihapus

Produk atau varian yang pernah muncul di sebuah order **tidak boleh dihapus permanen** — hanya diarsipkan (`status = archived`). Menghapusnya merusak riwayat order, laporan, dan kewajiban dokumentasi pajak.

Tombol "Hapus" di admin harus mengarsipkan, bukan menghapus. Untuk produk yang belum pernah terjual, hapus permanen boleh.

---

## 16. Matriks Notifikasi

"Email transaksional" di Fase 1 sebenarnya berarti sekitar sepuluh template terpisah. Ini pekerjaan nyata yang selalu diremehkan dan akhirnya dikerjakan terburu-buru di minggu terakhir.

| Pemicu | Kanal (Fase 1) | Prioritas |
|---|---|---|
| Order dibuat, menunggu bayar | Email | Wajib — berisi instruksi & batas waktu bayar |
| Pembayaran diterima | Email | Wajib |
| Pembayaran kedaluwarsa | Email | Wajib — sertakan tautan pesan ulang |
| Order dikirim + nomor resi | Email | Wajib |
| Order diterima | Email | Opsional |
| Update pre-order | Email | Wajib kalau PO aktif |
| Refund diproses | Email | Wajib |
| Reset password | Email | Wajib |
| Stok menipis (ke admin) | Email | Wajib |
| Order baru (ke admin) | Email | Wajib |
| Minta ulasan, H+7 setelah diterima | Email | Fase 2 |
| Keranjang ditinggalkan | Email | Fase 2 |

**Rekomendasi WhatsApp:** pindahkan dari Fase 3 ke **Fase 2** untuk tiga notifikasi saja — pembayaran diterima, order dikirim, dan update pre-order. Tingkat baca WhatsApp di Indonesia jauh di atas email, dan pembeli PO yang tidak mendapat kabar akan mencari lu di WA sendiri. Sisanya tetap email.

**Keranjang ditinggalkan** perlu keputusan desain kecil di Fase 1 meski fiturnya baru dibangun di Fase 2: **tangkap email di langkah pertama checkout**, sebelum alamat. Kalau email baru diminta di akhir, tidak ada yang bisa dikirimi pengingat.

---

## 17. SEO & Aset Visual

Untuk toko single-brand, pencarian organik adalah kanal akuisisi utama. Ini dinyatakan di versi sebelumnya tapi tidak pernah dispesifikasikan.

### 17.1 Struktur URL

```
/                          homepage
/p/[product-slug]          halaman produk
/c/[category-slug]         kategori
/collection/[slug]         collection
/cari?q=                   pencarian
```

**Varian tidak masuk URL.** Pemilihan varian pakai query param (`?size=L`) dengan canonical menunjuk ke URL produk dasar. Kalau tiap varian punya URL sendiri, lu memecah otoritas SEO satu produk ke sepuluh halaman yang isinya nyaris sama.

Slug dibuat otomatis dari nama, bisa diedit, dan **tidak pernah berubah otomatis saat nama produk diubah** — perubahan slug memutus tautan yang sudah tersebar. Kalau slug diubah manual, buat redirect 301 dari yang lama.

### 17.2 Structured Data

JSON-LD `Product` di setiap PDP, berisi nama, gambar, deskripsi, SKU, brand, `offers` (harga, mata uang, ketersediaan), dan `aggregateRating` begitu ada ulasan. Ini yang memunculkan harga dan bintang di hasil pencarian Google, dan dampaknya pada rasio klik besar.

Tambahkan `BreadcrumbList` di kategori dan `Organization` di homepage.

### 17.3 Spesifikasi Gambar Produk

Keputusan kecil yang merusak tampilan kalau diabaikan: **kunci rasio aspek foto produk.**

- Rasio wajib **1:1** untuk thumbnail katalog
- Unggahan dengan rasio berbeda **dipotong otomatis** saat upload, dengan pemilih titik fokus di admin
- Resolusi minimum 1200×1200 supaya zoom di PDP tetap tajam
- Konversi otomatis ke WebP/AVIF, sajikan beberapa ukuran responsif
- `alt` wajib diisi — untuk SEO dan aksesibilitas

Tanpa aturan rasio, grid katalog akan terlihat berantakan begitu ada 50 produk dari sesi foto berbeda, dan memperbaikinya belakangan berarti memotong ulang ratusan gambar.

---

## 18. Risiko Non-Teknis

Tiga hal yang paling sering menunda peluncuran, dan tidak satu pun soal kode.

### 18.1 Pengisian Data Katalog

Skema mewajibkan setiap varian punya berat, tiga dimensi, minimal satu foto, dan deskripsi. Untuk 1.000 SKU dengan asumsi 3 menit per SKU, itu **50 jam kerja murni entri data** — belum termasuk sesi foto.

Ini kerap jadi jalur kritis yang tidak pernah masuk rencana. Keputusan yang dibutuhkan: siapa yang mengerjakan, kapan mulai, dan berapa SKU yang realistis siap saat peluncuran.

**Rekomendasi: jangan luncurkan dengan katalog penuh.** Mulai dengan 50–100 SKU terbaik yang datanya lengkap dan fotonya bagus. Katalog kecil yang rapi menjual lebih baik daripada katalog besar yang setengah jadi, dan lu mendapat pemasukan berbulan-bulan lebih awal. Impor CSV massal ada untuk pertumbuhan setelahnya, bukan untuk hari pertama.

Entri data bisa dan sebaiknya berjalan **paralel dengan Fase 1**, bukan setelahnya.

### 18.2 Model Operasional

PRD ini menjelaskan sistem, bukan siapa yang menjalankannya. Sebelum peluncuran, harus jelas: siapa yang memacking dan menyerahkan ke kurir, jam berapa batas pesanan untuk dikirim hari yang sama, siapa yang membalas WA dan dalam berapa lama, siapa yang menyetujui refund, dan apa yang terjadi saat orang itu cuti.

Peran `Staff` di Bagian 7.2 tidak ada gunanya kalau belum diputuskan siapa yang mengisinya.

### 18.3 Lingkungan & Pemulihan Data

- **Tiga lingkungan**: development, staging, production. Staging memakai kredensial sandbox Midtrans dan Biteship. Jangan pernah menguji alur pembayaran di production — itu cara termudah menagih kartu sungguhan.
- **Backup harus point-in-time recovery** (arsip WAL), bukan sekadar dump harian. Dump harian berarti kehilangan hingga 24 jam order kalau terjadi kegagalan — untuk toko yang sedang berjalan, itu tidak bisa diterima.
- **Uji restore terjadwal.** Backup yang tidak pernah diuji restore bukan backup.

### 18.4 Kepatuhan Usaha

Perdagangan lewat sistem elektronik di Indonesia diatur (antara lain PP 80/2019 dan aturan turunannya), dan ada kewajiban terkait legalitas usaha serta pencantuman identitas pelaku usaha di situs. Perlakuannya berbeda-beda tergantung bentuk badan usaha dan skala.

Yang perlu dipastikan sebelum peluncuran: badan usaha dan NIB sudah ada, identitas pelaku usaha tercantum di situs, serta halaman syarat & ketentuan, kebijakan privasi, dan kebijakan retur sudah terbit. **Konfirmasikan detailnya ke penasihat hukum** — ini di luar cakupan dokumen teknis.

---

## 19. Langkah Berikutnya

1. **Kunci skema database.** Ubah sekarang murah, ubah setelah ada 1.000 order mahal. Prioritas: `location_id` di ledger, `tax_config_json` + `tax_point_date` di order, field PO di varian, `tax_class` di produk.
2. **Brief desainer** untuk sistem visual brand (Keputusan E). Jalan paralel dengan Fase 0.
3. **Wireframe tiga layar penentu**: PDP, checkout, dan form input produk di admin.
4. **Daftar sandbox Midtrans & Biteship**, uji alur end-to-end sebelum menulis kode produksi.
5. **Mulai Fase 0.**
6. **Konsultasi pajak** — tidak memblokir apa pun sekarang, tapi harus selesai sebelum omzet mendekati Rp 4,8 miliar.
