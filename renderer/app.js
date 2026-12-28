/* ============================================================
   KeyLem — kilit ekranı mantığı
   - PC/tahta açıldığı an kilit ekranı gösterilir.
   - 6 haneli HER kod kabul edilir (istenen davranış; bkz. NOT).
   - Kod girilince 40 dakika süre başlar.
   - Sağ üstte sürüklenebilir çubuk: kalan süre + "+10 dk Ek Süre" + "Kilitle".
   - Süre bitince tahta otomatik kilitlenir.
   ============================================================ */

/* ---------- Ayarlar (buradan değiştirin) ---------- */
var UNLOCK_MINUTES = 40;        // Kodla açılınca verilen süre (dakika)
var EXTRA_MINUTES  = 10;        // "+ Ek Süre" tuşunun eklediği süre (dakika)
var ACCEPT_ANY_6_DIGITS = true; // true: 6 haneli her sayı açar | false: yalnızca STATIC_CODE açar
var STATIC_CODE = "";           // ACCEPT_ANY_6_DIGITS=false ise geçerli kod

/* NOT: İstenen davranış gereği 6 haneli tüm sayılar kabul edilir.
   Bu, kolaylık kilididir; gerçek güvenlik için ileride Edulem/TOTP
   doğrulaması bağlanabilir (STATIC_CODE yerine sunucu sorgusu). */

/* ---------- Ortam ---------- */
var params = new URLSearchParams(window.location.search);
var isBarMode = params.get("mode") === "bar";      // Electron süre çubuğu penceresi
var bridge = window.keylemBridge || null;          // Electron preload köprüsü (tarayıcıda null)

if (isBarMode) document.body.classList.add("mode-bar");

function $(id) { return document.getElementById(id); }

var panel        = $("keypadPanel");
var slots        = Array.prototype.slice.call(document.querySelectorAll(".slot"));
var messageEl    = $("codeMessage");
var clockTimeEl  = $("clockTime");
var clockDateEl  = $("clockDate");
var statusTextEl = $("lockStatusText");
var statusRowEl  = document.querySelector(".info-row.lock-status");
var statusIconEl = $("statusIcon");
var barEl        = $("controlBar");
var barTimeEl    = $("barTime");
var barFillEl    = $("barProgressFill");
var addBtn       = $("addTimeBtn");
var lockBtn      = $("lockBtn");
var desktopRemEl = $("desktopRemaining");

/* ---------- Durum ---------- */
var code = "";
var unlocked = false;
var totalSeconds = UNLOCK_MINUTES * 60;
var remainingSeconds = totalSeconds;
var endAt = null;
var timerId = null;
var autoSubmitId = null;

/* ============================================================
   SAAT / TARİH (Türkçe)
   ============================================================ */
function tickClock() {
  if (!clockTimeEl) return;
  var now = new Date();
  clockTimeEl.textContent = now.toLocaleTimeString("tr-TR", { hour12: false });
  clockDateEl.textContent = now.toLocaleDateString("tr-TR", {
    day: "numeric", month: "long", year: "numeric", weekday: "long"
  });
}
if (!isBarMode) { tickClock(); setInterval(tickClock, 1000); }

/* ============================================================
   KOD GİRİŞİ
   ============================================================ */
function renderSlots() {
  slots.forEach(function (slot, i) {
    var ch = code[i];
    slot.textContent = ch !== undefined ? ch : "–";
    slot.classList.toggle("filled", ch !== undefined);
  });
}

function setMessage(text) {
  if (!messageEl) return;
  messageEl.textContent = text || "";
  messageEl.classList.toggle("show", !!text);
}

function shakePanel() {
  if (!panel) return;
  panel.classList.remove("shake");
  void panel.offsetWidth; // animasyonu yeniden başlat
  panel.classList.add("shake");
}

function inputDigit(d) {
  if (unlocked || isBarMode) return;
  if (code.length >= 6) return;
  code += d;
  renderSlots();
  setMessage("");
  if (code.length === 6) {
    // 6. hane girilir girilmez otomatik aç
    clearTimeout(autoSubmitId);
    autoSubmitId = setTimeout(tryUnlock, 220);
  }
}

