var CACHE = "karhaye-roozane-v26";
var CORE = ["./", "./index.html", "./manifest.webmanifest", "./fonts/Vazirmatn-Regular.woff2", "./fonts/Vazirmatn-Medium.woff2", "./fonts/Vazirmatn-Bold.woff2", "./icon.svg?v=3.16.1", "./icon-192.png?v=3.16.1", "./icon-512.png?v=3.16.1", "./apple-touch-icon.png?v=3.16.1", "./favicon-32.png?v=3.16.1"];
var ART = [];
for (var i = 1; i <= 10; i++) ART.push("./cat-stage-" + (i < 10 ? "0" + i : i) + ".webp");

self.addEventListener("install", function (e) {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return c.addAll(CORE).catch(function () {}).then(function () {
        return Promise.all(ART.map(function (u) { return c.add(u).catch(function () {}); }));
      });
    })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

// Network-first: همیشه نسخه‌ی تازه می‌آید (با رد کردن کش HTTP)، آفلاین از کش
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var u;
  try { u = new URL(req.url); } catch (err) { return; }
  if (u.origin !== location.origin) return;
  e.respondWith(
    fetch(req, { cache: "reload" }).then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function () {});
      }
      return res;
    }).catch(function () {
      return caches.match(req).then(function (r) {
        if (r) return r;
        if (req.mode === "navigate") return caches.match("./index.html");
        return Response.error();
      });
    })
  );
});

// اعلان از صفحه (حتی وقتی صفحه پشت‌زمینه است) — پیام از notifyUser می‌آید
self.addEventListener("message", function (e) {
  var d = e.data || {};
  if (d.type !== "notify") return;
  var title = typeof d.title === "string" && d.title ? d.title.slice(0, 120) : "کارهای روزانه";
  var body = typeof d.body === "string" ? d.body.slice(0, 300) : "";
  var opts = { body: body, icon: "./icon-192.png?v=3.16.1", badge: "./icon-192.png?v=3.16.1", dir: "rtl", lang: "fa", tag: typeof d.tag === "string" ? d.tag.slice(0, 40) : "kr" };
  e.waitUntil(
    self.registration.showNotification(title, opts).catch(function () {})
  );
});

// کلیک روی اعلان: بازکردن/فوکوس کردن برنامه
self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) if ("focus" in list[i]) return list[i].focus();
      return self.clients.openWindow("./");
    }).catch(function () {})
  );
});
