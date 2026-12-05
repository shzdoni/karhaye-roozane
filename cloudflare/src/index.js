/**
 * ☁️ بک‌اند کامل «کارهای روزانه» روی Cloudflare Workers + D1 (پلن رایگان)
 *
 * امکانات:
 * - احراز هویت مهمان و ایمیل/رمز (PBKDF2 + HMAC-SHA256 JWT بدون هیچ کتابخانه خارجی)
 * - لایه‌ی دیتابیس D1 با قوانین امنیتی معادل Firestore Rules
 * - امتیازدهی ضدتقلب سروری (/api/points/award) با سقف روزانه/هفتگی و ضدتکرار
 * - حذف آبشاری کامل حساب کاربری (/api/auth/account)
 * - اتاق‌های لایو (/api/live/rooms/:code) جایگزین Firebase Realtime DB
 * - Cron ساعتی رایگان برای پاک‌سازی اتاق‌های منقضی
 */

const ACTION_COSTS = { taskDone: 5, fullDay: 20, gameWin: 10, riddleSolved: 8, catCare: 4, missionDone: 10 };
const ACTION_COINS = { taskDone: 1, fullDay: 5, gameWin: 3, riddleSolved: 2, catCare: 1, missionDone: 3 };
const DAILY_CAP = 300;
const WEEKLY_CAP = 500;
const SELF_ONLY_COLS = new Set(["users", "publicProfiles", "friendships", "backups", "sync"]);

function corsHeaders(env, req) {
  const origin = (env && env.CORS_ORIGIN) || req.headers.get("Origin") || "*";
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,Authorization",
    "Access-Control-Max-Age": "86400",
    "Content-Type": "application/json; charset=utf-8"
  };
}

function json(data, status, env, req) {
  return new Response(JSON.stringify(data), { status: status || 200, headers: corsHeaders(env, req) });
}

function b64u(bytes) {
  let s = "";
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i++) s += String.fromCharCode(arr[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64uToBytes(str) {
  const pad = str.length % 4 === 0 ? "" : "=".repeat(4 - (str.length % 4));
  const bin = atob(str.replace(/-/g, "+").replace(/_/g, "/") + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function randHex(len) {
  const buf = new Uint8Array(len);
  crypto.getRandomValues(buf);
  return Array.from(buf).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function hashPassword(password, saltHex) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: enc.encode(saltHex), iterations: 100000, hash: "SHA-256" },
    key,
    256
  );
  return b64u(new Uint8Array(bits));
}

async function signJwt(payload, secret) {
  const enc = new TextEncoder();
  const head = b64u(enc.encode(JSON.stringify({ alg: "HS256", typ: "JWT" })));
  const body = b64u(enc.encode(JSON.stringify(payload)));
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(head + "." + body));
  return head + "." + body + "." + b64u(new Uint8Array(sig));
}

async function verifyJwt(token, secret) {
  try {
    const parts = String(token || "").split(".");
    if (parts.length !== 3) return null;
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    const ok = await crypto.subtle.verify("HMAC", key, b64uToBytes(parts[2]), enc.encode(parts[0] + "." + parts[1]));
    if (!ok) return null;
    const payload = JSON.parse(new TextDecoder().decode(b64uToBytes(parts[1])));
    if (payload.exp && Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

async function getAuth(req, env) {
  const h = req.headers.get("Authorization") || "";
  if (!h.startsWith("Bearer ")) return null;
  const secret = env.JWT_SECRET || "dev-change-me-in-wrangler-secret";
  return verifyJwt(h.slice(7).trim(), secret);
}

function dayKeyUTC(ms) { return new Date(ms).toISOString().slice(0, 10); }
function weekKeyUTC(ms) {
  const d = new Date(ms);
  const day = (d.getUTCDay() + 6) % 7;
  const mon = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day));
  return mon.toISOString().slice(0, 10);
}

// اعمال پچ‌های نقطه‌ای (مثل re.uid یا FieldValue.delete) روی آبجکت JSON
function applyPatch(baseObj, patch, now) {
  const out = Object.assign({}, baseObj || {});
  for (const [k, v] of Object.entries(patch || {})) {
    const parts = k.split(".");
    if (parts.length === 1) {
      if (v && typeof v === "object" && v.__krOp === "delete") delete out[k];
      else if (v && typeof v === "object" && v.__krOp === "serverTimestamp") out[k] = now;
      else out[k] = v;
    } else {
      let cur = out;
      for (let i = 0; i < parts.length - 1; i++) {
        const p = parts[i];
        if (p === "__proto__" || p === "constructor" || p === "prototype") break;
        if (!cur[p] || typeof cur[p] !== "object") cur[p] = {};
        cur = cur[p];
      }
      const last = parts[parts.length - 1];
      if (last === "__proto__" || last === "constructor" || last === "prototype") continue;
      if (v && typeof v === "object" && v.__krOp === "delete") delete cur[last];
      else if (v && typeof v === "object" && v.__krOp === "serverTimestamp") cur[last] = now;
      else cur[last] = v;
    }
  }
  return out;
}

function resolveSentinels(obj, now) {
  if (!obj || typeof obj !== "object") return obj;
  if (obj.__krOp === "serverTimestamp") return now;
  if (Array.isArray(obj)) return obj.map((x) => resolveSentinels(x, now));
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v && typeof v === "object" && v.__krOp === "delete") continue;
    out[k] = resolveSentinels(v, now);
  }
  return out;
}

