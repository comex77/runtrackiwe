// ============================================================================
// 12-Week Aerobic Base — Cloudflare Worker (Garmin Connect Personal API)
// Features: ApiKey -> JWT Token Exchange, personal.connectapi.garmin.com host,
//           UTC+8 (MYT) Date Alignment, RHR (v2 + 14-day backfill) + Body Battery
//           + Sleep DUR fallbacks, HR Zones (hrTimeInZone_1..5),
//           True Km Splits & Cardiac Drift from FIT, YTD Jan-Dec Totals,
//           Admin Settings Passphrase Verification (POST /verify-admin),
//           Cross-Device Cloud Sync via Cloudflare KV (GET/POST /state)
// ============================================================================

const GARMIN_API_BASE = 'https://personal.connectapi.garmin.com';
const TOKEN_PATH = '/personalapitoken-service/personal-api/personal-api-key/token';
const MYT_OFFSET_MS = 8 * 60 * 60 * 1000; // UTC+8 (Malaysia Time)
const PLAN_SYNC_START = '2026-11-16';     // Baseline week + 12-week plan start
const SPLIT_FETCH_LIMIT = 10;             // 10 FIT downloads + 10 core = 20 subrequests (< 50 cap)
const RHR_BACKFILL_DAYS = 14;             // Guarantee full 14-day RHR coverage
const CLOUD_STATE_KEY = 'dashboard_state_v1';
const CLOUD_STATE_MAX_BYTES = 131072;     // 128 KB cap for personal dashboard state

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Admin-Pin',
  'Content-Type': 'application/json; charset=utf-8',
};

// In-memory JWT & decoded FIT caches per Worker isolate (Personal API JWTs last 24h)
let cachedJwt = null;
let cachedJwtExpiresAt = 0;
const fitMemoryCache = new Map();
const FIT_CACHE_MAX_ITEMS = 120;
const FIT_CACHE_TTL_S = 30 * 24 * 60 * 60; // 30 days (completed run FIT files are immutable)

function fitCacheKey(id) {
  return new Request(`https://fit-cache.garmin-sync.internal/v2/activity/${id}`, { method: 'GET' });
}

async function readCachedFit(id) {
  if (fitMemoryCache.has(id)) {
    return fitMemoryCache.get(id);
  }
  if (typeof caches !== 'undefined' && caches?.default) {
    try {
      const hit = await caches.default.match(fitCacheKey(id));
      if (hit) {
        const parsed = await hit.json();
        if (parsed && Array.isArray(parsed.splits) && Array.isArray(parsed.route)) {
          fitMemoryCache.set(id, parsed);
          return parsed;
        }
      }
    } catch {
      // Ignore cache read error and fall back to Garmin fetch
    }
  }
  return null;
}

function writeCachedFit(id, entry, ctx) {
  if (!id || !entry || !Array.isArray(entry.splits) || entry.splits.length === 0) return;
  if (fitMemoryCache.size >= FIT_CACHE_MAX_ITEMS) {
    const oldestKey = fitMemoryCache.keys().next().value;
    if (oldestKey !== undefined) fitMemoryCache.delete(oldestKey);
  }
  fitMemoryCache.set(id, entry);
  if (typeof caches !== 'undefined' && caches?.default) {
    try {
      const resp = new Response(JSON.stringify(entry), {
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': `public, max-age=${FIT_CACHE_TTL_S}`,
        },
      });
      const putPromise = caches.default.put(fitCacheKey(id), resp).catch(() => {});
      if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(putPromise);
    } catch {
      // Ignore cache write error
    }
  }
}

// Cached pre-plan YTD summary (Jan 1 -> day before PLAN_SYNC_START) so repeat syncs cost 0 calls
const ytdPrePlanCache = new Map();
const YTD_CACHE_TTL_S = 24 * 60 * 60; // 24h (historical pre-plan runs rarely change)

function ytdCacheKey(fromDate, toDate) {
  return new Request(`https://ytd-cache.garmin-sync.internal/v2/preplan/${fromDate}_${toDate}`, { method: 'GET' });
}

function emptyYtdPbs() {
  return {
    longest_run: null,
    fastest_1k: null,
    fastest_3k: null,
    fastest_5k: null,
    fastest_10k: null,
    fastest_hm: null,
    pr_runs: [],
  };
}

function considerYtdPb(pbs, rec) {
  if (!rec || !rec.date || !(rec.distance_km > 0)) return;
  const pace = rec.pace_sec;
  const betterPace = (cur, cand) => !cur || (cand.pace_sec && (!cur.pace_sec || cand.pace_sec < cur.pace_sec));

  if (!pbs.longest_run || rec.distance_km > pbs.longest_run.distance_km) {
    pbs.longest_run = rec;
  }
  if (pace && pace > 150 && pace < 900) {
    if (rec.distance_km >= 0.95 && betterPace(pbs.fastest_1k, rec)) {
      pbs.fastest_1k = { ...rec, est_time_s: Math.round(pace) };
    }
    if (rec.distance_km >= 2.95 && betterPace(pbs.fastest_3k, rec)) {
      pbs.fastest_3k = { ...rec, est_time_s: Math.round(pace * 3) };
    }
    if (rec.distance_km >= 4.90 && betterPace(pbs.fastest_5k, rec)) {
      const timeS = rec.distance_km <= 5.25 && rec.duration_s ? rec.duration_s : Math.round(pace * 5);
      pbs.fastest_5k = { ...rec, est_time_s: timeS };
    }
    if (rec.distance_km >= 9.85 && betterPace(pbs.fastest_10k, rec)) {
      const timeS = rec.distance_km <= 10.4 && rec.duration_s ? rec.duration_s : Math.round(pace * 10);
      pbs.fastest_10k = { ...rec, est_time_s: timeS };
    }
    if (rec.distance_km >= 20.8 && betterPace(pbs.fastest_hm, rec)) {
      const timeS = rec.distance_km <= 21.6 && rec.duration_s ? rec.duration_s : Math.round(pace * 21.0975);
      pbs.fastest_hm = { ...rec, est_time_s: timeS };
    }
  }
  if (rec.is_pr) {
    pbs.pr_runs.push(rec);
  }
}

async function fetchPrePlanYtdSummary(yearStart, prePlanEnd, token, env, ctx) {
  const memKey = `v2_${yearStart}_${prePlanEnd}`;
  if (ytdPrePlanCache.has(memKey)) {
    return { summary: ytdPrePlanCache.get(memKey), cached: true, pages: 0 };
  }
  if (typeof caches !== 'undefined' && caches?.default) {
    try {
      const hit = await caches.default.match(ytdCacheKey(yearStart, prePlanEnd));
      if (hit) {
        const parsed = await hit.json();
        if (parsed && parsed.monthly && parsed.pbs) {
          ytdPrePlanCache.set(memKey, parsed);
          return { summary: parsed, cached: true, pages: 0 };
        }
      }
    } catch {
      // Fall through to live pagination
    }
  }

  const PAGE_SIZE = 50;
  const MAX_PAGES = 8; // Up to 400 pre-plan runs
  const monthly = {};
  const pbs = emptyYtdPbs();
  const seenIds = new Set();
  let pages = 0;

  for (let page = 0; page < MAX_PAGES; page++) {
    const start = page * PAGE_SIZE;
    const res = await garminGet(
      `/activitylist-service/activities/search/activities?start=${start}&limit=${PAGE_SIZE}&startDate=${yearStart}&endDate=${prePlanEnd}&activityType=running`,
      token,
      env
    );
    pages++;
    if (!res.ok) break;
    const batch = unwrapList(res.data, ['activities']);
    if (!batch.length) break;

    for (const a of batch) {
      const id = a?.activityId;
      if (id != null) {
        if (seenIds.has(id)) continue;
        seenIds.add(id);
      }
      const d = extractMytDate(a);
      if (!d || d < yearStart || d > prePlanEnd) continue;
      const distM = Number(a.distance || 0);
      const distKm = distM / 1000;
      if (!Number.isFinite(distKm) || distKm <= 0) continue;
      const durS = Math.round(Number(a.duration || 0));
      const speedMps = Number(a.averageSpeed || (durS > 0 ? distM / durS : 0));
      const paceSec = speedMps > 0 ? Math.round(1000 / speedMps) : null;
      const mk = d.slice(0, 7);
      if (!monthly[mk]) monthly[mk] = { km: 0, runs: 0, duration_s: 0 };
      monthly[mk].km += distKm;
      monthly[mk].runs += 1;
      monthly[mk].duration_s += Number.isFinite(durS) && durS > 0 ? durS : 0;

      considerYtdPb(pbs, {
        date: d,
        name: a.activityName || 'Running',
        distance_km: Number(distKm.toFixed(2)),
        duration_s: durS,
        pace_sec: paceSec,
        avg_hr: a.averageHR ? Math.round(a.averageHR) : null,
        is_pr: Boolean(a.pr),
      });
    }

    if (batch.length < PAGE_SIZE) break;
  }

  // Round monthly km cleanly
  for (const mk of Object.keys(monthly)) {
    monthly[mk].km = Number(monthly[mk].km.toFixed(2));
  }
  pbs.pr_runs = pbs.pr_runs.slice(0, 12);
  const summary = { from: yearStart, to: prePlanEnd, monthly, pbs };

  ytdPrePlanCache.set(memKey, summary);
  if (typeof caches !== 'undefined' && caches?.default) {
    try {
      const resp = new Response(JSON.stringify(summary), {
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': `public, max-age=${YTD_CACHE_TTL_S}`,
        },
      });
      const putPromise = caches.default.put(ytdCacheKey(yearStart, prePlanEnd), resp).catch(() => {});
      if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(putPromise);
    } catch {
      // Ignore cache write error
    }
  }

  return { summary, cached: false, pages };
}

