# Catatan Audit AI AZX Office

## 15 November 2026

- Repository: `azix25/Surat-jalan`, branch `main`.
- Supabase project: `nqwqlhcwiwprsbcdadhy`, status `ACTIVE_HEALTHY`.
- Edge Function `dokumen-ai`: `ACTIVE`, version **32**.
- Edge Function `inventory-ai`: `ACTIVE`, version **16**.
- Model yang dikonfigurasi pada kedua jalur teks: `gemini-3.8-flash`.
- Pemeriksaan sumber dilakukan pada file frontend dan kedua Edge Functions; tidak ada deployment atau perubahan database pada siklus ini.
- Pemeriksaan statis tidak menemukan penggunaan DeepSeek atau Ollama pada jalur AI yang diaudit.
- Log 24 jam terakhir menunjukkan respons HTTP 200 dan 502 pada kedua endpoint. Status 502 perlu ditelusuri dengan log error yang tidak memuat isi dokumen, data pribadi, token, atau API Key.
- Uji Gemini end-to-end dan uji regresi dengan fixture sintetis **belum dijalankan**; status ini tidak boleh dianggap lulus.
- Tidak ada perubahan kode aplikasi atau deployment karena temuan autentikasi, validasi data dokumen, cakupan data inventaris, dan perlindungan prompt/HTML memerlukan perbaikan terarah serta pengujian staging terlebih dahulu.
- Perubahan dokumentasi pada siklus ini: pembaruan panduan AI agar sesuai dengan implementasi Gemini dan penambahan daftar uji regresi sintetis.
- Tidak ada tabel, skema, transaksi, dokumen pengguna, akun, secret, atau hak akses yang diubah.

### Langkah berikutnya

1. Siapkan staging/fixture sintetis dan jalankan `AI_REGRESSION_TESTS.md`.
2. Prioritaskan perbaikan autentikasi endpoint Dokumen, sanitasi HTML keluaran AI, pelestarian qty bersatuan/kolom tambahan/item, dan validasi bahwa permintaan penjelasan tidak mengubah dokumen.
3. Perbaiki konteks Inventory agar pencarian rentang tanggal dan cakupan seluruh barang tidak bergantung pada ringkasan yang kehilangan rincian tanggal.
4. Telusuri respons 502 dari log diagnostik tanpa membaca atau menyimpan isi prompt maupun data bisnis.
5. Deploy hanya Edge Function yang berubah setelah uji staging lulus; verifikasi status ACTIVE dan versi setelah deployment.


## 16 November 2026

- Audit ulang dilakukan pada branch `main` dan Supabase project `nqwqlhcwiwprsbcdadhy` (region `ap-southeast-2`, status `ACTIVE_HEALTHY`).
- File frontend yang diperiksa ulang:
  - `dokumen.js` — blob SHA `fb51a2fff53af5582ae0d3a58785e0a3c0317ee0`.
  - `inventory.js` — blob SHA `59e8fc0fc97b41973192e100401ea3a005fc92a0`.
  - `dokumen.html` — blob SHA `efa3d352be281c95eaf1c00228f1a18ce5302226`.
  - `inventory.html` — blob SHA `7e9f12ba52006698cf5902a1b102b77717a6f3e5`.
- Edge Function:
  - `dokumen-ai`: **ACTIVE**, version **32**, `verify_jwt=false`, source SHA `3198e768b565a0b2f896256afb0ab63260a2ad7cec896a9141e7c421dd1c9b27`.
  - `inventory-ai`: **ACTIVE**, version **16**, `verify_jwt=false`, source SHA `a4649d9b33e54c0fffd19102d764d65ba252a17dad336ce6bdd890f5092035df`.
- Model yang tertulis pada kedua fungsi teks tetap `gemini-3.8-flash`. Pemindaian enam sumber AI/frontend tidak menemukan pemanggilan DeepSeek atau Ollama. Tidak ada API key/secret Gemini atau Cloudflare di empat file frontend yang diperiksa.
- Pemeriksaan statis menemukan masalah yang belum aman diperbaiki tanpa staging:
  1. **Autentikasi Dokumen — gagal:** `dokumen.js` mengirim kode akses tanpa Bearer session; `dokumen-ai` tidak memanggil `auth.getUser()`. Karena `verify_jwt=false`, endpoint dapat dipanggil langsung oleh pemegang kode AI tanpa membuktikan sesi akun. Gate login halaman tidak melindungi endpoint secara mandiri.
  2. **Autentikasi Inventory — pemeriksaan manual ada:** frontend mengirim access token dan `inventory-ai` memvalidasi token dengan `auth.getUser(token)`. `verify_jwt=false` tetap membuat validasi manual tersebut menjadi kontrol utama.
  3. **Integritas item Dokumen — gagal:** server mengubah `qty` menjadi angka melalui `Number()`; nilai sintetis `30 pcs` menjadi `0`. Proyeksi item server hanya mengembalikan `nama`, `qty`, dan `harga`, sehingga field `custom`/kolom tambahan hilang. Ini berisiko merusak data saat pengguna hanya meminta perubahan satu field.
  4. **Cakupan Inventory — terbatas:** konteks Gemini dibuat dari `stockItems.slice(0, 2000)`; item setelah 2.000 tidak terlihat model walaupun backend telah mengambil seluruh baris.
  5. **Rentang tanggal Inventory — tidak didukung konteks saat ini:** prompt Gemini menerima ringkasan total per jenis transaksi, bukan rincian setiap transaksi beserta tanggal. Jawaban periode tertentu tidak dapat diverifikasi secara andal.
  6. **Kuota/retry — berisiko:** respons kuota dari fungsi memakai teks Indonesia “Kuota Gemini sedang mencapai batas”, tetapi regex retry frontend hanya mengenali pola bahasa Inggris `quota`/kode provider. HTTP 429 tersebut dapat dianggap sementara dan dicoba ulang. Fungsi juga mencoba ulang 429 beberapa kali; lapisan retry frontend menambah permintaan lagi.
  7. **HTML Dokumen — perlu sanitasi:** hasil HTML AI dimasukkan ke editor melalui `innerHTML` tanpa allowlist sanitizer yang terlihat pada jalur tersebut. Event handler/URL HTML berbahaya perlu ditolak sebelum render.
  8. **Prompt injection — belum terbukti tahan:** pertanyaan dan konteks/catatan data disusun bersama prompt; belum ada batas validasi deterministik yang menjamin instruksi dari data tidak dipercaya tidak mengambil alih tugas.
  9. **Pesan error Dokumen — tidak konsisten:** handler frontend masih menyebut Cloudflare untuk beberapa error pada jalur pembuatan teks yang sebenarnya menggunakan Gemini. Fungsi `safeProviderMessage` di backend terdefinisi tetapi tidak digunakan.
