# Navier–Stokes 3D

Laboratorium fluida interaktif untuk menjelaskan pertanyaan regularitas Navier–Stokes 3D. Fokusnya adalah partikel yang hidup, lima preset singkat, dan kontrol yang bisa dipakai sambil presentasi.

## Tujuan dan pilihan desain

- Pertanyaan yang dibawa ke layar: **Bisakah aliran mulus meledak dalam waktu berhingga?**
- Tangki partikel memenuhi layar; penjelasan persamaan ada di modal agar layar utama tetap menjadi pendamping pembicara.
- Warna partikel berubah dari cyan dan teal ke emas lalu merah muda saat kecepatan relatif model meningkat.
- Lima preset membuat aliran rapi, pusaran, aliran di sekitar rintangan, perbandingan kekentalan, dan inti pusaran yang menyempit mudah dilihat.
- Semua angka kecepatan dan energi berasal dari partikel ilustratif di halaman ini. Angka itu relatif terhadap model, bukan data CFD.

## Fitur

- Adegan Three.js r147 dengan partikel, jejak, pusaran, tangki, dan kamera orbit saat `lib/three.min.js` tersedia.
- Preset: Aliran Tenang, Pusaran, Tabrak Rintangan, Kental vs Encer, dan Nyaris Meledak.
- Mode Aduk Fluida dan Putar Kamera, slider untuk kekentalan, kecepatan aliran, jumlah partikel, dan jejak.
- Tambah sampai enam pusaran, rintangan, jeda, ulangi, putar otomatis, timer 75 detik, snapshot PNG, dan panic reset.
- Modal sains dengan persamaan, arti suku yang bisa dipilih, status klaim, dan sumber.
- Tampilan ponsel memiliki kontrol sentuh dan panel instrumen yang dapat diciutkan.
- Jika pustaka Three.js tidak ada atau WebGL gagal, halaman tetap menampilkan fallback partikel 2D dengan pemberitahuan yang jelas.

## Menjalankan

Buka `index.html` langsung untuk menjalankan versi statis dan offline. Atau, dari folder proyek jalankan server lokal:

```sh
python3 -m http.server 8000
```

Lalu buka `http://localhost:8000`.

**Build Three.js r147 sudah disertakan** di `lib/three.min.js` (607.784 byte). Header lisensi MIT dan penanda revisi 147 sudah diverifikasi. Perintah unduh berikut hanya diperlukan jika build itu ingin diperoleh ulang:

```sh
mkdir -p lib
curl -L --fail --silent --show-error 'https://cdn.jsdelivr.net/npm/three@0.147.0/build/three.min.js' -o lib/three.min.js
wc -c lib/three.min.js
head -c 90 lib/three.min.js
```

Sumber tersebut adalah build UMD Three.js 0.147.0; header berkas memuat lisensi MIT. Tidak ada CDN, font jarak jauh, atau framework yang dipanggil aplikasi saat runtime. Tidak ada aset eksternal yang diminta saat aplikasi berjalan. Build vendornya menyimpan dua URL literal: namespace XHTML W3C yang dipakai untuk membuat elemen HTML, dan tautan isu GitHub di teks peringatan format renderer; keduanya bukan permintaan jaringan.

## Kontrol

| Tombol | Aksi |
|---|---|
| `1`–`5` | Pilih preset |
| `N` | Preset berikutnya; setelah preset kelima kembali ke aliran tenang |
| `A` | Tukar Kental dan Encer |
| `Space` | Jeda atau lanjut |
| `R` | Ulangi preset aktif |
| `V` | Tambah pusaran, maksimal enam |
| `O` | Nyalakan atau matikan rintangan |
| `P` | Mode presenter |
| `F` | Layar penuh |
| `T` | Timer 75 detik |
| `S` | Modal sains |
| `C` | Simpan snapshot PNG |
| `0` | Panic reset ke Aliran Tenang |
| `Esc` | Tutup modal, keluar dari mode presenter, atau layar penuh |

Seret untuk mengaduk; pilih Putar Kamera dan seret untuk mengorbit. Gulir atau cubit untuk zoom saat adegan 3D tersedia.

## Urutan demo 75 detik

| Waktu | Aksi | Kalimat pendamping |
|---:|---|---|
| 0–10 dtk | Tampilkan Aliran Tenang | “Ini model intuisi partikel untuk satu pertanyaan: bisakah aliran mulus meledak?” |
| 10–22 dtk | Tekan `2` untuk Pusaran | “Gerak fluida membawa kecepatannya sendiri; nonlinearitas membuat lintasan menggulung.” |
| 22–34 dtk | Tekan `3` untuk Tabrak Rintangan | “Di sini aliran membelah dan meninggalkan pusaran jejak.” |
| 34–47 dtk | Tekan `4`, lalu `A` untuk tukar kental dan encer | “Mengubah kekentalan mengubah seberapa kuat pusaran bertahan.” |
| 47–64 dtk | Tekan `5` untuk Nyaris Meledak | “Ini intuisi, bukan solver: inti menyempit, putaran menguat, dan aliran aksial keluar.” |
| 64–75 dtk | Tekan `S` bila perlu, lalu `0` | “Paper mengklaim kasus forced C dan D; statusnya sedang dievaluasi. Kasus unforced A dan B masih terbuka, hadiah belum diberikan.” |

