// ============================================================================
// RunTrack -- OP-1 Hardware iPhone Widget (Scriptable)
// Displays live 12-Week Block Progress (Week km, Zone 2 %, Block Total,
// Monthly & YTD km) directly from garmin-sync.syazwan-ghani.workers.dev.
//
// Supported sizes: Medium (4x2, recommended), Small (2x2),
//                  Lock Screen Rectangular & Circular.
// Auto-switches between Light Chassis & OP-1 OLED Night with iOS appearance.
// ============================================================================

const WORKER_URL = "https://garmin-sync.syazwan-ghani.workers.dev";
const DASHBOARD_URL = "https://iweruntrain.syazwan-ghani.workers.dev";
const REFRESH_MINUTES = 30;
const MYT_OFFSET_MS = 8 * 60 * 60 * 1000;
const DEFAULT_MAX_HR = 187;
const DEFAULT_RHR = 52;

// 12-Week Aerobic Base Plan (matches index.html)
const PLAN_WEEKS = [
  { w: 1,  start: "2026-11-23", end: "2026-11-29", km: 30 },
  { w: 2,  start: "2026-11-30", end: "2026-12-06", km: 32 },
  { w: 3,  start: "2026-12-07", end: "2026-12-13", km: 34 },
  { w: 4,  start: "2026-12-14", end: "2026-12-20", km: 30 },
  { w: 5,  start: "2026-12-21", end: "2026-12-27", km: 35 },
  { w: 6,  start: "2026-12-28", end: "2027-01-03", km: 36 },
  { w: 7,  start: "2027-01-04", end: "2027-01-10", km: 38 },
  { w: 8,  start: "2027-01-11", end: "2027-01-17", km: 32 },
  { w: 9,  start: "2027-01-18", end: "2027-01-24", km: 39 },
  { w: 10, start: "2027-01-25", end: "2027-01-31", km: 38 },
  { w: 11, start: "2027-02-01", end: "2027-02-07", km: 40 },
  { w: 12, start: "2027-02-08", end: "2027-02-14", km: 30 }
];
const BLOCK_START = PLAN_WEEKS[0].start;
const BLOCK_END = PLAN_WEEKS[PLAN_WEEKS.length - 1].end;
const BLOCK_TARGET_KM = PLAN_WEEKS.reduce((s, w) => s + w.km, 0); // 414 km
const MONTH_NAMES = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

// --- OP-1 Dynamic Theme Palette (Light Chassis / OLED Night) ----------------
const PALETTE = {
  bg:        Color.dynamic(new Color("#eceae2"), new Color("#0b0c0e")),
  surface:   Color.dynamic(new Color("#f7f6f1"), new Color("#15171b")),
  recess:    Color.dynamic(new Color("#e3e0d6"), new Color("#101216")),
  border:    Color.dynamic(new Color("#d5d2c7"), new Color("#252932")),
  text:      Color.dynamic(new Color("#141518"), new Color("#f2f3f5")),
  muted:     Color.dynamic(new Color("#6b6c6a"), new Color("#8a8f98")),
  ringTrack: Color.dynamic(new Color("#dbd8cd"), new Color("#232730")),
  orange:    new Color("#ff4d00"),
  emerald:   new Color("#16a34a"),
  amber:     new Color("#d97706"),
  rose:      new Color("#e11d48"),
  cyan:      new Color("#06b6d4")
};

// --- Data Fetch + Offline Local Cache ---------------------------------------
async function fetchSyncPayload() {
  const fm = FileManager.local();
  const cachePath = fm.joinPath(fm.cacheDirectory(), "runtrack_widget_cache_v1.json");
  try {
    const req = new Request(WORKER_URL);
    req.timeoutInterval = 12;
    req.headers = { Accept: "application/json" };
    const data = await req.loadJSON();
    if (data && data.ok !== false && Array.isArray(data.runs)) {
      try { fm.writeString(cachePath, JSON.stringify(data)); } catch (_) {}
      return { data, fromCache: false };
    }
  } catch (_) {}

  if (fm.fileExists(cachePath)) {
    try {
      const cached = JSON.parse(fm.readString(cachePath));
      return { data: cached, fromCache: true };
    } catch (_) {}
  }
  return { data: null, fromCache: true };
}

