# Fit Pump Bot — Web (TypeScript + React)

Companion app untuk 2 alat fitness pintar BLE **REALTEK-543D** & **REALTEK-C904**.
Sekarang punya sistem akun (signup/login/logout) dan alur latihan
Start→Monitoring→Finish yang terkunci. Dibuat dengan React + TypeScript +
Vite, siap dibungkus jadi app desktop (Electron) atau mobile (Capacitor).

## Alur pemakaian

1. **Daftar/Login** — wajib punya akun dulu (lokal, lihat bagian Auth di bawah)
2. **Tab Control** — hubungkan Alat 1 & Alat 2, pilih mode (Hip/Leg/Arm),
   atur beban (3-30, 1 kontrol untuk kedua device), atur target
   repetisi/waktu (opsional)
3. Tekan **Start Latihan** — semua kontrol di atas otomatis TERKUNCI,
   halaman pindah ke tab **Monitoring**
4. Latihan berlangsung — metrik live: repetisi, kalori, kecepatan, dst
5. Tekan **Selesai & Simpan ke Riwayat** (di tab Monitoring) — atau
   otomatis kalau target repetisi/waktu tercapai — sesi tersimpan ke
   History, kontrol di tab Control kembali terbuka

## Sistem Akun (Signup/Login/Logout)

PENTING — baca ini: App ini murni frontend (tidak ada server/backend
sama sekali — semua logic BLE berjalan di browser/Electron device kamu).
Karena itu sistem akunnya LOKAL SEPENUHNYA:
- Data akun (nama, umur, username, password ter-hash) tersimpan di
  IndexedDB device itu sendiri — TIDAK ada cloud/server
- Kalau app dibuka di device/browser lain, akun yang dibuat di device A
  TIDAK akan muncul di device B (beda penyimpanan lokal)
- Cocok untuk: membedakan riwayat latihan antar anggota keluarga/teman
  yang gantian pakai 1 device yang sama
- BUKAN untuk: keamanan data sensitif — tidak ada proteksi brute-force,
  tidak ada reset password via email (kalau lupa password, riwayat lama
  di akun itu tidak bisa direcover lewat cara normal)
- Password di-hash (SHA-256 + salt acak per user) sebelum disimpan —
  bukan plaintext, tapi tetap bukan standar keamanan production/bank-grade

Nama lengkap & umur yang diisi saat Signup otomatis dipakai untuk
label riwayat setiap sesi latihan — popup isi nama/umur setiap selesai
latihan sudah DIHAPUS sesuai revisi, karena sekarang datanya sudah ada
dari akun yang login.

Kalau butuh sinkronisasi lintas-device/cloud sungguhan, itu perlu
backend server (database + API) yang di luar cakupan app frontend-only
ini — kabari kalau itu yang dibutuhkan, itu proyek terpisah yang lebih besar.

## Perbaikan sesi PALING BARU (halaman detail jadi page penuh + fix mobile)