- Pemeriksaan sintetis lokal: rumus fixture varian merah menghasilkan **21 pcs**; konversi `Number("30 pcs")` pada sanitizer saat ini menghasilkan **0**; pesan kuota Indonesia tidak cocok dengan regex retry saat ini. Ini adalah pemeriksaan kode/fixture, bukan uji Gemini.
- Supabase unified logs pada jendela 24 jam yang tersedia hanya memuat satu event `edge_logs` untuk `/rest/v1/` dengan HTTP 401; tidak ada event request `dokumen-ai`/ `inventory-ai` yang dapat dipakai untuk mengonfirmasi tingkat error AI. Karena itu statistik HTTP 200/502 tidak disimpulkan dari jendela ini.
- Regression suite sebelum penambahan berisi **35 kasus** dan seluruhnya masih belum dicentang. Tujuh kasus tambahan dicatat pada bagian G; tidak ada kasus Gemini end-to-end yang ditandai lulus.
- **Perubahan produksi:** tidak ada perubahan pada `dokumen.js`, `inventory.js`, `dokumen.html`, `inventory.html`, Edge Functions, database, secret, login, hak akses, stok, transaksi, dokumen, atau akun. Tidak ada deployment.
- **Alasan:** temuan menyentuh autentikasi lintas frontend/backend, integritas rincian dokumen, cakupan data stok, dan eksekusi HTML. Perbaikan tanpa staging dan pengujian regresi yang memadai berisiko mengganggu sistem/data yang sedang digunakan.

### Langkah berikutnya

1. Siapkan staging dan fixture sintetis tanpa menyalin data produksi.
2. Rancang autentikasi sesi untuk `dokumen-ai` secara konsisten dengan Inventory; jangan mengubah sistem login atau hak akses akun.
3. Perbaiki kontrak item Dokumen agar satuan, field tambahan, dan item lama dipertahankan; penjelasan/saran harus menghasilkan dokumen identik.
4. Rancang pencarian Inventory yang mencakup seluruh kandidat dan transaksi bertanggal tanpa mengirim catatan yang tidak diperlukan.
5. Batasi retry 429/kuota dan selaraskan pesan error Gemini.
6. Terapkan sanitasi HTML berbasis allowlist dan perlindungan prompt injection.
7. Jalankan kasus regresi terkait pada staging. Deploy hanya fungsi AI yang berubah setelah tes lulus, lalu verifikasi status, versi, dan source SHA.

## Siklus 3 — 17 November 2026

### Snapshot sumber terbaru

- GitHub `main` tree SHA: `2410e9348e44e82a98f1bfe4917e5f38521ea6e5`.
- Frontend: `dokumen.js` `c0eb4b5f94a6ca77423c50358b2087e98a4f19a6`; `inventory.js` `f4741a4eb0098c5fa554b4813f1470d4258b96e0`; `dokumen.html` `97058ddc3250d75c18b344f92f3e30dde57c9465`; `inventory.html` `bda187739becf4140b90907a39ec091fe452df0f`.
- Supabase project `nqwqlhcwiwprsbcdadhy`: `ACTIVE_HEALTHY`.
- `dokumen-ai`: `ACTIVE`, versi **39**, `verify_jwt=false`, source SHA `5210828fcaa55b59c7da7b26f3beee62d1be12b33a2c0d76b1f4e513f3f87b8f`.
- `inventory-ai`: `ACTIVE`, versi **19**, `verify_jwt=false`, source SHA `9e6bd58dda83fa6b24affc0c8d939b662c8aae0e2c1184e8d43d1a42fe89b294`.
- Model aktif yang terlihat pada source: Dokumen mencoba `gemini-3.6-flash`, `gemini-3.8-flash`, lalu `gemini-3.7-flash` untuk kondisi failover tertentu; Inventory memakai `gemini-3.6-flash`. Pemindaian enam file kode dan dua source fungsi tidak menemukan DeepSeek atau Ollama.

### Temuan dan koreksi dari audit sebelumnya

1. **Autentikasi Dokumen sekarang terverifikasi pada source terbaru:** `dokumen.js` mengirim Bearer access token dan `dokumen-ai` versi 39 memanggil `auth.getUser(accessToken)` sebelum memproses AI. Inventory juga mengirim token dan memanggil `auth.getUser(token)`. `verify_jwt=false` masih dipakai, sehingga validasi manual di dalam fungsi tetap kontrol wajib. Ini memperbarui temuan audit sebelumnya yang merujuk source lama.
2. **Sanitasi HTML Dokumen ditemukan pada frontend terbaru:** `sanitizeDocumentHtml` memakai allowlist tag/style dan dipanggil saat `setData` untuk konten Format 1 dan Format 2. Temuan sebelumnya yang menyatakan sanitizer tidak terlihat sudah tidak berlaku untuk source saat ini. Uji payload berbahaya di browser tetap belum dijalankan; SEC-12 belum lulus.
3. **Integritas item Dokumen masih berisiko:** frontend membentuk `qty` sebagai teks bersatuan (contoh `30 pcs`) dan menyimpan kolom tambahan di `custom`. Backend masih memakai `Number(item.qty) || 0` dan hanya mengembalikan `nama`, `qty`, `harga`. Secara deterministik `Number("30 pcs")` menjadi `NaN`, lalu dinormalisasi menjadi **0**; kolom `custom` hilang. Batas 100 item juga diterapkan dengan pemotongan diam-diam.
4. **Mode penjelasan Dokumen belum dijaga secara deterministik:** larangan mengubah dokumen hanya ada di prompt. Backend tetap menerima objek `document` dari model dan frontend menerapkannya; belum ada pemeriksaan bahwa mode penjelasan harus mempertahankan seluruh dokumen identik.
5. **Satuan Inventory berpotensi salah:** transaksi dan `stockOf` dihitung dalam pcs, sedangkan UI menampilkan paket dengan membagi `pack_size`. Query AI tidak mengambil `pack_size`; konteks mengirim nilai stok pcs sebagai `stok` tetapi memberi label `satuan` dus/ball. Contoh 500 pcs dengan isi 100 pcs/dus seharusnya **5 dus (500 pcs)**, bukan 500 dus.
6. **Cakupan hasil Inventory terbatas:** semua baris diambil backend, tetapi prompt hanya mengirim `stockItems.slice(0, 2000)`. Barang setelah urutan ke-2.000 tidak dapat ditemukan model.
7. **Rentang tanggal belum dapat dihitung dengan andal:** transaksi diringkas menjadi total per jenis dan tanggal terakhir; rincian transaksi per tanggal tidak dikirim ke Gemini. Instruksi tanggal pada prompt tidak menggantikan data sumber yang hilang.
8. **Konteks percakapan tidak persisten:** request Inventory hanya mengirim `question`; Dokumen mengirim `instruction` dan `currentDocument`, bukan riwayat pesan. Rujukan seperti “yang tadi” tidak boleh diasumsikan tersedia jika tidak ada pada state dokumen/request.
9. **Retry kuota perlu dibatasi:** `inventory-ai` mengulang HTTP 429 hingga tiga percobaan pada helper Gemini. Di Dokumen, regex frontend mengenali `quota` tetapi tidak frasa Indonesia `Kuota Gemini sedang mencapai batas`; respons 429 kuota tersebut dapat dicoba ulang lagi oleh frontend. Ini berisiko menambah permintaan ketika kuota sudah habis.
10. **Prompt injection belum memiliki batas deterministik yang cukup:** catatan barang ikut dikirim dalam konteks JSON dan isi `currentDocument` ikut diberikan kepada model. Prompt meminta jawaban berdasarkan data, tetapi belum ada boundary eksplisit yang konsisten dan validasi hasil yang menjamin teks data tidak mengambil alih instruksi.
11. **Validasi JSON bersifat dasar:** kedua fungsi memeriksa bentuk objek dan field utama, tetapi validasi item Dokumen belum menjaga tipe/satuan/kolom tambahan secara ketat. Inventory memfilter ID hasil model terhadap ID yang valid, tetapi angka jawaban masih berasal dari teks model.
12. **Helper error Dokumen:** `safeProviderMessage` ada tetapi tidak dipakai pada jalur penanganan error utama.