function clearCode() {
  code = "";
  clearTimeout(autoSubmitId);
  renderSlots();
  setMessage("");
}

function backspace() {
  if (unlocked || isBarMode) return;
  clearTimeout(autoSubmitId);
  code = code.slice(0, -1);
  renderSlots();
}

function tryUnlock() {
  if (unlocked) return;
  if (code.length < 6) {
    // Sadece 6 haneli kod kabul edilir; eksik kod = hatalı kod
    shakePanel();
    setMessage("Hatalı Kod");
    return;
  }
  if (!ACCEPT_ANY_6_DIGITS && code !== STATIC_CODE) {
    shakePanel();
    setMessage("Hatalı Kod");
    clearCode();
    return;
  }
  unlockApp();
}

/* Ekrandaki tuş takımı */
document.querySelectorAll("[data-key]").forEach(function (btn) {
  btn.addEventListener("click", function () {
    var key = btn.getAttribute("data-key");
    if (key === "clear") clearCode();
    else if (key === "back") backspace();
    else inputDigit(key);
  });
});

/* "KİLİDİ AÇ" butonu */
var unlockBtn = $("unlockBtn");
if (unlockBtn) unlockBtn.addEventListener("click", tryUnlock);

/* Fiziksel klavye desteği (0-9, Backspace, Enter) */
document.addEventListener("keydown", function (e) {
  if (isBarMode || unlocked) return;
  if (/^[0-9]$/.test(e.key)) inputDigit(e.key);
  else if (e.key === "Backspace") backspace();
  else if (e.key === "Enter") tryUnlock();
  else if (e.key === "Escape") clearCode();
});

/* ============================================================
   SÜRE / GERİ SAYIM
   ============================================================ */
function formatTime(totalSec) {
  totalSec = Math.max(0, Math.floor(totalSec));
  var h = Math.floor(totalSec / 3600);
  var m = Math.floor((totalSec % 3600) / 60);
  var s = totalSec % 60;
  function pad(n) { return String(n).padStart(2, "0"); }
  return h > 0 ? h + ":" + pad(m) + ":" + pad(s) : pad(m) + ":" + pad(s);
}

function renderBar() {
  var text = formatTime(remainingSeconds);
  if (barTimeEl) barTimeEl.textContent = text;
  if (desktopRemEl) desktopRemEl.textContent = text;
  var pct = totalSeconds > 0 ? Math.max(0, Math.min(100, (remainingSeconds / totalSeconds) * 100)) : 0;
  if (barFillEl) barFillEl.style.width = pct + "%";
  if (barEl) {
    barEl.classList.toggle("warn", remainingSeconds <= 600 && remainingSeconds > 120);
    barEl.classList.toggle("danger", remainingSeconds <= 120);
  }
  updateStatusLine();
}

function updateStatusLine() {
  if (!statusTextEl || isBarMode) return;
  if (unlocked) {
    statusTextEl.textContent = "Kilit Durumu: Tahta Açık — Kalan Süre: " + formatTime(remainingSeconds);
    if (statusRowEl) statusRowEl.classList.add("is-open");
    if (statusIconEl) statusIconEl.innerHTML = '<use href="#i-lock-open"/>';
  } else {
    statusTextEl.textContent = "Kilit Durumu: Akıllı Tahta Aktif Korumada (Kilitli)";
    if (statusRowEl) statusRowEl.classList.remove("is-open");
    if (statusIconEl) statusIconEl.innerHTML = '<use href="#i-lock"/>';
  }
}

function startCountdown(seconds) {
  totalSeconds = seconds;
  remainingSeconds = seconds;
  endAt = Date.now() + seconds * 1000;
  clearInterval(timerId);
  timerId = setInterval(function () {
    remainingSeconds = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
    if (remainingSeconds <= 0) { lockApp(); return; }
    renderBar();
  }, 200);
  renderBar();
}

function stopCountdown() {
  clearInterval(timerId);
  timerId = null;
  endAt = null;
}

function addExtraTime() {
  if (!unlocked || !endAt) return;
  var extraMs = EXTRA_MINUTES * 60 * 1000;
  endAt += extraMs;
  totalSeconds += EXTRA_MINUTES * 60;
  remainingSeconds = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
  renderBar();
  if (barEl) {
    barEl.classList.remove("bump");
    void barEl.offsetWidth;
    barEl.classList.add("bump");
  }
}