## Naskah presentasi (sekitar 75 detik)

“Navier–Stokes menjelaskan gerak fluida. Bagian yang membuat matematikanya sulit adalah nonlinearitas: fluida yang bergerak juga membawa kecepatannya sendiri. Viskositas menghaluskan perubahan kecepatan, tetapi pertanyaan besarnya adalah apakah penghalusan itu selalu cukup untuk mencegah kecepatan menjadi tak terbatas dalam waktu berhingga di tiga dimensi.

Partikel di layar ini hanya model intuisi. Pada preset terakhir, bayangkan pusaran masuk menuju sumbu, inti radialnya menyempit, putarannya menguat, dan aliran aksial bergerak keluar. Visualisasi ini bukan solver Navier–Stokes dan bukan bukti.

Pada September 2026, paper OpenAI mengklaim hasil untuk kasus dengan gaya luar, alternatif C dan D, dan klaim itu sedang dievaluasi. Kasus tanpa gaya luar, A dan B, masih terbuka. Hadiah belum diberikan.”

## Audit klaim dan akurasi

| Klaim yang tampil | Dasar di patokan |
|---|---|
| Persamaan inkompresibel 3D: `∂u/∂t + (u · ∇)u − νΔu + ∇p = f`, `∇ · u = 0` | Persamaan (1.1), hlm. 1. Modal juga menunjukkan bentuk setara dengan gradien tekanan dan viskositas di ruas kanan. |
| `u` adalah kecepatan, `p` tekanan, `ν` viskositas, `f` gaya luar | Definisi simbol dan bentuk persamaan (1.1), hlm. 1; arti gaya luar dijelaskan pada Introduction. |
| Nonlinearitas membawa kecepatannya sendiri dan menjadi kesulitan analisis | Historical context, hlm. 2. |
| Tekanan memberi gaya melalui gradien negatif; viskositas melawan geseran dan menghaluskan gradien | Historical context, hlm. 2; tanda suku terlihat di persamaan (1.1), hlm. 1. |
| Inkompresibilitas: tidak menekan satu arah tanpa meregang ke arah lain | Historical context, hlm. 2. |
| Pertanyaan regularitas: apakah penghalusan cukup mencegah singularitas waktu berhingga dalam 3D | Historical context, hlm. 2. |
| Kasus forced mulai dari diam, kecepatan menjadi tak terbatas dalam waktu berhingga, energi kinetik tetap terbatas; paper mengklaim alternatif C dan D | Abstract dan Theorem 1.1, hlm. 1; pengaitan C dan D dijelaskan di Introduction, hlm. 1. |
| Klaim forced masih dievaluasi; hadiah belum diberikan | Pengumuman Clay Mathematics Institute, 11 September 2026, menyebut hasil “apparently settled” dan proses evaluasi berjalan dengan sengaja tanpa terburu-buru. |
| Unforced A dan B masih terbuka | Konteks klaim paper ini: Theorem 1.1 dan Corollary 10.6 membahas konstruksi dengan gaya luar, bukan solusi tanpa gaya luar. Status UI mengikuti batas klaim tersebut. |
| Leray membangun solusi lemah energi berhingga pada 1934; kemulusan dari data mulus tetap terbuka | Historical context, hlm. 2. |
| Pusaran menyempit radial lebih cepat daripada arah aksial, aliran berpilin masuk dan keluar aksial, tekanan turun ke sumbu, putaran menguat saat momentum sudut bergerak ke radius kecil | Physical description, hlm. 3–4. |
| Pulsa osilasi membatalkan bagian singular dari residu agar gaya luar tetap mulus | Physical description, hlm. 3. Modal secara eksplisit mengatakan animasi tidak menjalankan konstruksi itu. |
| Simulasi bukan solver penuh, CFD/DNS, atau bukti; statistik disebut relatif | Batas visualisasi ini, bukan kesimpulan paper. Statistik dihitung dari kecepatan partikel yang diintegrasikan dalam `main.js`. |

Klaim tanpa dasar patokan tidak dimasukkan. Label pusaran, rintangan, dan perbandingan kekentalan adalah demonstrasi model, bukan prediksi ilmiah. Warna menunjukkan skala kecepatan model. Preset terakhir menyederhanakan deskripsi fisik paper dan tidak menyatakan singularitas numerik.

## Batas dan pemeriksaan

- Pemeriksaan visual browser dilakukan di 679×795 dan 1440×900; screenshot tidak disimpan sebagai berkas. Ukuran 1920×1080, 1366×768, serta sentuhan fisik belum diuji.
- `main.js` memuat jalur Three.js 3D dan fallback 2D. Nilai partikel, kecepatan, energi, dan FPS dihitung dari model halaman, bukan solver numerik Navier–Stokes.
- Tidak ada commit atau push.
