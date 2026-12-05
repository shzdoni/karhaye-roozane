/**
 * ☁️ آداپتور Cloudflare Workers + D1 برای «کارهای روزانه»
 *
 * نحوه‌ی فعال‌سازی:
 * 1) روی Cloudflare Pages (یا هر دامنه‌ای که Worker روی /api وصل باشد) به‌صورت خودکار فعال می‌شود.
 * 2) یا می‌توانید قبل از لود شدن این فایل، آدرس Worker را ست کنید:
 *    window.KR_CF_API = "https://karhaye-roozane-api.<your-subdomain>.workers.dev";
 *
 * بدون این تنظیم (مثلاً روی GitHub Pages فعلی)، برنامه مثل قبل با Firebase کار می‌کند
 * و هیچ تغییری در کلیدهای localStorage / IndexedDB کاربران ایجاد نمی‌شود.
 */
(function (global) {
  "use strict";

  var TOKEN_KEY = "kr_cf_token_v1";
  var USER_KEY = "kr_cf_user_v1";

  function resolveApiBase() {
    if (typeof global.KR_CF_API === "string" && global.KR_CF_API.trim()) {
      return global.KR_CF_API.replace(/\/+$/, "");
    }
    try {
      var saved = global.localStorage.getItem("kr_cf_api_override");
      if (saved && /^https?:\/\//.test(saved)) return saved.replace(/\/+$/, "");
    } catch (e) {}
    try {
      var h = global.location && global.location.hostname || "";
      if (/\.pages\.dev$/i.test(h) || /\.workers\.dev$/i.test(h)) {
        return global.location.origin;
      }
    } catch (e) {}
    return "";
  }

  function getToken() {
    try { return global.localStorage.getItem(TOKEN_KEY) || ""; } catch (e) { return ""; }
  }
  function setSession(token, user) {
    try {
      if (token) global.localStorage.setItem(TOKEN_KEY, token);
      else global.localStorage.removeItem(TOKEN_KEY);
      if (user) global.localStorage.setItem(USER_KEY, JSON.stringify(user));
      else global.localStorage.removeItem(USER_KEY);
    } catch (e) {}
  }
  function getSavedUser() {
    try { return JSON.parse(global.localStorage.getItem(USER_KEY) || "null"); } catch (e) { return null; }
  }

  function apiReq(base, path, method, body) {
    var headers = { "Content-Type": "application/json" };
    var tok = getToken();
    if (tok) headers["Authorization"] = "Bearer " + tok;
    return fetch(base + path, {
      method: method || "GET",
      headers: headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) {
          var err = new Error(data.message || data.error || ("HTTP " + res.status));
          err.code = data.code || (res.status === 403 ? "permission-denied" : res.status === 401 ? "auth/invalid-credential" : "internal");
          throw err;
        }
        return data;
      });
    });
  }

  var FIELD_DELETE = { __krOp: "delete" };
  var FIELD_SERVER_TS = { __krOp: "serverTimestamp" };
  var DOC_ID_SENTINEL = "__name__";

  function makeSnap(id, data, ref) {
    var exists = data !== null && data !== undefined;
    return {
      id: id,
      exists: exists,
      ref: ref,
      data: function () { return exists ? JSON.parse(JSON.stringify(data)) : undefined; },
      get: function (field) { return exists ? data[field] : undefined; }
    };
  }

  function installAdapter(base) {
    var listeners = [];
    var currentUser = null;

    function wrapUser(u) {
      if (!u) return null;
      return {
        uid: u.uid,
        email: u.email || null,
        displayName: u.displayName || "",
        isAnonymous: !!u.isAnonymous,
        providerData: u.isAnonymous ? [] : [{ providerId: "password" }],
        getIdToken: function () { return Promise.resolve(getToken()); },
        reauthenticateWithCredential: function (cred) {
          return apiReq(base, "/api/auth/verify", "POST", { email: cred.email, password: cred.password });
        },
        delete: function () {
          return apiReq(base, "/api/auth/account", "DELETE").then(function () {
            setSession("", null);
            setCurrent(null);
          });
        }
      };
    }

    function setCurrent(u) {
      currentUser = wrapUser(u);
      for (var i = 0; i < listeners.length; i++) {
        try { listeners[i](currentUser); } catch (e) {}
      }
    }

    function makeDocRef(colPath, docId) {
      var ref = {
        id: docId,
        path: colPath + "/" + docId,
        collection: function (sub) {
          return makeColRef(colPath + "/" + docId + "/" + sub);
        },
        get: function () {
          return apiReq(base, "/api/db/doc?path=" + encodeURIComponent(ref.path), "GET").then(function (r) {
            return makeSnap(docId, r.exists ? r.data : null, ref);
          });
        },
        set: function (data, opts) {
          return apiReq(base, "/api/db/doc", "PUT", {
            path: ref.path,
            data: data,
            merge: !!(opts && opts.merge)
          });
        },
        update: function (patch) {
          return apiReq(base, "/api/db/doc", "PATCH", {
            path: ref.path,
            patch: patch
          });
        },
        delete: function () {
          return apiReq(base, "/api/db/doc?path=" + encodeURIComponent(ref.path), "DELETE");
        }
      };
      return ref;
    }

    function makeQuery(colPath, filters, orderField, orderDir, lim, afterId) {
      return {
        where: function (f, op, val) {
          return makeQuery(colPath, filters.concat([[f, op, val]]), orderField, orderDir, lim, afterId);
        },
        orderBy: function (f, dir) {
          return makeQuery(colPath, filters, f, dir || "asc", lim, afterId);
        },
        limit: function (n) {
          return makeQuery(colPath, filters, orderField, orderDir, n, afterId);
        },
        startAfter: function (doc) {
          var id = doc && typeof doc === "object" ? doc.id : String(doc || "");
          return makeQuery(colPath, filters, orderField, orderDir, lim, id);
        },
        get: function () {
          return apiReq(base, "/api/db/query", "POST", {
            collection: colPath,
            where: filters,
            orderBy: orderField,
            orderDir: orderDir,
            limit: lim,
            startAfter: afterId
          }).then(function (r) {
            var docs = (r.docs || []).map(function (item) {
              return makeSnap(item.id, item.data, makeDocRef(colPath, item.id));
            });
            return {
              empty: docs.length === 0,
              size: docs.length,
              docs: docs,
              forEach: function (fn) { docs.forEach(fn); }
            };
          });
        }
      };
    }

    function makeColRef(colPath) {
      var q = makeQuery(colPath, [], null, "asc", 50, null);
      q.doc = function (id) {
        var did = id || ("d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8));
        return makeDocRef(colPath, did);
      };
      q.add = function (data) {
        var did = "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
        var ref = makeDocRef(colPath, did);
        return ref.set(data).then(function () { return ref; });
      };
      return q;
    }

    var dbInstance = {
      collection: function (name) { return makeColRef(name); },
      runTransaction: function (fn) {
        var writes = [];
        var tx = {
          get: function (ref) { return ref.get(); },
          set: function (ref, data, opts) { writes.push(function () { return ref.set(data, opts); }); },
          update: function (ref, patch) { writes.push(function () { return ref.update(patch); }); },
          delete: function (ref) { writes.push(function () { return ref.delete(); }); }
        };
        return Promise.resolve(fn(tx)).then(function (res) {
          return writes.reduce(function (p, w) { return p.then(w); }, Promise.resolve()).then(function () { return res; });
        });
      }
    };

    var authInstance = {
      get currentUser() { return currentUser; },
      onAuthStateChanged: function (cb) {
        listeners.push(cb);
        var tok = getToken();
        if (!tok) {
          setTimeout(function () { cb(null); }, 0);
        } else {
          apiReq(base, "/api/auth/me", "GET").then(function (r) {
            if (r && r.user) {
              setSession(tok, r.user);
              setCurrent(r.user);
            } else {
              setSession("", null);
              setCurrent(null);
            }
          }).catch(function () {
            var cached = getSavedUser();
            if (cached) setCurrent(cached);
            else setCurrent(null);
          });
        }
        return function () {
          var idx = listeners.indexOf(cb);
          if (idx >= 0) listeners.splice(idx, 1);
        };
      },
      signInAnonymously: function () {
        return apiReq(base, "/api/auth/guest", "POST", {}).then(function (r) {
          setSession(r.token, r.user);
          setCurrent(r.user);
          return { user: currentUser };
        });
      },
      signInWithEmailAndPassword: function (email, password) {
        return apiReq(base, "/api/auth/signin", "POST", { email: email, password: password }).then(function (r) {
          setSession(r.token, r.user);
          setCurrent(r.user);
          return { user: currentUser };
        });
      },
      createUserWithEmailAndPassword: function (email, password) {
        return apiReq(base, "/api/auth/signup", "POST", { email: email, password: password }).then(function (r) {
          setSession(r.token, r.user);
          setCurrent(r.user);
          return { user: currentUser };
        });
      },
      signInWithPopup: function () {
        var e = new Error("ورود با گوگل در نسخه‌ی کلودفلر پس از تنظیم OAuth فعال می‌شود؛ از ایمیل و رمز استفاده کنید.");
        e.code = "auth/operation-not-allowed";
        return Promise.reject(e);
      },
      sendPasswordResetEmail: function () {
        var e = new Error("برای بازیابی رمز در نسخه‌ی کلودفلر با پشتیبانی تماس بگیرید.");
        e.code = "auth/operation-not-allowed";
        return Promise.reject(e);
      },
      signOut: function () {
        setSession("", null);
        setCurrent(null);
        return Promise.resolve();
      }
    };

    var firestoreFn = function () { return dbInstance; };
    firestoreFn.FieldValue = {
      delete: function () { return FIELD_DELETE; },
      serverTimestamp: function () { return FIELD_SERVER_TS; }
    };
    firestoreFn.FieldPath = {
      documentId: function () { return DOC_ID_SENTINEL; }
    };

    var authFn = function () { return authInstance; };
    authFn.EmailAuthProvider = {
      credential: function (email, password) { return { email: email, password: password }; }
    };
    authFn.GoogleAuthProvider = function () {};

    global.firebase = {
      apps: [{ name: "cloudflare-d1" }],
      initializeApp: function () { return global.firebase.apps[0]; },
      firestore: firestoreFn,
      auth: authFn
    };

    // هدایت اتاق لایو به Worker کلودفلر
    global.KR_CF_LIVE_URL = base + "/api/live";
    return Promise.resolve();
  }

  global.KR_CF_ADAPTER = {
    apiBase: resolveApiBase,
    shouldUse: function () { return !!resolveApiBase(); },
    install: function () {
      var base = resolveApiBase();
      if (!base) return Promise.reject(new Error("no-cf-api"));
      return installAdapter(base);
    },
    awardPoints: function (action, txId) {
      var base = resolveApiBase();
      if (!base) return Promise.reject(new Error("no-cf-api"));
      return apiReq(base, "/api/points/award", "POST", { action: action, txId: txId });
    }
  };
})(window);