| # | Masalah | Perbaikan |
|---|---|---|
| 1 | Detail latihan muncul sebagai modal, bukan halaman baru | `SessionDetailModal.tsx` diganti total jadi `SessionDetailPage.tsx` — bukan overlay lagi, tapi menggantikan SELURUH tampilan app (termasuk header & tab nav) lewat state `detailView` di `App.tsx`. Ada tombol "Kembali" untuk balik ke History. |
| 2 | Halaman detail tidak muncul di mobile | Kemungkinan besar disebabkan oleh masalah `position:fixed` modal di browser mobile (rubber-banding/overflow iOS-Safari-style). Karena sekarang jadi halaman biasa (bukan modal fixed-overlay), masalah ini otomatis hilang — di-render normal di alur dokumen seperti tab lain. |
| 3 | Monitoring: tidak ada jarak antar elemen | Root cause: `.monitoring-tab` tidak punya `display:flex`+`gap` sendiri, jadi speedometer/grid/tombol nempel tanpa jarak (cuma mengandalkan gap dari parent yang tidak berlaku untuk children di dalam 1 div). Sudah ditambahkan `gap: 20px`. |
| 4 | Monitoring: susunan elemen Waktu & Total Beban | "Waktu" dipindah ke bawah sendiri (di atas tombol Selesai, center), "Total Beban" naik ke grid utama (posisi yang tadinya dipakai "Waktu"). Grid utama sekarang: Total Tarikan, Kalori Terbakar, Total Beban, Total Panjang Tarikan (4 tile). |
| 5 | Grafik Repetisi per Menit | Diganti dari line+area chart jadi bar chart, konsisten dengan tampilan grafik Waktu per Repetisi (`RepsPerMinuteChart.tsx`). |
| 6 | Font & layout mobile kurang presisi | Info dasar detail sesi disederhanakan dari 7 jadi 6 kotak (mengikuti referensi layout — item "Waktu" jam-mulai dihapus, cukup "Durasi Waktu"). Beberapa font kecil (badge kalori kalender, label sumbu grafik) sedikit dibesarkan untuk keterbacaan. |



| # | Masalah | Perbaikan |
|---|---|---|
| 1 | Total Beban salah (3kg tetap 3kg walau 2 device) | Fix: `totalBebanAktif = beban_setting × jumlah_device_terhubung`. Sekarang 3kg di 2 device = 6kg, 3kg di 1 device = 3kg. Field baru `totalBebanAktif` di `AggregateMetrics` (`types/workout.ts`, dipakai di `App.tsx`). |
| 2 | 1 tarikan masih dihitung 2x (lagi) | Root cause tambahan: fall-cutoff adaptif (50% dari puncak) kadang terlalu longgar — dip sesaat di TENGAH gerakan tarikan (misal penyesuaian genggaman) sudah dianggap "tarikan selesai" duluan, sisa gerakannya lalu dianggap tarikan baru. 2 pengetatan: (a) `minPullDurationMs=150` — repetisi baru dianggap selesai kalau status "menarik" sudah berlangsung minimal 150ms, dip singkat <150ms diabaikan. (b) `fallRatio` diperketat 0.5→0.35 — sinyal harus turun lebih dalam dari puncaknya. Lihat `RepDetector.ts`. **Catatan jujur:** tanpa data waveform tarikan asli, ini best-effort lapis ketiga — kalau masih meleset, threshold-nya (`riseThreshold`, `fallThreshold`, `fallRatio`, `minPullDurationMs`) di constructor `RepDetector` yang perlu dikalibrasi lebih lanjut. |
| 3 | Tombol +/- koreksi manual | Dihapus total — dari `DeviceConnectCard.tsx`, `ControlTab.tsx`, `IBleService`, `WebBluetoothService.ts`, `CapacitorBluetoothService.ts`, dan hook `useBleManager.ts`. Konsekuensinya: akurasi RepDetector jadi lebih kritis karena tidak ada lagi fallback koreksi manual (lihat poin 2). |
| 4 | Skema warna | Diganti total jadi **orange (`#ff6b35`) + hitam saja**, SEMUA `linear-gradient` dihapus (diganti warna flat). `--danger`, `--success`, `--accent-cyan` dipertahankan persis di elemen yang sudah memakainya sebelumnya (status online/offline, error, kecepatan gauge, dll). Variabel `--accent-pink`, `--accent-lime`, `--accent-purple` dihapus total dari `app.css`. |
| 5 | Halaman History dirombak total | Struktur baru: **(1)** Filter Bulan & Tahun (`HistoryMonthFilter.tsx`) → **(2)** Summary bulan itu: total beban, kalori, repetisi, waktu (`HistorySummary.tsx`) → **(3)** Kalender bulanan (`HistoryCalendar.tsx`) — tanggal dengan record ditandai border/bg orange + badge kalori di bawah tanggal. Klik tanggal bertanda → modal detail (`SessionDetailModal.tsx`) menampilkan 7 info dasar (Total Tarikan, Kalori, Waktu, Total Panjang Tarikan, Durasi, Total Beban Ditarik, Beban Diset) + 2 grafik SVG custom (`RepsPerMinuteChart.tsx`, `TimePerRepChart.tsx`). Kalau 1 tanggal punya >1 sesi, ada pemilih sesi kecil di atas detail. |