async function isMutualFriend(db, uidA, uidB) {
  if (uidA === uidB) return true;
  const [a, b] = await Promise.all([
    db.prepare("SELECT data_json FROM kv_docs WHERE collection='friendships' AND doc_id=?").bind(uidA).first(),
    db.prepare("SELECT data_json FROM kv_docs WHERE collection='friendships' AND doc_id=?").bind(uidB).first()
  ]);
  const la = a ? (JSON.parse(a.data_json).links || {}) : {};
  const lb = b ? (JSON.parse(b.data_json).links || {}) : {};
  return la[uidB] === true && lb[uidA] === true;
}

export default {
  async fetch(req, env) {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(env, req) });
    const url = new URL(req.url);
    const path = url.pathname;
    const secret = env.JWT_SECRET || "dev-change-me-in-wrangler-secret";
    const now = Date.now();

    if (path === "/api/health") {
      return json({ ok: true, backend: "cloudflare-d1", time: now }, 200, env, req);
    }

    // ==================== احراز هویت ====================
    if (path === "/api/auth/guest" && req.method === "POST") {
      const uid = "g_" + randHex(12);
      await env.DB.prepare("INSERT INTO auth_users (uid, is_anonymous, created_at) VALUES (?, 1, ?)").bind(uid, now).run();
      const user = { uid, email: null, isAnonymous: true };
      const token = await signJwt({ uid, isAnonymous: true, exp: now + 90 * 86400000 }, secret);
      return json({ ok: true, token, user }, 200, env, req);
    }

    if (path === "/api/auth/signup" && req.method === "POST") {
      const body = await req.json().catch(() => ({}));
      const email = String(body.email || "").trim().toLowerCase();
      const pass = String(body.password || "");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ code: "auth/invalid-email", message: "ایمیل معتبر نیست" }, 400, env, req);
      if (pass.length < 6) return json({ code: "auth/weak-password", message: "رمز باید حداقل ۶ کاراکتر باشد" }, 400, env, req);
      const exists = await env.DB.prepare("SELECT uid FROM auth_users WHERE email=?").bind(email).first();
      if (exists) return json({ code: "auth/email-already-in-use", message: "این ایمیل قبلاً ثبت شده است" }, 409, env, req);
      const uid = "u_" + randHex(12);
      const salt = randHex(16);
      const hash = await hashPassword(pass, salt);
      await env.DB.prepare("INSERT INTO auth_users (uid, email, password_hash, password_salt, is_anonymous, created_at) VALUES (?, ?, ?, ?, 0, ?)")
        .bind(uid, email, hash, salt, now).run();
      const user = { uid, email, isAnonymous: false };
      const token = await signJwt({ uid, email, isAnonymous: false, exp: now + 90 * 86400000 }, secret);
      return json({ ok: true, token, user }, 200, env, req);
    }

    if (path === "/api/auth/signin" && req.method === "POST") {
      const body = await req.json().catch(() => ({}));
      const email = String(body.email || "").trim().toLowerCase();
      const pass = String(body.password || "");
      const row = await env.DB.prepare("SELECT uid, email, password_hash, password_salt FROM auth_users WHERE email=?").bind(email).first();
      if (!row) return json({ code: "auth/invalid-credential", message: "ایمیل یا رمز اشتباه است" }, 401, env, req);
      const hash = await hashPassword(pass, row.password_salt);
      if (hash !== row.password_hash) return json({ code: "auth/invalid-credential", message: "ایمیل یا رمز اشتباه است" }, 401, env, req);
      const user = { uid: row.uid, email: row.email, isAnonymous: false };
      const token = await signJwt({ uid: row.uid, email: row.email, isAnonymous: false, exp: now + 90 * 86400000 }, secret);
      return json({ ok: true, token, user }, 200, env, req);
    }

    const auth = await getAuth(req, env);

    if (path === "/api/auth/me" && req.method === "GET") {
      if (!auth) return json({ user: null }, 200, env, req);
      const row = await env.DB.prepare("SELECT uid, email, is_anonymous FROM auth_users WHERE uid=?").bind(auth.uid).first();
      if (!row) return json({ user: null }, 200, env, req);
      return json({ user: { uid: row.uid, email: row.email || null, isAnonymous: !!row.is_anonymous } }, 200, env, req);
    }

    if (path === "/api/auth/verify" && req.method === "POST") {
      if (!auth) return json({ code: "unauthenticated" }, 401, env, req);
      const body = await req.json().catch(() => ({}));
      const row = await env.DB.prepare("SELECT password_hash, password_salt FROM auth_users WHERE uid=?").bind(auth.uid).first();
      if (!row || !row.password_hash) return json({ code: "auth/invalid-credential" }, 401, env, req);
      const hash = await hashPassword(String(body.password || ""), row.password_salt);
      if (hash !== row.password_hash) return json({ code: "auth/wrong-password" }, 401, env, req);
      return json({ ok: true }, 200, env, req);
    }

    if (path === "/api/auth/account" && req.method === "DELETE") {
      if (!auth) return json({ code: "unauthenticated" }, 401, env, req);
      const uid = auth.uid;
      await env.DB.batch([
        env.DB.prepare("DELETE FROM feed_posts WHERE owner_uid=?").bind(uid),
        env.DB.prepare("DELETE FROM kv_docs WHERE owner_uid=? OR doc_id=?").bind(uid, uid),
        env.DB.prepare("DELETE FROM kv_docs WHERE collection='rooms' AND idx_host=?").bind(uid),
        env.DB.prepare("DELETE FROM point_transactions WHERE uid=?").bind(uid),
        env.DB.prepare("DELETE FROM auth_users WHERE uid=?").bind(uid)
      ]);
      return json({ ok: true }, 200, env, req);
    }

    if (!auth) return json({ code: "unauthenticated", message: "ورود لازم است" }, 401, env, req);

    // ==================== امتیازدهی ضدتقلب سروری (رایگان!) ====================
    if (path === "/api/points/award" && req.method === "POST") {
      const body = await req.json().catch(() => ({}));
      const action = String(body.action || "");
      const txId = String(body.txId || "");
      if (!Object.prototype.hasOwnProperty.call(ACTION_COSTS, action)) return json({ code: "invalid-argument" }, 400, env, req);
      if (!/^[a-zA-Z0-9_-]{8,64}$/.test(txId)) return json({ code: "invalid-argument" }, 400, env, req);

      const day = dayKeyUTC(now);
      const week = weekKeyUTC(now);
      const txKey = `${auth.uid}:${day}_${txId}`;
      const dup = await env.DB.prepare("SELECT tx_key FROM point_transactions WHERE tx_key=?").bind(txKey).first();
      const uRow = await env.DB.prepare("SELECT data_json FROM kv_docs WHERE collection='users' AND doc_id=?").bind(auth.uid).first();
      const u = uRow ? JSON.parse(uRow.data_json) : { xp: 0, coins: 0 };
      const xp = Math.max(0, Number(u.xp) || 0);
      const coinsBal = Math.max(0, Number(u.coins) || 0);
      const dayTotal = u.xpDayStart === day ? Math.max(0, Number(u.xpDayTotal) || 0) : 0;
      const weekTotal = u.weekStart === week ? Math.max(0, Number(u.weekTotal) || 0) : 0;

      if (dup) return json({ ok: true, dup: true, awarded: 0, coins: 0, xp, dayTotal, weekTotal }, 200, env, req);

      const cost = ACTION_COSTS[action];
      const coins = ACTION_COINS[action];
      const room = Math.max(0, Math.min(cost, DAILY_CAP - dayTotal, WEEKLY_CAP - weekTotal));
      if (room <= 0) return json({ code: "resource-exhausted", message: "سقف امتیاز روز/هفته پر شده" }, 429, env, req);

      const coinsGiven = Math.round((coins * room) / cost);
      u.xp = xp + room;
      u.coins = coinsBal + coinsGiven;
      u.xpDayStart = day;
      u.xpDayTotal = dayTotal + room;
      u.weekStart = week;
      u.weekTotal = weekTotal + room;
      u.updated = now;

      await env.DB.batch([
        env.DB.prepare("INSERT OR REPLACE INTO kv_docs (collection, doc_id, owner_uid, data_json, updated_at) VALUES ('users', ?, ?, ?, ?)")
          .bind(auth.uid, auth.uid, JSON.stringify(u), now),
        env.DB.prepare("INSERT INTO point_transactions (tx_key, uid, action, xp_awarded, coins_awarded, day_key, week_key, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
          .bind(txKey, auth.uid, action, room, coinsGiven, day, week, now)
      ]);
      return json({ ok: true, dup: false, awarded: room, coins: coinsGiven, xp: u.xp, dayTotal: u.xpDayTotal, weekTotal: u.weekTotal }, 200, env, req);
    }

    // ==================== اتاق لایو (جایگزین کامل Realtime DB) ====================
    if (path.startsWith("/api/live/rooms/")) {
      const rest = path.slice("/api/live/rooms/".length).replace(/\.json$/, "");
      const parts = rest.split("/").filter(Boolean);
      const code = (parts[0] || "").toUpperCase();
      if (!/^[A-Z0-9]{4,12}$/.test(code)) return json({ code: "invalid-argument" }, 400, env, req);
      const sub = parts[1] || "";
      const subId = parts[2] || "";
      const row = await env.DB.prepare("SELECT title, owner_uid, members_json, created_at FROM live_rooms WHERE code=?").bind(code).first();

      if (req.method === "GET") {
        if (sub === "t") return json(row ? row.title : null, 200, env, req);
        if (sub === "members") return json(row ? JSON.parse(row.members_json || "{}") : {}, 200, env, req);
        if (!row) return json(null, 200, env, req);
        return json({ t: row.title, o: row.owner_uid, c: row.created_at, members: JSON.parse(row.members_json || "{}") }, 200, env, req);
      }

      if (req.method === "DELETE" && sub === "members") {
        if (!row) return json({ ok: true }, 200, env, req);
        if (subId !== auth.uid) return json({ code: "permission-denied" }, 403, env, req);
        const members = JSON.parse(row.members_json || "{}");
        delete members[auth.uid];
        await env.DB.prepare("UPDATE live_rooms SET members_json=?, updated_at=? WHERE code=?")
          .bind(JSON.stringify(members), now, code).run();
        return json({ ok: true }, 200, env, req);
      }

      if (req.method === "PUT" || req.method === "PATCH") {
        const body = await req.json().catch(() => null);
        if (sub === "members" && subId) {
          if (subId !== auth.uid) return json({ code: "permission-denied" }, 403, env, req);
          if (!row) return json({ code: "not-found" }, 404, env, req);
          const members = JSON.parse(row.members_json || "{}");
          members[auth.uid] = body;
          await env.DB.prepare("UPDATE live_rooms SET members_json=?, updated_at=? WHERE code=?")
            .bind(JSON.stringify(members), now, code).run();
          return json({ ok: true }, 200, env, req);
        }
        if (sub === "t") {
          if (!row) return json({ code: "not-found" }, 404, env, req);
          const title = String(body || "").slice(0, 60) || row.title;
          await env.DB.prepare("UPDATE live_rooms SET title=?, updated_at=? WHERE code=?").bind(title, now, code).run();
          return json({ ok: true }, 200, env, req);
        }
        const members = row ? JSON.parse(row.members_json || "{}") : {};
        if (body && body.member) members[auth.uid] = body.member;
        const title = (body && typeof body.t === "string") ? body.t.slice(0, 60) : (row ? row.title : "اتاق چالش");
        const owner = row ? row.owner_uid : auth.uid;
        await env.DB.prepare("INSERT OR REPLACE INTO live_rooms (code, title, owner_uid, members_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)")
          .bind(code, title, owner, JSON.stringify(members), row ? row.created_at : now, now).run();
        return json({ ok: true }, 200, env, req);
      }
    }

    // ==================== لایه‌ی اسناد D1 (معادل Firestore) ====================
    if (path === "/api/db/doc") {
      const docPath = req.method === "GET" || req.method === "DELETE"
        ? (url.searchParams.get("path") || "")
        : String((await req.clone().json().catch(() => ({}))).path || "");
      const segs = docPath.split("/").filter(Boolean);

      // زیرکالکشن feed/{owner}/posts/{pid}
      if (segs.length === 4 && segs[0] === "feed" && segs[2] === "posts") {
        const [, ownerUid, , pid] = segs;
        if (req.method === "GET") {
          if (!(await isMutualFriend(env.DB, auth.uid, ownerUid))) return json({ code: "permission-denied" }, 403, env, req);
          const r = await env.DB.prepare("SELECT data_json FROM feed_posts WHERE id=? AND owner_uid=?").bind(pid, ownerUid).first();
          return json({ exists: !!r, data: r ? JSON.parse(r.data_json) : null }, 200, env, req);
        }
        if (req.method === "PUT") {
          if (ownerUid !== auth.uid) return json({ code: "permission-denied" }, 403, env, req);
          const body = await req.json();
          const data = resolveSentinels(body.data || {}, now);
          await env.DB.prepare("INSERT OR REPLACE INTO feed_posts (id, owner_uid, data_json, created_at) VALUES (?, ?, ?, ?)")
            .bind(pid, ownerUid, JSON.stringify(data), Number(data.t) || now).run();
          return json({ ok: true }, 200, env, req);
        }
        if (req.method === "PATCH") {
          if (!(await isMutualFriend(env.DB, auth.uid, ownerUid))) return json({ code: "permission-denied" }, 403, env, req);
          const body = await req.json();
          const r = await env.DB.prepare("SELECT data_json FROM feed_posts WHERE id=? AND owner_uid=?").bind(pid, ownerUid).first();
          if (!r) return json({ code: "not-found" }, 404, env, req);
          const merged = applyPatch(JSON.parse(r.data_json), body.patch || {}, now);
          await env.DB.prepare("UPDATE feed_posts SET data_json=? WHERE id=? AND owner_uid=?").bind(JSON.stringify(merged), pid, ownerUid).run();
          return json({ ok: true }, 200, env, req);
        }
        if (req.method === "DELETE") {
          if (ownerUid !== auth.uid) return json({ code: "permission-denied" }, 403, env, req);
          await env.DB.prepare("DELETE FROM feed_posts WHERE id=? AND owner_uid=?").bind(pid, ownerUid).run();
          return json({ ok: true }, 200, env, req);
        }
      }

      if (segs.length !== 2) return json({ code: "invalid-argument" }, 400, env, req);
      const [col, docId] = segs;

      if (req.method === "GET") {
        if (SELF_ONLY_COLS.has(col) && col !== "publicProfiles" && docId !== auth.uid) {
          return json({ code: "permission-denied" }, 403, env, req);
        }
        const r = await env.DB.prepare("SELECT data_json FROM kv_docs WHERE collection=? AND doc_id=?").bind(col, docId).first();
        return json({ exists: !!r, data: r ? JSON.parse(r.data_json) : null }, 200, env, req);
      }

      if (req.method === "PUT" || req.method === "PATCH") {
        const body = await req.json();
        if (SELF_ONLY_COLS.has(col) && docId !== auth.uid) return json({ code: "permission-denied" }, 403, env, req);
        const existing = await env.DB.prepare("SELECT data_json, owner_uid FROM kv_docs WHERE collection=? AND doc_id=?").bind(col, docId).first();
        if (col === "invites" && existing && existing.owner_uid && existing.owner_uid !== auth.uid) {
          return json({ code: "permission-denied" }, 403, env, req);
        }
        let nextData;
        if (req.method === "PATCH") {
          if (!existing) return json({ code: "not-found" }, 404, env, req);
          nextData = applyPatch(JSON.parse(existing.data_json), body.patch || {}, now);
        } else {
          const clean = resolveSentinels(body.data || {}, now);
          nextData = body.merge && existing ? Object.assign({}, JSON.parse(existing.data_json), clean) : clean;
        }
        const owner = col === "rooms" ? (nextData.h || auth.uid) : (col === "invites" ? (nextData.uid || auth.uid) : auth.uid);
        await env.DB.prepare(
          "INSERT OR REPLACE INTO kv_docs (collection, doc_id, owner_uid, data_json, idx_host, idx_guest, idx_exp, idx_ts, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
        ).bind(
          col, docId, owner, JSON.stringify(nextData),
          nextData.h || null, nextData.g || null,
          typeof nextData.exp === "number" ? nextData.exp : null,
          typeof nextData.t === "number" ? nextData.t : now,
          now
        ).run();
        return json({ ok: true }, 200, env, req);
      }

      if (req.method === "DELETE") {
        if (SELF_ONLY_COLS.has(col) && docId !== auth.uid) return json({ code: "permission-denied" }, 403, env, req);
        const existing = await env.DB.prepare("SELECT owner_uid FROM kv_docs WHERE collection=? AND doc_id=?").bind(col, docId).first();
        if (existing && existing.owner_uid && existing.owner_uid !== auth.uid) return json({ code: "permission-denied" }, 403, env, req);
        await env.DB.prepare("DELETE FROM kv_docs WHERE collection=? AND doc_id=?").bind(col, docId).run();
        return json({ ok: true }, 200, env, req);
      }
    }

    if (path === "/api/db/query" && req.method === "POST") {
      const body = await req.json().catch(() => ({}));
      const col = String(body.collection || "");
      const lim = Math.min(100, Math.max(1, Number(body.limit) || 20));
      const segs = col.split("/").filter(Boolean);

      if (segs.length === 3 && segs[0] === "feed" && segs[2] === "posts") {
        const ownerUid = segs[1];
        if (!(await isMutualFriend(env.DB, auth.uid, ownerUid))) return json({ docs: [] }, 200, env, req);
        const rs = await env.DB.prepare("SELECT id, data_json FROM feed_posts WHERE owner_uid=? ORDER BY created_at DESC LIMIT ?")
          .bind(ownerUid, lim).all();
        return json({ docs: (rs.results || []).map((r) => ({ id: r.id, data: JSON.parse(r.data_json) })) }, 200, env, req);
      }

      const filters = Array.isArray(body.where) ? body.where : [];
      let sql = "SELECT doc_id, data_json FROM kv_docs WHERE collection=?";
      const binds = [col];
      for (const [f, op, val] of filters) {
        if (op !== "==") continue;
        if (f === "h") { sql += " AND idx_host=?"; binds.push(val); }
        else if (f === "g") { sql += " AND idx_guest=?"; binds.push(val); }
        else if (f === "uid" || f === "by") { sql += " AND owner_uid=?"; binds.push(val); }
      }
      if (body.startAfter) { sql += " AND doc_id > ?"; binds.push(String(body.startAfter)); }
      sql += body.orderBy === "t" ? " ORDER BY idx_ts DESC" : " ORDER BY doc_id ASC";
      sql += " LIMIT ?";
      binds.push(lim);

      const rs = await env.DB.prepare(sql).bind(...binds).all();
      return json({ docs: (rs.results || []).map((r) => ({ id: r.doc_id, data: JSON.parse(r.data_json) })) }, 200, env, req);
    }

    return json({ code: "not-found" }, 404, env, req);
  },

  // پاک‌سازی خودکار ساعتی اتاق‌ها و کدهای دعوت منقضی (کاملاً رایگان روی کلودفلر)
  async scheduled(event, env) {
    const now = Date.now();
    const eightDaysAgo = now - 8 * 86400000;
    await env.DB.batch([
      env.DB.prepare("DELETE FROM kv_docs WHERE collection='rooms' AND idx_exp IS NOT NULL AND idx_exp < ?").bind(now),
      env.DB.prepare("DELETE FROM kv_docs WHERE collection='rooms' AND idx_exp IS NULL AND idx_ts < ?").bind(eightDaysAgo),
      env.DB.prepare("DELETE FROM kv_docs WHERE collection='invites' AND idx_exp IS NOT NULL AND idx_exp < ?").bind(now)
    ]);
  }
};
