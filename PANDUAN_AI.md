# Konfigurasi AI AZX Office (Gemini API)

## Mesin AI

- **AI Dokumen** dan **AI Inventory** menggunakan Gemini API melalui Supabase Edge Functions: `dokumen-ai` dan `inventory-ai`.
- ID model utama dan fallback **tidak ditetapkan oleh dokumen ini**. Nilai yang benar adalah konfigurasi pada source Edge Function yang sedang berstatus ACTIVE di proyek Supabase yang digunakan aplikasi.
- Saat melakukan audit, catat nama fungsi, versi ACTIVE, waktu pemeriksaan, dan hash source. Jangan menyimpulkan model aktif dari nomor versi dokumen, riwayat PR, atau snapshot repository yang belum dibandingkan dengan source ACTIVE.
- Perubahan ID model hanya boleh dilakukan melalui perubahan backend yang direview dan deployment terpisah. Dokumen ini bukan instruksi untuk mengganti model.
- Jalur AI teks menggunakan Gemini; jangan menambahkan provider alternatif tanpa persetujuan eksplisit.
- Transkripsi perintah suara, bila tersedia, adalah jalur terpisah dari penalaran AI Dokumen. Verifikasi provider transkripsi dari konfigurasi aktif sebelum mendokumentasikannya; jangan menganggap provider transkripsi sebagai model AI teks.

## Secret server

Secret provider harus tetap berada di lingkungan server/Edge Function. Jangan menyimpan Gemini API Key, token provider, atau secret server di HTML, JavaScript browser, repository, log, fixture, maupun contoh dokumentasi.

Jangan meminta pengguna mengirim API key/token ke percakapan. Untuk pemeriksaan konfigurasi, cukup verifikasi keberadaan nama secret tanpa membaca atau menampilkan nilainya.

## Pengaturan pengguna

1. Masuk ke AZX Office atau AZX Inventory.
2. Jika aplikasi meminta kode akses AI, masukkan kode yang disediakan pengelola.
3. Perlakukan kode akses yang tersimpan di browser sebagai mekanisme akses aplikasi, bukan pengganti autentikasi akun dan pemeriksaan otorisasi di backend.
4. Jika kode ditolak atau diganti pengelola, ikuti alur pembaruan kode yang disediakan aplikasi.

## Cara menggunakan AI Dokumen

1. Pilih jenis dan format dokumen.
2. Tulis instruksi bahasa Indonesia yang menyebut bagian yang ingin diubah. Untuk instruksi ambigu, AI seharusnya meminta klarifikasi.
3. Periksa identitas, tanggal, nomor, rincian, satuan, dan nominal.
4. Simpan atau cetak hanya setelah hasil diperiksa. AI menghasilkan draf; respons AI bukan persetujuan otomatis untuk menyimpan atau mencetak dokumen.
5. Perubahan non-item tidak boleh menghilangkan atau mengubah rincian barang yang tidak diminta.

## Cara menggunakan AI Inventory

- Ajukan pertanyaan dengan kode/SKU, nama, varian, satuan, dan rentang tanggal bila relevan.
- Periksa SKU, varian, satuan dasar/kemasan, dan angka terhadap data sumber sebelum mengambil keputusan operasional.
- Jika hasil pencarian ambigu atau konteks yang tersedia tidak lengkap, AI harus menyebut keterbatasan atau meminta klarifikasi, bukan menebak.
- Fitur AI Search ditujukan untuk membaca dan menjelaskan data; pencarian AI tidak boleh membuat atau mengubah transaksi stok.

## Pengujian dan audit

- Jalankan pengujian dengan data sintetis pada staging. Jangan memakai data pelanggan, dokumen nyata, token, atau secret dalam fixture.
- Tes unit/sintetis tidak dihitung sebagai uji Gemini end-to-end. Catat status **BELUM DIUJI** bila Gemini, Deno, browser, atau staging belum benar-benar dijalankan.
- Setelah perubahan prompt, konteks, validasi, atau kode, jalankan kasus regresi terkait dan periksa bahwa data sumber tidak berubah.
- Untuk setiap audit model, catat waktu dan bukti source ACTIVE yang diperiksa. Bila akses ke Supabase tidak tersedia, nyatakan versi/model aktif **belum terverifikasi**.

## Kuota dan pembelajaran

- Kuota serta batas permintaan mengikuti akun dan kebijakan Gemini API.
- Percakapan tidak otomatis melatih ulang Gemini secara permanen. Peningkatan AZX dilakukan melalui prompt, konteks, validasi, evaluasi, dan kode aplikasi.
- Jangan menggunakan isi dokumen, data pribadi, token, atau API Key sebagai contoh pelatihan. Gunakan data sintetis untuk pengujian regresi.
