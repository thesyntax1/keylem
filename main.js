/* ============================================================
   KeyLem — Electron ana süreç
   - Uygulama açılır açılmaz (bilgisayar açılışında otomatik
     başlatma dahil) kilit ekranı TAM EKRAN kiosk modunda gelir.
   - 6 haneli kod girilince kilit penceresi gizlenir, sağ üstte
     sürüklenebilir süre çubuğu penceresi gösterilir.
   - Süre bitince veya çubuktaki "Kilitle"ye basınca kilit geri gelir.
   ============================================================ */

const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("path");

const UNLOCK_SECONDS = 40 * 60; // Arayüzle aynı: 40 dakika

let lockWindow = null;
let barWindow = null;
let quitting = false;

/* ---------- Otomatik başlatma: "PC açıldığı an kilitle" ---------- */
function enableAutoStart() {
  if (!app.isPackaged) return; // geliştirme modunda sistemi kurcalama
  try {
    app.setLoginItemSettings({
      openAtLogin: true,
      path: app.getPath("exe"),
      args: ["--autostart"]
    });
  } catch (err) {
    console.error("Otomatik başlatma ayarlanamadı:", err);
  }
}

/* ---------- Kilit penceresi (tam ekran kiosk) ---------- */
function createLockWindow() {
  lockWindow = new BrowserWindow({
    fullscreen: true,
    kiosk: true,
    alwaysOnTop: true,
    frame: false,
    skipTaskbar: true,
    autoHideMenuBar: true,
    backgroundColor: "#04101f",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  lockWindow.loadFile(path.join(__dirname, "renderer", "index.html"), {
    search: "?mode=lock"
  });

  lockWindow.webContents.on("did-finish-load", () => {
    lockWindow.setAlwaysOnTop(true, "screen-saver");
  });

  // Paketli sürümde kilit ekranı kapatılamaz (kullanıcı masaüstüne kaçamaz)
  lockWindow.on("close", (event) => {
    if (app.isPackaged && !quitting) event.preventDefault();
  });
  lockWindow.on("closed", () => { lockWindow = null; });
}

/* ---------- Süre çubuğu penceresi (küçük, şeffaf, her zaman üstte) ---------- */
function createBarWindow() {
  barWindow = new BrowserWindow({
    width: 410,
    height: 66,
    frame: false,
    transparent: true,
    resizable: false,
    movable: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    show: false,
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  // Çubuğu başlangıçta sağ üste yerleştir
  const { width: screenWidth } = require("electron").screen.getPrimaryDisplay().workAreaSize;
  barWindow.setPosition(screenWidth - 434, 16);

  barWindow.loadFile(path.join(__dirname, "renderer", "index.html"), {
    search: "?mode=bar"
  });

  barWindow.on("closed", () => { barWindow = null; });
}

/* ---------- IPC: aç / kilitle ---------- */
ipcMain.on("keylem:unlocked", () => {
  if (lockWindow && lockWindow.isVisible()) lockWindow.hide();
  if (barWindow) {
    barWindow.show();
    barWindow.setAlwaysOnTop(true, "screen-saver");
    barWindow.webContents.send("keylem:start", UNLOCK_SECONDS);
  }
});

ipcMain.on("keylem:lock", () => {
  if (barWindow && barWindow.isVisible()) barWindow.hide();
  if (lockWindow) {
    lockWindow.show();
    lockWindow.focus();
    lockWindow.webContents.send("keylem:locked");
  }
});

/* ---------- Uygulama yaşam döngüsü ---------- */
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    // İkinci açılış isteği: mevcut kilit ekranını öne getir
    if (lockWindow) { lockWindow.show(); lockWindow.focus(); }
  });

  app.whenReady().then(() => {
    enableAutoStart(); // Bilgisayar her açıldığında KeyLem kilitli başlasın
    createLockWindow();
    createBarWindow();
  });

  app.on("before-quit", () => { quitting = true; });
  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });
}