// --- Metrics Calculator (mirrors index.html + Cloud KV cloud_state) ---------
function computeStats(payload) {
  const nowMyt = new Date(Date.now() + MYT_OFFSET_MS);
  const todayIso = (payload && payload.today_myt) || nowMyt.toISOString().slice(0, 10);
  const runs = Array.isArray(payload?.runs) ? payload.runs : [];
  const recs = Array.isArray(payload?.recovery) ? payload.recovery : [];
  const cs = payload && payload.cloud_state && typeof payload.cloud_state === "object"
    ? payload.cloud_state
    : null;

  // Effective plan weeks (supports cloud activeBlock & planOverrides)
  const baseWeeks = cs && cs.activeBlock && Array.isArray(cs.activeBlock.weeks) && cs.activeBlock.weeks.length === 12
    ? cs.activeBlock.weeks
    : PLAN_WEEKS;
  const planOv = cs && cs.planOverrides && typeof cs.planOverrides === "object" ? cs.planOverrides : {};
  const planWeeks = baseWeeks.map((w) => {
    const custom = planOv[String(w.w)];
    if (!Array.isArray(custom)) return w;
    const kmSum = Number(
      custom
        .filter((r) => Array.isArray(r) && r[0] && Number(r[2]) > 0)
        .reduce((s, r) => s + Number(r[2]), 0)
        .toFixed(1)
    );
    return { ...w, km: kmSum };
  });
  const blockStart = planWeeks[0].start;
  const blockEnd = planWeeks[planWeeks.length - 1].end;
  const blockTargetKm = Math.round(planWeeks.reduce((s, w) => s + Number(w.km || 0), 0)) || BLOCK_TARGET_KM;

  // Active plan week
  let activeWk = planWeeks[0];
  for (const w of planWeeks) {
    if (todayIso >= w.start && todayIso <= w.end) { activeWk = w; break; }
  }
  if (todayIso > blockEnd) activeWk = planWeeks[planWeeks.length - 1];

  // Valid 7-day RHR + Auto/Manual HR Calibration -> Karvonen Z2 Cap
  const validRhr = recs
    .filter((r) => !r.partial_wear && Number(r.resting_hr) > 25)
    .slice(0, 7);
  const rhr7 = validRhr.length
    ? Math.round(validRhr.reduce((s, r) => s + Number(r.resting_hr), 0) / validRhr.length)
    : DEFAULT_RHR;
  const manualRhr = cs && Number(cs.manualRhr) >= 35 && Number(cs.manualRhr) <= 100
    ? Math.round(Number(cs.manualRhr))
    : null;
  const effRhr = manualRhr || rhr7;

  const autoMaxHr = cs && typeof cs.autoMaxHr === "boolean" ? cs.autoMaxHr : true;
  const baseMaxHr = cs && Number(cs.manualMaxHr) >= 150 && Number(cs.manualMaxHr) <= 220
    ? Math.round(Number(cs.manualMaxHr))
    : DEFAULT_MAX_HR;
  const highestMaxHr = runs.reduce((m, r) => Math.max(m, Number(r.max_hr || 0)), 0);
  const maxHr = autoMaxHr
    ? Math.max(baseMaxHr, highestMaxHr > 160 && highestMaxHr <= 220 ? highestMaxHr : baseMaxHr)
    : baseMaxHr;
  const z2Cap = Math.round(effRhr + 0.70 * (maxHr - effRhr));

  // Plan runs & weekly / block totals
  const planRuns = runs.filter((r) => r.date && r.date >= blockStart && r.date <= blockEnd);
  const wkRuns = planRuns.filter((r) => r.date >= activeWk.start && r.date <= activeWk.end);
  const wkKm = wkRuns.reduce((s, r) => s + Number(r.distance_km || 0), 0);
  const blockKm = planRuns.reduce((s, r) => s + Number(r.distance_km || 0), 0);

  // Z2 compliance on non-PR base runs (mirrors index.html isPrExcluded + cloud prOverrides)
  const prOv = cs && cs.prOverrides && typeof cs.prOverrides === "object" ? cs.prOverrides : {};
  const prHrCutoff = Math.round(maxHr * 0.92);
  const baseWithHr = runs.filter((r) => {
    const hr = Number(r.avg_hr || 0);
    if (hr <= 0) return false;
    const dist = Number(r.distance_km || 0);
    const dur = Math.round(Number(r.duration_s || 0));
    const rKey = String(r.id || r.activityId || `${r.date}_${dist}_${dur}`);
    const isExcluded = Object.prototype.hasOwnProperty.call(prOv, rKey)
      ? Boolean(prOv[rKey])
      : Boolean(r.is_pr || Number(r.max_hr || 0) >= prHrCutoff);
    return !isExcluded;
  });
  const nTarget = baseWithHr.filter((r) => Number(r.avg_hr) <= z2Cap).length;
  const z2Pct = baseWithHr.length ? Math.round((nTarget / baseWithHr.length) * 100) : 0;

  // Monthly & YTD km
  const curMonthKey = todayIso.slice(0, 7);
  const curMoIdx = Math.max(0, Math.min(11, Number(curMonthKey.slice(5, 7)) - 1));
  const monthKm = runs
    .filter((r) => r.date && r.date.startsWith(curMonthKey))
    .reduce((s, r) => s + Number(r.distance_km || 0), 0);
  const ytdKm = payload?.ytd && Number.isFinite(Number(payload.ytd.total_km))
    ? Number(payload.ytd.total_km)
    : runs.filter((r) => r.date && r.date.startsWith(todayIso.slice(0, 4))).reduce((s, r) => s + Number(r.distance_km || 0), 0);

  // Synced timestamp (HH:MM MYT)
  let syncClock = "--:--";
  if (payload?.synced_at_myt && payload.synced_at_myt.length >= 16) {
    syncClock = payload.synced_at_myt.slice(11, 16);
  } else {
    syncClock = nowMyt.toISOString().slice(11, 16);
  }

  return {
    todayIso,
    weekNum: activeWk.w,
    wkKm,
    wkTarget: activeWk.km,
    wkPct: activeWk.km > 0 ? Math.min(100, Math.round((wkKm / activeWk.km) * 100)) : 0,
    z2Pct,
    z2HasData: baseWithHr.length > 0,
    z2Cap,
    nTarget,
    nBase: baseWithHr.length,
    blockKm,
    blockTarget: blockTargetKm,
    blockPct: blockTargetKm > 0 ? Math.min(100, Math.round((blockKm / blockTargetKm) * 100)) : 0,
    monthLbl: MONTH_NAMES[curMoIdx],
    monthKm,
    ytdKm,
    syncClock
  };
}

