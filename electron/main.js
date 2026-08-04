// Electron main process.
// File ini SENGAJA ditulis dalam JS (bukan TS) supaya bisa langsung
// dijalankan oleh Electron tanpa build step tambahan.
//
// PENTING: Electron (Chromium) mendukung Web Bluetooth, TAPI tidak
// punya UI bawaan untuk memilih device seperti di Chrome browser biasa.
// Karena itu kita HARUS menangani event 'select-bluetooth-device' secara
// manual di main process, seperti contoh di bawah ini.

const { app, BrowserWindow } = require('electron');
const path = require('path');

let mainWindow;
let selectBluetoothCallback = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 420,
    height: 800,
    webPreferences: {
      contextIsolation: true,
      // Web Bluetooth butuh flag ini di beberapa versi Electron
      enableBlinkFeatures: 'WebBluetooth',
    },
  });

  // Load hasil build Vite (folder dist/)
  mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));

  // ---- Handling device chooser untuk Web Bluetooth ----
  mainWindow.webContents.on(
    'select-bluetooth-device',
    (event, deviceList, callback) => {
      event.preventDefault();
      selectBluetoothCallback = callback;

      // Strategi paling sederhana: otomatis pilih device pertama yang
      // namanya cocok dengan filter (mis. mengandung "TT-BOT").
      // Untuk UX lebih baik, kamu bisa kirim `deviceList` ke renderer
      // via IPC dan tampilkan pilihan device di UI React kamu sendiri.
      const target = deviceList.find((d) =>
        d.deviceName?.toUpperCase().includes('TT-BOT')
      );

      if (target) {
        callback(target.deviceId);
        selectBluetoothCallback = null;
      }
      // Kalau tidak ketemu, callback belum dipanggil — device list akan
      // terus update selama scanning berjalan (event ini terpanggil lagi).
    }
  );

  mainWindow.webContents.on('destroyed', () => {
    if (selectBluetoothCallback) {
      selectBluetoothCallback('');
      selectBluetoothCallback = null;
    }
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