// --- Admin PIN Constant-Time Verification -----------------------------------
async function verifyPin(sent, expected) {
  if (!sent || !expected) return false;
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(sent)),
    crypto.subtle.digest('SHA-256', enc.encode(expected)),
  ]);
  const ua = new Uint8Array(a);
  const ub = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < ua.length; i++) diff |= ua[i] ^ ub[i];
  return diff === 0;
}

// --- Timezone Helpers (MYT / UTC+8) -----------------------------------------
function getMytDateObj(ms = Date.now()) {
  return new Date(ms + MYT_OFFSET_MS);
}

function formatDate(d) {
  return d.toISOString().slice(0, 10);
}

function addDays(dateObj, days) {
  return new Date(dateObj.getTime() + days * 24 * 60 * 60 * 1000);
}

function extractMytDate(activity) {
  if (activity?.startTimeLocal && typeof activity.startTimeLocal === 'string') {
    return activity.startTimeLocal.slice(0, 10);
  }
  if (activity?.startTimeGMT) {
    const parsed = Date.parse(String(activity.startTimeGMT).replace(' ', 'T') + 'Z');
    if (!Number.isNaN(parsed)) return formatDate(getMytDateObj(parsed));
  }
  return null;
}

function numOrNull(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

// Unwraps either a direct number or Garmin v2's `{ value: N }` wrapper object
function numVal(v) {
  if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
    return numOrNull(v.value);
  }
  return numOrNull(v);
}

// --- Personal API Auth (ApiKey -> 24h Plain-Text JWT) -----------------------
function readApiKey(env) {
  const key =
    env.GARMIN_PERSONAL_API_KEY ||
    env.GARMIN_API_KEY ||
    env.GARMIN_TOKEN ||
    env.GARMIN_ACCESS_TOKEN;
  return key ? String(key).trim() : null;
}

async function getBearerToken(env, forceRefresh = false) {
  const apiKey = readApiKey(env);
  if (!apiKey) {
    return {
      ok: false,
      status: 0,
      error: 'Missing GARMIN_API_KEY (or GARMIN_PERSONAL_API_KEY) secret in Worker Settings.',
    };
  }

  if (apiKey.startsWith('eyJ')) {
    return { ok: true, status: 200, token: apiKey, mode: 'direct_jwt' };
  }

  if (!forceRefresh && cachedJwt && Date.now() < cachedJwtExpiresAt) {
    return { ok: true, status: 200, token: cachedJwt, mode: 'cached_jwt' };
  }

  try {
    const res = await fetch(`${GARMIN_API_BASE}${TOKEN_PATH}`, {
      method: 'POST',
      headers: {
        Authorization: `ApiKey ${apiKey}`,
        Accept: 'text/plain, application/json',
      },
    });

    const rawText = (await res.text()).trim();
    if (!res.ok || !rawText) {
      return {
        ok: false,
        status: res.status,
        error: `Garmin Personal API token exchange failed (HTTP ${res.status}).`,
      };
    }

    let jwt = rawText.replace(/^"|"$/g, '');
    if (rawText.startsWith('{')) {
      try {
        const parsed = JSON.parse(rawText);
        jwt = parsed.token || parsed.access_token || parsed.jwt || jwt;
      } catch {
        // Keep plain-text token
      }
    }

    cachedJwt = jwt;
    cachedJwtExpiresAt = Date.now() + 20 * 60 * 60 * 1000;
    return { ok: true, status: res.status, token: jwt, mode: 'exchanged_jwt' };
  } catch (err) {
    return { ok: false, status: 0, error: `Token exchange network error: ${String(err)}` };
  }
}

async function garminGet(path, token, env, allowRetry = true) {
  const url = `${GARMIN_API_BASE}${path}`;
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    });

    if (res.status === 401 && allowRetry && env) {
      const refreshed = await getBearerToken(env, true);
      if (refreshed.ok) return garminGet(path, refreshed.token, env, false);
    }

    if (res.status === 204) return { ok: true, status: 204, data: null };

    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
    return { ok: res.ok, status: res.status, data };
  } catch (err) {
    return { ok: false, status: 0, data: null, error: String(err) };
  }
}