// --- Crisp Retina Ring Arc Renderer (no Color.dynamic inside DrawContext!) --
function drawRingArcImage(pct, color, sizePx, isMonochrome) {
  const scale = 3;
  const S = sizePx * scale;
  const ctx = new DrawContext();
  ctx.size = new Size(S, S);
  ctx.opaque = false;
  ctx.respectScreenScale = false;

  const strokeW = Math.round(sizePx * 0.105) * scale;
  const pad = strokeW / 2 + 2 * scale;
  const cx = S / 2;
  const cy = S / 2;
  const r = S / 2 - pad;

  // Translucent neutral track blends cleanly on both Light Chassis & OLED Dark
  const trackRect = new Rect(cx - r, cy - r, r * 2, r * 2);
  ctx.setStrokeColor(isMonochrome ? new Color("#ffffff", 0.25) : new Color("#888888", 0.22));
  ctx.setLineWidth(strokeW);
  ctx.strokeEllipse(trackRect);

  // Active arc drawn via smooth polyline + rounded end caps
  const clamped = Math.max(0, Math.min(100, pct));
  if (clamped > 0.5) {
    const arcColor = isMonochrome ? Color.white() : color;
    const steps = Math.max(12, Math.round((clamped / 100) * 72));
    const startRad = -Math.PI / 2;
    const endRad = startRad + (clamped / 100) * Math.PI * 2;
    const path = new Path();
    for (let i = 0; i <= steps; i++) {
      const a = startRad + (i / steps) * (endRad - startRad);
      const x = cx + r * Math.cos(a);
      const y = cy + r * Math.sin(a);
      if (i === 0) path.move(new Point(x, y));
      else path.addLine(new Point(x, y));
    }
    ctx.setStrokeColor(arcColor);
    ctx.setLineWidth(strokeW);
    ctx.addPath(path);
    ctx.strokePath();

    // Rounded start & end caps
    ctx.setFillColor(arcColor);
    const capR = strokeW / 2;
    const x0 = cx + r * Math.cos(startRad), y0 = cy + r * Math.sin(startRad);
    const x1 = cx + r * Math.cos(endRad), y1 = cy + r * Math.sin(endRad);
    ctx.fillEllipse(new Rect(x0 - capR, y0 - capR, capR * 2, capR * 2));
    ctx.fillEllipse(new Rect(x1 - capR, y1 - capR, capR * 2, capR * 2));
  }

  return ctx.getImage();
}

