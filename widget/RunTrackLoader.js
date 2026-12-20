// ============================================================================
// RunTrack -- Auto-Updating Scriptable Widget Loader (1-Time iPhone Setup)
// Fetches the latest RunTrackWidget.js from Cloudflare, caches it locally for
// offline resilience, and runs it automatically on every widget refresh.
// ============================================================================

const WIDGET_SRC_URL = "https://iweruntrain.syazwan-ghani.workers.dev/widget/RunTrackWidget.js";
const CACHE_FILENAME = "runtrack_widget_src_v1.js";
const TIMEOUT_SEC = 6;

async function loadWidgetSource() {
  const fm = FileManager.local();
  const cachePath = fm.joinPath(fm.cacheDirectory(), CACHE_FILENAME);

  try {
    const req = new Request(WIDGET_SRC_URL);
    req.timeoutInterval = TIMEOUT_SEC;
    req.headers = { "Cache-Control": "no-cache" };
    const src = await req.loadString();
    if (
      typeof src === "string" &&
      src.length > 2000 &&
      src.includes("buildMediumWidget") &&
      src.includes("computeStats")
    ) {
      try { fm.writeString(cachePath, src); } catch (_) {}
      return src;
    }
  } catch (_) {}

  if (fm.fileExists(cachePath)) {
    try {
      const cached = fm.readString(cachePath);
      if (cached && cached.length > 2000) return cached;
    } catch (_) {}
  }

  return null;
}

function renderFallbackWidget(msg) {
  const w = new ListWidget();
  w.backgroundColor = Color.dynamic(new Color("#eceae2"), new Color("#0b0c0e"));
  w.setPadding(14, 16, 14, 16);
  const title = w.addText("\u25cf RUNTRACK LOADER");
  title.font = Font.boldMonospacedSystemFont(10);
  title.textColor = new Color("#ff4d00");
  w.addSpacer(6);
  const body = w.addText(msg);
  body.font = Font.mediumSystemFont(12);
  body.textColor = Color.dynamic(new Color("#141518"), new Color("#f2f3f5"));
  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
  if (config.runsInWidget) {
    Script.setWidget(w);
  } else {
    w.presentMedium();
  }
  Script.complete();
}

const source = await loadWidgetSource();
if (!source) {
  renderFallbackWidget("Offline on first load. Open once with internet to cache widget.");
} else {
  try {
    const runner = new Function("return (async () => {\n" + source + "\n})();");
    await runner();
  } catch (err) {
    renderFallbackWidget("Widget error: " + String(err && err.message ? err.message : err));
  }
}