/* ============================================================
   AÇMA / KİLİTLEME
   ============================================================ */
function unlockApp() {
  unlocked = true;
  clearCode();

  if (bridge && !isBarMode) {
    // Electron: ana süreç kilit penceresini gizler, süre çubuğu penceresini gösterir
    bridge.unlock();
    return;
  }
  if (isBarMode) return;

  // Tarayıcı önizlemesi: kilit ekranı yerine masaüstü simülasyonu + çubuk
  document.body.classList.add("is-unlocked");
  if (barEl) barEl.hidden = false;
  startCountdown(UNLOCK_MINUTES * 60);
}

function lockApp() {
  stopCountdown();
  unlocked = false;
  remainingSeconds = totalSeconds = UNLOCK_MINUTES * 60;
  clearCode();

  if (bridge) {
    bridge.lock(); // ana süreç çubuğu gizler, kilit ekranını geri getirir
    return;
  }
  if (isBarMode) return;

  document.body.classList.remove("is-unlocked");
  if (barEl) barEl.hidden = true;
  resetBarPosition();
  updateStatusLine();
  renderBar();
}

/* Çubuk butonları */
if (addBtn) addBtn.addEventListener("click", function (e) { e.stopPropagation(); addExtraTime(); });
if (lockBtn) lockBtn.addEventListener("click", function (e) { e.stopPropagation(); lockApp(); });

/* ============================================================
   ÇUBUĞU SÜRÜKLEME (tarayıcı modu; Electron bar penceresinde
   pencerenin kendisi -webkit-app-region ile sürüklenir)
   ============================================================ */
var BAR_DEFAULT = { top: "16px", right: "24px" };

function resetBarPosition() {
  if (!barEl || isBarMode) return;
  barEl.style.left = "";
  barEl.style.top = BAR_DEFAULT.top;
  barEl.style.right = BAR_DEFAULT.right;
}

if (barEl && !isBarMode) {
  var dragOffsetX = 0, dragOffsetY = 0, isDragging = false;

  barEl.addEventListener("pointerdown", function (e) {
    if (e.target.closest("button")) return; // butonlara tıklamayı engelleme
    var rect = barEl.getBoundingClientRect();
    dragOffsetX = e.clientX - rect.left;
    dragOffsetY = e.clientY - rect.top;
    isDragging = true;
    barEl.classList.add("dragging");
    barEl.setPointerCapture(e.pointerId);
    // Konumlandırmayı sağdan sola çevir (serbest taşıma için)
    barEl.style.right = "auto";
    barEl.style.left = rect.left + "px";
    barEl.style.top = rect.top + "px";
  });

  barEl.addEventListener("pointermove", function (e) {
    if (!isDragging) return;
    var x = e.clientX - dragOffsetX;
    var y = e.clientY - dragOffsetY;
    var maxX = window.innerWidth - barEl.offsetWidth - 4;
    var maxY = window.innerHeight - barEl.offsetHeight - 4;
    x = Math.max(4, Math.min(x, maxX));
    y = Math.max(4, Math.min(y, maxY));
    barEl.style.left = x + "px";
    barEl.style.top = y + "px";
  });

  function endDrag() {
    isDragging = false;
    if (barEl) barEl.classList.remove("dragging");
  }
  barEl.addEventListener("pointerup", endDrag);
  barEl.addEventListener("pointercancel", endDrag);
}

/* ============================================================
   Electron entegrasyonu (yalnızca masaüstü uygulamasında çalışır)
   ============================================================ */
if (bridge) {
  // Bar penceresi: ana süreç "başla" deyince sayacı başlat
  bridge.onStart(function (seconds) {
    unlocked = true;
    if (barEl) barEl.hidden = false;
    startCountdown(seconds || UNLOCK_MINUTES * 60);
  });
  // Kilit penceresi: tekrar kilitlenince kod satırını temizle
  bridge.onLocked(function () {
    unlocked = false;
    stopCountdown();
    clearCode();
  });
}

/* Başlangıç */
if (isBarMode && barEl) barEl.hidden = false;
renderSlots();
renderBar();
updateStatusLine();