// Native Scriptable Stack with ring backgroundImage + live Color.dynamic text
function addRingStack(parent, pct, color, valText, subText, sizePx, isMonochrome) {
  const wrap = parent.addStack();
  wrap.layoutHorizontally();
  wrap.addSpacer();

  const ring = wrap.addStack();
  ring.layoutVertically();
  ring.size = new Size(sizePx, sizePx);
  ring.backgroundImage = drawRingArcImage(pct, color, sizePx, isMonochrome);
  ring.setPadding(0, 4, 0, 4);

  ring.addSpacer();

  const vRow = ring.addStack();
  vRow.layoutHorizontally();
  vRow.addSpacer();
  const vTxt = vRow.addText(valText);
  vTxt.font = Font.boldMonospacedSystemFont(Math.round(sizePx * 0.215));
  vTxt.textColor = isMonochrome ? Color.white() : PALETTE.text;
  vTxt.minimumScaleFactor = 0.72;
  vTxt.lineLimit = 1;
  vRow.addSpacer();

  if (subText) {
    const sRow = ring.addStack();
    sRow.layoutHorizontally();
    sRow.addSpacer();
    const sTxt = sRow.addText(subText);
    sTxt.font = Font.semiboldMonospacedSystemFont(Math.round(sizePx * 0.135));
    sTxt.textColor = isMonochrome ? new Color("#ffffff", 0.75) : PALETTE.muted;
    sTxt.minimumScaleFactor = 0.72;
    sTxt.lineLimit = 1;
    sRow.addSpacer();
  }

  ring.addSpacer();
  wrap.addSpacer();
  return ring;
}

// --- Progress Bar Image (for Small & Lock Screen widgets) -------------------
function drawBarImage(pct, color, widthPx, heightPx, isMonochrome) {
  const scale = 3;
  const W = widthPx * scale;
  const H = heightPx * scale;
  const r = H / 2;
  const ctx = new DrawContext();
  ctx.size = new Size(W, H);
  ctx.opaque = false;
  ctx.respectScreenScale = false;

  const track = new Path();
  track.addRoundedRect(new Rect(0, 0, W, H), r, r);
  ctx.setFillColor(isMonochrome ? new Color("#ffffff", 0.25) : new Color("#888888", 0.22));
  ctx.addPath(track);
  ctx.fillPath();

  const clamped = Math.max(0, Math.min(100, pct));
  if (clamped > 0) {
    const fw = Math.max(H, (clamped / 100) * W);
    const fill = new Path();
    fill.addRoundedRect(new Rect(0, 0, fw, H), r, r);
    ctx.setFillColor(isMonochrome ? Color.white() : color);
    ctx.addPath(fill);
    ctx.fillPath();
  }
  return ctx.getImage();
}

function z2ColorFor(pct) {
  return pct >= 75 ? PALETTE.emerald : pct >= 50 ? PALETTE.amber : PALETTE.rose;
}