### Data baru yang direkam demi 2 grafik di atas

`WorkoutSession` sekarang punya field `repTimestampsMs: number[]` — mencatat kapan (ms sejak sesi mulai) SETIAP repetisi terdeteksi, digabung dari device manapun yang terhubung. Direkam di `App.tsx` (`repTimestampsRef`, fungsi `recordRepTimestamps`), diproses jadi 2 bentuk grafik lewat `src/utils/repAnalysis.ts`:
- `computeRepsPerMinute()` — bucket per menit → grafik garis
- `computeTimePerRep()` — selisih antar timestamp berurutan → grafik batang

Sesi yang tersimpan SEBELUM update ini tidak punya `repTimestampsMs` (otomatis di-migrasi jadi array kosong `[]`) — grafiknya akan tampil kosong untuk sesi lama, tapi info dasarnya tetap tampil normal.

## Perbaikan sesi sebelumnya (revisi terbaru)

| # | Masalah | Perbaikan |
|---|---|---|
| 1 | 1 tarikan dihitung 2x | Root cause baru ditemukan: setelah 1 rep selesai, baseline direset ke titik yang masih agak elevated; kalau sinyal terus turun secara alami (settling) sampai melewati ambang di ARAH BERLAWANAN, itu dianggap tarikan baru. Fix: sinyal di arah berlawanan dari tarikan sebelumnya butuh ambang 2.2x lebih besar selama 700ms setelah rep terakhir ("settle lock"). |
| 2 | Kecepatan tetap 0,02 m/s saat idle | Device ternyata terus kirim notifikasi walau idle (noise ADC kecil). Ditambahkan deadband — delta sinyal di bawah 15 unit dianggap 0 pergerakan, jadi kecepatan konvergen ke 0,00 murni saat benar-benar diam. |
| 3 | "Beban Ditarik" seharusnya nilai setting, bukan akumulasi | Tile di Monitoring diganti jadi "Beban Digunakan" — menampilkan nilai beban yang SEDANG di-set (angka slider), bukan hasil kali akumulasi. Perhitungan kerja untuk kalori tetap ada tapi jadi internal-only. |
| 4 | Popup nama & umur | Dihapus total. Datanya sekarang otomatis dari akun yang login (lihat bagian Sistem Akun). |
| 5 | Signup/Login/Logout | Ditambahkan — lihat bagian Sistem Akun di atas. File baru: AuthService.ts, useAuth.ts, AuthScreen.tsx, types/auth.ts. |
| 6 | History harus tampilkan semua data | StorageService.loadHistory() sudah pakai getAll() tanpa limit/pagination apapun — semua sesi milik user yang login pasti ditampilkan. Riwayat sekarang di-scope per akun (userId). |
| 7 | Fitur Start Latihan + kunci Control | Ditambahkan tombol "Start Latihan" di tab Control. Begitu ditekan: semua kontrol (connect, beban, mode, target, +/- reps) langsung disabled, halaman pindah otomatis ke Monitoring, dan tetap terkunci sampai latihan diselesaikan. |
| 8 | Tombol Selesai & Simpan | Dipindah dari tab Control ke tab Monitoring. |
| 9 | Sinkron 2 arah (device→app) | Sebagian diimplementasi, ada keterbatasan — baca bagian "Sinkronisasi 2 Arah" di bawah. |
| 10 | Baterai belum realtime | Sempat coba hipotesis byte dari DEVICE_INFO, TERNYATA SALAH (lihat bagian "Baterai" di bawah — sudah dihapus). |
| 11 | Kalori perlu dikalibrasi | Perhitungan kerja (beban×repetisi) sekarang inkremental per repetisi (pakai beban yang aktif PERSIS saat repetisi itu terjadi), bukan retroaktif pakai beban terakhir untuk semua repetisi seperti sebelumnya — jadi tetap akurat walau beban diubah di tengah sesi. |

