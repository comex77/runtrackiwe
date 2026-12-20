<div align="center">

<img src="icon.jpg" alt="RunTrack Icon" width="96" height="96" style="border-radius: 22px;" />

# RUNTRACK

### 12-Week Aerobic Base · Garmin Auto-Sync Dashboard

*An OP-1 hardware–inspired running dashboard that pulls all telemetry automatically from Garmin, decodes raw `.FIT` files on Cloudflare Workers, syncs across devices via Cloudflare KV, and updates a native iPhone Home Screen widget — with zero monthly subscriptions.*

<p>
  <img src="https://img.shields.io/badge/Garmin-Personal_API-007cc3?style=for-the-badge&logo=garmin&logoColor=white" alt="Garmin Personal API" />
  <img src="https://img.shields.io/badge/Cloudflare-Workers_%2B_KV-ff4d00?style=for-the-badge&logo=cloudflareworkers&logoColor=white" alt="Cloudflare Workers + KV" />
  <img src="https://img.shields.io/badge/iOS-PWA_%2B_Scriptable_Widget-141518?style=for-the-badge&logo=apple&logoColor=white" alt="iOS PWA + Widget" />
  <img src="https://img.shields.io/badge/Cost-$0%2Fmo-16a34a?style=for-the-badge" alt="Zero Subscriptions" />
</p>

<p>
  <a href="https://iweruntrain.syazwan-ghani.workers.dev/?view=1"><strong>Live Read-Only Preview →</strong></a>
  &nbsp;·&nbsp;
  <a href="#features">Features</a>
  &nbsp;·&nbsp;
  <a href="#how-it-works">Architecture</a>
  &nbsp;·&nbsp;
  <a href="widget/README.md">iPhone Widget Setup</a>
  &nbsp;·&nbsp;
  <a href="CHANGELOG.md">Changelog</a>
</p>

</div>

---

<p align="center">
  <img src="docs/hero_preview.jpg" alt="RunTrack Desktop Light & OLED Night, iPhone PWA, and iOS Home Screen Widget" width="100%" />
</p>

---

## Why I Built RunTrack

Most running apps lock basic insights behind monthly subscriptions or require tedious manual logging. **RunTrack** was built from scratch to solve one goal: **stay disciplined through a 12-week Zone 2 aerobic base block with zero friction.**

- **100% Automatic:** Finish a run or wake up → Garmin syncs automatically → pace, heart rate zones, km splits, RHR, HRV, sleep stages, YTD volume, and the iPhone widget all update on their own.
- **Built for Real Life:** Poor sleep or a sick day? RunTrack dynamically trims your HR cap/distance and can auto-move or split missed runs across your remaining week in 1 tap.
- **Zero Subscriptions & 100% Owned:** Runs entirely on Cloudflare's free tier (`Workers` + `KV`) as a single dependency-free HTML/CSS/JS PWA.

---

## Inside the Dashboard

<p align="center">
  <img src="docs/features_trio.jpg" alt="12-Week Consistency Heatmap, 14-Day RHR & HRV Sparklines, and True .FIT Km Splits" width="100%" />
</p>

## Features

| Area | What It Does |
| :--- | :--- |
| **Automatic Garmin Sync** | Pulls runs, pace, HR zones, RHR, HRV, Body Battery, sleep stages, VO2 Max, steps, stress, and full-year Jan–Dec mileage + Personal Bests (`ytd.pbs`) directly from the **Garmin Connect Personal API**. |
| **Edge Binary `.FIT` Decoder** | Zero-dependency ZIP + FIT Lap (Message 19) binary parser inside the Cloudflare Worker extracts true **km-by-km splits** and **cardiac drift**, edge-cached via `caches.default` for fast repeat syncs. |
| **Command Overview** | **Today's Run Brief** (readiness- & post-sick-adjusted), **Pre-Run Weather Calculator**, **3-Ring Block Progress** (Week km · Karvonen Zone 2 % · Block Total), expandable **12-Month Jan–YTD Bar Chart**, and **Shoe Rotation Tracker**. |
| **Analytics & Run Splits** | **80/20 Base vs. Speedwork** weekly bars, **Aerobic Efficiency (Pace @ 145 bpm)**, **VO2 Max trend**, **PMC Fitness/Fatigue/Form**, **Race Time Predictor**, and a **Run Details Modal** with fastest km (`★`), pace deltas, HR zones 1–5, shoe tag, and notes. |
| **Adaptive 12-Week Schedule** | Interactive **12-Week Consistency Heatmap**, inline plan editing, and a **Sick-Day Auto-Rescheduler** (*Move to open rest day*, *Split ≤+2 km/run*, or *Skip safely* — with 1-tap undo). |
| **Recovery & Sleep Telemetry** | **14-Day RHR & HRV Dual Sparklines** with rolling 7-day baseline and personal balanced band, daily **Steps & Stress**, and expandable daily **Deep / REM / Light sleep stage** bars. |
| **Cross-Device Cloud KV Sync** | Shoes, run shoe tags, run notes, Speedwork/PR toggles, sick days, HR calibration, and plan edits automatically sync across iPhone, desktop, and widget via **Cloudflare KV (`RUNTRACK_KV`)**. |
| **Auto-Updating iOS Widget** | Native OP-1 **iPhone Home Screen & Lock Screen widget** (Light & OLED Dark) using a 1-time Scriptable loader (`widget/RunTrackLoader.js`) that pulls future updates automatically and caches offline. |
| **OP-1 Design & Share Modes** | **Light Chassis** + **OP-1 OLED Night** mode with 4 hardware accent finishes, installable as an iPhone PWA, plus **`?view=1`** (read-only) and **`?view=locked`** (scroll-only) public share links. |

