

## 1. Ringkasan

CafeSenja merupakan sistem informasi manajemen kafe yang dikembangkan untuk membantu kegiatan operasional kafe, khususnya dalam pengelolaan bahan baku, kategori menu, menu, resep, pemesanan, dan laporan penjualan.

Sistem memiliki dua jenis pengguna staf:

- Manager: mengelola data bahan baku, kategori, menu, resep, serta melihat laporan penjualan.
- Kasir: melayani pemesanan, mengelola status pesanan, dan melihat serta mencetak struk.

Aplikasi dikembangkan menggunakan Next.js dan database MySQL dengan tujuan membantu pengelolaan operasional kafe secara terstruktur.

## 2. Teknologi

Teknologi yang digunakan:

- Bahasa pemrograman: TypeScript
- Framework: Next.js
- Library antarmuka: React
- CSS Framework: Tailwind CSS
- Database: MySQL
- ORM: Prisma
- Autentikasi: JWT dan bcrypt
- Runtime: Node.js

Implementasi saat ini berfokus pada aplikasi web untuk Manager dan Kasir.

## 3. Cara Menjalankan Server

### Persyaratan

- Node.js
- npm
- MySQL Server

### Instalasi

Clone repository:

```bash
git clone [URL_REPOSITORY]
```

Masuk ke folder proyek:

```bash
cd soal-cafe
```

Instal dependensi:

```bash
npm install
```

### Konfigurasi Environment

Buat file `.env` di direktori utama proyek.

Isi variabel lingkungan sesuai konfigurasi database lokal:

```env
DATABASE_URL=
SHADOW_DATABASE_URL=

DATABASE_HOST=
DATABASE_PORT=3306
DATABASE_USER=
DATABASE_PASSWORD=
DATABASE_NAME=

AUTH_SECRET=

SUPPLIER_API_URL=
SUPPLIER_API_KEY=
```

Jangan membagikan file `.env` karena berisi informasi rahasia aplikasi.

### Migrasi Database

Jalankan migrasi yang sudah tersedia:

```bash
npx prisma migrate deploy
```

### Seeder

Masukkan data awal aplikasi:

```bash
npx prisma db seed
```

### Menjalankan Server

```bash
npm run dev
```

Buka aplikasi melalui:

```text
http://localhost:3000
```

## 4. Cara Memasang APK

Implementasi proyek saat ini berfokus pada aplikasi web CafeSenja menggunakan Next.js.

Aplikasi Android untuk pelanggan belum dikembangkan dalam repository ini.

## 5. Akun Uji

Akun staf dibuat melalui proses seeder.

### Manager

- Username: [manager]
- Password: [Passmanager123]

### Kasir

- Username: [kasir]
- Password: [Passkasir123]

Gunakan akun pengujian yang tersedia untuk mencoba fitur sesuai hak akses masing-masing role.

## 6. Letak Berkas

| Kebutuhan | Lokasi |
|---|---|
| Skema database | `prisma/schema.prisma` |
| Migrasi database | `prisma/migrations/` |
| Seeder | `prisma/seed.ts` |
| API aplikasi | `app/api/` |
| Autentikasi | `app/lib/auth.ts` |
| Otorisasi | `app/lib/authorization.ts` |
| Halaman Manager | `app/manajer/` |
| Halaman Kasir | `app/kasir/` |
| Komponen | `app/components/` |
| Data CSV bahan | `csv/bahan.csv`|
| Data CSV menu | `csv/menu.csv` |
| Data CSV resep | `csv/resep.csv` |

Perintah untuk menjalankan seeder:

```bash
npx prisma db seed
```

## 7. Keputusan Anda

Beberapa keputusan teknis dan penyesuaian data dalam pengembangan Kedai Kopi Senja:

1. Menggunakan Next.js untuk membangun aplikasi berbasis web.
2. Menggunakan MySQL sebagai database dan Prisma ORM untuk mengelola akses data.
3. Menggunakan JWT untuk autentikasi sesi staf.
4. Menggunakan bcrypt untuk hashing dan verifikasi password.
5. Menyesuaikan satuan bahan baku ke satuan dasar gram, mililiter, dan pcs.
6. Mengonversi satuan kilogram menjadi gram dan liter menjadi mililiter.
7. Menyesuaikan kesalahan penulisan nama bahan agar sesuai dengan data bahan yang tersedia.
8. Tidak memasukkan bahan yang tidak tersedia dalam data bahan awal ke dalam resep.
9. Menetapkan stok minimum awal bahan sebesar 0.

## 8. Lembar Self-Check

| No. | Kriteria penerimaan | Status |
|---|---|---|
| 1 | Kelola bahan, menu, dan resep | Selesai dan diuji |
| 2 | Catat stok masuk dan batas minimum bahan | Selesai dan diuji |
| 3 | Pesanan multi-item mengurangi stok resep dan aman dari request berulang | Selesai dan diuji |
| 4 | Tolak pesanan yang kekurangan stok | Selesai dan diuji |
| 5 | Menu otomatis berstatus Habis | Selesai dan diuji
| 6 | Alur status pesanan dan pembatalan | Selesai dan diuji
| 7 | Struk memuat subtotal, service, pajak, dan total | Selesai dan diuji|
| 8 | HPP dan margin menu | Selesai dan diuji
| 9 | Laporan penjualan dan batas akses role | Selesai dan diuji|
| 10 | Import CSV dan normalisasi bahan/resep | Selesai dan diuji |
| 11 | Integrasi Supplier API | Selesai Dan diuji |
| 12 | Akun pelanggan melalui APK | Belum selesai |
| 13 | Pelanggan dapat memesan melalui APK | Belum selesai |
| 14 | Pelanggan memantau status dan struk | Belum selesai |



## 9. Belum Selesai / Keterbatasan

Beberapa bagian yang masih memiliki keterbatasan:

- Pesanan lama yang dibuat sebelum pencatatan `order_id` pada pergerakan stok tidak dapat dibatalkan otomatis; API menolak pembatalan agar stok tidak dikembalikan dengan jumlah yang keliru.
- Laporan gabungan penjualan per menu, stok menipis, dan margin belum tersedia.
- Aplikasi Android pelanggan belum tersedia.
- Registrasi, autentikasi, dan pemesanan pelanggan belum tersedia.

## 10. Referensi dan Bantuan

Bantuan pengembangan:
- ChatGPT digunakan sebagai alat bantu untuk memahami kode, menganalisis kesalahan, dan menyusun dokumentasi.
- Copilot untuk membangun kode yang sulit dikerjakan