## Perbaikan sesi INI (terbaru)

| # | Masalah | Perbaikan |
|---|---|---|
| 1 | Baterai stuck di 99% (TT BOT nunjukkan ~80%) | Log baru (1627 frame) membuktikan hipotesis byte battery SALAH — nilainya konstan persis sama di 2 device berbeda & di semua titik waktu, jelas bukan data baterai asli. **Hipotesis itu SUDAH DIHAPUS.** Sekarang baterai HANYA dari Standard GATT Battery Service (kalau device mendukung), tampil jujur "N/A" kalau tidak — lebih baik begitu daripada angka yang salah. Baca bagian "Baterai" di bawah untuk cara kumpulkan data yang benar. |
| 2 | Error connect di mobile | **2 bug ditemukan sekaligus:** (a) `CapacitorBluetoothService.ts` ternyata masih STUB (semua pemanggilan plugin di-comment) — sekarang diimplementasikan LENGKAP & nyata pakai `BleClient` dari `@capacitor-community/bluetooth-le`. (b) Cek "didukung/tidak" ternyata hardcoded ke `WebBluetoothService.isSupported()` di hook, terlepas dari implementasi yang aktif — jadi CapacitorBluetoothService pun ikut ke-flag "tidak didukung". Sudah diperbaiki jadi per-instance. (c) BONUS: platform sekarang **terdeteksi otomatis** (`Capacitor.isNativePlatform()`) — tidak perlu edit kode manual lagi buat pindah target web/mobile. |
| 3 | Log sinkronisasi 2 device | Log baru mengonfirmasi: command dari app (SET_RESISTANCE) terkirim ke device A & device B nyaris bersamaan dengan nilai identik — artinya sinkronisasi app→2 device yang sudah ada MEMANG bekerja seperti didesain. Sinkron device→app (tombol fisik di alat) tetap belum bisa dipastikan (lihat bagian "Sinkronisasi 2 Arah"). |
| 4 | Layout Monitoring | Dirombak sesuai referensi: **speedometer animasi** (jarum berputar halus via CSS transform, real-time ikuti `speedMps`) di atas, 5 kotak metrik (Total Tarikan, Kalori, Waktu, Total Panjang Tarikan, Total Beban) di bawahnya, tombol Selesai & Simpan di paling bawah. Skema warna tetap dark+neon seperti sebelumnya (bukan warna flat dari mockup). |
| 5 | Header "Fit Pump Bot" kebesaran di mobile | Font judul diperkecil (1.5rem → 1.05rem di mobile, membesar lagi otomatis di tablet/desktop), ikon disamakan ukuran dengan teks (sebelumnya ikut ukuran default yang kebesaran), badge nama user & tombol logout diperkecil, ditambah `text-overflow: ellipsis` supaya tidak pernah wrap ke 2 baris lagi. Juga ditemukan & dibersihkan CSS rule h1 yang duplikat/konflik (salah satunya sempat bikin ukuran desktop malah lebih kecil dari seharusnya). |

## Sinkronisasi 2 Arah (beban/mode berubah di device ↔ app)

Log baru (1627 frame, mencakup 2 device terhubung simultan) MENGONFIRMASI
bagian yang sudah jalan: command SET_RESISTANCE dari app terkirim ke
device A & device B nyaris bersamaan dengan nilai IDENTIK setiap kali
slider digeser. Jadi soal "1 kontrol app → 2 device sinkron", itu memang
sudah bekerja sesuai desain — tidak perlu perbaikan lagi di sisi ini.

