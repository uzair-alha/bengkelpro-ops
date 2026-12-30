# BengkelPro Ops

Sistem manajemen operasional bengkel motor modern yang menghubungkan 5 peran dalam satu alur kerja terpadu: **Pelanggan**, **Service Advisor**, **Mekanik Pit**, **Gudang Suku Cadang**, dan **Admin & Kasir**.

Dibangun menggunakan **Next.js 16 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS**, **Framer Motion**, dan **Supabase PostgreSQL** (`schema: bengkelpro`).

## Modul & Peran

| Modul | Rute | Akses Demo | Fitur Utama |
| --- | --- | --- | --- |
| Ringkasan Sistem | `/` | Publik | Pusat navigasi modul, pratinjau antarmuka terbaru, salin kredensial demo, dan alur 5 entitas |
| Beranda & Booking Online | `/beranda`, `/booking` | Publik | Hero layar penuh, daftar layanan horizontal interaktif, pilihan multi-paket, cek kapasitas pit & jam tutup 18:00 WIB |
| Portal Pelanggan | `/pelanggan` | `B 4123 TZX` · PIN `1101` | Pelacak progres 6 tahap animasi (*Rel Sinyal*), persetujuan suku cadang aus berfoto, riwayat kilometer, dan konfirmasi booking |
| Service Advisor | `/advisor`, `/advisor/spk`, `/advisor/inspeksi`, `/advisor/riwayat-inspeksi` | `advisor@bengkelpro.id` · PIN `2001` | Antrean booking online, manajemen SPK aktif & cetak lembar QR, formulir inspeksi fisik 9 titik, dan arsip riwayat inspeksi |
| Mekanik Pit | `/mekanik`, `/mekanik/selesai` | `mekanik1@bengkelpro.id` · PIN `4001` | Daftar SPK pit dengan urutan checklist SOP otomatis sesuai paket, unggah foto komponen aus, validasi tutup servis, dan ringkasan selesai |
| Gudang Suku Cadang | `/gudang`, `/gudang/katalog`, `/gudang/antrean` | `gudang@bengkelpro.id` · PIN `3001` | Dashboard analitik stok barang, katalog & filter kategori per rak, pengaman stok kritis, serta serah-terima part potong stok otomatis |
| Admin & Kasir | `/admin`, `/admin/kasir`, `/admin/log`, `/admin/jasa`, `/admin/suku-cadang`, `/admin/karyawan` | `admin@bengkelpro.id` · PIN `9001` | Analitik omzet 7 hari, kalkulasi komisi mekanik 20%, pelunasan kasir ber-QR, log audit aktivitas, serta CRUD jasa, suku cadang, dan karyawan |

## Menjalankan Secara Lokal

1. Instal dependensi:

```bash
npm install
```

2. Buat file `.env.local` berisi kredensial Supabase:

```env
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
NEXT_PUBLIC_SUPABASE_SCHEMA=bengkelpro
```

3. Jalankan server pengembangan:

```bash
npm run dev
```

4. Verifikasi lint dan production build:

```bash
npm run lint
npm run build
```

---

Built by [uzair-alha](https://github.com/uzair-alha).
