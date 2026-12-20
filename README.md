# RunTrack — 12-Week Aerobic Base Dashboard

A personal, OP-1 hardware–inspired running dashboard that **automatically pulls all data from Garmin**, tracks a 12-week Zone 2 aerobic base block, syncs across devices via Cloudflare KV, and displays live progress on an auto-updating iPhone widget — with zero subscriptions.

*Made by Wanji.*

---

## Full Features

### 1. Automatic Garmin Sync (Zero Manual Logging)
- Pulls your runs, pace, heart rate, RHR, HRV, Body Battery, sleep stages, VO2 Max, steps, and stress **automatically from Garmin** via a Cloudflare Worker (`garmin-sync`).
- Decodes raw Garmin **`.FIT` files** on Cloudflare to extract true km-by-km splits and cardiac drift.
- Caches decoded `.FIT` files and pre-plan YTD history at the edge so repeat syncs load fast.

### 2. Overview & Progress Tracking
- **Today’s Run Brief & Readiness:** Tells you what to run today and automatically adjusts your HR cap or distance if you slept poorly or just recovered from being sick.
- **Pre-Run Calculator:** Estimates finish time, target pace, and hydration for humid or cool weather.
- **3-Ring Block Progress:** Weekly km, Karvonen **Zone 2 %**, and 12-week Block Total at a glance.
- **Monthly & Full-Year YTD Mileage:** Tracks current month volume plus an expandable **Jan–Dec 12-month bar chart** and full-year Personal Bests (`ytd.pbs`).
- **Shoe Rotation Tracker:** Tag which shoe you wore on each run and track mileage bars toward retirement.

### 3. Training Charts & Run Breakdown
- **12-Week Mileage & 80/20 Split:** Base vs. Speedwork volume each week.
- **Aerobic Efficiency (Pace @ 145 bpm) & VO2 Max Trend:** Tracks whether you’re getting faster at the same heart rate.
- **Fitness / Fatigue / Form (PMC) & Race Predictor:** Estimates 5K, 10K, Half Marathon, and Marathon times.
- **Run Details Modal:** Tap any run to view HR Zones 1–5, pace vs. HR decoupling chart, fastest km (`★`), pace deltas, shoe tag, and run notes.

### 4. Adaptive 12-Week Schedule
- **12-Week Consistency Heatmap:** Color-coded calendar of Base, Drift, Hard, Speedwork, and Sick days.
- **Sick-Day Auto-Rescheduler:** Mark a day sick and it automatically moves the run to an open rest day, splits it across the week (max `+2 km`/run), or skips safely — with 1-tap undo.
- **Inline Plan Editor:** Customize weekly run distances anytime.

### 5. Recovery & Sleep Telemetry
- **14-Day RHR & HRV Dual Sparklines:** Shows your rolling 7-day RHR baseline and personal HRV balanced band.
- **Daily Steps & Stress Strip:** Live daily steps and stress levels with 7-day averages.
- **Expandable Recovery Log:** Tap any day to view a 3-color **Deep / REM / Light sleep** breakdown, Body Battery charged/drained, and RHR delta.

### 6. Cross-Device Sync, iPhone Widget & Sharing
- **Cloudflare KV Sync (`RUNTRACK_KV`):** Shoes, notes, Speedwork/PR toggles, sick days, HR calibration, and plan edits auto-sync across iPhone, desktop, and widget.
- **Auto-Updating iPhone Widget:** Native Home Screen & Lock Screen Block Progress widget (Light & Dark mode) powered by Scriptable (`widget/RunTrackLoader.js`) that pulls updates automatically.
- **OP-1 Hardware Design:** Light Chassis + OP-1 OLED Night mode with 4 hardware accent finishes, installable as an iPhone PWA.
- **Privacy & Share Modes:** Admin Settings and Cloud KV writes are protected by `ADMIN_PIN`, plus clean public viewer URLs:
  - **`?view=1`** — Read-only mode (browse tabs & inspect splits, zero edit controls).
  - **`?view=locked`** — Scroll-only showcase mode (look & switch tabs only).

---

## Project Structure

```text
├── index.html               # Single-file OP-1 PWA dashboard (HTML + CSS + JS)
├── manifest.json            # iOS / PWA web app manifest
├── icon.jpg                 # Dot-Matrix Runner app icon
├── worker/
│   ├── index.js             # Cloudflare Worker (Garmin Personal API, .FIT decoder, YTD PBs, KV sync)
│   ├── wrangler.toml        # Wrangler config & RUNTRACK_KV binding
│   └── README.md            # Worker deployment & secret setup guide
├── widget/
│   ├── RunTrackLoader.js    # 1-time auto-updating iPhone Scriptable loader
│   ├── RunTrackWidget.js    # OP-1 iPhone Home & Lock Screen widget renderer
│   └── README.md            # 2-minute iPhone widget setup guide
└── CHANGELOG.md             # Full release history
```