Yang BELUM bisa dipastikan: kalau beban/mode diubah lewat TOMBOL FISIK
di alat itu sendiri (bukan lewat app), app belum punya cara pasti untuk
tahu itu terjadi dan update UI-nya. Log yang saya terima masih berisi
command yang SEMUANYA berasal dari app (arah SENT phone→device), belum
ada momen device mengubah nilainya sendiri secara independen untuk
dijadikan pembanding.

### Yang aku butuhkan buat lanjutin ini:
1. Aktifkan log Bluetooth HCI snoop (Setelan → Opsi Developer)
2. Connect device via app ini
3. Ubah beban/mode LANGSUNG DI TOMBOL FISIK device (bukan lewat app),
   catat manual: kamu ubah ke beban berapa / mode apa, dan kira-kira jam
   berapa (biar gampang dicocokkan ke log)
4. Matikan Bluetooth/app untuk flush log, ambil dari Bug Report, kirim ke aku

## Baterai — hipotesis lama DIHAPUS, sekarang jujur "N/A" kalau tidak ada data

Riwayat singkat: awalnya saya coba baca dari respons command DEVICE_INFO
(byte 0x63 = 99 desimal, kelihatan masuk akal sebagai persentase). Setelah
kamu laporkan nilainya "stuck di 99%", saya analisis ulang log baru yang
jauh lebih panjang (1627 frame) — dan terbukti byte itu **konstan**, sama
persis di device A, device B, dan di semua titik waktu berbeda sepanjang
log. Kalau itu baterai sungguhan, seharusnya beda antar 2 device fisik
dan berubah seiring waktu. Jadi hipotesis itu **TERBUKTI SALAH** dan
sekarang **sudah dihapus total dari kode** — lebih baik jujur tampilkan
"N/A" daripada angka yang percaya diri tapi salah.

Sekarang app HANYA mencoba Standard GATT Battery Service (0x180F/0x2A19).
Kalau device benar-benar tidak mengimplementasikannya (kemungkinan besar,
mengingat sudah dicoba dengan UUID eksplisit dan tetap gagal), baterai
akan tampil "N/A".

### Cara mengumpulkan data yang tepat untuk fitur ini

Karena app resmi **TT BOT** BISA menampilkan baterai (~80% menurut kamu),
kemungkinan besar mereka membaca lewat command/opcode yang BELUM pernah
kita coba kirim sama sekali (protokol device ini kemungkinan besar punya
banyak opcode lain di luar 5 yang sudah kita temukan: 0x02, 0x06, 0x0a,
0x0c, 0x23). Cara paling akurat untuk menemukannya:

1. Aktifkan log Bluetooth HCI snoop
2. Buka **app TT BOT resmi** (bukan app ini), connect ke device
3. Screenshot layar TT BOT yang menampilkan persentase baterai
   (catat waktunya)
4. Matikan Bluetooth untuk flush log, ambil dari Bug Report, kirim log +
   screenshot itu ke aku

Dengan log traffic TT BOT asli + screenshot pembanding, saya bisa cari
command apa yang mereka kirim khusus untuk minta data baterai, dan cocokkan
byte responsnya ke angka yang benar-benar ditampilkan di layar mereka —
jauh lebih valid daripada menebak dari log app kita sendiri yang memang
tidak pernah meminta info itu.

## Protokol BLE (ringkasan — detail lengkap ada di komentar kode)
## Protokol BLE (ringkasan — detail lengkap ada di komentar kode)

| | UUID |
|---|---|
| Service | 54430001-0354-432d-4a53-2d5031fbffff |
| Write characteristic | 0000ffe1-0000-1000-8000-00805f9b34fb |
| Notify characteristic | 0000ffe2-0000-1000-8000-00805f9b34fb |

Command format: [0x5a][0x21][OPCODE][0x10][...params][CRC16_hi][CRC16_lo]
— CRC-16/XMODEM, terverifikasi 100% dari log asli (src/services/crc16.ts).