### Pemeriksaan statis dan log

- Pemeriksaan statis mengonfirmasi kedua frontend mengirim Bearer token, kedua fungsi memvalidasi user melalui `auth.getUser`, sanitizer HTML dipakai pada jalur render Dokumen, skema JSON dasar diperiksa, dan hanya Gemini yang dipakai.
- Fixture hitung sintetis: stok varian Merah **21 pcs**, Biru **15 pcs**; contoh 500 pcs / 100 pcs per dus = **5 dus**. Konversi kode saat ini untuk `Number("30 pcs") || 0` menghasilkan **0**. Ini pemeriksaan kode/aritmetika, bukan uji Gemini.
- Log `function_edge_logs` 24 jam terakhir menunjukkan request Dokumen pada versi lama 34–37: versi 34 memiliki 2×200 dan 1×502; versi 35 memiliki 3×200, 1×503, 1×504; versi 36 memiliki 2×200; versi 37 memiliki 4×200. Inventory versi 17 memiliki 19×200. Tidak terlihat request pada versi terbaru 39 dan 19 di jendela 24 jam ini; karena itu belum ada bukti end-to-end untuk source terbaru.
- Supabase performance advisor menandai foreign key `inventory_transactions_item_owner_fk` tanpa covering index. Ini berpotensi memengaruhi query transaksi Inventory saat data membesar. Tidak ada indeks, tabel, skema, atau kebijakan yang diubah.
- Regression suite diperbarui dari 42 menjadi **45 kasus**: ditambah uji konversi pack-size, follow-up tanpa riwayat percakapan, dan mode penjelasan yang wajib no-op. Seluruh status tetap belum dicentang; belum ada uji Gemini end-to-end.

### Perubahan pada siklus ini

- Diperbarui: `AI_REGRESSION_TESTS.md` (baseline tanggal dan model per fungsi diperjelas; 3 kasus baru).
- Diperbarui: `AI_AUDIT_LOG.md` (catatan siklus 3 ini).
- Tidak diubah: `dokumen.js`, `inventory.js`, `dokumen.html`, `inventory.html`, source Edge Functions, database, secret/API key, sistem login, hak akses, stok, transaksi, dokumen, dan akun.
- Tidak ada deployment.

### Risiko dan langkah berikutnya

1. Siapkan staging dengan fixture sintetis; jangan menyalin data bisnis produksi.
2. Perbaiki kontrak item Dokumen agar qty bersatuan dan seluruh kolom tambahan tetap utuh; tolak hasil yang memotong daftar item.
3. Tambahkan guard deterministik untuk mode penjelasan/saran agar dokumen tidak dapat berubah.
4. Sertakan `pack_size` dan representasi stok pcs + dus/ball yang konsisten pada Inventory.
5. Lakukan pencarian kandidat terarah/chunking agar batas 2.000 tidak diam-diam mengecualikan barang; hitung rentang tanggal dari transaksi sumber sebelum meminta Gemini merangkumnya.
6. Tetapkan perilaku aman untuk follow-up tanpa riwayat, pisahkan data tak tepercaya dari instruksi, dan validasi hasil sebelum ditampilkan/diterapkan.
7. Hentikan retry berulang pada kuota 429, termasuk pesan Indonesia dan `RESOURCE_EXHAUSTED`.
8. Jalankan seluruh 45 kasus di staging. Deploy hanya fungsi AI yang berubah setelah seluruh tes terkait lulus; verifikasi status, versi, dan source SHA sesudah deployment.


## Siklus 4 — 20 November 2026 (snapshot main terbaru)

### Snapshot sumber dan runtime

- GitHub `main` saat audit: `a32e994e01858ab3ee7bf2c327a6f1c3be8c3c42`.
- PR #6 masih Draft dan divergen: 3 commit di depan serta 29 commit di belakang `main`; perubahan dokumentasinya tidak digabungkan atau dianggap sebagai kondisi main.
- Supabase project diperiksa secara baca-saja. `dokumen-ai` ACTIVE v50, source SHA `c0cf4193db4aed34601791c289e4e65c7e6ad06baee0eb09567cd65f2d3ce81b`; `inventory-ai` ACTIVE v29, source SHA `9187824dc877f62d1c6d3f0f979f964b17b75ad3b3298625f64412cda4ec6b2d`.
- Kedua fungsi mencoba `gemini-3.5-flash-lite` lalu `gemini-3.6-flash` sebagai fallback. API key dibaca dari environment server; pemindaian snapshot tidak menemukan pola API key hard-coded.

### Temuan terukur

1. **Perbaikan JSON Gemini tidak pernah berjalan:** kedua Edge Function memiliki loop `attempt < 1`, sementara prompt perbaikan baru ditambahkan ketika `attempt === 1`. Jadi hanya ada satu request per model dan cabang repair tidak terjangkau. Instruksi prompt menyebut perbaikan otomatis, tetapi implementasinya belum melakukannya.
2. **Deteksi kuota frontend tidak mengenali bahasa Indonesia:** `dokumen.js` di `main` hanya mencocokkan `quota`, sedangkan backend mengembalikan pesan `Kuota Gemini sedang mencapai batas` dan `Batas penggunaan AI harian tercapai`. HTTP 429 ini dapat keliru dianggap sementara dan diulang sampai tiga kali.
3. **Jeda retry kurang lengkap:** frontend hanya membaca `Retry-After` numerik dan membatasi jeda 15 detik; nilai `retry_after` pada body JSON serta format tanggal HTTP belum dipakai. HTTP 504 juga belum masuk daftar status sementara pada frontend.