// --- Build Widget Layouts ---------------------------------------------------
function buildMediumWidget(s, fromCache) {
  const w = new ListWidget();
  w.backgroundColor = PALETTE.bg;
  w.setPadding(12, 14, 11, 14);
  w.url = DASHBOARD_URL;

  // Header row
  const head = w.addStack();
  head.layoutHorizontally();
  head.centerAlignContent();

  const dot = head.addText("\u25cf ");
  dot.font = Font.systemFont(9);
  dot.textColor = PALETTE.orange;

  const title = head.addText("BLOCK PROGRESS");
  title.font = Font.boldMonospacedSystemFont(10);
  title.textColor = PALETTE.text;

  head.addSpacer();

  const pill = head.addStack();
  pill.backgroundColor = PALETTE.surface;
  pill.cornerRadius = 99;
  pill.borderColor = PALETTE.border;
  pill.borderWidth = 1;
  pill.setPadding(2, 7, 2, 7);
  const pillTxt = pill.addText(`W${s.weekNum} / 12`);
  pillTxt.font = Font.boldMonospacedSystemFont(9.5);
  pillTxt.textColor = PALETTE.emerald;

  w.addSpacer(8);

  // 3-Ring OP-1 Instrument Row
  const ringsRow = w.addStack();
  ringsRow.layoutHorizontally();
  ringsRow.spacing = 8;

  const tiles = [
    {
      pct: s.wkPct,
      color: PALETTE.orange,
      val: s.wkKm.toFixed(1),
      sub: `${s.wkPct}%`,
      label: `WEEK ${s.weekNum}`,
      meta: `${s.wkKm.toFixed(1)}/${s.wkTarget}k`
    },
    {
      pct: s.z2Pct,
      color: z2ColorFor(s.z2Pct),
      val: s.z2HasData ? `${s.z2Pct}%` : "--%",
      sub: `\u2264${s.z2Cap}`,
      label: "ZONE 2",
      meta: s.z2HasData ? `${s.nTarget}/${s.nBase} runs` : "No HR"
    },
    {
      pct: s.blockPct,
      color: PALETTE.cyan,
      val: s.blockKm.toFixed(0),
      sub: `${s.blockPct}%`,
      label: "BLOCK",
      meta: `${s.blockKm.toFixed(0)}/${s.blockTarget}k`
    }
  ];

  for (const t of tiles) {
    const box = ringsRow.addStack();
    box.layoutVertically();
    box.centerAlignContent();
    box.backgroundColor = PALETTE.surface;
    box.cornerRadius = 10;
    box.borderColor = PALETTE.border;
    box.borderWidth = 1;
    box.setPadding(6, 4, 6, 4);

    addRingStack(box, t.pct, t.color, t.val, t.sub, 58, false);

    box.addSpacer(3);
    const lblWrap = box.addStack();
    lblWrap.layoutHorizontally();
    lblWrap.addSpacer();
    const lbl = lblWrap.addText(t.label);
    lbl.font = Font.boldMonospacedSystemFont(8.5);
    lbl.textColor = PALETTE.text;
    lblWrap.addSpacer();

    const metaWrap = box.addStack();
    metaWrap.layoutHorizontally();
    metaWrap.addSpacer();
    const meta = metaWrap.addText(t.meta);
    meta.font = Font.semiboldMonospacedSystemFont(8);
    meta.textColor = PALETTE.muted;
    metaWrap.addSpacer();
  }

  w.addSpacer(8);

  // Bottom recessed footer: Month + YTD + sync time
  const foot = w.addStack();
  foot.layoutHorizontally();
  foot.centerAlignContent();
  foot.backgroundColor = PALETTE.recess;
  foot.cornerRadius = 7;
  foot.setPadding(4, 9, 4, 9);

  const mTxt = foot.addText(`${s.monthLbl} ${s.monthKm.toFixed(1)}k`);
  mTxt.font = Font.boldMonospacedSystemFont(9);
  mTxt.textColor = PALETTE.orange;

  const sep = foot.addText("  \u00b7  ");
  sep.font = Font.boldMonospacedSystemFont(9);
  sep.textColor = PALETTE.muted;

  const yTxt = foot.addText(`YTD ${s.ytdKm.toFixed(1)}k`);
  yTxt.font = Font.boldMonospacedSystemFont(9);
  yTxt.textColor = PALETTE.cyan;

  foot.addSpacer();

  const clk = foot.addText(fromCache ? `CACHED ${s.syncClock}` : s.syncClock);
  clk.font = Font.semiboldMonospacedSystemFont(8.5);
  clk.textColor = PALETTE.muted;

  return w;
}