async function garminGetBytes(path, token, env, allowRetry = true) {
  const url = `${GARMIN_API_BASE}${path}`;
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/octet-stream, application/zip, */*',
      },
    });

    if (res.status === 401 && allowRetry && env) {
      const refreshed = await getBearerToken(env, true);
      if (refreshed.ok) return garminGetBytes(path, refreshed.token, env, false);
    }

    if (!res.ok) return { ok: false, status: res.status, bytes: null };
    const buf = await res.arrayBuffer();
    return { ok: true, status: res.status, bytes: new Uint8Array(buf) };
  } catch (err) {
    return { ok: false, status: 0, bytes: null, error: String(err) };
  }
}

function unwrapList(payload, keys = []) {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  for (const k of keys) {
    if (Array.isArray(payload[k])) return payload[k];
  }
  if (Array.isArray(payload.data)) return payload.data;
  if (Array.isArray(payload.results)) return payload.results;
  if (typeof payload === 'object') return [payload];
  return [];
}

// --- Zero-Dependency ZIP + FIT Lap (Message 19) Decoder ---------------------
function isFitHeader(u8, offset = 0) {
  return (
    u8 &&
    u8.length >= offset + 12 &&
    u8[offset + 8] === 0x2e && // '.'
    u8[offset + 9] === 0x46 && // 'F'
    u8[offset + 10] === 0x49 && // 'I'
    u8[offset + 11] === 0x54    // 'T'
  );
}

async function inflateRaw(compressedBytes) {
  const stream = new Response(compressedBytes).body.pipeThrough(
    new DecompressionStream('deflate-raw')
  );
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function extractFitBytes(u8) {
  if (!u8 || u8.length < 12) return null;
  if (isFitHeader(u8, 0)) return u8;

  // Check for ZIP magic (PK\x03\x04)
  if (!(u8[0] === 0x50 && u8[1] === 0x4b && u8[2] === 0x03 && u8[3] === 0x04)) {
    return null;
  }

  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);

  // Locate End of Central Directory (0x06054b50) to handle data descriptors safely
  let eocd = -1;
  const minPos = Math.max(0, u8.length - 65557);
  for (let i = u8.length - 22; i >= minPos; i--) {
    if (dv.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }

  let entry = null;
  if (eocd >= 0) {
    const cdCount = dv.getUint16(eocd + 10, true);
    const cdOffset = dv.getUint32(eocd + 16, true);
    const decoder = new TextDecoder();
    let p = cdOffset;

    for (let i = 0; i < cdCount && p + 46 <= u8.length; i++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true);
      const compSize = dv.getUint32(p + 20, true);
      const nameLen = dv.getUint16(p + 28, true);
      const extraLen = dv.getUint16(p + 30, true);
      const commentLen = dv.getUint16(p + 32, true);
      const localOff = dv.getUint32(p + 42, true);
      const name = decoder.decode(u8.subarray(p + 46, p + 46 + nameLen));
      p += 46 + nameLen + extraLen + commentLen;

      if (name.toLowerCase().endsWith('.fit')) {
        entry = { method, compSize, localOff };
        break;
      }
      if (!entry && !name.endsWith('/')) {
        entry = { method, compSize, localOff };
      }
    }
  } else {
    // Fallback to first Local File Header
    const method = dv.getUint16(8, true);
    const compSize = dv.getUint32(18, true);
    if (compSize > 0) entry = { method, compSize, localOff: 0 };
  }

  if (!entry || entry.localOff + 30 > u8.length) return null;
  if (dv.getUint32(entry.localOff, true) !== 0x04034b50) return null;

  const lNameLen = dv.getUint16(entry.localOff + 26, true);
  const lExtraLen = dv.getUint16(entry.localOff + 28, true);
  const dataStart = entry.localOff + 30 + lNameLen + lExtraLen;
  if (dataStart + entry.compSize > u8.length) return null;

  const compBytes = u8.subarray(dataStart, dataStart + entry.compSize);
  if (entry.method === 0) return compBytes;
  if (entry.method === 8) return await inflateRaw(compBytes);
  return null;
}

function readFitUint(dv, u8, pos, size, le) {
  if (size === 1) {
    const v = u8[pos];
    return v === 0xff ? null : v;
  }
  if (size === 2) {
    const v = dv.getUint16(pos, le);
    return v === 0xffff ? null : v;
  }
  if (size === 4) {
    const v = dv.getUint32(pos, le);
    return v === 0xffffffff ? null : v;
  }
  return null;
}

function readFitSint32(dv, pos, le) {
  const v = dv.getInt32(pos, le);
  return v === 0x7fffffff ? null : v;
}

const FIT_SEMICIRCLE_TO_DEG = 180 / 2147483648;

function downsampleRoute(pts, maxPts = 140) {
  if (!Array.isArray(pts) || pts.length === 0) return [];
  if (pts.length <= maxPts) return pts;
  const out = [];
  const step = (pts.length - 1) / (maxPts - 1);
  for (let i = 0; i < maxPts; i++) {
    out.push(pts[Math.round(i * step)]);
  }
  return out;
}

function normalizeCadence(raw) {
  const n = numOrNull(raw);
  if (!n || n <= 0) return null;
  return n < 110 ? Math.round(n * 2) : Math.round(n);
}

function parseFitActivity(fitBytes) {
  if (!isFitHeader(fitBytes, 0)) return { splits: [], route: [] };
  const dv = new DataView(fitBytes.buffer, fitBytes.byteOffset, fitBytes.byteLength);
  const rawLaps = [];
  const rawPoints = [];
  let fileStart = 0;

  while (isFitHeader(fitBytes, fileStart)) {
    const headerSize = fitBytes[fileStart];
    if (headerSize < 12 || fileStart + headerSize > fitBytes.length) break;

    const dataSize = dv.getUint32(fileStart + 4, true);
    const dataEnd = Math.min(fitBytes.length, fileStart + headerSize + dataSize);
    let pos = fileStart + headerSize;
    const defs = new Map();

    while (pos < dataEnd) {
      const hdr = fitBytes[pos++];
      const isCompressedTs = (hdr & 0x80) !== 0;
      const isDef = !isCompressedTs && (hdr & 0x40) !== 0;

      if (isDef) {
        if (pos + 5 > dataEnd) break;
        const hasDev = (hdr & 0x20) !== 0;
        const localType = hdr & 0x0f;
        pos++; // reserved
        const le = fitBytes[pos++] === 0;
        const globalMsgNum = dv.getUint16(pos, le);
        pos += 2;
        const numFields = fitBytes[pos++];
        if (pos + numFields * 3 > dataEnd) break;

        const fields = [];
        let totalSize = 0;
        for (let i = 0; i < numFields; i++) {
          const id = fitBytes[pos++];
          const size = fitBytes[pos++];
          const baseType = fitBytes[pos++] & 0x1f;
          fields.push({ id, size, baseType });
          totalSize += size;
        }

        let devSize = 0;
        if (hasDev) {
          if (pos >= dataEnd) break;
          const numDev = fitBytes[pos++];
          if (pos + numDev * 3 > dataEnd) break;
          for (let i = 0; i < numDev; i++) {
            pos++; // field num
            devSize += fitBytes[pos++];
            pos++; // dev data index
          }
        }

        defs.set(localType, { globalMsgNum, le, fields, totalSize, devSize });
      } else {
        const localType = isCompressedTs ? (hdr >> 5) & 0x03 : hdr & 0x0f;
        const def = defs.get(localType);
        if (!def || pos + def.totalSize + def.devSize > dataEnd) break;

        if (def.globalMsgNum === 19) {
          // FIT Global Message 19 = Lap
          const lap = {};
          let fp = pos;
          for (const f of def.fields) {
            if (
              f.id === 7 ||   // total_elapsed_time (ms)
              f.id === 8 ||   // total_timer_time (ms)
              f.id === 9 ||   // total_distance (cm)
              f.id === 13 ||  // avg_speed (mm/s)
              f.id === 15 ||  // avg_heart_rate (bpm)
              f.id === 16 ||  // max_heart_rate (bpm)
              f.id === 17 ||  // avg_cadence (strides/min)
              f.id === 21 ||  // total_ascent (m)
              f.id === 22 ||  // total_descent (m)
              f.id === 110    // enhanced_avg_speed (mm/s)
            ) {
              const val = readFitUint(dv, fitBytes, fp, f.size, def.le);
              if (val !== null) lap[f.id] = val;
            }
            fp += f.size;
          }
          rawLaps.push(lap);
        } else if (def.globalMsgNum === 20) {
          // FIT Global Message 20 = Record (GPS lat/lon + HR)
          let lat = null;
          let lon = null;
          let hr = null;
          let fp = pos;
          for (const f of def.fields) {
            if (f.id === 0 && f.size === 4) {
              lat = readFitSint32(dv, fp, def.le);
            } else if (f.id === 1 && f.size === 4) {
              lon = readFitSint32(dv, fp, def.le);
            } else if (f.id === 3 && f.size === 1) {
              hr = readFitUint(dv, fitBytes, fp, 1, def.le);
            }
            fp += f.size;
          }
          if (lat !== null && lon !== null) {
            const degLat = Number((lat * FIT_SEMICIRCLE_TO_DEG).toFixed(5));
            const degLon = Number((lon * FIT_SEMICIRCLE_TO_DEG).toFixed(5));
            if (Math.abs(degLat) <= 90 && Math.abs(degLon) <= 180 && (degLat !== 0 || degLon !== 0)) {
              rawPoints.push([degLat, degLon, hr && hr > 30 ? hr : null]);
            }
          }
        }

        pos += def.totalSize + def.devSize;
      }
    }

    fileStart = fileStart + headerSize + dataSize + 2; // advance past 2-byte CRC
  }

  const splits = rawLaps
    .filter((l) => (l[9] || 0) > 0 && ((l[8] || l[7]) || 0) > 0)
    .map((l, idx) => {
      const distM = l[9] / 100;
      const durS = (l[8] ?? l[7]) / 1000;
      const speedMps =
        l[110] != null
          ? l[110] / 1000
          : l[13] != null
            ? l[13] / 1000
            : durS > 0
              ? distM / durS
              : 0;
      const paceSec = speedMps > 0 ? Math.round(1000 / speedMps) : null;

      return {
        km: idx + 1,
        distance_km: Number((distM / 1000).toFixed(2)),
        duration_s: Math.round(durS),
        pace_sec: paceSec,
        avg_hr: l[15] != null ? Math.round(l[15]) : null,
        max_hr: l[16] != null ? Math.round(l[16]) : null,
        cadence: normalizeCadence(l[17]),
        elev_gain: l[21] != null ? Math.round(l[21]) : 0,
        elev_loss: l[22] != null ? Math.round(l[22]) : 0,
        _distM: distM,
        _speedMps: speedMps,
      };
    });

  return { splits, route: downsampleRoute(rawPoints, 140) };
}

function computeCardiacDrift(splits) {
  // Exclude tiny tail laps (< 300m) so a short final cooldown lap doesn't skew half 2
  const valid = splits.filter(
    (s) => s._distM >= 300 && s.duration_s > 0 && s.avg_hr && s._speedMps > 0
  );
  if (valid.length < 2) return null;

  const mid = Math.floor(valid.length / 2);
  const firstHalf = valid.slice(0, mid);
  const secondHalf = valid.slice(valid.length - mid);

  const calcEF = (group) => {
    let totalDur = 0;
    let weightedSpeed = 0;
    let weightedHr = 0;
    for (const lap of group) {
      totalDur += lap.duration_s;
      weightedSpeed += lap._speedMps * lap.duration_s;
      weightedHr += lap.avg_hr * lap.duration_s;
    }
    if (totalDur <= 0 || weightedHr <= 0) return null;
    const avgSpeedMpm = (weightedSpeed / totalDur) * 60;
    const avgHr = weightedHr / totalDur;
    return avgSpeedMpm / avgHr;
  };

  const ef1 = calcEF(firstHalf);
  const ef2 = calcEF(secondHalf);
  if (!ef1 || !ef2 || ef1 <= 0) return null;
  return Number((((ef1 - ef2) / ef1) * 100).toFixed(1));
}

function extractHrZonesFromActivity(a) {
  const secs = [
    numOrNull(a?.hrTimeInZone_1) ?? 0,
    numOrNull(a?.hrTimeInZone_2) ?? 0,
    numOrNull(a?.hrTimeInZone_3) ?? 0,
    numOrNull(a?.hrTimeInZone_4) ?? 0,
    numOrNull(a?.hrTimeInZone_5) ?? 0,
  ];
  const totalSec = secs.reduce((acc, s) => acc + s, 0);
  if (totalSec <= 0) return null;
  return secs.map((sec, i) => ({
    zone: i + 1,
    seconds: Math.round(sec),
    pct: Math.round((sec / totalSec) * 100),
    low_bpm: null,
  }));
}

// --- Cross-Device Cloud State Sanitizer (Cloudflare KV: RUNTRACK_KV) --------
function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function sanitizeCloudState(raw) {
  if (!isPlainObject(raw)) return null;
  const out = { version: 1 };

  const ts = Number(raw.updatedAt);
  out.updatedAt = Number.isFinite(ts) && ts > 0 ? Math.round(ts) : Date.now();

  if (typeof raw.autoMaxHr === 'boolean') out.autoMaxHr = raw.autoMaxHr;

  if (raw.manualMaxHr === null) {
    out.manualMaxHr = null;
  } else {
    const mx = numOrNull(raw.manualMaxHr);
    if (mx !== null && mx >= 140 && mx <= 230) out.manualMaxHr = Math.round(mx);
  }

  if (raw.manualRhr === null) {
    out.manualRhr = null;
  } else {
    const rh = numOrNull(raw.manualRhr);
    if (rh !== null && rh >= 30 && rh <= 110) out.manualRhr = Math.round(rh);
  }

  if (Array.isArray(raw.shoes)) {
    out.shoes = raw.shoes
      .filter((s) => isPlainObject(s) && typeof s.id === 'string' && s.id.trim())
      .slice(0, 30)
      .map((s) => {
        const clean = {
          id: String(s.id).slice(0, 64),
          name: String(s.name || 'Running Shoe').slice(0, 80),
          retired: Boolean(s.retired),
        };
        if (typeof s.short === 'string' && s.short.trim()) clean.short = s.short.slice(0, 40);
        const baseKm = numOrNull(s.baseKm);
        if (baseKm !== null && baseKm >= 0) clean.baseKm = Number(baseKm.toFixed(1));
        if (typeof s.tag === 'string' && s.tag.trim()) clean.tag = s.tag.slice(0, 40);
        if (typeof s.isDefault === 'boolean') clean.isDefault = s.isDefault;
        if (s.brand != null) clean.brand = String(s.brand).slice(0, 48);
        if (s.model != null) clean.model = String(s.model).slice(0, 64);
        const maxKm = numOrNull(s.maxKm);
        if (maxKm !== null && maxKm > 0) clean.maxKm = Math.round(maxKm);
        const initKm = numOrNull(s.initialKm);
        if (initKm !== null && initKm >= 0) clean.initialKm = Number(initKm.toFixed(1));
        if (typeof s.color === 'string') clean.color = s.color.slice(0, 24);
        if (typeof s.notes === 'string') clean.notes = s.notes.slice(0, 240);
        if (typeof s.addedDate === 'string') clean.addedDate = s.addedDate.slice(0, 16);
        return clean;
      });
  }

  if (isPlainObject(raw.runShoes)) {
    const map = {};
    for (const [k, v] of Object.entries(raw.runShoes)) {
      if (typeof k === 'string' && typeof v === 'string' && k.length <= 80 && v.length <= 64) {
        map[k] = v;
      }
    }
    out.runShoes = map;
  }

  if (isPlainObject(raw.runNotes)) {
    const map = {};
    for (const [k, v] of Object.entries(raw.runNotes)) {
      if (typeof k === 'string' && typeof v === 'string' && k.length <= 80) {
        const trimmed = v.slice(0, 2000);
        if (trimmed) map[k] = trimmed;
      }
    }
    out.runNotes = map;
  }

  if (isPlainObject(raw.prOverrides)) {
    const map = {};
    for (const [k, v] of Object.entries(raw.prOverrides)) {
      if (typeof k === 'string' && k.length <= 80) map[k] = Boolean(v);
    }
    out.prOverrides = map;
  }

  if (isPlainObject(raw.planOverrides)) {
    const map = {};
    for (const [k, v] of Object.entries(raw.planOverrides)) {
      if (typeof k === 'string' && k.length <= 8 && Array.isArray(v)) {
        map[k] = v
          .filter((r) => Array.isArray(r) && typeof r[0] === 'string' && Number(r[2]) > 0)
          .slice(0, 14)
          .map(([d, day, km]) => [String(d).slice(0, 10), String(day || '').slice(0, 8), Number(Number(km).toFixed(1))]);
      }
    }
    out.planOverrides = map;
  }

  if (isPlainObject(raw.sickDays)) {
    out.sickDays = raw.sickDays;
  }

  if (raw.activeBlock === null || isPlainObject(raw.activeBlock)) {
    out.activeBlock = raw.activeBlock;
  }

  if (Array.isArray(raw.blockArchives)) {
    out.blockArchives = raw.blockArchives.slice(0, 25);
  }

  if (isPlainObject(raw.pbOverrides)) {
    const pbMap = {};
    const validKeys = new Set(['fastest_5k', 'fastest_10k', 'fastest_hm', 'fastest_fm']);
    for (const [yr, entries] of Object.entries(raw.pbOverrides)) {
      if (!/^\d{4}$/.test(yr) || !isPlainObject(entries)) continue;
      const cleanYr = {};
      for (const [pk, pv] of Object.entries(entries)) {
        if (!validKeys.has(pk) || !isPlainObject(pv)) continue;
        const sec = Number(pv.est_time_s || pv.duration_s);
        if (!Number.isFinite(sec) || sec <= 0 || sec > 43200) continue;
        cleanYr[pk] = {
          est_time_s: Math.round(sec),
          duration_s: Math.round(sec),
          pace_sec: Number.isFinite(Number(pv.pace_sec)) ? Math.round(Number(pv.pace_sec)) : null,
          distance_km: Number.isFinite(Number(pv.distance_km)) ? Number(Number(pv.distance_km).toFixed(2)) : null,
          is_pr: Boolean(pv.is_pr),
          date: typeof pv.date === 'string' ? pv.date.slice(0, 10) : '',
          name: typeof pv.name === 'string' ? pv.name.slice(0, 60) : 'Official Chip Time',
        };
      }
      if (Object.keys(cleanYr).length) pbMap[yr] = cleanYr;
    }
    out.pbOverrides = pbMap;
  }

  return out;
}

async function readCloudState(env) {
  if (!env || !env.RUNTRACK_KV) return null;
  try {
    const saved = await env.RUNTRACK_KV.get(CLOUD_STATE_KEY, 'json');
    return isPlainObject(saved) ? saved : null;
  } catch {
    return null;
  }
}

// --- Main Worker Handler ----------------------------------------------------
export default {
  async fetch(request, env, ctx) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);

    // Admin Settings Passphrase Verification
    if (url.pathname === '/verify-admin' && request.method === 'POST') {
      const sentPin = (request.headers.get('X-Admin-Pin') || '').trim();
      const validPin = (env.ADMIN_PIN || '').trim();
      if (!validPin) {
        return new Response(
          JSON.stringify({ ok: false, error: 'ADMIN_PIN secret is not configured in Cloudflare.' }),
          { status: 500, headers: CORS_HEADERS }
        );
      }
      const ok = await verifyPin(sentPin, validPin);
      return new Response(JSON.stringify({ ok }), {
        status: ok ? 200 : 403,
        headers: CORS_HEADERS,
      });
    }

    // Cross-Device Cloud Sync State (GET /state)
    if (url.pathname === '/state' && request.method === 'GET') {
      const enabled = Boolean(env && env.RUNTRACK_KV);
      const state = enabled ? await readCloudState(env) : null;
      return new Response(
        JSON.stringify({ ok: true, enabled, state }),
        { status: 200, headers: CORS_HEADERS }
      );
    }

    // Cross-Device Cloud Sync Save (POST /state — protected by X-Admin-Pin)
    if (url.pathname === '/state' && request.method === 'POST') {
      const sentPin = (request.headers.get('X-Admin-Pin') || '').trim();
      const validPin = (env.ADMIN_PIN || '').trim();
      if (!validPin) {
        return new Response(
          JSON.stringify({ ok: false, error: 'ADMIN_PIN secret is not configured in Cloudflare.' }),
          { status: 500, headers: CORS_HEADERS }
        );
      }
      const ok = await verifyPin(sentPin, validPin);
      if (!ok) {
        return new Response(
          JSON.stringify({ ok: false, error: 'Invalid Admin PIN.' }),
          { status: 403, headers: CORS_HEADERS }
        );
      }
      if (!env.RUNTRACK_KV) {
        return new Response(
          JSON.stringify({
            ok: false,
            enabled: false,
            error: 'RUNTRACK_KV namespace is not bound yet in Cloudflare Worker settings.',
          }),
          { status: 503, headers: CORS_HEADERS }
        );
      }

      const rawText = await request.text();
      if (rawText.length > CLOUD_STATE_MAX_BYTES) {
        return new Response(
          JSON.stringify({ ok: false, error: 'Cloud state payload exceeds 128 KB limit.' }),
          { status: 413, headers: CORS_HEADERS }
        );
      }

      let body = null;
      try {
        body = rawText ? JSON.parse(rawText) : null;
      } catch {
        body = null;
      }
      const src = isPlainObject(body?.state) ? body.state : body;
      const clean = sanitizeCloudState(src);
      if (!clean) {
        return new Response(
          JSON.stringify({ ok: false, error: 'Invalid cloud state JSON body.' }),
          { status: 400, headers: CORS_HEADERS }
        );
      }

      const force = Boolean(body && body.force);
      if (!force) {
        const existing = await readCloudState(env);
        if (existing && Number(existing.updatedAt || 0) > clean.updatedAt) {
          return new Response(
            JSON.stringify({
              ok: false,
              conflict: true,
              enabled: true,
              updatedAt: existing.updatedAt,
              state: existing,
            }),
            { status: 409, headers: CORS_HEADERS }
          );
        }
      }

      await env.RUNTRACK_KV.put(CLOUD_STATE_KEY, JSON.stringify(clean));
      return new Response(
        JSON.stringify({ ok: true, enabled: true, updatedAt: clean.updatedAt, state: clean }),
        { status: 200, headers: CORS_HEADERS }
      );
    }

    const debugMode = url.searchParams.get('debug') === '1';

    const auth = await getBearerToken(env);
    if (!auth.ok) {
      return new Response(
        JSON.stringify({ ok: false, error: auth.error, token_status: auth.status }),
        { status: 500, headers: CORS_HEADERS }
      );
    }
    const token = auth.token;

    const nowMyt = getMytDateObj();
    const today = formatDate(nowMyt);
    const yesterday = formatDate(addDays(nowMyt, -1));
    const rolling28Start = formatDate(addDays(nowMyt, -28));
    const shortStart = rolling28Start > PLAN_SYNC_START ? rolling28Start : PLAN_SYNC_START;
    const rolling60Start = formatDate(addDays(nowMyt, -60));
    const vo2Start = rolling60Start > PLAN_SYNC_START ? rolling60Start : PLAN_SYNC_START;
    const currentYear = Number(today.slice(0, 4));
    const yearStart = `${currentYear}-01-01`;
    const prePlanEnd = formatDate(addDays(new Date(`${PLAN_SYNC_START}T00:00:00Z`), -1));
    const needPrePlanYtd = yearStart < PLAN_SYNC_START;
    const cloudSyncEnabled = Boolean(env && env.RUNTRACK_KV);

    // 1. Core Personal API calls in parallel (10 core + cached pre-plan YTD + optional KV state)
    //    Use rolling 28-day shortStart for dailysummaries/bodyBattery/sleep/HRV and 60-day vo2Start for VO2max
    const [
      actRes,
      sumV2Res,
      sumTodayRes,
      sumYestRes,
      bbRes,
      hrvRes,
      sleepRangeRes,
      sleepTodayRes,
      hrTodayRes,
      vo2Res,
      prePlanYtdRes,
      cloudState,
    ] = await Promise.all([
      garminGet(
        `/activitylist-service/activities/search/activities?start=0&limit=200&startDate=${PLAN_SYNC_START}&endDate=${today}&activityType=running`,
        token,
        env
      ),
      garminGet(
        `/usersummary-service/v2/dailysummaries?startDate=${shortStart}&endDate=${today}`,
        token,
        env
      ),
      garminGet(`/usersummary-service/usersummary/daily?calendarDate=${today}`, token, env),
      garminGet(`/usersummary-service/usersummary/daily?calendarDate=${yesterday}`, token, env),
      garminGet(
        `/wellness-service/wellness/bodyBattery/reports/daily?startDate=${shortStart}&endDate=${today}`,
        token,
        env
      ),
      garminGet(`/hrv-service/hrv/daily/${shortStart}/${today}`, token, env),
      garminGet(
        `/sleep-service/sleep/dailySleepSummariesByDate?startDate=${shortStart}&endDate=${today}`,
        token,
        env
      ),
      garminGet(`/sleep-service/sleep/dailySleep?date=${today}`, token, env),
      garminGet(`/wellness-service/wellness/dailyHeartRate?date=${today}`, token, env),
      garminGet(`/metrics-service/metrics/maxmet/daily/${vo2Start}/${today}`, token, env),
      needPrePlanYtd
        ? fetchPrePlanYtdSummary(yearStart, prePlanEnd, token, env, ctx)
        : Promise.resolve({ summary: { from: yearStart, to: prePlanEnd, monthly: {} }, cached: true, pages: 0 }),
      cloudSyncEnabled ? readCloudState(env) : Promise.resolve(null),
    ]);

    // 2. Cache-first .FIT lap decode (checks isolate + Cloudflare edge cache for all runs;
    //    downloads up to SPLIT_FETCH_LIMIT uncached runs per request)
    const rawActivities = unwrapList(actRes.data, ['activities']);
    const detailById = new Map();
    const uncachedIds = [];
    let fitCacheHits = 0;

    const cacheChecks = await Promise.all(
      rawActivities.map(async (act) => {
        const id = act?.activityId;
        if (!id) return { id: null, hit: null };
        const hit = await readCachedFit(id);
        return { id, hit };
      })
    );

    for (const { id, hit } of cacheChecks) {
      if (!id) continue;
      if (hit) {
        fitCacheHits++;
        detailById.set(id, {
          id,
          status: 200,
          cached: true,
          splits: hit.splits,
          drift: hit.drift,
          route: Array.isArray(hit.route) ? hit.route : [],
        });
      } else {
        uncachedIds.push(id);
      }
    }

    const downloadIds = uncachedIds.slice(0, SPLIT_FETCH_LIMIT);
    const fitDownloads = await Promise.all(
      downloadIds.map(async (id) => {
        const fileRes = await garminGetBytes(
          `/download-service/files/activity/${id}`,
          token,
          env
        );
        if (!fileRes.ok || !fileRes.bytes) {
          return { id, status: fileRes.status, cached: false, splits: [], drift: null, route: [] };
        }

        try {
          const fitBytes = await extractFitBytes(fileRes.bytes);
          const parsed = fitBytes ? parseFitActivity(fitBytes) : { splits: [], route: [] };
          const drift = computeCardiacDrift(parsed.splits);
          const cleanSplits = parsed.splits.map(({ _distM, _speedMps, ...rest }) => rest);
          const route = Array.isArray(parsed.route) ? parsed.route : [];
          if (cleanSplits.length > 0) {
            writeCachedFit(id, { splits: cleanSplits, drift, route }, ctx);
          }
          return { id, status: fileRes.status, cached: false, splits: cleanSplits, drift, route };
        } catch {
          return { id, status: fileRes.status, cached: false, splits: [], drift: null, route: [] };
        }
      })
    );

    for (const d of fitDownloads) {
      detailById.set(d.id, d);
    }
    const latestFit = rawActivities[0]?.activityId
      ? detailById.get(rawActivities[0].activityId) || null
      : null;

    // 3. Normalize running activities
    const runs = rawActivities
      .map((a) => {
        const distM = Number(a.distance || 0);
        const durS = Number(a.duration || 0);
        const movingS = Number(a.movingDuration || durS);
        const speedMps = Number(a.averageSpeed || (durS > 0 ? distM / durS : 0));
        const paceSec = speedMps > 0 ? Math.round(1000 / speedMps) : null;
        const avgHr = a.averageHR ? Math.round(a.averageHR) : null;
        const maxHr = a.maxHR ? Math.round(a.maxHR) : null;
        const detail = detailById.get(a.activityId);
        const ef = speedMps > 0 && avgHr ? Number(((speedMps * 60) / avgHr).toFixed(3)) : null;

        return {
          id: a.activityId,
          date: extractMytDate(a),
          start_time_local: a.startTimeLocal || null,
          name: a.activityName || 'Running',
          type: a.activityType?.typeKey || 'running',
          distance_km: Number((distM / 1000).toFixed(2)),
          duration_s: Math.round(durS),
          moving_duration_s: Math.round(movingS),
          pace_sec: paceSec,
          avg_hr: avgHr,
          max_hr: maxHr,
          cadence: normalizeCadence(a.averageRunningCadenceInStepsPerMinute),
          stride_length_cm: a.avgStrideLength ? Number(Number(a.avgStrideLength).toFixed(1)) : null,
          ground_contact_ms: a.avgGroundContactTime
            ? Number(Number(a.avgGroundContactTime).toFixed(1))
            : null,
          vertical_ratio_pct: a.avgVerticalRatio
            ? Number(Number(a.avgVerticalRatio).toFixed(2))
            : null,
          elevation_gain_m: a.elevationGain != null ? Math.round(a.elevationGain) : 0,
          calories: a.calories ? Math.round(a.calories) : null,
          vo2max: numOrNull(a.vO2MaxValue),
          is_pr: Boolean(a.pr),
          efficiency_factor: ef,
          cardiac_drift_pct:
            detail?.drift ??
            (a.aerobicDecoupling != null ? Number(Number(a.aerobicDecoupling).toFixed(1)) : null),
          splits: detail?.splits || [],
          route: detail?.route || [],
          hr_zones: extractHrZonesFromActivity(a),
        };
      })
      .filter((r) => r.date && r.distance_km > 0);

    // 4. Normalize & merge daily recovery
    const recoveryMap = new Map();
    const ensureDay = (date) => {
      if (!recoveryMap.has(date)) {
        recoveryMap.set(date, {
          date,
          resting_hr: null,
          resting_hr_avg_7d: null,
          body_battery_wake: null,
          body_battery_high: null,
          body_battery_low: null,
          body_battery_charged: null,
          body_battery_drained: null,
          stress_avg: null,
          steps: null,
          worn_min: null,
          sleep_score: null,
          sleep_min: null,
          deep_min: null,
          light_min: null,
          rem_min: null,
          awake_min: null,
          hrv: null,
          hrv_weekly_avg: null,
          hrv_status: null,
          hrv_baseline_low: null,
          hrv_baseline_high: null,
          partial_wear: false,
        });
      }
      return recoveryMap.get(date);
    };

    const mergeSummaryRow = (s) => {
      if (!s || typeof s !== 'object') return;
      const date = s.calendarDate || s.summaryDate || s.date;
      if (!date || typeof date !== 'string') return;
      const rec = ensureDay(date.slice(0, 10));

      // Supports both v1 flat fields and v2 nested objects (heartRate.restingValue, etc.)
      const rhr =
        numVal(s.restingHeartRate) ??
        numVal(s.heartRate?.restingValue) ??
        numVal(s.heartRate?.resting) ??
        numVal(s.heartRate?.restingHeartRate) ??
        numVal(s.heartRate?.restingBpm) ??
        numVal(s.restingHr) ??
        numVal(s.rhr);
      if (rhr && rhr > 25 && rhr <= 120) rec.resting_hr = Math.round(rhr);

      const rhr7 =
        numVal(s.lastSevenDaysAvgRestingHeartRate) ??
        numVal(s.heartRate?.lastSevenDaysAvgRestingHeartRate) ??
        numVal(s.heartRate?.sevenDayAvgResting) ??
        numVal(s.heartRate?.sevenDayAvgRestingValue);
      if (rhr7 && rhr7 > 25 && rhr7 <= 120) rec.resting_hr_avg_7d = Math.round(rhr7);

      const bbWake =
        numVal(s.bodyBatteryAtWakeTime) ??
        numVal(s.bodyBattery?.atWake) ??
        numVal(s.bodyBattery?.wakeValue) ??
        numVal(s.bodyBatteryMostRecentValue) ??
        numVal(s.bodyBattery?.mostRecent) ??
        numVal(s.bodyBattery?.mostRecentValue);
      if (bbWake != null) rec.body_battery_wake = Math.round(bbWake);

      const bbHigh =
        numVal(s.bodyBatteryHighestValue) ??
        numVal(s.bodyBattery?.maxValue) ??
        numVal(s.bodyBattery?.highest) ??
        numVal(s.bodyBattery?.highestValue);
      if (bbHigh != null) rec.body_battery_high = Math.round(bbHigh);

      const bbLow =
        numVal(s.bodyBatteryLowestValue) ??
        numVal(s.bodyBattery?.minValue) ??
        numVal(s.bodyBattery?.lowest) ??
        numVal(s.bodyBattery?.lowestValue);
      if (bbLow != null) rec.body_battery_low = Math.round(bbLow);

      const bbCharged =
        numVal(s.bodyBatteryChargedValue) ??
        numVal(s.bodyBattery?.chargedValue) ??
        numVal(s.bodyBattery?.charged) ??
        numVal(s.bodyBatteryDuringSleep);
      if (bbCharged != null) rec.body_battery_charged = Math.round(bbCharged);

      const bbDrained =
        numVal(s.bodyBatteryDrainedValue) ??
        numVal(s.bodyBattery?.drainedValue) ??
        numVal(s.bodyBattery?.drained);
      if (bbDrained != null) rec.body_battery_drained = Math.round(bbDrained);

      const stressAvg =
        numVal(s.averageStressLevel) ??
        numVal(s.stress?.avgLevel) ??
        numVal(s.stress?.averageLevel) ??
        numVal(s.stress?.averageStressLevel) ??
        numVal(s.stress?.overallStressLevel);
      if (stressAvg && stressAvg > 0) rec.stress_avg = Math.round(stressAvg);

      const steps =
        numVal(s.totalSteps) ??
        numVal(s.movement?.steps) ??
        numVal(s.steps);
      if (steps != null) rec.steps = Math.round(steps);

      const sleepSec =
        numVal(s.sleepingSeconds) ?? numVal(s.sleep?.sleepingSeconds);
      if (sleepSec && sleepSec > 0 && !rec.sleep_min) {
        rec.sleep_min = Math.round(sleepSec / 60);
      }

      const awakeS = numVal(s.measurableAwakeDuration) ?? 0;
      const asleepS = numVal(s.measurableAsleepDuration) ?? 0;
      if (awakeS + asleepS > 0) {
        rec.worn_min = Math.round((awakeS + asleepS) / 60);
      } else if (s.sleepingSeconds != null && s.sedentarySeconds != null) {
        const totalWornS =
          Number(s.sleepingSeconds || 0) +
          Number(s.sedentarySeconds || 0) +
          Number(s.activeSeconds || 0);
        if (totalWornS > 0) rec.worn_min = Math.round(totalWornS / 60);
      }
    };

    const v2SummaryRows = unwrapList(sumV2Res.data, ['data', 'dailySummaries', 'summaries', 'overviews']);
    for (const s of v2SummaryRows) {
      mergeSummaryRow(s);
    }
    if (sumTodayRes.ok && sumTodayRes.data) mergeSummaryRow(sumTodayRes.data);
    if (sumYestRes.ok && sumYestRes.data) mergeSummaryRow(sumYestRes.data);

    for (const b of unwrapList(bbRes.data, ['bodyBatteryReports', 'reports'])) {
      const date = b?.date || b?.calendarDate;
      if (!date || typeof date !== 'string') continue;
      const rec = ensureDay(date.slice(0, 10));

      const charged = numOrNull(b.charged);
      const drained = numOrNull(b.drained);
      if (charged != null && rec.body_battery_charged == null) {
        rec.body_battery_charged = Math.round(charged);
      }
      if (drained != null && rec.body_battery_drained == null) {
        rec.body_battery_drained = Math.round(drained);
      }

      if (Array.isArray(b.bodyBatteryValuesArray)) {
        const levels = b.bodyBatteryValuesArray
          .map((pt) => (Array.isArray(pt) ? numOrNull(pt[1]) : numOrNull(pt?.value)))
          .filter((v) => v != null && v >= 0 && v <= 100);
        if (levels.length > 0) {
          const maxLevel = Math.max(...levels);
          const minLevel = Math.min(...levels);
          if (rec.body_battery_high == null) rec.body_battery_high = Math.round(maxLevel);
          if (rec.body_battery_low == null) rec.body_battery_low = Math.round(minLevel);
          if (rec.body_battery_wake == null) rec.body_battery_wake = Math.round(maxLevel);
        }
      }
    }

    if (hrTodayRes.ok && hrTodayRes.data) {
      const hr = hrTodayRes.data;
      const date = (hr.calendarDate || today).slice(0, 10);
      const rec = ensureDay(date);
      const rhr = numOrNull(hr.restingHeartRate);
      const rhr7 = numOrNull(hr.lastSevenDaysAvgRestingHeartRate);
      if (rhr && rhr > 25) rec.resting_hr = Math.round(rhr);
      if (rhr7 && rhr7 > 25) rec.resting_hr_avg_7d = Math.round(rhr7);
    }

    for (const h of unwrapList(hrvRes.data, ['hrvSummaries'])) {
      const date = h?.calendarDate || h?.date;
      if (!date || typeof date !== 'string') continue;
      const rec = ensureDay(date.slice(0, 10));
      rec.hrv = numOrNull(h.lastNightAvg) ?? rec.hrv;
      rec.hrv_weekly_avg = numOrNull(h.weeklyAvg) ?? rec.hrv_weekly_avg;
      rec.hrv_status = h.status ?? rec.hrv_status;
      rec.hrv_baseline_low = numOrNull(h.baseline?.balancedLow) ?? rec.hrv_baseline_low;
      rec.hrv_baseline_high = numOrNull(h.baseline?.balancedUpper) ?? rec.hrv_baseline_high;
    }

    const mergeSleepRow = (sl) => {
      if (!sl || typeof sl !== 'object') return;
      const dto = sl.dailySleepDTO || sl;
      const date = dto.calendarDate || sl.calendarDate || dto.date;
      if (!date || typeof date !== 'string') return;
      const rec = ensureDay(date.slice(0, 10));

      const deepS = numOrNull(dto.deepSleepSeconds ?? sl.deepSleepSeconds);
      const lightS = numOrNull(dto.lightSleepSeconds ?? sl.lightSleepSeconds);
      const remS = numOrNull(dto.remSleepSeconds ?? sl.remSleepSeconds);
      const awakeS = numOrNull(dto.awakeSleepSeconds ?? sl.awakeSleepSeconds);

      let sleepSec =
        numOrNull(dto.sleepTimeSeconds) ??
        numOrNull(sl.sleepTimeSeconds) ??
        numOrNull(dto.durationInSeconds) ??
        numOrNull(dto.totalSleepSeconds);

      if ((!sleepSec || sleepSec <= 0) && (deepS || lightS || remS)) {
        sleepSec = (deepS || 0) + (lightS || 0) + (remS || 0);
      }

      if (sleepSec && sleepSec > 0) rec.sleep_min = Math.round(sleepSec / 60);
      if (deepS != null) rec.deep_min = Math.round(deepS / 60);
      if (lightS != null) rec.light_min = Math.round(lightS / 60);
      if (remS != null) rec.rem_min = Math.round(remS / 60);
      if (awakeS != null) rec.awake_min = Math.round(awakeS / 60);

      const score =
        numOrNull(dto.sleepScores?.overall?.value) ??
        numOrNull(dto.overallSleepScore?.value) ??
        numOrNull(sl.sleepScores?.overall?.value) ??
        numOrNull(sl.sleepScore) ??
        numOrNull(sl.score);
      if (score != null) rec.sleep_score = Math.round(score);

      const sleepRhr = numOrNull(sl.restingHeartRate ?? dto.restingHeartRate);
      if (sleepRhr && sleepRhr > 25 && rec.resting_hr == null) rec.resting_hr = Math.round(sleepRhr);

      const sleepHrv = numOrNull(sl.avgOvernightHrv ?? dto.avgOvernightHrv);
      if (sleepHrv && rec.hrv == null) rec.hrv = Math.round(sleepHrv);

      const bbDelta = numOrNull(sl.bodyBatteryChange ?? dto.bodyBatteryChange);
      if (bbDelta != null && rec.body_battery_charged == null) {
        rec.body_battery_charged = Math.round(bbDelta);
      }
    };

    for (const sl of unwrapList(sleepRangeRes.data, ['dailySleepSummaries', 'sleepSummaries'])) {
      mergeSleepRow(sl);
    }
    if (sleepTodayRes.ok && sleepTodayRes.data) {
      mergeSleepRow(sleepTodayRes.data);
    }

    // 4b. Smart 14-day RHR backfill via single-day summary ONLY if v2/dailysummaries left gaps
    //     (0 extra subrequests when v2 covers RHR; <= 12 subrequests otherwise — stays well under 50 cap)
    const missingRhrDates = [];
    for (let offset = 2; offset < RHR_BACKFILL_DAYS; offset++) {
      const dStr = formatDate(addDays(nowMyt, -offset));
      if (dStr < PLAN_SYNC_START) break;
      const existing = recoveryMap.get(dStr);
      if (!existing || existing.resting_hr == null) {
        missingRhrDates.push(dStr);
      }
    }
    if (missingRhrDates.length > 0) {
      const backfillResults = await Promise.all(
        missingRhrDates.map((dStr) =>
          garminGet(`/usersummary-service/usersummary/daily?calendarDate=${dStr}`, token, env)
        )
      );
      for (const bRes of backfillResults) {
        if (bRes.ok && bRes.data) mergeSummaryRow(bRes.data);
      }
    }

    const recovery = Array.from(recoveryMap.values())
      .map((rec) => {
        const isPastDay = rec.date < today;
        const missingSleep = !rec.sleep_min || rec.sleep_min === 0;
        const lowWear = rec.worn_min != null && rec.worn_min < 720;
        rec.partial_wear = isPastDay && (missingSleep || lowWear);

        rec.rhr = rec.resting_hr;
        rec.total_min = rec.sleep_min;
        rec.body_battery =
          rec.body_battery_wake ?? rec.body_battery_high ?? rec.body_battery_charged;
        return rec;
      })
      .sort((a, b) => (a.date < b.date ? 1 : -1));

    // 4c. Fill rolling 7-day RHR baseline for every day where Garmin omitted it
    for (const rec of recovery) {
      if (rec.resting_hr_avg_7d != null || !rec.date) continue;
      const curMs = Date.parse(`${rec.date}T00:00:00Z`);
      if (Number.isNaN(curMs)) continue;
      const winValid = [];
      const winAny = [];
      for (const cand of recovery) {
        if (cand.resting_hr == null || !cand.date) continue;
        const candMs = Date.parse(`${cand.date}T00:00:00Z`);
        const deltaDays = Math.round((curMs - candMs) / 86400000);
        if (deltaDays >= 0 && deltaDays <= 6) {
          winAny.push(cand.resting_hr);
          if (!cand.partial_wear) winValid.push(cand.resting_hr);
        }
      }
      const pool = winValid.length >= 2 ? winValid : winAny;
      if (pool.length >= 2) {
        rec.resting_hr_avg_7d = Math.round(
          pool.reduce((sum, v) => sum + v, 0) / pool.length
        );
      }
    }

    // 5. VO2 Max history
    const vo2Map = new Map();
    for (const item of unwrapList(vo2Res.data)) {
      const g = item?.generic || item;
      const date = g?.calendarDate;
      const val = numOrNull(g?.vo2MaxValue);
      if (!date || !val) continue;
      vo2Map.set(date.slice(0, 10), {
        date: date.slice(0, 10),
        vo2max: val,
        precise: numOrNull(g?.vo2MaxPreciseValue) ?? val,
      });
    }
    if (vo2Map.size === 0) {
      for (const r of runs) {
        if (r.date && r.vo2max && !vo2Map.has(r.date)) {
          vo2Map.set(r.date, { date: r.date, vo2max: r.vo2max, precise: r.vo2max });
        }
      }
    }
    const vo2max_history = Array.from(vo2Map.values()).sort((a, b) =>
      a.date > b.date ? 1 : -1
    );

    // 5b. Year-to-Date (Jan 1 -> today MYT) running mileage & 12-month breakdown
    const yearPrefix = `${currentYear}-`;
    const curMonthNum = Math.max(1, Math.min(12, Number(today.slice(5, 7))));
    const ytdMonthlyMap = new Map();
    for (let m = 1; m <= curMonthNum; m++) {
      const mk = `${currentYear}-${String(m).padStart(2, '0')}`;
      ytdMonthlyMap.set(mk, { month: mk, km: 0, runs: 0, duration_s: 0 });
    }
    const preMonthly = prePlanYtdRes?.summary?.monthly || {};
    for (const [mk, bucket] of Object.entries(preMonthly)) {
      if (!mk.startsWith(yearPrefix)) continue;
      if (!ytdMonthlyMap.has(mk)) ytdMonthlyMap.set(mk, { month: mk, km: 0, runs: 0, duration_s: 0 });
      const b = ytdMonthlyMap.get(mk);
      b.km += Number(bucket.km || 0);
      b.runs += Number(bucket.runs || 0);
      b.duration_s += Number(bucket.duration_s || 0);
    }
    const ytdPbs = emptyYtdPbs();
    const prePbs = prePlanYtdRes?.summary?.pbs;
    if (prePbs) {
      if (prePbs.longest_run) considerYtdPb(ytdPbs, prePbs.longest_run);
      if (prePbs.fastest_1k) considerYtdPb(ytdPbs, prePbs.fastest_1k);
      if (prePbs.fastest_3k) considerYtdPb(ytdPbs, prePbs.fastest_3k);
      if (prePbs.fastest_5k) considerYtdPb(ytdPbs, prePbs.fastest_5k);
      if (prePbs.fastest_10k) considerYtdPb(ytdPbs, prePbs.fastest_10k);
      if (prePbs.fastest_hm) considerYtdPb(ytdPbs, prePbs.fastest_hm);
      if (Array.isArray(prePbs.pr_runs)) {
        for (const pr of prePbs.pr_runs) considerYtdPb(ytdPbs, pr);
      }
    }
    for (const r of runs) {
      if (!r.date || !r.date.startsWith(yearPrefix) || r.date < PLAN_SYNC_START) continue;
      const mk = r.date.slice(0, 7);
      if (!ytdMonthlyMap.has(mk)) ytdMonthlyMap.set(mk, { month: mk, km: 0, runs: 0, duration_s: 0 });
      const b = ytdMonthlyMap.get(mk);
      b.km += Number(r.distance_km || 0);
      b.runs += 1;
      b.duration_s += Number(r.duration_s || 0);

      considerYtdPb(ytdPbs, {
        date: r.date,
        name: r.name,
        distance_km: r.distance_km,
        duration_s: r.duration_s,
        pace_sec: r.pace_sec,
        avg_hr: r.avg_hr,
        is_pr: r.is_pr,
      });

      // Also check decoded full 1 km FIT splits for true fastest 1K split
      if (Array.isArray(r.splits)) {
        for (const sp of r.splits) {
          if (sp && Number(sp.distance_km) >= 0.90 && sp.pace_sec && sp.pace_sec > 150) {
            if (!ytdPbs.fastest_1k || sp.pace_sec < ytdPbs.fastest_1k.pace_sec) {
              ytdPbs.fastest_1k = {
                date: r.date,
                name: r.name,
                distance_km: 1.0,
                duration_s: sp.pace_sec,
                pace_sec: sp.pace_sec,
                est_time_s: sp.pace_sec,
                avg_hr: sp.avg_hr ?? r.avg_hr,
                from_split: true,
              };
            }
          }
        }
      }
    }
    // Deduplicate pr_runs by date+distance
    const prSeen = new Set();
    ytdPbs.pr_runs = ytdPbs.pr_runs
      .filter((p) => {
        const k = `${p.date}_${p.distance_km}`;
        if (prSeen.has(k)) return false;
        prSeen.add(k);
        return true;
      })
      .sort((a, b) => (a.date < b.date ? 1 : -1))
      .slice(0, 12);

    const ytdMonthly = Array.from(ytdMonthlyMap.values())
      .sort((a, b) => (a.month > b.month ? 1 : -1))
      .map((b) => ({
        month: b.month,
        km: Number(b.km.toFixed(1)),
        runs: b.runs,
        duration_s: Math.round(b.duration_s),
      }));
    const ytd = {
      year: currentYear,
      from: yearStart,
      to: today,
      total_km: Number(ytdMonthly.reduce((s, m) => s + m.km, 0).toFixed(1)),
      run_count: ytdMonthly.reduce((s, m) => s + m.runs, 0),
      total_duration_s: ytdMonthly.reduce((s, m) => s + m.duration_s, 0),
      monthly: ytdMonthly,
      pbs: ytdPbs,
    };

    // 6. Response payload
    const payload = {
      ok: true,
      synced_at: new Date().toISOString(),
      synced_at_myt: nowMyt.toISOString().replace('Z', '+08:00'),
      timezone: 'Asia/Kuala_Lumpur (UTC+8)',
      today_myt: today,
      runs,
      recovery,
      vo2max_history,
      ytd,
      cloud_sync_enabled: cloudSyncEnabled,
      cloud_state: cloudState || null,
    };

    if (debugMode) {
      payload.debug = {
        worker_version: '2026-12-20-ytdpbs-v6',
        auth_mode: auth.mode,
        admin_pin_configured: Boolean((env.ADMIN_PIN || '').trim()),
        cloud_sync_enabled: cloudSyncEnabled,
        cloud_state_updated_at: cloudState?.updatedAt ?? null,
        window: { from: PLAN_SYNC_START, short_from: shortStart, to_myt: today },
        statuses: {
          activities: actRes.status,
          daily_summaries_v2: sumV2Res.status,
          daily_summary_today: sumTodayRes.status,
          body_battery: bbRes.status,
          hrv: hrvRes.status,
          sleep_range: sleepRangeRes.status,
          sleep_today: sleepTodayRes.status,
          heart_rate_today: hrTodayRes.status,
          vo2max: vo2Res.status,
          latest_fit_download: latestFit?.status ?? null,
        },
        daily_summaries_v2_rows: v2SummaryRows.length,
        daily_summaries_v2_keys: v2SummaryRows[0] && typeof v2SummaryRows[0] === 'object' ? Object.keys(v2SummaryRows[0]) : [],
        rhr_backfill_calls: missingRhrDates.length,
        fit_cache_hits: fitCacheHits,
        fit_downloads: fitDownloads.length,
        ytd_preplan_cached: Boolean(prePlanYtdRes?.cached),
        ytd_preplan_pages: prePlanYtdRes?.pages ?? 0,
        latest_run_splits_count: latestFit?.splits?.length ?? 0,
        latest_run_drift: latestFit?.drift ?? null,
        counts: {
          runs: runs.length,
          runs_with_hr_zones: runs.filter((r) => Array.isArray(r.hr_zones)).length,
          runs_with_splits: runs.filter((r) => r.splits.length > 0).length,
          runs_with_drift: runs.filter((r) => r.cardiac_drift_pct != null).length,
          recovery_days: recovery.length,
          recovery_days_with_rhr: recovery.filter((r) => r.resting_hr != null).length,
          recovery_days_with_rhr7d: recovery.filter((r) => r.resting_hr_avg_7d != null).length,
          vo2max_points: vo2max_history.length,
          ytd_runs: ytd.run_count,
          ytd_total_km: ytd.total_km,
        },
      };
    }

    return new Response(JSON.stringify(payload), { status: 200, headers: CORS_HEADERS });
  },
};