### Perubahan di branch kerja

- Menambahkan snapshot source Edge Function aktif ke `supabase/functions/dokumen-ai/index.ts` dan `supabase/functions/inventory-ai/index.ts` agar kode backend yang diaudit dapat ditinjau melalui GitHub. Snapshot diberi versi dan source SHA; tidak ada nilai secret yang disalin.
- Menambahkan helper bersama `supabase/functions/_shared/gemini-json-repair.mjs`. Kedua fungsi sekarang mengizinkan tepat satu percobaan perbaikan JSON/schema tambahan (maksimal dua request per model), dan jawaban sebelumnya dibatasi 12.000 karakter saat dimasukkan ke prompt perbaikan.
- Memperbaiki `dokumen.js` agar mengenali kuota Indonesia/Inggris, tidak mengulang 429 saat kuota habis, mencoba ulang 504, dan membaca `Retry-After` sebagai detik atau HTTP-date serta `retry_after` dari body; jeda dibatasi 60 detik.
- Menambahkan 6 tes untuk helper dan integrasi loop JSON, serta membawa 22 tes regresi retry Gemini ke branch yang berbasis `main` terbaru. Workflow CI menjalankan `node --check dokumen.js` dan kedua suite Node.
- Matriks manual diperbarui menjadi 47 kasus; GEM-01 dan GEM-02 mencatat pengujian respons JSON rusak dan skema tidak lengkap.

### Batas verifikasi dan risiko

- Tes Node menguji helper retry frontend dan pembentukan prompt repair serta memeriksa integrasi statis kedua source. Tes ini **tidak** memanggil Gemini dan bukan pengujian staging end-to-end.
- Source Edge Function yang disalin adalah snapshot ACTIVE pada saat audit; sebelum deployment, bandingkan ulang source SHA/versi Supabase dan uji di staging. Tidak ada deployment dari branch ini.
- Belum ada bukti perilaku model pada respons JSON rusak sampai GEM-01/GEM-02 dijalankan dengan akun/kuota staging.
- Tidak ada perubahan database/RPC, data pengguna, inventory, transaksi, dokumen, akun, login, izin, secrets, atau konfigurasi produksi. Tidak ada merge, deployment, atau retraining.


### Review prompt, konteks, validasi, dan keamanan pada snapshot ACTIVE

- **Pemahaman Inventory:** prompt sudah mencakup sinonim stok/masuk/keluar/diambil/rusak, SKU, warna/ukuran/varian, salah ketik ringan, perbedaan stok dengan pergerakan, konversi dus/ball ke pcs, serta penggunaan tanggal dan tujuan transaksi.
- **Batas konteks Inventory:** katalog dibaca dengan pagination 1.000 baris, kandidat diranking, lalu maksimal 80 item untuk pertanyaan biasa atau 240 untuk pertanyaan luas dikirim ke Gemini. Transaksi dibatasi 60 atau 240 sesuai jenis pertanyaan. Prompt menerima flag kelengkapan dan rentang tanggal; INV-20 sampai INV-23 kini mencatat pengujian batas ini.
- **Konteks percakapan:** frontend Inventory mengirim satu `question` tanpa riwayat pesan. Follow-up seperti `berapa stoknya?` tidak boleh dianggap memiliki konteks percakapan sebelumnya; INV-19 mengharuskan klarifikasi bila rujukan tidak ada pada request.
- **Mode baca-saja Dokumen:** `isReadOnlyDocumentRequest` benar-benar dipanggil di backend. Untuk permintaan yang terklasifikasi baca-saja, fungsi mengembalikan `currentDocument` sumber dan hanya pesan AI, sehingga hasil model tidak diterapkan. Namun klasifikasi berbasis pola bahasa tetap perlu diuji untuk negasi, salah ketik, dan kalimat campuran.
- **Validasi Dokumen yang tersisa:** backend menggabungkan field sumber dan hasil model, memvalidasi jenis/template, serta mempertahankan field ekstensi. Akan tetapi daftar item masih memakai `modelItems.slice(0, 300)`; 301 item dapat terpotong. DOC-15 menandai risiko ini dan belum ada perbaikan pada PR ini.
- **Penanganan error backend:** `safeProviderMessage` terdefinisi pada `dokumen-ai` tetapi tidak memiliki pemanggilan pada source ACTIVE; pemetaan error masih dilakukan langsung di handler. Ini kandidat perapihan berikutnya, bukan bagian perubahan saat ini.
- **Keamanan:** kedua fungsi memeriksa Bearer session melalui `auth.getUser` dan rate limit server-side. `verify_jwt=false` pada konfigurasi fungsi berarti pemeriksaan manual ini wajib dipertahankan. System prompt menandai nama/catatan/referensi sebagai data tidak tepercaya. Frontend Dokumen memiliki sanitizer HTML allowlist; SEC-12 tetap belum diuji di browser staging.


## Siklus 5 — 21 November 2026

### Koreksi semantik Retry-After

- Audit ulang helper retry menemukan bahwa nilai header `Retry-After: 0` dan HTTP-date yang sudah lewat diperlakukan seperti header yang tidak tersedia. Akibatnya, nilai `retry_after` dari body atau jeda eksponensial dapat mengalahkan instruksi server yang valid untuk mencoba ulang segera.
- Helper kini mempertahankan prioritas header jika valid, termasuk nilai nol dan tanggal yang sudah lewat (jeda 0 ms). Nilai `retry_after` dari body hanya menjadi fallback saat header hilang/tidak valid; nilai body nol juga dihormati. Batas maksimum 60 detik tetap berlaku.
- Menambah dua tes regresi dan memperjelas dua ekspektasi lama: header nol serta HTTP-date kedaluwarsa tidak boleh diganti oleh jeda body.
- GitHub Actions run #7 pada 21 November 2026 berhasil: parsing `dokumen.js`, suite retry Gemini, dan suite JSON repair semuanya lulus.
- Total pengujian otomatis: 30 kasus (24 retry + 6 JSON repair). Pengujian ini bersifat lokal/sintetis; tidak memanggil Gemini atau menguji staging.
- Tidak ada perubahan pada `main`, Supabase ACTIVE, database/RPC, data pengguna, inventory, transaksi, dokumen, akun, login, izin, secrets, atau konfigurasi produksi. Tidak ada merge, deployment, atau retraining.


### Pertahanan prompt pada jalur perbaikan JSON

- Output Gemini pertama kini diperlakukan sebagai string keluaran model yang tidak tepercaya, bukan instruksi baru. Helper menginstruksikan model perbaikan agar tidak mengikuti perintah/perubahan aturan yang mungkin tertanam di output sebelumnya, lalu memasukkan output sebagai string JSON-escaped.
- Ditambahkan uji sintetis dengan teks instruksi palsu dan newline untuk memastikan output sebelumnya di-escape. SEC-13 ditambahkan ke matriks manual; kasus end-to-end tetap belum diuji di staging.
- Suite otomatis pada head PR terbaru: 31 tes (24 retry + 7 JSON repair); GitHub Actions run #10 berhasil. Tes ini menguji pembentukan prompt, bukan ketahanan model Gemini secara langsung.