Frame notifikasi dibedakan lewat byte ke-3 (index 2): 0x01 = telemetri
sensor rutin, 0x23 = respons DEVICE_INFO (kandidat baterai).

STOP_SESSION belum ketemu di log manapun — "Selesai" hanya
menghentikan counter lokal, tidak mengirim command stop ke device.

## Struktur project

```
src/
├── types/
│   ├── auth.ts              # User, AuthUser
│   ├── ble.ts                # IBleService, LiveWorkoutData, BatteryLevel
│   └── workout.ts            # WorkoutSession, ExerciseMode, AggregateMetrics
├── constants/
│   ├── bleConstants.ts       # UUID, opcode, formula beban, hipotesis battery
│   └── metricsConstants.ts   # Fisika kalori, deadband kecepatan
├── services/
│   ├── db.ts                        # Koneksi IndexedDB bersama (sessions + users)
│   ├── crc16.ts                     # CRC-16/XMODEM + command builder
│   ├── RepDetector.ts               # Peak detection (fix double-count v2)
│   ├── idGenerator.ts               # ID generator dengan fallback aman
│   ├── AuthService.ts               # Signup/login/logout lokal
│   ├── WebBluetoothService.ts       # Implementasi browser/Electron
│   ├── CapacitorBluetoothService.ts # Implementasi Android/iOS
│   └── StorageService.ts            # Riwayat via IndexedDB, scoped per user
├── hooks/
│   ├── useAuth.ts           # Hook auth
│   └── useBleManager.ts     # Hook koneksi 1 device (dipanggil 2x)
├── components/
│   ├── AuthScreen.tsx           # Layar login/signup
│   ├── ControlTab.tsx           # Tab Control (dengan lock)
│   ├── MonitoringTab.tsx        # Tab Monitoring (dengan tombol Finish)
│   ├── DeviceConnectCard.tsx    # Kartu connect per device
│   ├── BebanControl.tsx         # Slider beban tunggal untuk 1-2 device
│   ├── ExerciseModeControl.tsx  # Chip Hip/Leg/Arm tunggal untuk 1-2 device
│   ├── TargetControl.tsx        # Input target repetisi & waktu
│   ├── MetricTile.tsx           # Kartu metrik bold-styled
│   ├── SpeedometerGauge.tsx     # Gauge kecepatan animasi (CSS rotate)
│   ├── BatteryBadge.tsx         # Indikator baterai
│   ├── Icon.tsx                 # Wrapper Bootstrap Icons
│   └── History.tsx              # Tab History
├── styles/app.css           # Dark theme + neon accent, responsive
├── App.tsx                  # Auth gate + Start/Finish flow + agregasi metrik
└── main.tsx

electron/main.js
capacitor.config.ts
```

## Jalankan

Platform (Web/Electron vs Android/iOS native) sekarang **terdeteksi
otomatis** lewat `Capacitor.isNativePlatform()` di `useBleManager.ts` —
tidak perlu edit kode manual lagi. `@capacitor-community/bluetooth-le`
dan `@capacitor/core` sudah jadi dependency biasa (ke-install otomatis
lewat `npm install`, tidak perlu langkah install terpisah lagi).

```bash
npm install
npm run dev      # web, buka di Chrome/Edge
npm run build    # production build

npm run electron:dev     # desktop (Electron)
npm run electron:build

# Mobile (Capacitor)
npx cap add android      # sekali saja, generate folder android/
npm run cap:sync         # build web assets + sync ke project native
npx cap open android     # buka di Android Studio untuk run/debug
```

Tambahkan permission di `android/app/src/main/AndroidManifest.xml`
(dibuat otomatis oleh `npx cap add android`, tapi permission BLE perlu
ditambahkan manual):
```xml
<uses-permission android:name="android.permission.BLUETOOTH_SCAN" />
<uses-permission android:name="android.permission.BLUETOOTH_CONNECT" />
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
```
