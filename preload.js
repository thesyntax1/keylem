const { contextBridge, ipcRenderer } = require("electron");

/* Arayüz ile ana süreç arasındaki tek köprü.
   Renderer yalnızca bu kontrollü API'yi kullanır. */
contextBridge.exposeInMainWorld("keylemBridge", {
  isElectron: true,

  /* Kilit ekranı -> ana süreç: "Kod doğru, tahtayı aç" */
  unlock: () => ipcRenderer.send("keylem:unlocked"),

  /* Süre çubuğu -> ana süreç: "Süre bitti / Kilitle'ye basıldı" */
  lock: () => ipcRenderer.send("keylem:lock"),

  /* Ana süreç -> süre çubuğu: sayacı başlat (saniye) */
  onStart: (callback) => {
    ipcRenderer.on("keylem:start", (_event, seconds) => callback(seconds));
  },

  /* Ana süreç -> kilit ekranı: tekrar kilitlendi, kendini sıfırla */
  onLocked: (callback) => {
    ipcRenderer.on("keylem:locked", () => callback());
  }
});