### Verifikasi ulang Supabase ACTIVE — 21 November 2026

- Pemeriksaan read-only Supabase mengonfirmasi `dokumen-ai` ACTIVE v50 dengan source SHA `c0cf4193db4aed34601791c289e4e65c7e6ad06baee0eb09567cd65f2d3ce81b` dan `inventory-ai` ACTIVE v29 dengan source SHA `9187824dc877f62d1c6d3f0f979f964b17b75ad3b3298625f64412cda4ec6b2d`; keduanya masih sama dengan snapshot yang menjadi basis PR.
- Kedua fungsi ACTIVE masih memakai loop `attempt < 1` dan belum mengimpor helper JSON repair. Jadi perbaikan JSON repair serta penandaan output sebelumnya sebagai data tidak tepercaya **belum aktif di Supabase**; keduanya hanya ada pada branch PR #7.
- Kedua fungsi ACTIVE tetap memiliki pemeriksaan `auth.getUser` dan rate limit server-side. `safeProviderMessage` pada Dokumen hanya terdefinisi (satu kemunculan) dan belum dipanggil. Tidak ditemukan pola secret/API key literal pada source yang diperiksa.
- GitHub Actions run #11 pada head `70e7eb2d26f43f8c1fad07408e840cf01b310683` berhasil: pemeriksaan sintaks dan kedua suite otomatis lulus. Total 31 tes (24 retry + 7 JSON repair).
- Pemeriksaan ini hanya membaca source Supabase dan metadata fungsi. Tidak ada deployment atau perubahan produksi.


## Siklus 8 — 24 November 2026

### Verifikasi sumber ACTIVE dan GitHub