---

## How It Works

```mermaid
flowchart LR
    W["Garmin Watch"] -->|"Auto Upload"| G["Garmin Connect\nPersonal API"]
    G -->|"JWT Auth + .FIT Files"| CF["Cloudflare Worker\n(garmin-sync)"]
    CF <-->|"30d FIT Cache &\n24h YTD Cache"| EDGE["Cloudflare Edge Cache"]
    CF <-->|"Shoes, Notes, PRs,\nSick Days & Plan"| KV["Cloudflare KV\n(RUNTRACK_KV)"]
    CF -->|"JSON Payload"| APP["RunTrack PWA\n(iPhone & Desktop)"]
    CF -->|"JSON Payload"| WID["iOS Home & Lock\nScreen Widget"]
```

---

## Privacy & Public Sharing

- **Read-Only by Default:** Anyone opening the dashboard automatically sees clean **View Only** mode with all edit controls hidden. Only the owner unlocks editing by entering `ADMIN_PIN` once per device (verified via constant-time SHA-256 on Cloudflare).
- **Zero Secrets in Git:** `GARMIN_API_KEY` and `ADMIN_PIN` live exclusively in Cloudflare Encrypted Secrets (never exposed to the frontend).
- **Share Links:**
  - **Root URL / `?view=1`:** Read-only viewer mode (browse all 4 tabs, switch Light/Dark, inspect YTD & km splits — zero edits).
  - **`?view=locked`:** Strict scroll-only showcase mode with the 12-month YTD chart auto-expanded.

---

## Project Structure

```text
├── index.html               # Single-file OP-1 PWA dashboard (HTML + CSS + JS, zero build step)
├── manifest.json            # iOS / PWA web app manifest
├── icon.jpg                 # Dot-Matrix Runner app icon
├── docs/                    # README showcase visuals
├── worker/
│   ├── index.js             # Cloudflare Worker (Garmin Personal API, .FIT decoder, YTD PBs, KV sync)
│   ├── wrangler.toml        # Wrangler config & RUNTRACK_KV binding
│   └── README.md            # Worker deployment & secrets guide
├── widget/
│   ├── RunTrackLoader.js    # 1-time auto-updating iPhone Scriptable loader
│   ├── RunTrackWidget.js    # OP-1 iPhone Home & Lock Screen widget renderer
│   └── README.md            # 2-minute iPhone widget setup guide
└── CHANGELOG.md             # Complete release history
```

---

## Deploy Your Own (Free Cloudflare Tier)

1. **Deploy the Backend Worker (`worker/`):** Connect this repo to Cloudflare Workers with **Root directory** = `worker`, **Deploy command** = `npx wrangler deploy`, add `GARMIN_API_KEY` and `ADMIN_PIN` under **Settings → Variables and Secrets**, and bind a free KV namespace named `RUNTRACK_KV`. *(See [worker/README.md](worker/README.md).)*
2. **Deploy the Frontend (`index.html`):** Deploy the repo root on Cloudflare Workers/Pages (zero build step) and point `DEFAULT_WORKER_URL` to your Worker URL.
3. **Add the iPhone Widget (Optional):** Follow the 2-minute guide in [widget/README.md](widget/README.md) using `widget/RunTrackLoader.js`.

---

<div align="center">

**Built for aerobic discipline · Zero subscriptions · 100% owned**

🟠 **Made by Wanji**

</div>