function buildSmallWidget(s, fromCache) {
  const w = new ListWidget();
  w.backgroundColor = PALETTE.bg;
  w.setPadding(11, 12, 11, 12);
  w.url = DASHBOARD_URL;

  const head = w.addStack();
  head.layoutHorizontally();
  head.centerAlignContent();
  const dot = head.addText("\u25cf ");
  dot.font = Font.systemFont(8.5);
  dot.textColor = PALETTE.orange;
  const lbl = head.addText(`W${s.weekNum}/12`);
  lbl.font = Font.boldMonospacedSystemFont(10.5);
  lbl.textColor = PALETTE.text;
  head.addSpacer();
  const z2 = head.addText(`Z2 ${s.z2Pct}%`);
  z2.font = Font.boldMonospacedSystemFont(9.5);
  z2.textColor = z2ColorFor(s.z2Pct);

  w.addSpacer(6);

  // Center Week Ring
  addRingStack(w, s.wkPct, PALETTE.orange, s.wkKm.toFixed(1), `/${s.wkTarget}k`, 72, false);

  w.addSpacer(6);

  // Block progress bar + label
  const bHead = w.addStack();
  bHead.layoutHorizontally();
  const bLbl = bHead.addText("BLK");
  bLbl.font = Font.boldMonospacedSystemFont(8.5);
  bLbl.textColor = PALETTE.muted;
  bHead.addSpacer();
  const bVal = bHead.addText(`${s.blockKm.toFixed(0)}/${s.blockTarget}k`);
  bVal.font = Font.boldMonospacedSystemFont(8.5);
  bVal.textColor = PALETTE.cyan;

  w.addSpacer(3);
  const barImg = w.addImage(drawBarImage(s.blockPct, PALETTE.cyan, 130, 5, false));
  barImg.imageSize = new Size(130, 5);

  w.addSpacer(4);
  const footWrap = w.addStack();
  footWrap.layoutHorizontally();
  footWrap.addSpacer();
  const foot = footWrap.addText(`YTD ${s.ytdKm.toFixed(0)}k \u00b7 ${fromCache ? "CACHE" : s.syncClock}`);
  foot.font = Font.semiboldMonospacedSystemFont(8);
  foot.textColor = PALETTE.muted;
  footWrap.addSpacer();

  return w;
}

function buildLockRectangularWidget(s) {
  const w = new ListWidget();
  w.url = DASHBOARD_URL;
  w.setPadding(2, 2, 2, 2);

  const l1 = w.addText(`W${s.weekNum}/12 \u00b7 ${s.wkKm.toFixed(1)}/${s.wkTarget}k`);
  l1.font = Font.boldMonospacedSystemFont(12);

  w.addSpacer(3);
  const bar = w.addImage(drawBarImage(s.wkPct, Color.white(), 140, 6, true));
  bar.imageSize = new Size(140, 6);

  w.addSpacer(3);
  const l2 = w.addText(`BLK ${s.blockKm.toFixed(0)}/${s.blockTarget}k \u00b7 Z2 ${s.z2Pct}%`);
  l2.font = Font.semiboldMonospacedSystemFont(10);
  l2.textOpacity = 0.8;
  return w;
}

function buildLockCircularWidget(s) {
  const w = new ListWidget();
  w.url = DASHBOARD_URL;
  w.setPadding(0, 0, 0, 0);
  addRingStack(w, s.wkPct, Color.white(), `W${s.weekNum}`, `${s.wkPct}%`, 56, true);
  return w;
}

// --- Entrypoint -------------------------------------------------------------
async function main() {
  const { data, fromCache } = await fetchSyncPayload();
  const stats = computeStats(data);
  const family = config.widgetFamily || "medium";

  let widget;
  if (family === "small") widget = buildSmallWidget(stats, fromCache);
  else if (family === "accessoryRectangular") widget = buildLockRectangularWidget(stats);
  else if (family === "accessoryCircular") widget = buildLockCircularWidget(stats);
  else widget = buildMediumWidget(stats, fromCache);

  widget.refreshAfterDate = new Date(Date.now() + REFRESH_MINUTES * 60 * 1000);

  if (config.runsInWidget) {
    Script.setWidget(widget);
  } else {
    await widget.presentMedium();
  }
  Script.complete();
}

await main();