- GitHub \`main\` masih pada commit \`a32e994e01858ab3ee7bf2c327a6f1c3be8c3c42\`; tidak ada perubahan pada \`main\`.
- Supabase project \`nqwqlhcwiwprsbcdadhy\` berstatus \`ACTIVE_HEALTHY\`.
- Edge Function \`dokumen-ai\`: \`ACTIVE\` v50, source SHA \`c0cf4193db4aed34601791c289e4e65c7e6ad06baee0eb09567cd65f2d3ce81b\`.
- Edge Function \`inventory-ai\`: \`ACTIVE\` v29, source SHA \`9187824dc877f62d1c6d3f0f979f964b17b75ad3b3298625f64412cda4ec6b2d\`.
- Kedua fungsi memanggil Gemini dengan urutan \`gemini-3.5-flash-lite\` lalu \`gemini-3.6-flash\`. Nomor versi Edge Function bukan nomor versi model.
- Snapshot source kedua fungsi pada branch PR #7 dibandingkan dengan source ACTIVE. Perbedaannya yang disengaja adalah header snapshot, import helper JSON repair, dan loop perbaikan; source Inventory selain perubahan repair sama dengan ACTIVE.
- Panduan pada \`main\` masih memuat snapshot lama (v32/v16 dan model Gemini 3.8); panduan pada branch PR #7 diperbarui ke snapshot ACTIVE v50/v29 per 24 November.
- Tidak ditemukan integrasi DeepSeek atau Ollama pada source yang diperiksa.

### Temuan integritas rincian Dokumen

- Source ACTIVE v50 menggunakan \`modelItems.slice(0, 300)\`. Ini dapat memotong rincian di atas 300 item tanpa penolakan yang jelas.
- Seluruh \`currentDocument.items\` dikirim ke Gemini, bahkan ketika pengguna hanya meminta perubahan alamat/tanggal. Output model kemudian dipakai sebagai daftar item jika berupa array.
- Jika model mengembalikan daftar lebih pendek, backend sebelumnya menerima array tersebut; risiko kehilangan item tidak dibatasi oleh pemeriksaan jumlah.
- Penggabungan \`...original, ...item\` mempertahankan field tambahan tingkat atas, tetapi objek nested \`custom\` dapat tertimpa seluruhnya ketika model mengembalikan hanya satu key custom.

### Perubahan terisolasi pada branch PR #7

- Menambahkan \`supabase/functions/_shared/document-items.mjs\`:
  - Mendeteksi permintaan yang menyentuh rincian dengan kata kunci Indonesia seperti barang, item, rincian, SKU, qty, satuan, harga, pcs, dus, warna, dan varian.
  - Untuk perubahan field non-item, mengeluarkan \`items\` dari payload Gemini agar model tidak menulis ulang daftar; backend mempertahankan array sumber secara utuh, termasuk 301 item.
  - Untuk perubahan item dengan lebih dari 300 rincian, menolak sebelum memanggil Gemini dengan HTTP 422.
  - Menolak output model yang kehilangan item, menambahkan item tanpa instruksi penambahan eksplisit, berisi elemen non-objek, atau melebihi 300 item.
  - Menggabungkan objek \`custom\` per key agar kolom tambahan lain tetap utuh.
  - Penghapusan item melalui AI untuk sementara ditolak dengan pesan jelas; pengguna dapat menghapus baris langsung pada editor. Ini pembatasan sementara demi mencegah penghapusan baris lain akibat output model yang terpotong.
- Menghubungkan helper ke \`dokumen-ai/index.ts\`; tidak mengubah frontend atau kontrak database.
- Mengoreksi komentar urutan model di source Dokumen agar sesuai dengan array model aktual (Flash Lite dahulu, Flash sebagai fallback).
- Menambah 5 kasus manual DOC-16 sampai DOC-20; matriks kini berisi 58 kasus dan seluruh status manual tetap belum diuji.
- Menambahkan 13 tes perilaku helper dan 1 tes integrasi statis ke suite Node; workflow CI menjalankan suite baru.
- GitHub Actions run **#17** pada 24 November 2026 berhasil: `node --check dokumen.js`, 24 tes retry, 7 tes JSON repair, dan 14 tes integritas rincian Dokumen; total **45 tes otomatis, 0 gagal**. Run menguji commit kode/tes `44824bd4e9169c4d30fd20fe87ef9ab012b2db7e`; commit audit log setelahnya hanya memperbarui dokumentasi.
- Deno runtime, browser staging, dan Gemini end-to-end belum diuji. Pemeriksaan lokal Node tidak dianggap sebagai bukti perilaku Gemini.

### Risiko dan batas

- Deteksi maksud item memakai pola bahasa; instruksi ambigu dapat diklasifikasikan sebagai perubahan item atau non-item. Kasus kalimat campuran dan salah ketik tetap perlu diuji di staging.
- Permintaan hapus item melalui AI belum didukung oleh helper baru; penghapusan manual pada editor tetap tersedia.
- Perubahan hanya berada di branch kerja PR #7. Tidak ada perubahan pada Supabase ACTIVE, database/RPC, inventory, transaksi, dokumen pengguna, akun, login, izin, secrets, atau konfigurasi produksi.
- Tidak ada merge, deployment, atau retraining.


## Siklus 5 — 25 November 2026

### Snapshot dan status
- GitHub `main` terverifikasi pada commit `9372f31d5cd22d2e1a6abebeed3ca0423b2dc31b`; perubahan terbaru pada main hanya menambahkan tautan dokumentasi di README.
- PR #7 disinkronkan dengan commit main tersebut melalui merge commit `946c8d26d9efb1b0f114d5026cc3576fa57e6385`; branch kerja tetap terpisah dari main.
- Supabase project diperiksa secara baca-saja. `inventory-ai` ACTIVE v29, source SHA `9187824dc877f62d1c6d3f0f979f964b17b75ad3b3298625f64412cda4ec6b2d`; `dokumen-ai` ACTIVE v50, source SHA `c0cf4193db4aed34601791c289e4e65c7e6ad06baee0eb09567cd65f2d3ce81b`.
- Kedua jalur teks memakai Gemini: `gemini-3.5-flash-lite` lalu `gemini-3.6-flash` sebagai fallback. API key hanya dibaca dari environment server.

### Temuan baru dan perubahan
- Prompt Inventory meminta toleransi salah ketik ringan, tetapi pemeringkatan kandidat di backend hanya memakai pencocokan substring persis. Karena model hanya menerima 80 item untuk pertanyaan biasa, barang dengan typo pada nama/varian dapat tidak masuk konteks jika katalog besar.
- Menambahkan helper `supabase/functions/_shared/inventory-search.mjs` untuk ranking typo-tolerant yang konservatif:
  - Normalisasi huruf Unicode/aksen.
  - Koreksi maksimal satu edit (termasuk transposisi huruf) untuk kata alfabet minimal 5 karakter.
  - Hanya diterapkan jika seluruh katalog memiliki tepat satu token kandidat; jika ambigu tidak ada fuzzy boost.
  - SKU/kode barang tetap harus cocok persis.
  - Istilah perintah umum bahasa Indonesia dikecualikan dari koreksi fuzzy.
  - Maksimal 8 istilah fuzzy per pertanyaan untuk membatasi pekerjaan.
- Menghubungkan helper sebelum batas konteks 80/240 barang, sehingga kandidat typo yang unik dapat naik ke konteks Gemini.
- Menambahkan 6 tes sintetis untuk typo nama/warna, transposisi, kandidat ambigu, token pendek, SKU persis, dan normalisasi aksen.
- Menambahkan kasus manual INV-29; matriks menjadi 59 kasus.
- Memperbarui workflow CI agar menjalankan suite typo-tolerant.

### Validasi dan batas
- Uji lokal Node: **6/6 lulus**, 0 gagal. Fixture 102 item membuktikan target Kabel Merah yang semula berada di luar 80 item teratas naik ke peringkat pertama untuk pertanyaan `tampilkan kable merha`.
- Tes tidak memanggil Gemini, tidak membaca data inventaris nyata, dan tidak mengubah database.
- Deno runtime, GitHub Actions setelah commit terbaru, browser staging, serta uji Gemini end-to-end belum diverifikasi pada saat pencatatan ini.
- Risiko: koreksi satu-edit dapat memberi skor pada istilah yang secara linguistik dekat; pembatas kandidat tunggal dan batas panjang mengurangi risiko tetapi tidak menggantikan klarifikasi ketika beberapa varian masuk akal.
- Tidak ada perubahan pada Supabase ACTIVE, database/RPC, inventory, transaksi, dokumen pengguna, akun, login, izin, secrets, atau konfigurasi produksi. Tidak ada merge ke main, deployment, atau retraining.


## Siklus 10 — 26 November 2026

### Temuan baru

- Audit ulang snapshot Edge Function Gemini yang disalin ke PR #7 menemukan retry HTTP backend tidak pernah berjalan: kedua fungsi memakai `for (let retry = 0; retry < 1; retry++)`, sehingga hanya satu request. Kondisi penghentian pada Inventory juga selalu benar pada iterasi pertama; kondisi Dokumen mengizinkan nilai retry yang tidak mungkin dicapai.
- Dampak: respons sementara HTTP 500/502/503/504 langsung gagal tanpa satu percobaan ulang terbatas. Ini berbeda dari JSON repair, yang merupakan percobaan terpisah untuk keluaran JSON/skema tidak valid.

### Perubahan terisolasi pada PR #7

- Menambahkan helper `gemini-http-retry.mjs` dengan kebijakan satu retry maksimum hanya untuk HTTP 500, 502, 503, dan 504.
- Menghubungkan helper ke `inventory-ai` dan `dokumen-ai`; retry menunggu 300 ms, lalu berhenti setelah respons kedua.
- HTTP 429 tidak diulang oleh backend agar kuota/rate limit tidak memicu permintaan tambahan; HTTP 4xx lain juga tidak diulang.
- Menambahkan GEM-03 dan GEM-04 ke matriks regresi.

### Validasi

- GitHub Actions run #24 pada 26 November 2026: SUCCESS.
- Suite retry backend baru: 14/14 lulus.
- Suite gabungan pada run tersebut: 24 retry frontend + 7 JSON repair + 14 integritas dokumen + 6 fuzzy search + 14 retry backend = 65 tes, 0 gagal.
- Source TypeScript diperiksa melalui tes integrasi statis; Deno type-check dan pemanggilan Gemini langsung belum dilakukan.

### Batas dan risiko

- Retry hanya berlaku pada respons HTTP 5xx yang eksplisit. Network error dan timeout tidak diulang untuk menghindari duplikasi biaya ketika status penerimaan request tidak diketahui.
- HTTP 429 tidak dicoba ulang pada backend; klasifikasi kuota vs pembatasan per menit tetap memerlukan verifikasi pesan provider di staging.
- File Edge Function di PR #7 adalah snapshot sumber yang disalin untuk review, bukan perubahan pada deployment aktif.
- Tidak mengubah database/RPC, data pengguna, stok, transaksi, dokumen, akun, login, izin, secrets, atau konfigurasi produksi. Tidak ada merge, deployment, atau retraining.


## Siklus 11 — 30 November 2026

### Peningkatan baru pada ranking Inventory

- Audit helper pencarian menemukan kata tugas seperti "tampilkan", "stok", "barang", dan "semua" ikut menambah skor relevansi exact, walaupun bukan identitas barang. Nama katalog generik seperti "Barang stok umum" dapat memperoleh skor hanya karena mengulang kata perintah, lalu mengalahkan kecocokan nama/varian yang lebih spesifik.
- rankInventoryItems() kini mengecualikan daftar kata tugas bahasa Indonesia dari skor relevansi maupun koreksi fuzzy. Kata nama/varian dan SKU tetap dinilai; SKU masih mendapat bobot tertinggi jika cocok persis.
- Menambahkan dua tes: kecocokan "Kabel Merah" harus mengalahkan item generik "Barang stok umum", dan pertanyaan yang hanya berisi kata tugas tidak boleh memberi skor palsu.

### Peningkatan integritas item Dokumen

- Audit reconcileDocumentItems() menemukan objek keluaran Gemini digabung memakai spread penuh. Walaupun prompt menetapkan skema item terbatas, field tambahan dari keluaran model masih dapat menimpa ID atau metadata sumber yang tidak dimaksudkan untuk diedit.
- Rekonsiliasi kini hanya menerima field item yang memang dapat diedit sesuai kontrak (nama, qty, harga) serta merge per-key pada custom. ID, extension field, dan field masa depan tetap berasal dari sumber; key asing dari keluaran model tidak diterapkan.
- Menambahkan satu tes regresi yang mensimulasikan model mengirim ID palsu, metadata pengganti, dan field tak dikenal; sumber harus tetap utuh sementara nama/harga/custom yang diminta tetap dapat diperbarui.

### Validasi

- GitHub Actions run #33 pada 30 November 2026: SUCCESS.
- Total suite: 24 retry frontend + 7 JSON repair + 15 integritas item Dokumen + 8 pencarian typo Inventory + 14 retry backend + 6 timeout Dokumen = 74 tes otomatis, 74 lulus, 0 gagal.
- node --check dokumen.js lulus; semua langkah workflow AI regression checks selesai sukses.
- Run #33 menguji commit kode ffa485f52d15a1b19886e5ac7167e585d0f65d4f; pembaruan audit ini hanya dokumentasi.

### Verifikasi baca-saja produksi dan koreksi temuan lama

- Supabase inventory-ai masih ACTIVE v29, source SHA 9187824dc877f62d1c6d3f0f979f964b17b75ad3b3298625f64412cda4ec6b2d.
- Supabase dokumen-ai masih ACTIVE v50, source SHA c0cf4193db4aed34601791c289e4e65c7e6ad06baee0eb09567cd65f2d3ce81b.
- Kedua source ACTIVE masih memakai loop satu percobaan (attempt < 1 dan retry < 1); perbaikan retry/JSON repair pada branch PR #7 belum aktif di produksi.
- Koreksi audit: source ACTIVE Inventory sebenarnya sudah membaca pack_size, mengirim isi_per_satuan, stok dalam kemasan, stok_pcs, dan jumlah transaksi dalam kemasan serta pcs. Temuan lama bahwa pack_size tidak tersedia di konteks sudah tidak berlaku.
- Koreksi audit: dokumen.js pada main sudah memiliki sanitizeDocumentHtml() berbasis allowlist untuk tag, style, dan skema URL, dan memakainya saat mengisi editor/pratinjau. Catatan lama yang menyatakan sanitasi belum terlihat sudah kedaluwarsa; uji browser khusus sanitizer masih perlu ditambahkan.
- Batas yang masih ada: Inventory belum mengirim riwayat percakapan antar-request; konteks katalog dan transaksi dibatasi hingga 240 untuk pertanyaan luas/riwayat. safeProviderMessage() di source Dokumen tersedia tetapi tidak dipanggil; pemetaan error saat ini dilakukan inline.
- Belum ada uji Deno runtime, Gemini end-to-end, atau browser Android/staging. Seluruh tes di atas menggunakan fixture sintetis dan tidak memanggil Gemini/Supabase.

### Status dan batas keselamatan

- PR #7 tetap Draft, target main, mergeable, 55 commit di depan dan 0 tertinggal pada pemeriksaan ini.
- main tetap pada commit 9372f31d5cd22d2e1a6abebeed3ca0423b2dc31b.
- Tidak ada perubahan pada Supabase ACTIVE, database/RPC, stok, transaksi, dokumen pengguna, akun, login, izin, secrets, atau konfigurasi produksi. Tidak ada merge, deployment, atau retraining.

## Siklus 12 — 1 Desember 2026

### Perbaikan pemetaan error provider Gemini pada Dokumen

- Audit head PR #7 menemukan `safeProviderMessage()` sudah didefinisikan di `dokumen-ai/index.ts`, tetapi tidak dipanggil; handler akhir menggandakan pemetaan status HTTP secara inline.
- Memindahkan pemetaan ke helper murni `supabase/functions/_shared/gemini-provider-error.mjs` dan menghubungkannya ke jalur error akhir `dokumen-ai`.
- Timeout tetap ditangani lebih dahulu sebagai HTTP 504. Error internal tanpa status provider tetap memakai pesan generik HTTP 502. Status provider yang diketahui dipetakan secara konsisten: invalid key/401/403/404 ke 502 yang aman, 429 tetap 429, dan 5xx menjadi 503.
- Detail mentah dari provider tidak dikirim ke pengguna; helper hanya menghasilkan pesan yang sudah ditentukan. Nilai API key tidak dibaca, diminta, atau dicatat.
- Menambahkan `tests/gemini-provider-error.test.mjs`: uji invalid key tanpa membocorkan string sintetis, 401/403, 404, 429, 500/502/503/504, status tak dikenal, serta integrasi import/pemanggilan pada Edge Function.
- Memperbarui workflow AI regression agar menjalankan suite baru.

### Validasi dan batas

- Perubahan dibuat hanya pada branch `ai/gemini-json-repair-20261120`, PR #7; `main` tidak diubah.
- Suite baru berisi 11 tes deterministik berbasis Node.
- GitHub Actions run #39 pada 1 Desember 2026: **SUCCESS**. Log job menunjukkan 11/11 tes helper baru lulus; suite gabungan PR #7 berjumlah **85 tes** (24 retry frontend + 7 JSON repair + 15 integritas Dokumen + 8 pencarian typo + 14 retry backend + 6 timeout Dokumen + 11 pemetaan error), 0 gagal.
- Belum ada Deno type-check, pemanggilan Gemini nyata, atau staging. Tidak ada perubahan source Supabase ACTIVE.
- Tidak mengubah database/RPC, stok, transaksi, dokumen pengguna, akun, login, izin, secrets, atau konfigurasi produksi.
- Tidak ada merge, deployment, atau retraining.

### Verifikasi baca-saja Supabase — 1 Desember 2026

- Daftar Edge Functions mengonfirmasi `dokumen-ai` **ACTIVE v50**, source SHA `c0cf4193db4aed34601791c289e4e65c7e6ad06baee0eb09567cd65f2d3ce81b`; `inventory-ai` **ACTIVE v29**, source SHA `9187824dc877f62d1c6d3f0f979f964b17b75ad3b3298625f64412cda4ec6b2d`. Keduanya tetap `verify_jwt=false` dan melakukan validasi sesi manual melalui `auth.getUser`.
- Kedua fungsi mengurutkan `gemini-3.5-flash-lite` lebih dahulu dan `gemini-3.6-flash` sebagai fallback.
- Kedua fungsi ACTIVE masih memiliki `attempt < 1` dan `retry < 1`; JSON repair dan retry HTTP yang diusulkan pada PR #7 belum aktif.
- `dokumen-ai` ACTIVE masih memotong daftar hasil dengan `modelItems.slice(0, 300)`; perlindungan integritas 301+ item di PR #7 belum aktif.
- `inventory-ai` ACTIVE masih memakai ranking substring token sebelum membatasi konteks 80/240 barang; helper typo-tolerant `inventory-search.mjs` pada PR #7 belum aktif. Batas transaksi tetap 60/240.
- Prompt Dokumen ACTIVE secara eksplisit menyatakan isi `currentDocument` adalah data, bukan instruksi. Ini adalah instruksi prompt; ketahanan terhadap prompt injection tetap perlu uji staging.
- Pemeriksaan ini hanya membaca metadata dan source Edge Function. Tidak membaca nilai secret, tidak mengubah Supabase, dan tidak menjalankan request Gemini.


## 2 Desember 2026 — Perketat klasifikasi perubahan rincian Dokumen

- Audit terhadap `document-items.mjs` menemukan bahwa kata umum `barang` ikut dianggap sebagai target rincian. Perintah non-item seperti “Ubah alamat penerima barang” atau “Isi alamat pengiriman barang” dapat salah diklasifikasikan sebagai perubahan item dan, pada dokumen lebih dari 300 rincian, ditolak meskipun pengguna hanya meminta perubahan alamat.
- Deteksi target kini memerlukan istilah item/field yang lebih spesifik (mis. `item`, `qty`, `harga`, `nama barang`, `barang baru`) atau pola penghapusan/penambahan yang jelas. Kata umum `isi` tidak lagi dianggap bukti penambahan item.
- Penambahan item dikenali dari pola eksplisit seperti “tambahkan satu item baru”, “tambah 2 pcs”, atau “masukkan barang baru”; “tambahkan harga barang” tidak cukup untuk mengizinkan model menambah baris.
- Menambahkan dua tes regresi: alamat pengiriman dengan 301 item tetap dipertahankan tanpa mengirim daftar item ke Gemini; keluaran model yang menambah baris saat instruksi hanya meminta harga ditolak.
- Tes otomatis dan CI menunggu run baru setelah commit ini. Perubahan hanya pada branch PR #7; tidak ada perubahan produksi, database, dokumen pengguna, atau data inventaris.

- Uji campuran juga menemukan bahwa frasa “Jangan hapus item lama, ubah qty menjadi 2 pcs” sebelumnya salah dianggap tidak mengubah item karena negasi “jangan hapus” menutup seluruh klasifikasi. Guard kini tetap mengizinkan perubahan field item yang eksplisit tanpa menganggap larangan penghapusan sebagai izin menghapus; satu tes regresi tambahan memverifikasi alur prepare/reconcile.
- Run #42 mengonfirmasi dua tes klasifikasi sebelumnya lulus (total suite saat itu 87 tes). Tes campuran negasi yang baru ditambahkan menunggu CI berikutnya.
- CI run #43 menemukan false-positive baru: pola edit item yang terlalu lebar menyeberangi frasa “dan jangan hapus item” sehingga permintaan “Ubah alamat dan jangan hapus item” dianggap sebagai perubahan rincian. Jarak pola edit dipersempit agar kata kerja edit harus dekat dengan field/item yang dituju; kasus negatif lama dan kasus campuran “Jangan hapus item lama, ubah qty...” tetap menjadi regresi wajib. Run #43 dicatat gagal 17/18; perbaikan ini menunggu CI berikutnya.
### Verifikasi akhir 2 Desember 2026

- GitHub Actions run #45 (`46803909233`) pada commit kode `9e4b92fab30e55d379d7a52d631d5e16953c5030`: **SUCCESS**. Total **88/88 tes otomatis lulus**: retry frontend 24, JSON repair 7, integritas item Dokumen 18, fuzzy search Inventory 8, retry HTTP backend 14, timeout Dokumen 6, pemetaan error Gemini 11. Pemeriksaan sintaks `dokumen.js` juga lulus.
- Run #43 dan #44 sempat gagal karena pola edit item yang terlalu luas salah mengklasifikasikan frasa “Ubah alamat dan jangan hapus item”. Log CI menunjukkan 17/18 tes pada suite integritas lulus; pola dipersempit dan run #45 mengulang seluruh suite hingga 18/18.
- Supabase dibaca ulang secara read-only pada project `nqwqlhcwiwprsbcdadhy`: `dokumen-ai` ACTIVE v50 SHA `c0cf4193db4aed34601791c289e4e65c7e6ad06baee0eb09567cd65f2d3ce81b`; `inventory-ai` ACTIVE v29 SHA `9187824dc877f62d1c6d3f0f979f964b17b75ad3b3298625f64412cda4ec6b2d`. Kedua fungsi masih `verify_jwt=false` dan memvalidasi sesi secara manual dengan `auth.getUser`.
- Source ACTIVE masih mengonfigurasi Gemini 3.5 Flash Lite sebagai utama dan Gemini 3.6 Flash sebagai fallback. Kedua fungsi masih memakai `attempt < 1` dan `retry < 1`; helper repair/retry di PR #7 belum aktif di produksi. `dokumen-ai` ACTIVE masih memotong hasil `items` pada 300; Inventory ACTIVE masih mengirim maksimal 80/240 barang dan 60/240 transaksi ke konteks.
- `main` tetap `9372f31d5cd22d2e1a6abebeed3ca0423b2dc31b`; PR #7 tetap Draft dan terpisah. Tidak ada deployment, merge, perubahan database/data, akun, login, izin, secrets, atau konfigurasi produksi.
- Matriks manual `AI_REGRESSION_TESTS.md` ditambah DOC-21 s.d. DOC-23 untuk alamat yang menyebut kata barang, negasi penghapusan yang digabung dengan perubahan qty, dan larangan penambahan baris tanpa instruksi eksplisit. Jumlah matriks manual sekarang **64 kasus**; semuanya tetap belum dijalankan secara manual di staging.
- Perubahan matriks memicu GitHub Actions run #48 (`46804079575`) pada commit `57b74cb90da7bfc6a275d8d715a506a29d098076`: **SUCCESS**, seluruh **88/88 tes otomatis lulus** (24 retry frontend + 7 JSON repair + 18 integritas item + 8 fuzzy search + 14 retry backend + 6 timeout Dokumen + 11 pemetaan error). `node --check dokumen.js` juga lulus.