"use strict";

/* ==================# ابزارها #================== */

function appBaseUrl() {
  try {
    if (location && /^https?:/.test(location.protocol)) {
      var p = location.pathname.replace(/index\.html$/, "");
      if (p.charAt(p.length - 1) !== "/") p += "/";
      return location.origin + p;
    }
  } catch (e) {}
  return "https://shzdoni.github.io/karhaye-roozane/";
}

var STORAGE_KEY = "dailyTasksApp_v1";

// 🏅 شناسه‌های مجاز نشان‌ها (قبل از اولین sanitize لازم است)
var BADGE_IDS = ["first", "t10", "t100", "t500", "s7", "s14", "s30", "pomo1", "pomo10", "goal", "rebound", "journal", "letter", "chal", "thanks", "mood5", "sport10", "book20", "mind5", "thousand", "wchamp", "undef", "trkmaker", "trk30", "cat_lvl2", "cat_stage5", "cat_stage10", "cat_lvl15", "cat_care7", "cat_mis5", "cat_shop1", "fullday1"];

// تاریخ به‌صورت کلید yyyy-mm-dd بر اساس «تاریخ محلی» (نه UTC) تا باگ نیمه‌شب نداشته باشیم
function dateKey(d) {
  return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
}
function pad2(n) { return (n < 10 ? "0" : "") + n; }

function todayKey() { return dateKey(new Date()); }

// کلیدِ N روز قبل (تقویم محلی، بدون مشکل ساعت تابستانی)
function keyDaysAgo(n) {
  var d = new Date();
  d = new Date(d.getFullYear(), d.getMonth(), d.getDate() - n);
  return dateKey(d);
}

// نام روز هفته فارسی برای یک کلید
var weekdayNames = ["یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه"];
function weekdayNameFromKey(key) {
  try {
    var p = key.split("-");
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    return weekdayNames[d.getDay()];
  } catch (e) { return ""; }
}

// تاریخ امروز به فارسی با ترتیب درست: «دوشنبه ۱۱ آبان ۱۴۰۵»
function todayPersian() {
  try {
    return faDate(todayKey());
  } catch (e) {
    return todayKey();
  }
}

// اختلاف دو کلید تاریخ به «روز» (a - b)
function diffDays(a, b) {
  var p1 = a.split("-"), p2 = b.split("-");
  var d1 = new Date(+p1[0], +p1[1] - 1, +p1[2], 12, 0, 0).getTime();
  var d2 = new Date(+p2[0], +p2[1] - 1, +p2[2], 12, 0, 0).getTime();
  return Math.round((d1 - d2) / 86400000);
}

// کلیدِ N روز بعد از امروز (تقویم محلی)
function keyFromTodayPlus(n) {
  var d = new Date();
  d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  return dateKey(d);
}

// بخش‌های عددی تاریخ در تقویم دلخواه (با کش) — برای مقایسه‌ی روز/ماه تولد
var partCache = {};
var fmtJalLatn = null, fmtGregLatn = null;
function partsFor(key, cal) {
  var ck = key + "|" + cal;
  if (partCache[ck]) return partCache[ck];
  var p = key.split("-");
  var d = new Date(+p[0], +p[1] - 1, +p[2]);
  var out = {};
  var pr;
  if (cal === "greg") {
    if (!fmtGregLatn) fmtGregLatn = new Intl.DateTimeFormat("en-GB-u-nu-latn", { weekday: "long", day: "numeric", month: "numeric", year: "numeric" });
    pr = fmtGregLatn.formatToParts(d);
  } else {
    if (!fmtJalLatn) fmtJalLatn = new Intl.DateTimeFormat("fa-IR-u-ca-persian-nu-latn", { weekday: "long", day: "numeric", month: "numeric", year: "numeric" });
    pr = fmtJalLatn.formatToParts(d);
  }
  for (var i = 0; i < pr.length; i++) out[pr[i].type] = pr[i].value;
  out.dayN = parseInt(out.day, 10);
  out.monthN = parseInt(out.month, 10);
  out.yearN = parseInt(out.year, 10);
  partCache[ck] = out;
  return out;
}

// برچسب فارسی یک کلید تاریخ: «پنجشنبه ۱۴ آبان ۱۴۰۵»
function faDate(key) {
  try {
    var p = key.split("-");
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    var pr = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).formatToParts(d);
    var m = {};
    for (var i = 0; i < pr.length; i++) m[pr[i].type] = pr[i].value;
    if (m.day && m.month) {
      return (m.weekday ? m.weekday + " " : "") + m.day + " " + m.month + (m.year ? " " + m.year : "");
    }
    return key;
  } catch (e) {
    return key;
  }
}

// برچسب نسبی: امروز / فردا / ۳ روز دیگه ...
function relLabel(key) {
  var n = diffDays(key, todayKey());
  if (n === 0) return "امروز";
  if (n === 1) return "فردا";
  if (n === -1) return "دیروز";
  if (n < 0) return toFa(-n) + " روز پیش";
  return toFa(n) + " روز دیگه";
}

// تبدیل به اعداد فارسی برای نمایش
var faDigits = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
function toFa(str) {
  var s = String(str);
  return s.replace(/[0-9]/g, function (c) { return faDigits[+c]; });
}

function $(id) { return document.getElementById(id); }

function showToast(msg) {
  var t = $("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(function () { t.classList.remove("show"); }, 2200);
}

/* ==================# ذخیره‌سازی #================== */

var fallbackStore = null; // اگر localStorage نبود یا خطا داد، حافظه‌ی موقت
var storageAvailable = (function () {
  try {
    window.localStorage.setItem("__kh_probe", "1");
    window.localStorage.removeItem("__kh_probe");
    return true;
  } catch (e) {
    return false;
  }
})();
var storageWarnKind = null;

function showStorageWarn(kind) {
  var el = $("quotaWarn");
  if (!el) return;
  var txt = {
    full: "حافظه‌ی مرورگر پر شد و تغییرات فقط موقتاً نگه داشته می‌شوند — با بستن صفحه از بین می‌روند. همین حالا پشتیبان بگیر.",
    near: "حافظه‌ی مرورگر تقریباً پر است. یک پشتیبان بگیر و داده‌های قدیمی را پاک کن.",
    blocked: "این مرورگر اجازه‌ی ذخیره‌سازی نمی‌دهد (حالت ناشناس یا تنظیمات سایت). داده‌ها با بستن صفحه پاک می‌شوند."
  }[kind] || "";
  el.style.display = "flex";
  $("quotaWarnTxt").textContent = txt;
  if (storageWarnKind !== kind) {
    storageWarnKind = kind;
    showToast(kind === "full" ? "حافظه پر شد — فوراً پشتیبان بگیر ⚠️" : "هشدار ذخیره‌سازی ⚠️");
  }
}

function hideStorageWarn() {
  var el = $("quotaWarn");
  if (el) el.style.display = "none";
  storageWarnKind = null;
}

function storageGetRaw() {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch (e) {
    return fallbackStore;
  }
}

function storageGet() {
  var raw = storageGetRaw();
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

/* نسخه پشتیبان داخلی در IndexedDB: اگر localStorage پاک/پر شود، یک نسخه سالم برمی‌گردد */
var mirrorDbP = null, mirrorT = null, mirrorPending = null;
function mirrorDb() {
  if (mirrorDbP) return mirrorDbP;
  mirrorDbP = new Promise(function (res, rej) {
    if (!window.indexedDB) { rej(new Error("noidb")); return; }
    var rq = indexedDB.open("krmirror", 1);
    rq.onupgradeneeded = function () { if (!rq.result.objectStoreNames.contains("state")) rq.result.createObjectStore("state"); };
    rq.onsuccess = function () { res(rq.result); };
    rq.onerror = function () { rej(rq.error); };
  });
  return mirrorDbP;
}
function mirrorWrite(raw) {
  if (!window.indexedDB || typeof raw !== "string" || !raw) return;
  mirrorPending = raw;
  if (mirrorT) return;
  mirrorT = setTimeout(function () {
    mirrorT = null;
    var w = mirrorPending;
    mirrorPending = null;
    if (!w) return;
    mirrorDb().then(function (db) {
      var tx = db.transaction("state", "readwrite");
      tx.objectStore("state").put({ raw: w, t: Date.now() }, "s");
    }).catch(function () {});
  }, 2500);
}
function mirrorRead() {
  return mirrorDb().then(function (db) {
    return new Promise(function (res) {
      var tx = db.transaction("state", "readonly");
      var rq = tx.objectStore("state").get("s");
      tx.oncomplete = function () { res(rq ? rq.result : null); };
      tx.onerror = function () { res(null); };
    });
  }).catch(function () { return null; });
}
function mirrorClear() {
  if (!window.indexedDB) return Promise.resolve();
  return mirrorDb().then(function (db) {
    var tx = db.transaction("state", "readwrite");
    tx.objectStore("state").delete("s");
  }).catch(function () {});
}

function storageSet(raw) {
  try {
    window.localStorage.setItem(STORAGE_KEY, raw);
    hideStorageWarn();
    // هر کاراکتر localStorage حدوداً ۲ بایت است؛ نزدیک ۴.۵ مگابایت هشدار بده
    if (raw.length > 2200000) showStorageWarn("near");
    mirrorWrite(raw);
    return true;
  } catch (e) {
    fallbackStore = raw;
    mirrorWrite(raw);
    showStorageWarn("full");
    return false;
  }
}

var saveChain = Promise.resolve();

function storageSave(stateObj) {
  if (lockState.locked) return; // هرگز حین قفل ذخیره نکن
  if (!storageAvailable) showStorageWarn("blocked");
  var raw = JSON.stringify(stateObj);
  // ثبت زمان تغییر برای ادغام همگام‌سازی (فقط وقتی همگام‌سازی روشن است)
  try { if (typeof SYNC !== "undefined" && SYNC && SYNC.cfg && SYNC.cfg.on && typeof syncMetaTrack === "function") syncMetaTrack(); } catch (e) {}
  if (!lockState.key) {
    storageSet(raw);
    return;
  }
  // قفل فعال: رمزنگاری نامتقارنِ ناهمزمان با AES-GCM
  saveChain = saveChain.then(function () {
    return encryptText(lockState.key, lockState.salt, raw);
  }).then(storageSet).catch(function () {
    fallbackStore = raw;
    showStorageWarn("full");
  });
}

/* ==================# وضعیت برنامه #================== */

// state = { tasks: [{id, title, createdAt, due?, star?}], history: {...}, birthdays: [...], brain: [...], notes: {...} }
// تشخیص اینکه حافظه «رمزنگاری‌شده» است (برای نمایش صفحه قفلقبل از هر چیز)
var bootEncrypted = false;
var bootHadNoStoredState = false;
(function () {
  var raw = null;
  try { raw = window.localStorage.getItem(STORAGE_KEY); } catch (e) {}
  if (!raw) bootHadNoStoredState = true;
  if (typeof raw === "string" && raw.indexOf("ENC1:") === 0) bootEncrypted = true;
})();
/* ==================# 📊 پیگیرهای قابل ویرایش #================== */
// تعریف پیگیرها در خود state ذخیره می‌شود تا هر کاربر بتواند هر پیگیری بسازد/ویرایش کند.
// شناسه‌های قدیمی (water/book/sport/meditation/food/sleep) حفظ شده‌اند تا پاداش‌ها و آمار بشکنند.
var DEFAULT_TRACKER_DEFS = [
  { id: "water", name: "آب", icon: "💧", unit: "لیوان", goal: 8, step: 1, max: 20, color: "linear-gradient(90deg,#0ea5e9,#38bdf8)", updatedAt: 0 },
  { id: "book", name: "کتاب", icon: "📖", unit: "دقیقه", goal: 30, step: 10, max: 480, color: "linear-gradient(90deg,#8b5cf6,#c4b5fd)", updatedAt: 0 },
  { id: "sport", name: "ورزش", icon: "🏃", unit: "دقیقه", goal: 30, step: 10, max: 240, color: "linear-gradient(90deg,#f97316,#fb923c)", updatedAt: 0 },
  { id: "meditation", name: "مدیتیشن", icon: "🧘", unit: "دقیقه", goal: 10, step: 5, max: 60, color: "linear-gradient(90deg,#10b981,#6ee7b7)", updatedAt: 0 },
  { id: "lang", name: "تمرین زبان", icon: "🗣️", unit: "دقیقه", goal: 15, step: 5, max: 180, color: "linear-gradient(90deg,#8b5cf6,#a5b4fc)", updatedAt: 0 }
];
var TRK_ID_RE = /^(water|book|sport|meditation|food|reading|lang|sleep|c[0-9a-z]{3,14})$/;
var TRK_LEGACY_CAPS = { water: 20, book: 480, sport: 240, meditation: 60, food: 10, sleep: 960 };
var TRK_MAX_DEFS = 10;
// شناسه‌های معتبر گربه (قبل از state init برای sanitize)
var CAT_CLOTHES_IDS = ["hat", "bow", "scarf", "glasses", "bell"];
var CAT_DECOR_IDS = ["cushion", "plant", "window", "tunnel", "poster", "lamp"];
var CAT_MISSION_IDS = ["meal", "play2", "clean", "love3"];

function defaultTrackerDefs() { return JSON.parse(JSON.stringify(DEFAULT_TRACKER_DEFS)); }

function sanitizeTrackerDefs(arr) {
  var out = [];
  if (Array.isArray(arr)) {
    var ids = {};
    for (var i = 0; i < arr.length && out.length < TRK_MAX_DEFS; i++) {
      var d = arr[i];
      if (!d || typeof d !== "object") continue;
      var id = typeof d.id === "string" ? d.id : "";
      if (!TRK_ID_RE.test(id) || ids[id]) continue;
      var name = typeof d.name === "string" ? d.name.trim().slice(0, 30) : "";
      if (!name) continue;
      var goal = Math.round(Number(d.goal));
      if (!isFinite(goal) || goal < 1 || goal > 9999) continue;
      var icon = typeof d.icon === "string" && d.icon.trim() ? d.icon.trim().slice(0, 12) : "🎯";
      var unit = typeof d.unit === "string" && d.unit.trim() ? d.unit.trim().slice(0, 15) : "بار";
      var step = Math.round(Number(d.step));
      if (!isFinite(step) || step < 1 || step > 9999) step = 1;
      var max = Math.round(Number(d.max));
      if (!isFinite(max) || max < goal) max = goal;
      if (max > 100000) max = 100000;
      var color = (typeof d.color === "string" && d.color.indexOf("linear-gradient(") === 0 && d.color.length <= 130) ? d.color : "";
      var up = Math.round(Number(d.updatedAt));
      ids[id] = 1;
      out.push({ id: id, name: name, icon: icon, unit: unit, goal: goal, step: step, max: max, color: color, updatedAt: (isFinite(up) && up > 0) ? up : 0 });
    }
  }
  // آرایه‌ی خالی یعنی کاربر همه را حذف کرده — همان خالی می‌ماند؛ فقط کلیدِ غایب/نامعتبر به پیش‌فرض برمی‌گردد
  if (!Array.isArray(arr)) return defaultTrackerDefs();
  return out;
}

function trackerDefs() {
  return Array.isArray(state.trackerDefs) ? state.trackerDefs : DEFAULT_TRACKER_DEFS;
}

// مهاجرت ۳.۱۷.۲/۳.۱۷.۳: پیش‌فرض «تغذیه» → «تمرین زبان»؛ «خواندن» کلاً حذف — داده‌های قدیمی دست‌نخورده می‌مانند
function migrateTrackerDefaults() {
  if (!Array.isArray(state.trackerDefs)) return;
  var changed = false;
  var foodIdx = -1, langIdx = -1, readingIdx = -1;
  for (var i = 0; i < state.trackerDefs.length; i++) {
    var d = state.trackerDefs[i];
    if (d && d.id === "food") foodIdx = i;
    if (d && d.id === "lang") langIdx = i;
    if (d && d.id === "reading") readingIdx = i;
  }
  if (foodIdx !== -1 && langIdx === -1) {
    state.trackerDefs[foodIdx] = { id: "lang", name: "تمرین زبان", icon: "🗣️", unit: "دقیقه", goal: 15, step: 5, max: 180, color: "linear-gradient(90deg,#8b5cf6,#a5b4fc)", updatedAt: Date.now() };
    changed = true;
  } else if (foodIdx !== -1 && langIdx !== -1) {
    state.trackerDefs.splice(foodIdx, 1);
    changed = true;
  }
  if (readingIdx !== -1) {
    state.trackerDefs.splice(readingIdx, 1);
    changed = true;
  }
  if (changed) {
    if (!state.trackers.lang) state.trackers.lang = {};
    if (state.trackerDefs.length > TRK_MAX_DEFS) state.trackerDefs = sanitizeTrackerDefs(state.trackerDefs);
    saveState();
  }
}

// مقدار امروز یک پیگیر؛ حتی اگر پیگیر حذف شده یا کلیدش در state نباشد خطا نمی‌دهد
function tkVal(id) {
  var t = state.trackers && state.trackers[id];
  return (t && t[todayKey()]) || 0;
}

// گارد فیلدهای یخ زنجیره برای stateهای قدیمی/بازیابی‌شده
function ensureStreak() {
  if (typeof state.streakFreezes !== "number" || !isFinite(state.streakFreezes)) state.streakFreezes = 1;
  state.streakFreezes = Math.max(0, Math.min(5, Math.round(state.streakFreezes)));
  if (!state.freezeUsed || typeof state.freezeUsed !== "object") state.freezeUsed = {};
  if (typeof state.streakMilestoneRun !== "number" || !isFinite(state.streakMilestoneRun)) state.streakMilestoneRun = 0;
}

// گارد پیکربندی برنامه‌ریز
function ensurePlanCfg() {
  if (!state.planCfg || typeof state.planCfg !== "object" || !isFinite(Number(state.planCfg.cap))) state.planCfg = { cap: 240 };
  var c = Math.round(Number(state.planCfg.cap));
  if (c < 60) c = 60;
  if (c > 960) c = 960;
  state.planCfg = { cap: c };
}

var STREAK_MILESTONE_STEP = 7; // هر ۷ روز زنجیره کامل، پاداش

// پاداش زنجیره‌ی چندروزه — فقط یک‌بار در هر رکورد زنجیره
function checkStreakMilestone() {
  ensureStreak();
  var s = currentStreakTodayState();
  var last = state.streakMilestoneRun || 0;
  if (s > 0 && s % STREAK_MILESTONE_STEP === 0 && s > last) {
    state.streakMilestoneRun = s;
    addXp(20, "پاداش زنجیره‌ی " + STREAK_MILESTONE_STEP + "روزه");
    addCoins(10, "پاداش زنجیره‌ی " + STREAK_MILESTONE_STEP + "روزه");
    showToast("🔥 " + toFa(s) + " روز پشت‌سرهم کامل! پاداش زنجیره گرفت (+۲۰ XP، +۱۰ سکه)");
    cloudFeedPost("زنجیره‌ی " + toFa(s) + " روزه‌اش را حفظ کرد 🔥");
  } else if (s < last) {
    // زنجیره شکسته؛ رکورد مایل‌استون از نو
    state.streakMilestoneRun = 0;
  }
}

// اگر دیروز کامل نشده بود، یک یخ زنجیره آن را پل می‌زند (روزی یک‌بار در شروع اپ)
function applyStreakFreezeIfNeeded() {
  ensureStreak();
  try {
    var today = todayKey();
    if (window.localStorage.getItem("kr_freezeChecked") === today) return;
    window.localStorage.setItem("kr_freezeChecked", today);
  } catch (e) { return; }
  var yKey = keyDaysAgo(1);
  if (state.freezeUsed[yKey]) return;
  var s = dayStats(yKey);
  if (s.total > 0 && s.pct !== null && s.pct < 100 && state.streakFreezes > 0) {
    state.streakFreezes--;
    state.freezeUsed[yKey] = Date.now();
    var fuKeys = Object.keys(state.freezeUsed);
    if (fuKeys.length > 60) {
      fuKeys.sort();
      for (var i = 0; i < fuKeys.length - 60; i++) delete state.freezeUsed[fuKeys[i]];
    }
    saveState();
    showToast("🧊 دیروز کامل نشده بود ولی یخِ زنجیره مصرف شد — زنجیره‌ات زنده ماند!");
  }
}

var state = bootEncrypted ? { tasks: [], history: {}, birthdays: [], brain: [], notes: {}, reminders: [], goals: [], pomos: {}, moods: {}, gratitude: {}, badges: {}, letters: [], challenges: [], trackers: { water: {}, book: {}, sport: {}, meditation: {}, food: {} }, trackerDefs: defaultTrackerDefs(), streakFreezes: 1, freezeUsed: {}, streakMilestoneRun: 0, planCfg: { cap: 240 }, journals: {}, friends: [], myName: "" } : loadState();

function loadState() {
  return sanitize(storageGet() || {});
}

function saveState() { storageSave(state); }

// اگر localStorage خالی شده باشد ولی نسخه‌ی داخلی IndexedDB سالم باشد، همان را برمی‌گردانیم
function mirrorRestoreBoot() {
  if (bootEncrypted || !bootHadNoStoredState || !window.indexedDB) return;
  mirrorRead().then(function (v) {
    if (!v || typeof v.raw !== "string" || !v.raw || v.raw.indexOf(LOCK_PREFIX) === 0) return;
    var parsed;
    try { parsed = JSON.parse(v.raw); } catch (e) { return; }
    if (typeof isUsableBackupData === "function" && !isUsableBackupData(parsed)) return;
    // اگر کاربر در همین یک ثانیه کاری ثبت کرده باشد، بازگردانی نمی‌کنیم
    var curEmpty = (!state.tasks || !state.tasks.length) && (!state.history || !Object.keys(state.history).length);
    if (!curEmpty) return;
    state = sanitize(parsed);
    saveState();
    try { ensureCat(); ensureProfile(); ensureMissions(); renderAll(); renderProfile(); if (typeof renderCloud === "function") renderCloud(); } catch (e) {}
    showToast("داده‌ها از نسخه پشتیبان داخلی مرورگر بازیابی شد ♻️");
  });
}
setTimeout(mirrorRestoreBoot, 1200);

function doneMapFor(key) {
  return state.history[key] || {};
}

/* ==================# منطق #================== */

function addTask(title, due, slot) {
  var t = (title || "").trim();
  if (!t) return { ok: false, msg: "عنوان کار خالیه! یه چیزی بنویس." };
  if (t.length > 80) return { ok: false, msg: "عنوان خیلی طولانیه (حداکثر ۸۰ حرف)." };
  if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) return { ok: false, msg: "تاریخ انتخابی معتبر نیست." };
  if (slot !== "am" && slot !== "pm") slot = "";

  // جلوگیری از کار تکراری (همان عنوان + همان تاریخ)
  var norm = t.replace(/\s+/g, " ");
  for (var i = 0; i < state.tasks.length; i++) {
    var sameDue = (state.tasks[i].due || null) === (due || null);
    if (state.tasks[i].title.replace(/\s+/g, " ") === norm && sameDue) {
      return { ok: false, msg: "این کار از قبل تو لیسته 🙂" };
    }
  }

  var id = Date.now();
  if (state.tasks.some(function (x) { return x.id === id; })) id += 1;

  var task = { id: id, title: t, createdAt: id, slot: slot };
  if (due) task.due = due;
  state.tasks.push(task);
  snapshotDay();
  saveState();
  markDirty();
  renderAll();
  return { ok: true, msg: due ? ("برای " + relLabel(due) + " (" + faDate(due) + ") ثبت شد 📅") : "اضافه شد ✅" };
}

/* ===== ⚡ بهینه‌سازی: ذخیره‌ی تأخیری + رندر سبک تیک + بازخورد مثبت ===== */

var saveTimer = null;
function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(function () { saveTimer = null; saveState(); }, 350);
}
function flushSave() {
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
  saveState();
}
window.addEventListener("beforeunload", flushSave);
// موبایل/iOS هم با pagehide و مخفی‌شدن صفحه ذخیره شود
window.addEventListener("pagehide", flushSave);
document.addEventListener("visibilitychange", function () {
  if (document.visibilityState === "hidden") { flushSave(); return; }
  // برگشت از پس‌زمینه/قفل گوشی: پومودورو و یادآورها فوراً با زمان واقعی هماهنگ شوند
  try { if (pomo && pomo.running) pomoTick(); } catch (e) {}
  try { if (typeof checkReminders === "function") checkReminders(); } catch (e) {}
  // پس از بازگشت، اتصال ابری و همگام‌سازی تازه شود
  try { if (typeof CLOUD === "object" && CLOUD && CLOUD.ok) { cloudPush(true); if (typeof syncCheck === "function") syncCheck(false); } } catch (e) {}
});
// همگام‌سازی بین تب‌ها: تغییر در تب دیگر، این تب را هم تازه می‌کند
window.addEventListener("storage", function (e) {
  if (e.key !== STORAGE_KEY || !e.newValue) return;
  if (lockState.locked || lockState.key) return;
  if (e.newValue.indexOf("ENC1:") === 0) return;
  var incoming;
  try { incoming = sanitize(JSON.parse(e.newValue)); } catch (err) { return; }
  state = incoming;
  ensureCat();
  ensureProfile();
  ensureMissions();
  renderAll();
});

// لرزش کوتاه هپتیک روی موبایل
function haptic(ms) {
  try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {}
}

// 🎉 ذره‌های جشن از محل تیک + «+۱ امتیاز» شناور
var FX_COLORS = ["#f59e0b", "#16a34a", "#3b82f6", "#8b5cf6", "#ec4899", "#f97316"];
function celebrateAt(el) {
  try {
    var rect = el ? el.getBoundingClientRect() : { left: window.innerWidth / 2, top: window.innerHeight / 2, width: 0, height: 0 };
    var cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    for (var i = 0; i < 12; i++) {
      var p = document.createElement("span");
      p.className = "fx-piece";
      var ang = Math.random() * Math.PI * 2, dist = 40 + Math.random() * 70;
      p.style.left = cx + "px";
      p.style.top = cy + "px";
      p.style.background = FX_COLORS[i % FX_COLORS.length];
      p.style.setProperty("--x", Math.round(Math.cos(ang) * dist) + "px");
      p.style.setProperty("--y", Math.round(Math.sin(ang) * dist - 30) + "px");
      p.style.setProperty("--r", Math.round(Math.random() * 360 - 180) + "deg");
      document.body.appendChild(p);
      (function (node) { setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, 850); })(p);
    }
    var plus = document.createElement("span");
    plus.className = "fx-plus";
    plus.textContent = "+۱ ⚡";
    plus.style.left = cx + "px";
    plus.style.top = (cy - 14) + "px";
    document.body.appendChild(plus);
    setTimeout(function () { if (plus.parentNode) plus.parentNode.removeChild(plus); }, 950);
  } catch (e) {}
}

// فقط بخش‌های وابسته به تیک‌ها رندر می‌شوند (سریع‌تر از renderAll کامل)
function renderTickViews() {
  renderTasks();
  renderDone();
  renderFuture();
  renderFocus();
  renderDash();
  renderHabitQuick();
  renderStats();
  renderLevel();
  renderWeekReview();
  renderHabitStats();
  renderGoals();
  renderChallenges();
  renderBadges();
  if (state.tab === "calendar") renderCalendar();
  renderAnaIfOpen();
  renderPlannerIfOpen();
}

// تیک کار — روز به‌صورت اختیاری (برای ثبت در روزهای گذشته از تقویم)؛
// پاداش/مأموریت فقط برای امروز داده می‌شود تا روزهای گذشته قابل فارم نباشند.
function toggleDone(id, el, dayKey) {
  var day = (typeof dayKey === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dayKey)) ? dayKey : todayKey();
  var isToday = day === todayKey();
  if (!state.history[day]) state.history[day] = {};
  var map = state.history[day];
  var justDone = !map[id];
  if (map[id]) delete map[id];
  else map[id] = true;
  // نقشه‌ی خالی رو نگه نمی‌داریم تا فایل تمیز بمونه
  if (Object.keys(map).length === 0) delete state.history[day];
  snapshotDay(day);
  scheduleSave();
  markDirty();
  renderTickViews();
  if (justDone && !isToday) {
    // ثبت جبرانی روز گذشته: بدون پاداش، بدون مأموریت — فقط داده
    showToast("برای " + faDate(day) + " ثبت شد ✅ (روزهای گذشته پاداش ندارند)");
    return;
  }
  if (justDone) {
    haptic(25);
    celebrateAt(el || null);
    // پاداش هر کار در هر روز فقط یک‌بار؛ تیک‌زدن/برداشتن مکرر XP و سکه نمی‌سازد
    if (!state.tickAward || typeof state.tickAward !== "object") state.tickAward = {};
    var ta = state.tickAward[day];
    if (!ta) { ta = {}; state.tickAward[day] = ta; }
    var alreadyClaimed = !!ta[id]; // هر ردپای قبلی (true/object/revoked) یعنی پاداش این کار امروز تصمیمش گرفته شده
    var beforeCatLevel = state.cat ? catLevel(state.cat) : 1;
    var beforeUserLevel = lvlOf(state.xp || 0);
    var rewardInfo = null;
    if (!alreadyClaimed) {
      rewardInfo = onTickRewards(el, id, { quiet: true });
      // ثبت دقیق پاداش داده‌شده (سکه، XP حساب و XP گربه) تا هنگام لغوِ تیک دقیق برگردد
      ta[id] = { c: Math.max(0, Math.round(rewardInfo.coins)), x: Math.max(0, Math.round(rewardInfo.xp)), cx: Math.max(0, Math.round(rewardInfo.catXp || 0)) };
    }
    var task = null;
    for (var ti = 0; ti < state.tasks.length; ti++) if (state.tasks[ti].id === id) task = state.tasks[ti];
    showTaskRewardModal(task, {
      alreadyClaimed: alreadyClaimed,
      reward: rewardInfo,
      levelUp: !!state.cat && catLevel(state.cat) > beforeCatLevel,
      userLevelUp: lvlOf(state.xp || 0) > beforeUserLevel
    });
  } else if (isToday) {
    // ↩️ لغو تیک: برگشت متقارن پاداش — فقط اگر برگشت نگرفته باشد و مقدارش ثبت شده باشد
    if (!state.tickAward || !state.tickAward[day]) return;
    var rec = state.tickAward[day][id];
    if (!rec || typeof rec !== "object") return; // true/revoked قدیمی یا بدون رکورد — برگشتی ندارد
    var dc = Math.max(0, Math.round(rec.c || 0));
    var dx = Math.max(0, Math.round(rec.x || 0));
    var dcx = Math.max(0, Math.round(rec.cx || 0));
    if (dc > 0) addCoins(-dc, "لغو تیک کار");
    if (dx > 0) addXp(-dx, "لغو تیک کار");
    if (dcx > 0) addCatXp(-dcx, "لغو تیک کار", { quiet: true });
    // شمارنده ورزش هم متقارن برگردد
    var utask = null;
    for (var ui = 0; ui < state.tasks.length; ui++) if (state.tasks[ui].id === id) utask = state.tasks[ui];
    if (utask && SPORT_RE.test(utask.title) && (state.counters.sport || 0) > 0) {
      state.counters.sport--;
      if (state.cat && utask.title) { state.cat.e = Math.max(catStatFloor(state.cat), state.cat.e - 8); state.cat.j = Math.max(catStatFloor(state.cat), state.cat.j - 4); }
    }
    state.tickAward[day][id] = "revoked"; // تیک دوباره پاداش نمی‌گیرد و برگشت دوباره هم انجام نمی‌شود
    saveState();
    if (dc > 0 || dx > 0 || dcx > 0) showToast("پاداش تیک برگشت گرفته شد ↩️ (" + toFa(dc) + " سکه، " + toFa(dx) + " XP" + (dcx ? "، " + toFa(dcx) + " XP گربه" : "") + ")");
  }
}

function showTaskRewardModal(task, info) {
  info = info || {};
  var reward = info.reward || {};
  var coins = Math.max(0, Number(reward.coins) || 0);
  var xp = Math.max(0, Number(reward.xp) || 0);
  var catXp = Math.max(0, Number(reward.catXp) || 0);
  var budget = taskCoinBudget();
  var daily = dayStats(todayKey());
  var prog = state.cat ? catProgress(state.cat) : { level: 1, stage: 0, curInLevel: 0, needInLevel: 40, remaining: 40 };
  var hasSpecial = !!(info.levelUp || info.userLevelUp || reward.fullDay);
  $("taskRewardBadge").textContent = info.levelUp ? "🐱⭐" : info.userLevelUp ? "⬆️⚡" : reward.fullDay ? "🌟" : "✅";
  $("taskRewardTitle").textContent = info.levelUp ? "عالی بود! گربه به سطح " + toFa(prog.level) + " رسید"
    : info.userLevelUp ? "تبریک! به سطح حساب " + toFa(lvlOf(state.xp || 0)) + " رسیدی"
    : reward.fullDay ? "🌟 همه‌ی کارهای امروز کامل شد!"
    : "آفرین! انجامش دادی";
  $("taskRewardTask").textContent = task ? task.title : "کار امروز";
  $("taskRewardCoins").textContent = "+" + toFa(coins);
  $("taskRewardXp").textContent = "+" + toFa(xp);
  if ($("taskRewardCatXp")) $("taskRewardCatXp").textContent = "+" + toFa(catXp);

  var evEl = $("taskRewardEvents");
  if (evEl) {
    var evs = [];
    if (reward.fullDay) evs.push("🌟 پاداش تکمیل روز: +۱۵ XP حساب، +۲۵ XP گربه و +۱۰ سکه ویژه!");
    if (info.userLevelUp) evs.push("⚡ ارتقای سطح حساب به سطح " + toFa(lvlOf(state.xp || 0)) + "!");
    if (info.levelUp) evs.push("🐱 رشد گربه به سطح " + toFa(prog.level) + (reward.catEvolved ? " — تکامل به «" + CAT_STAGES[prog.stage].name + "» ✨" : "!"));
    if (evs.length) {
      evEl.textContent = evs.join(" · ");
      evEl.style.display = "block";
    } else {
      evEl.style.display = "none";
    }
  }

  var note = $("taskRewardNote");
  var rewardLimited = !!(reward.tick && reward.tick.allowed < reward.tick.wanted);
  if (info.alreadyClaimed) {
    note.textContent = "این کار امروز یک‌بار پاداش گرفته؛ تیک دوباره فقط وضعیت کار را ثبت می‌کند و پاداش تکراری نمی‌دهد.";
    note.className = "reward-note limited";
  } else if (rewardLimited) {
    note.textContent = "سقف روزانه‌ی سکه تیک کارها (۳۰ سکه) پر شده؛ اما XP حساب، XP رشد گربه، مأموریت‌ها و بازی ذهن همچنان پاداش می‌دهند.";
    note.className = "reward-note limited";
  } else if (!budget.remaining) {
    note.textContent = "سقف روزانه‌ی سکه کارها (۳۰ سکه) کامل شد! برای سکه بیشتر از مأموریت‌ها، پومودورو و بازی ذهن استفاده کن.";
    note.className = "reward-note limited";
  } else {
    note.textContent = hasSpecial ? "همه‌ی پاداش‌ها یکجا به حسابت و رشد گربه اضافه شد 🎉" : "کار ثبت شد و سکه، XP حساب و XP گربه به حسابت اضافه شد.";
    note.className = "reward-note";
  }
  $("taskRewardCap").textContent = toFa(budget.earned) + " از " + toFa(budget.cap);
  $("taskRewardCapFill").style.width = Math.min(100, Math.round((budget.earned / budget.cap) * 100)) + "%";
  var present = tasksPresentOn(todayKey());
  var doneMap = state.history[todayKey()] || {};
  var pending = 0;
  for (var i = 0; i < present.length; i++) if (!doneMap[present[i].id]) pending++;
  var next = $("taskRewardNext");
  if (budget.remaining > 0) {
    var nextCoins = Math.min(2, budget.remaining);
    next.textContent = (pending ? "تیک بعدی: " : "کارهای امروز تمام شد؛ فردا: ") + "+" + toFa(nextCoins) + " سکه، +۵ XP حساب و +۴ XP گربه.";
  } else {
    next.textContent = "سقف سکه کارها امروز پر شده؛ مأموریت‌های روزانه، بازی ذهن، پومودورو و تکمیل روز همچنان سکه می‌دهند.";
  }
  $("taskRewardProgress").textContent = "امروز: " + (daily.total ? toFa(daily.done) + " از " + toFa(daily.total) + " کار" : "بدون کار") + " · گربه سطح " + toFa(prog.level) + " (" + toFa(prog.curInLevel) + "/" + toFa(prog.needInLevel) + " XP)";
  var modal = $("taskRewardModal");
  var rewardBox = modal.querySelector(".reward-modal");
  if (getComputedStyle(modal).display === "none") modal.dataset.prevOverflow = document.body.style.overflow || "";
  document.body.style.overflow = "hidden";
  modal.style.display = "flex";
  rewardBox.scrollTop = 0;
  requestAnimationFrame(function () { rewardBox.scrollTop = 0; });
  setTimeout(function () { try { $("taskRewardCloseX").focus({ preventScroll: true }); } catch (err) { try { $("taskRewardCloseX").focus(); } catch (ignored) {} } }, 60);
}

function closeTaskRewardModal() {
  var modal = $("taskRewardModal");
  if (!modal || getComputedStyle(modal).display === "none") return;
  modal.style.display = "none";
  document.body.style.overflow = modal.dataset.prevOverflow || "";
}

function removeTask(id) {
  var task = null;
  for (var i = 0; i < state.tasks.length; i++) {
    if (state.tasks[i].id === id) task = state.tasks[i];
  }
  if (!task) return;
  var ok = window.confirm("«" + task.title + "» برای همیشه از لیست پاک بشه؟ (آمار روزهای قبلی دست نمی‌خوره)");
  if (!ok) return;

  state.tasks = state.tasks.filter(function (t) { return t.id !== id; });
  var today = todayKey();
  if (state.history[today]) {
    delete state.history[today][id];
    if (Object.keys(state.history[today]).length === 0) delete state.history[today];
  }
  // حذف از تاریخچه‌ی همه‌ی روزها تا درصد روزهای قدیمی نیز منطقی بماند؟
  // تصمیم: تاریخچه‌ی قدیمی را نگه می‌داریم (فقط تیک امروز حذف می‌شود) تا آمار گذشته واقعی بماند.
  snapshotDay();
  saveState();
  markDirty();
  renderAll();
  showToast("پاک شد 🗑️");
}

function clearToday() {
  if (window.confirm("همه‌ی تیک‌های امروز برداشته بشه؟")) {
    delete state.history[todayKey()];
    snapshotDay();
    saveState();
    markDirty();
    renderAll();
    showToast("تیک‌های امروز پاک شد 🔄");
  }
}

// ===== روابط تاریخ/کار =====
// کارهای «روزانه» (بدون due) هر روز بعد از ساختن‌شدن حضور دارند.
// کارهای «یک‌بازی» (با due = تاریخ مشخص) از روزِ due به بعد حاضرند تا وقتی تیک بخورند (حتی معوق می‌مانند).

var fdCache = null; // first-done-day per task id
function markDirty() { fdCache = null; }

function firstDoneDay(id) {
  if (!fdCache) {
    fdCache = {};
    var keys = Object.keys(state.history).sort();
    for (var k = 0; k < keys.length; k++) {
      var ids = state.history[keys[k]];
      for (var idStr in ids) {
        if (ids[idStr] === true && typeof fdCache[idStr] === "undefined") fdCache[idStr] = keys[k];
      }
    }
  }
  var v = fdCache[id];
  return typeof v === "undefined" ? null : v;
}

// شماره‌ی روز هفته برای کلید تاریخ (۰=یکشنبه تا ۶=شنبه)
function weekdayOfKey(key) {
  var p = key.split("-");
  return new Date(+p[0], +p[1] - 1, +p[2]).getDay();
}
// آیا کار تکراری در این روز برنامه دارد؟ (repDays خالی یعنی هر روز)
function repTaskOn(task, key) {
  if (task.rep !== true) return false;
  if (Array.isArray(task.repDays) && task.repDays.length) {
    return task.repDays.indexOf(weekdayOfKey(key)) !== -1;
  }
  return true;
}

// آیا کار یک‌بازی در روز key حاضر است؟
function oneOffPresent(task, key) {
  // کار تکراری: از روزِ سررسید به بعد، فقط در روزهای انتخاب‌شده‌ی هفته
  if (task.rep === true) return key >= task.due && repTaskOn(task, key);
  var fd = firstDoneDay(task.id);
  if (fd !== null && fd < key) return false;      // قبلاً (قبل از این روز) تمام شده
  if (fd === key) return key >= task.due;          // همین امروز تمام شده: فقط اگر در روزِ سررسید/بعدِ آن
  return key >= task.due;                          // هنوز انجام نشده: از روز سررسید به بعد حاضر است
}

// کارهای حاضر در یک روز معین با ترتیب منطقی
function tasksPresentOn(key) {
  var p = key.split("-");
  var endMs = new Date(+p[0], +p[1] - 1, +p[2], 23, 59, 59).getTime();
  var list = [];
  for (var i = 0; i < state.tasks.length; i++) {
    var t = state.tasks[i];
    var fd = firstDoneDay(t.id);
    if (t.due) {
      if (oneOffPresent(t, key)) list.push(t);
    } else if (t.createdAt <= endMs) {
      // کار تکراری در روزهای برنامه‌ریزی‌شده برمی‌گردد؛ کار عادی یک‌بارمصرف است و بعد از تیک حذف می‌شود
      if (t.rep === true ? repTaskOn(t, key) : (fd === null || fd >= key)) list.push(t);
    }
  }
  return list;
}

function dayStats(key) {
  var snap = state.daySnap && state.daySnap[key];
  if (snap && typeof snap.t === "number" && snap.t > 0) {
    var sdone = Math.min(snap.d || 0, snap.t);
    return { total: snap.t, done: sdone, pct: Math.round((sdone / snap.t) * 100) };
  }
  var existing = tasksPresentOn(key);
  var total = existing.length;
  var done = 0;
  if (total > 0) {
    var map = doneMapFor(key);
    for (var i = 0; i < existing.length; i++) {
      if (map[existing[i].id]) done++;
    }
  }
  var pct = total === 0 ? null : Math.round((done / total) * 100);
  return { total: total, done: done, pct: pct };
}

// ثبت اسنپ‌شات وضعیت امروز برای آمار پایدار روزهای گذشته
function snapshotDay(key) {
  key = key || todayKey();
  if (!state.daySnap) state.daySnap = {};
  var present = tasksPresentOn(key);
  if (!present.length) { delete state.daySnap[key]; return; }
  var map = doneMapFor(key);
  var done = 0;
  for (var i = 0; i < present.length; i++) if (map[present[i].id]) done++;
  state.daySnap[key] = { t: present.length, d: done };
}

// strconv: درصد روز کامل یعنی همه‌ی کارهای موجود آن روز تیک خورده باشند
function currentStreakTodayState() {
  // اگر امروز ۱۰۰٪ نیست، استریک از دیروز شمرده می‌شود؛ روزهایی بدون کار skip می‌شوند
  var start = dayStats(todayKey()).pct === 100 ? 0 : 1;
  var streak = 0;
  for (var i = start; i < 3650; i++) {
    var k = keyDaysAgo(i);
    var s = dayStats(k);
    if (s.total === 0) continue; // روز بی‌کار، نمی‌شکند و نمی‌شمارد
    if (s.pct === 100 || (state.freezeUsed && state.freezeUsed[k])) { streak++; continue; } // روز کامل یا پل‌زده‌شده با 🧊
    break;
  }
  return streak;
}

// بهترین استریک تاریخچه (روی حداکثر ۳۶۵۰ روز)
function bestStreak() {
  var best = 0, cur = 0;
  for (var i = 3649; i >= 0; i--) {
    var s = dayStats(keyDaysAgo(i));
    if (s.total === 0) { continue; }
    if (s.pct === 100) { cur++; if (cur > best) best = cur; }
    else cur = 0;
  }
  // امروز که هنوز در حال انجام است، بالاتر از best فعلی ممکن نیست؛ ولی برای درستی، استریکِ فعلی را هم چک می‌کنیم
  var cur2 = currentStreakTodayState();
  return Math.max(best, cur2);
}

function totalDoneCount() {
  var n = 0;
  var keys = Object.keys(state.history);
  for (var k = 0; k < keys.length; k++) {
    n += Object.keys(state.history[keys[k]]).length;
  }
  return n;
}

function weekAverage() {
  var sum = 0, cnt = 0;
  for (var i = 0; i < 7; i++) {
    var s = dayStats(keyDaysAgo(i));
    if (s.pct !== null) { sum += s.pct; cnt++; }
  }
  return cnt === 0 ? null : Math.round(sum / cnt);
}

/* ==================# رندر #================== */

function renderAll() {
  renderHeader();
  renderGreet();
  renderQuote();
  renderBdayBanner();
  renderBackupBanner();
  renderRemBanner();
  renderDash();
  renderTasks();
  renderDone();
  renderFuture();
  renderFocus();
  renderHabitQuick();
  renderCatMini();
  renderBrain();
  renderStats();
  renderLevel();
  renderWeekReview();
  renderHabitStats();
  renderGoals();
  renderNote();
  renderBirthdays();
  renderReminders();
  pomoRender();
  renderMood();
  renderGratitude();
  renderLetters();
  renderChallenges();
  renderTrackers();
  renderBadges();
  renderFriends();
  renderLive();
  renderMissions();
  renderXpBits();
  if (state.tab === "calendar") renderCalendar();
  renderAnaIfOpen();
  renderPlannerIfOpen();
  if (state.cat) catAwardDailyLevel(todayKey(), true);
}

// اولویت چیدمان در لیست امروز: روزانه (۰) → سررسیدِ امروز (۱) → دیرکرد (۲)؛ ستاره‌دارتر
function rowRank(t, today) {
  if (t.due) return diffDays(t.due, today) < 0 ? 2 : 1;
  return 0;
}

function renderTasks() {
  var list = $("taskList");
  list.textContent = ""; // جلوگیری از تزریق HTML؛ همه را با DOM API می‌سازیم

  var today = todayKey();
  var map = doneMapFor(today);

  var rows = tasksPresentOn(today);
  rows.sort(function (a, b) {
    // ستاره‌دارها بالای لیست، بعد اولویت روز، بعد ترتیب ساخته‌شدن
    if (a.star !== b.star) return (b.star ? 1 : 0) - (a.star ? 1 : 0);
    var ra = rowRank(a, today), rb = rowRank(b, today);
    if (ra !== rb) return ra - rb;
    if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt;
    return a.title.localeCompare(b.title, "fa");
  });

  // فقط کارهای انجام‌نشده در لیست می‌مانند؛ تیک‌خورده‌ها به بخش «انجام‌شده‌ها» می‌روند
  var active = [];
  for (var i = 0; i < rows.length; i++) {
    if (!map[rows[i].id]) active.push(rows[i]);
  }

  if (active.length === 0) {
    var empty = document.createElement("div");
    empty.className = "empty-msg";
    if (state.tasks.length === 0) {
      empty.textContent = "هنوز کاری اضافه نکردی. از فرم بالا شروع کن! 🌱";
    } else if (rows.length > 0) {
      empty.textContent = "همه‌ی کارهای امروز انجام شد 🎉";
    } else {
      empty.textContent = "همه‌ی کارهایت تمام شده! یه کار جدید اضافه کن ✨";
    }
    list.appendChild(empty);
  } else {
    // گروه‌بندی روتین: 🌅 صبح → ☀️ بقیه‌ی روز → 🌙 شب
    var groups = { am: [], "": [], pm: [] };
    for (var g = 0; g < active.length; g++) {
      var t = active[g];
      groups[t.slot === "am" || t.slot === "pm" ? t.slot : ""].push(t);
    }
    var order = [["am", "🌅 صبح"], ["", "☀️ بقیه‌ی روز"], ["pm", "🌙 شب"]];
    var firstHead = true;
    for (var oi = 0; oi < order.length; oi++) {
      var gkey = order[oi][0], gtitle = order[oi][1], gtasks = groups[gkey];
      if (gtasks.length === 0) continue;
      if (gtasks.length !== active.length || gkey !== "") {
        var head = document.createElement("div");
        head.className = "routine-head";
        if (!firstHead) head.style.marginTop = "14px";
        head.textContent = gtitle + " (" + toFa(gtasks.length) + ")";
        list.appendChild(head);
        firstHead = false;
      }
      for (var j = 0; j < gtasks.length; j++) {
        var t2 = gtasks[j];
        list.appendChild(buildTaskRow(t2, false, { overdue: !!(t2.due && diffDays(t2.due, today) < 0) }));
      }
    }
  }

  // پیشرفت
  var s = dayStats(today);
  if (s.total === 0) {
    $("progressLabel").textContent = toFa("0 از 0");
    $("progressPct").textContent = toFa("0") + "٪";
    $("progressFill").style.width = "0%";
    $("celebrate").style.display = "none";
  } else {
    $("progressLabel").textContent = toFa(s.done + " از " + s.total);
    $("progressPct").textContent = toFa(s.pct) + "٪";
    $("progressFill").style.width = s.pct + "%";

    if (s.pct === 100) {
      var cel = $("celebrate");
      cel.style.display = "block";
      var msgs = ["🎉 آفرین! امروز همه رو انجام دادی!", "🔥 عالی بودی! روز کامل تموم شد", "💪 قهرمان! همه تیک خورد"];
      cel.textContent = msgs[Math.floor(Math.random() * msgs.length)];
    } else {
      $("celebrate").style.display = "none";
    }
  }
}

// بخش «✅ انجام‌شده‌ها»: کارهای تیک‌خورده، امروز + آرشیو روزهای قبل
var doneArchiveOpen = false;

function renderDone() {
  var wrap = $("doneWrap");
  var list = $("doneList");
  var olderWrap = $("doneOlderWrap");
  var olderBtn = $("doneOlderBtn");
  list.textContent = "";
  olderWrap.textContent = "";

  var today = todayKey();
  var doneTodayMap = doneMapFor(today);
  var doneToday = [];
  var doneOlder = [];
  for (var i = 0; i < state.tasks.length; i++) {
    var t = state.tasks[i];
    if (doneTodayMap[t.id]) {
      // امروز تیک خورده (چه تکراری چه یک‌بارمصرف)
      doneToday.push({ t: t, day: today });
    } else {
      var fd = firstDoneDay(t.id);
      if (fd === null) continue;
      if (t.rep !== true) doneOlder.push({ t: t, day: fd }); // کارهای تکراری در آرشیو نمی‌آیند تا شلوغ نشود
    }
  }
  doneToday.sort(function (a, b) { return a.t.createdAt - b.t.createdAt; });
  doneOlder.sort(function (a, b) { return a.day === b.day ? b.t.createdAt - a.t.createdAt : (a.day < b.day ? 1 : -1); });

  var total = doneToday.length + doneOlder.length;
  if (total === 0) { wrap.style.display = "none"; return; }
  wrap.style.display = "block";

  for (var a = 0; a < doneToday.length; a++) list.appendChild(buildDoneRow(doneToday[a].t, doneToday[a].day, false));

  olderBtn.textContent = "";
  if (doneOlder.length > 0) {
    olderBtn.style.display = "inline-block";
    olderBtn.appendChild(document.createTextNode(doneArchiveOpen ? "▲ بستن آرشیو" : "▼ کارهای روزهای قبل ("));
    if (!doneArchiveOpen) {
      var c = document.createElement("span");
      c.textContent = toFa(doneOlder.length);
      olderBtn.appendChild(c);
      olderBtn.appendChild(document.createTextNode(")"));
    }
  } else {
    olderBtn.style.display = "none";
  }
  olderWrap.style.display = doneArchiveOpen ? "block" : "none";
  if (doneArchiveOpen) {
    for (var b = 0; b < doneOlder.length; b++) olderWrap.appendChild(buildDoneRow(doneOlder[b].t, doneOlder[b].day, true));
  }
}

function buildDoneRow(task, dayKey, isOlder) {
  var row = document.createElement("div");
  row.className = "task-item done";

  var check = document.createElement("span");
  check.className = "done-check";
  check.textContent = "✔";

  var title = document.createElement("span");
  title.className = "task-title";
  title.textContent = task.title;

  if (task.rep === true) {
    var st = taskStreak(task.id, task);
    if (st >= 1) {
      var sb = document.createElement("span");
      sb.className = "streak-badge";
      sb.textContent = "🔥 " + toFa(st) + " روز";
      sb.title = "زنجیره — روزهای پشت‌سرهم";
      row.appendChild(sb);
    }
  }

  var badge = document.createElement("span");
  badge.className = "done-day-badge";
  badge.textContent = (isOlder ? relLabel(dayKey) : "امروز") + (task.rep === true ? " 🔁" : "");

  var undo = document.createElement("button");
  undo.className = "task-undo";
  undo.type = "button";
  undo.title = "برگرداندن به لیست";
  undo.setAttribute("aria-label", "برگرداندن به لیست: " + task.title);
  undo.textContent = "↩️";
  undo.addEventListener("click", function () { unDoneEntry(task.id, dayKey); });

  var del = document.createElement("button");
  del.className = "task-delete";
  del.type = "button";
  del.title = "حذف برای همیشه";
  del.setAttribute("aria-label", "حذف کار انجام‌شده: " + task.title);
  del.textContent = "🗑️";
  del.addEventListener("click", function () { removeTask(task.id); });

  row.appendChild(check);
  row.appendChild(title);
  row.appendChild(badge);
  row.appendChild(undo);
  row.appendChild(del);
  return row;
}

// برداشتن تیک از یک روز معین → کار به لیست برمی‌گردد
function unDoneEntry(id, dayKey) {
  if (state.history[dayKey]) {
    delete state.history[dayKey][id];
    if (Object.keys(state.history[dayKey]).length === 0) delete state.history[dayKey];
  }
  saveState();
  markDirty();
  renderAll();
  showToast("برگشت به لیست ↩️");
}

// بخش «کارهای آینده»: کارهای یک‌بازی که روز سررسیدشان هنوز نرسیده
function renderFuture() {
  var wrap = $("futureWrap");
  var list = $("futureList");
  list.textContent = "";

  var today = todayKey();
  var future = [];
  for (var i = 0; i < state.tasks.length; i++) {
    var t = state.tasks[i];
    var fd = firstDoneDay(t.id);
    if (!t.due || diffDays(t.due, today) <= 0) continue;
    if (t.rep === true ? fd !== today : fd === null) future.push(t);
  }
  future.sort(function (a, b) {
    var r = a.due - b.due ? (a.due < b.due ? -1 : 1) : 0;
    if (r !== 0) return r;
    return a.createdAt - b.createdAt;
  });

  if (future.length === 0) {
    wrap.style.display = "none";
    return;
  }
  wrap.style.display = "block";
  for (var j = 0; j < future.length; j++) list.appendChild(buildFutureRow(future[j]));
}

function buildFutureRow(task) {
  var row = document.createElement("div");
  row.className = "future-row";

  var cb = document.createElement("input");
  cb.type = "checkbox";
  cb.className = "task-check";
  cb.checked = false;
  cb.setAttribute("aria-label", task.title);
  cb.title = "اگر همین الان انجامش دادی تیک بزن";
  cb.addEventListener("change", function () { toggleDone(task.id); });

  var title = document.createElement("span");
  title.className = "future-title";
  title.textContent = task.title;

  var when = document.createElement("span");
  when.className = "future-date";
  when.textContent = relLabel(task.due) + " • " + faDate(task.due);

  var del = document.createElement("button");
  del.className = "task-delete";
  del.type = "button";
  del.title = "حذف کار";
  del.setAttribute("aria-label", "حذف کار: " + task.title);
  del.textContent = "🗑️";
  del.addEventListener("click", function () { removeTask(task.id); });

  var rep = document.createElement("button");
  rep.className = "task-rep";
  rep.type = "button";
  rep.title = task.rep ? "هر روز تکرار می‌شود — برداشتن تکرار" : "هر روز تکرار شود";
  rep.setAttribute("aria-label", "تکرار روزانه: " + task.title);
  rep.textContent = task.rep ? "🔁" : "1×";
  rep.addEventListener("click", function () { toggleRep(task.id); });

  row.appendChild(cb);
  row.appendChild(title);
  row.appendChild(when);
  row.appendChild(rep);
  row.appendChild(del);
  return row;
}

function renderHeader() {
  $("dateText").textContent = todayPersian();
}

function buildTaskRow(task, done, opts) {
  var row = document.createElement("div");
  row.className = "task-item" + (done ? " done" : "");

  var cb = document.createElement("input");
  cb.type = "checkbox";
  cb.className = "task-check";
  cb.checked = done;
  cb.setAttribute("aria-label", task.title);
  cb.addEventListener("change", function () { toggleDone(task.id, cb); });

  var title = document.createElement("span");
  title.className = "task-title";
  title.textContent = task.title; // امن: بدون innerHTML

  if (opts && opts.overdue) {
    var ob = document.createElement("span");
    ob.className = "overdue-badge";
    ob.textContent = "دیر کرد";
    row.appendChild(ob);
  }

  var badge = document.createElement("span");
  badge.className = "task-done-badge";
  badge.textContent = "✔ انجام شد";

  if (task.rep === true) {
    var st = taskStreak(task.id, task);
    if (st >= 1) {
      var sb = document.createElement("span");
      sb.className = "streak-badge";
      sb.textContent = "🔥 " + toFa(st) + " روز";
      sb.title = "زنجیره — روزهای پشت‌سرهم";
      row.appendChild(sb);
    }
  }

  var del = document.createElement("button");
  del.className = "task-delete";
  del.type = "button";
  del.title = "حذف کار";
  del.setAttribute("aria-label", "حذف کار: " + task.title);
  del.textContent = "🗑️";
  del.addEventListener("click", function () { removeTask(task.id); });

  var star = document.createElement("button");
  star.className = "task-star";
  star.type = "button";
  star.title = task.star ? "برداشتن ستاره" : "پرتکرار مهم";
  star.setAttribute("aria-label", "ستاره‌دار کردن: " + task.title);
  star.textContent = task.star ? "⭐" : "☆";
  star.addEventListener("click", function () { toggleStar(task.id); });

  var rep = document.createElement("button");
  rep.className = "task-rep";
  rep.type = "button";
  rep.title = task.rep ? "هر روز تکرار می‌شود — برداشتن تکرار" : "هر روز تکرار شود";
  rep.setAttribute("aria-label", "تکرار روزانه: " + task.title);
  rep.textContent = task.rep ? "🔁" : "1×";
  rep.addEventListener("click", function () { toggleRep(task.id); });

  var jrn = null;
  if (task.rep === true) {
    jrn = document.createElement("button");
    jrn.className = "task-journal";
    jrn.type = "button";
    var jt = journalText(task.id, todayKey());
    if (jt !== null) jrn.classList.add("has-entry");
    jrn.title = "📓 دفترچه‌ی این عادت";
    jrn.setAttribute("aria-label", "دفترچه‌ی عادت: " + task.title);
    jrn.textContent = "📓";
    jrn.addEventListener("click", function () { openJournal(task.id); });
  }

  row.appendChild(cb);
  row.appendChild(title);
  row.appendChild(badge);
  if (jrn) row.appendChild(jrn);
  row.appendChild(star);
  row.appendChild(rep);
  row.appendChild(del);
  return row;
}

/* ===== 📓 دفترچه‌ی هر عادت ===== */
function journalText(taskId, key) {
  if (!state.journals || !state.journals[taskId]) return null;
  var v = state.journals[taskId][key];
  return typeof v === "string" ? v : null;
}

function openJournal(taskId) {
  var task = null;
  for (var i = 0; i < state.tasks.length; i++) if (state.tasks[i].id === taskId) task = state.tasks[i];
  if (!task) return;
  var cur = journalText(taskId, todayKey()) || "";
  var txt = window.prompt("📓 دفترچه‌ی «" + task.title + "» — امروز چطور پیش رفت؟", cur);
  if (txt === null) return;
  txt = txt.trim().slice(0, 500);
  if (!txt) {
    if (state.journals[taskId]) { delete state.journals[taskId][todayKey()]; }
    showToast("یادداشت امروز پاک شد");
  } else {
    if (!state.journals[taskId]) state.journals[taskId] = {};
    state.journals[taskId][todayKey()] = txt;
    showToast("در دفترچه ثبت شد 📓");
  }
  saveState();
  markDirty();
  renderAll();
}

function toggleRep(id) {
  // باز کردن انتخابگر روزهای هفته؛ روشن/خاموش کردن تکرار داخل همان مودال انجام می‌شود
  repModalOpen(id);
}

function toggleStar(id) {
  for (var i = 0; i < state.tasks.length; i++) {
    if (state.tasks[i].id === id) { state.tasks[i].star = !state.tasks[i].star; break; }
  }
  saveState();
  markDirty();
  renderAll();
}

/* ===== 🎯 حالت تمرکز ===== */
function renderFocus() {
  var el = $("focusStrip");
  var card = $("focusCard");
  el.textContent = "";
  var today = todayKey();
  var present = tasksPresentOn(today);
  // انتخاب با امتیاز برنامه‌ریز (فوری‌ترین/مهم‌ترین) — فقط نمایشی، هیچ جابه‌جایی
  var pick = null, best = -1;
  for (var i = 0; i < present.length; i++) {
    if (doneMapFor(today)[present[i].id]) continue;
    var sc = plannerScore(present[i], today);
    if (!sc) continue;
    if (sc.score > best) { best = sc.score; pick = present[i]; }
  }
  if (!pick) { el.style.display = "none"; if (card) card.style.display = "none"; return; }
  el.style.display = "flex";
  if (card) card.style.display = "";

  var label = document.createElement("span");
  label.textContent = "🎯 الان فقط این:";

  var text = document.createElement("span");
  text.className = "fs-text";
  text.textContent = pick.title;

  var btn = document.createElement("button");
  btn.className = "fs-btn";
  btn.type = "button";
  btn.textContent = "✅ انجامش دادم";
  btn.addEventListener("click", function () { toggleDone(pick.id); });

  el.appendChild(label);
  el.appendChild(text);
  el.appendChild(btn);
}

/* ==================# 🏠 داشبورد خانه #================== */

function renderGreet() {
  var h = new Date().getHours();
  var g = h < 5 ? "شب بخیر" : (h < 12 ? "صبح بخیر" : (h < 17 ? "ظهر بخیر" : "عصر بخیر"));
  var nm = (state.myName || "").trim();
  var el = $("greetText");
  if (el) el.textContent = g + (nm ? "، " + nm : "") + " 👋";
  var av = $("avatarEmoji");
  if (av && state.profile) av.textContent = state.profile.av || "😺";
}

function renderDash() {
  var s = dayStats(todayKey());
  var pct = s.total === 0 ? 0 : s.pct;
  var fg = $("donutFg");
  if (fg) {
    var C = 2 * Math.PI * 52;
    fg.style.strokeDasharray = C.toFixed(1);
    fg.style.strokeDashoffset = (C * (1 - pct / 100)).toFixed(1);
    fg.classList.toggle("full", pct >= 100);
  }
  if ($("donutPct")) $("donutPct").textContent = toFa(pct) + "٪";
  if ($("donutSub")) $("donutSub").textContent = toFa(s.done) + " از " + toFa(s.total);
  if ($("stStreak")) $("stStreak").textContent = toFa(currentStreakTodayState());
  if ($("stBest")) $("stBest").textContent = toFa(bestStreak());
  if ($("stFreeze")) $("stFreeze").textContent = toFa(state.streakFreezes || 0);
  var msg;
  if (s.total === 0) msg = "امروز هنوز کاری ثبت نشده — از فرم بالا شروع کن 🌱";
  else if (pct === 100) msg = "همه‌ی کارهای امروز کامل شد — فوق‌العاده بود! 🎉";
  else if (pct >= 50) msg = "نصف راه را آمدی — ادامه بده 💪";
  else msg = "از یک کار کوچک شروع کن، بقیه‌ش راه می‌آید ✨";
  if ($("dashMsg")) $("dashMsg").textContent = msg;
}

function renderHabitQuick() {
  var card = $("habitQuickCard");
  var host = $("habitQuick");
  if (!card || !host) return;
  var today = todayKey();
  var done = doneMapFor(today);
  var reps = state.tasks.filter(function (t) { return t.rep === true && repTaskOn(t, today); });
  if (!reps.length) { card.style.display = "none"; host.textContent = ""; return; }
  card.style.display = "";
  host.textContent = "";
  for (var i = 0; i < reps.length; i++) {
    (function (task) {
      var item = document.createElement("button");
      item.type = "button";
      item.className = "hq-item" + (done[task.id] ? " done" : "");
      var dot = document.createElement("span");
      dot.className = "hq-dot";
      dot.textContent = done[task.id] ? "✓" : "";
      var nm = document.createElement("span");
      nm.className = "hq-name";
      nm.textContent = task.title;
      var st = taskStreak(task.id, task);
      item.appendChild(dot);
      item.appendChild(nm);
      if (st > 0) {
        var fl = document.createElement("span");
        fl.className = "hq-streak";
        fl.textContent = "🔥" + toFa(st);
        item.appendChild(fl);
      }
      item.setAttribute("aria-label", (done[task.id] ? "برداشتن تیک: " : "انجام: ") + task.title);
      item.addEventListener("click", function () { toggleDone(task.id); });
      host.appendChild(item);
    })(reps[i]);
  }
}

function renderCatMini() {
  var el = $("catMini");
  if (!el || !state.cat) return;
  var cat = state.cat;
  var stage = catStage(cat);
  el.textContent = "";
  var img = document.createElement("img");
  var catBase = "cat-stage-" + (stage + 1 < 10 ? "0" + (stage + 1) : String(stage + 1));
  img.src = catBase + ".webp";
  img.alt = CAT_STAGES[stage].name;
  img.decoding = "async";
  img.onerror = function () { if (!img.dataset.fb) { img.dataset.fb = "1"; img.src = catBase + ".jpg"; } };
  el.appendChild(img);
  var info = document.createElement("div");
  info.className = "cm-info";
  var nm = document.createElement("b");
  nm.textContent = cat.name || "گربه من";
  var moodMini = catMoodInfo(cat);
  var progMini = catProgress(cat);
  var stg = document.createElement("small");
  stg.textContent = moodMini.ico + " سطح " + toFa(progMini.level) + " (" + toFa(progMini.curInLevel) + "/" + toFa(progMini.needInLevel) + " XP) · مرحله " + toFa(stage + 1);
  info.appendChild(nm);
  info.appendChild(stg);
  var bars = document.createElement("div");
  bars.className = "cm-bars";
  var stats = [["🍚", cat.h], ["⚡", cat.e], ["🎉", cat.j]];
  for (var i = 0; i < stats.length; i++) {
    var bw = document.createElement("div");
    bw.className = "cm-bar";
    var ico = document.createElement("span");
    ico.textContent = stats[i][0];
    var tr = document.createElement("div");
    tr.className = "cm-track";
    var fl = document.createElement("div");
    fl.className = "cm-fill";
    fl.style.width = Math.max(0, Math.min(100, stats[i][1] || 0)) + "%";
    tr.appendChild(fl);
    bw.appendChild(ico);
    bw.appendChild(tr);
    bars.appendChild(bw);
  }
  info.appendChild(bars);
  el.appendChild(info);
  var go = document.createElement("button");
  go.type = "button";
  go.className = "cm-go";
  go.textContent = "مراقبت";
  go.setAttribute("aria-label", "رفتن به صفحه گربه");
  go.addEventListener("click", function () { switchTab("cat"); });
  el.appendChild(go);
}

/* ==================# 🤖 برنامه‌ریز هوشمند (قوانین محلی) #================== */
// فقط پیشنهاد می‌دهد؛ هیچ کاری بدون دکمه‌ی صریح و تأیید کاربر جابه‌جا نمی‌شود.

function ensureEst(t) {
  if (t.est && t.est >= 5) return t.est;
  // حدس اولیه با قوانین کلیدواژه‌ای
  if (/ورزش|تمرین|پیاده|دوی|باشگاه|یوگا|شنا/.test(t.title)) return 30;
  if (/کتاب|مطالعه|قرآن|درس|زبان/.test(t.title)) return 20;
  if (/جلسه|تماس|مصاحبه|گفتگو/.test(t.title)) return 30;
  if (/گزارش|پروژه|نوشتن|برنامه‌نویسی|طراحی/.test(t.title)) return 60;
  if (/خرید|خانه|نظافت|ظرف|لباس/.test(t.title)) return 15;
  return 15;
}

// امتیاز اهمیت + دلایل؛ انجام‌شده‌ها null
function plannerScore(t, dayKey) {
  var done = doneMapFor(dayKey);
  if (done[t.id]) return null;
  var s = 0, reasons = [], overdue = false;
  if (t.due && t.due < dayKey) { s += 50; overdue = true; reasons.push("معوق"); }
  else if (t.due === dayKey) { s += 30; reasons.push("سررسید امروز"); }
  if (t.star) { s += 40; reasons.push("ستاره‌دار"); }
  if (t.rep === true) {
    s += 25;
    reasons.push("عادت");
    var st = taskStreak(t.id, t);
    if (st > 0) { s += Math.min(20, st * 2); reasons.push("زنجیره " + toFa(st) + " روزه"); }
  }
  var h = new Date().getHours();
  if (t.slot === "am" && h < 12) { s += 10; reasons.push("صبح"); }
  if (t.slot === "pm" && h >= 12) { s += 10; reasons.push("شب"); }
  if (overdue) s += 30; // معوق = همیشه فوری‌ترین
  var tier = overdue ? "urgent" : (s >= 55 ? "urgent" : (s >= 35 ? "important" : "normal"));
  return { score: s, reasons: reasons, tier: tier, overdue: overdue };
}

// ساخت برنامه‌ی متعادل: مرتب‌سازی با اهمیت، گنجایش ظرفیت، تعویق مازاد، استراحت‌ها
function planBuild() {
  ensurePlanCfg();
  var day = todayKey();
  var present = tasksPresentOn(day);
  var items = [];
  for (var i = 0; i < present.length; i++) {
    var sc = plannerScore(present[i], day);
    if (!sc) continue;
    items.push({ t: present[i], est: ensureEst(present[i]), score: sc.score, reasons: sc.reasons, tier: sc.tier, overdue: sc.overdue });
  }
  // اهمیت نزولی؛ هم‌امتیاز: کار طولانی‌تر اول (وقت انرژی بالا)
  items.sort(function (a, b) { return (b.score - a.score) || (b.est - a.est); });
  var cap = state.planCfg.cap;
  var plan = [], over = [], used = 0, restAt = 90;
  for (var j = 0; j < items.length; j++) {
    var it = items[j];
    if (used + it.est <= cap) {
      plan.push(it);
      used += it.est;
      // پیشنهاد استراحت بعد از هر ۹۰ دقیقه کار پیوسته
      if (used >= restAt && j < items.length - 1) {
        plan.push({ rest: true, len: 15 });
        restAt += 90;
      }
    } else {
      it.reason2 = "بیش از ظرفیت";
      over.push(it);
    }
  }
  return { plan: plan, over: over, used: used, cap: cap };
}

function planMoveTomorrow(id) {
  var t = null;
  for (var i = 0; i < state.tasks.length; i++) if (state.tasks[i].id === id) t = state.tasks[i];
  if (!t) return;
  if (t.rep === true) { showToast("عادت‌ها تاریخ ثابت ندارند — با 🔁 روزهای هفته مدیریتشان کن"); return; }
  if (!confirm("«" + t.title + "» به فردا (" + faDate(keyDaysAgo(-1)) + ") منتقل شود؟")) return;
  t.due = keyDaysAgo(-1);
  snapshotDay();
  saveState();
  markDirty();
  renderAll();
  renderPlanner();
  showToast("به فردا منتقل شد 📅");
}

function habitAdvice() {
  var out = [];
  var reps = state.tasks.filter(function (t) { return t.rep === true; });
  var today = todayKey();
  for (var i = 0; i < reps.length; i++) {
    var t = reps[i];
    var win = 14;
    var sched = 0, did = 0;
    for (var d = 0; d < win; d++) {
      var dk = keyDaysAgo(d);
      if (!repTaskOn(t, dk)) continue;
      sched++;
      if (state.history[dk] && state.history[dk][t.id]) did++;
    }
    if (sched >= 3) {
      var cons = Math.round((did / sched) * 100);
      if (cons < 50) out.push("«" + t.title + "» در " + toFa(win) + " روز اخیر فقط " + toFa(cons) + "٪ موفق بوده — هدفش را موقتاً کوچک‌تر کن تا زنجیره شکل بگیرد 🌱");
      var st = taskStreak(t.id, t);
      if (st >= 7 && cons >= 70) out.push("«" + t.title + "» با زنجیره‌ی " + toFa(st) + " روز تثبیت شده — اگر آماده‌ای، هدف را کمی بالاتر ببر ⬆️");
    }
  }
  var todayHabits = 0;
  for (var j = 0; j < reps.length; j++) if (repTaskOn(reps[j], today)) todayHabits++;
  if (todayHabits > 5) out.push("امروز " + toFa(todayHabits) + " عادت برنامه دارد — با 🔁 روزهای هفته، بعضی را به روزهای دیگر ببر تا روز سبک‌تر شود");
  if (reps.length > 7) out.push(toFa(reps.length) + " عادت داری؛ تمرکز روی ۵ عادت اصلی معمولاً مؤثرتر از پخش‌کردن انرژی است 🎯");
  return out.slice(0, 3);
}

var planCache = null;

function renderPlanner() {
  var acc = $("planAcc");
  if (!acc) return;
  planCache = planBuild();
  // خلاصه‌ی کنار عنوان (همیشه به‌روز)
  var sum = $("planSum");
  if (sum) {
    var n = planCache.plan.filter(function (x) { return !x.rest; }).length;
    var st = planCache.over.length ? "شلوغ 🔴" : "متعادل ⚖️";
    sum.textContent = n ? "— " + toFa(n) + " کار • " + toFa(planCache.used) + " دقیقه • " + st : "— امروز خالی است 🌤";
  }
  if (!acc.open) return;
  // همگام‌سازی چیپ‌های ظرفیت با پیکربندی
  var capChips = document.querySelectorAll(".plan-cap-row .chip");
  for (var ci = 0; ci < capChips.length; ci++) {
    capChips[ci].className = "chip" + (parseInt(capChips[ci].dataset.cap, 10) === state.planCfg.cap ? " active" : "");
  }
  // نشانگر ظرفیت
  var ratio = planCache.cap ? planCache.used / planCache.cap : 0;
  var fillEl = $("planMeterFill");
  fillEl.style.width = Math.min(100, Math.round(ratio * 100)) + "%";
  fillEl.className = "plan-meter-fill" + (ratio > 1 ? " over" : ratio > 0.85 ? " tight" : "");
  $("planMeterLbl").textContent = toFa(planCache.used) + " از " + toFa(planCache.cap) + " دقیقه ظرفیت امروز" +
    (planCache.over.length ? " — " + toFa(planCache.used - planCache.cap) + " دقیقه بیشتر از ظرفیت!" : "");
  // فهرست برنامه
  var host = $("planList");
  host.textContent = "";
  if (!planCache.plan.length && !planCache.over.length) {
    var e0 = document.createElement("div");
    e0.className = "plan-empty";
    e0.textContent = "برای امروز کاری باقی نمانده — برنامه‌ات سبک است ☀️";
    host.appendChild(e0);
  }
  var rank = 0;
  for (var i = 0; i < planCache.plan.length; i++) {
    var it = planCache.plan[i];
    if (it.rest) {
      var rr = document.createElement("div");
      rr.className = "plan-rest";
      rr.textContent = "☕ استراحت " + toFa(it.len) + " دقیقه — نفس تازه کن";
      host.appendChild(rr);
      continue;
    }
    rank++;
    host.appendChild(planRow(it, rank));
  }
  if (planCache.over.length) {
    var warn = document.createElement("div");
    warn.className = "plan-empty";
    warn.textContent = "⚠️ این‌ها در ظرفیت امروز جا نشدند — برای فردا برنامه‌ریزی کن:";
    host.appendChild(warn);
    for (var o = 0; o < planCache.over.length; o++) {
      var ov = planCache.over[o];
      var orow = planRow(ov, -1);
      host.appendChild(orow);
    }
  }
  // پیشنهاد فردا
  var tm = $("planTomorrow");
  tm.textContent = "";
  var tmr = keyDaysAgo(-1);
  var undone = [];
  var pres = tasksPresentOn(todayKey());
  for (var p = 0; p < pres.length; p++) {
    var tk = pres[p];
    if (tk.rep !== true && !doneMapFor(todayKey())[tk.id] && plannerScore(tk, todayKey())) undone.push(tk);
  }
  if (!undone.length && !planCache.over.length) {
    var e1 = document.createElement("div");
    e1.className = "plan-empty";
    e1.textContent = "چیزی برای تعویق نیست — همه‌چیز زیر کنترل است ✅";
    tm.appendChild(e1);
  }
  for (var u = 0; u < undone.length; u++) {
    var row = document.createElement("div");
    row.className = "plan-row";
    var tt = document.createElement("span");
    tt.className = "plan-rtitle";
    tt.textContent = undone[u].title;
    var mb = document.createElement("button");
    mb.type = "button";
    mb.className = "plan-move";
    mb.textContent = "📅 فردا";
    mb.title = "انتقال به فردا با تأیید";
    mb.setAttribute("aria-label", "انتقال به فردا: " + undone[u].title);
    (function (id) { mb.addEventListener("click", function () { planMoveTomorrow(id); }); })(undone[u].id);
    row.appendChild(tt);
    row.appendChild(mb);
    tm.appendChild(row);
  }
  // پیشنهادهای عادت
  var ph = $("planHabits");
  ph.textContent = "";
  var adv = habitAdvice();
  if (!adv.length) {
    var e2 = document.createElement("div");
    e2.className = "plan-empty";
    e2.textContent = "الگوی عادت‌هات سالم به نظر می‌رسد 👌";
    ph.appendChild(e2);
  }
  for (var a = 0; a < adv.length; a++) {
    var ar = document.createElement("div");
    ar.className = "plan-empty";
    ar.textContent = "💡 " + adv[a];
    ph.appendChild(ar);
  }
}

function planRow(it, rank) {
  var row = document.createElement("div");
  row.className = "plan-row";
  var rk = document.createElement("span");
  rk.className = "plan-rank" + (it.tier === "urgent" ? " urgent" : it.tier === "important" ? " important" : "");
  rk.textContent = rank > 0 ? toFa(rank) : "!";
  rk.title = it.tier === "urgent" ? "فوری" : it.tier === "important" ? "مهم" : "عادی";
  var tt = document.createElement("span");
  tt.className = "plan-rtitle";
  tt.textContent = (it.tier === "urgent" ? "🚨 " : it.tier === "important" ? "⭐ " : "") + it.t.title;
  var rs = document.createElement("span");
  rs.className = "plan-reason";
  rs.textContent = it.reasons.join(" • ");
  var es = document.createElement("select");
  es.className = "plan-est";
  es.title = "زمان تخمینی انجام";
  es.setAttribute("aria-label", "زمان تخمینی: " + it.t.title);
  var opts = [10, 15, 30, 45, 60, 90, 120, 180];
  var cur = ensureEst(it.t);
  if (opts.indexOf(cur) === -1) opts.push(cur);
  opts.sort(function (a, b) { return a - b; });
  for (var oi = 0; oi < opts.length; oi++) {
    var op = document.createElement("option");
    op.value = opts[oi];
    op.textContent = toFa(opts[oi]) + " د";
    if (opts[oi] === cur) op.selected = true;
    es.appendChild(op);
  }
  es.addEventListener("change", function () {
    it.t.est = parseInt(es.value, 10) || 15;
    scheduleSave();
    markDirty();
    renderPlanner();
  });
  var mb = document.createElement("button");
  mb.type = "button";
  mb.className = "plan-move";
  mb.textContent = "📅";
  mb.title = "انتقال به فردا با تأیید";
  mb.setAttribute("aria-label", "انتقال به فردا: " + it.t.title);
  (function (tid) { mb.addEventListener("click", function () { planMoveTomorrow(tid); }); })(it.t.id);
  row.appendChild(rk);
  row.appendChild(tt);
  row.appendChild(rs);
  row.appendChild(es);
  row.appendChild(mb);
  return row;
}

function renderPlannerIfOpen() {
  var acc = $("planAcc");
  if (acc && acc.open) renderPlanner();
  else if ($("planSum")) {
    // خلاصه‌ی سبک حتی وقتی بسته است
    var quick = 0, usedQ = 0;
    var pres = tasksPresentOn(todayKey());
    var dm = doneMapFor(todayKey());
    for (var i = 0; i < pres.length; i++) {
      if (dm[pres[i].id]) continue;
      quick++;
      usedQ += ensureEst(pres[i]);
    }
    ensurePlanCfg();
    $("planSum").textContent = quick ? "— " + toFa(quick) + " کار • " + toFa(usedQ) + " دقیقه • ظرفیت " + toFa(state.planCfg.cap) : "— امروز خالی است 🌤";
  }
}

(function () {
  var acc = $("planAcc");
  if (acc) acc.addEventListener("toggle", function () { if (acc.open) renderPlanner(); });
  var caps = document.querySelectorAll(".plan-cap-row .chip");
  for (var i = 0; i < caps.length; i++) {
    (function (b) {
      b.addEventListener("click", function () {
        for (var j = 0; j < caps.length; j++) caps[j].className = "chip";
        b.className = "chip active";
        ensurePlanCfg();
        state.planCfg.cap = parseInt(b.dataset.cap, 10) || 240;
        scheduleSave();
        markDirty();
        renderPlanner();
      });
    })(caps[i]);
  }
})();

/* ==================# 🗓️ تقویم شمسی #================== */
// تبدیل تاریخ فقط با همان موتور Intl persian که کل برنامه برای نمایش استفاده می‌کند
// تا شبکه‌ی تقویم با برچسب‌های تاریخ همیشه یکی باشد؛ همه‌ی Dateها ظهرِ روزِ محلی‌اند (بدون UTC drift).
var JAL_MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
var calSt = { anchor: null, selKey: null, view: "month", filter: "all", movingId: null };

var _calFmt = null;
function g2jParts(d) {
  if (!_calFmt) _calFmt = new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn", { year: "numeric", month: "numeric", day: "numeric" });
  var p = _calFmt.formatToParts(d), o = {};
  for (var i = 0; i < p.length; i++) o[p[i].type] = p[i].value;
  return { jy: parseInt(o.year, 10), jm: parseInt(o.month, 10), jd: parseInt(o.day, 10) };
}
function keyToDateNoon(key) {
  var p = key.split("-");
  return new Date(+p[0], +p[1] - 1, +p[2], 12);
}
// اولین روزِ ماهِ جلالیِ شامل این تاریخ (گردن به عقب تا jd==1)
function calFirstOfJMonth(anyDate) {
  var d = new Date(anyDate.getFullYear(), anyDate.getMonth(), anyDate.getDate(), 12);
  var guard = 0;
  while (g2jParts(d).jd !== 1 && guard++ < 40) d.setDate(d.getDate() - 1);
  return d;
}
// طول ماه جلالی (۳۱/۳۰/۲۹ یا ۳۰ در سال کبیسه) با شمردن تا تغییر ماه
function calMonthLen(firstDay) {
  var jm0 = g2jParts(firstDay).jm;
  var d = new Date(firstDay);
  d.setDate(d.getDate() + 1);
  var guard = 0;
  while (g2jParts(d).jm === jm0 && guard++ < 40) d.setDate(d.getDate() + 1);
  return Math.round((d - firstDay) / 86400000);
}
function calTasksOn(key) {
  // همان لیستی که خانه در آن روز نشان می‌دهد (کارهای بدون تاریخِ حاضر و معوق‌ها) منهای عادت‌ها
  var present = tasksPresentOn(key);
  var out = [];
  for (var i = 0; i < present.length; i++) {
    if (present[i].rep !== true) out.push(present[i]);
  }
  return out;
}
function calHabitsOn(key) {
  var out = [];
  for (var i = 0; i < state.tasks.length; i++) {
    var t = state.tasks[i];
    if (t.rep === true && repTaskOn(t, key)) out.push(t);
  }
  return out;
}
function calBdaysOn(key) {
  var p = key.split("-"), gM = +p[1], gD = +p[2];
  var j = g2jParts(keyToDateNoon(key));
  var out = [];
  for (var i = 0; i < state.birthdays.length; i++) {
    var b = state.birthdays[i];
    if (b.calendar === "greg") { if (gM === b.m && gD === b.d) out.push(b); }
    else if (j.jm === b.m && j.jd === b.d) out.push(b);
  }
  return out;
}
function calRemsOn(key) {
  var p = key.split("-"), gM = +p[1], gD = +p[2];
  var wd = weekdayOfKey(key);
  var out = [];
  var list = state.reminders || [];
  for (var i = 0; i < list.length; i++) {
    var r = list[i];
    var hit = false;
    if (r.rep === "daily") hit = true;
    else if (r.rep === "weekly") hit = weekdayOfKey(r.date) === wd;
    else if (r.rep === "yearly") { var rp = r.date.split("-"); hit = (+rp[1] === gM && +rp[2] === gD); }
    else hit = r.date === key;
    if (hit) out.push(r);
  }
  return out;
}
// این نوع رویداد با فیلتر فعلی نشان داده می‌شود؟
function calShow(kind) {
  var f = calSt.filter;
  if (f === "all") return true;
  if (f === "task") return kind === "task";
  if (f === "habit") return kind === "habit";
  if (f === "star") return kind === "task";
  if (f === "bday") return kind === "bday";
  if (f === "rem") return kind === "rem";
  return true;
}

function renderCalendar() {
  var grid = $("calGrid");
  if (!grid) return;
  if (!calSt.selKey) calSt.selKey = todayKey();
  var selDate = keyToDateNoon(calSt.selKey);
  if (!calSt.anchor) calSt.anchor = calFirstOfJMonth(selDate);
  // سرستون هفته (شنبه تا جمعه)
  var wh = $("calWeekHead");
  wh.textContent = "";
  for (var wi = 0; wi < 7; wi++) {
    var sp = document.createElement("span");
    sp.textContent = WEEKDAY_LABELS[(wi + 6) % 7];
    if ((wi + 6) % 7 === 5) sp.className = "cal-fri";
    wh.appendChild(sp);
  }
  // عنوان ماه
  var jp = g2jParts(calSt.anchor);
  $("calTitle").textContent = JAL_MONTHS[jp.jm - 1] + " " + toFa(jp.jy);
  grid.textContent = "";
  grid.className = "cal-grid";
  if (calSt.view === "day") {
    grid.style.display = "none";
    wh.style.display = "none";
  } else {
    wh.style.display = "";
    grid.style.display = "";
    if (calSt.view === "week") {
      grid.classList.add("cal-weekmode");
      var off = (selDate.getDay() + 1) % 7;
      var ws = new Date(selDate);
      ws.setDate(ws.getDate() - off);
      for (var k = 0; k < 7; k++) {
        var dw = new Date(ws);
        dw.setDate(dw.getDate() + k);
        grid.appendChild(calBuildCell(dateKey(dw), true));
      }
    } else {
      var first = calSt.anchor;
      var len = calMonthLen(first);
      var wd0 = (first.getDay() + 1) % 7;
      var total = Math.ceil((wd0 + len) / 7) * 7;
      for (var ci = 0; ci < total; ci++) {
        var dayOff = ci - wd0;
        if (dayOff < 0 || dayOff >= len) {
          var ph = document.createElement("button");
          ph.type = "button";
          ph.className = "cal-cell cal-out";
          ph.disabled = true;
          ph.setAttribute("aria-hidden", "true");
          grid.appendChild(ph);
          continue;
        }
        var d = new Date(first);
        d.setDate(d.getDate() + dayOff);
        grid.appendChild(calBuildCell(dateKey(d), false));
      }
    }
  }
  renderCalPanel();
}

function calBuildCell(key, withTitles) {
  var cell = document.createElement("button");
  cell.type = "button";
  cell.className = "cal-cell";
  var dnum = document.createElement("span");
  dnum.className = "cal-dnum";
  var j = g2jParts(keyToDateNoon(key));
  dnum.textContent = toFa(j.jd);
  cell.appendChild(dnum);
  if (weekdayOfKey(key) === 5) cell.classList.add("cal-fri");
  if (key === todayKey()) cell.classList.add("cal-today");
  if (key === calSt.selKey) cell.classList.add("cal-sel");
  if (calSt.movingId) cell.classList.add("cal-move-target");
  // نشان‌ها
  var badges = document.createElement("span");
  badges.className = "cal-badges";
  var cnt = 0;
  if (calShow("task")) {
    var list = calTasksOn(key);
    for (var i = 0; i < list.length; i++) if (!doneMapFor(key)[list[i].id]) cnt++;
  }
  if (cnt > 0) {
    var cb = document.createElement("span");
    cb.className = "cal-count";
    cb.textContent = toFa(cnt);
    badges.appendChild(cb);
  }
  if (calShow("star") && calSt.filter === "star") {
    var stars = calTasksOn(key);
    var hasStar = false;
    for (var si = 0; si < stars.length; si++) if (stars[si].star) { hasStar = true; break; }
    if (hasStar) { var sb = document.createElement("span"); sb.className = "cal-ico"; sb.textContent = "⭐"; badges.appendChild(sb); }
  }
  if (calShow("bday") && calBdaysOn(key).length) {
    var bb = document.createElement("span");
    bb.className = "cal-ico";
    bb.textContent = "🎂";
    badges.appendChild(bb);
  }
  if (calShow("rem") && calRemsOn(key).length) {
    var rb = document.createElement("span");
    rb.className = "cal-ico";
    rb.textContent = "⏰";
    badges.appendChild(rb);
  }
  cell.appendChild(badges);
  // عنوان کارها در نمای هفتگی
  if (withTitles) {
    var titles = document.createElement("span");
    titles.className = "cal-titles";
    var tl = calTasksOn(key);
    var shown = 0;
    for (var ti = 0; ti < tl.length && shown < 3; ti++) {
      if (doneMapFor(key)[tl[ti].id]) continue;
      var tt = document.createElement("span");
      tt.className = "cal-tt";
      tt.textContent = tl[ti].title;
      titles.appendChild(tt);
      shown++;
    }
    cell.appendChild(titles);
  }
  cell.setAttribute("aria-label", faDate(key));
  cell.addEventListener("click", function () {
    if (calSt.movingId) calMoveTaskTo(calSt.movingId, key);
    else { calSt.selKey = key; renderCalendar(); }
  });
  cell.addEventListener("dragover", function (e) { e.preventDefault(); cell.classList.add("cal-dragover"); });
  cell.addEventListener("dragleave", function () { cell.classList.remove("cal-dragover"); });
  cell.addEventListener("drop", function (e) {
    e.preventDefault();
    cell.classList.remove("cal-dragover");
    var id = parseInt(e.dataTransfer.getData("text/plain"), 10);
    if (!isNaN(id)) calMoveTaskTo(id, key);
  });
  return cell;
}

function renderCalPanel() {
  var key = calSt.selKey;
  $("calDayTitle").textContent = faDate(key);
  $("calMoveHint").style.display = calSt.movingId ? "block" : "none";
  var body = $("calDayBody");
  body.textContent = "";
  var done = doneMapFor(key);
  var any = false;

  function sec(label) {
    var s = document.createElement("div");
    s.className = "cal-sec";
    var l = document.createElement("div");
    l.className = "cal-sec-label";
    l.textContent = label;
    s.appendChild(l);
    body.appendChild(s);
    return s;
  }
  function row(parent, opts) {
    var r = document.createElement("div");
    r.className = "cal-row" + (opts.done ? " cal-done" : "");
    r.textContent = "";
    if (opts.checkbox) {
      var cb = document.createElement("button");
      cb.type = "button";
      cb.className = "cal-rbtn";
      cb.textContent = opts.done ? "✅" : "⬜";
      cb.setAttribute("aria-label", (opts.done ? "برداشتن تیک: " : "انجام: ") + opts.title);
      cb.addEventListener("click", function () { toggleDone(opts.id, null, opts.day); });
      r.appendChild(cb);
    }
    var t = document.createElement("span");
    t.className = "cal-rtitle";
    t.textContent = opts.title;
    r.appendChild(t);
    if (opts.tag) {
      var tg = document.createElement("span");
      tg.className = "cal-rtag";
      tg.textContent = opts.tag;
      r.appendChild(tg);
    }
    if (opts.movable) {
      var mv = document.createElement("button");
      mv.type = "button";
      mv.className = "cal-rbtn" + (calSt.movingId === opts.id ? " moving" : "");
      mv.textContent = "📅";
      mv.title = "جابه‌جایی به روز دیگر";
      mv.setAttribute("aria-label", "جابه‌جایی: " + opts.title);
      mv.addEventListener("click", function () {
        calSt.movingId = (calSt.movingId === opts.id) ? null : opts.id;
        renderCalendar();
        if (calSt.movingId) showToast("حالا روزِ مقصد را در تقویم بزن (یا بکش و رها کن)");
      });
      r.appendChild(mv);
      r.draggable = true;
      r.addEventListener("dragstart", function (e) {
        e.dataTransfer.setData("text/plain", String(opts.id));
        e.dataTransfer.effectAllowed = "move";
      });
    }
    if (opts.del) {
      var dl = document.createElement("button");
      dl.type = "button";
      dl.className = "cal-rbtn";
      dl.textContent = "🗑";
      dl.title = "حذف";
      dl.setAttribute("aria-label", "حذف: " + opts.title);
      dl.addEventListener("click", function () { removeTask(opts.id); });
      r.appendChild(dl);
    }
    parent.appendChild(r);
    return r;
  }
  function emptyIn(secEl, msg) {
    var e = document.createElement("div");
    e.className = "cal-empty-small";
    e.textContent = msg;
    secEl.appendChild(e);
  }

  // کارها (شامل ستاره‌دار)
  if (calShow("task") || calShow("star")) {
    var tl = calTasksOn(key);
    var shown = 0;
    for (var i = 0; i < tl.length; i++) {
      var t = tl[i];
      if (calSt.filter === "star" && !t.star) continue;
      if (!any) { sec("کارهای این روز"); any = true; }
      row(body.lastChild, { id: t.id, title: (t.star ? "⭐ " : "") + t.title, done: !!done[t.id], checkbox: true, movable: true, del: true, day: key });
      shown++;
    }
    if (!shown && (calSt.filter === "task" || calSt.filter === "star" || calSt.filter === "all")) {
      sec("کارهای این روز");
      emptyIn(body.lastChild, "کاری برای این روز ثبت نشده");
      any = true;
    }
  }
  // عادت‌ها
  if (calShow("habit")) {
    var hl = calHabitsOn(key);
    if (hl.length) {
      sec("عادت‌های این روز");
      for (var hi = 0; hi < hl.length; hi++) {
        var h = hl[hi];
        var st = taskStreak(h.id, h);
        row(body.lastChild, { id: h.id, title: "🔁 " + h.title, done: !!done[h.id], checkbox: true, tag: st > 0 ? "🔥" + toFa(st) : "", day: key });
      }
      any = true;
    }
  }
  // تولدها
  if (calShow("bday")) {
    var bl = calBdaysOn(key);
    if (bl.length) {
      sec("تولدها");
      for (var bi = 0; bi < bl.length; bi++) {
        var info = nextBirthdayInfo(bl[bi]);
        row(body.lastChild, { title: "🎂 " + bl[bi].name, tag: info ? toFa(info.age) + " سالگی" : "" });
      }
      any = true;
    }
  }
  // یادآورها
  if (calShow("rem")) {
    var rl = calRemsOn(key);
    if (rl.length) {
      sec("یادآورها");
      var repLbl = { daily: "هر روز", weekly: "هر هفته", yearly: "هر سال", once: "" };
      for (var ri = 0; ri < rl.length; ri++) {
        row(body.lastChild, { title: "⏰ " + rl[ri].text, tag: repLbl[rl[ri].rep] || "" });
      }
      any = true;
    }
  }
  if (!any) {
    var e0 = document.createElement("div");
    e0.className = "cal-empty-small";
    e0.textContent = "برای این روز چیزی ثبت نشده 🌤";
    body.appendChild(e0);
  }
}

function calMoveTaskTo(id, key) {
  var found = false;
  for (var i = 0; i < state.tasks.length; i++) {
    if (state.tasks[i].id === id) {
      if (state.tasks[i].due === key) { showToast("همین روز است 🙂"); calSt.movingId = null; renderCalendar(); return; }
      state.tasks[i].due = key;
      found = true;
      break;
    }
  }
  calSt.movingId = null;
  snapshotDay();
  saveState();
  markDirty();
  renderAll();
  renderCalendar();
  if (found) showToast("کار به " + faDate(key) + " منتقل شد 📅");
}

function calShiftMonth(dir) {
  if (calSt.view === "day") {
    var d = keyToDateNoon(calSt.selKey);
    d.setDate(d.getDate() + dir);
    calSt.selKey = dateKey(d);
    calSt.anchor = calFirstOfJMonth(d);
    renderCalendar();
    return;
  }
  if (calSt.view === "week") {
    // ناوبری هفتگی: دقیقاً ±۷ روز
    var dw = keyToDateNoon(calSt.selKey);
    dw.setDate(dw.getDate() + 7 * dir);
    calSt.selKey = dateKey(dw);
    calSt.anchor = calFirstOfJMonth(dw);
    renderCalendar();
    return;
  }
  var step = dir > 0 ? calMonthLen(calSt.anchor) : -1;
  var nd = new Date(calSt.anchor);
  if (dir > 0) nd.setDate(nd.getDate() + step);
  else { nd.setDate(nd.getDate() - 1); nd = calFirstOfJMonth(nd); }
  calSt.anchor = nd;
  // اگر روزِ انتخاب‌شده در ماه جدید نبود، روز اول ماه انتخاب می‌شود
  var jSel = g2jParts(keyToDateNoon(calSt.selKey));
  var jAnc = g2jParts(nd);
  if (jSel.jy !== jAnc.jy || jSel.jm !== jAnc.jm) calSt.selKey = dateKey(nd);
  renderCalendar();
}

$("calPrev").addEventListener("click", function () { calShiftMonth(-1); });
$("calNext").addEventListener("click", function () { calShiftMonth(1); });
$("calTodayBtn").addEventListener("click", function () {
  calSt.selKey = todayKey();
  calSt.anchor = calFirstOfJMonth(keyToDateNoon(todayKey()));
  calSt.movingId = null;
  renderCalendar();
});
(function () {
  var chips = $("calFilters").querySelectorAll(".chip");
  for (var i = 0; i < chips.length; i++) {
    (function (b) {
      b.addEventListener("click", function () {
        for (var j = 0; j < chips.length; j++) chips[j].className = "chip";
        b.className = "chip active";
        calSt.filter = b.dataset.cf;
        calSt.movingId = null;
        renderCalendar();
      });
    })(chips[i]);
  }
  var vchips = document.querySelectorAll(".cal-view-row .chip");
  for (var v = 0; v < vchips.length; v++) {
    (function (b) {
      b.addEventListener("click", function () {
        for (var j = 0; j < vchips.length; j++) vchips[j].className = "chip";
        b.className = "chip active";
        calSt.view = b.dataset.cv;
        renderCalendar();
      });
    })(vchips[v]);
  }
})();
$("calAddBtn").addEventListener("click", function () {
  chipSelection.mode = "custom";
  chipSelection.due = calSt.selKey;
  $("customChipLabel").textContent = faDate(calSt.selKey);
  switchTab("home");
  showToast("تاریخ " + faDate(calSt.selKey) + " انتخاب شد — کارت را بنویس 📝");
  setTimeout(function () { try { $("taskInput").focus(); } catch (e) {} }, 150);
});

/* ===== 🧠 ذهن‌خالی ===== */
function renderBrain() {
  var list = $("brainList");
  list.textContent = "";
  if (!state.brain || state.brain.length === 0) {
    var e = document.createElement("div");
    e.className = "empty-msg";
    e.textContent = "ذهنت سبک شد! چیزی باقی نمونده 😌";
    list.appendChild(e);
    return;
  }
  var sorted = state.brain.slice().sort(function (a, b) { return a.createdAt - b.createdAt; });
  for (var i = 0; i < sorted.length; i++) {
    list.appendChild(buildBrainRow(sorted[i]));
  }
}

function buildBrainRow(item) {
  var row = document.createElement("div");
  row.className = "brain-row";

  var text = document.createElement("span");
  text.className = "brain-text";
  text.textContent = item.text;

  var toToday = document.createElement("button");
  toToday.className = "footer-btn";
  toToday.type = "button";
  toToday.title = "تبدیل به کارِ امروز";
  toToday.textContent = "→ امروز";
  toToday.addEventListener("click", function () { brainToTask(item.id, null); });

  var toFuture = document.createElement("button");
  toFuture.className = "footer-btn";
  toFuture.type = "button";
  toFuture.title = "تبدیل به کارِ فردا";
  toFuture.textContent = "→ فردا";
  toFuture.addEventListener("click", function () { brainToTask(item.id, chipSelection.due || keyFromTodayPlus(1)); });

  var del = document.createElement("button");
  del.className = "task-delete";
  del.type = "button";
  del.title = "پاک کردن";
  del.setAttribute("aria-label", "پاک کردن فکر: " + item.text);
  del.textContent = "🗑️";
  del.addEventListener("click", function () { deleteBrain(item.id); });

  row.appendChild(text);
  row.appendChild(toToday);
  row.appendChild(toFuture);
  row.appendChild(del);
  return row;
}

function brainToTask(id, due) {
  var item = null;
  for (var i = 0; i < state.brain.length; i++) {
    if (state.brain[i].id === id) item = state.brain[i];
  }
  if (!item) return;
  var res = addTask(item.text, due);
  if (!res.ok) { showToast(res.msg); return; }
  state.brain = state.brain.filter(function (x) { return x.id !== id; });
  saveState();
  markDirty();
  renderAll();
  showToast(due ? "برای " + relLabel(due) + " ثبت شد 📅" : "به کارهای امروز اضافه شد ✅");
}

function deleteBrain(id) {
  var item = null;
  for (var i = 0; i < state.brain.length; i++) {
    if (state.brain[i].id === id) item = state.brain[i];
  }
  if (!item) return;
  if (!window.confirm("این فکر پاک بشه؟ «" + item.text + "»")) return;
  state.brain = state.brain.filter(function (x) { return x.id !== id; });
  saveState();
  markDirty();
  renderAll();
}

function addBrain(text) {
  var t = (text || "").trim();
  if (!t) return { ok: false, msg: "یه چیزی بنویس 🙂" };
  if (t.length > 200) return { ok: false, msg: "خیلی بلنده (حداکثر ۲۰۰ حرف)!" };
  var id = Date.now();
  while (state.brain.some(function (x) { return x.id === id; })) id += 1;
  state.brain.push({ id: id, text: t, createdAt: id });
  saveState();
  renderAll();
  return { ok: true, msg: "ثبت شد! ذهنت سبک‌تر شد 🧠" };
}

/* ===== 📝 یادداشت روزانه ===== */
var noteTimer = null;
function renderNote() {
  var el = $("noteInput");
  var val = (state.notes && state.notes[todayKey()]) || "";
  if (el.value !== val) el.value = val;
}

function noteFlush() {
  clearTimeout(noteTimer);
  noteTimer = null;
  var today = todayKey();
  if ((state.notes[today] || "") !== $("noteInput").value) {
    state.notes[today] = $("noteInput").value;
    saveState();
  }
}

function noteChanged() {
  clearTimeout(noteTimer);
  noteTimer = setTimeout(noteFlush, 400);
}

function renderStats() {
  var grid = $("statsGrid");
  grid.textContent = "";

  var streak = currentStreakTodayState();
  var best = bestStreak();
  var totalN = totalDoneCount();
  var avg = weekAverage();

  grid.appendChild(statBox("🔥", streak ? toFa(streak) : toFa(0), streak === 1 ? "روز متوالی کامل" : "روز متوالی کامل"));
  grid.appendChild(statBox("🏆", toFa(best), "بهترین رکورد"));
  grid.appendChild(statBox("✅", toFa(totalN), "مجموع کارهای انجام‌شده"));
  grid.appendChild(statBox("📈", avg === null ? "—" : toFa(avg) + "٪", "میانگین هفت روز"));
  grid.appendChild(statBox("🧊", toFa(state.streakFreezes || 0), "یخ زنجیره"));

  // دکمه خرید یخ زنجیره (حداکثر ۲ عدد در جیب)
  if ((state.streakFreezes || 0) < 2) {
    var buyRow = document.createElement("div");
    buyRow.style.cssText = "display:flex;justify-content:center;margin-top:8px";
    var buyBtn = document.createElement("button");
    buyBtn.type = "button";
    buyBtn.className = "footer-btn";
    buyBtn.textContent = "🧊 خرید یخ زنجیره (۳۰ سکه)";
    buyBtn.title = "اگر یک روز کارها کامل نشود، یخ زنجیره را نجات می‌دهد";
    buyBtn.addEventListener("click", function () {
      ensureStreak();
      if ((state.coins || 0) < 30) { showToast("برای یخ زنجیره ۳۰ سکه لازم است ❌"); return; }
      if ((state.streakFreezes || 0) >= 2) { showToast("حداکثر ۲ یخ در جیب داری 🧊"); return; }
      addCoins(-30, "خرید یخ زنجیره");
      state.streakFreezes++;
      scheduleSave();
      markDirty();
      renderStats();
      renderXpBits();
      showToast("یک یخ زنجیره خریدی 🧊 (جیب: " + toFa(state.streakFreezes) + ")");
    });
    buyRow.appendChild(buyBtn);
    grid.appendChild(buyRow);
  }

  // نوارهای هفت روز (در صورت وجود نگهدارنده)
  var bars = $("weekBars");
  if (bars) {
    bars.textContent = "";
    for (var i = 6; i >= 0; i--) {
      var key = keyDaysAgo(i);
      var s = dayStats(key);
      var row = document.createElement("div");
      row.className = "week-bar-row";

      var dayName = i === 0 ? "امروز" : (i === 1 ? "دیروز" : weekdayNameFromKey(key));
      var dayEl = document.createElement("span");
      dayEl.className = "week-day";
      dayEl.textContent = dayName;

      var track = document.createElement("div");
      track.className = "week-track";
      var fill = document.createElement("div");
      fill.className = "week-fill" + (i === 0 ? " today" : "");
      fill.style.width = (s.pct || 0) + "%";
      track.appendChild(fill);

      var pctEl = document.createElement("span");
      pctEl.className = "week-pct";
      pctEl.textContent = s.pct === null ? "—" : toFa(s.pct) + "٪";

      row.appendChild(dayEl);
      row.appendChild(track);
      row.appendChild(pctEl);
      bars.appendChild(row);
    }
  }
}

function statBox(icon, value, label) {
  var box = document.createElement("div");
  box.className = "stat-box green";
  box.textContent = icon + " ";
  var v = document.createElement("div");
  v.className = "stat-value";
  v.textContent = value;
  var l = document.createElement("div");
  l.className = "stat-label";
  l.textContent = label;
  box.appendChild(v);
  box.appendChild(l);
  return box;
}

/* ==================# تولدها و یادآور #================== */

// نزدیک‌ترین تولدِ «بعدی» یک نفر + چند سالگی می‌شود
function scanBirthday(b, cal, day) {
  for (var i = 0; i <= 372; i++) {
    var key = keyFromTodayPlus(i);
    var pr = partsFor(key, cal);
    if (pr.dayN === day && pr.monthN === b.m) {
      return { inDays: i, key: key, age: Math.max(0, pr.yearN - b.y) };
    }
  }
  return null;
}

function nextBirthdayInfo(b) {
  var cal = b.calendar === "greg" ? "greg" : "jal";
  var found = scanBirthday(b, cal, b.d);
  // فال‌بک: تولد ۳۰ اسفند در سال غیرکبیسه → ۲۹ اسفند
  if (!found && cal === "jal" && b.m === 12 && b.d === 30) found = scanBirthday(b, cal, 29);
  return found;
}

function renderBdayBanner() {
  var el = $("bdayBanner");
  if (!state.birthdays || state.birthdays.length === 0) { el.style.display = "none"; return; }
  var todays = [];
  for (var i = 0; i < state.birthdays.length; i++) {
    var info = nextBirthdayInfo(state.birthdays[i]);
    if (info && info.inDays === 0) todays.push({ name: state.birthdays[i].name, age: info.age });
  }
  if (todays.length === 0) { el.style.display = "none"; return; }
  var txt = todays.map(function (t) { return "«" + t.name + "» (" + toFa(t.age) + " سالگی)"; }).join(" و ");
  el.textContent = "🎂🎉 امروز تولد " + txt + " مبارک!";
  el.style.display = "block";
}

// یادآور پشتیبان‌گیری: اگر بیشتر از ۳۰ روز از آخرین پشتیبان گذشته باشد، بنر آرام بالای خانه
function renderBackupBanner() {
  var el = $("bkBanner");
  if (!el) return;
  el.textContent = "";
  var hasData = state.tasks.length > 0 || Object.keys(state.history || {}).length > 2 || Object.keys(state.notes || {}).length > 0;
  if (!hasData) { el.style.display = "none"; return; }
  var last = state.lastBackupAt;
  if (last && (Date.now() - last) < 30 * 86400000) { el.style.display = "none"; return; }
  try {
    if (window.localStorage.getItem("kr_bkDismiss") === todayKey()) { el.style.display = "none"; return; }
  } catch (e) {}
  var msg = document.createElement("span");
  msg.textContent = "⚠️ خیلی وقته پشتیبان نگرفتی — همه‌ی داده‌ها فقط روی همین دستگاه‌اند";
  var row = document.createElement("span");
  row.style.cssText = "display:flex;gap:6px;align-items:center";
  var go = document.createElement("button");
  go.type = "button";
  go.textContent = "💾 پشتیبان بگیر";
  go.addEventListener("click", function () {
    el.style.display = "none";
    exportData();
  });
  var x = document.createElement("button");
  x.type = "button";
  x.className = "bk-x";
  x.textContent = "✕";
  x.setAttribute("aria-label", "بستن یادآور پشتیبان");
  x.addEventListener("click", function () {
    el.style.display = "none";
    try { window.localStorage.setItem("kr_bkDismiss", todayKey()); } catch (e) {}
  });
  row.appendChild(go); row.appendChild(x);
  el.appendChild(msg); el.appendChild(row);
  el.style.display = "flex";
}

function renderBirthdays() {
  var list = $("bdayList");
  var sortBtn = $("bdaySortBtn");
  sortBtn.textContent = state.bdaySort === "alpha" ? "⇅ به ترتیب الفبا" : "⇅ زودترین تولدها اول";
  list.textContent = "";
  if (!state.birthdays || state.birthdays.length === 0) {
    var e = document.createElement("div");
    e.className = "empty-msg";
    e.textContent = "تا حالا تولدی ثبت نکردی. اسم و تاریخش رو ثبت کن تا یادت نره! 🎂";
    list.appendChild(e);
    return;
  }
  var rows = [];
  for (var i = 0; i < state.birthdays.length; i++) {
    rows.push({ b: state.birthdays[i], info: nextBirthdayInfo(state.birthdays[i]) });
  }
  if (state.bdaySort === "alpha") {
    rows.sort(function (a, bb) { return a.b.name.localeCompare(bb.b.name, "fa"); });
  } else {
    rows.sort(function (a, bb) {
      if (a.info && bb.info) return a.info.inDays - bb.info.inDays;
      if (a.info) return -1;
      if (bb.info) return 1;
      return a.b.name.localeCompare(bb.b.name, "fa");
    });
  }
  for (var r = 0; r < rows.length; r++) list.appendChild(buildBdayRow(rows[r].b, rows[r].info));
}

function buildBdayRow(b, info) {
  var row = document.createElement("div");
  row.className = "bday-row" + (info && info.inDays === 0 ? " today-row" : "");

  var name = document.createElement("span");
  name.className = "bday-name";
  name.textContent = b.name;

  var when = document.createElement("span");
  when.className = "bday-when";
  if (!info) {
    when.textContent = "تاریخ نامعتبر ⚠️ (" + toFa(b.y) + "/" + toFa(b.m) + "/" + toFa(b.d) + ")";
  } else if (info.inDays === 0) {
    when.textContent = toFa(info.age) + " سالگی شد! 🎉";
    when.classList.add("bday-soon");
  } else if (info.inDays <= 7) {
    when.textContent = toFa(info.inDays) + " روز مانده • " + faDate(info.key);
    when.classList.add("bday-soon");
  } else {
    when.textContent = toFa(info.inDays) + " روز مانده • " + faDate(info.key) + " • " + toFa(info.age) + " سالگی";
  }

  var del = document.createElement("button");
  del.className = "task-delete";
  del.type = "button";
  del.title = "حذف";
  del.setAttribute("aria-label", "حذف تولد: " + b.name);
  del.textContent = "🗑️";
  del.addEventListener("click", function () { deleteBirthday(b.id); });

  row.appendChild(name);
  row.appendChild(when);
  row.appendChild(del);
  return row;
}

function deleteBirthday(id) {
  var b = null;
  for (var i = 0; i < state.birthdays.length; i++) {
    if (state.birthdays[i].id === id) b = state.birthdays[i];
  }
  if (!b) return;
  if (!window.confirm("تولد «" + b.name + "» پاک بشه؟")) return;
  state.birthdays = state.birthdays.filter(function (x) { return x.id !== id; });
  saveState();
  renderAll();
  showToast("پاک شد 🗑️");
}

// فرم تولد
$("bdaySortBtn").addEventListener("click", function () {
  state.bdaySort = state.bdaySort === "alpha" ? "soon" : "alpha";
  saveState();
  renderBirthdays();
  showToast(state.bdaySort === "alpha" ? "مرتب‌سازی الفبایی ⓐ" : "زودترین تولدها اول ⏳");
});

$("bdayForm").addEventListener("submit", function (e) {
  e.preventDefault();
  var name = $("bdayName").value.trim();
  var cal = $("bdayCal").value === "greg" ? "greg" : "jal";
  var y = parseInt($("bdayY").value, 10);
  var m = parseInt($("bdayM").value, 10);
  var d = parseInt($("bdayD").value, 10);
  if (!name) { showToast("نام رو بنویس 🙂"); return; }
  if (!y || !m || !d) { showToast("سال و ماه و روز تولد رو کامل وارد کن"); return; }
  if (m < 1 || m > 12 || d < 1 || d > 31) { showToast("ماه باید ۱ تا ۱۲ و روز ۱ تا ۳۱ باشه"); return; }
  if (y < 1000 || y > 2200) { showToast("سال معتبر نیست"); return; }
  var info = nextBirthdayInfo({ name: name, y: y, m: m, d: d, calendar: cal });
  if (!info) { showToast("این تاریخ توی تقویم وجود نداره ⚠️"); return; }
  var id = Date.now();
  while (state.birthdays.some(function (x) { return x.id === id; })) id += 1;
  state.birthdays.push({ id: id, name: name, y: y, m: m, d: d, calendar: cal });
  saveState();
  renderAll();
  $("bdayName").value = ""; $("bdayY").value = ""; $("bdayM").value = ""; $("bdayD").value = "";
  showToast("ثبت شد 🎂 " + relLabel(info.key) + " • " + faDate(info.key));
});

// یادآور اعلان مرورگر
function renderNotifyBtn() {
  var btn = $("notifyBtn");
  if (typeof Notification === "undefined") {
    btn.textContent = "🔔 یادآور اعلان (مرورگرت پشتیبانی نمی‌کند)";
    btn.disabled = true;
    return;
  }
  btn.disabled = false;
  if (state.notifyOn) btn.textContent = "🔔 یادآور فعال است ✅";
  else if (Notification.permission === "granted") btn.textContent = "🔔 یادآور مرورگر — روشن کن";
  else btn.textContent = "🔔 یادآور مرورگر — اجازه بده";
}

$("notifyBtn").addEventListener("click", function () {
  if (typeof Notification === "undefined") { showToast("مرورگرت اعلان را پشتیبانی نمی‌کند ❌"); return; }
  if (state.notifyOn) {
    state.notifyOn = false;
    saveState();
    renderNotifyBtn();
    showToast("یادآور خاموش شد 🔕");
    return;
  }
  if (Notification.permission === "granted") {
    state.notifyOn = true;
    saveState();
    renderNotifyBtn();
    showToast("یادآور روشن شد 🔔");
    maybeNotifyBirthday();
    return;
  }
  Notification.requestPermission().then(function (p) {
    if (p === "granted") {
      state.notifyOn = true;
      saveState();
      renderNotifyBtn();
      showToast("یادآور روشن شد 🔔");
      maybeNotifyBirthday();
    } else {
      showToast("اجازه‌ی اعلان داده نشد 😕");
    }
  }).catch(function () { showToast("درخواست اجازه ناموفق بود"); });
});

// اعلان از طریق سرویس‌ورکر (حتی وقتی صفحه پشت‌زمینه است) با بازگشت به Notification معمولی
function notifyUser(title, body, tag) {
  if (!state.notifyOn) return;
  var payload = { type: "notify", title: title, body: body || "", tag: tag || "kr" };
  var fallback = function () {
    try {
      if (typeof Notification !== "undefined" && Notification.permission === "granted") new Notification(title, { body: body || "" });
    } catch (e) {}
  };
  try {
    if (!("serviceWorker" in navigator)) { fallback(); return; }
    if (navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage(payload);
      return;
    }
    navigator.serviceWorker.ready.then(function (reg) {
      if (reg && reg.active) reg.active.postMessage(payload);
      else fallback();
    }).catch(fallback);
  } catch (e) { fallback(); }
}

function maybeNotifyBirthday() {
  if (!state.notifyOn) return;
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  var today = todayKey();
  if (state.lastNotifyDay === today) return;
  var names = [];
  for (var i = 0; i < state.birthdays.length; i++) {
    var info = nextBirthdayInfo(state.birthdays[i]);
    if (info && info.inDays === 0) names.push(state.birthdays[i].name);
  }
  if (names.length === 0) return;
  notifyUser("🎂 تولد!", "امروز تولد " + names.join(" و ") + " است!", "bday");
  state.lastNotifyDay = today;
  saveState();
}

/* ==================# یادآورها (ریمایندر) #================== */

// زمانِ برقراریِ سررسید شماره idx از یک یادآور (میلی‌ثانیه)
function remOccurMs(r, idx) {
  var p = r.date.split("-");
  var d = new Date(+p[0], +p[1] - 1, +p[2]);
  if (r.rep === "daily") d.setDate(d.getDate() + idx);
  else if (r.rep === "weekly") d.setDate(d.getDate() + 7 * idx);
  else if (r.rep === "yearly") d.setFullYear(d.getFullYear() + idx);
  var hh = 0, mm = 0;
  if (r.time) { var tp = r.time.split(":"); hh = +tp[0]; mm = +tp[1]; }
  d.setHours(hh, mm, 0, 0);
  return d.getTime();
}

// کلید یکتای یک سررسید برای ثبتِ «اطلاع داده شد»
function remKey(ms) {
  var d = new Date(ms);
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes());
}

function remDayKey(ms) { return remKey(ms).slice(0, 10); }

// آخرین سررسیدِ گذشته و اولین سررسیدِ آینده
function remNextOccur(r) {
  var now = Date.now();
  var maxIdx = r.rep === "once" ? 0 : 400;
  var lastPassed = null, nextFuture = null;
  for (var i = 0; i <= maxIdx; i++) {
    var ms = remOccurMs(r, i);
    if (ms <= now) lastPassed = { i: i, ms: ms };
    else { nextFuture = { i: i, ms: ms }; break; }
  }
  return { lastPassed: lastPassed, nextFuture: nextFuture };
}

function checkReminders() {
  if (lockState.locked) return;
  var changed = false;
  var fired = [];
  for (var i = 0; i < state.reminders.length; i++) {
    var r = state.reminders[i];
    var nx = remNextOccur(r);
    if (nx.lastPassed && r.lastNotified !== remKey(nx.lastPassed.ms)) {
      r.lastNotified = remKey(nx.lastPassed.ms);
      changed = true;
      fired.push(r);
    }
  }
  if (changed) {
    saveState();
    for (var j = 0; j < fired.length; j++) {
      notifyUser("⏰ یادآور", fired[j].text, "rem" + fired[j].id);
    }
    showToast("⏰ یادآور: " + fired[0].text);
    renderAll();
  }
}

function renderRemBanner() {
  var el = $("remBanner");
  var due = [];
  for (var i = 0; i < state.reminders.length; i++) {
    var r = state.reminders[i];
    if (r.lastNotified && r.ack !== r.lastNotified) due.push(r);
  }
  if (due.length === 0) { el.style.display = "none"; return; }
  el.style.display = "flex";
  el.textContent = "";
  var icon = document.createElement("span");
  icon.textContent = "⏰";
  var txt = document.createElement("span");
  txt.className = "rem-banner-text";
  txt.textContent = due.map(function (r) { return r.text; }).join(" • ");
  var btn = document.createElement("button");
  btn.type = "button";
  btn.textContent = "✅ دیدم";
  btn.addEventListener("click", function () {
    for (var i = 0; i < state.reminders.length; i++) {
      var r = state.reminders[i];
      if (r.lastNotified && r.ack !== r.lastNotified) r.ack = r.lastNotified;
    }
    saveState();
    renderAll();
  });
  el.appendChild(icon);
  el.appendChild(txt);
  el.appendChild(btn);
}

function renderReminders() {
  var list = $("remList");
  var dateInput = $("remDate");
  var today = todayKey();
  dateInput.min = today;
  dateInput.max = keyFromTodayPlus(365);
  list.textContent = "";

  if (!state.reminders || state.reminders.length === 0) {
    var e = document.createElement("div");
    e.className = "empty-msg";
    e.textContent = "هنوز یادآوری نگذاشتی. تاریخ و متنش رو بنویس تا یادت نندازم! ⏰";
    list.appendChild(e);
    return;
  }

  var rows = [];
  for (var i = 0; i < state.reminders.length; i++) {
    var r = state.reminders[i];
    var nx = remNextOccur(r);
    var fired = !!(nx.lastPassed && r.lastNotified === remKey(nx.lastPassed.ms));
    rows.push({ r: r, nx: nx, fired: fired });
  }
  rows.sort(function (a, b) {
    if (a.fired !== b.fired) return a.fired ? 1 : -1;
    var am = a.fired ? a.nx.lastPassed.ms : (a.nx.nextFuture ? a.nx.nextFuture.ms : 0);
    var bm = b.fired ? b.nx.lastPassed.ms : (b.nx.nextFuture ? b.nx.nextFuture.ms : 0);
    return a.fired ? bm - am : am - bm;
  });
  for (var j = 0; j < rows.length; j++) list.appendChild(buildRemRow(rows[j].r, rows[j].nx, rows[j].fired));
}

function buildRemRow(r, nx, fired) {
  var row = document.createElement("div");
  row.className = "rem-row" + (fired ? " fired" : "");

  var text = document.createElement("span");
  text.className = "rem-text";
  text.textContent = r.text;

  var when = document.createElement("span");
  when.className = "rem-when";
  if (fired) {
    when.textContent = "✔ اطلاع داده شد";
  } else if (nx.nextFuture) {
    var lbl = relLabel(remDayKey(nx.nextFuture.ms));
    if (r.time) lbl += " • ساعت " + toFa(r.time);
    if (r.rep !== "once") lbl += " • " + (r.rep === "daily" ? "هر روز" : r.rep === "weekly" ? "هر هفته" : "هر سال");
    when.textContent = lbl;
  }

  var del = document.createElement("button");
  del.className = "task-delete";
  del.type = "button";
  del.title = "حذف یادآور";
  del.setAttribute("aria-label", "حذف یادآور: " + r.text);
  del.textContent = "🗑️";
  del.addEventListener("click", function () { deleteReminder(r.id); });

  row.appendChild(text);
  row.appendChild(when);
  row.appendChild(del);
  return row;
}

function addReminder(text, date, time, rep) {
  if (!text) return { ok: false, msg: "متن یادآور را بنویس 🙂" };
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, msg: "تاریخ را انتخاب کن" };
  var today = todayKey();
  if (date < today) return { ok: false, msg: "تاریخ گذشته است 😅" };
  if (diffDays(date, today) > 365) return { ok: false, msg: "تا یک سال دیگر می‌توانی بگذاری ⏳" };
  var id = Date.now();
  while (state.reminders.some(function (x) { return x.id === id; })) id += 1;
  state.reminders.push({ id: id, text: text, date: date, time: time, rep: rep, lastNotified: null, ack: null });
  saveState();
  renderAll();
  return { ok: true, msg: "یادم می‌مونه " + relLabel(date) };
}

function deleteReminder(id) {
  var r = null;
  for (var i = 0; i < state.reminders.length; i++) {
    if (state.reminders[i].id === id) r = state.reminders[i];
  }
  if (!r) return;
  if (!window.confirm("یادآور «" + r.text + "» پاک بشه؟")) return;
  state.reminders = state.reminders.filter(function (x) { return x.id !== id; });
  saveState();
  renderAll();
  showToast("یادآور پاک شد 🗑️");
}

$("remForm").addEventListener("submit", function (e) {
  e.preventDefault();
  var res = addReminder($("remText").value.trim(), $("remDate").value, $("remTime").value || null, $("remRep").value);
  if (res.ok) {
    $("remText").value = "";
    $("remTime").value = "";
  }
  showToast(res.msg);
});

$("remNotifyBtn").addEventListener("click", function () {
  if (typeof Notification === "undefined") { showToast("مرورگرت اعلان را پشتیبانی نمی‌کند ❌"); return; }
  if (Notification.permission === "granted") { showToast("اعلان از قبل اجازه داده شده ✅"); return; }
  Notification.requestPermission().then(function (p) {
    if (p === "granted") showToast("اعلان یادآورها فعال شد 🔔");
    else showToast("اجازه‌ی اعلان داده نشد 😕");
  }).catch(function () { showToast("درخواست اجازه ناموفق بود"); });
});

/* ==================# 💬 نقل‌قول روزانه #================== */

var QUOTES = [
  "شروع کردن، نصف انجام دادنه.",
  "دیروز در رفت، امروز تازه است — همین حالا شروع کن.",
  "کوچک ولی هر روز، بهتر از بزرگ ولی هیچ‌وقت.",
  "تنبلی، قرضی است که به خودت می‌دهی و با بهره پس می‌گیری.",
  "بیست‌وپنج دقیقه هم قول بده؛ بقیه‌اش خودش می‌آید.",
  "زنجیره را نشکن — هر روز یک تیک، یک قدم به جلو.",
  "کسی که منتظر انگیزه می‌ماند، منتظر می‌مانَد؛ نظم نمی‌خواهد حال داشته باشد.",
  "امروزِ تو، دیروزِ «بعداً» بود که بالاخره رسید.",
  "نظم، آزادی می‌آورد؛ بی‌نظمی، استرس.",
  "کارهای بزرگ از کارهای کوچکِ تکراری ساخته می‌شوند.",
  "بهترین وقت شروع کردن، همین ثانیه بود.",
  "تو لازم نیست عالی باشی؛ فقط لازم است ادامه بدهی.",
  "یک قدم کوچک امروز، بهتر از قدم بلندِ فردا.",
  "موبایل را بگذار کنار؛ همان یک لحظه، نصف پیروزی است.",
  "هر تیکِ امروز، تشکری است برای خودِ فردایت.",
  "تنبلی صدای «بعداً» است؛ موفقیت صدای «الان».",
  "استراحت جایزه‌ی کار است، نه جایگزینش.",
  "خودت را به چیزهای بزرگ نترسان؛ فقط به پنج دقیقه‌ی اول متعهد باش.",
  "هر روز کمی بهتر، بهتر از هر روز همان.",
  "لذتِ واقعی بعد از کار است، نه جای آن.",
  "قوی شدن سخت است؛ اما «همان‌جا ماندن» هم سختِ خودش را دارد. یکی را انتخاب کن.",
  "آنچه امروز می‌کاری، فردا همان را درو می‌کنی.",
  "تمرکز، عضله است؛ هر بار شروع، یک تمرین.",
  "برنامه که باشد، حتی یک روزِ بد هم کل مسیر را خراب نمی‌کند.",
  "از فردا نه؛ از همین لیست، از اولین تیک.",
  "نظم کوچکِ امروز، آزادی بزرگِ فرداست.",
  "هیچ‌کس پُر انرژی بیدار نمی‌شود؛ شروع می‌کنند و انرژی می‌آید.",
  "خودت را با دیروزت مقایسه کن، نه با دیگران.",
  "کار سخت، همان کارِ بدون بهانه است.",
  "پیشرفت، داستانِ تلاش‌های کوچکِ تکراری است.",
  "راحتیِ امروز، سختیِ فردا را می‌سازد — و برعکس.",
  "وقتی نداری «حالشو کنی»، فقط شروع کن؛ حال وسط راه می‌آید.",
  "چند تیک کوچکِ امروز، یک تغییر بزرگ سالِ دیگر.",
  "هیچ روزی از دست رفته نیست؛ از همین روز ادامه بده.",
  "نظم را دوست نداری؟ دوست داری نتیجه‌اش را داشته باشی — یکی‌ست!",
  "تو از تنبلیِ امروزت یک سال دیگر خسته‌تر می‌شوی، نه از زحمتِ امروزت."
];

function renderQuote() {
  var d = new Date();
  var doy = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 86400000);
  $("quoteLine").textContent = "💬 " + QUOTES[doy % QUOTES.length];
}

/* ==================# 🔥 زنجیره‌ی هر کار (بخشنده: هرگز دوبار از دست نده) #================== */

// چند روز پشت‌سرهم این کار تیک خورده (اگر امروز نخورده، تا دیروز می‌شماریم)
// قانون 🧊: یک روزِ جاافتاده زنجیره را نمی‌شکند — اگر فردایش جبران کنی، زنجیره زنده می‌ماند
// روزهای خارج از برنامه‌ی هفتگی (repDays) نه شمرده می‌شوند و نه زنجیره را می‌شکنند
function streakInfo(id, task) {
  var n = 0, i = 0;
  if (!doneMapFor(todayKey())[id]) i = 1;
  var forgave = false;
  for (; i < 3650; i++) {
    var k = keyDaysAgo(i);
    if (task && Array.isArray(task.repDays) && task.repDays.length && !repTaskOn(task, k)) continue;
    var h = state.history[k];
    if (h && h[id]) { n++; continue; }
    if (!forgave && n > 0) { forgave = true; continue; } // 🧊 یک‌بار بخشش
    break;
  }
  return { n: n, forgave: forgave };
}

function taskStreak(id, task) {
  return streakInfo(id, task).n;
}

/* ==================# 🏆 امتیاز و سطح #================== */

var LEVELS = [
  [0, "تازه‌کار 🌱"],
  [50, "منظم 🌿"],
  [150, "سخت‌کوش 🌳"],
  [350, "پیگیر ⛰️"],
  [700, "استاد انضباط 👑"],
  [1500, "اسطوره 🚀"]
];

function renderLevel() {
  var el = $("levelLine");
  if (!el) return;
  var pts = totalDoneCount();
  var li = 0;
  for (var i = 0; i < LEVELS.length; i++) if (pts >= LEVELS[i][0]) li = i;
  var cur = LEVELS[li][0];
  var next = li + 1 < LEVELS.length ? LEVELS[li + 1][0] : null;
  el.textContent = "";
  var t = document.createElement("div");
  t.className = "level-title";
  t.textContent = "🏆 " + toFa(pts) + " امتیاز • سطح: " + LEVELS[li][1];
  el.appendChild(t);
  if (next !== null) {
    var track = document.createElement("div");
    track.className = "level-track";
    var fill = document.createElement("div");
    fill.className = "level-fill";
    fill.style.width = Math.min(100, Math.round(((pts - cur) / (next - cur)) * 100)) + "%";
    track.appendChild(fill);
    el.appendChild(track);
    var hint = document.createElement("div");
    hint.className = "level-hint";
    hint.textContent = toFa(next - pts) + " امتیاز تا سطح بعد";
    el.appendChild(hint);
  }
}

/* ==================# 🗺️ نقشه‌ی حرارتی + مرور هفته #================== */

/* ==================# 📊 داشبورد تحلیلی #================== */

var anaSt = { range: 30, detailKey: null };

function renderAnaIfOpen() {
  var acc = $("statsAcc");
  if (acc && !acc.open) return;
  renderAnaAll();
}

function renderAnaAll() {
  if (!$("anaDaily")) return;
  renderHeatmap();
  renderAnaDaily();
  renderAnaTrend();
  renderAnaWeekly();
  renderAnaMonthly();
  renderAnaStreaks();
  renderAnaMix();
  renderAnaDetail();
}

// نقشه‌ی فعالیت سبک GitHub — ستون‌ها = هفته (شنبه‌محور)، شدت رنگ = درصد روز
function renderHeatmap() {
  var el = $("heatmap");
  if (!el) return;
  var range = anaSt.range;
  var today = todayKey();
  var startDate = keyToDateNoon(keyDaysAgo(range - 1));
  var off = (startDate.getDay() + 1) % 7;
  startDate.setDate(startDate.getDate() - off);
  var end = keyToDateNoon(today);
  var totalDays = Math.round((end - startDate) / 86400000) + 1;
  var cols = Math.ceil(totalDays / 7);
  el.textContent = "";
  var d = new Date(startDate);
  for (var c = 0; c < cols; c++) {
    for (var r = 0; r < 7; r++) {
      var cell = document.createElement("button");
      cell.type = "button";
      if (d > end) {
        cell.className = "hm-cell hm-future";
        cell.disabled = true;
        cell.tabIndex = -1;
      } else {
        var key = dateKey(d);
        var s = dayStats(key);
        cell.className = "hm-cell " + (s.total === 0 || s.pct === null ? "hm-empty" : s.pct === 0 ? "hm-zero" : s.pct < 50 ? "hm-low" : s.pct < 100 ? "hm-mid" : "hm-full");
        cell.title = faDate(key) + " — " + (s.total === 0 ? "بدون کار" : toFa(s.pct) + "٪ (" + toFa(s.done) + " از " + toFa(s.total) + ")");
        cell.setAttribute("aria-label", cell.title);
        (function (k) { cell.addEventListener("click", function () { anaSetDetail(k); }); })(key);
      }
      el.appendChild(cell);
      d.setDate(d.getDate() + 1);
    }
  }
}

// نرخ تکمیل روزانه — یک ستون برای هر روزِ بازه
function renderAnaDaily() {
  var host = $("anaDaily");
  if (!host) return;
  host.textContent = "";
  var wrap = document.createElement("div");
  wrap.className = "ana-bars";
  for (var i = anaSt.range - 1; i >= 0; i--) {
    var key = keyDaysAgo(i);
    var s = dayStats(key);
    var b = document.createElement("button");
    b.type = "button";
    b.className = "ana-bar" + (s.total === 0 ? " empty" : "") + (anaSt.detailKey === key ? " sel" : "");
    var h = s.pct === null ? 3 : Math.max(3, Math.round((s.pct / 100) * 64));
    var f = document.createElement("span");
    f.className = "ana-bar-fill" + (s.pct === 100 ? " full" : "");
    f.style.height = h + "px";
    b.appendChild(f);
    b.title = faDate(key) + " — " + (s.total === 0 ? "بدون کار" : toFa(s.pct) + "٪ (" + toFa(s.done) + " از " + toFa(s.total) + ")");
    b.setAttribute("aria-label", b.title);
    (function (k) { b.addEventListener("click", function () { anaSetDetail(k); }); })(key);
    wrap.appendChild(b);
  }
  host.appendChild(wrap);
  var axis = document.createElement("div");
  axis.className = "ana-axis";
  var a1 = document.createElement("span");
  a1.textContent = toFa(anaSt.range) + " روز قبل";
  var a2 = document.createElement("span");
  a2.textContent = "امروز";
  axis.appendChild(a1);
  axis.appendChild(a2);
  host.appendChild(axis);
}

// روند بهره‌وری — میانگین متحرک ۷ روزه به‌صورت نمودار خطی SVG
function renderAnaTrend() {
  var host = $("anaTrend");
  if (!host) return;
  host.textContent = "";
  var n = anaSt.range;
  var pts = [];
  for (var i = n - 1; i >= 0; i--) {
    var sum = 0, cnt = 0;
    for (var j = 0; j < 7; j++) {
      var s = dayStats(keyDaysAgo(i + j));
      if (s.pct !== null && s.total > 0) { sum += s.pct; cnt++; }
    }
    pts.push(cnt ? Math.round(sum / cnt) : null);
  }
  var W = 300, H = 80, padY = 8;
  var valid = [];
  for (var p = 0; p < pts.length; p++) if (pts[p] !== null) valid.push(pts[p]);
  var svg = '<svg class="ana-trend-svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="روند بهره‌وری">';
  svg += '<line x1="0" y1="' + (H - padY - (50 / 100) * (H - 2 * padY)) + '" x2="' + W + '" y2="' + (H - padY - (50 / 100) * (H - 2 * padY)) + '" stroke="var(--border)" stroke-dasharray="4 3" stroke-width="1"/>';
  var polyPts = [];
  for (var q = 0; q < pts.length; q++) {
    if (pts[q] === null) continue;
    var x = (pts.length === 1) ? W / 2 : (q / (pts.length - 1)) * W;
    var y = H - padY - (pts[q] / 100) * (H - 2 * padY);
    polyPts.push(x.toFixed(1) + "," + y.toFixed(1));
    if (q === pts.length - 1) svg += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="3.5" fill="var(--primary)"/>';
  }
  if (polyPts.length) svg += '<polyline points="' + polyPts.join(" ") + '" fill="none" stroke="var(--primary)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>';
  svg += '</svg>';
  var box = document.createElement("div");
  box.innerHTML = svg; // فقط اعداد و ثابت‌ها — بدون ورودی کاربر
  host.appendChild(box);
  // جهت روند: میانگین یک‌سوم اول در برابر یک‌سوم آخر
  var third = Math.max(1, Math.floor(valid.length / 3));
  var firstAvg = 0, lastAvg = 0;
  if (valid.length >= 3) {
    for (var a = 0; a < third; a++) firstAvg += valid[a];
    firstAvg = Math.round(firstAvg / third);
    for (var b2 = valid.length - third; b2 < valid.length; b2++) lastAvg += valid[b2];
    lastAvg = Math.round(lastAvg / third);
  } else { firstAvg = lastAvg = valid.length ? valid[0] : 0; }
  var badge = document.createElement("span");
  var diff = lastAvg - firstAvg;
  if (valid.length < 3) { badge.className = "ana-badge flat"; badge.textContent = "داده کافی نیست — ادامه بده 🌱"; }
  else if (diff >= 5) { badge.className = "ana-badge up"; badge.textContent = "روند صعودی ↗ +" + toFa(diff) + "٪"; }
  else if (diff <= -5) { badge.className = "ana-badge down"; badge.textContent = "روند نزولی ↘ " + toFa(diff) + "٪"; }
  else { badge.className = "ana-badge flat"; badge.textContent = "پایدار →"; }
  host.appendChild(badge);
}

// بهره‌وری هفتگی — ۱۰ هفته اخیر (شنبه‌محور)
function renderAnaWeekly() {
  var host = $("anaWeekly");
  if (!host) return;
  host.textContent = "";
  var wrap = document.createElement("div");
  wrap.className = "ana-bars";
  for (var w = 9; w >= 0; w--) {
    // شروع هفته‌ی w هفته قبل
    var ws = keyToDateNoon(weekStartKey());
    ws.setDate(ws.getDate() - 7 * w);
    var sum = 0, cnt = 0, ticks = 0;
    for (var d = 0; d < 7; d++) {
      var dd = new Date(ws);
      dd.setDate(dd.getDate() + d);
      if (dd > new Date()) break;
      var key = dateKey(dd);
      var s = dayStats(key);
      if (s.pct !== null) { sum += s.pct; cnt++; }
      var h = state.history[key] || {};
      for (var id in h) if (h[id] === true) ticks++;
    }
    var avg = cnt ? Math.round(sum / cnt) : null;
    var b = document.createElement("button");
    b.type = "button";
    b.className = "ana-bar";
    var hh = avg === null ? 3 : Math.max(3, Math.round((avg / 100) * 64));
    var f = document.createElement("span");
    f.className = "ana-bar-fill" + (avg === 100 ? " full" : "");
    f.style.height = hh + "px";
    b.appendChild(f);
    b.title = "هفته‌ی " + toFa(10 - w) + " — " + (avg === null ? "بدون داده" : "میانگین " + toFa(avg) + "٪ • " + toFa(ticks) + " تیک");
    b.setAttribute("aria-label", b.title);
    wrap.appendChild(b);
  }
  host.appendChild(wrap);
  var axis = document.createElement("div");
  axis.className = "ana-axis";
  var l1 = document.createElement("span");
  l1.textContent = "۱۰ هفته قبل";
  var l2 = document.createElement("span");
  l2.textContent = "این هفته";
  axis.appendChild(l1);
  axis.appendChild(l2);
  host.appendChild(axis);
}

// بهره‌وری ماهانه — ۶ ماه جلالی اخیر
function renderAnaMonthly() {
  var host = $("anaMonthly");
  if (!host) return;
  host.textContent = "";
  // گروه‌بندی روزهای بازه بر اساس ماه جلالی
  var buckets = {};
  var order = [];
  for (var i = anaSt.range - 1; i >= 0; i--) {
    var key = keyDaysAgo(i);
    var j = g2jParts(keyToDateNoon(key));
    var mk = j.jy + "-" + j.jm;
    if (!buckets[mk]) { buckets[mk] = { sum: 0, cnt: 0, label: JAL_MONTHS[j.jm - 1] + " " + toFa(j.jy), done: 0 }; order.push(mk); }
    var s = dayStats(key);
    if (s.pct !== null) { buckets[mk].sum += s.pct; buckets[mk].cnt++; buckets[mk].done += s.done; }
  }
  var months = order.slice(-6);
  var wrap = document.createElement("div");
  wrap.className = "ana-hbars";
  for (var m = 0; m < months.length; m++) {
    var bk = buckets[months[m]];
    var avg = bk.cnt ? Math.round(bk.sum / bk.cnt) : 0;
    var row = document.createElement("div");
    row.className = "ana-hbar-row";
    var lb = document.createElement("span");
    lb.className = "ana-hbar-label";
    lb.textContent = bk.label;
    var tr = document.createElement("div");
    tr.className = "ana-hbar-track";
    var fl = document.createElement("div");
    fl.className = "ana-hbar-fill" + (avg >= 80 ? " good" : avg < 30 && bk.cnt ? " bad" : "");
    fl.style.width = avg + "%";
    tr.appendChild(fl);
    var val = document.createElement("span");
    val.className = "ana-hbar-val";
    val.textContent = toFa(avg) + "٪ • " + toFa(bk.done);
    row.appendChild(lb);
    row.appendChild(tr);
    row.appendChild(val);
    wrap.appendChild(row);
  }
  host.appendChild(wrap);
}

// تاریخچه زنجیره‌ها — رکوردهای روز کامل در بازه
function renderAnaStreaks() {
  var host = $("anaStreaks");
  if (!host) return;
  host.textContent = "";
  var runs = [];
  var cur = 0, startIdx = -1;
  for (var i = anaSt.range - 1; i >= 0; i--) {
    var key = keyDaysAgo(i);
    var s = dayStats(key);
    var full = s.total > 0 && (s.pct === 100 || (state.freezeUsed && state.freezeUsed[key]));
    if (full) { if (cur === 0) startIdx = i; cur++; }
    else if (cur > 0) { runs.push({ len: cur, from: keyDaysAgo(startIdx + cur - 1), to: keyDaysAgo(startIdx), now: false }); cur = 0; }
  }
  if (cur > 0) runs.push({ len: cur, from: keyDaysAgo(startIdx + cur - 1), to: keyDaysAgo(startIdx), now: true });
  runs.sort(function (a, b) { return b.len - a.len; });
  var wrap = document.createElement("div");
  wrap.className = "ana-runs";
  if (!runs.length) {
    var e = document.createElement("div");
    e.className = "cal-empty-small";
    e.textContent = "هنوز زنجیره‌ای در این بازه نداشتی — یک روز کامل بساز 🔥";
    wrap.appendChild(e);
  }
  for (var r = 0; r < Math.min(4, runs.length); r++) {
    var run = runs[r];
    var row = document.createElement("div");
    row.className = "ana-run" + (run.now ? " now" : "");
    var b = document.createElement("b");
    b.textContent = "🔥 " + toFa(run.len) + " روز";
    var when = document.createElement("span");
    when.className = "ana-run-when";
    when.textContent = faDate(run.from) + " تا " + faDate(run.to) + (run.now ? " — در جریان ✨" : "");
    row.appendChild(b);
    row.appendChild(when);
    wrap.appendChild(row);
  }
  var best = document.createElement("div");
  best.className = "ana-run";
  var bb = document.createElement("b");
  bb.textContent = "🏆 بهترین همیشگی: " + toFa(bestStreak()) + " روز";
  best.appendChild(bb);
  wrap.appendChild(best);
  host.appendChild(wrap);
}

// ترکیب کارهای انجام‌شده در بازه
function renderAnaMix() {
  var host = $("anaMix");
  if (!host) return;
  host.textContent = "";
  var taskById = {};
  for (var i = 0; i < state.tasks.length; i++) taskById[state.tasks[i].id] = state.tasks[i];
  var c = { habit: 0, normal: 0, star: 0, am: 0, pm: 0 };
  for (var d = anaSt.range - 1; d >= 0; d--) {
    var h = state.history[keyDaysAgo(d)] || {};
    for (var id in h) {
      if (h[id] !== true) continue;
      var t = taskById[id];
      if (!t) continue;
      if (t.rep === true) c.habit++; else c.normal++;
      if (t.star) c.star++;
      if (t.slot === "am") c.am++; else if (t.slot === "pm") c.pm++;
    }
  }
  var total = c.habit + c.normal;
  var wrap = document.createElement("div");
  wrap.className = "ana-hbars";
  function addRow(label, val, max, cls) {
    var row = document.createElement("div");
    row.className = "ana-hbar-row";
    var lb = document.createElement("span");
    lb.className = "ana-hbar-label";
    lb.textContent = label;
    var tr = document.createElement("div");
    tr.className = "ana-hbar-track";
    var fl = document.createElement("div");
    fl.className = "ana-hbar-fill " + (cls || "");
    fl.style.width = (max ? Math.round((val / max) * 100) : 0) + "%";
    tr.appendChild(fl);
    var v = document.createElement("span");
    v.className = "ana-hbar-val";
    v.textContent = toFa(val);
    row.appendChild(lb);
    row.appendChild(tr);
    row.appendChild(v);
    wrap.appendChild(row);
  }
  var mx = Math.max(1, c.habit, c.normal);
  addRow("🔁 عادت‌های روزانه", c.habit, mx, "good");
  addRow("📌 کارهای عادی", c.normal, mx, "");
  addRow("⭐ ستاره‌دار", c.star, mx, "");
  addRow("🌅 صبح", c.am, mx, "");
  addRow("🌙 شب", c.pm, mx, "");
  host.appendChild(wrap);
  var note = document.createElement("div");
  note.className = "cal-empty-small";
  note.textContent = "مجموع تیک‌های " + toFa(anaSt.range) + " روز اخیر: " + toFa(total) + " کار" + (total === 0 ? " — با اولین تیک شروع کن ⚡" : "");
  host.appendChild(note);
}

// جزئیات روز انتخاب‌شده
function anaSetDetail(key) {
  anaSt.detailKey = key;
  renderAnaDaily();
  renderHeatmap();
  renderAnaDetail();
}

function renderAnaDetail() {
  var host = $("anaDetail");
  if (!host) return;
  var key = anaSt.detailKey || todayKey();
  var s = dayStats(key);
  host.textContent = "";
  var box = document.createElement("div");
  box.className = "ana-detail";
  var head = document.createElement("div");
  head.className = "ana-detail-head";
  var t = document.createElement("b");
  t.textContent = faDate(key);
  var pct = document.createElement("span");
  pct.className = "ana-detail-pct";
  pct.textContent = s.total === 0 ? "بدون کار ثبت‌شده" : toFa(s.pct) + "٪ — " + toFa(s.done) + " از " + toFa(s.total) + " کار";
  head.appendChild(t);
  head.appendChild(pct);
  box.appendChild(head);
  if (s.total > 0) {
    var done = doneMapFor(key);
    var list = [];
    var present = tasksPresentOn(key);
    for (var i = 0; i < present.length; i++) {
      list.push({ title: (present[i].rep === true ? "🔁 " : "") + present[i].title, done: !!done[present[i].id] });
    }
    for (var li = 0; li < list.length && li < 12; li++) {
      var row = document.createElement("div");
      row.className = "cal-row" + (list[li].done ? " cal-done" : "");
      var ico = document.createElement("span");
      ico.textContent = list[li].done ? "✅" : "⬜";
      var tt = document.createElement("span");
      tt.className = "cal-rtitle";
      tt.textContent = list[li].title;
      row.appendChild(ico);
      row.appendChild(tt);
      box.appendChild(row);
    }
    if (list.length > 12) {
      var more = document.createElement("div");
      more.className = "cal-empty-small";
      more.textContent = "و " + toFa(list.length - 12) + " مورد دیگر…";
      box.appendChild(more);
    }
    if (!list.length) {
      var e0 = document.createElement("div");
      e0.className = "cal-empty-small";
      e0.textContent = "در این روز کاری برنامه‌ریزی نشده بود (شاید کارها بعداً ساخته شدند)";
      box.appendChild(e0);
    }
  }
  host.appendChild(box);
}

(function () {
  var chips = $("anaRange") ? $("anaRange").querySelectorAll(".chip") : [];
  for (var i = 0; i < chips.length; i++) {
    (function (b) {
      b.addEventListener("click", function () {
        for (var j = 0; j < chips.length; j++) chips[j].className = "chip";
        b.className = "chip active";
        anaSt.range = parseInt(b.dataset.ar, 10) || 30;
        renderAnaAll();
        renderHabitStats();
      });
    })(chips[i]);
  }
  var acc = $("statsAcc");
  if (acc) acc.addEventListener("toggle", function () { if (acc.open) renderAnaAll(); });
})();

// شروع هفته: شنبه (هفته‌ی ایرانی)
function weekStartKey() {
  var d = new Date();
  var off = (d.getDay() + 1) % 7;
  return keyDaysAgo(off);
}

function renderWeekReview() {
  var el = $("weekReview");
  if (!el) return;
  el.textContent = "";
  var ws = weekStartKey();
  var full = 0, sum = 0, cnt = 0, bestDay = null, bestPct = -1, ticks = 0;
  for (var i = 0; ; i++) {
    var key = keyDaysAgo(i);
    if (key < ws) break;
    var s = dayStats(key);
    if (s.pct !== null) {
      cnt++; sum += s.pct;
      if (s.pct > bestPct) { bestPct = s.pct; bestDay = key; }
      if (s.pct === 100) full++;
    }
    var h = state.history[key] || {};
    for (var id in h) if (h[id] === true) ticks++;
  }
  if (cnt === 0) {
    var m = document.createElement("div");
    m.className = "empty-msg";
    m.textContent = "این هفته هنوز کاری ثبت نشده — همین حالا یک تیک بزن! ⚡";
    el.appendChild(m);
    return;
  }
  var avg = Math.round(sum / cnt);
  var l1 = document.createElement("div");
  l1.className = "wr-line";
  l1.textContent = "این هفته: میانگین " + toFa(avg) + "٪ • " + toFa(full) + " روزِ کامل ✅";
  el.appendChild(l1);
  var l2 = document.createElement("div");
  l2.className = "wr-line";
  l2.textContent = "بهترین روز: " + weekdayNameFromKey(bestDay) + " (" + toFa(bestPct) + "٪) • " + toFa(ticks) + " کار انجام دادی 💪";
  el.appendChild(l2);
  // جمع هفته‌ی هر پیگیر (پیش‌فرض و دلخواه)
  var defs = trackerDefs();
  for (var di = 0; di < defs.length; di++) {
    var def = defs[di];
    var dayMap = state.trackers[def.id] || {};
    var wsum = 0;
    for (var wj = 0; ; wj++) {
      var wk = keyDaysAgo(wj);
      if (wk < ws) break;
      wsum += dayMap[wk] || 0;
    }
    if (wsum > 0) {
      var wl = document.createElement("div");
      wl.className = "wr-line wr-trk";
      wl.textContent = def.icon + " " + def.name + ": " + toFa(wsum) + " " + def.unit + " این هفته" + (wsum >= def.goal * 7 ? " 🎉" : "");
      el.appendChild(wl);
    }
  }
}

/* ==================# 🎯 هدف هفتگی #================== */

function weekTicksFor(taskId) {
  var ws = weekStartKey();
  var n = 0;
  for (var i = 0; ; i++) {
    var key = keyDaysAgo(i);
    if (key < ws) break;
    if (state.history[key] && state.history[key][taskId]) n++;
  }
  return n;
}

function renderGoals() {
  var list = $("goalList");
  if (!list) return;
  var sel = $("goalTask");
  var curSel = sel.value;
  sel.textContent = "";
  var reps = state.tasks.filter(function (t) { return t.rep === true; });
  if (reps.length === 0) {
    var o0 = document.createElement("option");
    o0.value = "";
    o0.textContent = "اول یک کار 🔁 بساز…";
    sel.appendChild(o0);
  } else {
    for (var i = 0; i < reps.length; i++) {
      var o = document.createElement("option");
      o.value = String(reps[i].id);
      o.textContent = reps[i].title;
      sel.appendChild(o);
    }
    var ids = {};
    for (var k = 0; k < reps.length; k++) ids[String(reps[k].id)] = true;
    sel.value = ids[curSel] ? curSel : String(reps[0].id);
  }

  list.textContent = "";
  if (!state.goals || state.goals.length === 0) {
    var e = document.createElement("div");
    e.className = "empty-msg";
    e.textContent = "مثلاً: «۴ بار ورزش در هفته» — مهم نیست کدام روز، مهم تعداد است! 🎯";
    list.appendChild(e);
    return;
  }
  for (var g = 0; g < state.goals.length; g++) {
    var goal = state.goals[g];
    var task = null;
    for (var ti = 0; ti < state.tasks.length; ti++) if (state.tasks[ti].id === goal.taskId) task = state.tasks[ti];
    list.appendChild(buildGoalRow(goal, task));
  }
}

function buildGoalRow(goal, task) {
  var row = document.createElement("div");
  row.className = "goal-row";

  var title = document.createElement("span");
  title.className = "goal-title";

  var when = document.createElement("span");
  when.className = "goal-progress";

  var track = document.createElement("div");
  track.className = "goal-track";
  var fill = document.createElement("div");
  fill.className = "goal-fill";
  track.appendChild(fill);

  var del = document.createElement("button");
  del.className = "task-delete";
  del.type = "button";
  del.title = "حذف هدف";
  del.textContent = "🗑️";

  if (!task) {
    title.textContent = "کار حذف شده ⚠️";
    when.textContent = "—";
    fill.style.width = "0%";
  } else {
    title.textContent = "🎯 " + toFa(goal.target) + " بار در هفته: " + task.title;
    var done = Math.min(weekTicksFor(task.id), goal.target);
    var pct = Math.min(100, Math.round((done / goal.target) * 100));
    fill.style.width = pct + "%";
    when.textContent = done >= goal.target ? toFa(done) + " از " + toFa(goal.target) + " — انجام شد! 🎉" : toFa(done) + " از " + toFa(goal.target);
    if (done >= goal.target) row.classList.add("goal-done");
  }
  del.addEventListener("click", function () { deleteGoal(goal.id); });

  row.appendChild(title);
  row.appendChild(when);
  row.appendChild(track);
  row.appendChild(del);
  return row;
}

$("goalForm").addEventListener("submit", function (e) {
  e.preventDefault();
  var taskId = parseInt($("goalTask").value, 10);
  var target = parseInt($("goalTarget").value, 10);
  if (!taskId) { showToast("اول یک کار 🔁 بساز تا هدفش را تعیین کنی"); return; }
  if (!target || target < 1 || target > 70) { showToast("تعداد باید بین ۱ تا ۷۰ باشد"); return; }
  var id = Date.now();
  while (state.goals.some(function (x) { return x.id === id; })) id += 1;
  state.goals.push({ id: id, taskId: taskId, target: target });
  $("goalTarget").value = "";
  saveState();
  renderAll();
  showToast("هدف هفتگی ساخته شد 🎯");
});

function deleteGoal(id) {
  if (!window.confirm("این هدف حذف بشه؟")) return;
  state.goals = state.goals.filter(function (x) { return x.id !== id; });
  saveState();
  renderAll();
  showToast("هدف پاک شد 🗑️");
}

/* ==================# 🍅 تایمر پومودورو #================== */

var POMO_WORK = 25 * 60, POMO_BREAK = 5 * 60;
var pomo = { mode: "work", left: POMO_WORK, running: false, timer: null, endAt: 0 };

function persistPomo() {
  state.pomoRun = {
    mode: pomo.mode,
    left: Math.max(0, Math.round(pomo.left || 0)),
    endAt: pomo.running ? pomo.endAt : 0,
    running: pomo.running === true,
    awarded: pomo.running !== true
  };
  scheduleSave();
}

function pomoFinish() {
  clearInterval(pomo.timer);
  pomo.timer = null;
  pomo.running = false;
  pomo.endAt = 0;
  if (pomo.mode === "work") {
    var t = todayKey();
    state.pomos[t] = (state.pomos[t] || 0) + 1;
    pomo.mode = "break";
    pomo.left = POMO_BREAK;
    pomoNotify("🍅 یک پومودورو تمام شد! +۱۵ XP حساب، +۱۰ XP گربه و +۵ سکه");
    addXp(15, "پومودورو کامل");
    addCatXp(10, "پومودورو کامل");
    addCoins(5, "پومودورو کامل");
  } else {
    pomo.mode = "work";
    pomo.left = POMO_WORK;
    pomoNotify("☕ استراحت تمام شد — بریم سراغ ۲۵ دقیقه‌ی بعد");
  }
  persistPomo();
  renderAll();
}

// اگر صفحه/مرورگر بسته شد و برگشتی، جلسه‌ی قبلی گم نشود
function restorePomo() {
  var pr = state.pomoRun;
  if (!pr || typeof pr !== "object") { pomoRender(); return; }
  if (pr.mode === "break" || pr.mode === "work") pomo.mode = pr.mode;
  if (pr.running === true && pr.endAt > 0) {
    var left = Math.ceil((pr.endAt - Date.now()) / 1000);
    if (left > 0) {
      pomo.left = left;
      pomo.endAt = pr.endAt;
      pomo.running = true;
      pomo.timer = setInterval(pomoTick, 500);
      showToast("⏱️ پومودوروی قبلی ادامه پیدا کرد");
    } else if (pomo.mode === "work" && pr.awarded !== true && Date.now() - pr.endAt < 12 * 3600 * 1000) {
      var endedKey = dateKey(new Date(pr.endAt));
      state.pomos[endedKey] = (state.pomos[endedKey] || 0) + 1;
      state.pomoRun = { mode: "break", left: POMO_BREAK, endAt: 0, running: false, awarded: true };
      pomo.mode = "break";
      pomo.left = POMO_BREAK;
      pomo.running = false;
      pomo.endAt = 0;
      addXp(15, "پومودورو کامل");
      addCatXp(10, "پومودورو کامل");
      addCoins(5, "پومودورو کامل");
      saveState();
      showToast("🍅 پومودورویی که پشت سر گذاشتی ثبت شد");
    } else {
      pomo.mode = "break";
      pomo.left = POMO_BREAK;
      pomo.running = false;
      pomo.endAt = 0;
      state.pomoRun = { mode: "break", left: POMO_BREAK, endAt: 0, running: false, awarded: true };
    }
  } else if (typeof pr.left === "number" && pr.left > 0 && pr.left <= 86400) {
    pomo.left = Math.round(pr.left);
  }
  pomoRender();
}

function pomoRender() {
  var mm = Math.floor(pomo.left / 60), ss = pomo.left % 60;
  $("pomoTime").textContent = toFa((mm < 10 ? "0" : "") + mm + ":" + (ss < 10 ? "0" : "") + ss);
  $("pomoLabel").textContent = pomo.mode === "work" ? "⏱️ زمان کار" : "☕ استراحت";
  $("pomoStart").textContent = pomo.running ? "⏸️ مکث" : "▶️ شروع";
  var n = (state.pomos && state.pomos[todayKey()]) || 0;
  $("pomoToday").textContent = n > 0 ? "🎉 امروز " + toFa(n) + " پومودورو کامل کردی" : "امروز هنوز پومودورویی کامل نکردی — فقط ۲۵ دقیقه!";
}

function pomoNotify(msg) {
  notifyUser("🍅 پومودورو", msg, "pomo");
  showToast(msg);
}

function pomoTick() {
  // محاسبه بر اساس زمان پایان تا در تب مخفی یا قفل‌شدن گوشی عقب نماند
  pomo.left = Math.max(0, Math.ceil((pomo.endAt - Date.now()) / 1000));
  if (pomo.left <= 0) {
    pomoFinish();
    return;
  }
  pomoRender();
}

$("pomoStart").addEventListener("click", function () {
  if (pomo.running) {
    pomo.left = Math.max(0, Math.ceil((pomo.endAt - Date.now()) / 1000));
    clearInterval(pomo.timer);
    pomo.timer = null;
    pomo.running = false;
    pomo.endAt = 0;
  } else {
    pomo.endAt = Date.now() + pomo.left * 1000;
    pomo.timer = setInterval(pomoTick, 500);
    pomo.running = true;
  }
  persistPomo();
  pomoRender();
});

$("pomoReset").addEventListener("click", function () {
  clearInterval(pomo.timer);
  pomo.timer = null;
  pomo.running = false;
  pomo.endAt = 0;
  pomo.mode = "work";
  pomo.left = POMO_WORK;
  persistPomo();
  pomoRender();
});

/* ==================# 🌡️ حالِ روز #================== */

var MOODS = [
  { v: 4, e: "🤩", t: "عالی" },
  { v: 3, e: "🙂", t: "خوب" },
  { v: 2, e: "😐", t: "معمولی" },
  { v: 1, e: "😣", t: "بد" }
];

function moodEmoji(v) { for (var i = 0; i < MOODS.length; i++) if (MOODS[i].v === v) return MOODS[i].e; return "·"; }
function moodName(v) { for (var i = 0; i < MOODS.length; i++) if (MOODS[i].v === v) return MOODS[i].t; return ""; }

function setMood(v) {
  var today = todayKey();
  // پاداش ثبت حال فقط یک‌بار در روز، حتی اگر حال را عوض کند
  var awardNow = !state.moods[today] && state.moodAwarded !== today;
  state.moods[today] = v;
  scheduleSave();
  markDirty();
  renderAll();
  haptic(15);
  showToast("حال امروز ثبت شد " + moodEmoji(v));
  if (awardNow) {
    state.moodAwarded = today;
    addXp(4, "ثبت حال امروز");
  }
}

function renderMood() {
  var row = $("moodRow");
  if (!row) return;
  var today = todayKey();
  var cur = state.moods[today] || 0;
  row.textContent = "";
  for (var i = 0; i < MOODS.length; i++) {
    var m = MOODS[i];
    var b = document.createElement("button");
    b.type = "button";
    b.className = "mood-btn" + (cur === m.v ? " mood-selected" : "");
    b.setAttribute("aria-label", "حالِ امروز: " + m.t);
    b.textContent = m.e;
    var sm = document.createElement("small");
    sm.textContent = m.t;
    b.appendChild(sm);
    b.addEventListener("click", function (vv) { return function () { setMood(vv); }; }(m.v));
    row.appendChild(b);
  }
  var tr = $("moodTrend");
  tr.textContent = "";
  for (var d = 13; d >= 0; d--) {
    var key = keyDaysAgo(d);
    var v2 = state.moods[key];
    var sp = document.createElement("span");
    sp.textContent = v2 ? moodEmoji(v2) : "·";
    sp.title = faDate(key) + (v2 ? " — " + moodName(v2) : "");
    tr.appendChild(sp);
  }
}

/* ==================# 🙏 شکرگزاری شبانه #================== */

function renderGratitude() {
  var today = todayKey();
  var cur = state.gratitude[today] || [];
  var inputs = [$("grat1"), $("grat2"), $("grat3")];
  for (var x = 0; x < 3; x++) if (document.activeElement !== inputs[x]) inputs[x].value = cur[x] || "";

  var list = $("gratList");
  list.textContent = "";
  var keys = Object.keys(state.gratitude).sort().reverse().slice(0, 7);
  var any = false;
  for (var i = 0; i < keys.length; i++) {
    var items = state.gratitude[keys[i]];
    if (!items || !items.length) continue;
    any = true;
    var row = document.createElement("div");
    row.className = "grat-row";
    var when = document.createElement("div");
    when.className = "grat-when";
    when.textContent = keys[i] === today ? "امروز 🌙" : relLabel(keys[i]) + " — " + faDate(keys[i]);
    row.appendChild(when);
    for (var j = 0; j < items.length; j++) {
      var it = document.createElement("div");
      it.textContent = "🙏 " + items[j];
      row.appendChild(it);
    }
    list.appendChild(row);
  }
  if (!any) {
    var e = document.createElement("div");
    e.className = "empty-msg";
    e.textContent = "هر شب سه چیز بنویس که بابتش ممنونی — هفتگی که بگذره، حسِ متفاوتی داری! ✨";
    list.appendChild(e);
  }
}

$("gratForm").addEventListener("submit", function (e) {
  e.preventDefault();
  var items = [$("grat1").value, $("grat2").value, $("grat3").value].map(function (s) { return s.trim().slice(0, 80); }).filter(Boolean);
  if (items.length === 0) { showToast("حداقل یک شکرگزاری بنویس 🙏"); return; }
  state.gratitude[todayKey()] = items;
  saveState();
  markDirty();
  renderAll();
  showToast("شکرگزاری ثبت شد 🙏");
  addXp(6, "شکرگزاری شبانه");
});

/* ==================# 💌 نامه به خودِ آینده #================== */

function renderLetters() {
  var today = todayKey();
  var list = $("letterList");
  if (!list) return;
  list.textContent = "";

  // نامه‌های رسیده‌ی نخوانده → جعبه‌ی طلایی بالای لیست
  for (var u = 0; u < state.letters.length; u++) {
    var L0 = state.letters[u];
    if (L0.openAt <= today && !L0.seen) {
      var ban = document.createElement("div");
      ban.className = "letter-banner";
      var bt = document.createElement("div");
      bt.className = "lb-title";
      bt.textContent = "💌 نامه‌ای که " + relLabel(dateKey(new Date(L0.createdAt))) + " نوشتی، امروز رسید!";
      ban.appendChild(bt);
      var bx = document.createElement("div");
      bx.className = "letter-text";
      bx.textContent = L0.text;
      ban.appendChild(bx);
      var bb = document.createElement("button");
      bb.type = "button";
      bb.className = "lb-btn";
      bb.textContent = "✅ خواندم";
      bb.addEventListener("click", function (lid) { return function () {
        for (var q = 0; q < state.letters.length; q++) if (state.letters[q].id === lid) state.letters[q].seen = true;
        saveState(); markDirty(); renderAll(); showToast("نامه به آرشیو رفت 💌");
      }; }(L0.id));
      ban.appendChild(bb);
      list.appendChild(ban);
    }
  }

  // لیست نامه‌ها (جدیدترین اول)
  var sorted = state.letters.slice().sort(function (a, b) { return b.createdAt - a.createdAt; });
  for (var i = 0; i < sorted.length; i++) {
    var L = sorted[i];
    var row = document.createElement("div");
    row.className = "letter-row";
    var meta = document.createElement("div");
    meta.className = "letter-meta";
    if (L.openAt > today) {
      var days = diffDays(L.openAt, today);
      var seal = document.createElement("div");
      seal.className = "letter-seal";
      seal.textContent = "🔒 مُهر شده — تا " + toFa(days) + " روز دیگر باز نمی‌شود";
      row.appendChild(seal);
      meta.textContent = "نوشته شده در " + faDate(dateKey(new Date(L.createdAt)));
    } else {
      meta.textContent = "💌 از " + faDate(dateKey(new Date(L.createdAt))) + " برایت رسیده:";
      var txt = document.createElement("div");
      txt.className = "letter-text";
      txt.textContent = L.text;
      row.appendChild(txt);
    }
    row.appendChild(meta);
    var delL = document.createElement("button");
    delL.className = "task-delete";
    delL.type = "button";
    delL.title = "حذف نامه";
    delL.textContent = "🗑️";
    delL.addEventListener("click", function (lid) { return function () {
      if (!window.confirm("این نامه برای همیشه پاک بشه؟")) return;
      state.letters = state.letters.filter(function (x) { return x.id !== lid; });
      saveState(); markDirty(); renderAll(); showToast("نامه پاک شد 🗑️");
    }; }(L.id));
    row.appendChild(delL);
    list.appendChild(row);
  }
  if (!state.letters.length) {
    var e = document.createElement("div");
    e.className = "empty-msg";
    e.textContent = "به خودِ آینده‌ات بنویس — مثلاً بگو تا ۳۰ روز دیگر باید به چه هدفی رسیده باشی! ✉️";
    list.appendChild(e);
  }
  // تاریخ پیش‌فرض: ۳۰ روز بعد
  if (!$("letterDate").value) $("letterDate").value = keyFromTodayPlus(30);
}

$("letterForm").addEventListener("submit", function (e) {
  e.preventDefault();
  var text = $("letterText").value.trim();
  if (!text) { showToast("اول نامه رو بنویس ✍️"); return; }
  var openAt = $("letterDate").value;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(openAt)) { showToast("تاریخ باز شدن رو انتخاب کن 📬"); return; }
  var dd = diffDays(openAt, todayKey());
  if (dd < 1) { showToast("نامه باید برای فردا یا بعدتر باشد"); return; }
  if (dd > 365) { showToast("حداکثر یک سال آینده"); return; }
  var id = Date.now();
  while (state.letters.some(function (x) { return x.id === id; })) id += 1;
  state.letters.push({ id: id, text: text.slice(0, 1000), createdAt: id, openAt: openAt, seen: false });
  $("letterText").value = "";
  $("letterDate").value = keyFromTodayPlus(30);
  saveState();
  markDirty();
  renderAll();
  showToast("نامه مُهر شد 🔒 تا " + toFa(dd) + " روز دیگر!");
});

/* ==================# 🏃 چالش ۳۰ روزه #================== */

// کلیدِ N روز بعد از startKey
function keyPlus(startKey, n) {
  var p = startKey.split("-");
  return dateKey(new Date(+p[0], +p[1] - 1, +p[2] + n));
}

function challengeDoneCount(ch) {
  var today = todayKey();
  var n = 0;
  for (var i = 0; i < 30; i++) {
    var key = keyPlus(ch.startKey, i);
    if (key > today) break;
    if (state.history[key] && state.history[key][ch.taskId]) n++;
  }
  return n;
}

function renderChallenges() {
  var sel = $("chalTask");
  if (!sel) return;
  var curSel = sel.value;
  sel.textContent = "";
  var reps = state.tasks.filter(function (t) { return t.rep === true; });
  if (reps.length === 0) {
    var o0 = document.createElement("option");
    o0.value = "";
    o0.textContent = "اول یک کار 🔁 بساز…";
    sel.appendChild(o0);
  } else {
    for (var i = 0; i < reps.length; i++) {
      var o = document.createElement("option");
      o.value = String(reps[i].id);
      o.textContent = reps[i].title;
      sel.appendChild(o);
    }
    var ids = {};
    for (var k = 0; k < reps.length; k++) ids[String(reps[k].id)] = true;
    sel.value = ids[curSel] ? curSel : String(reps[0].id);
  }

  var list = $("chalList");
  list.textContent = "";
  if (!state.challenges.length) {
    var e = document.createElement("div");
    e.className = "empty-msg";
    e.textContent = "یه کار 🔁 را ۳۰ روز پشت‌سرهم بزن — بعدش دیگر عادتِ همیشگی می‌شود! 🚀";
    list.appendChild(e);
    return;
  }
  for (var c = 0; c < state.challenges.length; c++) list.appendChild(buildChallengeRow(state.challenges[c]));
}

function buildChallengeRow(ch) {
  var row = document.createElement("div");
  row.className = "chal-row";

  var task = null;
  for (var i = 0; i < state.tasks.length; i++) if (state.tasks[i].id === ch.taskId) task = state.tasks[i];

  var title = document.createElement("div");
  title.className = "chal-title";
  title.textContent = "🏃 چالش ۳۰ روزه: " + (task ? task.title : "کار حذف شده ⚠️");
  row.appendChild(title);

  var today = todayKey();
  var doneN = 0, failedAt = 0;
  var grid = document.createElement("div");
  grid.className = "chal-grid";
  for (var d = 0; d < 30; d++) {
    var key = keyPlus(ch.startKey, d);
    var doneD = !!(state.history[key] && state.history[key][ch.taskId]);
    if (doneD) doneN++;
    else if (key < today && !failedAt) failedAt = d + 1;
    var cell = document.createElement("div");
    cell.className = "chal-cell" + (doneD ? " cc-done" : (key < today ? " cc-miss" : ""));
    cell.title = faDate(key) + (doneD ? " ✅" : (key < today ? " 💔" : ""));
    grid.appendChild(cell);
  }
  var completed = doneN >= 30;

  var sub = document.createElement("div");
  sub.className = "chal-sub";
  sub.textContent = "شروع: " + faDate(ch.startKey) + " • " + toFa(doneN) + " از ۳۰ روز";
  row.appendChild(sub);
  row.appendChild(grid);

  var btns = document.createElement("div");
  btns.className = "chal-btns";
  var msg = document.createElement("span");
  msg.className = "chal-msg " + (completed ? "ok" : (failedAt ? "bad" : ""));
  if (completed) msg.textContent = "🏆 کامل شد! رسماً عادت شد!";
  else if (failedAt) msg.textContent = "💔 روز " + toFa(failedAt) + " جا موند — دوباره شروع کن 💪";
  else msg.textContent = "🔥 " + toFa(doneN) + " روز پشت‌سرهم — ادامه بده!";
  btns.appendChild(msg);

  if (failedAt || completed) {
    var rest = document.createElement("button");
    rest.type = "button";
    rest.className = "footer-btn";
    rest.textContent = "🔄 شروع دوباره";
    rest.addEventListener("click", function () {
      ch.startKey = todayKey();
      saveState(); markDirty(); renderAll();
      showToast("چالش از امروز ری‌استارت شد 🚀");
    });
    btns.appendChild(rest);
  }
  var del = document.createElement("button");
  del.type = "button";
  del.className = "task-delete";
  del.title = "حذف چالش";
  del.textContent = "🗑️";
  del.addEventListener("click", function () {
    if (!window.confirm("این چالش حذف بشه؟")) return;
    state.challenges = state.challenges.filter(function (x) { return x.id !== ch.id; });
    saveState(); markDirty(); renderAll(); showToast("چالش پاک شد 🗑️");
  });
  btns.appendChild(del);
  row.appendChild(btns);
  return row;
}

$("chalForm").addEventListener("submit", function (e) {
  e.preventDefault();
  var taskId = parseInt($("chalTask").value, 10);
  if (!taskId) { showToast("اول یک کار 🔁 بساز تا چالش بسازی"); return; }
  var exists = state.challenges.some(function (c) { return c.taskId === taskId; });
  if (exists) { showToast("برای این کار چالش فعاله! اول همون رو تمام کن 🏃"); return; }
  var id = Date.now();
  while (state.challenges.some(function (x) { return x.id === id; })) id += 1;
  state.challenges.push({ id: id, taskId: taskId, startKey: todayKey() });
  saveState();
  markDirty();
  renderAll();
  showToast("چالش ۳۰ روزه شروع شد! 🚀 روز اولش همین امروزه");
});

/* ==================# 📊 پیگیری سریع #================== */
// تعریف پیگیرها حالا در state.trackerDefs است (بخش «پیگیرهای قابل ویرایش» بالای فایل).

function setTracker(id, val, def) {
  if (!state.trackers[id]) state.trackers[id] = {};
  var old = state.trackers[id][todayKey()] || 0;
  val = Math.max(0, Math.min(def.max, val));
  if (val === 0) delete state.trackers[id][todayKey()];
  else state.trackers[id][todayKey()] = val;
  scheduleSave();
  markDirty();
  renderAll();
  haptic(15);
  if (old < def.goal && val >= def.goal) showToast("🎉 هدفِ " + def.name + " امروز کامل شد!");
  onTrackerChange(id, old, val, def);
}

function renderTrackers() {
  var list = $("trackerList");
  if (!list) return;
  var today = todayKey();
  list.textContent = "";
  var defs = trackerDefs();
  if (!defs.length) {
    var em = document.createElement("div");
    em.className = "empty-msg";
    em.textContent = "هنوز هیچ پیگیری نداری — دکمه‌ی «⚙️ مدیریت» را بزن و هر پیگیری خواستی بساز 🎯";
    list.appendChild(em);
    return;
  }
  for (var i = 0; i < defs.length; i++) {
    var tr = defs[i];
    if (!state.trackers[tr.id]) state.trackers[tr.id] = {};
    var val = state.trackers[tr.id][today] || 0;
    var row = document.createElement("div");
    row.className = "tr-row";

    var name = document.createElement("span");
    name.className = "tr-name";
    name.textContent = (tr.icon ? tr.icon + " " : "") + tr.name;

    var main = document.createElement("div");
    main.className = "tr-main";
    var track = document.createElement("div");
    track.className = "tr-track";
    var fill = document.createElement("div");
    fill.className = "tr-fill" + (val >= tr.goal ? " full" : "");
    fill.style.width = Math.min(100, Math.round((val / tr.goal) * 100)) + "%";
    if (val < tr.goal && tr.color) fill.style.background = tr.color;
    track.appendChild(fill);
    var vtxt = document.createElement("div");
    vtxt.className = "tr-val";
    vtxt.textContent = toFa(val) + " از " + toFa(tr.goal) + " " + tr.unit + (val >= tr.goal ? " 🎉" : "");
    main.appendChild(track);
    main.appendChild(vtxt);

    var minus = document.createElement("button");
    minus.type = "button";
    minus.className = "tr-btn minus";
    minus.title = "کم کردن " + tr.name;
    minus.setAttribute("aria-label", "کم کردن " + tr.name);
    minus.textContent = "−";
    minus.addEventListener("click", function (tid, nv, td) { return function () { setTracker(tid, nv, td); }; }(tr.id, val - tr.step, tr));

    var plus = document.createElement("button");
    plus.type = "button";
    plus.className = "tr-btn";
    plus.title = "اضافه کردن";
    plus.textContent = "+";
    plus.setAttribute("aria-label", "افزودن " + tr.name);
    plus.addEventListener("click", function (tid, nv, td) { return function () { setTracker(tid, nv, td); }; }(tr.id, val + tr.step, tr));

    row.appendChild(name);
    row.appendChild(main);
    row.appendChild(minus);
    row.appendChild(plus);
    list.appendChild(row);
  }
}

/* ==================# ⚙️ مدیریت پیگیرها #================== */

var TRK_COLORS = [
  "linear-gradient(90deg,#0ea5e9,#38bdf8)",
  "linear-gradient(90deg,#8b5cf6,#c4b5fd)",
  "linear-gradient(90deg,#f97316,#fb923c)",
  "linear-gradient(90deg,#10b981,#6ee7b7)",
  "linear-gradient(90deg,#84cc16,#bef264)",
  "linear-gradient(90deg,#ec4899,#f9a8d4)",
  "linear-gradient(90deg,#ef4444,#fca5a5)",
  "linear-gradient(90deg,#6366f1,#a5b4fc)"
];

// پیش‌فرض‌های آماده برای ساختن سریع؛ روی چیپ بزنی همان لحظه ساخته می‌شود
var TRK_PRESETS = [
  { name: "خواب", icon: "😴", unit: "دقیقه", goal: 480, step: 30, color: TRK_COLORS[1] },
  { name: "قدم", icon: "🚶", unit: "قدم", goal: 6000, step: 500, color: TRK_COLORS[3] },
  { name: "قرآن", icon: "📗", unit: "دقیقه", goal: 20, step: 5, color: TRK_COLORS[4] },
  { name: "پس‌انداز", icon: "💰", unit: "بار", goal: 1, step: 1, color: TRK_COLORS[5] },
  { name: "نظافت", icon: "🧹", unit: "بار", goal: 2, step: 1, color: TRK_COLORS[6] }
];

var trkEditId = null;
var trkColorSel = TRK_COLORS[0];

function trkModalOpen() {
  // گارد: اگر به هر دلیل state.trackerDefs آرایه نبود، همان لحظه مقدار پیش‌فرض بگیرد
  if (!Array.isArray(state.trackerDefs)) state.trackerDefs = trackerDefs();
  $("trkModal").style.display = "flex";
  trkFormHide();
  trkRenderManage();
}
function trkModalClose() {
  $("trkModal").style.display = "none";
  trkFormHide();
}
function trkById(id) {
  var defs = trackerDefs();
  for (var i = 0; i < defs.length; i++) if (defs[i].id === id) return defs[i];
  return null;
}
function trkNewId() {
  // شناسه‌ی یکتا با پیشوند c تا از شناسه‌های قدیمی جدا بماند
  var id;
  do { id = "c" + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36); } while (trkById(id));
  return id;
}

function trkRenderManage() {
  var host = $("trkManageList");
  if (!host) return;
  host.textContent = "";
  var defs = trackerDefs();
  for (var i = 0; i < defs.length; i++) {
    var d = defs[i];
    var row = document.createElement("div");
    row.className = "trk-row";
    var nm = document.createElement("span");
    nm.className = "trk-row-name";
    nm.textContent = d.icon + " " + d.name;
    var gl = document.createElement("span");
    gl.className = "trk-row-goal";
    gl.textContent = "هدف: " + toFa(d.goal) + " " + d.unit;
    var up = document.createElement("button");
    up.type = "button"; up.className = "trk-mini"; up.textContent = "⬆"; up.title = "بردن به بالا";
    up.setAttribute("aria-label", "بردن " + d.name + " به بالای فهرست");
    up.addEventListener("click", function (idx) { return function () { trkMove(idx, -1); }; }(i));
    var dn = document.createElement("button");
    dn.type = "button"; dn.className = "trk-mini"; dn.textContent = "⬇"; dn.title = "بردن به پایین";
    dn.setAttribute("aria-label", "بردن " + d.name + " به پایین فهرست");
    dn.addEventListener("click", function (idx) { return function () { trkMove(idx, 1); }; }(i));
    var ed = document.createElement("button");
    ed.type = "button"; ed.className = "trk-mini"; ed.textContent = "✏️"; ed.title = "ویرایش";
    ed.setAttribute("aria-label", "ویرایش " + d.name);
    ed.addEventListener("click", function (tid) { return function () { trkFormOpen(tid); }; }(d.id));
    var dl = document.createElement("button");
    dl.type = "button"; dl.className = "trk-mini del"; dl.textContent = "🗑"; dl.title = "حذف";
    dl.setAttribute("aria-label", "حذف " + d.name);
    dl.addEventListener("click", function (tid, nm2) { return function () { trkDelete(tid, nm2); }; }(d.id, d.name));
    row.appendChild(nm); row.appendChild(gl); row.appendChild(up); row.appendChild(dn); row.appendChild(ed); row.appendChild(dl);
    host.appendChild(row);
  }
  var chipRow = $("trkChipRow");
  chipRow.textContent = "";
  for (var p = 0; p < TRK_PRESETS.length; p++) {
    var chip = document.createElement("button");
    chip.type = "button";
    chip.className = "trk-chip";
    chip.textContent = TRK_PRESETS[p].icon + " " + TRK_PRESETS[p].name;
    chip.addEventListener("click", function (pr) { return function () { trkAddPreset(pr); }; }(TRK_PRESETS[p]));
    chipRow.appendChild(chip);
  }
  var addBtn = $("trkAddBtn");
  if (defs.length >= TRK_MAX_DEFS) { addBtn.disabled = true; addBtn.textContent = "سقف " + toFa(TRK_MAX_DEFS) + " پیگیر"; }
  else { addBtn.disabled = false; addBtn.textContent = "➕ پیگیر تازه"; }
}

function trkMaxOf(goal) { return Math.min(100000, Math.max(goal, goal * 10)); }

function trkMove(idx, dir) {
  if (!Array.isArray(state.trackerDefs)) return;
  var j = idx + dir;
  if (j < 0 || j >= state.trackerDefs.length) return;
  var tmp = state.trackerDefs[idx];
  state.trackerDefs[idx] = state.trackerDefs[j];
  state.trackerDefs[j] = tmp;
  // ترتیب، ترجیح همین دستگاه است؛ updatedAt دست نمی‌خورد تا تعارض ادغام نسازد
  scheduleSave();
  markDirty();
  renderAll();
  trkRenderManage();
}

function trkAddPreset(pr) {
  if (trackerDefs().length >= TRK_MAX_DEFS) { showToast("حداکثر " + toFa(TRK_MAX_DEFS) + " پیگیر می‌توانی داشته باشی ❌"); return; }
  var def = { id: trkNewId(), name: pr.name, icon: pr.icon, unit: pr.unit, goal: pr.goal, step: pr.step, max: trkMaxOf(pr.goal), color: pr.color, updatedAt: Date.now() };
  state.trackerDefs.push(def);
  if (!state.trackers[def.id]) state.trackers[def.id] = {};
  trkAfterChange("پیگیر «" + pr.name + "» ساخته شد ✅");
}

function trkDelete(id, nm) {
  if (!confirm("پیگیر «" + nm + "» حذف شود؟\nداده‌های ثبت‌شده‌اش حذف نمی‌شود و با ساختن دوباره برمی‌گردد.")) return;
  state.trackerDefs = state.trackerDefs.filter(function (d) { return d && d.id !== id; });
  trkAfterChange("پیگیر «" + nm + "» حذف شد 🗑");
}

function trkResetDefaults() {
  if (!confirm("همه‌ی پیگیرها با ۵ پیگیر پیش‌فرض جایگزین شوند؟\nداده‌های ثبت‌شده پاک نمی‌شود.")) return;
  state.trackerDefs = defaultTrackerDefs();
  trkAfterChange("پیگیرهای پیش‌فرض برگشتند ♻️");
}

function trkFormHide() {
  $("trkForm").style.display = "none";
  $("trkForm").reset();
  $("trkErr").textContent = "";
  trkEditId = null;
}

function trkFormOpen(editId) {
  trkEditId = editId || null;
  var d = trkEditId ? trkById(trkEditId) : null;
  if (trkEditId && !d) trkEditId = null;
  $("trkName").value = d ? d.name : "";
  $("trkIcon").value = d ? (d.icon || "🎯") : "";
  $("trkUnit").value = d ? d.unit : "";
  $("trkGoal").value = d ? d.goal : "";
  $("trkStep").value = d ? d.step : "";
  $("trkErr").textContent = "";
  renderTrkColors(d && d.color ? d.color : TRK_COLORS[0]);
  $("trkForm").style.display = "block";
  setTimeout(function () { try { $("trkName").focus(); } catch (e) {} }, 60);
}

function renderTrkColors(sel) {
  var row = $("trkColorRow");
  if (!row) return;
  row.textContent = "";
  trkColorSel = sel || TRK_COLORS[0];
  for (var i = 0; i < TRK_COLORS.length; i++) {
    (function (c) {
      var dot = document.createElement("button");
      dot.type = "button";
      dot.className = "trk-dot" + (c === trkColorSel ? " sel" : "");
      dot.style.background = c;
      dot.title = "رنگ نوار پیشرفت";
      dot.setAttribute("aria-label", "انتخاب رنگ");
      dot.addEventListener("click", function () { trkColorSel = c; renderTrkColors(c); });
      row.appendChild(dot);
    })(TRK_COLORS[i]);
  }
}

function trkFormSave(e) {
  e.preventDefault();
  var name = ($("trkName").value || "").trim().slice(0, 30);
  if (!name) { $("trkErr").textContent = "نام پیگیر را بنویس ❌"; return; }
  var goal = parseInt($("trkGoal").value, 10);
  if (!isFinite(goal) || goal < 1 || goal > 9999) { $("trkErr").textContent = "هدف روزانه باید عددی بین ۱ تا ۹۹۹۹ باشد ❌"; return; }
  var step = parseInt($("trkStep").value, 10);
  if (!isFinite(step) || step < 1 || step > 9999) step = 1;
  var icon = ($("trkIcon").value || "").trim().slice(0, 12) || "🎯";
  var unit = ($("trkUnit").value || "").trim().slice(0, 15) || "بار";
  if (trkEditId) {
    var d = trkById(trkEditId);
    if (d) {
      d.name = name; d.icon = icon; d.unit = unit; d.goal = goal; d.step = step;
      d.max = trkMaxOf(goal); d.color = trkColorSel; d.updatedAt = Date.now();
    }
    trkAfterChange("پیگیر «" + name + "» به‌روز شد ✅");
  } else {
    if (trackerDefs().length >= TRK_MAX_DEFS) { $("trkErr").textContent = "حداکثر " + toFa(TRK_MAX_DEFS) + " پیگیر می‌توانی داشته باشی ❌"; return; }
    var def = { id: trkNewId(), name: name, icon: icon, unit: unit, goal: goal, step: step, max: trkMaxOf(goal), color: trkColorSel, updatedAt: Date.now() };
    state.trackerDefs.push(def);
    if (!state.trackers[def.id]) state.trackers[def.id] = {};
    trkAfterChange("پیگیر «" + name + "» ساخته شد ✅");
  }
}

function trkAfterChange(msg) {
  trkFormHide();
  scheduleSave(); markDirty();
  renderAll();
  trkRenderManage();
  if (msg) showToast(msg);
}

$("trkManageBtn").addEventListener("click", trkModalOpen);
$("trkClose").addEventListener("click", trkModalClose);
$("trkModal").addEventListener("click", function (e) { if (e.target === $("trkModal")) trkModalClose(); });
$("trkAddBtn").addEventListener("click", function () { trkFormOpen(null); });
$("trkResetBtn").addEventListener("click", trkResetDefaults);
$("trkFormCancel").addEventListener("click", trkFormHide);
$("trkForm").addEventListener("submit", trkFormSave);

/* ==================# 🔁 روزهای تکرار کار #================== */

var WEEKDAY_LABELS = ["یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه"];
var repTargetId = null;
var repSelDays = [];

function repModalOpen(id) {
  var t = null;
  for (var i = 0; i < state.tasks.length; i++) if (state.tasks[i].id === id) t = state.tasks[i];
  if (!t) return;
  repTargetId = id;
  if (t.rep === true) {
    // تکراریِ بدون محدودیت = همه‌ی روزها انتخاب شده
    repSelDays = Array.isArray(t.repDays) ? t.repDays.slice() : [0, 1, 2, 3, 4, 5, 6];
  } else {
    repSelDays = [0, 1, 2, 3, 4, 5, 6];
  }
  $("repRemove").style.display = t.rep === true ? "block" : "none";
  renderRepDays();
  $("repErr").textContent = "";
  $("repModal").style.display = "flex";
}
function repModalClose() {
  $("repModal").style.display = "none";
  repTargetId = null;
}
function renderRepDays() {
  var row = $("repDayRow");
  if (!row) return;
  row.textContent = "";
  for (var i = 0; i < 7; i++) {
    (function (d) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "rep-day" + (repSelDays.indexOf(d) !== -1 ? " sel" : "");
      b.textContent = WEEKDAY_LABELS[d];
      b.setAttribute("aria-label", "تکرار در " + WEEKDAY_LABELS[d]);
      b.addEventListener("click", function () {
        var at = repSelDays.indexOf(d);
        if (at === -1) repSelDays.push(d); else repSelDays.splice(at, 1);
        repSelDays.sort();
        renderRepDays();
      });
      row.appendChild(b);
    })(i);
  }
}
function repSave() {
  if (!repTargetId) { repModalClose(); return; }
  for (var i = 0; i < state.tasks.length; i++) {
    if (state.tasks[i].id === repTargetId) {
      state.tasks[i].rep = true;
      if (repSelDays.length && repSelDays.length < 7) state.tasks[i].repDays = repSelDays.slice();
      else delete state.tasks[i].repDays;
      break;
    }
  }
  snapshotDay();
  saveState();
  markDirty();
  renderAll();
  repModalClose();
  showToast(repSelDays.length && repSelDays.length < 7 ? "این کار فقط در روزهای انتخابی تکرار می‌شود 🔁" : "این کار هر روز تکرار می‌شود 🔁");
}
function repRemove() {
  if (!repTargetId) { repModalClose(); return; }
  for (var i = 0; i < state.tasks.length; i++) {
    if (state.tasks[i].id === repTargetId) { state.tasks[i].rep = false; delete state.tasks[i].repDays; break; }
  }
  snapshotDay();
  saveState();
  markDirty();
  renderAll();
  repModalClose();
  showToast("تکرار برداشته شد (یک‌بارمصرف)");
}
$("repSave").addEventListener("click", repSave);
$("repRemove").addEventListener("click", repRemove);
$("repCancel").addEventListener("click", repModalClose);
$("repModal").addEventListener("click", function (e) { if (e.target === $("repModal")) repModalClose(); });

/* ==================# 📈 آمار هر عادت #================== */

function renderHabitStats() {
  var el = $("habitStats");
  if (!el) return;
  el.textContent = "";
  var reps = state.tasks.filter(function (t) { return t.rep === true; });
  if (!reps.length) {
    var e0 = document.createElement("div");
    e0.className = "empty-msg";
    e0.textContent = "وقتی کارهای 🔁 بسازی، نرخ موفقیت هر کدام این‌جا نمایش داده می‌شود 📈";
    el.appendChild(e0);
    return;
  }
  var today = todayKey();
  var rangeWin = Math.max(7, Math.min(anaSt.range, 90));
  for (var i = 0; i < reps.length; i++) {
    var t = reps[i];
    var createdKey = dateKey(new Date(t.createdAt));
    var age = diffDays(today, createdKey) + 1;
    var win = Math.max(1, Math.min(rangeWin, age));
    // فقط روزهای برنامه‌ریزی‌شده‌ی هفته در مخرج می‌آیند
    var exp = 0;
    var done = 0;
    for (var d = 0; d < win; d++) {
      var dk = keyDaysAgo(d);
      if (!repTaskOn(t, dk)) continue;
      exp++;
      var h = state.history[dk];
      if (h && h[t.id]) done++;
    }
    if (exp === 0) exp = 1;
    var pct = Math.round((done / exp) * 100);

    var row = document.createElement("div");
    row.className = "hs-row";
    var top = document.createElement("div");
    top.className = "hs-top";
    var nm = document.createElement("span");
    nm.className = "hs-name";
    nm.textContent = t.title;
    var pc = document.createElement("span");
    pc.className = "hs-pct";
    pc.textContent = toFa(pct) + "٪ (" + toFa(done) + " از " + toFa(exp) + " روز برنامه)";
    top.appendChild(nm);
    top.appendChild(pc);
    var track = document.createElement("div");
    track.className = "hs-track";
    var fill = document.createElement("div");
    fill.className = "hs-fill" + (pct >= 80 ? " hs-good" : pct < 30 ? " hs-bad" : "");
    fill.style.width = pct + "%";
    track.appendChild(fill);
    row.appendChild(top);
    row.appendChild(track);
    el.appendChild(row);
  }
}

/* ==================# 🏅 نشان‌ها (دستاوردها) #================== */

var BADGES = [
  { id: "first", icon: "🌱", name: "اولین قدم", hint: "اولین تیک", test: function (c) { return c.total >= 1; } },
  { id: "t10", icon: "🔟", name: "۱۰ تیک", hint: "مجموع ۱۰ کار", test: function (c) { return c.total >= 10; } },
  { id: "t100", icon: "💯", name: "۱۰۰ تیک", hint: "مجموع ۱۰۰ کار", test: function (c) { return c.total >= 100; } },
  { id: "t500", icon: "🌟", name: "۵۰۰ تیک", hint: "مجموع ۵۰۰ کار", test: function (c) { return c.total >= 500; } },
  { id: "s7", icon: "🔥", name: "زنجیره ۷", hint: "۷ روز پشت‌سرهم", test: function (c) { return c.maxStreak >= 7; } },
  { id: "s14", icon: "⚡", name: "زنجیره ۱۴", hint: "۱۴ روز پشت‌سرهم", test: function (c) { return c.maxStreak >= 14; } },
  { id: "s30", icon: "👑", name: "زنجیره ۳۰", hint: "۳۰ روز پشت‌سرهم", test: function (c) { return c.maxStreak >= 30; } },
  { id: "pomo1", icon: "🍅", name: "اولین پومودورو", hint: "۲۵ دقیقه تمرکز", test: function (c) { return c.totalPomos >= 1; } },
  { id: "pomo10", icon: "🧘", name: "۱۰ پومودورو", hint: "استاد تمرکز", test: function (c) { return c.totalPomos >= 10; } },
  { id: "goal", icon: "🎯", name: "هدفِ هفتگی", hint: "یک هدف هفتگی کامل", test: function (c) { return c.anyGoalDone; } },
  { id: "rebound", icon: "🧊", name: "برگشت قهرمانانه", hint: "زنجیره نشکست", test: function (c) { return c.anyRebound; } },
  { id: "journal", icon: "📓", name: "دونویس", hint: "اولین دفترچه‌ی عادت", test: function (c) { return c.anyJournal; } },
  { id: "letter", icon: "💌", name: "نامه‌نگار", hint: "اولین نامه به آینده", test: function (c) { return c.anyLetter; } },
  { id: "chal", icon: "🏆", name: "چالش کامل", hint: "چالش ۳۰ روزه تمام", test: function (c) { return c.anyChallengeDone; } },
  { id: "thanks", icon: "🙏", name: "شکرگزار", hint: "اولین شکرگزاری", test: function (c) { return c.anyGratitude; } },
  { id: "mood5", icon: "🌡️", name: "خودشناس", hint: "۵ روز حال ثبت‌شده", test: function (c) { return c.moodsCount >= 5; } },
  { id: "sport10", icon: "🏋️", name: "ورزشکار حرفه‌ای", hint: "۲۰ تمرین ورزشی", test: function (c) { return c.sportTicks >= 20; } },
  { id: "book20", icon: "📚", name: "کتاب‌خوان برتر", hint: "۳۰۰ دقیقه کتاب", test: function (c) { return c.bookMin >= 300; } },
  { id: "mind5", icon: "🧩", name: "ذهن خلاق", hint: "۵ برد در بازی‌های ذهن", test: function (c) { return c.mindWins >= 5; } },
  { id: "thousand", icon: "💰", name: "هزار امتیاز", hint: "۱۰۰۰ XP جمع کن", test: function (c) { return c.xpTotal >= 1000; } },
  { id: "wchamp", icon: "🥇", name: "قهرمان هفتگی", hint: "بهترین هفته بین دوست‌ها", test: function (c) { return c.weeklyChamp; } },
  { id: "undef", icon: "🛡️", name: "شکست‌ناپذیر", hint: "۱۴ روز پشت‌سرهم تیک", test: function (c) { return c.maxRunDays >= 14; } },
  { id: "trkmaker", icon: "🎯", name: "پیگیرساز", hint: "اولین پیگیر دلخواه", test: function (c) { return c.customCount >= 1; } },
  { id: "trk30", icon: "📈", name: "مستمر", hint: "۳۰ روز ثبت در پیگیرهای دلخواه", test: function (c) { return c.customDays >= 30; } },
  { id: "cat_lvl2", icon: "🐣", name: "اولین رشد گربه", hint: "رسیدن گربه به سطح ۲", rewardCoins: 10, rewardXp: 10, catAch: true, test: function (c) { return c.catLevel >= 2; } },
  { id: "cat_stage5", icon: "🎀", name: "گربه‌ی خوش‌پوش", hint: "رسیدن گربه به مرحله ۵ تکامل", rewardCoins: 20, rewardXp: 20, catAch: true, test: function (c) { return c.catLevel >= 5; } },
  { id: "cat_stage10", icon: "👑", name: "گربه‌ی افسانه‌ای", hint: "رسیدن گربه به مرحله ۱۰ تکامل", rewardCoins: 50, rewardXp: 40, catAch: true, test: function (c) { return c.catLevel >= 10; } },
  { id: "cat_lvl15", icon: "🌌", name: "فراتر از افسانه", hint: "رسیدن گربه به سطح ۱۵", rewardCoins: 75, rewardXp: 50, catAch: true, test: function (c) { return c.catLevel >= 15; } },
  { id: "cat_care7", icon: "💖", name: "مراقب وفادار", hint: "۷ روز استمرار مراقبت از گربه", rewardCoins: 15, rewardXp: 15, catAch: true, test: function (c) { return c.catCareBest >= 7; } },
  { id: "cat_mis5", icon: "🎁", name: "استاد مأموریت گربه", hint: "تکمیل ۵ مأموریت مراقبت گربه", rewardCoins: 20, rewardXp: 15, catAch: true, test: function (c) { return c.catMissionsDone >= 5; } },
  { id: "cat_shop1", icon: "🛍️", name: "اولین خرید گربه", hint: "خرید اولین وسیله از فروشگاه گربه", rewardCoins: 10, rewardXp: 10, catAch: true, test: function (c) { return c.catShopOwned >= 1; } },
  { id: "fullday1", icon: "🌟", name: "روز بی‌نقص", hint: "تکمیل همه‌ی کارهای یک روز", rewardCoins: 10, rewardXp: 15, catAch: true, test: function (c) { return c.anyFullDay; } }
];

function badgeContext() {
  var c = { total: totalDoneCount(), maxStreak: 0, anyRebound: false, totalPomos: 0, anyGoalDone: false, anyJournal: false, anyLetter: state.letters.length > 0, anyChallengeDone: false, anyGratitude: false, moodsCount: Object.keys(state.moods).length };
  for (var i = 0; i < state.tasks.length; i++) {
    if (state.tasks[i].rep !== true) continue;
    var info = streakInfo(state.tasks[i].id, state.tasks[i]);
    if (info.n > c.maxStreak) c.maxStreak = info.n;
    if (info.forgave && info.n >= 2) c.anyRebound = true;
  }
  for (var pk in state.pomos) c.totalPomos += state.pomos[pk];
  for (var g = 0; g < state.goals.length; g++) {
    var goal = state.goals[g];
    var task = null;
    for (var ti = 0; ti < state.tasks.length; ti++) if (state.tasks[ti].id === goal.taskId) task = state.tasks[ti];
    if (task && weekTicksFor(task.id) >= goal.target) { c.anyGoalDone = true; break; }
  }
  for (var jk in state.journals) {
    var inner = state.journals[jk];
    for (var jk2 in inner) { if (inner[jk2]) { c.anyJournal = true; break; } }
    if (c.anyJournal) break;
  }
  for (var ch = 0; ch < state.challenges.length; ch++) {
    if (challengeDoneCount(state.challenges[ch]) >= 30) { c.anyChallengeDone = true; break; }
  }
  for (var gk in state.gratitude) { if (state.gratitude[gk] && state.gratitude[gk].length) { c.anyGratitude = true; break; } }
  // فیلدهای ارتقا
  c.xpTotal = state.xp || 0;
  c.catLevel = state.cat ? catLevel(state.cat) : 1;
  c.catCareBest = (state.catCare && state.catCare.best) || 0;
  c.catMissionsDone = (state.cat && state.cat.missionsDone) || 0;
  c.catShopOwned = state.cat ? ((state.cat.toys || []).length + (state.cat.clothes || []).length + (state.cat.decor || []).length) : 0;
  c.anyFullDay = !!state.fullDayAwarded || !!(state.cat && state.cat.levelDay);
  c.sportTicks = (state.counters && state.counters.sport) || 0;
  c.mindWins = 0;
  if (state.games && state.games.wins) { for (var wj in state.games.wins) c.mindWins += state.games.wins[wj]; }
  c.bookMin = 0;
    for (var bmk in (state.trackers.book || {})) c.bookMin += state.trackers.book[bmk];
  // پیگیرهای دلخواه: چندتا ساخته + مجموع روزهای ثبت‌شده
  c.customCount = 0;
  c.customDays = 0;
  if (Array.isArray(state.trackerDefs)) {
    for (var cd = 0; cd < state.trackerDefs.length; cd++) {
      if (state.trackerDefs[cd] && state.trackerDefs[cd].id && state.trackerDefs[cd].id.charAt(0) === "c") c.customCount++;
    }
  }
  for (var ctk in state.trackers) {
    if (Object.prototype.hasOwnProperty.call(state.trackers, ctk) && ctk.charAt(0) === "c") {
      c.customDays += Object.keys(state.trackers[ctk] || {}).length;
    }
  }
  c.weeklyChamp = false;
  var meW = weekTotalTicks();
  if (state.friends.length >= 1 && state.privacy.share !== false) {
    c.weeklyChamp = true;
    for (var fw = 0; fw < state.friends.length; fw++) { if (state.friends[fw].w >= meW) { c.weeklyChamp = false; break; } }
  }
  if (liveData && liveData.members) {
    for (var lmk in liveData.members) {
      var lmv = liveData.members[lmk];
      if (lmk !== social.myId && lmv && typeof lmv.w === "number" && lmv.w >= meW) c.weeklyChamp = false;
    }
  }
  // بلندترین رگبار تیک‌دار (روزهای متوالی با حداقل یک تیک)
  var runKeys = Object.keys(state.history).sort();
  c.maxRunDays = 0; var curRun = 0; var prevTime = null;
  for (var rk = 0; rk < runKeys.length; rk++) {
    if (!Object.keys(state.history[runKeys[rk]] || {}).length) continue;
    var p = runKeys[rk].split("-");
    var thisTime = new Date(+p[0], +p[1] - 1, +p[2], 12).getTime();
    curRun = (prevTime !== null && Math.round((thisTime - prevTime) / 86400000) === 1) ? curRun + 1 : 1;
    if (curRun > c.maxRunDays) c.maxRunDays = curRun;
    prevTime = thisTime;
  }
  return c;
}

function renderBadges(opts) {
  opts = opts || {};
  var grid = $("badgeGrid");
  var ctx = badgeContext();
  var newly = [];
  for (var i = 0; i < BADGES.length; i++) {
    var b = BADGES[i];
    if (!state.badges[b.id] && b.test(ctx)) { state.badges[b.id] = todayKey(); newly.push(b); }
  }
  if (newly.length) {
    if (!opts.silent) {
      for (var ni = 0; ni < newly.length; ni++) {
        var nb = newly[ni];
        if (nb.rewardCoins) addCoins(nb.rewardCoins, "دستاورد: " + nb.name, true);
        if (nb.rewardXp) addXp(nb.rewardXp, "دستاورد: " + nb.name, { quiet: true });
      }
      badgeBlast(newly);
      if (newly.length === 1) cloudFeedPost("نشان «" + newly[0].name + "» را گرفت " + newly[0].icon + "🏅");
      else cloudFeedPost(toFa(newly.length) + " نشان جدید گرفت 🎉");
    }
    saveState();
  }
  if (!grid) return;
  $("badgeCount").textContent = toFa(Object.keys(state.badges).length) + " از " + toFa(BADGES.length);
  grid.textContent = "";
  for (var bi = 0; bi < BADGES.length; bi++) {
    var bd = BADGES[bi];
    var cell = document.createElement("div");
    cell.className = "badge-cell " + (state.badges[bd.id] ? "unlocked" : "locked");
    var ic = document.createElement("div");
    ic.className = "bi";
    ic.textContent = bd.icon;
    var nm = document.createElement("div");
    nm.className = "bn";
    nm.textContent = state.badges[bd.id] ? bd.name : "🔒";
    var hh = document.createElement("div");
    hh.className = "bh";
    hh.textContent = bd.hint + (bd.rewardCoins ? " (+" + toFa(bd.rewardCoins) + " سکه)" : "");
    cell.appendChild(ic);
    cell.appendChild(nm);
    cell.appendChild(hh);
    grid.appendChild(cell);
  }
}

/* ==================# 🏁 چالش دوستانه #================== */

// مجموع تیک‌های این هفته (همه‌ی کارها)
function weekTotalTicks() {
  var ws = weekStartKey();
  var n = 0;
  for (var i = 0; ; i++) {
    var key = keyDaysAgo(i);
    if (key < ws) break;
    var h = state.history[key];
    if (h) for (var id in h) if (h[id] === true) n++;
  }
  return n;
}

function maxStreakAll() {
  var m = 0;
  for (var i = 0; i < state.tasks.length; i++) {
    if (state.tasks[i].rep !== true) continue;
    var st = taskStreak(state.tasks[i].id, state.tasks[i]);
    if (st > m) m = st;
  }
  return m;
}

function bestChallengeDone() {
  var m = 0;
  for (var i = 0; i < state.challenges.length; i++) {
    var c = challengeDoneCount(state.challenges[i]);
    if (c > m) m = c;
  }
  return m;
}

function friendCode() {
  var me = { n: (state.myName || "من").slice(0, 30), w: weekTotalTicks(), s: maxStreakAll(), c: bestChallengeDone(), t: todayKey() };
  return "FR1:" + btoa(unescape(encodeURIComponent(JSON.stringify(me))));
}

function parseFriendCode(code) {
  try {
    code = (code || "").trim();
    if (code.indexOf("FR1:") !== 0 || code.length > 400) return null;
    var obj = JSON.parse(decodeURIComponent(escape(atob(code.slice(4)))));
    if (!obj || typeof obj.n !== "string" || !obj.n.trim()) return null;
    var w = parseInt(obj.w, 10), s = parseInt(obj.s, 10), c = parseInt(obj.c, 10);
    if (isNaN(w) || w < 0 || w > 9999 || isNaN(s) || s < 0 || s > 999 || isNaN(c) || c < 0 || c > 30) return null;
    return { n: obj.n.trim().slice(0, 30), w: w, s: s, c: c, t: (typeof obj.t === "string" && /^\d{4}-\d{2}-\d{2}$/.test(obj.t)) ? obj.t : null };
  } catch (e) { return null; }
}

function copyText(txt) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () { showToast("کد کپی شد 📤 بفرستش برای دوستات!"); }, function () { showToast("کپی نشد — دستی انتخاب و کپی کن"); });
      return;
    }
  } catch (e) {}
  try {
    var ta = document.createElement("textarea");
    ta.value = txt;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
    showToast("کد کپی شد 📤 بفرستش برای دوستات!");
  } catch (e) {
    showToast("کپی نشد — دستی انتخاب و کپی کن");
  }
}

function renderFriends() {
  var list = $("friendList");
  if (!list) return;
  list.textContent = "";

  // ردیف من (زنده)
  var meW = weekTotalTicks(), meS = maxStreakAll();
  var all = [{ me: true, n: state.myName || "من", w: meW, s: meS }];
  for (var i = 0; i < state.friends.length; i++) all.push(state.friends[i]);
  all.sort(function (a, b) { return b.w - a.w; });

  var medals = ["🥇", "🥈", "🥉"];
  for (var r = 0; r < all.length; r++) {
    var f = all[r];
    var row = document.createElement("div");
    row.className = "friend-row" + (f.me ? " me" : "");

    var rank = document.createElement("span");
    rank.className = "friend-rank";
    rank.textContent = medals[r] || toFa(r + 1);

    var name = document.createElement("span");
    name.className = "friend-name";
    name.textContent = f.n + (f.me ? " (تو)" : "");

    var score = document.createElement("span");
    score.className = "friend-score";
    score.textContent = toFa(f.w) + " امتیاز";

    row.appendChild(rank);
    row.appendChild(name);
    row.appendChild(score);
    if (f.s > 0) {
      var extra = document.createElement("span");
      extra.className = "friend-extra";
      extra.textContent = "🔥 " + toFa(f.s);
      row.appendChild(extra);
    }
    if (!f.me) {
      var del = document.createElement("button");
      del.className = "task-delete";
      del.type = "button";
      del.title = "حذف دوست";
      del.textContent = "🗑️";
      del.addEventListener("click", function (fid) { return function () {
        state.friends = state.friends.filter(function (x) { return x.id !== fid; });
        saveState(); markDirty(); renderAll(); showToast("دوست پاک شد 🗑️");
      }; }(f.id));
      row.appendChild(del);
    }
    list.appendChild(row);
  }
  if (state.friends.length === 0) {
    var e = document.createElement("div");
    e.className = "empty-msg";
    e.textContent = "هنوز کسی نیست! «📤 کد رقابت من» رو بزن و توی گروه دوستات بفرست 🏁";
    list.appendChild(e);
  }
}

$("friendMyCode").addEventListener("click", function () {
  if (!state.myName) {
    var nm = window.prompt("اسمت چی باشه تو جدول رقابت؟", "");
    if (nm === null) return;
    state.myName = (nm || "").trim().slice(0, 30) || "من";
    saveState();
  }
  copyText(friendCode());
  renderAll();
});

$("friendAdd").addEventListener("click", function () {
  var code = window.prompt("کد رقابت دوستت رو اینجا بچسبون (با FR1: شروع می‌شه):", "");
  if (code === null) return;
  var f = parseFriendCode(code);
  if (!f) { showToast("کد معتبر نیست ❌"); return; }
  var id = Date.now();
  while (state.friends.some(function (x) { return x.id === id; })) id += 1;
  state.friends.push({ id: id, n: f.n, w: f.w, s: f.s, c: f.c, t: f.t });
  saveState();
  markDirty();
  renderAll();
  showToast(f.n + " به رقابت اضافه شد 🏁");
});

/* ==================# 🌐 چالش مشترک لایو (سینک زنده) #================== */

// تنظیمات اجتماعی جدا از داده‌ی شخصی؛ در حافظه‌ی محلی نگه داشته می‌شود
var SOCIAL_KEY = "dailyTasksApp_social";

// دیتابیس پیش‌فرض چالش مشترک لایو (ساخته‌شده توسط مهندس رسول شیرازی)
var LIVE_DB_URL = "https://karhaye-roozane-default-rtdb.firebaseio.com";

function loadSocial() {
  var d = { dbUrl: LIVE_DB_URL, myName: "", myId: null, room: null };
  try {
    var raw = window.localStorage.getItem(SOCIAL_KEY);
    if (raw) {
      var o = JSON.parse(raw);
      if (o && typeof o === "object") {
        if (typeof o.myName === "string") d.myName = o.myName.slice(0, 30);
        if (typeof o.myId === "string" && /^[A-Za-z0-9]{6,40}$/.test(o.myId)) d.myId = o.myId;
        if (o.room && typeof o.room === "object" && typeof o.room.code === "string" && /^[A-Z0-9]{6}$/.test(o.room.code)) d.room = { code: o.room.code, t: typeof o.room.t === "string" ? o.room.t.slice(0, 60) : "" };
      }
    }
  } catch (e) {}
  if (!d.myId) d.myId = "m" + Math.random().toString(36).slice(2, 10);
  return d;
}

var social = loadSocial();

function saveSocial() {
  try { window.localStorage.setItem(SOCIAL_KEY, JSON.stringify(social)); } catch (e) {}
}

var liveData = null;
var liveLastOk = null;
var liveTimer = null;

function liveRoot() {
  var base = (window.KR_CF_LIVE_URL && /^https:\/\/karhaye-roozane-default-rtdb\.firebaseio\.com\/?$/.test(social.dbUrl))
    ? window.KR_CF_LIVE_URL
    : social.dbUrl;
  return base.replace(/\/+$/, "");
}

function liveBase() {
  return liveRoot() + "/rooms/" + social.room.code;
}

// اگر دیتابیس پیش‌فرض باشد و کاربر وارد شده باشد، توکن احراز هویت را هم می‌فرستیم
var liveTokenCache = { uid: null, token: null, exp: 0 };
function liveAuthToken() {
  try {
    if (typeof CLOUD === "undefined" || !CLOUD.auth || !CLOUD.auth.currentUser) return Promise.resolve(null);
    if (!window.KR_CF_LIVE_URL && !/^https:\/\/karhaye-roozane-default-rtdb\.firebaseio\.com\/?$/.test(social.dbUrl)) return Promise.resolve(null);
    var u = CLOUD.auth.currentUser;
    if (liveTokenCache.uid === u.uid && liveTokenCache.token && Date.now() < liveTokenCache.exp) return Promise.resolve(liveTokenCache.token);
    return u.getIdToken().then(function (t) {
      liveTokenCache = { uid: u.uid, token: t, exp: Date.now() + 30 * 60000 };
      return t;
    }).catch(function () { return null; });
  } catch (e) { return Promise.resolve(null); }
}

function liveFetch(url, opts) {
  return liveAuthToken().then(function (tok) {
    if (window.KR_CF_LIVE_URL && url.indexOf(window.KR_CF_LIVE_URL) === 0) {
      var o = Object.assign({}, opts || {});
      o.headers = Object.assign({}, o.headers || {});
      if (tok) o.headers["Authorization"] = "Bearer " + tok;
      return fetch(url, o);
    }
    if (tok && url.indexOf("auth=") === -1) {
      url += (url.indexOf("?") === -1 ? "?" : "&") + "auth=" + encodeURIComponent(tok);
    }
    return fetch(url, opts);
  });
}

function liveStopPolling() {
  if (liveTimer) { clearInterval(liveTimer); liveTimer = null; }
}

function liveStartPolling() {
  if (liveTimer) return;
  liveTimer = setInterval(livePoll, 15000);
  livePoll();
}

function liveEnsureId() {
  var u = (typeof CLOUD !== "undefined" && CLOUD.auth && CLOUD.auth.currentUser) ? CLOUD.auth.currentUser : null;
  if (u && social.myId !== u.uid) { social.myId = u.uid; saveSocial(); }
  return !!u;
}

function livePoll() {
  if (!social.room || !social.dbUrl) { liveStopPolling(); return; }
  if (!liveEnsureId()) { liveDot(false); return; }
  var me = { n: social.myName || "من", w: weekTotalTicks(), s: maxStreakAll(), u: Date.now() };
  // امنیت RTDB: فقط عضو خودم را می‌نویسم، بعد عنوان و اعضا را جدا می‌خوانم
  liveFetch(liveBase() + "/members/" + social.myId + ".json", { method: "PUT", body: JSON.stringify(me) })
    .then(function (r) { if (!r.ok) throw new Error("w" + r.status); return Promise.all([liveFetch(liveBase() + "/t.json"), liveFetch(liveBase() + "/members.json")]); })
    .then(function (rs) {
      if (!rs[0].ok || !rs[1].ok) throw new Error("r" + (rs[0].ok ? rs[1].status : rs[0].status));
      return Promise.all([rs[0].json(), rs[1].json()]);
    })
    .then(function (parts) {
      var goal = parts[0], mem = parts[1];
      if (!goal) {
        social.room = null;
        saveSocial();
        liveStopPolling();
        renderAll();
        showToast("اتاق موجود نیست — شاید حذف شده باشد");
        return;
      }
      social.room.t = String(goal).slice(0, 60);
      liveData = { t: goal, members: (mem && typeof mem === "object") ? mem : {} };
      liveLastOk = Date.now();
      liveDot(true);
      renderLive();
    })
    .catch(function () {
      liveDot(false);
    });
}

function liveDot(ok) {
  var d = $("liveDot");
  if (!d) return;
  d.style.display = "inline";
  d.textContent = ok ? "🟢" : "🔴";
  d.title = ok ? ("آخرین همگام‌سازی: " + new Date(liveLastOk).toLocaleTimeString("fa-IR")) : "اتصال برقرار نشد — دوباره تلاش می‌کنیم";
}

function liveAskName() {
  if (social.myName) return true;
  var nm = window.prompt("اسمت چی باشه توی چالش مشترک؟", "");
  if (nm === null) return false;
  social.myName = (nm || "").trim().slice(0, 30) || "من";
  saveSocial();
  return true;
}

function renderLive() {
  var setup = $("liveSetup"), main = $("liveMain");
  if (!setup) return;
  setup.textContent = "";
  main.textContent = "";

  if (!social.room) {
    var btns = document.createElement("div");
    btns.className = "live-btns";
    var b1 = document.createElement("button");
    b1.type = "button";
    b1.className = "footer-btn";
    b1.textContent = "🆕 ساخت اتاق رقابت";
    b1.addEventListener("click", function () {
      if (!liveEnsureId()) { showToast("اول چند لحظه صبر کن تا اتصال امن برقرار شود ☁️"); return; }
      if (!liveAskName()) return;
      var goal = window.prompt("هدف مشترک چی باشه؟ (مثلاً: چالش ورزش)", "چالش ورزش");
      if (goal === null) return;
      goal = (goal || "").trim().slice(0, 60) || "چالش مشترک";
      var chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      var code = "";
      for (var i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
      var url = liveRoot() + "/rooms/" + code;
      liveFetch(url + "/t.json").then(function (r) { return r.json(); }).then(function (exists) {
        if (exists) { showToast("کد تصادفی تکراری شد — دوباره امتحان کن"); return; }
        return liveFetch(url + ".json", { method: "PUT", body: JSON.stringify({ t: goal, c: Date.now(), o: CLOUD.uid }) }).then(function (r) {
          if (!r.ok) throw new Error("c");
          social.room = { code: code, t: goal };
          saveSocial();
          liveStartPolling();
          renderAll();
          copyText("کد اتاق: " + code + "\nبرنامه: " + appBaseUrl());
        });
      }).catch(function () { showToast("ساخت اتاق ناموفق — اینترنت را چک کن ❌"); });
    });
    var b2 = document.createElement("button");
    b2.type = "button";
    b2.className = "footer-btn";
    b2.textContent = "🔑 ورود با کد اتاق";
    b2.addEventListener("click", function () {
      if (!liveEnsureId()) { showToast("اول چند لحظه صبر کن تا اتصال امن برقرار شود ☁️"); return; }
      if (!liveAskName()) return;
      var code = (window.prompt("کد ۶ حرفی اتاق را وارد کن:", "") || "").trim().toUpperCase();
      if (!/^[A-Z0-9]{6}$/.test(code)) { showToast("کد باید ۶ حرف/عدد باشد"); return; }
      var url = liveRoot() + "/rooms/" + code + "/t.json";
      liveFetch(url).then(function (r) { return r.json(); }).then(function (data) {
        if (!data) { showToast("چنین اتاقی پیدا نشد ❌"); return; }
        social.room = { code: code, t: String(data).slice(0, 60) };
        saveSocial();
        liveStartPolling();
        renderAll();
        showToast("به «" + social.room.t + "» وصل شدی! 🌐");
      }).catch(function () { showToast("اتصال ناموفق — اینترنت را چک کن ❌"); });
    });
    btns.appendChild(b1);
    btns.appendChild(b2);
    main.appendChild(btns);
    return;
  }

  // ===== داخل اتاق =====
  var titleRow = document.createElement("div");
  titleRow.className = "live-title-row";
  var goal = document.createElement("span");
  goal.className = "live-goal";
  goal.textContent = "🎯 " + social.room.t;
  var edit = document.createElement("button");
  edit.type = "button";
  edit.className = "live-edit";
  edit.title = "تغییر هدف مشترک";
  edit.textContent = "✏️";
  edit.addEventListener("click", function () {
    var nt = window.prompt("هدف مشترک جدید:", social.room.t);
    if (nt === null) return;
    nt = (nt || "").trim().slice(0, 60);
    if (!nt) return;
    social.room.t = nt;
    saveSocial();
    liveFetch(liveBase() + "/t.json", { method: "PUT", body: JSON.stringify(nt) }).catch(function () {});
    renderAll();
  });
  titleRow.appendChild(goal);
  titleRow.appendChild(edit);
  main.appendChild(titleRow);

  var sync = document.createElement("div");
  sync.className = "live-sync";
  sync.textContent = liveLastOk ? ("🔄 آخرین به‌روزرسانی: " + new Date(liveLastOk).toLocaleTimeString("fa-IR") + " (هر ۱۵ ثانیه)") : "در حال همگام‌سازی…";
  main.appendChild(sync);

  var list = document.createElement("div");
  list.style.marginTop = "8px";
  var members = [];
  if (liveData && liveData.members && typeof liveData.members === "object") {
    for (var mk in liveData.members) {
      var mv = liveData.members[mk];
      if (mv && typeof mv.n === "string" && typeof mv.w === "number" && mv.w >= 0) {
        members.push({ id: mk, n: String(mv.n).slice(0, 30), w: mv.w, s: (typeof mv.s === "number" ? mv.s : 0), u: (typeof mv.u === "number" ? mv.u : 0) });
      }
    }
  }
  // من همیشه حاضر است (حتی قبل از اولین سینک)
  if (!members.some(function (m) { return m.id === social.myId; })) {
    members.push({ id: social.myId, n: social.myName || "من", w: weekTotalTicks(), s: maxStreakAll(), u: Date.now() });
  }
  members.sort(function (a, b) { return b.w - a.w; });

  var medals = ["🥇", "🥈", "🥉"];
  var now = Date.now();
  for (var i = 0; i < members.length; i++) {
    var m = members[i];
    var row = document.createElement("div");
    row.className = "friend-row" + (m.id === social.myId ? " me" : "") + (m.u && (now - m.u) > 10 * 60000 ? " offline" : "");
    var rank = document.createElement("span");
    rank.className = "friend-rank";
    rank.textContent = medals[i] || toFa(i + 1);
    var name = document.createElement("span");
    name.className = "friend-name";
    name.textContent = m.n + (m.id === social.myId ? " (تو)" : "");
    var score = document.createElement("span");
    score.className = "friend-score";
    score.textContent = toFa(m.w) + " امتیاز";
    row.appendChild(rank);
    row.appendChild(name);
    row.appendChild(score);
    if (m.s > 0) {
      var ex = document.createElement("span");
      ex.className = "friend-extra";
      ex.textContent = "🔥 " + toFa(m.s);
      row.appendChild(ex);
    }
    list.appendChild(row);
  }
  main.appendChild(list);

  var btns2 = document.createElement("div");
  btns2.className = "live-btns";
  var bc = document.createElement("button");
  bc.type = "button";
  bc.className = "footer-btn";
  bc.textContent = "📤 کد اتاق: " + social.room.code;
  bc.addEventListener("click", function () {
    copyText("کد اتاق: " + social.room.code + "\nبرنامه: " + appBaseUrl() + "\nهدف مشترک: " + social.room.t);
  });
  var bl = document.createElement("button");
  bl.type = "button";
  bl.className = "footer-btn";
  bl.textContent = "🚪 خروج از اتاق";
  bl.addEventListener("click", function () {
    if (!window.confirm("از اتاق خارج می‌شوی؟ امتیازت از جدول حذف می‌شود.")) return;
    liveFetch(liveBase() + "/members/" + social.myId + ".json", { method: "DELETE" }).catch(function () {});
    social.room = null;
    saveSocial();
    liveStopPolling();
    liveData = null;
    renderAll();
    showToast("از اتاق خارج شدی 🚪");
  });
  btns2.appendChild(bc);
  btns2.appendChild(bl);
  main.appendChild(btns2);
}

/* ==================# ⚡ XP، سکه و سطح #================== */

function lvlOf(xp) { return Math.max(1, Math.floor(Math.sqrt((xp || 0) / 30)) + 1); }
function lvlFloorXp(l) { var l2 = l - 1; return l2 * l2 * 30; }

var COIN_ICON = '<span class="gold-coin" aria-hidden="true"></span>';
var TASK_COIN_DAILY_CAP = 30;
// اقتصاد شفاف v4: بدون ضریب مخفی افزایش قیمت یا پاداش
function catCoinMultiplier() { return 1; }
function catScaledCoins(n) {
  return Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.round(Number(n) || 0)));
}
function taskCoinBudget() {
  var day = todayKey();
  if (state.taskCoinDay !== day) {
    state.taskCoinDay = day;
    state.taskCoinsEarned = 0;
    scheduleSave();
  }
  if (typeof state.taskCoinsEarned !== "number" || !isFinite(state.taskCoinsEarned) || state.taskCoinsEarned < 0) state.taskCoinsEarned = 0;
  var cap = catScaledCoins(TASK_COIN_DAILY_CAP);
  state.taskCoinsEarned = Math.min(cap, Math.round(state.taskCoinsEarned));
  return { day: day, earned: state.taskCoinsEarned, cap: cap, remaining: Math.max(0, cap - state.taskCoinsEarned) };
}
function addTaskCoins(n, why) {
  var budget = taskCoinBudget();
  var wanted = catScaledCoins(n);
  var allowed = Math.min(wanted, budget.remaining);
  if (allowed > 0) {
    state.taskCoinsEarned += allowed;
    addCoins(allowed, why, true);
  }
  return { wanted: wanted, allowed: allowed, cap: budget.cap, earned: state.taskCoinsEarned, remaining: Math.max(0, budget.cap - state.taskCoinsEarned) };
}

function floatFx(txt, atEl, cls) {
  var f = document.createElement("div");
  f.className = "float-fx " + (cls || "");
  f.textContent = txt;
  var x = window.innerWidth / 2, y = 120;
  if (atEl && atEl.getBoundingClientRect) {
    var r = atEl.getBoundingClientRect();
    x = r.left + r.width / 2; y = r.top + 10;
  }
  f.style.left = Math.max(10, x - 30) + "px";
  f.style.top = y + "px";
  document.body.appendChild(f);
  setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 1500);
}

function logTx(cur, n, why, bal) {
  if (!state || !n) return;
  if (!Array.isArray(state.ledger)) state.ledger = [];
  var entry = {
    id: "tx" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    t: Date.now(),
    cur: cur,
    amt: Math.round(n),
    why: String(why || "").slice(0, 60),
    uid: (typeof CLOUD === "object" && CLOUD && CLOUD.uid) ? CLOUD.uid : "local",
    ok: true
  };
  if (typeof bal === "number" && isFinite(bal)) entry.bal = Math.round(bal);
  state.ledger.push(entry);
  if (state.ledger.length > 200) state.ledger.splice(0, state.ledger.length - 200);
}

function addXp(n, why, opts) {
  if (!n) return;
  opts = opts || {};
  if (typeof state.lvlBonusMax !== "number" || !isFinite(state.lvlBonusMax)) state.lvlBonusMax = lvlOf(state.xp || 0);
  var before = lvlOf(state.xp || 0);
  state.xp = Math.max(0, (state.xp || 0) + n); // XP هرگز منفی نمی‌شود
  logTx("xp", n, why, state.xp);
  var after = lvlOf(state.xp);
  if (after > before) {
    // پاداش هر سطح فقط یک‌بار: پایین‌آمدن XP (لغو تیک/کاهش پیگیر) و برگشتن دوباره، پاداش تکراری نمی‌سازد
    var maxAw = state.lvlBonusMax;
    if (after > maxAw) {
      state.lvlBonusMax = after;
      if (!opts.quiet) showToast("⬆️ سطح حساب " + toFa(after) + " شدی! +" + toFa(after * 5) + " سکه 🎉");
      addCoins(after * 5, "پاداش سطح " + toFa(after) + " حساب", true);
      haptic([30, 60, 30]);
      cloudFeedPost("به سطح " + toFa(after) + " رسید ⬆️⚡");
    }
  }
  scheduleSave();
  renderXpBits();
  checkBadges();
  cloudPushSoon();
}

// بررسی باز شدن نشان‌ها (منطق داخل renderBadges است)
function checkBadges() { if (state && state.badges) renderBadges(); }

function addCoins(n, why, exact) {
  if (!n) return;
  if (n > 0 && exact !== true) n = catScaledCoins(n);
  state.coins = Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, (state.coins || 0) + n));
  logTx("coins", n, why, state.coins);
  scheduleSave();
  if (n > 0) {
    var f = document.createElement("div");
    f.className = "float-fx";
    f.innerHTML = COIN_ICON + " +" + toFa(n);
    var x = window.innerWidth / 2, y = 120;
    var w = $("globalCoinsLbl");
    if (w && w.getBoundingClientRect) { var r = w.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + 10; }
    f.style.left = Math.max(10, x - 30) + "px"; f.style.top = y + "px";
    document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 1500);
  }
  renderXpBits();
  if (state.cat && $("catActions")) renderCat();
}

var ledgerFilter = "all";
function renderLedger(filter) {
  if (filter) ledgerFilter = filter;
  var list = $("ledgerList");
  if (!list) return;
  var filtWrap = $("ledgerFilters");
  if (filtWrap) {
    var fbs = filtWrap.querySelectorAll("button");
    for (var fi = 0; fi < fbs.length; fi++) {
      fbs[fi].className = "chip" + (fbs[fi].dataset.lf === ledgerFilter ? " active" : "");
    }
  }
  list.textContent = "";
  var all = Array.isArray(state.ledger) ? state.ledger.slice().reverse() : [];
  var items = all.filter(function (tx) {
    if (!tx) return false;
    if (ledgerFilter === "coin_in") return tx.cur === "coins" && tx.amt > 0;
    if (ledgerFilter === "coin_out") return tx.cur === "coins" && tx.amt < 0;
    if (ledgerFilter === "xp") return tx.cur === "xp" || tx.cur === "catXp";
    return true;
  }).slice(0, 60);
  if (!items.length) {
    var em = document.createElement("div");
    em.className = "plan-empty";
    em.textContent = "هنوز تراکنشی در این دسته ثبت نشده است.";
    list.appendChild(em);
    return;
  }
  for (var i = 0; i < items.length; i++) {
    var tx = items[i];
    var row = document.createElement("div");
    row.className = "ledger-row";
    var ico = document.createElement("div");
    ico.className = "ledger-ico";
    ico.textContent = tx.cur === "coins" ? (tx.amt >= 0 ? "🪙" : "🛒") : (tx.cur === "catXp" ? "🐱" : "⚡");
    var main = document.createElement("div");
    main.className = "ledger-main";
    var why = document.createElement("div");
    why.className = "ledger-why";
    why.textContent = tx.why || (tx.cur === "coins" ? "تراکنش سکه" : tx.cur === "catXp" ? "رشد گربه" : "تجربه حساب");
    var meta = document.createElement("div");
    meta.className = "ledger-meta";
    var whenTxt = "";
    try {
      var dObj = new Date(tx.t);
      whenTxt = faDate(dateKey(dObj)) + " · " + dObj.toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" });
    } catch (e) {}
    var balTxt = typeof tx.bal === "number" ? (" · موجودی: " + toFa(tx.bal) + (tx.cur === "coins" ? " سکه" : " XP")) : "";
    meta.textContent = whenTxt + balTxt;
    main.appendChild(why);
    main.appendChild(meta);
    var amt = document.createElement("span");
    var sign = tx.amt >= 0 ? "+" : "−";
    var unit = tx.cur === "coins" ? " سکه" : (tx.cur === "catXp" ? " XP گربه" : " XP");
    amt.className = "ledger-amt " + (tx.cur === "coins" ? (tx.amt >= 0 ? "pos" : "neg") : (tx.cur === "catXp" ? "catxp" : "xp"));
    amt.textContent = sign + toFa(Math.abs(tx.amt)) + unit;
    row.appendChild(ico);
    row.appendChild(main);
    row.appendChild(amt);
    list.appendChild(row);
  }
}

function renderXpBits() {
  var xpNow = state.xp || 0;
  var lvl = lvlOf(xpNow);
  var floor = lvlFloorXp(lvl), next = lvlFloorXp(lvl + 1);
  var curInLvl = Math.max(0, xpNow - floor);
  var needInLvl = Math.max(1, next - floor);
  var remainXp = Math.max(0, next - xpNow);
  var pct = Math.max(0, Math.min(100, Math.round((curInLvl / needInLvl) * 100)));
  var f1 = $("xpFill"), f2 = $("pfXpFill");
  if (f1) { f1.style.width = pct + "%"; $("xpLbl").textContent = toFa(xpNow) + " XP"; $("xpLvlLbl").textContent = toFa(lvl); }
  if (f2) { f2.style.width = pct + "%"; $("pfXpLbl").textContent = toFa(xpNow) + " XP"; $("pfLvl").textContent = toFa(lvl); }
  var det = $("pfXpDetail");
  if (det) det.textContent = toFa(curInLvl) + " از " + toFa(needInLvl) + " XP در سطح " + toFa(lvl) + " (" + toFa(pct) + "٪) · " + toFa(remainXp) + " XP تا سطح " + toFa(lvl + 1);
  var c0 = $("globalCoinsLbl"), c1 = $("coinsLbl"), c2 = $("pfCoinLbl"), c3 = $("catCoinsLbl");
  if (c0) c0.textContent = toFa(state.coins || 0);
  if (c1) c1.textContent = toFa(state.coins || 0);
  if (c2) c2.textContent = toFa(state.coins || 0);
  if (c3) c3.textContent = toFa(state.coins || 0);
  var budget = taskCoinBudget();
  var capPct = Math.min(100, Math.round((budget.earned / Math.max(1, budget.cap)) * 100));
  var capText = toFa(budget.earned) + " از " + toFa(budget.cap) + " سکه روزانه تیک کارها دریافت شده است";
  var walletHint = $("globalWalletHint"), capNote = $("taskCapNote"), capFill = $("taskCapFill"), capSub = $("taskCapSub");
  if (walletHint) walletHint.textContent = capText;
  if (capNote) {
    capNote.textContent = capText + (budget.remaining ? "" : " ✅");
    capNote.className = "task-cap-note" + (budget.remaining ? "" : " full");
  }
  if (capFill) capFill.style.width = capPct + "%";
  if (capSub) {
    capSub.textContent = budget.remaining
      ? "پاداش هر کار: +۵ XP حساب · +۴ XP گربه · +۲ سکه (مأموریت‌ها، بازی ذهن، پومودورو و تکمیل روز سقف جداگانه دارند)"
      : "سقف سکه کارها امروز پر شد؛ اما XP حساب، رشد گربه، مأموریت‌ها، پومودورو، بازی ذهن و تکمیل روز همچنان سکه و امتیاز می‌دهند!";
  }
  if ($("ledgerList") && state.tab === "profile") renderLedger();
}

function badgeBlast(newly) {
  var b = newly[0];
  var ov = document.createElement("div");
  ov.className = "badge-blast";
  var card = document.createElement("div");
  card.className = "bb-card";
  var ico = document.createElement("div"); ico.className = "bb-ico"; ico.textContent = b.icon;
  var nm = document.createElement("div"); nm.className = "bb-name"; nm.textContent = "نشان جدید: " + b.name;
  var sub = document.createElement("div"); sub.className = "bb-sub"; sub.textContent = b.hint + (newly.length > 1 ? " +" + toFa(newly.length - 1) + " نشان دیگر" : "");
  card.appendChild(ico); card.appendChild(nm); card.appendChild(sub);
  ov.appendChild(card);
  ov.addEventListener("click", function () { if (ov.parentNode) ov.parentNode.removeChild(ov); });
  document.body.appendChild(ov);
  haptic([40, 80, 40]);
  setTimeout(function () { if (ov.parentNode) ov.parentNode.removeChild(ov); }, 3200);
}

/* ==================# 🎁 رویدادهای واقعی → پاداش #================== */

var SPORT_RE = /ورزش|پیاده|دوی|تمرین|ژیم|باشگاه|بدن|کشتی|شنا|دوچرخه|یوگا/;

function onTickRewards(el, taskId, opts) {
  opts = opts || {};
  ensureCat();
  var beforeCoins = state.coins || 0, beforeXp = state.xp || 0, beforeCatXp = (state.cat && state.cat.xp) || 0;
  var stageBefore = catStage(state.cat);
  var task = null;
  for (var i = 0; i < state.tasks.length; i++) if (state.tasks[i].id === taskId) task = state.tasks[i];
  var isSport = task && SPORT_RE.test(task.title);
  if (isSport) { state.counters.sport = (state.counters.sport || 0) + 1; }
  addXp(5, "تیک کار: " + (task ? task.title.slice(0, 24) : "کار امروز"), { quiet: opts.quiet });
  addCatXp(4, "انجام کار", { quiet: opts.quiet });
  var tickReward = addTaskCoins(2, "تیک کار: " + (task ? task.title.slice(0, 24) : "کار امروز"));
  if (isSport && state.cat) { state.cat.e = Math.min(100, state.cat.e + 8); state.cat.j = Math.min(100, state.cat.j + 4); catMsg("ورزش کردی! انرژی گربه‌ات هم بالا رفت 💪"); }
  // پاداش ویژه‌ی تکمیل تمام کارهای روز (یک‌بار در روز — سکه ویژه خارج از سقف کارها + ۲۵ XP گربه)
  var dayKeyNow = todayKey();
  var presentToday = tasksPresentOn(dayKeyNow);
  var doneTodayMap = state.history[dayKeyNow] || {};
  var all = presentToday.length > 0;
  for (var t = 0; t < presentToday.length; t++) {
    if (!doneTodayMap[presentToday[t].id]) { all = false; break; }
  }
  var fullReward = null;
  var fullDay = false;
  if (all && state.fullDayAwarded !== dayKeyNow) {
    state.fullDayAwarded = dayKeyNow;
    fullDay = true;
    addCoins(10, "پاداش تکمیل همه‌ی کارهای امروز", true);
    fullReward = { wanted: 10, allowed: 10 };
    addXp(15, "تکمیل همه‌ی کارهای امروز", { quiet: opts.quiet });
    if (state.cat) { state.cat.h = Math.min(100, state.cat.h + 10); state.cat.j = Math.min(100, state.cat.j + 10); }
    catAwardDailyLevel(dayKeyNow, !!opts.quiet);
    if (!opts.quiet) showToast("🌟 همه‌ی کارهای امروز انجام شد! +۱۰ سکه، +۱۵ XP و +۲۵ XP رشد گربه");
    cloudFeedPost("همه‌ی کارهای امروزش را انجام داد 🌟✅");
  }
  try { checkStreakMilestone(); } catch (e) {}
  checkMissions();
  return {
    xp: Math.max(0, (state.xp || 0) - beforeXp),
    coins: Math.max(0, (state.coins || 0) - beforeCoins),
    catXp: Math.max(0, ((state.cat && state.cat.xp) || 0) - beforeCatXp),
    catEvolved: catStage(state.cat) > stageBefore,
    fullDay: fullDay,
    tick: tickReward,
    full: fullReward
  };
}

// نرخ پاداش هر پیگیر به‌ازای هر «گام» (واحد) — افزایش و کاهش دقیقاً هم‌نرخ
function trackerRate(id) {
  return { water: { x: 0, c: 1 }, book: { x: 2, c: 2 }, sport: { x: 3, c: 2 }, meditation: { x: 2, c: 1 }, food: { x: 0, c: 1 }, reading: { x: 2, c: 1 }, lang: { x: 1, c: 1 } }[id] || { x: 1, c: 1 };
}

function onTrackerChange(id, old, val, def) {
  var today = todayKey();
  if (!state.trkAward || typeof state.trkAward !== "object") state.trkAward = {};
  var tw = state.trkAward[today];
  if (!tw) { tw = {}; state.trkAward[today] = tw; }
  // 🧮 حسابداری واحدی: رکورد = { x: XP داده‌شده, c: سکه داده‌شده, u: واحدِ پاداش‌گرفته }
  // پاداش فقط به‌ازای «واحدهای تازه» و کسر فقط به‌ازای «واحدهای کم‌شده» — مقدار صفر هرگز کسر ندارد.
  var step = (def && def.step > 0) ? def.step : 1;
  var unitsNow = Math.max(0, Math.round(val / step));
  var rec = tw[id];
  if (!rec || typeof rec !== "object") {
    // نبودِ رکورد: از صفر شمارش می‌شود (پاداش کامل واحدهای تازه)؛ عددیِ قدیمی: بی‌طرف (بدون اعتبار قبلی)
    rec = { x: 0, c: 0, u: (typeof rec === "number" && isFinite(rec)) ? unitsNow : 0 };
  }
  var unitsGranted = Math.max(0, Math.round(rec.u || 0));
  var delta = unitsNow - unitsGranted;
  var rate = trackerRate(id);
  var dName = (trackerDefs().find(function (d) { return d.id === id; }) || {}).name || id;
  var floor = state.cat ? catStatFloor(state.cat) : 0;
  if (delta > 0) {
    var gx = Math.round(delta * rate.x), gc = Math.round(delta * rate.c);
    // سکه‌ی واقعیِ داده‌شده (بعد از ضریب گربه) ثبت می‌شود تا برگشت دقیقاً همان مقدار باشد
    var gcReal = gc > 0 ? catScaledCoins(gc) : 0;
    rec.x = Math.round((rec.x || 0) + gx);
    rec.c = Math.round((rec.c || 0) + gcReal);
    rec.u = unitsNow;
    tw[id] = rec;
    if (gx > 0) addXp(gx, dName);
    if (gcReal > 0) addCoins(gcReal, dName, true);
    addCatXp(delta * 2, "پیگیر: " + dName);
    if (id === "sport") state.counters.sport = (state.counters.sport || 0) + delta;
    if (state.cat) {
      if (id === "water") state.cat.e = Math.min(100, state.cat.e + 2 * delta);
      if (id === "book") state.cat.j = Math.min(100, state.cat.j + 2 * delta);
      if (id === "reading") state.cat.j = Math.min(100, state.cat.j + 2 * delta);
      if (id === "lang") state.cat.j = Math.min(100, state.cat.j + 2 * delta);
      if (id === "sport") { state.cat.e = Math.min(100, state.cat.e + 3 * delta); state.cat.j = Math.min(100, state.cat.j + 2 * delta); }
      if (id === "meditation") { state.cat.j = Math.min(100, state.cat.j + 2 * delta); state.cat.c = Math.min(100, state.cat.c + 2 * delta); }
      if (id === "food") state.cat.h = Math.min(100, state.cat.h + 2 * delta);
    }
  } else if (delta < 0) {
    var gone = -delta;
    // برگشت متناسب با سهم واحدهای کم‌شده از کل پاداشِ ثبت‌شده (دقیق و متقارن)
    var share = unitsGranted > 0 ? Math.min(1, gone / unitsGranted) : 1;
    var dx = Math.min(Math.round((rec.x || 0) * share), Math.max(0, rec.x || 0));
    var dc = Math.min(Math.round((rec.c || 0) * share), Math.max(0, rec.c || 0));
    rec.x = Math.max(0, (rec.x || 0) - dx);
    rec.c = Math.max(0, (rec.c || 0) - dc);
    rec.u = unitsNow;
    tw[id] = rec;
    if (dx > 0) addXp(-dx, "کاهش " + dName);
    if (dc > 0) addCoins(-dc, "کاهش " + dName);
    addCatXp(-(gone * 2), "کاهش " + dName, { quiet: true });
    if (id === "sport") state.counters.sport = Math.max(0, (state.counters.sport || 0) - gone);
    if (state.cat) {
      if (id === "water") state.cat.e = Math.max(floor, state.cat.e - 2 * gone);
      if (id === "book") state.cat.j = Math.max(floor, state.cat.j - 2 * gone);
      if (id === "reading") state.cat.j = Math.max(floor, state.cat.j - 2 * gone);
      if (id === "lang") state.cat.j = Math.max(floor, state.cat.j - 2 * gone);
      if (id === "sport") { state.cat.e = Math.max(floor, state.cat.e - 3 * gone); state.cat.j = Math.max(floor, state.cat.j - 2 * gone); }
      if (id === "meditation") { state.cat.j = Math.max(floor, state.cat.j - 2 * gone); state.cat.c = Math.max(floor, state.cat.c - 2 * gone); }
      if (id === "food") state.cat.h = Math.max(floor, state.cat.h - 2 * gone);
    }
    if (dx > 0 || dc > 0) showToast("پاداش کاهش «" + dName + "» برگشت گرفته شد ↩️ (" + toFa(dc) + " سکه، " + toFa(dx) + " XP)");
  }
  // delta === 0 → هیچ اتفاقی نمی‌افتد (مثلاً منفی زدن وقتی صفر است)
  checkMissions();
}

/* ==================# 🎲 مأموریت‌های روزانه #================== */

var MISSION_POOL = [
  { id: "tick2", icon: "✅", txt: "امروز ۲ کار تیک بزن", xp: 15, coins: 6, chk: function () { return doneCountToday() >= 2; } },
  { id: "tick4", icon: "⚡", txt: "امروز ۴ کار تیک بزن", xp: 25, coins: 10, chk: function () { return doneCountToday() >= 4; } },
  { id: "water8", icon: "💧", txt: "۸ لیوان آب بنوش", xp: 15, coins: 5, chk: function () { return tkVal("water") >= 8; } },
  { id: "book15", icon: "📖", txt: "۱۵ دقیقه کتاب بخوان", xp: 20, coins: 8, chk: function () { return tkVal("book") >= 15; } },
  { id: "sport20", icon: "🏃", txt: "۲۰ دقیقه ورزش کن", xp: 20, coins: 7, chk: function () { return tkVal("sport") >= 20; } },
  { id: "meditate10", icon: "🧘", txt: "۱۰ دقیقه مدیتیشن کن", xp: 16, coins: 6, chk: function () { return tkVal("meditation") >= 10; } },
  { id: "pomo1", icon: "🍅", txt: "یک پومودورو کامل کن", xp: 20, coins: 8, chk: function () { return (state.pomos[todayKey()] || 0) >= 1; } },
  { id: "mood", icon: "🌡️", txt: "حال امروزت را ثبت کن", xp: 8, coins: 3, chk: function () { return !!state.moods[todayKey()]; } },
  { id: "grat", icon: "🙏", txt: "شکرگزاری امشب را انجام بده", xp: 10, coins: 4, chk: function () { var g = state.gratitude[todayKey()]; return !!(g && g.length); } },
  { id: "game1", icon: "🧠", txt: "یک بازی از چالش ذهن حل کن", xp: 12, coins: 5, chk: function () { return gamesTodayCount() >= 1; } },
  { id: "game3", icon: "🎲", txt: "۳ بازی ذهن حل کن", xp: 22, coins: 9, chk: function () { return gamesTodayCount() >= 3; } },
  { id: "catcare", icon: "🐱", txt: "دو بار از گربه‌ات مراقبت کن", xp: 12, coins: 5, chk: function () { return state.cat && state.cat.careToday >= 2; } },
  { id: "catplay", icon: "🧶", txt: "با گربه‌ات بازی کن", xp: 10, coins: 4, chk: function () { return state.cat && state.cat.playedToday >= 1; } },
  { id: "nosoc", icon: "📵", txt: "۳۰ دقیقه دور از شبکه‌های اجتماعی باش", xp: 15, coins: 6, self: "soc" },
  { id: "skill30", icon: "🎯", txt: "۳۰ دقیقه روی یک مهارت جدید کار کن", xp: 18, coins: 7, self: "skill" }
];

function doneCountToday() {
  var h = state.history[todayKey()] || {};
  return Object.keys(h).length;
}

function gamesTodayCount() {
  return (state.games && state.games.winsToday === todayKey() && state.games.winsTodayN) || 0;
}

function hashStr(s) {
  var h = 5381;
  for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) & 0x7fffffff;
  return h;
}

function ensureMissions() {
  var today = todayKey();
  if (!state.missions || state.missions.d !== today || !state.missions.list || state.missions.list.length !== 3) {
    var seed = hashStr("mis-" + today);
    var pool = MISSION_POOL.slice();
    var picked = [];
    for (var i = 0; i < 3 && pool.length; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      picked.push(pool.splice(seed % pool.length, 1)[0].id);
    }
    state.missions = { d: today, list: picked, claimed: {}, soc: null, skill: null };
    saveState();
  }
}

function checkMissions() { renderMissions(); }

function renderMissions() {
  ensureMissions();
  var list = $("missionList");
  if (!list) return;
  $("missionDateLbl").textContent = "؛ تازه‌سازی هر شب";
  list.textContent = "";
  for (var i = 0; i < state.missions.list.length; i++) {
    var def = null;
    for (var p = 0; p < MISSION_POOL.length; p++) if (MISSION_POOL[p].id === state.missions.list[i]) def = MISSION_POOL[p];
    if (!def) continue;
    var claimed = state.missions.claimed[def.id] === true;
    var done = def.self ? (state.missions[def.self] === todayKey()) : def.chk();
    var row = document.createElement("div");
    row.className = "mis-row" + (done ? " done" : "");
    var ico = document.createElement("span"); ico.className = "mis-ico"; ico.textContent = def.icon;
    var txt = document.createElement("span"); txt.className = "mis-txt"; txt.textContent = def.txt;
    var rew = document.createElement("span"); rew.className = "mis-rew";
    rew.innerHTML = "+" + toFa(def.xp) + "XP " + COIN_ICON + toFa(catScaledCoins(def.coins));
    row.appendChild(ico); row.appendChild(txt); row.appendChild(rew);
    if (claimed) {
      var ok = document.createElement("span"); ok.className = "mis-rew"; ok.textContent = "✔ گرفتی";
      row.appendChild(ok);
    } else if (done && !def.self) {
      var btn = document.createElement("button"); btn.type = "button"; btn.className = "mis-btn"; btn.textContent = "🎁 جایزه";
      (function (d) {
        btn.addEventListener("click", function () {
          if (state.missions.claimed[d.id] === true) return;
          if (!d.chk()) { renderMissions(); return; }
          state.missions.claimed[d.id] = true;
          addXp(d.xp, "مأموریت: " + d.txt);
          addCatXp(8, "مأموریت روزانه");
          addCoins(d.coins, "مأموریت: " + d.txt, true);
          saveState();
          renderMissions();
          haptic(20);
        });
      })(def);
      row.appendChild(btn);
    } else if (def.self) {
      var sb = document.createElement("button"); sb.type = "button"; sb.className = "mis-self";
      sb.textContent = done ? "✔ انجامش دادی" : "✋ خودم انجام دادم";
      (function (d) {
        sb.addEventListener("click", function () {
          if (state.missions[d.self] === todayKey()) return;
          state.missions[d.self] = todayKey();
          addXp(d.xp, "مأموریت: " + d.txt);
          addCatXp(8, "مأموریت روزانه");
          addCoins(d.coins, "مأموریت: " + d.txt, true);
          saveState();
          renderMissions();
        });
      })(def);
      row.appendChild(sb);
    } else {
      var wait = document.createElement("span"); wait.className = "mis-rew"; wait.textContent = "…";
      row.appendChild(wait);
    }
    list.appendChild(row);
  }
  renderXpBits();
  renderLedger();
}

/* ==================# 🧠 چالش ذهن (۶ بازی) #================== */

var GAMES = [
  { id: "guess", icon: "🎯", name: "حدس عدد", desc: "۱ تا ۱۰۰" },
  { id: "seq", icon: "🔢", name: "دنباله اعداد", desc: "بعدی چیست؟" },
  { id: "mem", icon: "🃏", name: "حافظه", desc: "جفت‌های همسان" },
  { id: "sudoku", icon: "🔠", name: "سودوکو ۴×۴", desc: "۱ تا ۴" },
  { id: "riddle", icon: "🧩", name: "معمای روز", desc: "مشترک برای همه" },
  { id: "diff", icon: "🔍", name: "تفاوت‌یابی", desc: "۳ تفاوت پیدا کن" }
];

function gameEarn(gid, pts) {
  var today = todayKey();
  if (!state.games) state.games = { rec: {}, wins: {}, earned: {} };
  var capLeft = 60 - (state.games.earned[today] || 0);
  var real = Math.max(0, Math.min(pts, capLeft));
  state.games.earned[today] = (state.games.earned[today] || 0) + real;
  state.games.wins[gid] = (state.games.wins[gid] || 0) + 1;
  if (state.games.winsToday !== today) { state.games.winsToday = today; state.games.winsTodayN = 0; }
  state.games.winsTodayN = (state.games.winsTodayN || 0) + 1;
  // رکورد = امتیاز واقعی بازی (نه پاداشِ بریده‌شده با سقف روزانه)
  var recPts = Math.max(0, Math.min(999, Math.round(pts)));
  if (recPts > (state.games.rec[gid] || 0)) state.games.rec[gid] = recPts;
  if (real < pts) showToast(real > 0 ? "سقف پاداش روزانه‌ی بازی‌ها تقریباً پر شد؛ فقط " + toFa(real) + " امتیاز گرفتی" : "سقف پاداش روزانه‌ی بازی‌ها (۶۰) پر است؛ بازی برای سرگرمی ادامه دارد 🎮");
  addXp(real, "بازی ذهن");
  addCoins(real, "بازی ذهن", true);
  if (real > 0) addCatXp(Math.min(10, Math.max(4, Math.round(real * 0.6))), "بازی ذهن");
  saveState();
  renderMindMenu();
  return real;
}

function renderMindMenu() {
  var menu = $("mindMenu");
  if (!menu) return;
  menu.textContent = "";
  for (var i = 0; i < GAMES.length; i++) {
    var g = GAMES[i];
    var c = document.createElement("button");
    c.type = "button"; c.className = "mind-card";
    var rec = state.games && state.games.rec[g.id] ? " 🏆" + toFa(state.games.rec[g.id]) : "";
    c.innerHTML = "";
    var ic = document.createElement("span"); ic.className = "mi"; ic.textContent = g.icon;
    var nm = document.createElement("span"); nm.className = "mn"; nm.textContent = g.name;
    var dd = document.createElement("span"); dd.className = "md"; dd.textContent = g.desc;
    var rr = document.createElement("span"); rr.className = "mind-rec"; rr.textContent = rec ? "رکورد: " + toFa(state.games.rec[g.id]) : "بازی جدید";
    c.appendChild(ic); c.appendChild(nm); c.appendChild(dd); c.appendChild(rr);
    (function (gid) { c.addEventListener("click", function () { startGame(gid); }); })(g.id);
    menu.appendChild(c);
  }
}

function startGame(gid) {
  var body = $("mindBody");
  if (!body) return;
  body.textContent = "";
  if (gid === "guess") gameGuess(body);
  else if (gid === "seq") gameSeq(body);
  else if (gid === "mem") gameMem(body);
  else if (gid === "sudoku") gameSudoku(body);
  else if (gid === "riddle") gameRiddle(body);
  else if (gid === "diff") gameDiff(body);
  setTimeout(function () {
    try { body.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (e) {}
  }, 40);
}

function gameShell(body, title, onClose) {
  var box = document.createElement("div");
  box.className = "game-box";
  var head = document.createElement("div");
  head.className = "game-head";
  var b = document.createElement("b"); b.textContent = title;
  var x = document.createElement("button"); x.type = "button"; x.className = "gb-btn sec"; x.textContent = "✖";
  x.addEventListener("click", onClose || function () { body.textContent = ""; renderMindMenu(); });
  head.appendChild(b); head.appendChild(x);
  box.appendChild(head);
  body.appendChild(box);
  return box;
}

// ۱) حدس عدد
function gameGuess(body) {
  var box = gameShell(body, "🎯 حدس عدد ۱ تا ۱۰۰");
  var target = 1 + Math.floor(Math.random() * 100);
  var tries = 0;
  var finished = false;
  var msg = document.createElement("div"); msg.className = "gb-msg"; msg.textContent = "عدد من کجاست؟ حدس بزن! 🤔";
  var inp = document.createElement("input"); inp.type = "number"; inp.className = "gb-num"; inp.min = 1; inp.max = 100;
  var btn = document.createElement("button"); btn.type = "button"; btn.className = "gb-btn"; btn.textContent = "حدس بزن";
  function tryIt() {
    if (finished) return;
    var v = parseInt(inp.value, 10);
    if (!v || v < 1 || v > 100) { msg.textContent = "عدد بین ۱ تا ۱۰۰ بگو"; return; }
    tries++;
    if (v === target) {
      finished = true;
      btn.disabled = true; inp.disabled = true;
      var pts = Math.max(3, 13 - tries);
      msg.textContent = "🎉 درست بود! با " + toFa(tries) + " حدس — " + toFa(pts) + " امتیاز";
      gameEarn("guess", pts);
      setTimeout(function () { startGame("guess"); }, 1600);
    } else {
      msg.textContent = v < target ? "⬆️ بزرگ‌تره! (حدس " + toFa(tries) + ")" : "⬇️ کوچک‌تره! (حدس " + toFa(tries) + ")";
      haptic(12);
    }
    inp.value = ""; inp.focus();
  }
  btn.addEventListener("click", tryIt);
  inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); tryIt(); } });
  box.appendChild(inp); box.appendChild(btn); box.appendChild(msg);
}

// ۲) دنباله اعداد
function gameSeq(body) {
  var box = gameShell(body, "🔢 عدد بعدی کدام است؟");
  var score = 0, round = 0, answer = 0, finished = false, roundMiss = false;
  var q = document.createElement("div"); q.style.cssText = "font-size:1.4rem;font-weight:bold;text-align:center;margin:14px 0;direction:ltr";
  var opts = document.createElement("div"); opts.className = "seq-options";
  var msg = document.createElement("div"); msg.className = "gb-msg";
  box.appendChild(q); box.appendChild(opts); box.appendChild(msg);
  function lockOpts() {
    var obs = opts.querySelectorAll("button");
    for (var bi = 0; bi < obs.length; bi++) obs[bi].disabled = true;
  }
  function gen() {
    round++;
    opts.textContent = ""; msg.textContent = "";
    var terms = [], r = Math.random();
    if (r < 0.34) { var a = 1 + Math.floor(Math.random() * 9), d = 2 + Math.floor(Math.random() * 8); for (var i = 0; i < 5; i++) terms.push(a + d * i); answer = a + d * 5; }
    else if (r < 0.67) { var a2 = 1 + Math.floor(Math.random() * 4), m = 2 + Math.floor(Math.random() * 2); for (var i2 = 0; i2 < 5; i2++) terms.push(a2 * Math.pow(m, i2)); answer = a2 * Math.pow(m, 5); }
    else { var f = [1 + Math.floor(Math.random() * 3), 2 + Math.floor(Math.random() * 4)]; terms = [f[0], f[1]]; for (var i3 = 2; i3 < 5; i3++) terms.push(terms[i3 - 1] + terms[i3 - 2]); answer = terms[4] + terms[3]; }
    q.textContent = terms.join("، ") + "، ؟";
    roundMiss = false;
    var set = new Set([answer]);
    var guardS = 0;
    while (set.size < 4 && guardS++ < 200) {
      var cand = answer + (Math.floor(Math.random() * 13) - 6);
      if (cand > 0) set.add(cand);
    }
    for (var fill = 1; set.size < 4; fill++) set.add(answer + fill);
    var arr = Array.from(set).sort(function (x, y) { return x - y; });
    for (var oi = 0; oi < arr.length; oi++) {
      var ob = document.createElement("button"); ob.type = "button"; ob.textContent = toFa(arr[oi]);
      (function (val) {
        ob.addEventListener("click", function () {
          if (finished) return;
          if (val === answer) {
            // فقط جواب درستِ اولین تلاش امتیاز دارد؛ امتحان‌کردن همه‌ی گزینه‌ها امتیاز نمی‌سازد
            if (!roundMiss) score += 2;
            msg.textContent = (roundMiss ? "✅ درست، ولی بدون امتیاز این دور" : "✅ درست!") + " (" + toFa(score) + " امتیاز) — دور " + toFa(round) + " از ۵";
            haptic(15);
            if (round >= 5) {
              finished = true; lockOpts();
              var earned = score > 0 ? gameEarn("seq", score) : 0;
              msg.textContent = "🏆 تموم شد! " + toFa(earned) + " امتیاز";
              setTimeout(function () { startGame("seq"); }, 1500);
            } else setTimeout(gen, 700);
          } else {
            roundMiss = true;
            this.disabled = true;
            this.style.opacity = ".4";
            msg.textContent = "❌ نه! دوباره فکر کن (این دور امتیاز ندارد)";
            haptic(30);
          }
        });
      })(arr[oi]);
      opts.appendChild(ob);
    }
  }
  gen();
}

// ۳) حافظه
function gameMem(body) {
  var box = gameShell(body, "🃏 جفت‌های همسان را پیدا کن");
  var ems = ["🍎", "🌟", "🐱", "🎈", "🌸", "🍀", "🔔", "🍭"];
  var deck = ems.concat(ems);
  for (var i = deck.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = deck[i]; deck[i] = deck[j]; deck[j] = t; }
  var moves = 0, found = 0, open = [], lock = false;
  var stat = document.createElement("div"); stat.className = "gb-msg"; stat.textContent = "حرکت: ۰";
  var grid = document.createElement("div"); grid.className = "mem-grid";
  box.appendChild(stat); box.appendChild(grid);
  for (var ci = 0; ci < deck.length; ci++) {
    (function (idx) {
      var cell = document.createElement("button");
      cell.type = "button"; cell.className = "mem-cell"; cell.textContent = "❔"; cell.dataset.e = deck[idx];
      cell.addEventListener("click", function () {
        if (lock || cell.classList.contains("open") || cell.classList.contains("ok")) return;
        cell.classList.add("open"); cell.textContent = cell.dataset.e;
        open.push(cell);
        if (open.length === 2) {
          moves++; stat.textContent = "حرکت: " + toFa(moves);
          if (open[0].dataset.e === open[1].dataset.e) {
            open[0].classList.add("ok"); open[1].classList.add("ok");
            open = []; found++;
            haptic(15);
            if (found === 8) {
              var pts = moves <= 12 ? 12 : moves <= 18 ? 8 : 5;
              var earned = gameEarn("mem", pts);
              stat.textContent = "🏆 همه پیدا شد! " + toFa(moves) + " حرکت — " + toFa(earned) + " امتیاز";
              setTimeout(function () { startGame("mem"); }, 1800);
            }
          } else {
            lock = true;
            setTimeout(function () {
              open[0].classList.remove("open"); open[0].textContent = "❔";
              open[1].classList.remove("open"); open[1].textContent = "❔";
              open = []; lock = false;
            }, 700);
          }
        }
      });
      grid.appendChild(cell);
    })(ci);
  }
}

// ۴) سودوکو ۴×۴
function gameSudoku(body) {
  var box = gameShell(body, "🔠 سودوکو ۴×۴ — هر ردیف/ستون/خانه ۱ تا ۴");
  var base = [[1, 2, 3, 4], [3, 4, 1, 2], [2, 1, 4, 3], [4, 3, 2, 1]];
  var grid = base.map(function (row) { return row.slice(); });
  function swapRows(a, b) { var tr = grid[a]; grid[a] = grid[b]; grid[b] = tr; }
  function swapCols(a, b) {
    for (var sr = 0; sr < 4; sr++) { var tc = grid[sr][a]; grid[sr][a] = grid[sr][b]; grid[sr][b] = tc; }
  }
  // فقط تبدیل‌های معتبر سودوکو؛ ردیف/ستون تکراری ساخته نمی‌شود
  if (Math.random() < 0.5) swapRows(0, 1);
  if (Math.random() < 0.5) swapRows(2, 3);
  if (Math.random() < 0.5) { swapRows(0, 2); swapRows(1, 3); }
  if (Math.random() < 0.5) swapCols(0, 1);
  if (Math.random() < 0.5) swapCols(2, 3);
  if (Math.random() < 0.5) { swapCols(0, 2); swapCols(1, 3); }
  var perm = [1, 2, 3, 4];
  for (var s = perm.length - 1; s > 0; s--) { var sj = Math.floor(Math.random() * (s + 1)); var st = perm[s]; perm[s] = perm[sj]; perm[sj] = st; }
  grid = grid.map(function (row) { return row.map(function (v) { return perm[v - 1]; }); });
  var holes = [];
  for (var hr = 0; hr < 4; hr++) for (var hc = 0; hc < 4; hc++) holes.push([hr, hc]);
  var removed = 0;
  for (var rd = holes.length - 1; rd > 0; rd--) { var rj = Math.floor(Math.random() * (rd + 1)); var rt = holes[rd]; holes[rd] = holes[rj]; holes[rj] = rt; }
  var sol = grid.map(function (r) { return r.slice(); });
  var puzzle = grid.map(function (r) { return r.slice(); });
  for (var k = 0; k < 8; k++) { puzzle[holes[k][0]][holes[k][1]] = 0; removed++; }
  var msg = document.createElement("div"); msg.className = "gb-msg"; msg.textContent = "خانه‌های خالی را پر کن (کلیک = تغییر عدد)";
  var gEl = document.createElement("div"); gEl.className = "sud-grid";
  box.appendChild(gEl); box.appendChild(msg);
  var checkBtn = document.createElement("button"); checkBtn.type = "button"; checkBtn.className = "gb-btn"; checkBtn.textContent = "✔ بررسی";
  box.appendChild(checkBtn);
  for (var r3 = 0; r3 < 4; r3++) {
    for (var c3 = 0; c3 < 4; c3++) {
      (function (rr, cc) {
        var cell = document.createElement("button");
        cell.type = "button"; cell.className = "sud-cell";
        if (puzzle[rr][cc] !== 0) { cell.textContent = toFa(puzzle[rr][cc]); cell.classList.add("fixed"); }
        else {
          cell.textContent = "";
          cell.dataset.v = 0;
          cell.addEventListener("click", function () {
            var v = (parseInt(cell.dataset.v, 10) + 1) % 5;
            cell.dataset.v = v;
            cell.textContent = v ? toFa(v) : "";
            cell.classList.remove("bad");
          });
        }
        cell.dataset.r = rr; cell.dataset.c = cc;
        gEl.appendChild(cell);
      })(r3, c3);
    }
  }
  var solved = false;
  checkBtn.addEventListener("click", function () {
    if (solved) return;
    // بررسی با قوانین سودوکو (نه مقایسه با یک جواب خاص): هر جواب معتبر پذیرفته می‌شود
    var vals = [];
    for (var r4 = 0; r4 < 4; r4++) {
      vals.push([]);
      for (var c4 = 0; c4 < 4; c4++) {
        var cellEl0 = gEl.children[r4 * 4 + c4];
        vals[r4].push(puzzle[r4][c4] !== 0 ? puzzle[r4][c4] : parseInt(cellEl0.dataset.v || 0, 10));
      }
    }
    function cellOk(r, c) {
      var v0 = vals[r][c];
      if (!v0) return false;
      for (var k2 = 0; k2 < 4; k2++) {
        if (k2 !== c && vals[r][k2] === v0) return false;
        if (k2 !== r && vals[k2][c] === v0) return false;
      }
      var br = r - (r % 2), bc = c - (c % 2);
      for (var rr2 = br; rr2 < br + 2; rr2++) for (var cc2 = bc; cc2 < bc + 2; cc2++) {
        if ((rr2 !== r || cc2 !== c) && vals[rr2][cc2] === v0) return false;
      }
      return true;
    }
    var ok = true;
    for (var r5 = 0; r5 < 4; r5++) for (var c5 = 0; c5 < 4; c5++) {
      var cellEl = gEl.children[r5 * 4 + c5];
      if (!cellOk(r5, c5)) { ok = false; if (puzzle[r5][c5] === 0) cellEl.classList.add("bad"); }
      else cellEl.classList.remove("bad");
    }
    if (ok) { solved = true; checkBtn.disabled = true; var earned = gameEarn("sudoku", 15); msg.textContent = "🏆 درست حل شد! " + toFa(earned) + " امتیاز"; haptic([20, 40, 20]); setTimeout(function () { startGame("sudoku"); }, 1800); }
    else { msg.textContent = "یه جاهاش غلطه — قرمزها رو درست کن"; haptic(30); }
  });
}

// ۵) معمای روز (مشترک برای همه)
var RIDDLES = [
  { q: "چیزی که هرچی ازش برداری بزرگ‌تر می‌شه؟", o: ["چاله (گودال)", "کیسه برنج", "سایه"], a: 0 },
  { q: "صبح ۴ پا، ظهر ۲ پا، شب ۳ پا — چیست؟", o: ["گربه", "انسان", "میز"], a: 1 },
  { q: "چیست که همیشه جلوترِ تو می‌رود ولی به تو نمی‌رسد؟", o: ["باد", "آینده", "سایه‌ات"], a: 2 },
  { q: "چند ماهِ سال ۲۸ روز دارند؟", o: ["یک ماه", "۱۱ ماه", "همه"], a: 2 },
  { q: "آن چیست که هرچه بیشتر خشک می‌کند، خیس‌تر می‌شود؟", o: ["باد", "حوله", "آفتاب"], a: 1 },
  { q: "آن چیست که دندان دارد ولی گاز نمی‌گیرد؟", o: ["تمساح", "سگ", "شانه"], a: 2 },
  { q: "با یک دست چه چیزی را نمی‌توانی بگیری؟", o: ["موبایل", "آرنج خودت", "توپ"], a: 1 },
  { q: "چه چیزِ سبکی است که حتی قوی‌ترین آدم نمی‌تواند مدت زیادی نگهش دارد؟", o: ["نفس", "کاغذ", "پر"], a: 0 },
  { q: "آن چیست که گردن دارد ولی سر ندارد؟", o: ["زرافه", "بطری", "توپ"], a: 1 },
  { q: "من همیشه گرسنه‌ام؛ هر چه بخورم سیر نمی‌شوم — چه کسی هستم؟", o: ["آتش", "گربه", "کرم کتاب"], a: 0 },
  { q: "آن چیست که چشم دارد ولی نمی‌بیند؟", o: ["عینک", "سوزن", "جغد"], a: 1 },
  { q: "چیزی که می‌شکند بدون اینکه لمسش کنی؟", o: ["سکوت", "شیشه", "موز"], a: 0 },
  { q: "چه چیزی بالا می‌رود و هرگز پایین نمی‌آید؟", o: ["سن", "توپ", "باران"], a: 0 },
  { q: "چیست که پر از سوراخ است ولی آب نگه می‌دارد؟", o: ["غربال", "اسفنج", "سبد"], a: 1 }
];

function gameRiddle(body) {
  var box = gameShell(body, "🧩 معمای روز");
  var idx = hashStr("riddle-" + todayKey()) % RIDDLES.length;
  var r = RIDDLES[idx];
  var already = !!(state.games && state.games.riddleDay === todayKey());
  var q = document.createElement("div"); q.style.cssText = "font-weight:bold;font-size:.95rem;line-height:2"; q.textContent = r.q;
  var opts = document.createElement("div"); opts.className = "seq-options"; opts.style.flexDirection = "column";
  var msg = document.createElement("div"); msg.className = "gb-msg";
  if (already) msg.textContent = "امروز جواب این معما را دادی؛ فردا معمای تازه ⏳";
  box.appendChild(q); box.appendChild(opts); box.appendChild(msg);
  var won = false, wrongs = 0;
  for (var i = 0; i < r.o.length; i++) {
    (function (oi) {
      var b = document.createElement("button"); b.type = "button"; b.textContent = r.o[oi];
      b.addEventListener("click", function () {
        if (won) return;
        if (oi === r.a) {
          won = true;
          if (already) {
            msg.textContent = "✔ جواب درست است، ولی پاداش امروزش را گرفته‌ای";
            return;
          }
          already = true;
          if (!state.games) state.games = { rec: {}, wins: {}, earned: {} };
          state.games.riddleDay = todayKey();
          // هر جواب اشتباه ۴ امتیاز کم می‌کند تا حدس‌زدن همه‌ی گزینه‌ها ارزش کامل نداشته باشد
          var earned = gameEarn("riddle", Math.max(2, 10 - wrongs * 4));
          msg.textContent = "🎉 درسته! " + toFa(earned) + " امتیاز (فقط روزی یک‌بار)";
          haptic([20, 40, 20]);
        } else {
          if (b.disabled) return;
          wrongs++;
          b.disabled = true;
          msg.textContent = "❌ اشتباه — دوباره امتحان کن";
          b.style.opacity = .4;
          haptic(25);
        }
      });
      opts.appendChild(b);
    })(i);
  }
}

// ۶) تفاوت‌یابی
function gameDiff(body) {
  var box = gameShell(body, "🔍 ۳ تفاوت را در جدول دوم پیدا کن");
  var pool = ["🍎", "🍐", "🍊", "🍋", "🍉", "🍇", "🍓", "🥝", "🍒", "🍍", "🥑", "🌰"];
  var g = [];
  for (var i = 0; i < 16; i++) g.push(pool[Math.floor(Math.random() * pool.length)]);
  var diffs = [];
  var usedIdx = [];
  while (diffs.length < 3) {
    var di = Math.floor(Math.random() * 16);
    if (usedIdx.indexOf(di) !== -1) continue;
    usedIdx.push(di);
    var alt = pool[Math.floor(Math.random() * pool.length)];
    if (alt === g[di]) alt = pool[(pool.indexOf(g[di]) + 3) % pool.length];
    diffs.push({ i: di, v: alt });
  }
  var g2 = g.slice();
  for (var d2 = 0; d2 < diffs.length; d2++) g2[diffs[d2].i] = diffs[d2].v;
  var wrap = document.createElement("div"); wrap.className = "diff-wrap";
  var misses = 0, diffDone = false;
  var stats = document.createElement("div"); stats.className = "gb-msg"; stats.textContent = "پیدا شده: ۰ از ۳";
  var msg = document.createElement("div"); msg.className = "gb-msg";
  box.appendChild(stats); box.appendChild(wrap); box.appendChild(msg);
  function makeGrid(arr, isTarget) {
    var grid = document.createElement("div"); grid.className = "diff-grid";
    for (var gi = 0; gi < 16; gi++) {
      (function (idx) {
        var cell = document.createElement("button");
        cell.type = "button"; cell.className = "diff-cell"; cell.textContent = arr[idx];
        if (isTarget) {
          cell.addEventListener("click", function () {
            var isDiff = false;
            for (var dd = 0; dd < diffs.length; dd++) if (diffs[dd].i === idx) isDiff = true;
            if (diffDone || cell.classList.contains("found")) return;
            if (isDiff) {
              cell.classList.add("found"); haptic(20);
              var nf = wrap.querySelectorAll(".diff-cell.found").length;
              stats.textContent = "پیدا شده: " + toFa(nf) + " از ۳" + (misses ? " · اشتباه: " + toFa(misses) : "");
              if (nf === 3) { diffDone = true; var earned = gameEarn("diff", Math.max(3, 12 - misses * 2)); msg.textContent = "🏆 همه پیدا شد! " + toFa(earned) + " امتیاز"; setTimeout(function () { startGame("diff"); }, 1700); }
            } else {
              // کلیک کورکورانه روی همه‌ی خانه‌ها جریمه دارد
              misses++;
              stats.textContent = "پیدا شده: " + toFa(wrap.querySelectorAll(".diff-cell.found").length) + " از ۳ · اشتباه: " + toFa(misses);
              cell.classList.add("miss"); haptic(30);
              setTimeout(function () { cell.classList.remove("miss"); }, 500);
            }
          });
        } else cell.style.cursor = "default";
        grid.appendChild(cell);
      })(gi);
    }
    return grid;
  }
  wrap.appendChild(makeGrid(g, false));
  wrap.appendChild(makeGrid(g2, true));
}

function renderMind() { renderMindMenu(); }

/* ==================# 🐱 گربه مجازی #================== */

var TOYS = [
  { id: "ball", icon: "🧶", name: "توپ پشمالو", price: 60, reqLevel: 1 },
  { id: "mouse", icon: "🐭", name: "موش پارچه‌ای", price: 120, reqLevel: 2 },
  { id: "tower", icon: "🏗️", name: "برج بازی", price: 240, reqLevel: 5 },
  { id: "crown", icon: "👑", name: "تاج سلطنتی", price: 450, reqLevel: 10 }
];

// 👗 لباس‌ها — روی خود گربه نشان داده می‌شوند (با شرط بازشدن شفاف)
var CAT_CLOTHES = [
  { id: "bell", icon: "🔔", name: "زنگ گردن", price: 50, cls: "cl-bell", reqLevel: 1 },
  { id: "bow", icon: "🎀", name: "پاپیون", price: 80, cls: "cl-bow", reqLevel: 2 },
  { id: "scarf", icon: "🧣", name: "شال گردن", price: 100, cls: "cl-scarf", reqLevel: 4 },
  { id: "hat", icon: "🎩", name: "کلاه جادو", price: 130, cls: "cl-hat", reqLevel: 6 },
  { id: "glasses", icon: "🕶️", name: "عینک خفن", price: 160, cls: "cl-glasses", reqMissions: 3 }
];
// 🏠 دکور اتاق گربه
var CAT_DECOR = [
  { id: "poster", icon: "🐟", name: "پوستر ماهی", price: 50, cls: "dc-poster", reqLevel: 1 },
  { id: "plant", icon: "🪴", name: "گلدان سبز", price: 75, cls: "dc-plant", reqLevel: 2 },
  { id: "lamp", icon: "🏮", name: "چراغ شب", price: 90, cls: "dc-lamp", reqLevel: 3 },
  { id: "cushion", icon: "🛋️", name: "بالش مخملی", price: 110, cls: "dc-cushion", reqLevel: 5 },
  { id: "tunnel", icon: "🕳️", name: "تونل بازی", price: 130, cls: "dc-tunnel", reqLevel: 7 },
  { id: "window", icon: "🪟", name: "پنجره آفتابی", price: 160, cls: "dc-window", reqLevel: 8 }
];
// 🎁 مأموریت مراقبت روزانه — یکی در روز، چرخشی
var CAT_MISSIONS = [
  { id: "meal", ico: "🍲", txt: "غذا و آب امروز", need: { feed: 1, water: 1 }, coins: 8, xp: 8, catXp: 15 },
  { id: "play2", ico: "🎾", txt: "۲ دور بازی", need: { play: 2 }, coins: 8, xp: 8, catXp: 15 },
  { id: "clean", ico: "🧼", txt: "حمام بده یا ۲ بار شانه کن", anyOf: [{ bath: 1 }, { brush: 2 }], coins: 8, xp: 8, catXp: 15 },
  { id: "love3", ico: "🤗", txt: "۳ بار محبت", need: { pet: 3 }, coins: 8, xp: 8, catXp: 15 }
];
function catMissionToday() {
  var t = todayKey();
  var h = 0;
  for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) % 9973;
  return CAT_MISSIONS[h % CAT_MISSIONS.length];
}

var CAT_STAGES = [
  { name: "بچه‌گربهٔ نجاتیافته", hint: "ضعیف و گرسنه — با مراقبت جان می‌گیرد", unlock: "سطح ۱", reward: "شروع ماجراجویی" },
  { name: "در حال بهبود", hint: "آرام‌آرام قوی می‌شود؛ به مراقبت ادامه بده", unlock: "سطح ۲", reward: "+۲۰ سکه + بازشدن پاپیون، گلدان و موش" },
  { name: "بانمک و کنجکاو", hint: "موهایش برق می‌زند و سرحال شده", unlock: "سطح ۳", reward: "+۲۰ سکه + بازشدن چراغ شب" },
  { name: "بازیگوش", hint: "پرانرژی و شیطون؛ عاشق بازی", unlock: "سطح ۴", reward: "+۲۰ سکه + بازشدن شال گردن" },
  { name: "خوش‌پوش", hint: "مرتب و آراسته با یقهٔ آبی", unlock: "سطح ۵", reward: "+۲۰ سکه + برج بازی و بالش مخملی + دستاورد" },
  { name: "نازنازی", hint: "لوس و شکمو؛ عاشق بالش نرم", unlock: "سطح ۶", reward: "+۲۰ سکه + بازشدن کلاه جادو" },
  { name: "ماجراجو", hint: "دلش می‌خواهد دنیا را ببیند", unlock: "سطح ۷", reward: "+۲۰ سکه + بازشدن تونل بازی" },
  { name: "شاهزادهٔ خانه", hint: "تاج گذاشته و فرمانروایی می‌کند", unlock: "سطح ۸", reward: "+۲۰ سکه + بازشدن پنجره آفتابی" },
  { name: "گربهٔ جادویی", hint: "هاله‌ای جادویی دورش می‌درخشد", unlock: "سطح ۹", reward: "+۲۰ سکه + نزدیک‌ترین قدم به افسانه" },
  { name: "گربهٔ افسانه‌ای", hint: "باشکوه‌ترین شکل ممکن؛ افسانه شد!", unlock: "سطح ۱۰", reward: "+۲۰ سکه + تاج سلطنتی + هاله طلایی + دستاورد" }
];
var CAT_STAGE_AT = [20, 30, 40, 50, 59, 68, 76, 84, 92];
var CAT_DEV_AT = [0, 50, 130, 250, 410, 620, 880, 1190, 1550, 1960];
var CAT_LEVEL_STEP = 500;

// قیمت‌های شفاف و ثابت (بدون ضریب مخفی)
var CAT_ACTIONS = [
  { id: "feed", ico: "🍲", name: "غذا", stat: "h", statIco: "❤️", gain: 6, baseCost: 3, tier: "medium", cap: 3 },
  { id: "water", ico: "💧", name: "آب", stat: "e", statIco: "⚡", gain: 5, baseCost: 1, tier: "easy", cap: 5 },
  { id: "bath", ico: "🛁", name: "حمام", stat: "c", statIco: "🧼", gain: 10, baseCost: 6, tier: "hard", cap: 1 },
  { id: "brush", ico: "✨", name: "شانه", stat: "c", statIco: "🧼", gain: 4, baseCost: 2, tier: "medium", cap: 3 },
  { id: "play", ico: "🎾", name: "بازی", stat: "j", statIco: "😊", gain: 7, baseCost: 4, tier: "hard", cap: 3 },
  { id: "pet", ico: "🤗", name: "محبت", stat: "j", statIco: "😊", gain: 3, baseCost: 1, tier: "easy", cap: 5 }
];
function catActionDef(id) { for (var i = 0; i < CAT_ACTIONS.length; i++) if (CAT_ACTIONS[i].id === id) return CAT_ACTIONS[i]; return null; }
function catCostMultiplier() { return 1; }
function catActionCost(act) { return Math.max(1, Math.round(act.baseCost || 1)); }
function catItemCost(base) { return Math.max(1, Math.round(Number(base) || 1)); }

// سیستم XP اختصاصی رشد گربه (مستقل از XP حساب کاربر)
function catXpStep(level) { return 40 + Math.max(0, level - 1) * 15; }
function catXpFloor(level) {
  var l = Math.max(1, Math.round(level || 1));
  var sum = 0;
  for (var i = 1; i < l; i++) sum += catXpStep(i);
  return sum;
}
function catLevelFromXp(xp) {
  var v = Math.max(0, Math.floor(Number(xp) || 0));
  var lvl = 1;
  while (lvl < 9999) {
    var step = catXpStep(lvl);
    if (v < step) break;
    v -= step;
    lvl++;
  }
  return lvl;
}
function catPrestigeTitle(level) {
  if (level >= 30) return "🌌 استاد کیهان";
  if (level >= 20) return "✨ سلطان نور";
  if (level >= 15) return "👑 افسانه‌ی طلایی";
  if (level >= 11) return "⭐ نگهبان ستاره";
  if (level === 10) return "🏆 افسانه‌ای";
  return "";
}
function catProgress(cat) {
  var lvl = catLevel(cat);
  var xp = (cat && typeof cat.xp === "number" && isFinite(cat.xp) && cat.xp >= 0) ? Math.round(cat.xp) : catXpFloor(lvl);
  var floor = catXpFloor(lvl);
  var step = catXpStep(lvl);
  var curIn = Math.max(0, xp - floor);
  var pct = Math.max(0, Math.min(100, Math.round((curIn / step) * 100)));
  var stg = Math.min(CAT_STAGES.length - 1, lvl - 1);
  return {
    level: lvl,
    stage: stg,
    xp: xp,
    floor: floor,
    next: floor + step,
    curInLevel: curIn,
    needInLevel: step,
    remaining: Math.max(0, step - curIn),
    pct: pct,
    stagesDone: Math.min(CAT_STAGES.length, lvl)
  };
}
function catItemUnlocked(item, cat) {
  if (!item) return { ok: true, reason: "" };
  var lvl = catLevel(cat);
  if (item.reqLevel && lvl < item.reqLevel) {
    return { ok: false, reason: "نیاز به سطح " + toFa(item.reqLevel) + " گربه" };
  }
  var mDone = (cat && cat.missionsDone) || 0;
  if (item.reqMissions && mDone < item.reqMissions) {
    return { ok: false, reason: "نیاز به " + toFa(item.reqMissions) + " مأموریت گربه (" + toFa(mDone) + "/" + toFa(item.reqMissions) + ")" };
  }
  return { ok: true, reason: "" };
}

function catAvg(cat) { return (cat.h + cat.e + cat.j + cat.c) / 4; }
function catStatStage(cat) {
  var a = catAvg(cat);
  var s = 0;
  for (var i = 0; i < CAT_STAGE_AT.length; i++) if (a >= CAT_STAGE_AT[i]) s = i + 1;
  return s;
}
function catLevelStart(level) { return catXpFloor(level); }
function catLevel(cat) {
  if (cat && typeof cat.xp === "number" && isFinite(cat.xp) && cat.xp >= 0) {
    return Math.max(1, catLevelFromXp(cat.xp));
  }
  if (cat && typeof cat.level === "number" && isFinite(cat.level) && cat.level >= 1) {
    return Math.min(Number.MAX_SAFE_INTEGER, Math.round(cat.level));
  }
  var d = Math.max(0, Number(cat && cat.dev) || 0);
  var level = 1;
  for (var i = 1; i < CAT_DEV_AT.length; i++) if (d >= CAT_DEV_AT[i]) level = i + 1;
  if (d >= CAT_DEV_AT[CAT_DEV_AT.length - 1]) {
    level += Math.floor((d - CAT_DEV_AT[CAT_DEV_AT.length - 1]) / CAT_LEVEL_STEP);
  }
  return level;
}
function addCatXp(n, why, opts) {
  if (!n) return 0;
  opts = opts || {};
  ensureCat();
  var cat = state.cat;
  var beforeLvl = catLevel(cat);
  var beforeStage = catStage(cat);
  var curXp = (typeof cat.xp === "number" && isFinite(cat.xp) && cat.xp >= 0) ? cat.xp : catXpFloor(beforeLvl);
  var nextXp = Math.max(0, Math.round(curXp + n));
  cat.xp = nextXp;
  var afterLvl = catLevelFromXp(nextXp);
  cat.level = afterLvl;
  logTx("catXp", n, why || "رشد گربه", nextXp);
  catRaiseToFloor(cat);
  if (afterLvl > beforeLvl) {
    var maxR = (typeof cat.maxRewardedLvl === "number" && isFinite(cat.maxRewardedLvl)) ? cat.maxRewardedLvl : beforeLvl;
    if (afterLvl > maxR) {
      var bonus = 0;
      for (var lv = maxR + 1; lv <= afterLvl; lv++) {
        bonus += lv <= CAT_STAGES.length ? 20 : 15;
      }
      cat.maxRewardedLvl = afterLvl;
      if (bonus > 0) addCoins(bonus, "پاداش ارتقای سطح " + toFa(afterLvl) + " گربه", true);
      if (catStage(cat) > beforeStage) {
        catLogPush("🌟", "تکامل به مرحله‌ی «" + CAT_STAGES[catStage(cat)].name + "» (سطح " + toFa(afterLvl) + ")");
      } else {
        catLogPush("⭐", "گربه به سطح " + toFa(afterLvl) + " رسید");
      }
    }
    catLevelUp(beforeLvl, afterLvl, opts.quiet === true);
  }
  scheduleSave();
  renderCat();
  if (typeof renderCatMini === "function") renderCatMini();
  checkBadges();
  return afterLvl - beforeLvl;
}
function catDevStage(cat) { return Math.min(CAT_STAGES.length - 1, catLevel(cat) - 1); }
function catStage(cat) { return catDevStage(cat); }
// کف آمار با سطح بالا می‌رود ولی حداکثر ۶۰ تا مراقبت در سطوح بالا هم معنا داشته باشد
function catStatFloor(cat) { return Math.min(60, 5 + Math.floor((catLevel(cat) - 1) * 1.5)); }
var CAT_PET_CARRY_MAX = 10;
function catGrowthFromXp(n) { return Math.max(1, Math.round(Math.abs(Number(n) || 0) * 0.8)); }
function catRaiseToFloor(cat) {
  var floor = catStatFloor(cat);
  var changed = false;
  var stats = ["h", "e", "j", "c"];
  for (var i = 0; i < stats.length; i++) {
    if (cat[stats[i]] < floor) { cat[stats[i]] = floor; changed = true; }
  }
  return changed;
}
function catActCount(cat, id) {
  if (!cat.acts || cat.actsDay !== todayKey()) return 0;
  return cat.acts[id] || 0;
}
function catActRemaining(cat, id) {
  var def = catActionDef(id);
  if (!def) return 0;
  var carry = id === "pet" && typeof cat.petCarry === "number" && isFinite(cat.petCarry) ? Math.min(CAT_PET_CARRY_MAX, Math.max(0, Math.round(cat.petCarry))) : 0;
  var available = Math.min(Number.MAX_SAFE_INTEGER, carry + def.cap);
  return Math.max(0, available - catActCount(cat, id));
}
function catActsReset(cat) {
  if (cat.actsDay !== todayKey()) {
    var carry = typeof cat.petCarry === "number" && isFinite(cat.petCarry) ? Math.max(0, Math.round(cat.petCarry)) : 0;
    var petUsed = cat.acts && typeof cat.acts.pet === "number" && isFinite(cat.acts.pet) ? Math.max(0, Math.round(cat.acts.pet)) : 0;
    var missedDays = 1;
    var cursor = cat.actsDay;
    if (typeof cursor === "string" && /^\d{4}-\d{2}-\d{2}$/.test(cursor) && cursor < todayKey()) {
      missedDays = 0;
      var guard = 0;
      while (cursor < todayKey() && guard < 3660) {
        var next = catNextDayKey(cursor);
        if (!next || next <= cursor || next > todayKey()) break;
        cursor = next;
        missedDays++;
        guard++;
      }
    }
    var available = Math.min(Number.MAX_SAFE_INTEGER, carry + missedDays * 5);
    cat.petCarry = Math.min(CAT_PET_CARRY_MAX, Math.max(0, available - petUsed));
    cat.actsDay = todayKey();
    cat.acts = {};
    cat.careToday = 0;
    cat.playedToday = 0;
  }
}
function catNextDayKey(key) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key || "");
  if (!m) return null;
  var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (dateKey(d) !== key) return null;
  d.setDate(d.getDate() + 1);
  return dateKey(d);
}
function catSyncLevelDebt() {
  var cat = state.cat;
  var today = todayKey();
  var changed = false;
  if (typeof cat.levelDebt !== "number" || !isFinite(cat.levelDebt) || cat.levelDebt < 0) {
    cat.levelDebt = 0;
    changed = true;
  }
  cat.levelDebt = Math.min(Number.MAX_SAFE_INTEGER, Math.round(cat.levelDebt));
  if (typeof cat.levelDebtDay !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(cat.levelDebtDay) || cat.levelDebtDay > today) {
    cat.levelDebtDay = today;
    changed = true;
  }
  var cursor = cat.levelDebtDay;
  var guard = 0;
  while (cursor < today && guard < 3660) {
    var next = catNextDayKey(cursor);
    if (!next || next <= cursor || next > today) break;
    var progress = dayStats(cursor);
    if (progress.total > 0 && progress.pct !== 100 && cat.levelDay !== cursor) {
      cat.levelDebt = Math.min(Number.MAX_SAFE_INTEGER, cat.levelDebt + 1);
    }
    cursor = next;
    guard++;
    changed = true;
  }
  if (cat.levelDebtDay !== cursor) cat.levelDebtDay = cursor;
  if (changed) saveState();
}

function ensureCat() {
  if (!state.cat) {
    state.cat = { born: Date.now(), h: 18, e: 15, j: 12, c: 10, toys: [], last: Date.now(), careToday: 0, playedToday: 0, day: todayKey(), name: "", dev: 0, level: 1, levelDay: null, petCarry: 0, levelDebt: 0, levelDebtDay: todayKey(), acts: {}, actsDay: todayKey() };
    saveState();
  }
  if (typeof state.cat.petCarry !== "number" || !isFinite(state.cat.petCarry) || state.cat.petCarry < 0) state.cat.petCarry = 0;
  catSyncLevelDebt();
  // مهاجرت: سطح قبیمی که از رشد XP ساخته شده حفظ می‌شود.
  if (typeof state.cat.dev !== "number" || !isFinite(state.cat.dev) || state.cat.dev < 0) {
    var ss = catStatStage(state.cat);
    state.cat.dev = CAT_DEV_AT[Math.min(ss, CAT_DEV_AT.length - 1)] || 0;
    saveState();
  }
  if (typeof state.cat.level !== "number" || !isFinite(state.cat.level) || state.cat.level < 1) {
    state.cat.level = catLevel(state.cat);
    saveState();
  }
  state.cat.level = Math.min(Number.MAX_SAFE_INTEGER, Math.round(state.cat.level));
  state.cat.dev = Math.min(Number.MAX_SAFE_INTEGER, Math.round(state.cat.dev));
  if (catRaiseToFloor(state.cat)) saveState();
  // افت تدریجی — هرگز نمی‌میرد و از کف سطحش هم پایین‌تر نمی‌رود
  var now = Date.now();
  var floor = catStatFloor(state.cat);
  var days = Math.floor((now - state.cat.last) / 86400000);
  if (days > 0) {
    state.cat.h = Math.max(floor, state.cat.h - days * 8);
    state.cat.e = Math.max(floor, state.cat.e - days * 10);
    state.cat.j = Math.max(floor, state.cat.j - days * 12);
    state.cat.c = Math.max(floor, state.cat.c - days * 6);
    state.cat.last = now;
    saveState();
  } else if (now - state.cat.last > 3600000 * 6) {
    state.cat.e = Math.max(floor, state.cat.e - 4);
    state.cat.j = Math.max(floor, state.cat.j - 3);
    state.cat.last = now;
    saveState();
  }
  if (state.cat.day !== todayKey()) {
    state.cat.day = todayKey();
    state.cat.careToday = 0;
    state.cat.playedToday = 0;
    // هدیه‌ی روزانه
    if (state.cat.toys.length) state.cat.j = Math.min(100, state.cat.j + state.cat.toys.length * 2);
    saveState();
  }
  if (!Array.isArray(state.cat.clothes)) state.cat.clothes = [];
  if (!Array.isArray(state.cat.decor)) state.cat.decor = [];
  if (!Array.isArray(state.catLog)) state.catLog = [];
  if (!state.catCare || typeof state.catCare !== "object") state.catCare = { last: null, streak: 0, best: 0 };
  if (!state.catMission || typeof state.catMission !== "object" || state.catMission.day !== todayKey()) {
    var mToday = catMissionToday();
    var keepDone = state.catMission && state.catMission.day === todayKey() && state.catMission.done === true && state.catMission.id === mToday.id;
    state.catMission = { day: todayKey(), id: mToday.id, done: keepDone === true };
  }
  catActsReset(state.cat);
}

// 📜 تاریخچه رشد — رویدادهای مهم گربه
function catLogPush(ico, txt) {
  if (!Array.isArray(state.catLog)) state.catLog = [];
  state.catLog.unshift({ t: Date.now(), ico: String(ico || "🐾").slice(0, 4), txt: String(txt || "").slice(0, 80) });
  if (state.catLog.length > 40) state.catLog.length = 40;
}

// 🔥 استمرار مراقبت — فقط پاداش مثبت؛ از دست دادن روز جریمه‌ی نمایشی ندارد
function catCareStreakTouch() {
  var c = state.catCare || (state.catCare = { last: null, streak: 0, best: 0 });
  var today = todayKey();
  if (c.last === today) return;
  c.streak = (c.last === keyDaysAgo(1)) ? c.streak + 1 : 1;
  if (c.streak > c.best) c.best = c.streak;
  c.last = today;
  var milestones = { 7: 5, 14: 10, 30: 20, 60: 30 };
  if (milestones[c.streak]) {
    addCoins(milestones[c.streak], "استمرار مراقبت گربه");
    catLogPush("🏅", "استمرار مراقبت " + toFa(c.streak) + " روزه — پاداش سکه گرفتی");
    showToast("🔥 استمرار مراقبت: " + toFa(c.streak) + " روز! پاداش " + toFa(milestones[c.streak]) + " سکه");
    catFx("🏅", 4);
  }
}

// 🎁 مأموریت مراقبت روزانه — بعد از هر اقدام مراقبت چک می‌شود
function catMissionCheck() {
  var m = state.catMission;
  if (!m || m.day !== todayKey() || m.done) return;
  var def = catMissionToday();
  if (def.id !== m.id) { m.id = def.id; }
  var ok = false;
  if (def.anyOf) {
    for (var a = 0; a < def.anyOf.length && !ok; a++) {
      var part = def.anyOf[a], partOk = true;
      for (var k in part) if (catActCount(state.cat, k) < part[k]) partOk = false;
      if (partOk) ok = true;
    }
  } else {
    ok = true;
    for (var k2 in def.need) if (catActCount(state.cat, k2) < def.need[k2]) ok = false;
  }
  if (ok) {
    m.done = true;
    state.cat.missionsDone = (state.cat.missionsDone || 0) + 1;
    addCoins(def.coins, "مأموریت مراقبت گربه", true);
    addXp(def.xp, "مأموریت مراقبت گربه");
    addCatXp(def.catXp || 15, "مأموریت مراقبت گربه");
    catLogPush("🎁", "مأموریت مراقبت امروز انجام شد: " + def.txt);
    showToast("🎁 مأموریت مراقبت کامل شد! +" + toFa(def.coins) + " سکه و +" + toFa(def.catXp || 15) + " XP گربه");
    catFx("🏅", 3);
    saveState();
    renderXpBits();
  }
}

// 😺 حال گربه — با متن ملایم و بدون فشار
function catMoodInfo(cat) {
  if (cat.e < 15) return { ico: "💤", txt: "خواب‌آلود و آرام" };
  if (cat.h < 30) return { ico: "🍽️", txt: "کمی گرسنه است" };
  if (cat.c < 30) return { ico: "🛁", txt: "دوست دارد تمیز شود" };
  if (cat.j < 30) return { ico: "🎾", txt: "حوصله بازی دارد" };
  var a = catAvg(cat);
  if (a >= 80) return { ico: "😻", txt: "عالی و خوشحال" };
  if (a >= 55) return { ico: "😺", txt: "آرام و راضی" };
  return { ico: "🙂", txt: "منتظر مراقبت توست" };
}

function catLevelUp(before, after, quiet) {
  var evolved = Math.min(CAT_STAGES.length - 1, after - 1) > Math.min(CAT_STAGES.length - 1, before - 1);
  if (!quiet) {
    showToast(evolved ? "🌟 گربه به مرحله «" + CAT_STAGES[Math.min(CAT_STAGES.length - 1, after - 1)].name + "» تکامل یافت! (سطح " + toFa(after) + ")" : "🐱 گربه به سطح " + toFa(after) + " رسید!");
    haptic([30, 60, 30]);
    cloudFeedPost("گربه‌اش به سطح " + toFa(after) + " رسید 🐱✨");
  }
  renderCat();
  renderXpBits();
  if (quiet) return;
  catFx("⭐", 6);
  var host = $("catLevelFx");
  if (!host) return;
  host.textContent = "";
  var overlay = document.createElement("div");
  overlay.className = "cat-levelup";
  var box = document.createElement("div");
  box.className = "cat-levelup-box";
  var level = document.createElement("b");
  level.textContent = "سطح " + toFa(after);
  var text = document.createElement("span");
  text.textContent = evolved ? "تکامل جدید: " + CAT_STAGES[Math.min(CAT_STAGES.length - 1, after - 1)].name + " ✨" : "رشد عالی! گربه‌ات قوی‌تر شد 🎉";
  box.appendChild(level);
  box.appendChild(text);
  overlay.appendChild(box);
  host.appendChild(overlay);
  setTimeout(function () { if (overlay.parentNode) overlay.parentNode.removeChild(overlay); }, 1800);
}

function catGrow(n) {
  ensureCat();
  state.cat.dev = Math.min(Number.MAX_SAFE_INTEGER, (state.cat.dev || 0) + catGrowthFromXp(n));
  catRaiseToFloor(state.cat);
}

// پاداش ویژه تکمیل تمام کارهای روزانه (۲۵ XP رشد گربه — دیگر تنها راه لول‌آپ نیست!)
function catAwardDailyLevel(day, quiet) {
  ensureCat();
  day = day || todayKey();
  var progress = dayStats(day);
  if (!progress.total || progress.pct !== 100 || state.cat.levelDay === day) return false;
  state.cat.levelDay = day;
  addCatXp(25, "پاداش ویژه تکمیل کارهای امروز", { quiet: quiet === true });
  saveState();
  return true;
}

function catMsg(t) { var m = $("catMsg"); if (m) m.textContent = t; }

function catFx(emoji, n) {
  var arena = $("catArena");
  if (!arena) return;
  for (var i = 0; i < (n || 3); i++) {
    var fx = document.createElement("div");
    fx.className = "cat-fx";
    fx.textContent = emoji;
    fx.style.left = (20 + Math.random() * 60) + "%";
    fx.style.top = (30 + Math.random() * 40) + "%";
    arena.appendChild(fx);
    (function (f) { setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 1400); })(fx);
  }
}

// تصویر SVG گربه — یک هویت ثابت با حالت‌های متفاوت
function catSvg(stage, opts) {
  opts = opts || {};
  var sleeping = opts.sleeping === true;
  var dirty = stage === 0;
  var sad = stage === 0;
  var sparkle = stage >= 2;
  var fur = dirty ? "#9c8470" : "#f0a850";
  var furDark = dirty ? "#7d6857" : "#e08a3c";
  var belly = dirty ? "#b5a190" : "#ffe6c9";
  var eyeGlow = stage >= 2 ? "#5eead4" : "#3b5a70";
  var extra = "";
  for (var t = 0; t < (opts.toys || []).length; t++) {
    if (opts.toys[t] === "crown") extra += '<text x="150" y="52" font-size="20" text-anchor="middle">👑</text>';
    if (opts.toys[t] === "ball") extra += '<text x="236" y="196" font-size="17">🧶</text>';
    if (opts.toys[t] === "mouse") extra += '<text x="76" y="196" font-size="15">🐭</text>';
    if (opts.toys[t] === "tower") extra += '<text x="252" y="160" font-size="19">🏗️</text>';
  }
  var dirtSpots = dirty ? '<circle cx="128" cy="176" r="7" fill="#6d5b4c" opacity=".55"/><circle cx="176" cy="160" r="5" fill="#6d5b4c" opacity=".5"/><circle cx="150" cy="188" r="6" fill="#6d5b4c" opacity=".45"/><ellipse cx="106" cy="150" rx="9" ry="5" fill="#6d5b4c" opacity=".35"/>' :
    (stage === 1 ? '<circle cx="176" cy="162" r="4" fill="#8a7361" opacity=".3"/>' : "");
  var mouth = sad
    ? '<path d="M 143 124 Q 150 118 157 124" stroke="#5b4632" stroke-width="2" fill="none" stroke-linecap="round"/>'
    : '<path d="M 141 121 Q 150 129 159 121" stroke="#5b4632" stroke-width="2" fill="none" stroke-linecap="round"/>';
  var eyeShape = sad
    ? '<g class="blink-anim"><circle cx="134" cy="106" r="7" fill="#2d2418"/><circle cx="134" cy="104" r="2" fill="#fff"/><circle cx="166" cy="106" r="7" fill="#2d2418"/><circle cx="166" cy="104" r="2" fill="#fff"/></g>'
    : '<g class="blink-anim"><path d="M 126 106 Q 134 98 142 106" stroke="#2d2418" stroke-width="3.4" fill="none" stroke-linecap="round"/><path d="M 158 106 Q 166 98 174 106" stroke="#2d2418" stroke-width="3.4" fill="none" stroke-linecap="round"/><circle cx="134" cy="105" r="1.8" fill="#2d2418"/><circle cx="166" cy="105" r="1.8" fill="#2d2418"/></g>';
  var bodyPose = sleeping
    ? '<ellipse cx="150" cy="172" rx="56" ry="30" fill="' + fur + '"/><ellipse cx="150" cy="182" rx="38" ry="18" fill="' + belly + '"/>'
    : '<g class="breathe-anim"><ellipse cx="150" cy="162" rx="46" ry="38" fill="' + fur + '"/><ellipse cx="150" cy="176" rx="28" ry="20" fill="' + belly + '"/></g>';
  var tail = sleeping
    ? '<path class="tail-anim" d="M 196 172 Q 240 168 236 128" stroke="' + furDark + '" stroke-width="11" fill="none" stroke-linecap="round"/>'
    : '<path class="tail-anim" d="M 192 156 Q 240 150 234 104" stroke="' + furDark + '" stroke-width="11" fill="none" stroke-linecap="round"/>';
  var zzz = sleeping ? '<text x="216" y="66" font-size="16" fill="#64748b" font-weight="bold">z z z</text>' : "";
  return '<svg viewBox="0 0 300 220" xmlns="http://www.w3.org/2000/svg" class="' + (sleeping ? "cat-sleeping" : "") + '">' +
    '<defs><radialGradient id="catbg" cx="50%" cy="85%" r="70%"><stop offset="0%" stop-color="#fde8c8"/><stop offset="100%" stop-color="#fdf6ec"/></radialGradient></defs>' +
    '<rect width="300" height="220" fill="url(#catbg)" rx="14"/>' +
    '<ellipse cx="150" cy="198" rx="80" ry="12" fill="#e8d9bf" opacity=".6"/>' +
    tail + bodyPose +
    // سر
    '<g>' +
    '<polygon points="112,84 106,56 134,74" fill="' + fur + '"/><polygon points="188,84 194,56 166,74" fill="' + fur + '"/>' +
    '<polygon points="115,80 112,63 130,76" fill="#ffb3c1"/><polygon points="185,80 188,63 170,76" fill="#ffb3c1"/>' +
    '<circle cx="150" cy="102" r="40" fill="' + fur + '"/>' +
    '<ellipse cx="150" cy="118" rx="24" ry="18" fill="' + belly + '"/>' +
    '<ellipse cx="150" cy="112" rx="7" ry="5" fill="#e8848f"/>' +
    eyeShape +
    mouth +
    // سبیل‌ها
    '<path d="M 118 112 L 96 108 M 118 118 L 97 120" stroke="#5b4632" stroke-width="1.6" stroke-linecap="round"/>' +
    '<path d="M 182 112 L 204 108 M 182 118 L 203 120" stroke="#5b4632" stroke-width="1.6" stroke-linecap="round"/>' +
    '<ellipse cx="131" cy="118" rx="6" ry="4" fill="#ffb3c1" opacity="' + (sad ? ".25" : ".6") + '"/>' +
    '<ellipse cx="169" cy="118" rx="6" ry="4" fill="#ffb3c1" opacity="' + (sad ? ".25" : ".6") + '"/>' +
    '</g>' +
    dirtSpots + zzz + extra +
    (sparkle ? '<text x="96" y="66" font-size="13">✨</text><text x="206" y="90" font-size="11">✨</text>' : "") +
    '</svg>';
}

function catStatRow(ico, lbl, val, col) {
  var row = document.createElement("div");
  row.className = "cat-stat";
  var i = document.createElement("span"); i.className = "cs-ico"; i.textContent = ico;
  var bar = document.createElement("div"); bar.className = "cs-bar";
  var fill = document.createElement("div"); fill.className = "cs-fill"; fill.style.width = val + "%"; fill.style.background = col;
  bar.appendChild(fill);
  var l = document.createElement("span"); l.className = "cs-lbl"; l.textContent = toFa(Math.round(val)) + "٪";
  row.appendChild(i); row.appendChild(bar); row.appendChild(l);
  return row;
}

var catPreview = null; // { kind: "toy"|"cl"|"dec", item }

function catPreviewItem(kind, item) {
  catPreview = { kind: kind, item: item };
  renderCat();
  var arena = $("catArena");
  if (arena) { try { arena.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (e) {} }
}
function catClearPreview() {
  catPreview = null;
  renderCat();
}

// مهاجرت امن داده‌های قدیمی به سیستم گیمیفیکیشن نسخه ۴ (بدون کاهش یا افزایش ناخواسته سطح و بدون از دست رفتن داده)
var GAMIF_VER = 4;
function migrateGamificationV4() {
  if (!state || typeof state !== "object") return false;
  var changed = false;
  if (state.cat && typeof state.cat === "object") {
    var curLvl = 1;
    if (typeof state.cat.level === "number" && isFinite(state.cat.level) && state.cat.level >= 1) {
      curLvl = Math.round(state.cat.level);
    } else if (typeof state.cat.dev === "number" && isFinite(state.cat.dev) && state.cat.dev > 0) {
      curLvl = 1;
      for (var di = 1; di < CAT_DEV_AT.length; di++) if (state.cat.dev >= CAT_DEV_AT[di]) curLvl = di + 1;
      if (state.cat.dev >= CAT_DEV_AT[CAT_DEV_AT.length - 1]) curLvl += Math.floor((state.cat.dev - CAT_DEV_AT[CAT_DEV_AT.length - 1]) / CAT_LEVEL_STEP);
    }
    if (typeof state.cat.xp !== "number" || !isFinite(state.cat.xp) || state.cat.xp < 0) {
      state.cat.xp = catXpFloor(curLvl);
      state.cat.level = curLvl;
      changed = true;
    } else {
      var fromXp = catLevelFromXp(state.cat.xp);
      if (state.cat.level !== fromXp) { state.cat.level = fromXp; changed = true; }
    }
    if (typeof state.cat.maxRewardedLvl !== "number" || !isFinite(state.cat.maxRewardedLvl) || state.cat.maxRewardedLvl < state.cat.level) {
      state.cat.maxRewardedLvl = state.cat.level;
      changed = true;
    }
    if (typeof state.cat.missionsDone !== "number" || !isFinite(state.cat.missionsDone) || state.cat.missionsDone < 0) {
      state.cat.missionsDone = 0;
      changed = true;
    }
  }
  if (typeof state.lvlBonusMax !== "number" || !isFinite(state.lvlBonusMax)) {
    state.lvlBonusMax = lvlOf(state.xp || 0);
    changed = true;
  }
  if (state.gamifVer !== GAMIF_VER) {
    state.gamifVer = GAMIF_VER;
    // ثبت بی‌صدای دستاوردهایی که کاربر از قبل واجد شرایطشان بوده تا پاداش تکراری/اسپم نگیرد
    try { renderBadges({ silent: true }); } catch (e) {}
    changed = true;
  }
  if (changed) saveState();
  return changed;
}

function renderCat() {
  ensureCat();
  if (state.gamifVer !== GAMIF_VER || typeof state.cat.xp !== "number") migrateGamificationV4();
  if (!$("catArena")) return;
  var cat = state.cat;
  var prog = catProgress(cat);
  var stage = prog.stage;
  var level = prog.level;
  var daily = dayStats(todayKey());
  $("catNameTxt").textContent = cat.name ? cat.name : "گربه من";
  $("catStageLbl").textContent = "مرحله " + toFa(stage + 1) + " از " + toFa(CAT_STAGES.length) + ": " + CAT_STAGES[stage].name + " — " + CAT_STAGES[stage].hint;

  // نشان پرستیژ برای سطح ۱۰ و بالاتر
  var pBadge = $("catPrestigeBadge");
  if (pBadge) {
    var pTitle = catPrestigeTitle(level);
    if (pTitle) { pBadge.textContent = pTitle; pBadge.style.display = "inline-block"; }
    else { pBadge.style.display = "none"; }
  }

  // بنر پیش‌نمایش زنده فروشگاه
  var pBan = $("catPreviewBanner");
  if (pBan) {
    if (catPreview && catPreview.item) {
      pBan.textContent = "";
      var ps = document.createElement("span");
      ps.textContent = "👁 پیش‌نمایش: " + catPreview.item.icon + " " + catPreview.item.name;
      var pb = document.createElement("button");
      pb.type = "button";
      pb.textContent = "بستن پیش‌نمایش";
      pb.addEventListener("click", catClearPreview);
      pBan.appendChild(ps);
      pBan.appendChild(pb);
      pBan.style.display = "flex";
    } else {
      pBan.style.display = "none";
    }
  }

  // 😺 حال گربه
  var moodNow = catMoodInfo(cat);
  var moodEl = $("catMood");
  if (moodEl) {
    moodEl.textContent = "";
    var moodIco = document.createElement("span");
    moodIco.className = "cat-mood-ico";
    moodIco.textContent = moodNow.ico;
    var moodTxt = document.createElement("span");
    moodTxt.textContent = moodNow.txt;
    moodEl.appendChild(moodIco);
    moodEl.appendChild(moodTxt);
  }

  // نوار XP اختصاصی رشد گربه
  $("catLevelNum").textContent = toFa(level);
  $("catLevelFill").style.width = prog.pct + "%";
  $("catLevelPct").textContent = toFa(prog.pct) + "٪";
  if ($("catStagesDoneLbl")) $("catStagesDoneLbl").textContent = "مراحل تکامل: " + toFa(prog.stagesDone) + " از " + toFa(CAT_STAGES.length);
  if ($("catXpLbl")) $("catXpLbl").textContent = toFa(prog.curInLevel) + " از " + toFa(prog.needInLevel) + " XP گربه";
  if ($("catXpRemainLbl")) $("catXpRemainLbl").textContent = toFa(prog.remaining) + " XP تا سطح " + toFa(level + 1);
  var levelTrack = $("catLevelFill").parentNode;
  levelTrack.setAttribute("aria-valuenow", String(prog.pct));
  levelTrack.setAttribute("aria-valuetext", toFa(prog.curInLevel) + " از " + toFa(prog.needInLevel) + " XP گربه");

  var goal = $("catDailyGoal");
  if (goal) {
    goal.className = "cat-daily-goal" + (cat.levelDay === todayKey() ? " done" : "");
    if (cat.levelDay === todayKey()) goal.textContent = "✅ پاداش ویژه‌ی تکمیل امروز (+۲۵ XP گربه و +۱۰ سکه) دریافت شد! با کارهای بیشتر، بازی ذهن، پومودورو و مراقبت همچنان XP گربه می‌گیری.";
    else if (!daily.total) goal.textContent = "تکمیل همه‌ی کارهای امروز: +۲۵ XP ویژه رشد گربه و +۱۰ سکه (علاوه بر XP هر کار، مأموریت و پومودورو).";
    else goal.textContent = "پاداش ویژه تکمیل روز (" + toFa(daily.done) + " از " + toFa(daily.total) + " کار): +۲۵ XP رشد گربه و +۱۰ سکه";
  }

  // پیش‌نمایش مرحله بعدی تکامل (یا پرستیژ پس از مرحله ۱۰)
  var nextCard = $("catNextEvoCard");
  if (nextCard) {
    nextCard.textContent = "";
    var nh = document.createElement("h3");
    nh.className = "section-title";
    nh.textContent = stage < CAT_STAGES.length - 1 ? "مرحله بعدی تکامل" : "رشد فراتر از افسانه (پرستیژ)";
    nextCard.appendChild(nh);
    var nw = document.createElement("div");
    nw.className = "cat-next-evo";
    var nextStageIdx = Math.min(CAT_STAGES.length - 1, stage + 1);
    var nImg = document.createElement("img");
    nImg.className = "cat-next-thumb" + (stage < CAT_STAGES.length - 1 ? " locked-blur" : "");
    var nBase = "cat-stage-" + (nextStageIdx + 1 < 10 ? "0" + (nextStageIdx + 1) : String(nextStageIdx + 1));
    nImg.src = nBase + ".webp";
    nImg.alt = CAT_STAGES[nextStageIdx].name;
    nImg.onerror = function () { if (!nImg.dataset.fb) { nImg.dataset.fb = "1"; nImg.src = nBase + ".jpg"; } };
    var nInfo = document.createElement("div");
    nInfo.className = "cat-next-info";
    var nb = document.createElement("b");
    var nsm = document.createElement("small");
    var nrew = document.createElement("span");
    nrew.className = "cat-next-reward";
    if (stage < CAT_STAGES.length - 1) {
      nb.textContent = "مرحله " + toFa(nextStageIdx + 1) + ": " + CAT_STAGES[nextStageIdx].name + " (" + CAT_STAGES[nextStageIdx].unlock + ")";
      nsm.textContent = CAT_STAGES[nextStageIdx].hint + " · فقط " + toFa(prog.remaining) + " XP گربه تا باز شدن";
      nrew.textContent = "🎁 " + CAT_STAGES[nextStageIdx].reward;
    } else {
      var nextMilestone = level < 15 ? 15 : level < 20 ? 20 : level < 30 ? 30 : level + 5;
      nb.textContent = "سطح بعدی: سطح " + toFa(level + 1) + " · هدف بعدی: سطح " + toFa(nextMilestone);
      nsm.textContent = "همه‌ی ۱۰ ظاهر تکامل باز شدند! با بالا رفتن سطح، عنوان‌های ویژه، هاله‌ی طلایی و سکه‌ی ارتقا می‌گیری (" + toFa(prog.remaining) + " XP تا سطح بعد).";
      nrew.textContent = "🎁 +۱۵ سکه در هر سطح + عنوان‌های پرستیژ";
    }
    nInfo.appendChild(nb);
    nInfo.appendChild(nsm);
    nInfo.appendChild(nrew);
    nw.appendChild(nImg);
    nw.appendChild(nInfo);
    nextCard.appendChild(nw);
  }

  var hint = $("catActionsHint");
  if (hint) hint.textContent = "هر مراقبت: +۴ XP گربه و +۲ XP حساب · قیمت‌ها ثابت و شفاف · 🔥 استمرار مراقبت: " + toFa((state.catCare && state.catCare.streak) || 0) + " روز (رکورد " + toFa((state.catCare && state.catCare.best) || 0) + ")";

  // 🏠 اتاق گربه — دیوار، کف، دکورها (+ پیش‌نمایش زنده در صورت انتخاب)
  var arena = $("catArena");
  arena.textContent = "";
  var room = document.createElement("div");
  room.className = "cat-room" + (level >= 10 ? " prestige-aura" : "");
  var decorList = (cat.decor || []).slice();
  if (catPreview && catPreview.kind === "dec" && decorList.indexOf(catPreview.item.id) === -1) decorList.push(catPreview.item.id);
  for (var di = 0; di < CAT_DECOR.length; di++) {
    if (decorList.indexOf(CAT_DECOR[di].id) === -1) continue;
    var dspan = document.createElement("span");
    dspan.className = "cat-decor " + CAT_DECOR[di].cls;
    dspan.textContent = CAT_DECOR[di].icon;
    dspan.title = CAT_DECOR[di].name;
    room.appendChild(dspan);
  }
  var wrap = document.createElement("div");
  wrap.className = "cat-art cat-pettable";
  wrap.title = "کلیک = نوازش رایگان";
  var img = document.createElement("img");
  var catBase = "cat-stage-" + (stage + 1 < 10 ? "0" + (stage + 1) : String(stage + 1));
  img.src = catBase + ".webp";
  img.alt = CAT_STAGES[stage].name;
  img.decoding = "async";
  img.loading = "eager";
  img.width = 300;
  img.height = 220;
  img.onerror = function () {
    if (!img.dataset.fb) { img.dataset.fb = "1"; img.src = catBase + ".jpg"; return; }
    wrap.textContent = "";
    wrap.innerHTML = catSvg(stage, { toys: cat.toys, sleeping: cat.e < 15 });
  };
  wrap.appendChild(img);
  if (cat.e < 15) {
    img.className = "cat-art-sleep";
    var zz = document.createElement("span");
    zz.className = "cat-zzz";
    zz.textContent = "💤";
    wrap.appendChild(zz);
  }
  // 👗 لباس‌ها روی خود گربه (+ پیش‌نمایش زنده)
  var clothesList = (cat.clothes || []).slice();
  if (catPreview && catPreview.kind === "cl" && clothesList.indexOf(catPreview.item.id) === -1) clothesList.push(catPreview.item.id);
  for (var cl2 = 0; cl2 < CAT_CLOTHES.length; cl2++) {
    if (clothesList.indexOf(CAT_CLOTHES[cl2].id) === -1) continue;
    var cspan = document.createElement("span");
    cspan.className = "cat-cloth " + CAT_CLOTHES[cl2].cls;
    cspan.textContent = CAT_CLOTHES[cl2].icon;
    cspan.title = CAT_CLOTHES[cl2].name;
    wrap.appendChild(cspan);
  }
  var ownedToys = (cat.toys || []).slice();
  if (catPreview && catPreview.kind === "toy" && ownedToys.indexOf(catPreview.item.id) === -1) ownedToys.push(catPreview.item.id);
  if (ownedToys.length) {
    var tb = document.createElement("div");
    tb.className = "cat-toys";
    for (var ti = 0; ti < TOYS.length; ti++) {
      if (ownedToys.indexOf(TOYS[ti].id) === -1) continue;
      var chip = document.createElement("span");
      chip.textContent = TOYS[ti].icon;
      tb.appendChild(chip);
    }
    if (tb.childNodes.length) wrap.appendChild(tb);
  }
  wrap.addEventListener("click", function () { catTapPurr(); });
  arena.appendChild(room);
  room.appendChild(wrap);

  // 🎁 مأموریت مراقبت امروز
  var mBox = $("catMissionBox");
  if (mBox) {
    var mdef = catMissionToday();
    var mst = state.catMission;
    mBox.textContent = "";
    mBox.className = "cat-mission" + (mst && mst.done && mst.day === todayKey() ? " done" : "");
    var mIco = document.createElement("span");
    mIco.className = "cat-mission-ico";
    mIco.textContent = mdef.ico;
    var mTxt = document.createElement("div");
    mTxt.className = "cat-mission-txt";
    var mT1 = document.createElement("b");
    mT1.textContent = mdef.txt;
    var mT2 = document.createElement("small");
    if (mst && mst.done && mst.day === todayKey()) {
      mT2.textContent = "✅ انجام شد — +" + toFa(mdef.coins) + " سکه، +" + toFa(mdef.xp) + " XP حساب و +" + toFa(mdef.catXp || 15) + " XP گربه دریافت شد";
    } else {
      var progTxt = "";
      if (mdef.need) {
        var pr1 = [];
        for (var mk in mdef.need) {
          if (!Object.prototype.hasOwnProperty.call(mdef.need, mk)) continue;
          var dd = catActionDef(mk);
          pr1.push((dd ? dd.name : mk) + " " + toFa(Math.min(catActCount(cat, mk), mdef.need[mk])) + "/" + toFa(mdef.need[mk]));
        }
        progTxt = pr1.join(" + ");
      }
      if (mdef.anyOf) {
        var parts2 = [];
        for (var a3 = 0; a3 < mdef.anyOf.length; a3++) {
          var pr2 = [];
          for (var mk3 in mdef.anyOf[a3]) {
            if (!Object.prototype.hasOwnProperty.call(mdef.anyOf[a3], mk3)) continue;
            var dd3 = catActionDef(mk3);
            pr2.push((dd3 ? dd3.name : mk3) + " " + toFa(Math.min(catActCount(cat, mk3), mdef.anyOf[a3][mk3])) + "/" + toFa(mdef.anyOf[a3][mk3]));
          }
          parts2.push(pr2.join(" + "));
        }
        progTxt = parts2.join(" یا ");
      }
      mT2.textContent = "پیشرفت: " + progTxt + " · پاداش: +" + toFa(mdef.coins) + " سکه، +" + toFa(mdef.xp) + " XP و +" + toFa(mdef.catXp || 15) + " XP گربه";
    }
    mTxt.appendChild(mT1);
    mTxt.appendChild(mT2);
    mBox.appendChild(mIco);
    mBox.appendChild(mTxt);
  }
  // آمار
  var st = $("catStats");
  st.textContent = "";
  st.appendChild(catStatRow("❤️", "سلامت", cat.h, "linear-gradient(90deg,#f87171,#ef4444)"));
  st.appendChild(catStatRow("⚡", "انرژی", cat.e, "linear-gradient(90deg,#fbbf24,#f59e0b)"));
  st.appendChild(catStatRow("😊", "شادی", cat.j, "linear-gradient(90deg,#4ade80,#22c55e)"));
  st.appendChild(catStatRow("🧼", "تمیزی", cat.c, "linear-gradient(90deg,#38bdf8,#0ea5e9)"));
  // دکمه‌های مراقبت با شفافیت هزینه، اثر و سقف باقی‌مانده
  var acts = $("catActions");
  acts.textContent = "";
  for (var a = 0; a < CAT_ACTIONS.length; a++) {
    var act = CAT_ACTIONS[a];
    var left = catActRemaining(cat, act.id);
    var cost = catActionCost(act);
    var b = document.createElement("button");
    b.type = "button"; b.className = "cat-act " + act.tier;
    if (left <= 0 || (state.coins || 0) < cost) b.className += " dim";
    if (left <= 0) b.disabled = true;
    b.innerHTML = '<span class="cai">' + act.ico + '</span><span class="can">' + act.name + '</span>' +
      '<span class="cac">' + COIN_ICON + '<b>' + toFa(cost) + '</b></span>' +
      '<span class="cam">+' + toFa(act.gain) + ' ' + (act.statIco || '') + ' · باقی ' + toFa(left) + '</span>';
    (function (def) { b.addEventListener("click", function () { catDoAction(def.id); }); })(act);
    acts.appendChild(b);
  }
  // سابقه رشد
  var devLbl = $("catDevLbl");
  if (devLbl) {
    var txt = "🌱 مجموع XP رشد گربه: " + toFa(prog.xp) + (cat.dev ? " · سابقه قدیمی: " + toFa(cat.dev) : "");
    devLbl.textContent = txt;
  }
  // فروشگاه سه‌بخشی حرفه‌ای
  var shop = $("catShop");
  shop.textContent = "";
  var shopTitle = document.createElement("h3");
  shopTitle.className = "section-title";
  shopTitle.textContent = "🛒 فروشگاه لباس، اسباب‌بازی و دکور";
  shop.appendChild(shopTitle);
  var shopHint = document.createElement("p");
  shopHint.className = "card-hint";
  shopHint.style.marginBottom = "8px";
  shopHint.textContent = "روی «👁» بزن تا قبل از خرید روی گربه یا اتاق پیش‌نمایش ببینی. هر خرید +۱۰ XP گربه و +۸ XP حساب می‌دهد.";
  shop.appendChild(shopHint);
  shop.appendChild(catShopGroup("🧸 اسباب‌بازی", TOYS, cat.toys || [], "toy"));
  shop.appendChild(catShopGroup("👗 لباس و اکسسوری", CAT_CLOTHES, cat.clothes || [], "cl"));
  shop.appendChild(catShopGroup("🪴 دکور اتاق", CAT_DECOR, cat.decor || [], "dec"));
  if (!cat.name) {
    catMsg("این بچه‌گربه کوچولو رو از خیابون نجات دادی! یه اسم بهش بده 👇");
    var nmBtn = document.createElement("button");
    nmBtn.type = "button"; nmBtn.className = "gb-btn"; nmBtn.textContent = "🏷️ اسم بده";
    nmBtn.addEventListener("click", catNameAsk);
    shop.appendChild(nmBtn);
  }
  // 🏅 دستاوردهای گربه
  var achGrid = $("catAchGrid");
  if (achGrid) {
    achGrid.textContent = "";
    for (var bi2 = 0; bi2 < BADGES.length; bi2++) {
      var bd2 = BADGES[bi2];
      if (!bd2.catAch) continue;
      var unlocked = !!state.badges[bd2.id];
      var itemEl = document.createElement("div");
      itemEl.className = "cat-ach-item " + (unlocked ? "unlocked" : "locked");
      var icoEl = document.createElement("span");
      icoEl.className = "cat-ach-ico";
      icoEl.textContent = unlocked ? bd2.icon : "🔒";
      var txtEl = document.createElement("div");
      var bEl = document.createElement("b");
      bEl.textContent = bd2.name;
      var sEl = document.createElement("small");
      sEl.textContent = bd2.hint + (bd2.rewardCoins ? " · +" + toFa(bd2.rewardCoins) + " سکه" : "");
      txtEl.appendChild(bEl);
      txtEl.appendChild(sEl);
      itemEl.appendChild(icoEl);
      itemEl.appendChild(txtEl);
      achGrid.appendChild(itemEl);
    }
  }
  // 📜 تاریخچه رشد
  var logBody = $("catLogBody");
  if (logBody) {
    logBody.textContent = "";
    var log = Array.isArray(state.catLog) ? state.catLog : [];
    if (!log.length) {
      var le = document.createElement("div");
      le.className = "plan-empty";
      le.textContent = "هنوز رویدادی ثبت نشده — با اولین ارتقای سطح یا خرید، این‌جا پر می‌شود 🌱";
      logBody.appendChild(le);
    }
    for (var lg = 0; lg < log.length && lg < 20; lg++) {
      var lrow = document.createElement("div");
      lrow.className = "cat-log-row";
      var lico = document.createElement("span");
      lico.className = "cat-log-ico";
      lico.textContent = log[lg].ico;
      var ltxt = document.createElement("span");
      ltxt.className = "cat-log-txt";
      ltxt.textContent = log[lg].txt;
      var ldate = document.createElement("span");
      ldate.className = "cat-log-date";
      try { ldate.textContent = faDate(dateKey(new Date(log[lg].t))); } catch (e5) { ldate.textContent = ""; }
      lrow.appendChild(lico);
      lrow.appendChild(ltxt);
      lrow.appendChild(ldate);
      logBody.appendChild(lrow);
    }
  }
}

// خرید مشترک اسباب‌بازی/لباس/دکور — با بررسی شرط باز شدن و موجودی سکه
function catBuyItem(kind, item) {
  ensureCat();
  var arr = kind === "cl" ? state.cat.clothes : kind === "dec" ? state.cat.decor : state.cat.toys;
  if (!arr) return false;
  if (arr.indexOf(item.id) !== -1) return false;
  var ul = catItemUnlocked(item, state.cat);
  if (!ul.ok) { catMsg("🔒 " + ul.reason); return false; }
  var price = catItemCost(item.price);
  if ((state.coins || 0) < price) { catMsg("سکه کافی نیست! (" + toFa(price - (state.coins || 0)) + " سکه کم داری)"); return false; }
  state.coins -= price;
  logTx("coins", -price, "خرید گربه: " + item.name, state.coins);
  arr.push(item.id);
  if (catPreview && catPreview.item && catPreview.item.id === item.id) catPreview = null;
  state.cat.j = Math.min(100, state.cat.j + 6);
  catLogPush(item.icon, item.name + " خریدی (-" + toFa(price) + " سکه)");
  saveState();
  addXp(8, "خرید برای گربه");
  addCatXp(10, "خرید برای گربه: " + item.name);
  renderCat();
  renderXpBits();
  catMsg(item.name + " خریدی! گربه‌ات ذوق کرد (+۱۰ XP گربه) 🎉");
  catFx("🎁", 4);
  haptic([20, 40, 20]);
  return true;
}

// یک گروه فروشگاه با کارت‌های حرفه‌ای (قیمت، وضعیت، شرط بازشدن، پیش‌نمایش)
function catShopGroup(title, catalog, owned, kind) {
  var box = document.createElement("div");
  var lbl = document.createElement("div");
  lbl.style.cssText = "font-size:.76rem;font-weight:700;color:var(--muted);margin:10px 0 4px";
  lbl.textContent = title;
  box.appendChild(lbl);
  var grid = document.createElement("div");
  grid.className = "shop-grid";
  var coinsNow = state.coins || 0;
  for (var gi = 0; gi < catalog.length; gi++) {
    var item = catalog[gi];
    var own = owned.indexOf(item.id) !== -1;
    var ul = catItemUnlocked(item, state.cat);
    var price = catItemCost(item.price);
    var canAfford = coinsNow >= price;
    var card = document.createElement("div");
    card.className = "shop-card" + (own ? " owned" : (!ul.ok ? " locked" : ""));
    var top = document.createElement("div");
    top.className = "shop-card-top";
    var ico = document.createElement("div");
    ico.className = "shop-ico";
    ico.textContent = item.icon;
    var meta = document.createElement("div");
    meta.className = "shop-meta";
    var nm = document.createElement("b");
    nm.textContent = item.name;
    var st = document.createElement("small");
    st.textContent = own ? "خریداری‌شده ✔" : ("قیمت: " + toFa(price) + " سکه");
    meta.appendChild(nm);
    meta.appendChild(st);
    top.appendChild(ico);
    top.appendChild(meta);
    card.appendChild(top);
    if (!own && !ul.ok) {
      var cond = document.createElement("div");
      cond.className = "shop-cond";
      cond.textContent = "🔒 " + ul.reason;
      card.appendChild(cond);
    } else if (!own && !canAfford) {
      var lack = document.createElement("div");
      lack.className = "shop-cond";
      lack.textContent = toFa(price - coinsNow) + " سکه کم داری";
      card.appendChild(lack);
    }
    var btns = document.createElement("div");
    btns.className = "shop-btns";
    if (own) {
      var okBtn = document.createElement("button");
      okBtn.type = "button";
      okBtn.className = "shop-buy-btn owned-btn";
      okBtn.disabled = true;
      okBtn.textContent = "✔ در مجموعه";
      btns.appendChild(okBtn);
    } else {
      var buyBtn = document.createElement("button");
      buyBtn.type = "button";
      buyBtn.className = "shop-buy-btn";
      buyBtn.disabled = !ul.ok || !canAfford;
      buyBtn.textContent = !ul.ok ? "🔒 قفل" : (!canAfford ? "سکه کم" : "خرید (" + toFa(price) + ")");
      (function (it, k) {
        buyBtn.addEventListener("click", function () { catBuyItem(k, it); });
      })(item, kind);
      var prevBtn = document.createElement("button");
      prevBtn.type = "button";
      prevBtn.className = "shop-prev-btn";
      prevBtn.title = "پیش‌نمایش روی گربه";
      prevBtn.textContent = "👁";
      (function (it, k) {
        prevBtn.addEventListener("click", function () { catPreviewItem(k, it); });
      })(item, kind);
      btns.appendChild(buyBtn);
      btns.appendChild(prevBtn);
    }
    card.appendChild(btns);
    grid.appendChild(card);
  }
  box.appendChild(grid);
  return box;
}

var catTapLast = 0;
function catTapPurr() {
  var now = Date.now();
  if (now - catTapLast < 600) return;
  catTapLast = now;
  var arena = $("catArena");
  if (arena) {
    for (var i = 0; i < 2; i++) {
      var hrt = document.createElement("div");
      hrt.className = "purr-heart";
      hrt.textContent = "💗";
      hrt.style.left = (30 + Math.random() * 40) + "%";
      hrt.style.top = (20 + Math.random() * 40) + "%";
      arena.appendChild(hrt);
      (function (f) { setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 1600); })(hrt);
    }
  }
  var artEl = document.querySelector("#catArena .cat-art");
  if (artEl) { artEl.classList.remove("cat-hop"); void artEl.offsetWidth; artEl.classList.add("cat-hop"); }
  catMsg("خرخرخر… 🥰 (برای افزایش شادی از دکمه‌ی «محبت» استفاده کن)");
  haptic(10);
}

function catNameAsk() {
  var cat = state.cat;
  if (cat.name) return;
  var nm = window.prompt("به بچه‌گربه‌ات چه اسمی بدهی؟", "میو");
  if (nm === null) return;
  cat.name = (nm || "").trim().slice(0, 20) || "میو";
  saveState();
  renderCat();
  catFx("💖", 4);
}

function catCare(stat, amount, msgTxt, fx, cost, actionId) {
  ensureCat();
  var def = actionId ? catActionDef(actionId) : null;
  if (def) {
    if (catActRemaining(state.cat, def.id) <= 0) {
      catMsg(def.id === "pet" ? "فرصت‌های محبت تمام شد؛ استفاده‌نشده‌ها برای روزهای بعد حفظ می‌شوند." : "سقف امروزِ «" + def.name + "» پر شد؛ فردا ادامه بده ⏳");
      return false;
    }
    cost = catActionCost(def);
  }
  if (cost && (state.coins || 0) < cost) {
    catMsg("سکه کافی نداری — بازی کن، کار تیک بزن یا مأموریت بگیر تا سکه بیاد");
    return false;
  }
  if (cost) { state.coins -= cost; logTx("coins", -cost, "مراقبت گربه: " + (def ? def.name : stat), state.coins); }
  if (def) {
    state.cat.actsDay = todayKey();
    if (!state.cat.acts) state.cat.acts = {};
    state.cat.acts[def.id] = (state.cat.acts[def.id] || 0) + 1;
    if (def.id === "play") state.cat.playedToday = (state.cat.playedToday || 0) + 1;
  }
  state.cat[stat] = Math.max(catStatFloor(state.cat), Math.min(100, state.cat[stat] + amount));
  state.cat.careToday = (state.cat.careToday || 0) + 1;
  state.cat.last = Date.now();
  catCareStreakTouch();
  catMissionCheck();
  saveState();
  renderCat();
  renderXpBits();
  if (msgTxt) catMsg(msgTxt);
  if (fx) catFx(fx, 3);
  // انیمیشن واکنش به مراقبت — جهش کوچک گربه
  var artEl = document.querySelector("#catArena .cat-art");
  if (artEl) {
    artEl.classList.remove("cat-hop");
    void artEl.offsetWidth;
    artEl.classList.add("cat-hop");
  }
  haptic(15);
  addXp(2, "مراقبت از گربه");
  addCatXp(4, "مراقبت از گربه: " + (def ? def.name : stat));
  checkMissions();
  return true;
}

var CAT_ACTION_MSG = {
  feed: ["نوش جان! گربه‌ات سیر شد 🍽️", "😋"],
  water: ["آب خورد و سرحال شد 💧", "💦"],
  bath: ["پسندیده و خوش‌بو شد! 🧼", "🧼"],
  brush: ["موهاش نرم و مرتب شد ✨", "✨"],
  play: ["ذوق‌زده شد! 🎉", "💖"],
  pet: ["خرخرخر… عاشقتم می‌گه 🥰", "💖"]
};

function catDoAction(id) {
  ensureCat();
  var def = catActionDef(id);
  if (!def) return;
  var msg = CAT_ACTION_MSG[id] || ["", ""];
  var ok = catCare(def.stat, def.gain, msg[0], msg[1], catActionCost(def), def.id);
  if (!ok) return;
  if (id === "brush") state.cat.j = Math.min(100, state.cat.j + 2);
  if (id === "play") state.cat.h = Math.min(100, state.cat.h + 2);
  if (id === "pet") {
    state.cat.e = Math.min(100, state.cat.e + 1);
    var arena = $("catArena");
    if (arena) {
      for (var i = 0; i < 3; i++) {
        var hrt = document.createElement("div");
        hrt.className = "purr-heart";
        hrt.textContent = "💗";
        hrt.style.left = (30 + Math.random() * 40) + "%";
        hrt.style.top = (20 + Math.random() * 40) + "%";
        arena.appendChild(hrt);
        (function (f) { setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 1600); })(hrt);
      }
    }
  }
  saveState();
  renderCat();
}

/* ==================# 👤 پروفایل و تب‌ها #================== */

var PF_AVS = ["😺", "🦊", "🐼", "🐯", "🦉", "🐙", "🦖", "🐳"];
var PF_COLS = ["#6366f1", "#ec4899", "#10b981", "#f59e0b", "#0ea5e9", "#8b5cf6"];

function renderProfile() {
  if (!$("pfAvRow")) return;
  ensureProfile();
  var row = $("pfAvRow");
  row.textContent = "";
  var avTitle = document.createElement("div");
  avTitle.style.cssText = "font-size:.8rem;color:var(--muted);margin-top:4px";
  avTitle.textContent = "آواتارت (ایموجی):";
  row.appendChild(avTitle);
  var avRow = document.createElement("div"); avRow.className = "pf-avs";
  for (var i = 0; i < PF_AVS.length; i++) {
    var av = PF_AVS[i];
    var b = document.createElement("button");
    b.type = "button"; b.className = "pf-av" + (state.profile.av === av ? " sel" : "");
    b.textContent = av;
    (function (a) { b.addEventListener("click", function () { state.profile.av = a; saveState(); renderProfile(); }); })(av);
    avRow.appendChild(b);
  }
  row.appendChild(avRow);
  var colTitle = document.createElement("div");
  colTitle.style.cssText = "font-size:.8rem;color:var(--muted);margin-top:10px";
  colTitle.textContent = "رنگ پروفایل:";
  row.appendChild(colTitle);
  var colRow = document.createElement("div"); colRow.className = "pf-avs";
  for (var c = 0; c < PF_COLS.length; c++) {
    var col = PF_COLS[c];
    var cb = document.createElement("button");
    cb.type = "button"; cb.className = "pf-av" + (state.profile.col === col ? " sel" : "");
    cb.style.background = col; cb.textContent = state.profile.col === col ? "✔" : "";
    (function (cc) { cb.addEventListener("click", function () { state.profile.col = cc; saveState(); renderProfile(); }); })(col);
    colRow.appendChild(cb);
  }
  row.appendChild(colRow);
  if ($("pfName") && document.activeElement !== $("pfName")) $("pfName").value = state.myName || "";
  var pvR = myPrivacy();
  if ($("privShare")) $("privShare").checked = pvR.share;
  if ($("privName")) $("privName").checked = pvR.name;
  if ($("privScore")) $("privScore").checked = pvR.score;
  if ($("privMedals")) $("privMedals").checked = pvR.medals;
  if ($("privCat")) $("privCat").checked = pvR.cat;
  if ($("privFeed")) $("privFeed").checked = pvR.feed;
  if ($("privOnline")) $("privOnline").checked = pvR.online;
  // آمار خلاصه
  var st = $("pfStats");
  st.textContent = "";
  var bestStreak = 0;
  for (var t = 0; t < state.tasks.length; t++) {
    if (state.tasks[t].rep !== true) continue;
    var info = streakInfo(state.tasks[t].id, state.tasks[t]);
    if (info.n > bestStreak) bestStreak = info.n;
  }
  var stats = [
    [toFa(totalDoneCount()), "تیک کل"],
    [toFa(bestStreak), "بهترین زنجیره"],
    [toFa(lvlOf(state.xp || 0)), "سطح"],
    [toFa(state.xp || 0), "XP"],
    [toFa(state.coins || 0), "سکه طلایی"],
    [toFa(Object.keys(state.badges).length), "نشان"]
  ];
  for (var s = 0; s < stats.length; s++) {
    var cell = document.createElement("div");
    cell.className = "pf-stat";
    var b1 = document.createElement("b"); b1.textContent = stats[s][0];
    var sp = document.createElement("span"); sp.textContent = stats[s][1];
    cell.appendChild(b1); cell.appendChild(sp);
    st.appendChild(cell);
  }
  renderXpBits();
  renderLedger();
}

function ensureProfile() {
  if (!state.profile) { state.profile = { av: "😺", col: "#6366f1" }; saveState(); }
}

var TABS = ["home", "calendar", "club", "mind", "cat", "links", "profile"];

function switchTab(tab) {
  if (TABS.indexOf(tab) === -1) tab = "home";
  for (var i = 0; i < TABS.length; i++) {
    var el = $("tab" + TABS[i].charAt(0).toUpperCase() + TABS[i].slice(1));
    if (el) el.style.display = TABS[i] === tab ? "" : "none";
  }
  var nav = $("mainNav");
  if (nav) {
    var navTab = tab === "mind" ? "cat" : (tab === "links" ? "profile" : tab);
    var btns = nav.querySelectorAll("button");
    for (var b = 0; b < btns.length; b++) btns[b].className = btns[b].dataset.tab === navTab ? "active" : "";
  }
  state.tab = tab;
  scheduleSave();
  try { window.scrollTo(0, 0); } catch (e) {}
  if (tab === "cat") renderCat();
  if (tab === "mind") renderMind();
  if (tab === "profile") renderProfile();
  if (tab === "home") renderMissions();
  if (tab === "calendar") renderCalendar();
}

/* ==================# ☁️ لایه ابری (Firebase) #================== */

var CLOUD = { ok: false, inited: false, uid: null, me: null, friends: {}, lb: "day", pushT: null, rooms: {}, feed: [], pollT: null, feedT: null, warned: false, lastPush: null };

var CLOUD_CFG = { apiKey: "AIzaSyBOehoq13MT296i41UMbd0d39hnQHwZ6FI", authDomain: "karhaye-roozane.firebaseapp.com", projectId: "karhaye-roozane", appId: "1:388429335273:web:162787fc71faf67b703e78" };

function cloudSetStatus(t) { var el = $("cloudStatus"); if (el) el.textContent = t; }

// Firebase به‌صورت Async لود می‌شود تا اپ منتظر CDN نماند (آفلاین هم کار کند)
var firebaseLoadPromise = null;
function loadFirebase() {
  if (firebaseLoadPromise) return firebaseLoadPromise;
  if (window.KR_CF_ADAPTER && window.KR_CF_ADAPTER.shouldUse()) {
    firebaseLoadPromise = window.KR_CF_ADAPTER.install().then(function () {
      cloudInit();
    }).catch(function () {
      cloudSetStatus("☁️ آفلاین");
    });
    return firebaseLoadPromise;
  }
  if (typeof firebase !== "undefined") {
    firebaseLoadPromise = Promise.resolve();
    cloudInit();
    return firebaseLoadPromise;
  }
  var srcs = [
    "https://www.gstatic.com/firebasejs/10.12.5/firebase-app-compat.js",
    "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth-compat.js",
    "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore-compat.js"
  ];
  firebaseLoadPromise = srcs.reduce(function (p, src) {
    return p.then(function () {
      return new Promise(function (resolve) {
        var sc = document.createElement("script");
        sc.src = src;
        sc.async = true;
        sc.onload = function () { resolve(); };
        sc.onerror = function () { resolve(); };
        document.head.appendChild(sc);
      });
    });
  }, Promise.resolve()).then(function () {
    if (typeof firebase !== "undefined") cloudInit();
    else cloudSetStatus("☁️ آفلاین");
  });
  return firebaseLoadPromise;
}

function cloudInit() {
  if (CLOUD.inited) return;
  if (typeof firebase === "undefined") { cloudSetStatus("☁️ آفلاین"); return; }
  try {
    if (!firebase.apps.length) firebase.initializeApp(CLOUD_CFG);
    CLOUD.db = firebase.firestore();
    CLOUD.auth = firebase.auth();
  } catch (e) { cloudSetStatus("☁️ خطا در اتصال"); return; }
  CLOUD.inited = true;
  cloudSetStatus("☁️ ورود…");
  CLOUD.auth.onAuthStateChanged(function (u) {
    if (!u) {
      CLOUD.ok = false; CLOUD.uid = null; CLOUD.me = null; CLOUD.lastPush = null;
      if (CLOUD.pollT) { clearInterval(CLOUD.pollT); CLOUD.pollT = null; }
    if (CLOUD.feedT) { clearInterval(CLOUD.feedT); CLOUD.feedT = null; }
      ACCOUNT.user = null;
      renderAccount();
      // بعد از خروج، به‌صورت مهمان (ناشناس) دوباره وصل شو تا باشگاه از کار نیفتد
      if (!CLOUD.anonPending) {
        CLOUD.anonPending = true;
        setTimeout(function () {
          CLOUD.anonPending = false;
          if (CLOUD.auth.currentUser) return;
          CLOUD.auth.signInAnonymously().catch(function () { cloudSetStatus("☁️ آفلاین"); });
        }, 0);
      }
      return;
    }
    if (!acctOnAuth(u)) return;
    cloudAttachUser(u);
  });
}

// اتصال/به‌روزرسانی وضعیت ابریِ کاربر (هم از رویداد Auth، هم مستقیم بعد از ورود)
function cloudAttachUser(u) {
  if (!CLOUD.db || !u) return;
  CLOUD.uid = u.uid;
  CLOUD.lastPush = null;
  var ref = CLOUD.db.collection("users").doc(u.uid);
  ref.get().then(function (d) {
    if (d.exists) {
      CLOUD.me = d.data();
      // همگام‌سازی نام/آواتار محلی
      if (state.myName && CLOUD.me.name !== state.myName) cloudPush(true);
    } else {
      CLOUD.me = { name: (state.myName || "کاربر").slice(0, 40), av: (state.profile && state.profile.av) || "😺", col: (state.profile && state.profile.col) || "#6366f1", invite: cloudInviteCode(u.uid), friends: [], xp: 0, day: 0, week: 0, days: {}, privacy: { share: state.privacy.share !== false }, cat: cloudCatBits(), created: Date.now() };
      ref.set(CLOUD.me).then(function () {
        // ثبت کد دعوت برای جستجو
        CLOUD.db.collection("invites").doc(CLOUD.me.invite).set({ uid: u.uid, exp: Date.now() + 30 * 86400000 }).catch(function () {});
      }).catch(function () {});
    }
    CLOUD.ok = true;
    cloudSetStatus("☁️ آنلاین ✅");
    if (typeof acctInfraRender === "function") acctInfraRender();
    cloudPush(true);
    cloudRenewInvite();
    cloudEnsureFriendLinks();
    cloudLoadFriends();
    cloudMigrateLegacyFeed();
    cloudLoadFriendsFeed();
    renderCloud();
    cloudStartPoll();
    cloudCleanupRooms();
    cloudHandleParam();
    if (typeof syncBoot === "function") syncBoot();
  }).catch(function (e) { cloudSetStatus("☁️ خطا: " + (e.code || "").replace("permission-denied", "اجازه نیست")); });
}

// کد دعوت با تاریخ انقضا؛ هر بار ورود تا ۳۰ روز دیگر تمدید می‌شود
function cloudRenewInvite() {
  if (!CLOUD.ok || !CLOUD.me || !CLOUD.me.invite) return;
  CLOUD.db.collection("invites").doc(CLOUD.me.invite).set({
    uid: CLOUD.uid,
    exp: Date.now() + 30 * 86400000
  }, { merge: true }).catch(function () {});
}

/* ---- حساب کاربری واقعی (ایمیل/گوگل) + اتصال مهمان ---- */

var ACCOUNT = { user: null, busy: false };

function acctArchiveKey(uid) { return STORAGE_KEY + "::u:" + uid; }

function acctArchive(uid) {
  if (!uid || lockState.key) return;
  try { window.localStorage.setItem(acctArchiveKey(uid), JSON.stringify(state)); } catch (e) {}
}

function acctLoadArchive(uid) {
  try {
    var raw = window.localStorage.getItem(acctArchiveKey(uid));
    if (!raw || raw.indexOf(LOCK_PREFIX) === 0) return null;
    var obj = JSON.parse(raw);
    return (obj && typeof obj === "object") ? obj : null;
  } catch (e) { return null; }
}

function acctClearArchive(uid) {
  try { window.localStorage.removeItem(acctArchiveKey(uid)); } catch (e) {}
}

// نگه‌داشتن حداکثر ۳ نسخه‌ی نجات تا localStorage شلوغ نشود
function acctPruneRescues() {
  try {
    var keys = [];
    for (var i = 0; i < window.localStorage.length; i++) {
      var k = window.localStorage.key(i);
      if (k && k.indexOf(STORAGE_KEY + "::rescue:") === 0) keys.push(k);
    }
    keys.sort();
    while (keys.length > 3) { window.localStorage.removeItem(keys.shift()); }
  } catch (e) {}
}

function acctIsEmptyish(st) {
  return (!st.tasks || st.tasks.length === 0)
    && (!st.history || Object.keys(st.history).length === 0)
    && !((st.xp || 0) > 0);
}

function acctSetMsg(txt, ok) {
  var el = $("acctMsg");
  if (!el) return;
  el.textContent = txt || "";
  el.className = "acct-msg" + (ok ? " ok" : "");
}

var ACCT_BTNS = ["acctSignIn", "acctSignUp", "acctGoogle", "acctReset", "acctSignOut", "acctDelete"];

function acctBusy(on) {
  ACCOUNT.busy = !!on;
  for (var i = 0; i < ACCT_BTNS.length; i++) {
    var b = $(ACCT_BTNS[i]);
    if (b) b.disabled = !!on;
  }
}

function acctErr(e) {
  var c = (e && e.code) || "";
  var map = {
    "auth/invalid-email": "ایمیل معتبر نیست ❌",
    "auth/missing-password": "رمز را وارد کن ❌",
    "auth/weak-password": "رمز حداقل ۶ کاراکتر باشد ❌",
    "auth/email-already-in-use": "این ایمیل قبلاً ثبت شده — «ورود» را بزن ✅",
    "auth/credential-already-in-use": "این ایمیل قبلاً حساب دارد — «ورود» را بزن ✅",
    "auth/wrong-password": "ایمیل یا رمز درست نیست ❌",
    "auth/invalid-credential": "ایمیل یا رمز درست نیست ❌",
    "auth/user-not-found": "حسابی با این ایمیل نیست — «ساخت حساب» را بزن",
    "auth/too-many-requests": "تلاش زیاد — چند دقیقه بعد دوباره امتحان کن ⏳",
    "auth/network-request-failed": "اینترنت وصل نیست 🌐",
    "auth/operation-not-allowed": "ورود ایمیلی در تنظیمات Firebase فعال نیست",
    "auth/popup-blocked": "مرورگر پنجره ورود را بست — دوباره امتحان کن",
    "auth/popup-closed-by-user": "پنجره ورود بسته شد",
    "auth/cancelled-popup-request": "پنجره ورود بسته شد",
    "auth/requires-recent-login": "برای این کار باید دوباره وارد شوی",
    "auth/internal-error": "خطای داخلی Firebase — دوباره امتحان کن"
  };
  return map[c] || ("خطا: " + String(c).replace("auth/", ""));
}

function renderAccount() {
  var badge = $("acctBadge");
  if (!badge) return;
  var u = ACCOUNT.user;
  var real = !!(u && !u.anonymous);
  if (real) {
    badge.textContent = "وارد شده ✅";
    badge.className = "acct-badge on";
    $("acctGuestBox").style.display = "none";
    $("acctUserBox").style.display = "";
    var who = u.email || u.name || "حساب گوگل";
    $("acctWho").textContent = "وارد شدی با " + who + (u.provider === "google.com" ? " (گوگل)" : "") + " — داده‌های شخصی این دستگاه به همین حساب بسته است.";
  } else {
    badge.textContent = "مهمان";
    badge.className = "acct-badge";
    $("acctGuestBox").style.display = "";
    $("acctUserBox").style.display = "none";
  }
  acctInfraRender();
}

// وضعیت واقعی اتصال ابری و همگام‌سازی در کارت حساب (بدون ادعای اضافه)
function acctInfraRender() {
  var el = $("acctInfra");
  if (!el) return;
  var u = ACCOUNT.user;
  if (!u || u.anonymous) { el.textContent = ""; return; }
  var parts = [];
  parts.push(navigator.onLine === false
    ? "اتصال ابری: آفلاین ⛔ — برنامه‌ی محلی کار می‌کند و ارسال/دریافت ابری بعد از اتصال انجام می‌شود"
    : "اتصال Firebase: " + (CLOUD.ok ? "متصل ✅" : "در حال اتصال… ⏳"));
  if (SYNC.cfg && SYNC.cfg.on) {
    var s = "همگام‌سازی رمزدار: روشن (آزمایشی)";
    if (SYNC.cfg.t) s += " • آخرین موفق: " + new Date(SYNC.cfg.t).toLocaleTimeString("fa-IR");
    if (SYNC.cfg.pending) s += " • در انتظار ارسال";
    parts.push(s);
  } else {
    parts.push("همگام‌سازی رمزدار: خاموش");
  }
  el.textContent = parts.join(" • ");
}

// پیوند وضعیت محلی با هویت ابری؛ true یعنی ادامه بده
function acctOnAuth(u) {
  if (u.isAnonymous) {
    ACCOUNT.user = { uid: u.uid, anonymous: true, email: "", name: "", provider: "" };
    renderAccount();
    return true;
  }
  var info = {
    uid: u.uid, anonymous: false,
    email: u.email || "",
    name: u.displayName || "",
    provider: (u.providerData && u.providerData[0] && u.providerData[0].providerId) || ""
  };
  var oldUid = state.accountUid;
  if (oldUid === u.uid) {
    ACCOUNT.user = info;
    if (state.accountEmail !== (u.email || null)) { state.accountEmail = u.email || null; saveState(); }
    renderAccount();
    return true;
  }
  if (lockState.key) {
    if (oldUid) {
      showToast("برای تعویض حساب اول قفل رمز را بردار 🔒");
      CLOUD.auth.signOut();
      return false;
    }
    // قفل روشن و بدون حساب: فقط پیوند بزن؛ بایگانیِ متن‌رو نمی‌نویسیم
    state.accountUid = u.uid;
    state.accountEmail = u.email || null;
    saveState();
    ACCOUNT.user = info;
    renderAccount();
    showToast("حساب به این دستگاه وصل شد 🔐");
    return true;
  }
  if (oldUid && oldUid !== u.uid) {
    acctArchive(oldUid);
  }
  var archived = acctLoadArchive(u.uid);
  if (archived) {
    if (!acctIsEmptyish(state)) {
      try { window.localStorage.setItem(STORAGE_KEY + "::rescue:" + Date.now(), JSON.stringify(state)); } catch (e) {}
      acctPruneRescues();
    }
    state = sanitize(archived);
    showToast("داده‌های قبلی این حساب روی این دستگاه بازگردانی شد ♻️");
  } else if (oldUid && oldUid !== u.uid) {
    state = sanitize({});
    showToast("داده‌های حساب قبلی بایگانی شد — با ورود به آن حساب برمی‌گردد 💾");
  }
  state.accountUid = u.uid;
  state.accountEmail = u.email || null;
  ensureCat();
  ensureProfile();
  ensureMissions();
  saveState();
  acctArchive(u.uid);
  ACCOUNT.user = info;
  renderAll();
  renderProfile();
  renderAccount();
  return true;
}

// پس از بازیابی پشتیبان، بستن داده به حسابِ فعلی
function acctAfterLocalReplace() {
  var u = CLOUD.auth && CLOUD.auth.currentUser;
  var real = !!(u && !u.isAnonymous);
  state.accountUid = real ? u.uid : null;
  state.accountEmail = real ? (u.email || null) : null;
  if (real) acctArchive(u.uid);
}

function acctCred(email, pass) {
  return firebase.auth.EmailAuthProvider.credential(email, pass);
}

function acctEmailAuth(mode) {
  if (!CLOUD.auth) { acctSetMsg("اتصال ابری برقرار نیست — اینترنت را بررسی کن 🌐"); return; }
  if (ACCOUNT.busy) return;
  var email = ($("acctEmail").value || "").trim();
  var pass = $("acctPass").value || "";
  var name = ($("acctName").value || "").trim().slice(0, 30);
  acctSetMsg("");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { acctSetMsg("ایمیل معتبر بنویس ❌"); return; }
  if (pass.length < 6) { acctSetMsg("رمز حداقل ۶ کاراکتر باشد ❌"); return; }
  acctBusy(true);
  acctSetMsg(mode === "up" ? "در حال ساخت حساب…" : "در حال ورود…", true);
  var cur = CLOUD.auth.currentUser;
  var p;
  if (mode === "up") {
    if (name) state.myName = name;
    if (cur && cur.isAnonymous) p = cur.linkWithCredential(acctCred(email, pass));
    else p = CLOUD.auth.createUserWithEmailAndPassword(email, pass);
  } else {
    p = CLOUD.auth.signInWithEmailAndPassword(email, pass);
  }
  p.then(function (cred) {
    var user = cred.user || CLOUD.auth.currentUser;
    if (mode === "up" && name && user && user.updateProfile) return user.updateProfile({ displayName: name }).then(function () { return user; });
    return user;
  }).then(function (user) {
    // رویداد Auth ممکن است دیر برسد؛ اتصال را همین‌جا قطعی کن
    if (user) {
      if (!acctOnAuth(user)) { acctBusy(false); acctSetMsg("تعویض حساب انجام نشد — اول قفل رمز را بردار 🔒"); return; }
      cloudAttachUser(user);
    }
    acctBusy(false);
    acctSetMsg(mode === "up" ? "حساب ساخته شد ✅" : "خوش برگشتی ✅", true);
    $("acctPass").value = "";
    showToast(mode === "up" ? "حساب ساخته شد 🎉" : "وارد شدی 👋");
  }).catch(function (e) {
    acctBusy(false);
    acctSetMsg(acctErr(e));
  });
}

function acctGoogleAuth() {
  if (!CLOUD.auth) { acctSetMsg("اتصال ابری برقرار نیست — اینترنت را بررسی کن 🌐"); return; }
  if (ACCOUNT.busy) return;
  var provider = new firebase.auth.GoogleAuthProvider();
  var cur = CLOUD.auth.currentUser;
  acctSetMsg("در حال باز کردن پنجره گوگل…", true);
  acctBusy(true);
  var p;
  if (cur && cur.isAnonymous) {
    p = cur.linkWithPopup(provider).catch(function (e) {
      if (e && (e.code === "auth/credential-already-in-use" || e.code === "auth/email-already-in-use")) {
        return CLOUD.auth.signInWithPopup(provider);
      }
      throw e;
    });
  } else {
    p = CLOUD.auth.signInWithPopup(provider);
  }
  p.then(function (cred) {
    var user = (cred && cred.user) || CLOUD.auth.currentUser;
    if (user) {
      if (!acctOnAuth(user)) { acctBusy(false); acctSetMsg("تعویض حساب انجام نشد — اول قفل رمز را بردار 🔒"); return; }
      cloudAttachUser(user);
    }
    acctBusy(false);
    acctSetMsg("وارد شدی ✅", true);
    showToast("ورود با گوگل انجام شد 👋");
  }).catch(function (e) {
    acctBusy(false);
    acctSetMsg(acctErr(e));
  });
}

function acctResetPass() {
  if (!CLOUD.auth) { acctSetMsg("اتصال ابری برقرار نیست 🌐"); return; }
  var email = ($("acctEmail").value || "").trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { acctSetMsg("ایمیل حسابت را در کادر بالا بنویس ❌"); return; }
  if (ACCOUNT.busy) return;
  acctBusy(true);
  CLOUD.auth.sendPasswordResetEmail(email).then(function () {
    acctBusy(false);
    acctSetMsg("لینک بازیابی به ایمیل فرستاده شد 📧 (پوشه اسپم را هم ببین)", true);
  }).catch(function (e) {
    acctBusy(false);
    acctSetMsg(acctErr(e));
  });
}

function acctSignOut() {
  var u = CLOUD.auth && CLOUD.auth.currentUser;
  if (!u || u.isAnonymous) { showToast("الان مهمانی — حساب واقعی وارد نشده"); return; }
  if (lockState.key) { showToast("برای خروج از حساب اول قفل رمز را بردار 🔒"); return; }
  if (!window.confirm("از حساب خارج بشی؟\nداده‌های شخصی این دستگاه برای حسابت بایگانی می‌شود و با ورود دوباره برمی‌گردد. برای اطمینان پشتیبان بگیر.")) return;
  var uid = state.accountUid || u.uid;
  acctArchive(uid);
  CLOUD.ok = false; CLOUD.uid = null; CLOUD.me = null;
  if (CLOUD.pollT) { clearInterval(CLOUD.pollT); CLOUD.pollT = null; }
    if (CLOUD.feedT) { clearInterval(CLOUD.feedT); CLOUD.feedT = null; }
  clearTimeout(CLOUD.pushT);
  state = sanitize({});
  saveState();
  ACCOUNT.user = null;
  renderAll();
  renderProfile();
  renderAccount();
  renderCloud();
  cloudSetStatus("☁️ مهمان");
  CLOUD.auth.signOut().catch(function () { showToast("خروج ناموفق بود — اینترنت را بررسی کن ❌"); });
  showToast("خارج شدی — داده‌ها بایگانی شد و با ورود دوباره برمی‌گردد 👋");
}

function acctOpenDelete() {
  var u = CLOUD.auth && CLOUD.auth.currentUser;
  if (!u || u.isAnonymous) { showToast("الان مهمانی — حساب واقعی وارد نشده"); return; }
  if (lockState.key) { showToast("برای حذف حساب اول قفل رمز را بردار 🔒"); return; }
  if (!window.confirm("حذف حساب برگشت‌ناپذیر است:\n• حساب ورود و داده‌های ابری (امتیاز، دوستان، کد دعوت، پست‌های فید) پاک می‌شوند.\n• داده‌های شخصی این دستگاه هم پاک می‌شوند.\n\nاگر این کار را نمی‌خواهی، انصراف بده.")) return;
  var isPass = false;
  var pd = u.providerData || [];
  for (var i = 0; i < pd.length; i++) if (pd[i].providerId === "password") isPass = true;
  $("acctMDesc").textContent = isPass
    ? "برای تأیید، رمز عبور حسابت را وارد کن. سپس همه‌ی داده‌های ابری و همین دستگاه پاک می‌شود."
    : "برای تأیید، دوباره با گوگل وارد شو. سپس همه‌ی داده‌های ابری و همین دستگاه پاک می‌شود.";
  $("acctMPassWrap").style.display = isPass ? "" : "none";
  $("acctMPass").value = "";
  $("acctMErr").textContent = "";
  $("acctMGo").disabled = false;
  $("acctMCancel").disabled = false;
  $("acctModal").style.display = "flex";
  if (isPass) setTimeout(function () { $("acctMPass").focus(); }, 60);
}

function acctCloseDelete() {
  $("acctModal").style.display = "none";
  $("acctMPass").value = "";
  $("acctMErr").textContent = "";
  $("acctMGo").disabled = false;
  $("acctMCancel").disabled = false;
}

// صفحه‌بندی با مکان‌نمای documentId: بعد از حذف/به‌روزرسانی، همان صفحه‌ی اول دوباره خوانده نمی‌شود
// (رفع حلقه‌ی بی‌نهایت وقتی یک دوست ۵۰ پست یا بیشتر دارد و فقط آپدیت می‌شوند)
function acctEachQuery(q, fn, size) {
  var n = 0;
  function step(last) {
    var qq = q.orderBy(firebase.firestore.FieldPath.documentId());
    if (last) qq = qq.startAfter(last);
    return qq.limit(size || 50).get().then(function (qs) {
      if (!qs.size) return n;
      var lastDoc = qs.docs[qs.docs.length - 1];
      return Promise.all(qs.docs.map(function (d) {
        return fn(d).then(function () { n++; });
      })).then(function () { return qs.size < (size || 50) ? n : step(lastDoc); });
    });
  }
  return step(null);
}

function acctDeleteQuery(q, size) {
  return acctEachQuery(q, function (d) { return d.ref.delete(); }, size);
}

// واکنش‌های من روی پست دوستان: قبل از قطع رابطه، کلید re.<uid> از پست‌هایشان پاک می‌شود
function acctCleanMyReactions(db, uid) {
  return db.collection("friendships").doc(uid).get().then(function (d) {
    if (!d.exists) return 0;
    var links = (d.data() || {}).links || {};
    var owners = Object.keys(links).filter(function (k) { return links[k] === true; });
    var sum = 0;
    var jobs = owners.map(function (owner) {
      return acctEachQuery(db.collection("feed").doc(owner).collection("posts"), function (pd) {
        var re = (pd.data() || {}).re;
        if (!re || !Object.prototype.hasOwnProperty.call(re, uid)) return Promise.resolve();
        var patch = {};
        patch["re." + uid] = firebase.firestore.FieldValue.delete();
        return pd.ref.update(patch).then(function () { sum++; });
      }, 50);
    });
    return Promise.all(jobs).then(function () { return sum; });
  }).catch(function () { return 0; });
}

function acctWipeCloud(u, invite) {
  CLOUD.ok = false; CLOUD.me = null;
  if (CLOUD.pollT) { clearInterval(CLOUD.pollT); CLOUD.pollT = null; }
    if (CLOUD.feedT) { clearInterval(CLOUD.feedT); CLOUD.feedT = null; }
  clearTimeout(CLOUD.pushT);
  var db = CLOUD.db;
  var failed = 0;
  var counts = { posts: 0, rooms: 0, roomsLeft: 0, legacy: 0, reactions: 0 };
  function safe(p, key) {
    return p.then(function (n) { if (key) counts[key] += (n || 0); })
      .catch(function () { failed++; });
  }
  var jobs = [];
  // پاک‌سازی واکنش‌های من روی پست دوستان باید قبل از حذف رابطه‌ها انجام شود
  var reactions = acctCleanMyReactions(db, u.uid);
  jobs.push(safe(reactions, "reactions"));
  jobs.push(safe(reactions.then(function () { return db.collection("users").doc(u.uid).delete(); })));
  jobs.push(safe(db.collection("publicProfiles").doc(u.uid).delete()));
  jobs.push(safe(reactions.then(function () { return db.collection("friendships").doc(u.uid).delete(); })));
  jobs.push(safe(db.collection("backups").doc(u.uid).delete()));
  jobs.push(safe(db.collection("sync").doc(u.uid).delete()));
  if (invite) jobs.push(safe(db.collection("invites").doc(invite).delete()));
  // پست‌های فید جدید (صفحه‌بندی‌شده، بدون سقف ۱۰۰)
  jobs.push(safe(acctDeleteQuery(db.collection("feed").doc(u.uid).collection("posts"), 50), "posts"));
  // پست‌های فید قدیمی سطح‌بالا
  jobs.push(safe(acctDeleteQuery(db.collection("feed").where("uid", "==", u.uid), 50), "legacy"));
  // گزارش‌هایی که خودم ثبت کرده‌ام (Rules فقط به خود گزارش‌دهنده اجازه می‌دهد)
  jobs.push(safe(acctDeleteQuery(db.collection("reports").where("by", "==", u.uid), 50), "reports"));
  // اتاق‌هایی که میزبانشان این کاربر است
  jobs.push(safe(acctEachQuery(db.collection("rooms").where("h", "==", u.uid), function (d) {
    return d.ref.delete();
  }), "rooms"));
  // اتاق‌هایی که مهمانشان این کاربر است: جای مهمان آزاد می‌شود
  jobs.push(safe(acctEachQuery(db.collection("rooms").where("g", "==", u.uid), function (d) {
    return d.ref.update({ g: null, gnn: "", gav: "" });
  }), "roomsLeft"));
  // عضویت در اتاق‌های لایو قدیمی (RTDB) هم پاک شود
  if (social && social.room && social.room.code && /^[A-Z0-9]{6}$/.test(social.room.code)) {
    jobs.push(safe(liveFetch(liveBase() + "/members/" + u.uid + ".json", { method: "DELETE" }).then(function (r) {
      if (!r.ok) throw new Error("rtdb" + r.status);
    })));
  }
  return Promise.all(jobs).then(function () {
    if (failed) { var e = new Error("partial wipe"); e.code = "wipe/partial"; e.failed = failed; e.counts = counts; throw e; }
    return counts;
  });
}

function acctDeleteRun() {
  var u = CLOUD.auth && CLOUD.auth.currentUser;
  if (!u || u.isAnonymous) { acctCloseDelete(); return; }
  var pass = $("acctMPass").value || "";
  var isPass = false;
  var pd = u.providerData || [];
  for (var i = 0; i < pd.length; i++) if (pd[i].providerId === "password") isPass = true;
  if (isPass && !pass) { $("acctMErr").textContent = "رمز عبور را وارد کن ❌"; return; }
  $("acctMErr").textContent = "در حال حذف…";
  $("acctMGo").disabled = true;
  $("acctMCancel").disabled = true;
  var email = u.email || "";
  var invite = (CLOUD.me && CLOUD.me.invite) || null;
  var uid = u.uid;
  acctWipeCloud(u, invite).then(function (counts) {
    if (counts && counts.reactions) showToast("واکنش‌های تو روی " + toFa(counts.reactions) + " پست پاک شد");
    return u.delete();
  }).catch(function (e) {
    if (e && e.code === "auth/requires-recent-login") {
      var re;
      if (isPass) re = u.reauthenticateWithCredential(acctCred(email, pass));
      else re = u.reauthenticateWithPopup(new firebase.auth.GoogleAuthProvider());
      return re.then(function (cred) { return (cred.user || u).delete(); });
    }
    throw e;
  }).then(function () {
    acctClearArchive(uid);
    if (typeof syncDisable === "function") {
      // کلید و تنظیمات همگام‌سازی این دستگاه هم پاک شود
      try {
        window.localStorage.removeItem(SYNC_CFG_KEY);
        window.localStorage.removeItem(SYNC_PRE_KEY);
        window.localStorage.removeItem(SYNC_META_KEY);
        window.localStorage.removeItem(MYROOMS_KEY);
      } catch (e) {}
      clearInterval(SYNC.pollT); SYNC.pollT = null;
      clearTimeout(SYNC.retryT); SYNC.retryT = null;
      syncKeyDel(); SYNC.key = null; SYNC.cfg = null; SYNC.meta = null;
    }
    mirrorClear();
    state = sanitize({});
    saveState();
    ACCOUNT.user = null;
    acctCloseDelete();
    renderAll();
    renderProfile();
    renderAccount();
    renderCloud();
    showToast("حساب و داده‌های ابری حذف شد ✅");
  }).catch(function (e) {
    $("acctMGo").disabled = false;
    $("acctMCancel").disabled = false;
    $("acctMErr").textContent = (e && e.code === "wipe/partial")
      ? ("حذف کامل نشد — " + toFa(e.failed || 1) + " مورد ناموفق. اینترنت را بررسی کن و دوباره تلاش کن؛ حساب هنوز حذف نشده است.")
      : (e && e.code === "wipe/failed")
      ? "حذف داده‌های ابری انجام نشد — اینترنت/دسترسی را بررسی کن و دوباره امتحان کن ❌"
      : acctErr(e);
  });
}

function cloudInviteCode(uid) {
  var h = 5381;
  for (var i = 0; i < uid.length; i++) h = ((h << 5) + h + uid.charCodeAt(i)) & 0x7fffffff;
  var s = "";
  var chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  for (var k = 0; k < 6; k++) { h = (h * 1103515245 + 12345) & 0x7fffffff; s += chars.charAt(h % chars.length); }
  return s;
}

function cloudCatBits() {
  if (!state.cat) return null;
  return { st: catStage(state.cat), h: Math.round(state.cat.h), j: Math.round(state.cat.j), name: state.cat.name || "" };
}

// امتیاز روز/هفته/ماه بر اساس XP محلی
function cloudDayScore() {
  return doneCountToday() * 5 + ((state.games && state.games.earned[todayKey()]) || 0);
}
function cloudWeekScore() {
  var s = 0;
  var ws = weekStartKey();
  for (var key in state.history) {
    if (key >= ws) s += Object.keys(state.history[key] || {}).length * 5;
  }
  if (state.games && state.games.earned) {
    for (var gk in state.games.earned) if (gk >= ws) s += state.games.earned[gk];
  }
  return s;
}
function cloudMonthScore() {
  var mpre = todayKey().slice(0, 7);
  var s = 0;
  if (CLOUD.me && CLOUD.me.days) {
    for (var dk in CLOUD.me.days) if (dk.slice(0, 7) === mpre) s += CLOUD.me.days[dk] || 0;
  }
  return s;
}

function cloudPushSoon() {
  if (!CLOUD.ok) return;
  clearTimeout(CLOUD.pushT);
  CLOUD.pushT = setTimeout(function () { cloudPush(false); }, 2500);
  if (typeof syncSoon === "function") syncSoon();
}

function myPrivacy() {
  var p = (state && state.privacy) || {};
  return {
    share: p.share !== false,
    name: p.name !== false,
    score: p.score !== false,
    medals: p.medals !== false,
    cat: p.cat !== false,
    feed: p.feed !== false,
    online: p.online === true
  };
}

function cloudEnsureFriendLinks() {
  if (!CLOUD.ok || !CLOUD.me) return;
  var fids = CLOUD.me.friends || [];
  if (!fids.length) return;
  var links = {};
  for (var i = 0; i < fids.length; i++) links[fids[i]] = true;
  CLOUD.db.collection("friendships").doc(CLOUD.uid).set({ links: links }, { merge: true }).catch(function () {});
}

function cloudPush(force) {
  if (!CLOUD.ok || !CLOUD.me) return;
  // بدون force، پس‌زمینه/تب مخفی هیچ نوشتنی انجام نده
  if (!force && document.visibilityState === "hidden") return;
  var today = todayKey();
  var day = cloudDayScore();
  var week = cloudWeekScore();
  var pv = myPrivacy();
  var dayPrev = (CLOUD.me.days && CLOUD.me.days[today]) || 0;
  // امتیاز ابری با دستگاه خالی/بازیابی عقب برنمی‌گردد
  if (day < dayPrev) day = dayPrev;
  if (week < (CLOUD.me.week || 0)) week = CLOUD.me.week || 0;
  // سقف‌های Rules: delta روزانه هر push نباید زیاد باشد
  if (day - dayPrev > 60) day = dayPrev + 60;
  // وضعیت آنلاین فقط وقتی کاربر اجازه داده و حداکثر هر ۲ دقیقه‌ یک‌بار نوشته می‌شود
  var seenVal = 0;
  if (pv.online) {
    var nowMs = Date.now();
    if (!CLOUD.seenAt || nowMs - CLOUD.seenAt > 120000) { CLOUD.seenAt = nowMs; seenVal = nowMs; }
    else seenVal = CLOUD.me.seen || 0;
  }
  var patch = {
    name: (state.myName || "کاربر").slice(0, 40),
    av: (state.profile && state.profile.av) || "😺",
    col: (state.profile && state.profile.col) || "#6366f1",
    xp: Math.max(CLOUD.me.xp || 0, Math.min(state.xp || 0, (CLOUD.me.xp || 0) + 100)),
    day: day,
    week: Math.min(week, (CLOUD.me.week || 0) + 60),
    privacy: pv,
    cat: cloudCatBits(),
    seen: seenVal
  };
  patch.days = {};
  patch.days[today] = day;
  CLOUD.me.name = patch.name; CLOUD.me.av = patch.av; CLOUD.me.col = patch.col;
  CLOUD.me.xp = patch.xp; CLOUD.me.day = day; CLOUD.me.week = patch.week;
  CLOUD.me.privacy = patch.privacy;
  if (!CLOUD.me.days) CLOUD.me.days = {};
  CLOUD.me.days[today] = day;
  // پولینگ ۲۰ثانیه‌ای فقط وقتی می‌نویسد که چیزی عوض شده باشد (صرفه‌جویی در سهمیه)
  var pushKey = JSON.stringify([patch, pv]);
  if (!force && CLOUD.lastPush === pushKey) { renderCloudStats(); return; }
  CLOUD.lastPush = pushKey;
  var uRef = CLOUD.db.collection("users").doc(CLOUD.uid);
  var writePatch = patch;
  if (CLOUD.noXpWrite) { writePatch = {}; for (var pk in patch) if (pk !== "xp") writePatch[pk] = patch[pk]; }
  uRef.set(writePatch, { merge: true }).catch(function () {
    // اگر قوانین مرحله‌۲ (XP فقط سرور) فعال باشد، بدون xp دوباره می‌نویسیم
    if (CLOUD.noXpWrite) return;
    CLOUD.noXpWrite = true;
    var p2 = {};
    for (var k2 in patch) if (k2 !== "xp") p2[k2] = patch[k2];
    uRef.set(p2, { merge: true }).catch(function () {});
  });
  // نسخه‌ی عمومی و کم‌داده؛ هر فیلد فقط با اجازه‌ی جداگانه‌ی کاربر منتشر می‌شود
  var pubRef = CLOUD.db.collection("publicProfiles").doc(CLOUD.uid);
  if (!pv.share) {
    pubRef.delete().catch(function () {});
  } else {
    var pub = {
      name: pv.name ? patch.name : "کاربر",
      av: patch.av,
      col: patch.col,
      day: pv.score ? patch.day : 0,
      week: pv.score ? patch.week : 0,
      days: pv.score ? patch.days : {},
      privacy: pv,
      cat: pv.cat ? patch.cat : null,
      bd: pv.medals ? Object.keys(state.badges || {}).length : null,
      seen: pv.online ? patch.seen : 0
    };
    pubRef.set(pub, { merge: true }).catch(function () {});
  }
  renderCloudStats();
}

// دوستان: کد دعوت → uid → خواندن پروفایل عمومی (بدون داده‌های خصوصی)
function cloudLoadFriends() {
  if (!CLOUD.ok || !CLOUD.me) return;
  var fids = CLOUD.me.friends || [];
  CLOUD.friends = {};
  fids.forEach(function (fid) {
    // هرگز سند خصوصی کاربران را برای دور زدن حریم خصوصی نمی‌خوانیم
    CLOUD.db.collection("publicProfiles").doc(fid).get().then(function (d) {
      if (d.exists) CLOUD.friends[fid] = d.data();
      else CLOUD.friends[fid] = { name: "خصوصی 🔒", hidden: true };
      renderCloud();
    }).catch(function () {
      CLOUD.friends[fid] = { name: "خصوصی 🔒", hidden: true };
      renderCloud();
    });
  });
}

function cloudAddFriendByCode() {
  if (!CLOUD.ok) { showToast("اول منتظر اتصال ابری بمون ☁️"); return; }
  var code = ($("cloudCodeIn").value || "").trim().toUpperCase();
  if (!/^[A-Z2-9]{6}$/.test(code)) { showToast("کد دعوت ۶ حرفی معتبر نیست ❌"); return; }
  if (CLOUD.me && CLOUD.me.invite === code) { showToast("این کد خودته! 😄"); return; }
  cloudSetStatus("☁️ جستجو…");
  CLOUD.db.collection("invites").doc(code).get().then(function (iv) {
    cloudSetStatus("☁️ آنلاین ✅");
    if (!iv.exists) { showToast("کسی با این کد پیدا نشد 🤷"); return; }
    var ivd = iv.data() || {};
    if (typeof ivd.exp === "number" && ivd.exp < Date.now()) { showToast("این کد دعوت منقضی شده — از دوستت کد تازه بگیر ⌛"); return; }
    var fid = ivd.uid;
    if (!fid || CLOUD.me.friends.indexOf(fid) !== -1) { showToast("این دوست قبلاً اضافه شده ✔"); return; }
    CLOUD.me.friends.push(fid);
    var linkPatch = { links: {} };
    linkPatch.links[fid] = true;
    Promise.all([
      CLOUD.db.collection("users").doc(CLOUD.uid).set({ friends: CLOUD.me.friends }, { merge: true }),
      CLOUD.db.collection("friendships").doc(CLOUD.uid).set(linkPatch, { merge: true })
    ]).then(function () {
      cloudLoadFriends();
      showToast("دوست اضافه شد 🎉");
      $("cloudCodeIn").value = "";
    }).catch(function () { CLOUD.me.friends.pop(); showToast("افزودن دوست ناموفق بود ❌"); });
  }).catch(function () { cloudSetStatus("☁️ آنلاین ✅"); showToast("جستجو ناموفق بود ❌"); });
}

function cloudRemoveFriend(fid, quiet) {
  if (!CLOUD.ok || !CLOUD.me || !fid) return Promise.resolve();
  if (!quiet && !window.confirm("این دوست از لیست حذف شود؟ دیگر فید هم را نمی‌بینید.")) return Promise.resolve();
  var left = (CLOUD.me.friends || []).filter(function (x) { return x !== fid; });
  var patch = {};
  patch["links." + fid] = firebase.firestore.FieldValue.delete();
  return Promise.all([
    CLOUD.db.collection("users").doc(CLOUD.uid).set({ friends: left }, { merge: true }),
    CLOUD.db.collection("friendships").doc(CLOUD.uid).update(patch).catch(function () {})
  ]).then(function () {
    CLOUD.me.friends = left;
    delete CLOUD.friends[fid];
    renderCloud();
    cloudLoadFriendsFeed();
    if (!quiet) showToast("دوست حذف شد");
  }).catch(function () { if (!quiet) showToast("حذف دوست ناموفق بود ❌"); });
}

// مسدودکردن: فید قطع می‌شود (Rules هم دوطرفه چک می‌کند) و دوستی برداشته می‌شود
function cloudBlockUser(uid, name) {
  if (!CLOUD.ok || !CLOUD.me || !uid || uid === CLOUD.uid) return;
  var nm = (name || "این کاربر").slice(0, 40);
  if (!window.confirm("«" + nm + "» مسدود شود؟\nفید و پست‌هایش دیگر نمایش داده نمی‌شود و از دوستانت حذف می‌شود.")) return;
  var left = (CLOUD.me.friends || []).filter(function (x) { return x !== uid; });
  var patch = { friends: left };
  patch["blocked." + uid] = true;
  patch["blockedNames." + uid] = nm;
  CLOUD.db.collection("users").doc(CLOUD.uid).set(patch, { merge: true }).then(function () {
    CLOUD.me.friends = left;
    if (!CLOUD.me.blocked) CLOUD.me.blocked = {};
    if (!CLOUD.me.blockedNames) CLOUD.me.blockedNames = {};
    CLOUD.me.blocked[uid] = true;
    CLOUD.me.blockedNames[uid] = nm;
    delete CLOUD.friends[uid];
    var linkPatch = {};
    linkPatch["links." + uid] = firebase.firestore.FieldValue.delete();
    return CLOUD.db.collection("friendships").doc(CLOUD.uid).update(linkPatch).catch(function () {});
  }).then(function () {
    renderCloud();
    cloudLoadFriendsFeed();
    showToast("«" + nm + "» مسدود شد 🚫");
  }).catch(function () { showToast("مسدودکردن ناموفق بود ❌"); });
}

function cloudUnblockUser(uid) {
  if (!CLOUD.ok || !CLOUD.me || !uid) return;
  var patch = {};
  patch["blocked." + uid] = firebase.firestore.FieldValue.delete();
  patch["blockedNames." + uid] = firebase.firestore.FieldValue.delete();
  CLOUD.db.collection("users").doc(CLOUD.uid).set(patch, { merge: true }).then(function () {
    if (CLOUD.me.blocked) delete CLOUD.me.blocked[uid];
    if (CLOUD.me.blockedNames) delete CLOUD.me.blockedNames[uid];
    renderCloud();
    showToast("رفع مسدودی انجام شد");
  }).catch(function () { showToast("رفع مسدودی ناموفق بود ❌"); });
}

function cloudReportPost(owner, pid) {
  if (!CLOUD.ok || !owner || !pid) return;
  var reason = window.prompt("دلیل گزارش این پست را بنویس (فقط برای بررسی):", "");
  if (reason == null) return;
  reason = reason.trim().slice(0, 200);
  if (reason.length < 3) { showToast("دلیل خیلی کوتاه است ❌"); return; }
  CLOUD.db.collection("reports").add({
    by: CLOUD.uid,
    target: owner,
    pid: pid,
    reason: reason,
    t: Date.now()
  }).then(function () { showToast("گزارش ثبت شد ✅ بررسی می‌شود"); })
    .catch(function () { showToast("ثبت گزارش ناموفق بود ❌"); });
}

function cloudDeletePost(owner, pid) {
  if (!CLOUD.ok || owner !== CLOUD.uid || !pid) return;
  if (!window.confirm("این پست از فیدت حذف شود؟")) return;
  CLOUD.db.collection("feed").doc(owner).collection("posts").doc(pid).delete().then(function () {
    CLOUD.feed = (CLOUD.feed || []).filter(function (x) { return !(x.owner === owner && x.id === pid); });
    renderCloudFeed();
    showToast("پست حذف شد 🗑");
  }).catch(function () { showToast("حذف پست ناموفق بود ❌"); });
}

function cloudCopyMyCode() {
  var code = CLOUD.me ? CLOUD.me.invite : "";
  var link = appBaseUrl() + "?f=" + code;
  var txt = "کد دعوت من در کارهای روزانه: " + code + "\n" + link;
  if (navigator.clipboard) navigator.clipboard.writeText(txt).then(function () { showToast("کد و لینک کپی شد 📋"); }).catch(function () {});
  window.prompt("این کد/لینک را برای دوستت بفرست:", txt);
}

// چالش دونفره
function cloudCreateChallenge() {
  if (!CLOUD.ok) { showToast("اول منتظر اتصال ابری بمون ☁️"); return; }
  var id = "c" + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
  var room = { h: CLOUD.uid, hn: (state.myName || "کاربر").slice(0, 40), hav: (state.profile && state.profile.av) || "😺", g: null, gnn: "", gav: "", type: "day", t: Date.now(), exp: Date.now() + 7 * 86400000, s: {} };
  room.s[CLOUD.uid] = cloudDayScore();
  CLOUD.db.collection("rooms").doc(id).set(room).then(function () {
    CLOUD.rooms[id] = room;
    myRoomTrack(id, room.exp);
    renderCloud();
    var link = appBaseUrl() + "?c=" + id;
    var txt = "⚔️ چالش دونفره! بیا رقابت کنیم:\n" + link;
    if (navigator.clipboard) navigator.clipboard.writeText(txt).catch(function () {});
    window.prompt("لینک چالش را برای دوستت بفرست:", txt);
  }).catch(function () { showToast("ساخت چالش ناموفق بود ❌"); });
}

function cloudJoinChallenge(id) {
  if (!CLOUD.ok) return;
  var roomRef = CLOUD.db.collection("rooms").doc(id);
  function enter(r) {
    if (r && typeof r.exp === "number" && r.exp < Date.now()) { showToast("این چالش منقضی شده — از میزبان لینک تازه بگیر ⌛"); return false; }
    CLOUD.rooms[id] = r; renderCloud(); return true;
  }
  // اگر عضو باشم، خواندن آزاد است؛ اگر نه، Rules خواندن را می‌بندد
  roomRef.get().then(function (d) {
    if (d.exists) {
      if (enter(d.data())) showToast("تو عضو این چالش هستی ⚔️");
    }
  }).catch(function () {
    // Rules خواندن اتاق را فقط برای اعضا می‌دهد؛ پس با یک update اتمی عضو می‌شوم
    roomRef.update({ g: CLOUD.uid, gnn: (state.myName || "کاربر").slice(0, 40), gav: (state.profile && state.profile.av) || "😺" }).then(function () {
      return roomRef.get();
    }).then(function (d) {
      if (d.exists) { if (enter(d.data())) showToast("به چالش پیوستی! ⚔️"); }
      else showToast("چالش پیدا نشد ❌");
    }).catch(function () { showToast("ورود به چالش ناموفق بود — ممکن است منقضی شده باشد؛ لینک تازه بگیر ❌"); });
  });
}

function cloudLeaveChallenge(id) {
  if (!CLOUD.ok || !CLOUD.uid) return;
  var r = CLOUD.rooms[id];
  if (!r) return;
  var isHost = r.h === CLOUD.uid;
  if (!window.confirm(isHost ? "اتاق چالش برای همیشه حذف شود؟" : "از این چالش خارج بشی؟")) return;
  var roomRef = CLOUD.db.collection("rooms").doc(id);
  var p = isHost ? roomRef.delete() : roomRef.update({ g: null, gnn: "", gav: "" });
  p.then(function () {
    delete CLOUD.rooms[id];
    if (isHost) myRoomUntrack(id);
    renderCloud();
    showToast(isHost ? "اتاق حذف شد 🗑" : "از چالش خارج شدی 👋");
  }).catch(function () { showToast("عملیات ناموفق بود — اینترنت را بررسی کن ❌"); });
}

// پارامترهای لینک فقط یک‌بار در هر بارگذاری صفحه پردازش می‌شوند و بعد از خواندن از URL پاک می‌شوند
// تا اتصال‌های مجدد ابری، دوباره همان confirm را باز نکنند.
var cloudParamHandled = false;

function cloudHandleParam() {
  if (cloudParamHandled) return;
  var q = new URLSearchParams(location.search);
  var rid = q.get("c"), fcode = q.get("f");
  if (!rid && !fcode) return;
  cloudParamHandled = true;
  try { history.replaceState(null, "", location.pathname); } catch (e) {}
  // امنیت: هیچ عملیاتی از لینک به‌صورت خودکار انجام نمی‌شود
  if (rid) {
    if (/^[A-Za-z0-9]{4,64}$/.test(rid) && window.confirm("این لینک یک چالش دونفره است — به چالش بپیوندی؟")) {
      cloudJoinChallenge(rid);
      switchTab("club");
    }
  }
  if (fcode) {
    var code = fcode.toUpperCase();
    if (/^[A-Z2-9]{6}$/.test(code) && $("cloudCodeIn")) {
      $("cloudCodeIn").value = code;
      switchTab("club");
      showToast("کد دعوت از لینک وارد شد — دکمه‌ی «➕ افزودن» را خودت بزن ✅");
    }
  }
}

// اتاق‌های من برای پاک‌سازی بعدی (اتاق منقضی در لیست Rules دیده نمی‌شود، پس شناسه را نگه می‌داریم)
var MYROOMS_KEY = "dailyTasksMyRooms_v1";
function myRoomsLoad() {
  var m = {};
  try { m = JSON.parse(window.localStorage.getItem(MYROOMS_KEY) || "{}"); } catch (e) { m = {}; }
  return (m && typeof m === "object") ? m : {};
}
function myRoomsSave(m) {
  try { window.localStorage.setItem(MYROOMS_KEY, JSON.stringify(m)); } catch (e) {}
}
function myRoomTrack(id, exp) {
  var m = myRoomsLoad();
  m[id] = Number(exp) || 0;
  var ids = Object.keys(m);
  if (ids.length > 60) {
    ids.sort(function (a, b) { return (m[a] || 0) - (m[b] || 0); });
    for (var i = 0; i < ids.length - 60; i++) delete m[ids[i]];
  }
  myRoomsSave(m);
}
function myRoomUntrack(id) {
  var m = myRoomsLoad();
  if (m[id] !== undefined) { delete m[id]; myRoomsSave(m); }
}
// پاک‌سازی اتاق‌های منقضیِ خودم + اتاق‌های قدیمی بدون exp (بدون دست‌زدن به اتاق فعال)
function cloudCleanupRooms() {
  if (!CLOUD.ok || !CLOUD.uid) return;
  var m = myRoomsLoad(), now = Date.now(), changed = false;
  for (var id in m) {
    var exp = Number(m[id]) || 0;
    if (!exp || exp > now) continue;
    delete m[id]; changed = true;
    CLOUD.db.collection("rooms").doc(id).delete().catch(function () {});
    delete CLOUD.rooms[id];
  }
  if (changed) myRoomsSave(m);
  // نسخه‌های قدیمی بدون exp: فقط اگر بیش از ۸ روز از ساختشان گذشته باشد
  CLOUD.db.collection("rooms").where("h", "==", CLOUD.uid).limit(50).get().then(function (qs) {
    qs.docs.forEach(function (d) {
      var r = d.data() || {};
      if (typeof r.exp === "number") return;
      var t = typeof r.t === "number" ? r.t : 0;
      if (t > 0 && now - t > 8 * 86400000) d.ref.delete().catch(function () {});
    });
  }).catch(function () {});
}

function cloudStartPoll() {
  clearInterval(CLOUD.pollT);
  CLOUD.pollT = setInterval(function () {
    if (!CLOUD.ok || !CLOUD.me) return;
    // تب مخفی = بدون درخواست شبکه (باتری/سهمیه)
    if (document.visibilityState === "hidden") return;
    cloudPush(false);
    // به‌روزرسانی اتاق‌های فعال
    for (var id in CLOUD.rooms) {
      (function (rid) {
        CLOUD.db.collection("rooms").doc(rid).get().then(function (d) {
          if (d.exists) { CLOUD.rooms[rid] = d.data(); renderCloud(); }
        }).catch(function () {});
      })(id);
    }
  }, 20000);
  // فید هر ۲ دقیقه تازه می‌شود (صرفه‌جویی جدی در سهمیه خواندن)؛ بعد از هر واکنش/حذف/پست هم فوراً
  clearInterval(CLOUD.feedT);
  CLOUD.feedT = setInterval(function () {
    if (!CLOUD.ok || !CLOUD.me) return;
    if (document.visibilityState === "hidden") return;
    cloudLoadFriendsFeed();
  }, 120000);
}

// فید
function cloudFeedPost(txt) {
  var pv = myPrivacy();
  if (!CLOUD.ok || !pv.share || !pv.feed) return;
  var now = Date.now();
  if (!cloudFeedPost.last) cloudFeedPost.last = {};
  // هر نوع پیام حداقل ۳ دقیقه فاصله
  var key = txt.slice(0, 6);
  if (cloudFeedPost.last[key] && now - cloudFeedPost.last[key] < 180000) return;
  cloudFeedPost.last[key] = now;
  CLOUD.db.collection("feed").doc(CLOUD.uid).collection("posts").add({
    uid: CLOUD.uid,
    name: (state.myName || "کاربر").slice(0, 40),
    av: (state.profile && state.profile.av) || "😺",
    col: (state.profile && state.profile.col) || "#6366f1",
    txt: (txt || "").slice(0, 120),
    t: now,
    re: {}
  }).catch(function () {});
}

// فید فقط از پست‌های خودم و دوستانی که اجازه‌ی اشتراک داده‌اند خوانده می‌شود
function cloudLoadFriendsFeed() {
  if (!CLOUD.ok || !CLOUD.me) return;
  var jobs = [];
  var blocks = CLOUD.me.blocked || {};
  function loadOne(owner) {
    if (owner !== CLOUD.uid && blocks[owner]) return Promise.resolve([]);
    return CLOUD.db.collection("feed").doc(owner).collection("posts").orderBy("t", "desc").limit(20).get().then(function (qs) {
      return qs.docs.map(function (d) { var v = d.data(); v.id = d.id; v.owner = owner; return v; });
    }).catch(function () { return []; });
  }
  jobs.push(loadOne(CLOUD.uid));
  var fids = (CLOUD.me.friends || []).filter(function (fid) { return !blocks[fid]; }).slice(0, 50);
  for (var i = 0; i < fids.length; i++) jobs.push(loadOne(fids[i]));
  Promise.all(jobs).then(function (arrs) {
    var seen = {};
    var all = [];
    for (var a = 0; a < arrs.length; a++) {
      for (var b = 0; b < arrs[a].length; b++) {
        var it = arrs[a][b];
        var k = it.owner + "|" + it.id;
        if (!seen[k]) { seen[k] = true; all.push(it); }
      }
    }
    all.sort(function (x, y) { return (y.t || 0) - (x.t || 0); });
    CLOUD.feed = all.slice(0, 25);
    renderCloudFeed();
  }).catch(function () {});
}

// انتقال یک‌باره‌ی پست‌های قدیمی سطح‌بالا به فید شخصی، تا اطلاعات از بین نرود
function cloudMigrateLegacyFeed() {
  if (!CLOUD.ok || !CLOUD.uid) return;
  var key = "kr_feed_migrated_" + CLOUD.uid;
  try { if (window.localStorage.getItem(key)) return; } catch (e) {}
  var failed = false;
  function page() {
    return CLOUD.db.collection("feed").where("uid", "==", CLOUD.uid).limit(50).get().then(function (qs) {
      if (!qs.size) return true;
      return Promise.all(qs.docs.map(function (d) {
        var v = d.data() || {};
        var post = {
          uid: CLOUD.uid,
          name: (typeof v.name === "string" ? v.name : "کاربر").slice(0, 40),
          av: (typeof v.av === "string" ? v.av : "😺").slice(0, 4),
          col: (typeof v.col === "string" && /^#[0-9a-fA-F]{6}$/.test(v.col)) ? v.col : "#6366f1",
          txt: (typeof v.txt === "string" ? v.txt : "").slice(0, 120),
          t: typeof v.t === "number" ? v.t : Date.now(),
          re: {}
        };
        return CLOUD.db.collection("feed").doc(CLOUD.uid).collection("posts").add(post).then(function () {
          return d.ref.delete();
        }).catch(function () { failed = true; });
      })).then(function () { return qs.size < 50 ? true : page(); });
    });
  }
  page().then(function () {
    if (!failed) { try { window.localStorage.setItem(key, "1"); } catch (e) {} }
    cloudLoadFriendsFeed();
  }).catch(function () {});
}

function cloudReact(owner, fid, emoji) {
  if (!CLOUD.ok || !owner || !fid) return;
  var patch = {};
  patch["re." + CLOUD.uid] = emoji ? emoji : firebase.firestore.FieldValue.delete();
  CLOUD.db.collection("feed").doc(owner).collection("posts").doc(fid).update(patch).then(function () {
    cloudLoadFriendsFeed();
  }).catch(function () {});
}

/* ---- رندر بخش ابری ---- */

function renderCloudStats() {
  var st = $("cloudStats");
  if (!st) return;
  st.textContent = "";
  if (!CLOUD.ok) { return; }
  var cells = [
    [toFa(CLOUD.me.xp || 0), "XP ابری"],
    [toFa(CLOUD.me.day || 0), "امروز"],
    [toFa(CLOUD.me.friends ? CLOUD.me.friends.length : 0), "دوست"]
  ];
  for (var i = 0; i < cells.length; i++) {
    var cell = document.createElement("div");
    cell.className = "pf-stat";
    var b = document.createElement("b"); b.textContent = cells[i][0];
    var sp = document.createElement("span"); sp.textContent = cells[i][1];
    cell.appendChild(b); cell.appendChild(sp);
    st.appendChild(cell);
  }
}

function timeAgoTxt(t) {
  var d = Date.now() - t;
  if (d < 60000) return "همین حالا";
  if (d < 3600000) return toFa(Math.floor(d / 60000)) + " دقیقه پیش";
  if (d < 86400000) return toFa(Math.floor(d / 3600000)) + " ساعت پیش";
  return toFa(Math.floor(d / 86400000)) + " روز پیش";
}

function renderCloudLb() {
  var box = $("cloudLb");
  if (!box) return;
  box.textContent = "";
  if (!CLOUD.ok) return;
  var rows = [];
  var blocksLb = CLOUD.me.blocked || {};
  if (CLOUD.me) rows.push({ name: state.myName || "من", av: (state.profile && state.profile.av) || "😺", col: (state.profile && state.profile.col) || "#6366f1", me: true, v: CLOUD.lb === "day" ? (CLOUD.me.day || 0) : CLOUD.lb === "week" ? (CLOUD.me.week || 0) : cloudMonthScore() });
  for (var fid in CLOUD.friends) {
    if (blocksLb[fid]) continue;
    var f = CLOUD.friends[fid];
    if (f.hidden) { rows.push({ name: "خصوصی", av: "🔒", col: "#94a3b8", me: false, v: null, fid: fid }); continue; }
    var fv = f.day != null ? (CLOUD.lb === "day" ? (f.day || 0) : CLOUD.lb === "week" ? (f.week || 0) : (f.days ? cloudSumMonth(f.days) : 0)) : null;
    if (f.privacy && f.privacy.score === false) fv = null;
    var fname = (f.privacy && f.privacy.name === false) ? "خصوصی" : (f.name || "دوست");
    var fav = (f.privacy && f.privacy.name === false) ? "🔒" : (f.av || "😺");
    rows.push({ name: fname, av: fav, col: f.col || "#6366f1", me: false, v: fv, fid: fid, bd: (f.privacy && f.privacy.medals === false) ? null : f.bd });
  }
  rows.sort(function (a, b) { return (b.v || 0) - (a.v || 0); });
  var anyFriend = Object.keys(CLOUD.friends).length;
  if (!anyFriend) {
    var emp = document.createElement("div");
    emp.className = "lb-empty";
    emp.textContent = "هنوز دوستی نداری — کد دعوتت را برای دوستات بفرست 👇";
    box.appendChild(emp);
  }
  var medal = { 1: "🥇", 2: "🥈", 3: "🥉" };
  var rank = 0;
  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    if (!row.me) rank++;
    var el = document.createElement("div");
    el.className = "lb-row" + (row.me ? " me" : "");
    var rk = document.createElement("span"); rk.className = "lb-rank"; rk.textContent = medal[rank] || toFa(rank);
    var av = document.createElement("span"); av.className = "lb-av"; av.style.background = row.col; av.textContent = row.av;
    var nm = document.createElement("span"); nm.className = "lb-name"; nm.textContent = row.name + (row.me ? " (تو)" : "");
    var sc = document.createElement("span"); sc.className = "lb-score";
    sc.textContent = row.v == null ? "—" : toFa(row.v) + " امتیاز";
    el.appendChild(rk); el.appendChild(av); el.appendChild(nm); el.appendChild(sc);
    if (row.bd != null) {
      var bd = document.createElement("span"); bd.className = "lb-score"; bd.textContent = "🏅 " + toFa(row.bd);
      el.appendChild(bd);
    }
    if (row.fid) {
      var del = document.createElement("button");
      del.type = "button"; del.textContent = "✖"; del.title = "حذف دوست";
      del.style.cssText = "border:0;background:transparent;color:var(--muted);font-size:.8rem;padding:2px 4px;cursor:pointer";
      (function (id2) { del.addEventListener("click", function () { cloudRemoveFriend(id2); }); })(row.fid);
      el.appendChild(del);
    }
    box.appendChild(el);
  }
}

function cloudSumMonth(days) {
  var mpre = todayKey().slice(0, 7);
  var s = 0;
  for (var k in days || {}) if (k.slice(0, 7) === mpre) s += days[k] || 0;
  return s;
}

function renderCloudRooms() {
  var box = $("cloudRooms");
  if (!box) return;
  box.textContent = "";
  if (!CLOUD.ok) return;
  for (var id in CLOUD.rooms) {
    var r = CLOUD.rooms[id];
    // اتاق منقضی: میزبان حذفش می‌کند، مهمان دیگر نمی‌بیندش
    if (r && typeof r.exp === "number" && r.exp < Date.now()) {
      if (r.h === CLOUD.uid) CLOUD.db.collection("rooms").doc(id).delete().catch(function () {});
      delete CLOUD.rooms[id];
      continue;
    }
    var card = document.createElement("div");
    card.className = "room-card";
    var t = document.createElement("div");
    t.className = "room-title";
    t.textContent = "⚔️ رقابت دونفره — امتیاز امروز";
    if (r && typeof r.exp === "number") {
      var left = document.createElement("span");
      left.style.cssText = "font-size:.7rem;color:var(--muted);margin-right:6px";
      left.textContent = "⌛ " + toFa(Math.max(1, Math.ceil((r.exp - Date.now()) / 86400000))) + " روز";
      t.appendChild(left);
    }
    card.appendChild(t);
    var vs = document.createElement("div");
    vs.className = "room-vs";
    function side(name, av, score, win) {
      var d = document.createElement("div");
      d.className = "room-side";
      var b = document.createElement("b"); b.textContent = av + " " + toFa(score || 0);
      var s = document.createElement("span"); s.textContent = name;
      if (win) d.style.borderColor = "#22c55e";
      d.appendChild(b); d.appendChild(s);
      return d;
    }
    var hScore = r.s && r.s[r.h] ? r.s[r.h] : 0;
    var gScore = r.g && r.s && r.s[r.g] ? r.s[r.g] : null;
    vs.appendChild(side(r.hn || "میزبان", r.hav || "😺", hScore, gScore != null && hScore > gScore));
    var dash = document.createElement("span"); dash.className = "room-dash"; dash.textContent = "vs";
    vs.appendChild(dash);
    if (r.g) vs.appendChild(side(r.gnn || "دوست", r.gav || "🙂", gScore, gScore != null && gScore > hScore));
    else {
      var wait = document.createElement("div");
      wait.className = "room-side";
      wait.innerHTML = "<b>⏳</b><span>منتظر دوست…</span>";
      var linkRow = document.createElement("div");
      linkRow.style.cssText = "margin-top:6px;display:flex;gap:6px;align-items:center";
      var linkBtn = document.createElement("button");
      linkBtn.type = "button"; linkBtn.className = "mis-btn";
      linkBtn.textContent = "🔗 کپی لینک دعوت";
      (function (rid) {
        linkBtn.addEventListener("click", function () {
          var txt = "⚔️ چالش دونفره! بیا رقابت کنیم:\n" + appBaseUrl() + "?c=" + rid;
          if (navigator.clipboard) navigator.clipboard.writeText(txt).catch(function () {});
          window.prompt("این لینک را برای دوستت بفرست:", txt);
        });
      })(id);
      linkRow.appendChild(linkBtn);
      var wrap = document.createElement("div");
      wrap.appendChild(wait); wrap.appendChild(linkRow);
      vs.appendChild(wrap);
    }
    card.appendChild(vs);
    // به‌روزرسانی امتیاز من
    if ((r.h === CLOUD.uid || r.g === CLOUD.uid)) {
      var mine = r.s && r.s[CLOUD.uid] ? r.s[CLOUD.uid] : 0;
      var cur = cloudDayScore();
      if (cur !== mine) {
        var p2 = {};
        p2["s." + CLOUD.uid] = cur;
        CLOUD.db.collection("rooms").doc(id).update(p2).catch(function () {});
      }
      var actRow = document.createElement("div");
      actRow.style.cssText = "margin-top:8px;text-align:left";
      var leaveBtn = document.createElement("button");
      leaveBtn.type = "button"; leaveBtn.className = "mis-btn";
      leaveBtn.textContent = r.h === CLOUD.uid ? "🗑 حذف اتاق" : "🚪 خروج از چالش";
      (function (rid) {
        leaveBtn.addEventListener("click", function () { cloudLeaveChallenge(rid); });
      })(id);
      actRow.appendChild(leaveBtn);
      card.appendChild(actRow);
    }
    box.appendChild(card);
  }
}

function renderCloudFeed() {
  var box = $("cloudFeed");
  if (!box) return;
  box.textContent = "";
  if (!CLOUD.ok) { box.appendChild(cloudFeedOffline()); return; }
  if (!CLOUD.feed.length) {
    var emp = document.createElement("div");
    emp.className = "lb-empty";
    emp.textContent = "فعالیت دوستان اینجا نمایش داده می‌شه 💬";
    box.appendChild(emp);
    return;
  }
  var RE = ["💪", "❤️", "🔥", "🎉"];
  var blocksFeed = CLOUD.me.blocked || {};
  for (var i = 0; i < CLOUD.feed.length; i++) {
    var f = CLOUD.feed[i];
    if (f.owner !== CLOUD.uid && blocksFeed[f.owner]) continue;
    var row = document.createElement("div");
    row.className = "feed-row";
    var head = document.createElement("div");
    head.className = "feed-head";
    var av = document.createElement("span"); av.className = "lb-av"; av.style.background = f.col || "#6366f1"; av.textContent = f.av || "😺";
    var who = document.createElement("span"); who.className = "feed-who"; who.textContent = f.name || "دوست";
    var when = document.createElement("span"); when.className = "feed-when"; when.textContent = timeAgoTxt(f.t || Date.now());
    head.appendChild(av); head.appendChild(who); head.appendChild(when);
    var actStyle = "border:0;background:transparent;color:var(--muted);font-size:.85rem;padding:2px 4px;cursor:pointer";
    if (f.owner === CLOUD.uid) {
      var delBtn = document.createElement("button");
      delBtn.type = "button"; delBtn.textContent = "🗑"; delBtn.title = "حذف پست خودم"; delBtn.style.cssText = actStyle;
      (function (o, p) { delBtn.addEventListener("click", function () { cloudDeletePost(o, p); }); })(f.owner, f.id);
      head.appendChild(delBtn);
    } else {
      var blkBtn = document.createElement("button");
      blkBtn.type = "button"; blkBtn.textContent = "🚫"; blkBtn.title = "مسدودکردن"; blkBtn.style.cssText = actStyle;
      (function (o, nm) { blkBtn.addEventListener("click", function () { cloudBlockUser(o, nm); }); })(f.owner, f.name);
      var repBtn = document.createElement("button");
      repBtn.type = "button"; repBtn.textContent = "⚠️"; repBtn.title = "گزارش پست"; repBtn.style.cssText = actStyle;
      (function (o, p) { repBtn.addEventListener("click", function () { cloudReportPost(o, p); }); })(f.owner, f.id);
      head.appendChild(blkBtn); head.appendChild(repBtn);
    }
    var txt = document.createElement("div"); txt.className = "feed-txt"; txt.textContent = f.txt || "";
    var reactRow = document.createElement("div"); reactRow.className = "feed-reacts";
    var re = f.re || {};
    var counts = {};
    for (var uidKey in re) { var e2 = re[uidKey]; counts[e2] = (counts[e2] || 0) + 1; }
    for (var ri = 0; ri < RE.length; ri++) {
      (function (emo) {
        var b = document.createElement("button");
        b.type = "button";
        var mine = re[CLOUD.uid] === emo;
        b.className = "feed-react" + (mine ? " mine" : "");
        b.textContent = emo + (counts[emo] ? " " + toFa(counts[emo]) : "");
        b.addEventListener("click", function () { cloudReact(f.owner, f.id, mine ? null : emo); });
        reactRow.appendChild(b);
      })(RE[ri]);
    }
    row.appendChild(head); row.appendChild(txt); row.appendChild(reactRow);
    box.appendChild(row);
  }
}

function cloudFeedOffline() {
  var d = document.createElement("div");
  d.className = "lb-empty";
  d.textContent = "اتصال ابری برقرار نشده — آفلاین کار می‌کنه 📡";
  return d;
}

function renderCloudBlocked() {
  var box = $("cloudBlocked");
  if (!box) return;
  box.textContent = "";
  if (!CLOUD.ok || !CLOUD.me) return;
  var blocked = CLOUD.me.blocked || {};
  var keys = Object.keys(blocked);
  if (!keys.length) return;
  var title = document.createElement("div");
  title.className = "card-hint";
  title.textContent = "🚫 کاربران مسدود — فیدشان نمایش داده نمی‌شود";
  box.appendChild(title);
  keys.forEach(function (uid) {
    var row = document.createElement("div");
    row.className = "lb-row";
    var nm = document.createElement("span");
    nm.className = "lb-name";
    nm.textContent = (CLOUD.me.blockedNames && CLOUD.me.blockedNames[uid]) || "کاربر";
    var btn = document.createElement("button");
    btn.type = "button"; btn.className = "mis-btn"; btn.textContent = "رفع مسدودی";
    btn.addEventListener("click", function () { cloudUnblockUser(uid); });
    row.appendChild(nm); row.appendChild(btn);
    box.appendChild(row);
  });
}

function renderCloud() {
  if (!$("cloudLb")) return;
  var tabs = $("lbTabs");
  if (tabs) tabs.style.display = CLOUD.ok ? "" : "none";
  // وضعیت اتصال در آمار
  var st = $("cloudStats");
  if (st && !CLOUD.ok) { st.textContent = ""; var w = document.createElement("div"); w.className = "cloud-warn"; w.textContent = "برای باشگاه ابری اینترنت لازمه — بقیه‌ی برنامه آفلاین کار می‌کنه 📡"; st.appendChild(w); }
  renderCloudStats();
  renderCloudLb();
  renderCloudRooms();
  renderCloudFeed();
  renderCloudBlocked();
  if (typeof syncRender === "function") syncRender();
}

/* ==================# پشتیبان‌گیری #================== */

/* ==================# 🔑 مودال رمز امن (جای window.prompt) #================== */
// رمزها با مودال و فیلد مخفی گرفته می‌شوند: نه روی صفحه نمایش داده می‌شوند، نه به prompt مرورگر
// وابسته‌اند (که در بعضی مرورگرها/WebViewها غیرفعال می‌شود).
var pwdResolve = null;

function askPassword(title, note, withConfirm) {
  return new Promise(function (resolve) {
    pwdResolve = resolve;
    $("pwdTitle").textContent = title;
    $("pwdNote").textContent = note || "";
    $("pwdInput").value = "";
    $("pwdInput2").value = "";
    $("pwdInput2").style.display = withConfirm ? "block" : "none";
    $("pwdErr").textContent = "";
    $("pwdErr").className = "acct-msg";
    $("pwdModal").style.display = "flex";
    setTimeout(function () { try { $("pwdInput").focus(); } catch (e) {} }, 60);
  });
}

function pwdClose(val) {
  $("pwdModal").style.display = "none";
  var r = pwdResolve; pwdResolve = null;
  if (r) r(val);
}

function pwdSubmit() {
  var p1 = $("pwdInput").value || "";
  var need2 = $("pwdInput2").style.display !== "none";
  if (p1.length < 6) {
    $("pwdErr").textContent = "رمز حداقل ۶ کاراکتر باشد ❌";
    $("pwdErr").className = "acct-msg";
    return;
  }
  if (need2 && ($("pwdInput2").value || "") !== p1) {
    $("pwdErr").textContent = "رمزها یکسان نیستند ❌";
    $("pwdErr").className = "acct-msg";
    return;
  }
  pwdClose(p1);
}

$("pwdOk").addEventListener("click", pwdSubmit);
$("pwdCancel").addEventListener("click", function () { pwdClose(null); });
$("pwdInput").addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); pwdSubmit(); } });
$("pwdInput2").addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); pwdSubmit(); } });
$("pwdModal").addEventListener("click", function (e) { if (e.target === $("pwdModal")) pwdClose(null); });

/* ==================# 💾 پشتیبان حرفه‌ای #================== */

var BACKUP_APP = "karhaye-roozane";
var BACKUP_VER = 2;
var APP_VER = "4.0.0";
var pendingImport = null;
var importTries = 0;

function browserTz() {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch (e) { return "UTC"; }
}

function bkFileName() { return "karhaye-roozane-backup-" + todayKey() + ".json"; }

function writeBackupText(text, enc) {
  var name = bkFileName();
  try {
    if (window.AndroidApp && typeof window.AndroidApp.saveBackup === "function") {
      window.AndroidApp.saveBackup(name, text);
    } else {
      var blob = new Blob([text], { type: "application/json" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    }
    state.lastBackupAt = Date.now();
    saveState();
    renderBackupInfo();
    showToast(enc ? "پشتیبان رمزدار ذخیره شد 🔐" : "پشتیبان ذخیره شد 💾");
  } catch (e) {
    showToast("مشکل در ذخیره پشتیبان ❌");
  }
}

function exportData() {
  if (lockState.key && lockState.salt) {
    var raw = JSON.stringify(state);
    encryptText(lockState.key, lockState.salt, raw).then(function (blob) {
      var env = { app: BACKUP_APP, v: BACKUP_VER, exportedAt: Date.now(), enc: true, tz: state.tz || browserTz(), blob: blob };
      writeBackupText(JSON.stringify(env, null, 2), true);
    }).catch(function () {
      showToast("ساخت پشتیبان رمزدار ناموفق بود ❌");
    });
    return;
  }
  var plain = { app: BACKUP_APP, v: BACKUP_VER, exportedAt: Date.now(), enc: false, tz: state.tz || browserTz(), data: state };
  writeBackupText(JSON.stringify(plain, null, 2), false);
}

// پشتیبان ابری اختیاری: کل داده با رمز خودِ کاربر رمزگذاری می‌شود؛ کلید هرگز به سرور نمی‌رود
function cloudBackupUp() {
  if (!CLOUD.ok || !CLOUD.db || !CLOUD.uid) { showToast("اول آنلاین/وارد حساب شو ☁️"); return; }
  var u = CLOUD.auth && CLOUD.auth.currentUser;
  if (!u || u.isAnonymous) { showToast("برای پشتیبان ابری اول با ایمیل یا گوگل وارد شو 🔐"); return; }
  askPassword("رمز پشتیبان ابری رمزدار", "همین رمز را هنگام بازیابی لازم داری؛ اگر فراموشش کنی بازیابی ممکن نیست. کلید هرگز آپلود نمی‌شود.", true).then(function (pin) {
    if (pin === null) return;
    var salt = crypto.getRandomValues(new Uint8Array(16));
    showToast("در حال رمزگذاری و آپلود… ⏳");
    return deriveKey(pin, salt).then(function (k) {
      return encryptText(k, salt, JSON.stringify(state));
    }).then(function (blob) {
      if (blob.length > 850000) throw { code: "backup/too-large" };
      return CLOUD.db.collection("backups").doc(CLOUD.uid).set({
        blob: blob,
        t: Date.now(),
        v: 1,
        tz: state.tz || browserTz()
      });
    }).then(function () {
      showToast("پشتیبان ابری رمزدار ذخیره شد ☁️🔐");
    }).catch(function (e) {
      if (e && e.code === "backup/too-large") showToast("حجم داده برای پشتیبان ابری زیاد است؛ از پشتیبان فایل استفاده کن ❌");
      else showToast("پشتیبان ابری ناموفق بود — اینترنت/دسترسی را بررسی کن ❌");
    });
  });
}

function cloudBackupDown() {
  if (!CLOUD.ok || !CLOUD.db || !CLOUD.uid) { showToast("اول آنلاین/وارد حساب شو ☁️"); return; }
  var u = CLOUD.auth && CLOUD.auth.currentUser;
  if (!u || u.isAnonymous) { showToast("برای بازیابی ابری اول با ایمیل یا گوگل وارد شو 🔐"); return; }
  CLOUD.db.collection("backups").doc(CLOUD.uid).get().then(function (d) {
    if (!d.exists) { showToast("پشتیبان ابری برای این حساب پیدا نشد"); return; }
    var doc = d.data() || {};
    var blob = doc.blob;
    if (typeof blob !== "string" || blob.indexOf(LOCK_PREFIX) !== 0) { showToast("پشتیبان ابری خراب است ❌"); return; }
    var parts = blob.slice(LOCK_PREFIX.length).split("|");
    if (parts.length !== 3) { showToast("پشتیبان ابری خراب است ❌"); return; }
    return askPassword("بازیابی از پشتیبان ابری", "رمزی که هنگام گرفتن پشتیبان ابری گذاشتی را وارد کن.", false).then(function (pin) {
      if (pin === null) return;
      return deriveKey(pin, b642buf(parts[0])).then(function (k) {
        return crypto.subtle.decrypt({ name: "AES-GCM", iv: b642buf(parts[1]) }, k, b642buf(parts[2]));
      }).then(function (pt) {
        var incoming = JSON.parse(new TextDecoder().decode(pt));
        if (!isUsableBackupData(incoming)) throw new Error("bad");
        incoming = sanitize(incoming);
        if (!window.confirm("داده‌های فعلی این دستگاه با پشتیبان ابری جایگزین شود؟ (فایل پشتیبان محلی جداگانه بگیر)")) return;
        state = incoming;
        if (!state.tz) state.tz = browserTz();
        acctAfterLocalReplace();
        ensureCat(); ensureProfile(); ensureMissions(); ensureStreak();
        snapshotDay();
        saveState();
        renderAll();
        renderProfile();
        renderBackupInfo();
        switchTab(state.tab || "home");
        cloudPush(true);
        showToast("از پشتیبان ابری بازیابی شد ✅");
      }).catch(function () {
        showToast("رمز اشتباه یا پشتیبان آسیب‌دیده ❌");
      });
    });
  }).catch(function () {
    showToast("دریافت پشتیبان ابری ناموفق بود ❌");
  });
}

/* ==================# همگام‌سازی رمزدار چنددستگاهی (ادغام‌محور) #================== */
var SYNC_CFG_KEY = "dailyTasksSync_v1";
var SYNC_PRE_KEY = "dailyTasksPreSync_v1";
var SYNC_META_KEY = "dailyTasksSyncMeta_v2";
var SYNC = { cfg: null, key: null, busy: false, pushT: null, pollT: null, conflict: null, note: "", meta: null, retryT: null };

// آرایه‌هایی که ادغام اجتماع آیتم‌ها را دارند (شناسه‌ی عددی/متنی) + سنگ‌قبر حذف
var SYNC_ARR_KEYS = { tasks: 1, birthdays: 1, brain: 1, reminders: 1, goals: 1, letters: 1, friends: 1, challenges: 1, ledger: 1, trackerDefs: 1 };

function syncHash(s) {
  var h = 2166136261;
  for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = (h * 16777619) >>> 0; }
  return h.toString(36) + ":" + s.length.toString(36);
}
function syncClone(o) { return JSON.parse(JSON.stringify(o)); }
function syncHas(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
function syncItemId(it) {
  if (!it || typeof it !== "object") return null;
  if (typeof it.id === "number") return String(it.id);
  if (typeof it.id === "string" && it.id) return it.id;
  return null;
}
function syncUnitIds(v) {
  var out = {}, i, sid;
  if (Array.isArray(v)) {
    for (i = 0; i < v.length; i++) { sid = syncItemId(v[i]); if (sid !== null) out[sid] = 1; }
    return out;
  }
  if (v && typeof v === "object") {
    for (sid in v) if (Object.prototype.hasOwnProperty.call(v, sid)) out[sid] = 1;
    return out;
  }
  return null;
}

// شناسه‌ی هر آیتم + زمان آخرین تغییر محتوایش؛ برای اینکه سنگ‌قبر فقط آیتم تغییری‌نکرده را حذف کند
function syncUnitMeta(v, prev) {
  var out = {}, i, sid, raw, h, p;
  function put(item, sid) {
    try { raw = JSON.stringify(item); } catch (e) { raw = ""; }
    h = syncHash(typeof raw === "string" ? raw : String(raw));
    p = prev && prev[sid];
    var pt = Number(p && (p.t !== undefined ? p.t : p)) || 0;
    out[sid] = { t: (p && p.h === h && pt > 0) ? pt : Date.now(), h: h };
  }
  if (Array.isArray(v)) {
    for (i = 0; i < v.length; i++) { sid = syncItemId(v[i]); if (sid !== null) put(v[i], sid); }
    return out;
  }
  if (v && typeof v === "object") {
    for (sid in v) if (Object.prototype.hasOwnProperty.call(v, sid)) put(v[sid], sid);
    return out;
  }
  return null;
}

function syncLoadCfg() {
  try { SYNC.cfg = JSON.parse(window.localStorage.getItem(SYNC_CFG_KEY) || "null"); } catch (e) { SYNC.cfg = null; }
  if (SYNC.cfg && typeof SYNC.cfg !== "object") SYNC.cfg = null;
  return SYNC.cfg;
}
function syncSaveCfg() {
  try {
    if (SYNC.cfg) window.localStorage.setItem(SYNC_CFG_KEY, JSON.stringify(SYNC.cfg));
    else window.localStorage.removeItem(SYNC_CFG_KEY);
  } catch (e) {}
}

function syncMetaLoad() {
  var m = null;
  try { m = JSON.parse(window.localStorage.getItem(SYNC_META_KEY) || "null"); } catch (e) {}
  if (!m || typeof m !== "object" || m.v !== 2) m = { v: 2, kt: {}, kh: {}, ids: {}, td: {} };
  if (!m.kt || typeof m.kt !== "object") m.kt = {};
  if (!m.kh || typeof m.kh !== "object") m.kh = {};
  if (!m.ids || typeof m.ids !== "object") m.ids = {};
  if (!m.td || typeof m.td !== "object") m.td = {};
  SYNC.meta = m;
  return m;
}
function syncMetaSave() {
  if (!SYNC.meta) return;
  try { window.localStorage.setItem(SYNC_META_KEY, JSON.stringify(SYNC.meta)); } catch (e) {}
}
// محاسبه‌ی «کدام کلید از کِی تغییر کرده» + سنگ‌قبر آیتم‌های حذف‌شده (برای انتشار حذف به دستگاه دیگر)
function syncMetaTrack() {
  if (!SYNC.meta) syncMetaLoad();
  var m = SYNC.meta, now = Date.now(), changed = false, k;
  for (k in state) {
    if (!Object.prototype.hasOwnProperty.call(state, k)) continue;
    var raw;
    try { raw = JSON.stringify(state[k]); } catch (e) { raw = ""; }
    if (typeof raw !== "string") raw = String(raw);
    var h = syncHash(raw);
    if (m.kh[k] === h) continue;
    m.kt[k] = now; m.kh[k] = h; changed = true;
    var ids = syncUnitMeta(state[k], m.ids[k]);
    if (ids) {
      var oldIds = m.ids[k] || {};
      var td = m.td[k] || (m.td[k] = {});
      for (var oid in oldIds) if (!ids[oid]) td[oid] = now;
      for (var nid in ids) if (td[nid]) delete td[nid];
      m.ids[k] = ids;
      if (!Object.keys(td).length) delete m.td[k];
    }
  }
  for (k in m.kh) {
    if (!Object.prototype.hasOwnProperty.call(m.kh, k)) continue;
    if (!Object.prototype.hasOwnProperty.call(state, k)) { m.kt[k] = now; m.kh[k] = "missing"; changed = true; }
  }
  var cutoff = now - 90 * 86400000;
  for (k in m.td) {
    var bucket = m.td[k];
    if (!bucket || typeof bucket !== "object") { delete m.td[k]; continue; }
    for (var tid in bucket) if (!(Number(bucket[tid]) >= cutoff)) delete bucket[tid];
    if (!Object.keys(bucket).length) delete m.td[k];
  }
  if (changed) syncMetaSave();
  return m;
}
// پس از ادغام: اثر انگشت کلیدها بدون تغییر زمان‌ها (تا ادغام بعدی دوباره‌شماری نشود)
function syncMetaSnap(st) {
  var m = SYNC.meta || syncMetaLoad(), k;
  for (k in st) {
    if (!Object.prototype.hasOwnProperty.call(st, k)) continue;
    var raw;
    try { raw = JSON.stringify(st[k]); } catch (e) { raw = ""; }
    if (typeof raw !== "string") raw = String(raw);
    m.kh[k] = syncHash(raw);
    var ids = syncUnitMeta(st[k], m.ids[k]);
    if (ids) m.ids[k] = ids;
  }
}

// حذف سنگ‌قبرِ آیتم‌هایی که در حالت نهایی وجود دارند (احیای آگاهانه)
function syncPruneTd(st) {
  var m = SYNC.meta;
  if (!m || !m.td) return;
  var k, id, ids;
  for (k in m.td) {
    if (!Object.prototype.hasOwnProperty.call(m.td, k)) continue;
    ids = syncUnitIds(st[k]);
    if (ids) for (id in ids) if (m.td[k] && m.td[k][id]) delete m.td[k][id];
    if (m.td[k] && !Object.keys(m.td[k]).length) delete m.td[k];
  }
}

// ادغام دوفیلدی: عددی‌های پیشرفت (XP/سکه) بیشتر برنده؛ کلیدهای دیگر جدیدترین زمان؛ آیتم‌ها اجتماع با سنگ‌قبر
function syncMergeStates(local, lmt, cloud, cmt, ltd, ctd) {
  var out = {}, notes = { added: 0, deleted: 0, localOnly: 0, cloudOnly: 0, overlap: 0 };
  var keys = {}, k;
  for (k in local) if (Object.prototype.hasOwnProperty.call(local, k)) keys[k] = 1;
  for (k in cloud) if (Object.prototype.hasOwnProperty.call(cloud, k)) keys[k] = 1;
  for (k in keys) {
    if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
    var lHas = syncHas(local, k) && local[k] !== undefined;
    var cHas = syncHas(cloud, k) && cloud[k] !== undefined;
    var lt = Number(lmt && lmt[k]) || 0;
    var ct = Number(cmt && cmt[k]) || 0;
    if (SYNC_ARR_KEYS[k] && Array.isArray(local[k] || cloud[k])) {
      out[k] = syncMergeArr(k, lHas ? local[k] : [], cHas ? cloud[k] : [], lt, ct, ltd, ctd, notes, lmt, cmt);
      continue;
    }
    if (lHas && cHas) {
      var lv = local[k], cv = cloud[k];
      if (JSON.stringify(lv) === JSON.stringify(cv)) { out[k] = syncClone(lv); continue; }
      if (k === "xp" || k === "coins") { out[k] = Math.max(Number(lv) || 0, Number(cv) || 0); continue; }
      if (lt > 0 && ct > 0) {
        notes.overlap++;
        if (syncIsMap(lv) && syncIsMap(cv)) out[k] = syncMergeMap(lv, cv, ct, lt, 0, syncTombFor(k, ltd, ctd), notes);
        else out[k] = (ct > lt) ? syncClone(cv) : syncClone(lv);
        if (ct > lt) notes.cloudOnly++; else notes.localOnly++;
      } else if (ct > 0) { out[k] = syncClone(cv); notes.cloudOnly++; }
      else { out[k] = syncClone(lv); notes.localOnly++; }
    } else if (cHas) { out[k] = syncClone(cloud[k]); notes.added++; }
    else if (lHas) { out[k] = syncClone(local[k]); }
  }
  return { state: out, notes: notes };
}

function syncTombFor(k, ltd, ctd) {
  var tomb = {}, id;
  var ta = (ltd && ltd[k]) || {}, tb = (ctd && ctd[k]) || {};
  for (id in ta) tomb[id] = Math.max(tomb[id] || 0, Number(ta[id]) || 0);
  for (id in tb) tomb[id] = Math.max(tomb[id] || 0, Number(tb[id]) || 0);
  return tomb;
}

function syncMergeArr(k, lArr, cArr, lt, ct, ltd, ctd, notes, lmt, cmt) {
  var tomb = syncTombFor(k, ltd, ctd), id;
  // سنگ‌قبر فقط آیتمی را حذف می‌کند که بعد از زمان حذف تغییر نکرده باشد (ویرایش دیرهنگام احیا می‌شود)
  function tombKills(sid) {
    var ts = Number(tomb[sid]) || 0;
    if (!ts) return false;
    var sideTs = function (mt) {
      var bucket = mt && mt.ids && mt.ids[k];
      var p = bucket && bucket[sid];
      return Number(p && p.t !== undefined ? p.t : p) || 0;
    };
    var last = Math.max(sideTs(lmt), sideTs(cmt));
    return !(last > ts);
  }
  var out = [], seen = {}, i, it, sid;
  for (i = 0; i < lArr.length; i++) {
    it = lArr[i];
    sid = syncItemId(it);
    if (sid === null) { out.push(syncClone(it)); continue; }
    if (tombKills(sid)) { notes.deleted++; continue; }
    seen[sid] = out.length;
    out.push(syncClone(it));
  }
  for (i = 0; i < cArr.length; i++) {
    it = cArr[i];
    sid = syncItemId(it);
    if (sid === null) continue;
    if (tombKills(sid)) { if (!syncHas(seen, sid)) notes.deleted++; continue; }
    if (syncHas(seen, sid)) {
      var at = seen[sid];
      if (ct > lt && JSON.stringify(out[at]) !== JSON.stringify(it)) out[at] = syncClone(it);
    } else {
      seen[sid] = out.length;
      out.push(syncClone(it));
      notes.added++;
    }
  }
  return out;
}

function syncIsMap(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
// ادغام نقشه‌ها (تاریخچه/یادداشت/حال/پومودورو/…) تا تغییرات مختلف دو دستگاه هم بمانند
function syncMergeMap(lv, cv, ct, lt, depth, tomb, notes) {
  if (!syncIsMap(lv) || !syncIsMap(cv)) return (ct > lt) ? syncClone(cv) : syncClone(lv);
  var out = {}, k;
  for (k in lv) {
    if (!Object.prototype.hasOwnProperty.call(lv, k)) continue;
    if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
    if (depth === 0 && syncHas(tomb, k)) { if (notes) notes.deleted++; continue; }
    out[k] = syncClone(lv[k]);
  }
  for (k in cv) {
    if (!Object.prototype.hasOwnProperty.call(cv, k)) continue;
    if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
    if (depth === 0 && syncHas(tomb, k)) continue;
    if (!syncHas(out, k)) { out[k] = syncClone(cv[k]); if (notes) notes.added++; continue; }
    if (JSON.stringify(out[k]) === JSON.stringify(cv[k])) continue;
    if (depth < 3 && syncIsMap(out[k]) && syncIsMap(cv[k])) out[k] = syncMergeMap(out[k], cv[k], ct, lt, depth + 1, null, notes);
    else if (ct > lt) out[k] = syncClone(cv[k]);
  }
  return out;
}

var syncDbP = null;
function syncDb() {
  if (syncDbP) return syncDbP;
  syncDbP = new Promise(function (res, rej) {
    if (!window.indexedDB) { rej(new Error("noidb")); return; }
    var rq = indexedDB.open("krsync", 1);
    rq.onupgradeneeded = function () { if (!rq.result.objectStoreNames.contains("keys")) rq.result.createObjectStore("keys"); };
    rq.onsuccess = function () { res(rq.result); };
    rq.onerror = function () { rej(rq.error); };
  });
  return syncDbP;
}
function syncIdb(mode, fn) {
  return syncDb().then(function (db) {
    return new Promise(function (res, rej) {
      var tx = db.transaction("keys", mode);
      var rq = fn(tx.objectStore("keys"));
      tx.oncomplete = function () { res(rq ? rq.result : undefined); };
      tx.onerror = function () { rej(tx.error); };
    });
  });
}
function syncKeyGet() { return syncIdb("readonly", function (st) { return st.get("k"); }); }
function syncKeyPut(k) { return syncIdb("readwrite", function (st) { return st.put(k, "k"); }); }
function syncKeyDel() { return syncIdb("readwrite", function (st) { return st.delete("k"); }).catch(function () {}); }

function syncEnsureKey() {
  if (SYNC.key) return Promise.resolve(SYNC.key);
  return syncKeyGet().then(function (k) {
    if (!k) throw new Error("nokey");
    SYNC.key = k;
    return k;
  });
}

function syncRender(note) {
  var box = $("cloudSync");
  if (!box) return;
  if (note) SYNC.note = note;
  box.textContent = "";
  var head = document.createElement("h2");
  head.className = "section-title";
  head.textContent = "🔄 همگام‌سازی رمزدار دستگاه‌ها";
  box.appendChild(head);
  var hint = document.createElement("p");
  hint.className = "card-hint";
  hint.textContent = "کارها، تنظیمات، یادداشت و وضعیت گربه با رمز خودت رمز می‌شوند؛ فقط متن رمزشده در ابر می‌ماند و کلید فقط روی همین دستگاه ذخیره می‌شود. تغییرات دو دستگاه ادغام می‌شوند و حذف‌ها هم منتقل می‌شوند. این قابلیت هنوز آزمایشی است؛ قبل از اتکا، پشتیبان بگیر.";
  box.appendChild(hint);
  var u = CLOUD.auth && CLOUD.auth.currentUser;
  if (!CLOUD.ok || !u || u.isAnonymous) {
    var p = document.createElement("p"); p.className = "card-hint";
    p.textContent = "برای همگام‌سازی بین دو دستگاه اول با ایمیل یا گوگل وارد حساب شو 🔐";
    box.appendChild(p);
    return;
  }
  if (!window.crypto || !crypto.subtle || !window.indexedDB) {
    var p2 = document.createElement("p"); p2.className = "card-hint";
    p2.textContent = "این مرورگر از همگام‌سازی رمزدار پشتیبانی نمی‌کند ❌";
    box.appendChild(p2);
    return;
  }
  var row = document.createElement("div");
  row.className = "cloud-row";
  row.style.marginTop = "6px";
  if (!SYNC.cfg || !SYNC.cfg.on) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "footer-btn"; b.textContent = "🔐 روشن کردن همگام‌سازی";
    b.addEventListener("click", syncEnable);
    row.appendChild(b);
    box.appendChild(row);
    return;
  }
  var st = document.createElement("p");
  st.className = "card-hint";
  st.style.margin = "0 0 6px";
  var stTxt = "نسخه ابری: " + toFa(SYNC.cfg.lastRev || 0) + " • " + (SYNC.cfg.pending ? "در انتظار ارسال (وقتی اینترنت بود خودکار می‌رود)…" : (SYNC.note || "آماده"));
  if (SYNC.cfg.t) stTxt += " • آخرین همگام‌سازی موفق: " + new Date(SYNC.cfg.t).toLocaleTimeString("fa-IR");
  st.textContent = stTxt;
  box.appendChild(st);
  if (SYNC.note && /نمی‌خواند|هم‌خوان|ناموفق|بزرگ|خطا/.test(SYNC.note)) {
    var fix = document.createElement("p");
    fix.className = "card-hint";
    fix.style.color = "#f59e0b";
    fix.textContent = "راه‌حل: اتصال اینترنت و ورود حساب را بررسی کن؛ اگر پیام «کلید نمی‌خواند» بود، همگام‌سازی را خاموش و با همان رمز نسخه‌ی ابری دوباره روشن کن.";
    box.appendChild(fix);
  }
  var b1 = document.createElement("button");
  b1.type = "button"; b1.className = "footer-btn"; b1.textContent = "⤴️ ارسال الان";
  b1.addEventListener("click", function () { syncPush(true); });
  var b2 = document.createElement("button");
  b2.type = "button"; b2.className = "footer-btn"; b2.textContent = "⬇️ دریافت و ادغام";
  b2.addEventListener("click", function () { syncCheck(true); });
  var b3 = document.createElement("button");
  b3.type = "button"; b3.className = "footer-btn"; b3.textContent = "⛔ خاموش";
  b3.addEventListener("click", syncDisable);
  row.appendChild(b1); row.appendChild(b2); row.appendChild(b3);
  box.appendChild(row);
  if (SYNC.conflict) {
    var warn = document.createElement("p");
    warn.className = "card-hint";
    warn.style.color = "#f59e0b";
    warn.textContent = "⚠️ دستگاه دیگری نسخه جدیدتری فرستاده (نسخه‌ی قبلیِ بدون ادغام). یکی را انتخاب کن:";
    box.appendChild(warn);
    var row2 = document.createElement("div");
    row2.className = "cloud-row";
    var c1 = document.createElement("button");
    c1.type = "button"; c1.className = "footer-btn"; c1.textContent = "⬇️ اعمال نسخه ابری";
    c1.addEventListener("click", syncResolveCloud);
    var c2 = document.createElement("button");
    c2.type = "button"; c2.className = "footer-btn"; c2.textContent = "⤴️ ارسال نسخه من";
    c2.addEventListener("click", function () { syncPush(true); });
    row2.appendChild(c1); row2.appendChild(c2);
    box.appendChild(row2);
  }
  acctInfraRender();
}

function syncEnable() {
  var u = CLOUD.auth && CLOUD.auth.currentUser;
  if (!CLOUD.ok || !u || u.isAnonymous) { showToast("برای همگام‌سازی اول با ایمیل/گوگل وارد شو 🔐"); return; }
  if (lockState.key) { showToast("اول قفل رمز را بردار 🔒"); return; }
  askPassword("رمز همگام‌سازی رمزدار", "همین رمز را روی دستگاه دوم هم لازم داری. کلید فقط روی همین دستگاه ذخیره می‌شود و به سرور نمی‌رود.", true).then(function (pin) {
    if (pin === null) return;
    showToast("در حال راه‌اندازی همگام‌سازی… ⏳");
    // اگر نسخه ابری از قبل هست، نمک همان نسخه را برمی‌داریم تا کلید با دستگاه دوم یکی شود
    var ref = CLOUD.db.collection("sync").doc(CLOUD.uid);
    ref.get().then(function (d) {
      var cloudSalt = null;
      if (d.exists) {
        var blob = (d.data() || {}).blob;
        if (typeof blob === "string" && blob.indexOf(LOCK_PREFIX) === 0) {
          var parts = blob.slice(LOCK_PREFIX.length).split("|");
          if (parts.length === 3 && parts[0]) { try { cloudSalt = b642buf(parts[0]); } catch (e) { cloudSalt = null; } }
        }
      }
      return cloudSalt;
    }).catch(function () { return null; }).then(function (cloudSalt) {
      var salt = (cloudSalt && cloudSalt.length >= 16) ? cloudSalt : crypto.getRandomValues(new Uint8Array(16));
      return deriveKey(pin, salt).then(function (k) {
        return syncKeyPut(k).then(function () { return { k: k, salt: salt }; });
      });
    }).then(function (r) {
      SYNC.key = r.k;
      SYNC.cfg = { on: true, salt: b2b64(r.salt), dv: "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), lastRev: 0, lastHash: null, t: 0, pending: false };
      syncSaveCfg();
      // چک اولیه با حالت manual: حتی اگر تب الان مخفی باشد، نسخه ابری باید قبل از هر ارسال بررسی شود
      return syncCheck(true).then(function (had) { if (!had) return syncPush(true); });
    }).then(function () {
      syncStartPoll();
      syncRender("راه‌اندازی شد");
      showToast("همگام‌سازی روشن شد ✅");
    }).catch(function () { showToast("راه‌اندازی همگام‌سازی ناموفق بود ❌"); });
  });
}

function syncDisable() {
  if (!window.confirm("همگام‌سازی خاموش شود؟ نسخه ابری پاک نمی‌شود و بعداً می‌توانی دوباره وصل شوی.")) return;
  if (!SYNC.cfg) syncLoadCfg();
  if (SYNC.cfg) { SYNC.cfg.on = false; syncSaveCfg(); }
  clearInterval(SYNC.pollT); SYNC.pollT = null;
  clearTimeout(SYNC.pushT); SYNC.pushT = null;
  clearTimeout(SYNC.retryT); SYNC.retryT = null;
  syncKeyDel();
  SYNC.key = null; SYNC.conflict = null;
  syncRender("خاموش شد");
}

function syncSoon() {
  if (!SYNC.cfg) syncLoadCfg();
  if (!SYNC.cfg || !SYNC.cfg.on) return;
  clearTimeout(SYNC.pushT);
  SYNC.pushT = setTimeout(function () { syncPush(false); }, 15000);
}

function syncDecryptBlob(blob) {
  if (typeof blob !== "string" || blob.indexOf(LOCK_PREFIX) !== 0) return Promise.reject(new Error("bad"));
  var parts = blob.slice(LOCK_PREFIX.length).split("|");
  if (parts.length !== 3) return Promise.reject(new Error("bad"));
  return syncEnsureKey().then(function (k) {
    return crypto.subtle.decrypt({ name: "AES-GCM", iv: b642buf(parts[1]) }, k, b642buf(parts[2]));
  }).then(function (pt) { return JSON.parse(new TextDecoder().decode(pt)); });
}

function syncMarkPending(on) {
  if (!SYNC.cfg) return;
  SYNC.cfg.pending = !!on;
  syncSaveCfg();
  clearTimeout(SYNC.retryT);
  if (on) {
    SYNC.retryT = setTimeout(function () {
      if (!SYNC.cfg || !SYNC.cfg.on || !SYNC.cfg.pending) return;
      if (navigator.onLine === false) return;
      syncPush(true);
    }, 60000);
  }
}

function syncPush(force) {
  if (!SYNC.cfg || !SYNC.cfg.on || !CLOUD.ok || !CLOUD.uid || SYNC.busy) return Promise.resolve(false);
  var u = CLOUD.auth && CLOUD.auth.currentUser;
  if (!u || u.isAnonymous) return Promise.resolve(false);
  if (lockState.key || lockState.locked) return Promise.resolve(false);
  if (document.visibilityState === "hidden" && !force) return Promise.resolve(false);
  syncMetaTrack();
  var env = { v: 2, st: state, mt: SYNC.meta.kt, td: SYNC.meta.td, dv: SYNC.cfg.dv, at: Date.now() };
  var raw = JSON.stringify(env);
  var h = syncHash(JSON.stringify(state));
  if (!force && h === SYNC.cfg.lastHash) return Promise.resolve(false);
  if (raw.length + 200 > 850000) { syncRender("داده برای همگام‌سازی بزرگ است"); return Promise.resolve(false); }
  var ref = CLOUD.db.collection("sync").doc(CLOUD.uid);
  // قبل از بازنویسی نسخه ابری: اگر نسخه ابری جلوتر است اول ادغام کن تا تغییرات دستگاه دیگر از دست نرود
  var pre = (force && (SYNC.cfg.lastRev || 0) > 0)
    ? ref.get().then(function (d) {
        if (d.exists && Number(d.data().rev) > (SYNC.cfg.lastRev || 0)) return syncCheck(true).then(function () { return false; });
        return true;
      }).catch(function () { return true; })
    : Promise.resolve(true);
  return pre.then(function (can) {
    if (!can) return false;
    SYNC.busy = true;
    return syncEnsureKey().then(function (k) {
    return encryptText(k, b642buf(SYNC.cfg.salt), raw);
  }).then(function (blob) {
    return CLOUD.db.runTransaction(function (tx) {
      return tx.get(ref).then(function (d) {
        var cur = (d.exists && typeof d.data().rev === "number") ? d.data().rev : 0;
        var oldBlob = d.exists ? d.data().blob : null;
        if (typeof oldBlob === "string" && oldBlob.indexOf(LOCK_PREFIX) === 0) {
          var p = oldBlob.slice(LOCK_PREFIX.length).split("|");
          if (p.length === 3 && p[0] !== SYNC.cfg.salt) throw { code: "sync/salt" };
        }
        if (!force && cur > (SYNC.cfg.lastRev || 0)) throw { code: "sync/stale" };
        tx.set(ref, { blob: blob, rev: cur + 1, t: Date.now(), dv: SYNC.cfg.dv }, { merge: true });
        return cur + 1;
      });
    });
  }).then(function (rev) {
    SYNC.cfg.lastRev = rev; SYNC.cfg.lastHash = h; SYNC.cfg.t = Date.now();
    syncMarkPending(false);
    syncRender("ارسال شد");
    return true;
  }).catch(function (e) {
    if (e && e.code === "sync/stale") { syncRender("نسخه ابری جدیدتر است"); syncCheck(false); }
    else if (e && e.code === "sync/salt") {
      syncRender("کلید این دستگاه با نسخه ابری هم‌خوان نیست — همگام‌سازی را خاموش و با رمز نسخه ابری دوباره روشن کن");
      showToast("کلید همگام‌سازی با نسخه ابری نمی‌خواند ❌");
    }
    else { syncMarkPending(true); syncRender("ارسال ناموفق — دوباره تلاش می‌شود"); }
    return false;
  }).then(function (v) { SYNC.busy = false; return v; }, function (e) { SYNC.busy = false; throw e; });
  });
}

// جایگزینی کامل با نسخه ابری (انتخاب آگاهانه‌ی کاربر در تعارض نسخه‌های قدیمی یا دکمه‌ی اعمال)
function syncApplyCloudDoc(doc, payload) {
  if (lockState.key) { showToast("اول قفل رمز را بردار 🔒"); return Promise.reject(new Error("locked")); }
  var incoming;
  if (payload && payload.v === 2 && payload.st && typeof payload.st === "object") incoming = sanitize(payload.st);
  else incoming = sanitize(payload || {});
  if (!incoming || typeof incoming !== "object") return Promise.reject(new Error("bad"));
  try { window.localStorage.setItem(SYNC_PRE_KEY, JSON.stringify(state)); } catch (e) {}
  state = incoming;
  if (!state.tz) state.tz = browserTz();
  acctAfterLocalReplace();
  ensureCat(); ensureProfile(); ensureMissions(); ensureStreak();
  snapshotDay();
  saveState();
  renderAll();
  renderProfile();
  renderCloud();
  renderBackupInfo();
  switchTab(state.tab || "home");
  var t = (payload && payload.v === 2 && payload.mt) ? payload.mt : null;
  SYNC.meta = { v: 2, kt: {}, kh: {}, ids: {}, td: (payload && payload.v === 2 && payload.td) ? syncClone(payload.td) : {} };
  var fallbackT = Number(doc && doc.t) || Date.now();
  var k;
  for (k in state) SYNC.meta.kt[k] = Number(t && t[k]) || fallbackT;
  syncMetaSnap(state);
  syncPruneTd(state);
  syncMetaSave();
  SYNC.cfg.lastRev = (doc && doc.rev) || 0;
  SYNC.cfg.lastHash = syncHash(JSON.stringify(state));
  syncSaveCfg();
  SYNC.conflict = null;
  syncRender("نسخه ابری اعمال شد");
  try { cloudPush(true); } catch (e) {}
  showToast("همگام‌سازی شد ✅");
  return Promise.resolve(true);
}

// ادغام نسخه ابری با داده محلی؛ قبل از هر تغییر نسخه‌ی محلی در SYNC_PRE_KEY نگه داشته می‌شود
function syncMergeApply(env, doc, localClean) {
  if (lockState.key) { showToast("اول قفل رمز را بردار 🔒"); return Promise.reject(new Error("locked")); }
  if (SYNC.busy) return Promise.resolve(false);
  SYNC.busy = true;
  try {
    syncMetaTrack();
    var cloudState = sanitize(env.st || {});
    var cloudMt = (env.mt && typeof env.mt === "object") ? env.mt : {};
    var cloudTd = (env.td && typeof env.td === "object") ? env.td : {};
    var lmt = SYNC.meta.kt || {}, ltd = SYNC.meta.td || {};
    var res = syncMergeStates(state, lmt, cloudState, cloudMt, ltd, cloudTd);
    var merged = sanitize(res.state);
    var changed = JSON.stringify(merged) !== JSON.stringify(state);
    var mergedMt = {}, mergedTd = {}, k, id;
    for (k in lmt) mergedMt[k] = Number(lmt[k]) || 0;
    for (k in cloudMt) if (!(k in mergedMt) || (Number(cloudMt[k]) || 0) > mergedMt[k]) mergedMt[k] = Number(cloudMt[k]) || 0;
    for (k in ltd) mergedTd[k] = syncClone(ltd[k]);
    for (k in cloudTd) {
      if (!mergedTd[k]) { mergedTd[k] = syncClone(cloudTd[k]); continue; }
      for (id in cloudTd[k]) if (!(id in mergedTd[k]) || Number(cloudTd[k][id]) > Number(mergedTd[k][id] || 0)) mergedTd[k][id] = Number(cloudTd[k][id]) || 0;
    }
    if (changed) {
      try { window.localStorage.setItem(SYNC_PRE_KEY, JSON.stringify(state)); } catch (e) {}
      state = merged;
      if (!state.tz) state.tz = browserTz();
      acctAfterLocalReplace();
      ensureCat(); ensureProfile(); ensureMissions(); ensureStreak();
      snapshotDay();
      saveState();
      renderAll();
      renderProfile();
      renderCloud();
      renderBackupInfo();
      switchTab(state.tab || "home");
    }
    SYNC.meta = { v: 2, kt: mergedMt, kh: {}, ids: {}, td: mergedTd };
    syncMetaSnap(state);
    syncPruneTd(state);
    syncMetaSave();
    SYNC.cfg.lastRev = (doc && doc.rev) || 0;
    SYNC.cfg.lastHash = syncHash(JSON.stringify(state));
    syncSaveCfg();
    SYNC.conflict = null;
    syncRender(changed ? "ادغام شد — تغییرات دستگاه دیگر اعمال شد" : "همگام و به‌روز");
    var moved = (res.notes.added || 0) + (res.notes.deleted || 0);
    if (moved) showToast("ادغام انجام شد ✅ (" + toFa(moved) + " مورد از دستگاه دیگر)");
    else if (changed) showToast("همگام‌سازی شد ✅");
    if (changed) { try { cloudPush(true); } catch (e) {} }
    SYNC.busy = false;
    if (!localClean) setTimeout(function () { syncPush(true); }, 80);
    return Promise.resolve(true);
  } catch (e) {
    SYNC.busy = false;
    return Promise.reject(e);
  }
}

function syncStateEmpty(st) {
  st = st || state;
  if (!st || typeof st !== "object") return true;
  function k(o) { return Object.keys(o || {}).length; }
  function a(v) { return (v || []).length; }
  // هر پیگیری (پیش‌فرض یا دلخواه) که داده‌ای داشته باشد یعنی state خالی نیست
  var anyTrk = false;
  var tkAll = (st.trackers && typeof st.trackers === "object") ? st.trackers : {};
  for (var tkE in tkAll) {
    if (Object.prototype.hasOwnProperty.call(tkAll, tkE) && Object.keys(tkAll[tkE] || {}).length) { anyTrk = true; break; }
  }
  return !anyTrk
    && !a(st.tasks)
    && !k(st.history)
    && !a(st.birthdays)
    && !a(st.letters)
    && !a(st.reminders)
    && !a(st.brain)
    && !a(st.goals)
    && !a(st.challenges)
    && !a(st.friends)
    && !k(st.notes)
    && !k(st.badges)
    && !k(st.moods)
    && !k(st.gratitude)
    && !k(st.pomos)
    && !k(st.daySnap)
    && !k(st.journals)
    && !((st.xp || 0) > 0)
    && !((st.coins || 0) > 0);
}

function syncCheck(manual) {
  if (!SYNC.cfg || !SYNC.cfg.on || !CLOUD.ok || !CLOUD.uid) return Promise.resolve(false);
  if (SYNC.busy) return Promise.resolve(false);
  if (lockState.key || lockState.locked) return Promise.resolve(false);
  if (document.visibilityState === "hidden" && !manual) return Promise.resolve(false);
  var ref = CLOUD.db.collection("sync").doc(CLOUD.uid);
  return ref.get().then(function (d) {
    if (!d.exists) {
      if (manual) showToast("نسخه ابری هنوز ساخته نشده — «ارسال الان» را بزن");
      return false;
    }
    var doc = d.data() || {};
    var rrev = typeof doc.rev === "number" ? doc.rev : 0;
    // اگر داده محلی از دست رفته باشد حتی با rev برابر هم از ابر بازیابی می‌کنیم
    var localEmpty = syncStateEmpty();
    if (rrev <= (SYNC.cfg.lastRev || 0) && !localEmpty) {
      if (manual) showToast("همین حالا همگام است ✅");
      return false;
    }
    var blobParts = typeof doc.blob === "string" ? doc.blob.slice(LOCK_PREFIX.length).split("|") : [];
    if (blobParts.length === 3 && blobParts[0] !== SYNC.cfg.salt) {
      syncRender("کلید این دستگاه با نسخه ابری هم‌خوان نیست — همگام‌سازی را خاموش و با رمز نسخه ابری دوباره روشن کن");
      if (manual) showToast("کلید این دستگاه با نسخه ابری هم‌خوان نیست ❌");
      return false;
    }
    if (!SYNC.meta) syncMetaLoad();
    if (SYNC.cfg.lastHash) syncMetaTrack(); // فقط وقتی قبلاً همگام شده‌ایم معنی دارد
    var localClean = syncHash(JSON.stringify(state)) === (SYNC.cfg.lastHash || "");
    return syncDecryptBlob(doc.blob).then(function (payload) {
      if (payload && payload.v === 2 && payload.st && typeof payload.st === "object") {
        // داده محلی از دست رفته: جایگزینی کامل با ابر (ادغام با داده خالی فقط سنگ‌قبرهای کهنه را اعمال می‌کند)
        if (localEmpty && !syncStateEmpty(payload.st)) return syncApplyCloudDoc(doc, payload);
        return syncMergeApply(payload, doc, localClean);
      }
      if (!localClean) {
        SYNC.conflict = { doc: doc };
        syncRender("نسخه ابری جدیدتر است — انتخاب کن");
        if (manual) showToast("نسخه ابری جدیدتر است؛ یکی از دو گزینه را انتخاب کن ⚠️");
        return true;
      }
      return syncApplyCloudDoc(doc, payload);
    }).then(function () { return true; });
  }).catch(function () {
    syncRender("دریافت ناموفق");
    if (manual) showToast("دریافت ناموفق ❌");
    return false;
  });
}

function syncResolveCloud() {
  if (!SYNC.conflict) return;
  if (!window.confirm("داده‌های فعلی این دستگاه با نسخه ابری جایگزین شود؟ یک نسخه از داده فعلی به‌صورت محلی نگه داشته می‌شود.")) return;
  var doc = SYNC.conflict.doc;
  SYNC.busy = true;
  syncDecryptBlob(doc.blob).then(function (payload) {
    SYNC.busy = false;
    return syncApplyCloudDoc(doc, payload);
  }).catch(function () { SYNC.busy = false; showToast("اعمال نسخه ابری ناموفق بود ❌"); });
}

function syncStartPoll() {
  clearInterval(SYNC.pollT);
  SYNC.pollT = setInterval(function () {
    if (document.visibilityState === "hidden") return;
    if (SYNC.cfg && SYNC.cfg.pending) { syncPush(true); return; }
    syncCheck(false);
  }, 120000);
}

window.addEventListener("online", function () {
  if (!SYNC.cfg || !SYNC.cfg.on) return;
  setTimeout(function () {
    syncCheck(false);
    if (SYNC.cfg && SYNC.cfg.pending) syncPush(true);
  }, 1500);
});
window.addEventListener("online", function () { acctInfraRender(); });
window.addEventListener("offline", function () { acctInfraRender(); });

function syncBoot() {
  syncLoadCfg();
  syncMetaLoad();
  syncRender();
  if (!SYNC.cfg || !SYNC.cfg.on) return;
  syncEnsureKey().catch(function () {
    if (SYNC.cfg) { SYNC.cfg.on = false; syncSaveCfg(); }
    syncRender("کلید روی این دستگاه نیست — دوباره روشن کن");
  });
  syncStartPoll();
  // اگر داده‌ی محلی خالی باشد (مثلاً پس از پاک‌شدن حافظه) حتی در تب مخفی هم از ابر بازیابی می‌کنیم
  setTimeout(function () { syncCheck(syncStateEmpty()); }, 4000);
  if (SYNC.cfg.pending) setTimeout(function () { syncPush(true); }, 7000);
}

function backupAgeLabel(ts) {
  if (!ts) return "هنوز پشتیبانی نگرفته‌ای";
  var n = diffDays(todayKey(), dateKey(new Date(ts)));
  if (n <= 0) return "امروز";
  if (n === 1) return "دیروز";
  return toFa(n) + " روز پیش";
}

function renderBackupInfo() {
  var txt = "آخرین پشتیبان: " + backupAgeLabel(state.lastBackupAt);
  if (!state.lastBackupAt) txt += " ⚠️";
  else if (diffDays(todayKey(), dateKey(new Date(state.lastBackupAt))) >= 7) txt += " — بیشتر از یک هفته گذشته ⚠️";
  var safe = !!(lockState.key && lockState.salt);
  txt += " • فایل جدید " + (safe ? "رمزدار 🔐" : "ساده (بدون رمز)") + " ساخته می‌شود";
  if ($("bkInfo")) $("bkInfo").textContent = txt;
  if ($("pfBackupInfo")) $("pfBackupInfo").textContent = txt;
  if ($("appVerLbl")) $("appVerLbl").textContent = toFa(APP_VER);
  if ($("linksVerLbl")) $("linksVerLbl").textContent = toFa(APP_VER);
}

/* ==================# ⬆️ بازیابی حرفه‌ای #================== */

function isUsableBackupData(data) {
  if (!data || typeof data !== "object") return false;
  var known = ["tasks", "history", "notes", "brain", "birthdays", "reminders", "goals", "pomos", "moods", "gratitude", "badges", "letters", "challenges", "trackers", "journals", "friends", "xp", "coins", "cat", "profile"];
  for (var i = 0; i < known.length; i++) if (data[known[i]] !== undefined) return true;
  return false;
}

function importData(file) {
  if (!file) return;
  if (file.size > 8 * 1024 * 1024) { showToast("فایل پشتیبان خیلی بزرگ است ❌"); return; }
  var reader = new FileReader();
  reader.onload = function () {
    var parsed;
    try { parsed = JSON.parse(reader.result); } catch (e) { showToast("فایل پشتیبان معتبر نیست ❌"); return; }
    if (!parsed || typeof parsed !== "object") { showToast("فایل پشتیبان معتبر نیست ❌"); return; }
    if (parsed.enc === true) {
      if (typeof parsed.blob !== "string" || parsed.blob.indexOf(LOCK_PREFIX) !== 0) { showToast("فایل رمزدار خراب است ❌"); return; }
      pendingImport = { enc: true, blob: parsed.blob, exportedAt: parsed.exportedAt || 0 };
      importTries = 0;
      openImportModal("pin");
      return;
    }
    var data = (parsed.app === BACKUP_APP && parsed.data && typeof parsed.data === "object") ? parsed.data : parsed;
    if (!isUsableBackupData(data)) { showToast("این فایل، پشتیبان معتبری نیست ❌"); return; }
    pendingImport = { enc: false, incoming: sanitize(data), exportedAt: parsed.exportedAt || 0 };
    openImportModal("preview");
  };
  reader.onerror = function () { showToast("خواندن فایل ناموفق بود ❌"); };
  reader.readAsText(file);
}

function openImportModal(kind) {
  var modal = $("impModal");
  $("impErr").textContent = "";
  $("impPin").value = "";
  $("impPinWrap").style.display = kind === "pin" ? "block" : "none";
  $("impUnlock").style.display = kind === "pin" ? "inline-block" : "none";
  $("impMerge").style.display = kind === "pin" ? "none" : "inline-block";
  $("impReplace").style.display = kind === "pin" ? "none" : "inline-block";
  $("impActions").style.display = "flex";
  if (kind === "pin") {
    $("impTitle").textContent = "🔐 پشتیبان رمزدار";
    $("impBody").textContent = "";
    modal.style.display = "flex";
    setTimeout(function () { try { $("impPin").focus(); } catch (e) {} }, 60);
    return;
  }
  pendingImport.incoming = sanitize(pendingImport.incoming);
  renderImportPreview();
  modal.style.display = "flex";
}

function closeImportModal() {
  $("impModal").style.display = "none";
  pendingImport = null;
  if ($("importFile")) $("importFile").value = "";
}

function impLine(label, value) {
  var row = document.createElement("div"); row.className = "imp-line";
  var a = document.createElement("span"); a.textContent = label;
  var b = document.createElement("b"); b.textContent = value;
  row.appendChild(a); row.appendChild(b); return row;
}

function taskKeyOf(t) { return t.title.replace(/\s+/g, " ").trim() + "|" + (t.due || ""); }

function countNewTasks(inc) {
  var seenId = {}, seenKey = {}, added = 0;
  for (var i = 0; i < state.tasks.length; i++) { seenId[state.tasks[i].id] = 1; seenKey[taskKeyOf(state.tasks[i])] = 1; }
  for (var j = 0; j < inc.tasks.length; j++) {
    var t = inc.tasks[j];
    if (!seenId[t.id] && !seenKey[taskKeyOf(t)]) { added++; seenId[t.id] = 1; seenKey[taskKeyOf(t)] = 1; }
  }
  return added;
}

function countKeys(obj) { var n = 0; for (var k in obj) n++; return n; }

function renderImportPreview() {
  var inc = pendingImport.incoming;
  var body = $("impBody");
  body.textContent = "";
  var when = pendingImport.exportedAt ? faDate(dateKey(new Date(pendingImport.exportedAt))) : "نامشخص";
  body.appendChild(impLine("📅 تاریخ فایل", when));
  body.appendChild(impLine("✅ کارها", toFa(countNewTasks(inc)) + " جدید از " + toFa(inc.tasks.length)));
  body.appendChild(impLine("📊 روزهای تاریخچه", toFa(countKeys(inc.history))));
  body.appendChild(impLine("📝 یادداشت‌ها", toFa(countKeys(inc.notes))));
  body.appendChild(impLine("🧠 ذهن‌خالی", toFa(inc.brain.length)));
  body.appendChild(impLine("یادآورها", toFa(inc.reminders.length)));
  body.appendChild(impLine("💌 نامه‌ها", toFa(inc.letters.length)));
  body.appendChild(impLine("🏅 نشان‌ها", toFa(countKeys(inc.badges))));
  body.appendChild(impLine("⚡ XP / سکه طلایی", toFa(inc.xp || 0) + " / " + toFa(inc.coins || 0)));
  body.appendChild(impLine("🐱 گربه", inc.cat ? (inc.cat.name || "بدون نام") : "ندارد"));
  var note = document.createElement("p");
  note.className = "imp-note";
  note.textContent = "«ادغام» فقط چیزهای تازه را اضافه می‌کند و چیزی را پاک نمی‌کند؛ برای امتیاز و آمار، مقدار بزرگ‌تر نگه داشته می‌شود. «جایگزینی کامل» همه‌ی داده‌های فعلی این دستگاه را با فایل عوض می‌کند.";
  body.appendChild(note);
  if (!pendingImport.enc) {
    var pr = document.createElement("p");
    pr.className = "imp-note";
    pr.textContent = "این فایل رمز ندارد؛ اگر قفل رمز را فعال کنی، پشتیبان‌های بعدی رمزدار می‌شوند.";
    body.appendChild(pr);
  }
  $("impTitle").textContent = "پیش‌نمایش بازیابی";
}

function unionDays(target, src) {
  for (var k in src) {
    if (!target[k]) target[k] = {};
    for (var id in src[k]) {
      var sv = src[k][id];
      // وضعیت «برگشتی» همیشه برنده است (ضدتقلب)؛ مقدار ثبت‌شده‌ی پاداش هم حفظ می‌شود
      if (target[k][id] === "revoked") continue;
      if (sv === "revoked") { target[k][id] = "revoked"; continue; }
      if (target[k][id] && typeof target[k][id] === "object") continue;
      target[k][id] = sv;
    }
  }
}

function mergeImport() {
  if (!pendingImport || !pendingImport.incoming) return;
  var inc = pendingImport.incoming;
  var addedTasks = 0;
  var seenId = {}, seenKey = {};
  for (var i = 0; i < state.tasks.length; i++) { seenId[state.tasks[i].id] = 1; seenKey[taskKeyOf(state.tasks[i])] = 1; }
  for (var j = 0; j < inc.tasks.length; j++) {
    var t = inc.tasks[j];
    if (seenId[t.id] || seenKey[taskKeyOf(t)]) continue;
    state.tasks.push(t); seenId[t.id] = 1; seenKey[taskKeyOf(t)] = 1; addedTasks++;
  }
  unionDays(state.history, inc.history);
  unionDays(state.tickAward, inc.tickAward);
  if (inc.fullDayAwarded && (!state.fullDayAwarded || inc.fullDayAwarded > state.fullDayAwarded)) state.fullDayAwarded = inc.fullDayAwarded;
  if (typeof inc.lvlBonusMax === "number" && isFinite(inc.lvlBonusMax)) state.lvlBonusMax = Math.max(state.lvlBonusMax || 0, inc.lvlBonusMax);
  // 🧊 یخ زنجیره: تعداد و پل‌های مصرف‌شده بیشترِ دو دستگاه؛ مایل‌استون هم بیشتر برنده
  ensureStreak();
  if (typeof inc.streakFreezes === "number") state.streakFreezes = Math.max(state.streakFreezes || 0, inc.streakFreezes);
  if (typeof inc.streakMilestoneRun === "number") state.streakMilestoneRun = Math.max(state.streakMilestoneRun || 0, inc.streakMilestoneRun);
  if (inc.freezeUsed && typeof inc.freezeUsed === "object") {
    for (var fud in inc.freezeUsed) {
      if (Object.prototype.hasOwnProperty.call(inc.freezeUsed, fud)) state.freezeUsed[fud] = Math.max(state.freezeUsed[fud] || 0, inc.freezeUsed[fud] || 0);
    }
  }
  for (var dk in inc.notes) if (!state.notes[dk]) state.notes[dk] = inc.notes[dk];
  for (var mk in inc.moods) if (!state.moods[mk]) state.moods[mk] = inc.moods[mk];
  for (var gk in inc.gratitude) if (!state.gratitude[gk]) state.gratitude[gk] = inc.gratitude[gk];
  for (var bk in inc.badges) if (!state.badges[bk]) state.badges[bk] = inc.badges[bk];
  for (var pk in inc.pomos) state.pomos[pk] = Math.max(state.pomos[pk] || 0, inc.pomos[pk] || 0);
  for (var sk in inc.daySnap) if (!state.daySnap[sk]) state.daySnap[sk] = inc.daySnap[sk];
  var arrs = ["brain", "birthdays", "reminders", "goals", "letters", "challenges", "friends"];
  for (var ai = 0; ai < arrs.length; ai++) {
    var nm = arrs[ai];
    if (!Array.isArray(inc[nm])) continue;
    var seen = {};
    for (var k = 0; k < state[nm].length; k++) seen[state[nm][k].id] = 1;
    for (var q = 0; q < inc[nm].length; q++) {
      var item = inc[nm][q];
      if (!item || seen[item.id]) continue;
      state[nm].push(item); seen[item.id] = 1;
    }
  }
  for (var jk in inc.journals) {
    if (!state.journals[jk]) state.journals[jk] = {};
    for (var jd in inc.journals[jk]) if (!state.journals[jk][jd]) state.journals[jk][jd] = inc.journals[jk][jd];
  }
  for (var tk2 in inc.trackers) {
    if (!state.trackers[tk2] || typeof state.trackers[tk2] !== "object") state.trackers[tk2] = {};
    for (var td in inc.trackers[tk2]) state.trackers[tk2][td] = Math.max(state.trackers[tk2][td] || 0, inc.trackers[tk2][td] || 0);
  }
  // رکورد پاداش پیگیرها: فرمت آبجکت {x,c,u} — ادغام با بیشینه‌ی هر فیلد (ضدتقلب بین دستگاه‌ها)
  if (inc.trkAward && typeof inc.trkAward === "object") {
    if (!state.trkAward || typeof state.trkAward !== "object") state.trkAward = {};
    for (var tkaD in inc.trkAward) {
      if (!state.trkAward[tkaD] || typeof state.trkAward[tkaD] !== "object") state.trkAward[tkaD] = {};
      var srcDay = inc.trkAward[tkaD], dstDay = state.trkAward[tkaD];
      for (var tkaI in srcDay) {
        var sv = srcDay[tkaI], lv = dstDay[tkaI];
        if (sv && typeof sv === "object") {
          if (lv && typeof lv === "object") dstDay[tkaI] = { x: Math.max(lv.x || 0, sv.x || 0), c: Math.max(lv.c || 0, sv.c || 0), u: Math.max(lv.u || 0, sv.u || 0) };
          else dstDay[tkaI] = { x: sv.x || 0, c: sv.c || 0, u: sv.u || 0 };
        } else if (typeof sv === "number" && typeof lv !== "object") {
          dstDay[tkaI] = Math.max(Number(lv) || 0, sv);
        }
      }
    }
  }
  // تعریف پیگیرها: اجتماع با شناسه؛ تعریفِ با updatedAt بزرگ‌تر برنده است
  if (Array.isArray(inc.trackerDefs) && inc.trackerDefs.length) {
    if (!Array.isArray(state.trackerDefs)) state.trackerDefs = [];
    var defPos = {};
    for (var dmi = 0; dmi < state.trackerDefs.length; dmi++) defPos[state.trackerDefs[dmi].id] = dmi;
    for (var dni = 0; dni < inc.trackerDefs.length; dni++) {
      var nd = inc.trackerDefs[dni];
      if (!nd || typeof nd.id !== "string") continue;
      if (defPos[nd.id] === undefined) { defPos[nd.id] = state.trackerDefs.length; state.trackerDefs.push(nd); }
      else if ((nd.updatedAt || 0) > (state.trackerDefs[defPos[nd.id]].updatedAt || 0)) state.trackerDefs[defPos[nd.id]] = nd;
    }
    if (state.trackerDefs.length > TRK_MAX_DEFS) state.trackerDefs = sanitizeTrackerDefs(state.trackerDefs);
  }
  if (typeof inc.xp === "number" && inc.xp > (state.xp || 0)) state.xp = inc.xp;
  if (typeof inc.coins === "number" && inc.coins > (state.coins || 0)) state.coins = inc.coins;
  if (inc.taskCoinDay && (!state.taskCoinDay || inc.taskCoinDay > state.taskCoinDay)) {
    state.taskCoinDay = inc.taskCoinDay;
    state.taskCoinsEarned = inc.taskCoinsEarned || 0;
  } else if (inc.taskCoinDay && inc.taskCoinDay === state.taskCoinDay) {
    state.taskCoinsEarned = Math.max(state.taskCoinsEarned || 0, inc.taskCoinsEarned || 0);
  }
  if (inc.counters && inc.counters.sport > (state.counters.sport || 0)) state.counters.sport = inc.counters.sport;
  if (inc.games) {
    for (var gr in inc.games.rec) state.games.rec[gr] = Math.max(state.games.rec[gr] || 0, inc.games.rec[gr] || 0);
    for (var gw in inc.games.wins) state.games.wins[gw] = Math.max(state.games.wins[gw] || 0, inc.games.wins[gw] || 0);
    for (var ge in inc.games.earned) state.games.earned[ge] = Math.max(state.games.earned[ge] || 0, inc.games.earned[ge] || 0);
  }
  if (inc.cat) {
    if (!state.cat) state.cat = inc.cat;
    else {
      state.cat.h = Math.max(state.cat.h, inc.cat.h);
      state.cat.e = Math.max(state.cat.e, inc.cat.e);
      state.cat.j = Math.max(state.cat.j, inc.cat.j);
      state.cat.c = Math.max(state.cat.c, inc.cat.c);
      if (typeof state.cat.dev !== "number" && typeof inc.cat.dev !== "number") state.cat.dev = null;
      else state.cat.dev = Math.max(state.cat.dev || 0, inc.cat.dev || 0);
      if (typeof inc.cat.xp === "number") state.cat.xp = Math.max(state.cat.xp || 0, inc.cat.xp);
      if (typeof inc.cat.maxRewardedLvl === "number") state.cat.maxRewardedLvl = Math.max(state.cat.maxRewardedLvl || 1, inc.cat.maxRewardedLvl);
      state.cat.missionsDone = Math.max(state.cat.missionsDone || 0, inc.cat.missionsDone || 0);
      if (typeof inc.cat.level === "number" && inc.cat.level > (state.cat.level || 0)) state.cat.level = inc.cat.level;
      if (typeof inc.cat.levelDay === "string" && inc.cat.levelDay > (state.cat.levelDay || "")) state.cat.levelDay = inc.cat.levelDay;
      state.cat.petCarry = Math.max(state.cat.petCarry || 0, inc.cat.petCarry || 0);
      state.cat.levelDebt = Math.max(state.cat.levelDebt || 0, inc.cat.levelDebt || 0);
      if (inc.cat.levelDebtDay > (state.cat.levelDebtDay || "")) state.cat.levelDebtDay = inc.cat.levelDebtDay;
      if (!state.cat.name && inc.cat.name) state.cat.name = inc.cat.name;
      for (var ty = 0; ty < (inc.cat.toys || []).length; ty++) if (state.cat.toys.indexOf(inc.cat.toys[ty]) === -1) state.cat.toys.push(inc.cat.toys[ty]);
      state.cat.clothes = state.cat.clothes || [];
      for (var clm = 0; clm < (inc.cat.clothes || []).length; clm++) if (state.cat.clothes.indexOf(inc.cat.clothes[clm]) === -1) state.cat.clothes.push(inc.cat.clothes[clm]);
      state.cat.decor = state.cat.decor || [];
      for (var dcm = 0; dcm < (inc.cat.decor || []).length; dcm++) if (state.cat.decor.indexOf(inc.cat.decor[dcm]) === -1) state.cat.decor.push(inc.cat.decor[dcm]);
    }
  }
  if (!state.profile && inc.profile) state.profile = inc.profile;
  if (!state.myName && inc.myName) state.myName = inc.myName;
  if (!state.lastBackupAt || (inc.lastBackupAt && inc.lastBackupAt > state.lastBackupAt)) state.lastBackupAt = inc.lastBackupAt || state.lastBackupAt;
  if (!state.tz && inc.tz) state.tz = inc.tz;
  state = sanitize(state);
  migrateGamificationV4();
  acctAfterLocalReplace();
  snapshotDay();
  saveState();
  renderAll();
  renderProfile();
  renderBackupInfo();
  closeImportModal();
  showToast(toFa(addedTasks) + " کار جدید اضافه شد ✅");
}

function replaceImport() {
  if (!pendingImport || !pendingImport.incoming) return;
  if (!window.confirm("همه‌ی داده‌های فعلی این دستگاه با فایل پشتیبان جایگزین شود؟ این کار برگشت‌پذیر نیست.")) return;
  state = sanitize(pendingImport.incoming);
  if (!state.tz) state.tz = browserTz();
  acctAfterLocalReplace();
  ensureCat(); ensureProfile(); ensureMissions(); ensureStreak();
  snapshotDay();
  saveState();
  renderAll();
  renderProfile();
  renderBackupInfo();
  switchTab(state.tab || "home");
  closeImportModal();
  showToast("داده‌ها جایگزین شد ✅");
}

function tryImportPin() {
  if (!pendingImport || !pendingImport.enc) return;
  if (importTries >= 5) { $("impErr").textContent = "چند بار اشتباه بود؛ فایل را دوباره انتخاب کن."; return; }
  var pin = $("impPin").value;
  if (!/^\d{4,12}$/.test(pin)) { $("impErr").textContent = "رمز ۴ تا ۱۲ رقمی است."; return; }
  var parts = pendingImport.blob.slice(LOCK_PREFIX.length).split("|");
  if (parts.length !== 3) { $("impErr").textContent = "فایل خراب است."; return; }
  $("impErr").textContent = "در حال باز کردن…";
  deriveKey(pin, b642buf(parts[0])).then(function (k) {
    return crypto.subtle.decrypt({ name: "AES-GCM", iv: b642buf(parts[1]) }, k, b642buf(parts[2]));
  }).then(function (pt) {
    var data = JSON.parse(new TextDecoder().decode(pt));
    if (!isUsableBackupData(data)) throw new Error("bad");
    pendingImport.incoming = sanitize(data);
    pendingImport.enc = false;
    importTries = 0;
    renderImportPreview();
    $("impPinWrap").style.display = "none";
    $("impUnlock").style.display = "none";
    $("impMerge").style.display = "inline-block";
    $("impReplace").style.display = "inline-block";
    $("impTitle").textContent = "پیش‌نمایش بازیابی (رمزگشایی شد)";
    $("impErr").textContent = "";
  }).catch(function () {
    importTries++;
    $("impErr").textContent = "رمز اشتباه یا فایل آسیب‌دیده ❌ (" + toFa(importTries) + " از ۵)";
  });
}

// سقف‌های تعداد برای مقاوم‌سازی در برابر داده‌ی حجیم/دست‌کاری‌شده؛ برای کاربر واقعی به‌اندازه‌ی کافی بزرگ‌اند.
// کلیدهای روزِ اضافه: تازه‌ترین‌ها نگه داشته می‌شوند (کلید ISO تاریخ = ترتیب زمانی).
function capDayKeys(o, cap) {
  var ks = Object.keys(o || {});
  if (ks.length <= cap) return ks;
  ks.sort();
  return ks.slice(ks.length - cap);
}

function sanitize(s) {
  var clean = { tasks: [], history: {}, birthdays: [] };
  if (Array.isArray(s.tasks)) {
    for (var i = 0; i < s.tasks.length; i++) {
      if (clean.tasks.length >= 1000) break;
      var t = s.tasks[i];
      if (t && typeof t.id === "number" && typeof t.title === "string" && t.title.trim() && typeof t.createdAt === "number") {
        var due = (typeof t.due === "string" && /^\d{4}-\d{2}-\d{2}$/.test(t.due)) ? t.due : null;
        var task = { id: t.id, title: t.title.trim(), createdAt: t.createdAt, star: t.star === true, rep: t.rep === true };
        if (t.slot === "am" || t.slot === "pm") task.slot = t.slot;
        if (due) task.due = due;
        // روزهای هفته برای کار تکراری (۰=یکشنبه تا ۶=شنبه)؛ همه‌ی روزها یعنی بدون محدودیت
        if (Array.isArray(t.repDays)) {
          var rdSeen = {}, rdN = [];
          for (var ri = 0; ri < t.repDays.length && rdN.length < 7; ri++) {
            var rv = Math.round(Number(t.repDays[ri]));
            if (rv >= 0 && rv <= 6 && !rdSeen[rv]) { rdSeen[rv] = 1; rdN.push(rv); }
          }
          if (rdN.length && rdN.length < 7) { rdN.sort(); task.repDays = rdN; }
        }
        // زمان تخمینی انجام (دقیقه) — اختیاری؛ خارج از بازه محدود می‌شود نه رد
        if (typeof t.est === "number" && isFinite(t.est)) {
          var estM = Math.round(t.est);
          if (estM < 5) estM = 5;
          if (estM > 480) estM = 480;
          task.est = estM;
        }
        clean.tasks.push(task);
      }
    }
  }
  if (s.history && typeof s.history === "object") {
    var hKeys = capDayKeys(s.history, 2000);
    for (var hi = 0; hi < hKeys.length; hi++) {
      var key = hKeys[hi];
      if (s.history[key] && typeof s.history[key] === "object") {
        var day = {}, dayN = 0;
        for (var id in s.history[key]) {
          if (s.history[key][id] === true && dayN < 500) { day[id] = true; dayN++; }
        }
        if (Object.keys(day).length) clean.history[key] = day;
      }
    }
  }
  if (Array.isArray(s.birthdays)) {
    for (var bi = 0; bi < s.birthdays.length && bi < 200; bi++) {
      var b = s.birthdays[bi];
      if (b && typeof b.name === "string" && b.name.trim() && typeof b.id === "number" &&
          typeof b.y === "number" && typeof b.m === "number" && typeof b.d === "number") {
        var yy = Math.round(b.y), mm = Math.round(b.m), dd = Math.round(b.d);
        if (yy >= 1000 && yy <= 2200 && mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
          clean.birthdays.push({ id: b.id, name: b.name.trim(), y: yy, m: mm, d: dd, calendar: b.calendar === "greg" ? "greg" : "jal" });
        }
      }
    }
  }
  if (typeof s.notifyOn === "boolean") clean.notifyOn = s.notifyOn;
  if (typeof s.lastNotifyDay === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.lastNotifyDay)) clean.lastNotifyDay = s.lastNotifyDay;
  if (s.bdaySort === "alpha") clean.bdaySort = "alpha";
  // 🤖 پیکربندی برنامه‌ریز (ظرفیت روزانه — دقیقه)
  if (s.planCfg && typeof s.planCfg === "object" && isFinite(Number(s.planCfg.cap))) {
    var pcCap = Math.round(Number(s.planCfg.cap));
    if (pcCap < 60) pcCap = 60;
    if (pcCap > 960) pcCap = 960;
    clean.planCfg = { cap: pcCap };
  }
  // 🎯 هدف‌های هفتگی
  clean.goals = [];
  if (Array.isArray(s.goals)) {
    for (var gi = 0; gi < s.goals.length && gi < 100; gi++) {
      var g = s.goals[gi];
      if (g && typeof g.id === "number" && typeof g.taskId === "number" && typeof g.target === "number" && g.target >= 1 && g.target <= 70) {
        clean.goals.push({ id: g.id, taskId: g.taskId, target: g.target });
      }
    }
  }
  // 🍅 پومودوروهای روزانه
  clean.pomos = {};
  if (s.pomos && typeof s.pomos === "object") {
    var pkKeys = capDayKeys(s.pomos, 2000);
    for (var pki = 0; pki < pkKeys.length; pki++) {
      var pk = pkKeys[pki];
      if (/^\d{4}-\d{2}-\d{2}$/.test(pk) && typeof s.pomos[pk] === "number" && s.pomos[pk] > 0 && s.pomos[pk] <= 99) {
        clean.pomos[pk] = s.pomos[pk];
      }
    }
  }
  // یادآورها
  clean.reminders = [];
  if (Array.isArray(s.reminders)) {
    var repOk = { once: 1, daily: 1, weekly: 1, yearly: 1 };
    for (var ri = 0; ri < s.reminders.length && ri < 200; ri++) {
      var rem = s.reminders[ri];
      if (rem && typeof rem.id === "number" && typeof rem.text === "string" && rem.text.trim() &&
          typeof rem.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(rem.date) && repOk[rem.rep]) {
        var rr = { id: rem.id, text: rem.text.trim().slice(0, 120), date: rem.date, rep: rem.rep, time: null, lastNotified: null, ack: null };
        if (typeof rem.time === "string" && /^\d{2}:\d{2}$/.test(rem.time)) rr.time = rem.time;
        if (typeof rem.lastNotified === "string") rr.lastNotified = rem.lastNotified;
        if (typeof rem.ack === "string") rr.ack = rem.ack;
        clean.reminders.push(rr);
      }
    }
  }
  // 🧠 ذهن‌خالی
  clean.brain = [];
  if (Array.isArray(s.brain)) {
    for (var ci = 0; ci < s.brain.length && ci < 300; ci++) {
      var c = s.brain[ci];
      if (c && typeof c.id === "number" && typeof c.text === "string" && c.text.trim() && typeof c.createdAt === "number" && c.text.length <= 200) {
        clean.brain.push({ id: c.id, text: c.text.trim(), createdAt: c.createdAt });
      }
    }
  }
  // 📝 یادداشت‌ها
  clean.notes = {};
  if (s.notes && typeof s.notes === "object") {
    var nkKeys = capDayKeys(s.notes, 2000);
    for (var nki = 0; nki < nkKeys.length; nki++) {
      var nk = nkKeys[nki];
      if (/^\d{4}-\d{2}-\d{2}$/.test(nk) && typeof s.notes[nk] === "string" && s.notes[nk].length <= 2000) {
        clean.notes[nk] = s.notes[nk];
      }
    }
  }
  // 🌡️ حالِ روزها
  clean.moods = {};
  if (s.moods && typeof s.moods === "object") {
    var mkKeys = capDayKeys(s.moods, 2000);
    for (var mki = 0; mki < mkKeys.length; mki++) {
      var mk = mkKeys[mki];
      if (/^\d{4}-\d{2}-\d{2}$/.test(mk) && [1, 2, 3, 4].indexOf(s.moods[mk]) !== -1) clean.moods[mk] = s.moods[mk];
    }
  }
  // 🙏 شکرگزاری‌ها
  clean.gratitude = {};
  if (s.gratitude && typeof s.gratitude === "object") {
    var gkKeys = capDayKeys(s.gratitude, 2000);
    for (var gki = 0; gki < gkKeys.length; gki++) {
      var gk = gkKeys[gki];
      if (!/^\d{4}-\d{2}-\d{2}$/.test(gk) || !Array.isArray(s.gratitude[gk])) continue;
      var gitems = s.gratitude[gk].filter(function (x) { return typeof x === "string" && x.trim() && x.length <= 80; }).slice(0, 3);
      if (gitems.length) clean.gratitude[gk] = gitems;
    }
  }
  // 🏅 نشان‌ها
  clean.badges = {};
  if (s.badges && typeof s.badges === "object") {
    for (var bk in s.badges) {
      if (BADGE_IDS.indexOf(bk) !== -1 && typeof s.badges[bk] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.badges[bk])) clean.badges[bk] = s.badges[bk];
    }
  }
  // 💌 نامه‌ها
  clean.letters = [];
  if (Array.isArray(s.letters)) {
    for (var li = 0; li < s.letters.length && li < 300; li++) {
      var L = s.letters[li];
      if (L && typeof L.id === "number" && typeof L.text === "string" && L.text.trim() && L.text.length <= 1000 &&
          typeof L.createdAt === "number" && typeof L.openAt === "string" && /^\d{4}-\d{2}-\d{2}$/.test(L.openAt)) {
        clean.letters.push({ id: L.id, text: L.text.trim(), createdAt: L.createdAt, openAt: L.openAt, seen: L.seen === true });
      }
    }
  }
  // 🏃 چالش‌ها
  clean.challenges = [];
  if (Array.isArray(s.challenges)) {
    for (var chi = 0; chi < s.challenges.length && chi < 50; chi++) {
      var ch = s.challenges[chi];
      if (ch && typeof ch.id === "number" && typeof ch.taskId === "number" && typeof ch.startKey === "string" && /^\d{4}-\d{2}-\d{2}$/.test(ch.startKey)) {
        clean.challenges.push({ id: ch.id, taskId: ch.taskId, startKey: ch.startKey });
      }
    }
  }
  // 📊 پیگیرها؛ خواب فقط برای حفظ دادهٔ نسخه‌های قدیمی نگه داشته می‌شود؛ پیگیرهای دلخواه (c...) هم پذیرفته می‌شوند.
  clean.trackerDefs = sanitizeTrackerDefs(s.trackerDefs);
  clean.trackers = {};
  if (s.trackers && typeof s.trackers === "object") {
    var tkIds = Object.keys(s.trackers).slice(0, 16);
    for (var ti = 0; ti < tkIds.length; ti++) {
      var tkey = tkIds[ti];
      if (!TRK_ID_RE.test(tkey)) continue;
      var tkCap = TRK_LEGACY_CAPS[tkey] || 100000;
      var tday = {};
      var tkKeys = capDayKeys(s.trackers[tkey], 2000);
      for (var tki = 0; tki < tkKeys.length; tki++) {
        var tk = tkKeys[tki];
        var tv = s.trackers[tkey][tk];
        if (/^\d{4}-\d{2}-\d{2}$/.test(tk) && typeof tv === "number" && tv > 0 && tv <= tkCap && tv === Math.round(tv)) {
          tday[tk] = tv;
        }
      }
      if (Object.keys(tday).length) clean.trackers[tkey] = tday;
    }
  }
  // 📓 دفترچه‌ی عادت‌ها
  clean.journals = {};
  if (s.journals && typeof s.journals === "object") {
    var jkKeys = Object.keys(s.journals).slice(0, 1000);
    for (var jki = 0; jki < jkKeys.length; jki++) {
      var jk = jkKeys[jki];
      if (!/^\d+$/.test(jk) || !s.journals[jk] || typeof s.journals[jk] !== "object") continue;
      var jday = {};
      var jdkKeys = capDayKeys(s.journals[jk], 400);
      for (var jdki = 0; jdki < jdkKeys.length; jdki++) {
        var jdk = jdkKeys[jdki];
        if (/^\d{4}-\d{2}-\d{2}$/.test(jdk) && typeof s.journals[jk][jdk] === "string" && s.journals[jk][jdk].trim() && s.journals[jk][jdk].length <= 500) {
          jday[jdk] = s.journals[jk][jdk];
        }
      }
      if (Object.keys(jday).length) clean.journals[jk] = jday;
    }
  }
  // 🏁 دوست‌های رقابت
  clean.friends = [];
  if (Array.isArray(s.friends)) {
    for (var fi = 0; fi < s.friends.length && fi < 500; fi++) {
      var fr = s.friends[fi];
      if (fr && typeof fr.id === "number" && typeof fr.n === "string" && fr.n.trim() && fr.n.length <= 30 &&
          typeof fr.w === "number" && fr.w >= 0 && fr.w <= 9999 && typeof fr.s === "number" && fr.s >= 0 && fr.s <= 999) {
        clean.friends.push({ id: fr.id, n: fr.n.trim(), w: fr.w, s: fr.s, c: (typeof fr.c === "number" && fr.c >= 0 && fr.c <= 30) ? fr.c : 0, t: (typeof fr.t === "string" && /^\d{4}-\d{2}-\d{2}$/.test(fr.t)) ? fr.t : null });
      }
    }
  }
  if (typeof s.myName === "string" && s.myName.trim() && s.myName.length <= 30) clean.myName = s.myName.trim();
  // ⚡ ارتقا: XP/سکه، شمارنده‌ها، بازی‌ها، گربه، مأموریت‌ها، پروفایل
  clean.xp = (typeof s.xp === "number" && s.xp >= 0 && s.xp <= 9999999) ? Math.round(s.xp) : 0;
  clean.coins = (typeof s.coins === "number" && isFinite(s.coins) && s.coins >= 0 && s.coins <= Number.MAX_SAFE_INTEGER) ? Math.round(s.coins) : 0;
  clean.counters = { sport: (s.counters && typeof s.counters.sport === "number" && s.counters.sport >= 0 && s.counters.sport <= 99999) ? Math.round(s.counters.sport) : 0 };
  clean.games = { rec: {}, wins: {}, earned: {} };
  if (s.games && typeof s.games === "object") {
    var gIds = ["guess", "seq", "mem", "sudoku", "riddle", "diff"];
    for (var gi2 = 0; gi2 < gIds.length; gi2++) {
      var gid = gIds[gi2];
      if (s.games.rec && typeof s.games.rec[gid] === "number" && s.games.rec[gid] >= 0 && s.games.rec[gid] <= 999) clean.games.rec[gid] = Math.round(s.games.rec[gid]);
      if (s.games.wins && typeof s.games.wins[gid] === "number" && s.games.wins[gid] >= 0 && s.games.wins[gid] <= 9999) clean.games.wins[gid] = Math.round(s.games.wins[gid]);
    }
    if (s.games.earned && typeof s.games.earned === "object") {
      var gekKeys = capDayKeys(s.games.earned, 2000);
      for (var gki2 = 0; gki2 < gekKeys.length; gki2++) {
        var gek = gekKeys[gki2];
        var gev = s.games.earned[gek];
        if (/^\d{4}-\d{2}-\d{2}$/.test(gek) && typeof gev === "number" && gev > 0 && gev <= 500) clean.games.earned[gek] = Math.round(gev);
      }
    }
    clean.games.winsToday = (typeof s.games.winsToday === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.games.winsToday)) ? s.games.winsToday : null;
    clean.games.winsTodayN = (typeof s.games.winsTodayN === "number" && s.games.winsTodayN >= 0 && s.games.winsTodayN <= 999) ? Math.round(s.games.winsTodayN) : 0;
    clean.games.riddleDay = (typeof s.games.riddleDay === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.games.riddleDay)) ? s.games.riddleDay : null;
  }
  clean.cat = null;
  if (s.cat && typeof s.cat === "object") {
    // مهاجرت اولیه بدهی لول گذشته نمی‌سازد؛ ذخیره از همین روز به بعد شروع می‌شود.
    var cc = {
      born: (typeof s.cat.born === "number" && s.cat.born > 0) ? s.cat.born : Date.now(),
      h: 18, e: 15, j: 12, c: 10,
      toys: [], last: (typeof s.cat.last === "number" && s.cat.last > 0) ? s.cat.last : Date.now(),
      day: (typeof s.cat.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.cat.day)) ? s.cat.day : todayKey(),
      careToday: (typeof s.cat.careToday === "number" && s.cat.careToday >= 0 && s.cat.careToday <= 30) ? Math.round(s.cat.careToday) : 0,
      playedToday: (typeof s.cat.playedToday === "number" && s.cat.playedToday >= 0 && s.cat.playedToday <= 30) ? Math.round(s.cat.playedToday) : 0,
      name: (typeof s.cat.name === "string" && s.cat.name.trim() && s.cat.name.length <= 20) ? s.cat.name.trim() : "",
      dev: (typeof s.cat.dev === "number" && isFinite(s.cat.dev) && s.cat.dev >= 0 && s.cat.dev <= Number.MAX_SAFE_INTEGER) ? Math.round(s.cat.dev) : null,
      xp: (typeof s.cat.xp === "number" && isFinite(s.cat.xp) && s.cat.xp >= 0 && s.cat.xp <= Number.MAX_SAFE_INTEGER) ? Math.round(s.cat.xp) : null,
      maxRewardedLvl: (typeof s.cat.maxRewardedLvl === "number" && isFinite(s.cat.maxRewardedLvl) && s.cat.maxRewardedLvl >= 1 && s.cat.maxRewardedLvl <= 100000) ? Math.round(s.cat.maxRewardedLvl) : null,
      missionsDone: (typeof s.cat.missionsDone === "number" && isFinite(s.cat.missionsDone) && s.cat.missionsDone >= 0 && s.cat.missionsDone <= 100000) ? Math.round(s.cat.missionsDone) : 0,
      level: (typeof s.cat.level === "number" && isFinite(s.cat.level) && s.cat.level >= 1 && s.cat.level <= Number.MAX_SAFE_INTEGER) ? Math.round(s.cat.level) : null,
      levelDay: (typeof s.cat.levelDay === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.cat.levelDay)) ? s.cat.levelDay : null,
      petCarry: (typeof s.cat.petCarry === "number" && isFinite(s.cat.petCarry) && s.cat.petCarry >= 0 && s.cat.petCarry <= Number.MAX_SAFE_INTEGER) ? Math.round(s.cat.petCarry) : 0,
      levelDebt: (typeof s.cat.levelDebt === "number" && isFinite(s.cat.levelDebt) && s.cat.levelDebt >= 0 && s.cat.levelDebt <= Number.MAX_SAFE_INTEGER) ? Math.round(s.cat.levelDebt) : 0,
      levelDebtDay: (typeof s.cat.levelDebtDay === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.cat.levelDebtDay)) ? s.cat.levelDebtDay : todayKey(),
      acts: {},
      actsDay: (typeof s.cat.actsDay === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.cat.actsDay)) ? s.cat.actsDay : todayKey()
    };
    if (s.cat.acts && typeof s.cat.acts === "object") {
      var actIds = ["feed", "water", "bath", "brush", "play", "pet"];
      for (var ai = 0; ai < actIds.length; ai++) {
        var av = s.cat.acts[actIds[ai]];
        var actMax = actIds[ai] === "pet" ? Number.MAX_SAFE_INTEGER : 30;
        if (typeof av === "number" && isFinite(av) && av >= 0 && av <= actMax) cc.acts[actIds[ai]] = Math.round(av);
      }
    }
    var stKeys = [["h", "h"], ["e", "e"], ["j", "j"], ["c", "c"]];
    for (var sk = 0; sk < stKeys.length; sk++) {
      var sval = s.cat[stKeys[sk][0]];
      if (typeof sval === "number" && sval >= 0 && sval <= 100) cc[stKeys[sk][0]] = Math.round(sval);
    }
    var TOY_IDS = ["ball", "mouse", "tower", "crown"];
    if (Array.isArray(s.cat.toys)) {
      for (var ty = 0; ty < s.cat.toys.length; ty++) if (TOY_IDS.indexOf(s.cat.toys[ty]) !== -1 && cc.toys.indexOf(s.cat.toys[ty]) === -1) cc.toys.push(s.cat.toys[ty]);
    }
    // 👗 لباس‌ها و 🏠 دکور
    cc.clothes = [];
    if (Array.isArray(s.cat.clothes)) {
      for (var cl = 0; cl < s.cat.clothes.length && cc.clothes.length < CAT_CLOTHES_IDS.length; cl++) {
        if (CAT_CLOTHES_IDS.indexOf(s.cat.clothes[cl]) !== -1 && cc.clothes.indexOf(s.cat.clothes[cl]) === -1) cc.clothes.push(s.cat.clothes[cl]);
      }
    }
    cc.decor = [];
    if (Array.isArray(s.cat.decor)) {
      for (var dc2 = 0; dc2 < s.cat.decor.length && cc.decor.length < CAT_DECOR_IDS.length; dc2++) {
        if (CAT_DECOR_IDS.indexOf(s.cat.decor[dc2]) !== -1 && cc.decor.indexOf(s.cat.decor[dc2]) === -1) cc.decor.push(s.cat.decor[dc2]);
      }
    }
    // 🔥 استمرار مراقبت — هرگز جریمه نیست؛ فقط رکورد مثبت
    cc.catCare = { last: null, streak: 0, best: 0 };
    if (s.cat.catCare && typeof s.cat.catCare === "object") {
      if (typeof s.cat.catCare.last === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.cat.catCare.last)) cc.catCare.last = s.cat.catCare.last;
      if (typeof s.cat.catCare.streak === "number" && isFinite(s.cat.catCare.streak) && s.cat.catCare.streak >= 0 && s.cat.catCare.streak <= 9999) cc.catCare.streak = Math.round(s.cat.catCare.streak);
      if (typeof s.cat.catCare.best === "number" && isFinite(s.cat.catCare.best) && s.cat.catCare.best >= 0 && s.cat.catCare.best <= 9999) cc.catCare.best = Math.round(s.cat.catCare.best);
    }
    // 🎁 مأموریت مراقبت روزانه
    cc.catMission = { day: null, id: null, done: false };
    if (s.cat.catMission && typeof s.cat.catMission === "object") {
      if (typeof s.cat.catMission.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.cat.catMission.day)) cc.catMission.day = s.cat.catMission.day;
      if (CAT_MISSION_IDS.indexOf(s.cat.catMission.id) !== -1) cc.catMission.id = s.cat.catMission.id;
      cc.catMission.done = s.cat.catMission.done === true;
    }
    clean.cat = cc;
  }
  // 📜 تاریخچه رشد گربه
  clean.catLog = [];
  if (Array.isArray(s.catLog)) {
    for (var cge = 0; cge < s.catLog.length && clean.catLog.length < 40; cge++) {
      var cle = s.catLog[cge];
      if (cle && typeof cle.t === "number" && cle.t > 0 && typeof cle.ico === "string" && cle.ico && typeof cle.txt === "string" && cle.txt.trim()) {
        clean.catLog.push({ t: Math.round(cle.t), ico: cle.ico.slice(0, 4), txt: cle.txt.trim().slice(0, 80) });
      }
    }
  }
  clean.missions = null;
  if (s.missions && typeof s.missions === "object") {
    var mm = { d: (typeof s.missions.d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.missions.d)) ? s.missions.d : null, list: [], claimed: {}, soc: null, skill: null };
    if (Array.isArray(s.missions.list)) {
      var poolIds = ["tick2", "tick4", "water8", "book15", "sport20", "meditate10", "pomo1", "mood", "grat", "game1", "game3", "catcare", "catplay", "nosoc", "skill30"];
      for (var mi2 = 0; mi2 < s.missions.list.length && mm.list.length < 3; mi2++) {
        if (poolIds.indexOf(s.missions.list[mi2]) !== -1) mm.list.push(s.missions.list[mi2]);
      }
    }
    if (s.missions.claimed && typeof s.missions.claimed === "object") {
      for (var mk2 in s.missions.claimed) if (poolIdsCheck(mk2, mm.list) && s.missions.claimed[mk2] === true) mm.claimed[mk2] = true;
    }
    if (typeof s.missions.soc === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.missions.soc)) mm.soc = s.missions.soc;
    if (typeof s.missions.skill === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.missions.skill)) mm.skill = s.missions.skill;
    clean.missions = mm;
  }
  clean.profile = null;
  if (s.profile && typeof s.profile === "object") {
    clean.profile = {
      av: (typeof s.profile.av === "string" && s.profile.av.length <= 4) ? s.profile.av : "😺",
      col: (typeof s.profile.col === "string" && /^#[0-9a-fA-F]{6}$/.test(s.profile.col)) ? s.profile.col : "#6366f1"
    };
  }
  clean.privacy = {
    share: !!(s.privacy && typeof s.privacy === "object" && s.privacy.share === true),
    name: !(s.privacy && typeof s.privacy === "object" && s.privacy.name === false),
    score: !(s.privacy && typeof s.privacy === "object" && s.privacy.score === false),
    medals: !(s.privacy && typeof s.privacy === "object" && s.privacy.medals === false),
    cat: !(s.privacy && typeof s.privacy === "object" && s.privacy.cat === false),
    feed: !(s.privacy && typeof s.privacy === "object" && s.privacy.feed === false),
    online: !!(s.privacy && typeof s.privacy === "object" && s.privacy.online === true)
  };
  clean.fullDayAwarded = (typeof s.fullDayAwarded === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.fullDayAwarded)) ? s.fullDayAwarded : null;
  if (typeof s.lvlBonusMax === "number" && isFinite(s.lvlBonusMax) && s.lvlBonusMax >= 1 && s.lvlBonusMax <= 100000) clean.lvlBonusMax = Math.round(s.lvlBonusMax);
  // 🧊 یخ زنجیره + پاداش مایل‌استون زنجیره
  clean.streakFreezes = (typeof s.streakFreezes === "number" && isFinite(s.streakFreezes)) ? Math.max(0, Math.min(5, Math.round(s.streakFreezes))) : 0;
  clean.streakMilestoneRun = (typeof s.streakMilestoneRun === "number" && isFinite(s.streakMilestoneRun)) ? Math.max(0, Math.min(9999, Math.round(s.streakMilestoneRun))) : 0;
  clean.freezeUsed = {};
  if (s.freezeUsed && typeof s.freezeUsed === "object") {
    var fuKeys = Object.keys(s.freezeUsed).slice(-60);
    for (var fui = 0; fui < fuKeys.length; fui++) {
      var fuk = fuKeys[fui];
      var fuv = Number(s.freezeUsed[fuk]);
      if (/^\d{4}-\d{2}-\d{2}$/.test(fuk) && isFinite(fuv) && fuv > 0) clean.freezeUsed[fuk] = Math.round(fuv);
    }
  }
  clean.taskCoinDay = (typeof s.taskCoinDay === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.taskCoinDay)) ? s.taskCoinDay : null;
  clean.taskCoinsEarned = (typeof s.taskCoinsEarned === "number" && isFinite(s.taskCoinsEarned) && s.taskCoinsEarned >= 0 && s.taskCoinsEarned <= Number.MAX_SAFE_INTEGER) ? Math.round(s.taskCoinsEarned) : 0;
  clean.moodAwarded = (typeof s.moodAwarded === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.moodAwarded)) ? s.moodAwarded : null;
  // ردپای پاداش‌ها برای جلوگیری از تکرار: هر کار/شمارنده در هر روز فقط یک‌بار
  clean.tickAward = {};
  if (s.tickAward && typeof s.tickAward === "object") {
    var taDays = 0;
    for (var tad in s.tickAward) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(tad) || taDays >= 370) continue;
      var taMap = s.tickAward[tad];
      if (!taMap || typeof taMap !== "object") continue;
      var taClean = {}, taN = 0;
      for (var tai in taMap) {
        if (!/^\d{1,20}$/.test(tai) || taN >= 200) continue;
        var tv2 = taMap[tai];
        if (tv2 === true) { taClean[tai] = true; taN++; }
        else if (tv2 === "revoked") { taClean[tai] = "revoked"; taN++; }
        else if (tv2 && typeof tv2 === "object" && isFinite(Number(tv2.c)) && isFinite(Number(tv2.x))) {
          taClean[tai] = {
            c: Math.max(0, Math.min(1000000, Math.round(Number(tv2.c)))),
            x: Math.max(0, Math.min(1000000, Math.round(Number(tv2.x)))),
            cx: isFinite(Number(tv2.cx)) ? Math.max(0, Math.min(1000000, Math.round(Number(tv2.cx)))) : 0
          };
          taN++;
        }
      }
      clean.tickAward[tad] = taClean; taDays++;
    }
  }
  clean.trkAward = {};
  if (s.trkAward && typeof s.trkAward === "object") {
    var twDays = 0;
    for (var twd in s.trkAward) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(twd) || twDays >= 370) continue;
      var twMap = s.trkAward[twd];
      if (!twMap || typeof twMap !== "object") continue;
      var twClean = {};
      var tkKeys = Object.keys(twMap).slice(0, 24);
      for (var trki = 0; trki < tkKeys.length; trki++) {
        var trkId = tkKeys[trki];
        if (!TRK_ID_RE.test(trkId)) continue;
        var trkv = twMap[trkId];
        if (typeof trkv === "number" && isFinite(trkv) && trkv >= 0 && trkv <= 100000) {
          // فرمت عددی قدیمی → بدون اعتبار پاداشِ برگشتی، صرفاً نگه‌داری
          twClean[trkId] = { x: 0, c: 0, u: 0 };
        } else if (trkv && typeof trkv === "object") {
          var ox = Number(trkv.x), oc = Number(trkv.c), ou = Number(trkv.u);
          if (isFinite(ox) && isFinite(oc) && isFinite(ou) && ox >= 0 && oc >= 0 && ou >= 0 && ox <= 1000000 && oc <= 1000000 && ou <= 100000) {
            twClean[trkId] = { x: Math.round(ox), c: Math.round(oc), u: Math.round(ou) };
          }
        }
      }
      clean.trkAward[twd] = twClean; twDays++;
    }
  }
  clean.ledger = [];
  if (Array.isArray(s.ledger)) {
    var ledStart = Math.max(0, s.ledger.length - 200);
    for (var li = ledStart; li < s.ledger.length; li++) {
      var le = s.ledger[li];
      if (!le || typeof le !== "object" || (le.cur !== "xp" && le.cur !== "coins" && le.cur !== "catXp")) continue;
      if (typeof le.amt !== "number" || !isFinite(le.amt) || Math.abs(le.amt) > 1000000) continue;
      var ledObj = {
        id: (typeof le.id === "string" && le.id.length <= 40) ? le.id : "tx" + li,
        t: (typeof le.t === "number" && le.t > 0) ? Math.round(le.t) : 0,
        cur: le.cur,
        amt: Math.round(le.amt),
        why: (typeof le.why === "string") ? le.why.slice(0, 60) : "",
        uid: (typeof le.uid === "string" && le.uid.length <= 128) ? le.uid : "local",
        ok: le.ok === true
      };
      if (typeof le.bal === "number" && isFinite(le.bal) && le.bal >= 0 && le.bal <= Number.MAX_SAFE_INTEGER) ledObj.bal = Math.round(le.bal);
      clean.ledger.push(ledObj);
    }
  }
  // 📸 اسنپ‌شات روزانه تا آمار روزهای گذشته با تغییر لیست کارها عوض نشود
  clean.daySnap = {};
  if (s.daySnap && typeof s.daySnap === "object") {
    var dskKeys = capDayKeys(s.daySnap, 2000);
    for (var dski = 0; dski < dskKeys.length; dski++) {
      var dsk = dskKeys[dski];
      var dsv = s.daySnap[dsk];
      if (/^\d{4}-\d{2}-\d{2}$/.test(dsk) && dsv && typeof dsv.t === "number" && typeof dsv.d === "number" && dsv.t >= 0 && dsv.t <= 999 && dsv.d >= 0 && dsv.d <= 999) {
        var dtotal = Math.round(dsv.t);
        if (dtotal > 0) clean.daySnap[dsk] = { t: dtotal, d: Math.min(Math.round(dsv.d), dtotal) };
      }
    }
  }
  clean.tab = (typeof s.tab === "string" && ["home", "club", "mind", "cat", "links", "profile"].indexOf(s.tab) !== -1) ? s.tab : "home";
  // نسخه‌بندی اسکیما + منطقه‌زمانی + تاریخ آخرین پشتیبان + وضعیت پومودورو
  clean.v = 2;
  clean.gamifVer = (typeof s.gamifVer === "number" && isFinite(s.gamifVer) && s.gamifVer >= 1 && s.gamifVer <= 100) ? Math.round(s.gamifVer) : 0;
  clean.tz = (typeof s.tz === "string" && /^[A-Za-z0-9_\/+.-]{2,48}$/.test(s.tz)) ? s.tz : null;
  clean.lastBackupAt = (typeof s.lastBackupAt === "number" && s.lastBackupAt > 1000000000000 && s.lastBackupAt < 4102444800000) ? Math.round(s.lastBackupAt) : null;
  clean.accountUid = (typeof s.accountUid === "string" && /^[A-Za-z0-9_-]{8,128}$/.test(s.accountUid)) ? s.accountUid : null;
  clean.accountEmail = (typeof s.accountEmail === "string" && s.accountEmail.length <= 120 && /^[^@\s]+@[^@\s]+$/.test(s.accountEmail)) ? s.accountEmail : null;
  clean.pomoRun = null;
  if (s.pomoRun && typeof s.pomoRun === "object") {
    var prMode = (s.pomoRun.mode === "break") ? "break" : "work";
    var prLeft = (typeof s.pomoRun.left === "number" && s.pomoRun.left >= 0 && s.pomoRun.left <= 86400) ? Math.round(s.pomoRun.left) : 0;
    var prEnd = (typeof s.pomoRun.endAt === "number" && s.pomoRun.endAt > 0 && s.pomoRun.endAt < 4102444800000) ? Math.round(s.pomoRun.endAt) : 0;
    clean.pomoRun = {
      mode: prMode,
      left: prLeft,
      endAt: prEnd,
      running: s.pomoRun.running === true && prEnd > 0,
      awarded: s.pomoRun.awarded === true
    };
  }
  markDirty();
  return clean;
}

function poolIdsCheck(id, list) { return ["tick2", "tick4", "water8", "book15", "sport20", "meditate10", "pomo1", "mood", "grat", "game1", "game3", "catcare", "catplay", "nosoc", "skill30"].indexOf(id) !== -1; }

/* ==================# قفل رمز #================== */

var LOCK_PREFIX = "ENC1:";
var lockState = { enabled: false, locked: false, key: null, salt: null };
var lockMode = "unlock";
var lockFailCount = 0;
var lockWaitUntil = 0;
var lockWaitMs = 30000;       // جریمه با هر ۵ تلاش اشتباه دوبرابر می‌شود (تا ۱۰ دقیقه)
var lockAfterVerify = null;   // بعد از تأیید رمز فعلی چه کاری انجام شود: "set" | "remove"

function lockPenalize() {
  lockFailCount++;
  if (lockFailCount >= 5) {
    lockWaitUntil = Date.now() + lockWaitMs;
    $("lockError").textContent = "چند بار اشتباه بود — " + toFa(Math.round(lockWaitMs / 1000)) + " ثانیه صبر کن ⏳";
    lockWaitMs = Math.min(lockWaitMs * 2, 600000);
    lockFailCount = 0;
  } else {
    $("lockError").textContent = "رمز اشتباه ❌ (" + toFa(lockFailCount) + " بار)";
  }
}

// تأیید رمز فعلی قبل از تغییر/برداشتن قفل — کسی با دسترسی لحظه‌ای نمی‌تواند رمز را عوض کند
function verifyCurrentPin(pin) {
  if (Date.now() < lockWaitUntil) {
    $("lockError").textContent = "چند لحظه صبر کن… ⏳";
    return;
  }
  var raw = storageGetRaw();
  if (!raw || raw.indexOf(LOCK_PREFIX) !== 0) { lockAfterVerify = null; hideLock(); return; }
  var parts = raw.slice(LOCK_PREFIX.length).split("|");
  if (parts.length !== 3) { $("lockError").textContent = "حافظه خراب است 😕"; return; }
  deriveKey(pin, b642buf(parts[0])).then(function (k) {
    return crypto.subtle.decrypt({ name: "AES-GCM", iv: b642buf(parts[1]) }, k, b642buf(parts[2]));
  }).then(function () {
    lockFailCount = 0; lockWaitMs = 30000;
    var action = lockAfterVerify; lockAfterVerify = null;
    if (action === "set") showLock("set", "رمز جدید رو دو بار وارد کن");
    else if (action === "remove") { doRemoveLock(); hideLock(); }
    else hideLock();
  }).catch(function () {
    lockPenalize();
  });
}

function b2b64(buf) {
  var arr = new Uint8Array(buf), s = "";
  for (var i = 0; i < arr.length; i++) s += String.fromCharCode(arr[i]);
  return btoa(s);
}

function b642buf(s) {
  var bin = atob(s), arr = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return arr;
}

function deriveKey(pin, saltB) {
  return crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveKey"]).then(function (base) {
    return crypto.subtle.deriveKey({ name: "PBKDF2", salt: saltB, iterations: 150000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  });
}

function encryptText(keyObj, saltB, text) {
  var iv = crypto.getRandomValues(new Uint8Array(12));
  return crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, keyObj, new TextEncoder().encode(text)).then(function (ct) {
    return LOCK_PREFIX + b2b64(saltB) + "|" + b2b64(iv) + "|" + b2b64(ct);
  });
}

var isTouchDevice = ("ontouchstart" in window) || (window.matchMedia && window.matchMedia("(pointer: coarse)").matches);

function showLock(mode, title) {
  lockMode = mode;
  $("lockTitle").textContent = title || "برای دیدن برنامه رمز رو وارد کن";
  $("lockPin").value = "";
  $("lockPin2").value = "";
  $("lockPin2").style.display = mode === "set" ? "block" : "none";
  $("lockError").textContent = "";
  $("lockScreen").style.display = "flex";
  // فوکوسِ دستیِ شروع → کیبوردِ موبایل را پنهان می‌کند؛ پس فقط دسکتاپ انجامش بده
  if (!isTouchDevice) {
    setTimeout(function () {
      try { $("lockPin").focus(); } catch (e) {}
    }, 60);
  }
}

function hideLock() {
  $("lockScreen").style.display = "none";
}

function finishUnlock() {
  lockState.locked = false;
  hideLock();
  markDirty();
  setupChips();
  renderNotifyBtn();
  maybeNotifyBirthday();
  checkReminders();
  renderAll();
  refreshLockButtons();
  lockFailCount = 0;
  ensureCat();
  catAwardDailyLevel(todayKey(), true);
  ensureProfile();
  ensureMissions();
  renderAll(); // رندر کامل پس از آماده‌سازی state
  if (!state.tz) state.tz = browserTz();
  restorePomo();
  renderBackupInfo();
  switchTab(state.tab || "home");
  loadFirebase();
  showToast("برنامه باز شد 👋");
}

function attemptUnlock(pin) {
  if (Date.now() < lockWaitUntil) {
    $("lockError").textContent = "چند لحظه صبر کن… ⏳";
    return;
  }
  var raw = storageGetRaw();
  if (!raw || raw.indexOf(LOCK_PREFIX) !== 0) {
    lockState.locked = false;
    hideLock();
    markDirty();
    setupChips();
    renderNotifyBtn();
    maybeNotifyBirthday();
    renderAll();
    refreshLockButtons();
    return;
  }
  var parts = raw.slice(LOCK_PREFIX.length).split("|");
  if (parts.length !== 3) {
    $("lockError").textContent = "حافظه خراب است 😕";
    return;
  }
  var saltB = b642buf(parts[0]);
  var iv = b642buf(parts[1]);
  var ct = b642buf(parts[2]);
  deriveKey(pin, saltB).then(function (k) {
    return crypto.subtle.decrypt({ name: "AES-GCM", iv: iv }, k, ct).then(function (pt) {
      var obj = JSON.parse(new TextDecoder().decode(pt));
      state = sanitize(obj);
      lockState.enabled = true;
      lockState.key = k;
      lockState.salt = saltB;
      finishUnlock();
    });
  }).catch(function () {
    lockPenalize();
  });
}

function enableLock(pin) {
  if (typeof crypto === "undefined" || !crypto.subtle) {
    showToast("مرورگرت رمزنگاری را پشتیبانی نمی‌کند ❌");
    return;
  }
  flushSave(); // ذخیره‌ی تأخیری معلق را تمام کن تا بعد از رمزنگاری بازنویسی نشود
  var saltB = crypto.getRandomValues(new Uint8Array(16));
  deriveKey(pin, saltB).then(function (k) {
    lockState.enabled = true;
    lockState.locked = false;
    lockState.key = k;
    lockState.salt = saltB;
    return encryptText(k, saltB, JSON.stringify(state));
  }).then(function (blob) {
    storageSet(blob);
    refreshLockButtons();
    showToast("قفل فعال شد 🔒 از بازش دفعه‌ی بعد می‌خواهد");
  }).catch(function () {
    showToast("فعال‌سازی قفل ناموفق بود ❌");
  });
}

function refreshLockButtons() {
  var lockBtn = $("lockBtn");
  var removeBtn = $("removeLockBtn");
  if (lockState.enabled) {
    lockBtn.textContent = "🔒 تغییر رمز قفل";
    removeBtn.style.display = "inline-block";
  } else {
    lockBtn.textContent = "🔒 قفل با رمز";
    removeBtn.style.display = "none";
  }
}

$("lockForm").addEventListener("submit", function (e) {
  e.preventDefault();
  var p1 = $("lockPin").value;
  if (lockMode === "set") {
    var p2 = $("lockPin2").value;
    if (!/^\d{4,12}$/.test(p1)) {
      $("lockError").textContent = "رمز باید فقط عدد و ۴ تا ۱۲ رقم باشه";
      return;
    }
    if (p1 !== p2) {
      $("lockError").textContent = "دو رمز یکسان نیستن ❌";
      return;
    }
    hideLock();
    enableLock(p1);
    return;
  }
  if (lockMode === "verify") {
    if (!p1) return;
    verifyCurrentPin(p1);
    return;
  }
  if (!p1) return;
  attemptUnlock(p1);
});

$("lockBtn").addEventListener("click", function () {
  if (typeof crypto === "undefined" || !crypto.subtle) {
    showToast("مرورگرت رمزنگاری را پشتیبانی نمی‌کند ❌");
    return;
  }
  if (lockState.enabled) {
    // امنیت: برای تغییر رمز اول رمز فعلی تأیید می‌شود
    lockAfterVerify = "set";
    showLock("verify", "برای تغییر رمز، رمز فعلی را وارد کن");
  } else {
    showLock("set", "یک رمز (۴ تا ۱۲ رقم) تعیین کن ⚠️ اگر فراموشش کنی، داده‌ها دیگر قابل برگشت نیستن!");
  }
});

function doRemoveLock() {
  lockState.enabled = false;
  lockState.key = null;
  lockState.salt = null;
  storageSet(JSON.stringify(state));
  refreshLockButtons();
  showToast("قفل برداشته شد 🔓");
}

$("removeLockBtn").addEventListener("click", function () {
  if (lockState.locked) return;
  if (!window.confirm("قفل رمز برداشته بشه؟ (داده‌ها می‌مانن، فقط رمز نمی‌خوان)")) return;
  // امنیت: برای برداشتن قفل هم رمز فعلی لازم است
  lockAfterVerify = "remove";
  showLock("verify", "برای برداشتن قفل، رمز فعلی را وارد کن");
});

/* ==================# 🎨 ظاهر (تم تاریک + رنگ دلخواه) #================== */

var ACCENT_COLORS = ["#4f46e5", "#0ea5e9", "#10b981", "#f97316", "#ec4899", "#8b5cf6", "#ef4444", "#0d9488"];

function themeIsDark() {
  try { return localStorage.getItem("kr_theme") === "dark"; } catch (e) { return false; }
}
function applyTheme() {
  document.documentElement.setAttribute("data-theme", themeIsDark() ? "dark" : "light");
  var btn = $("themeToggle");
  if (btn) btn.textContent = themeIsDark() ? "☀️ حالت روشن" : "🌙 حالت تاریک";
  try {
    var mt = document.querySelector('meta[name="theme-color"]');
    if (mt) {
      if (themeIsDark()) mt.setAttribute("content", "#0f172a");
      else {
        var ac = localStorage.getItem("kr_accent");
        mt.setAttribute("content", (ac && /^#[0-9a-fA-F]{6}$/.test(ac)) ? ac : "#4f46e5");
      }
    }
  } catch (e) {}
}
function toggleTheme() {
  try { localStorage.setItem("kr_theme", themeIsDark() ? "light" : "dark"); } catch (e) {}
  applyTheme();
  showToast(themeIsDark() ? "حالت تاریک 🌙" : "حالت روشن ☀️");
}
function accentApply(ac) {
  document.documentElement.style.setProperty("--primary", ac);
  var r = parseInt(ac.slice(1, 3), 16), g = parseInt(ac.slice(3, 5), 16), b = parseInt(ac.slice(5, 7), 16);
  document.documentElement.style.setProperty("--primary-light", "rgba(" + r + "," + g + "," + b + ",0.12)");
  var mt = document.querySelector('meta[name="theme-color"]');
  if (mt && !themeIsDark()) mt.setAttribute("content", ac);
}
function renderAccentPicker() {
  var row = $("accentRow");
  if (!row) return;
  row.textContent = "";
  var cur = "#4f46e5";
  try { cur = localStorage.getItem("kr_accent") || "#4f46e5"; } catch (e) {}
  for (var i = 0; i < ACCENT_COLORS.length; i++) {
    (function (c) {
      var dot = document.createElement("button");
      dot.type = "button";
      dot.className = "trk-dot" + (c.toLowerCase() === String(cur).toLowerCase() ? " sel" : "");
      dot.style.background = c;
      dot.title = "رنگ اصلی برنامه";
      dot.setAttribute("aria-label", "انتخاب رنگ اصلی");
      dot.addEventListener("click", function () {
        try { localStorage.setItem("kr_accent", c); } catch (e) {}
        accentApply(c);
        renderAccentPicker();
        showToast("رنگ برنامه عوض شد 🎨");
      });
      row.appendChild(dot);
    })(ACCENT_COLORS[i]);
  }
}
$("themeToggle").addEventListener("click", toggleTheme);
applyTheme();
renderAccentPicker();

/* ==================# 🏠 هدر و افزودن سریع #================== */

$("avatarBtn").addEventListener("click", function () { switchTab("profile"); });
$("fabAdd").addEventListener("click", function () {
  switchTab("home");
  setTimeout(function () {
    try {
      var inp = $("taskInput");
      inp.scrollIntoView({ block: "center", behavior: "smooth" });
      inp.focus();
    } catch (e) {}
  }, 80);
});

/* ==================# رویدادها #================== */

$("addForm").addEventListener("submit", function (e) {
  e.preventDefault();
  if (chipSelection.mode === "custom" && !chipSelection.due) {
    showToast("تاریخ دلخواه رو انتخاب کن یا «امروز» رو بزن");
    return;
  }
  var input = $("taskInput");
  var res = addTask(input.value, chipSelection.due, $("slotSelect").value);
  if (res.ok) {
    input.value = "";
    $("slotSelect").value = "";
    input.focus();
    showToast(res.msg);
    onChipClick("today");
  } else {
    showToast(res.msg);
  }
});

// ست‌کردن چیپ‌های «برای چه روزی؟»
var chipSelection = { mode: "today", due: null };

var chipsSetup = false;

function setupChips() {
  if (chipsSetup) return;
  chipsSetup = true;
  var chips = document.querySelectorAll(".chip");
  Array.prototype.forEach.call(chips, function (c) {
    c.addEventListener("click", function () { onChipClick(c.getAttribute("data-mode")); });
  });
  $("dueDateInput").addEventListener("change", function () {
    var v = this.value;
    if (v && /^\d{4}-\d{2}-\d{2}$/.test(v)) {
      chipSelection.mode = "custom";
      chipSelection.due = v;
      $("customChipLabel").textContent = faDate(v);
    } else {
      chipSelection.mode = "today";
      chipSelection.due = null;
      $("customChipLabel").textContent = "—";
    }
    this.style.display = "none";
    styleChips();
  });
}

function onChipClick(mode) {
  if (mode === "custom") {
    var input = $("dueDateInput");
    input.style.display = input.style.display === "block" ? "none" : "block";
    input.focus();
    return;
  }
  chipSelection.mode = mode;
  chipSelection.due = null;
  if (mode === "d1") chipSelection.due = keyFromTodayPlus(1);
  if (mode === "d3") chipSelection.due = keyFromTodayPlus(3);
  if (mode === "d7") chipSelection.due = keyFromTodayPlus(7);
  $("customChipLabel").textContent = "—";
  $("dueDateInput").style.display = "none";
  styleChips();
}

function styleChips() {
  var chips = document.querySelectorAll(".chip");
  Array.prototype.forEach.call(chips, function (c) {
    var active = c.getAttribute("data-mode") === chipSelection.mode;
    c.className = "chip" + (active ? " active" : "");
  });
}

$("clearDayBtn").addEventListener("click", clearToday);

$("doneOlderBtn").addEventListener("click", function () {
  doneArchiveOpen = !doneArchiveOpen;
  renderDone();
});

$("brainForm").addEventListener("submit", function (e) {
  e.preventDefault();
  var input = $("brainInput");
  var res = addBrain(input.value);
  if (res.ok) {
    input.value = "";
    input.focus();
    showToast(res.msg);
  } else {
    showToast(res.msg);
  }
});
$("brainInput").addEventListener("keydown", function (e) {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    $("brainForm").dispatchEvent(new Event("submit", { cancelable: true }));
  }
});

$("noteInput").addEventListener("input", noteChanged);
$("noteInput").addEventListener("change", function () { noteFlush(); });
$("noteInput").addEventListener("blur", function () { noteFlush(); });
$("exportBtn").addEventListener("click", exportData);
$("importBtn").addEventListener("click", function () { $("importFile").click(); });
$("cloudBackupBtn").addEventListener("click", cloudBackupUp);
$("cloudRestoreBtn").addEventListener("click", cloudBackupDown);
$("exportBtn2").addEventListener("click", exportData);
$("importBtn2").addEventListener("click", function () { $("importFile").click(); });
$("quotaWarnBtn").addEventListener("click", exportData);
$("impCancel").addEventListener("click", closeImportModal);
$("impUnlock").addEventListener("click", tryImportPin);
$("impMerge").addEventListener("click", mergeImport);
$("impReplace").addEventListener("click", replaceImport);
$("impPin").addEventListener("keydown", function (e) {
  if (e.key === "Enter") { e.preventDefault(); tryImportPin(); }
});
$("impModal").addEventListener("click", function (e) {
  if (e.target === $("impModal")) closeImportModal();
});
$("taskRewardOk").addEventListener("click", closeTaskRewardModal);
$("taskRewardCloseX").addEventListener("click", closeTaskRewardModal);
$("taskRewardModal").addEventListener("click", function (e) {
  if (e.target === $("taskRewardModal")) closeTaskRewardModal();
});
document.addEventListener("keydown", function (e) {
  if (e.key === "Escape") closeTaskRewardModal();
});
$("importFile").addEventListener("change", function (e) {
  if (e.target.files && e.target.files[0]) {
    importData(e.target.files[0]);
    e.target.value = "";
  }
});

// اگر کاربر تغییر تاریخ بدهد (کامپیوتر روشن مانده)، صفحه خودش به روزرسانی می‌شود
var lastRenderedDay = todayKey();
setInterval(function () {
  if (lockState.locked) return;
  if (todayKey() !== lastRenderedDay) {
    lastRenderedDay = todayKey();
    snapshotDay();
    markDirty();
    renderAll();
  }
  maybeNotifyBirthday();
  checkReminders();
}, 30 * 1000);

// شروع
state = sanitize(state);
if (bootEncrypted) {
  lockState.locked = true;
  showLock("unlock", "برای دیدن برنامه رمز رو وارد کن");
} else {
  setupChips();
  renderNotifyBtn();
  maybeNotifyBirthday();
  snapshotDay();
  markDirty();
  renderAll();
  checkReminders();
  refreshLockButtons();
  if (social.room && social.dbUrl) liveStartPolling();
}

// ⚡ ارتقا: تب‌ها، پروفایل، گربه
(function initUpgrade() {
  var nav = $("mainNav");
  if (nav) {
    var btns = nav.querySelectorAll("button");
    for (var i = 0; i < btns.length; i++) {
      (function (b) { b.addEventListener("click", function () { switchTab(b.dataset.tab); }); })(btns[i]);
    }
  }
  var subBtns = document.querySelectorAll("[data-subtab]");
  for (var sb = 0; sb < subBtns.length; sb++) {
    (function (b) { b.addEventListener("click", function () { switchTab(b.dataset.subtab); }); })(subBtns[sb]);
  }
  var lfWrap = $("ledgerFilters");
  if (lfWrap) {
    var lfBtns = lfWrap.querySelectorAll("button");
    for (var lfi = 0; lfi < lfBtns.length; lfi++) {
      (function (b) { b.addEventListener("click", function () { renderLedger(b.dataset.lf); }); })(lfBtns[lfi]);
    }
  }
  if ($("catOpenLedger")) $("catOpenLedger").addEventListener("click", function () {
    switchTab("profile");
    setTimeout(function () {
      var lc = $("ledgerCard");
      if (lc) lc.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  });
  try { migrateGamificationV4(); } catch (e) {}
  if ($("copyAppLink")) $("copyAppLink").addEventListener("click", function () {
    var url = appBaseUrl();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () {
        showToast("لینک وب‌اپ کپی شد 📋");
      }).catch(function () {
        showToast("کپی خودکار نشد؛ لینک بالای صفحه را انتخاب کن");
      });
    } else {
      showToast("کپی خودکار در دسترس نیست؛ لینک بالای صفحه را انتخاب کن");
    }
  });
  if ($("linksBackupBtn")) $("linksBackupBtn").addEventListener("click", function () {
    switchTab("profile");
    setTimeout(function () {
      var card = $("pfBackupCard");
      if (card) card.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  });
  if ($("pfSave")) $("pfSave").addEventListener("click", function () {
    var v = ($("pfName").value || "").trim().slice(0, 30);
    state.myName = v || state.myName || "";
    saveState();
    renderProfile();
    renderFriends();
    showToast("پروفایل ذخیره شد ✅");
  });
  var PRIV_MAP = [["privShare", "share"], ["privName", "name"], ["privScore", "score"], ["privMedals", "medals"], ["privCat", "cat"], ["privFeed", "feed"], ["privOnline", "online"]];
  for (var pi = 0; pi < PRIV_MAP.length; pi++) {
    (function (boxId, key) {
      var b = $(boxId);
      if (!b) return;
      b.addEventListener("change", function () {
        state.privacy[key] = b.checked;
        saveState();
        cloudPush(true);
        if (key === "share") {
          showToast(b.checked ? "پروفایلت در باشگاه منتشر شد ✅" : "پروفایلت از باشگاه پنهان شد 🕶️");
        } else if (key === "feed") {
          showToast(b.checked ? "فعالیت‌هایت در فید دوستان دیده می‌شود" : "فعالیت‌هایت از فید دوستان پنهان شد 🕶️");
          cloudLoadFriendsFeed();
        } else {
          showToast("حریم خصوصی ذخیره شد ✅");
        }
      });
    })(PRIV_MAP[pi][0], PRIV_MAP[pi][1]);
  }
  if ($("acctSignIn")) $("acctSignIn").addEventListener("click", function () { acctEmailAuth("in"); });
  if ($("acctSignUp")) $("acctSignUp").addEventListener("click", function () { acctEmailAuth("up"); });
  if ($("acctGoogle")) $("acctGoogle").addEventListener("click", acctGoogleAuth);
  if ($("acctReset")) $("acctReset").addEventListener("click", acctResetPass);
  if ($("acctSignOut")) $("acctSignOut").addEventListener("click", acctSignOut);
  if ($("acctDelete")) $("acctDelete").addEventListener("click", acctOpenDelete);
  if ($("acctPass")) $("acctPass").addEventListener("keydown", function (e) {
    if (e.key === "Enter") { e.preventDefault(); acctEmailAuth("in"); }
  });
  if ($("acctMCancel")) $("acctMCancel").addEventListener("click", acctCloseDelete);
  if ($("acctMGo")) $("acctMGo").addEventListener("click", acctDeleteRun);
  if ($("acctMPass")) $("acctMPass").addEventListener("keydown", function (e) {
    if (e.key === "Enter") { e.preventDefault(); acctDeleteRun(); }
  });
  if ($("acctModal")) $("acctModal").addEventListener("click", function (e) {
    if (e.target === $("acctModal")) acctCloseDelete();
  });
  renderAccount();
  // ☁️ دکمه‌های ابری
  if ($("cloudAddFriend")) $("cloudAddFriend").addEventListener("click", cloudAddFriendByCode);
  if ($("cloudCodeIn")) $("cloudCodeIn").addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); cloudAddFriendByCode(); } });
  if ($("cloudMyCode")) $("cloudMyCode").addEventListener("click", function () {
    if (!CLOUD.ok) { showToast("اول منتظر اتصال ابری بمون ☁️"); return; }
    cloudCopyMyCode();
  });
  if ($("cloudChallenge")) $("cloudChallenge").addEventListener("click", cloudCreateChallenge);
  if ($("lbTabs")) {
    var lbt = $("lbTabs").querySelectorAll(".lb-tab");
    for (var li = 0; li < lbt.length; li++) {
      (function (b) {
        b.addEventListener("click", function () {
          for (var j = 0; j < lbt.length; j++) lbt[j].className = "lb-tab";
          b.className = "lb-tab active";
          CLOUD.lb = b.dataset.lb;
          renderCloudLb();
        });
      })(lbt[li]);
    }
  }
  if (bootEncrypted) return; // بعد از بازکردن قفل، applyLockUI تب‌ها را برمی‌گرداند
  if (!state.tz) state.tz = browserTz();
  ensureCat();
  catAwardDailyLevel(todayKey(), true);
  ensureProfile();
  ensureMissions();
  ensureStreak();
  ensurePlanCfg();
  migrateTrackerDefaults();
  applyStreakFreezeIfNeeded();
  restorePomo();
  renderBackupInfo();
  renderAll(); // رندر کامل پس از آماده‌سازی state (گربه/مأموریت/یخ)
  switchTab(state.tab || "home");
  loadFirebase(); // ☁️ اتصال Firebase (آفلاین بی‌ضرر)
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    var hadSwController = !!navigator.serviceWorker.controller;
    var swReloaded = false;
    function showUpdateBanner() {
      if (document.getElementById("appUpdateBar")) return;
      var bar = document.createElement("div");
      bar.id = "appUpdateBar";
      bar.setAttribute("role", "status");
      bar.style.cssText = "position:fixed;left:10px;right:10px;bottom:calc(78px + env(safe-area-inset-bottom));z-index:99999;display:flex;gap:8px;align-items:center;justify-content:space-between;background:#1e293b;color:#fff;padding:10px 12px;border-radius:14px;font-family:inherit;font-size:.85rem;box-shadow:0 8px 24px rgba(0,0,0,.28)";
      var t = document.createElement("span");
      t.textContent = "🔄 نسخه‌ی جدید آماده است";
      var go = document.createElement("button");
      go.type = "button"; go.textContent = "به‌روزرسانی";
      go.style.cssText = "font-family:inherit;font-size:.82rem;border:0;border-radius:10px;padding:7px 12px;background:#6366f1;color:#fff;cursor:pointer";
      go.addEventListener("click", function () {
        try { saveState(); } catch (err) {}
        location.reload();
      });
      var x = document.createElement("button");
      x.type = "button"; x.textContent = "✕";
      x.setAttribute("aria-label", "بستن");
      x.style.cssText = "font-family:inherit;border:0;background:transparent;color:#cbd5e1;font-size:1rem;cursor:pointer";
      x.addEventListener("click", function () { if (bar.parentNode) bar.parentNode.removeChild(bar); });
      bar.appendChild(t); bar.appendChild(go); bar.appendChild(x);
      document.body.appendChild(bar);
    }
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      if (!hadSwController || swReloaded) return;
      swReloaded = true;
      showUpdateBanner();
    });
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).then(function (reg) {
        if (reg && reg.waiting && navigator.serviceWorker.controller) showUpdateBanner();
      }).catch(function () {});
    });
  }
})();