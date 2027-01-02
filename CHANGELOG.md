# Changelog

All notable changes to the **12-Week Aerobic Base — Garmin Auto-Sync Dashboard** (`runtrackiwe`) are documented in this file.

## [2027-01-01] — V14 Features, UI Polish & 2027 Rollover Fixes (`9e86f0b`)

### Added
- **Weekly Running Streak Pill (`index.html`, `#ovStreakPill`, `renderWeekStrip`, `9e86f0b`)**: Added a compact `🔥 Nw` consistency streak badge in the Overview **This Week** header tracking consecutive Mon–Sun weeks with ≥ 3 runs (or ≥ 80% planned km), with a tap toast showing your all-time best streak.
- **Pre-Run Smart Shoe Suggestion (`index.html`, `#briefShoeHint`, `renderBrief`, `9e86f0b`)**: Displays a 1-line suggested shoe pill inside **Today's Run Brief** before you run (`👟 Suggested: Novablast 5 · 479k`) using your active rotation helper.
- **In-App Official PB / Chip Time Editor (`index.html`, `worker/index.js`, `state.pbOverrides`, `#ytdPbEditBtn`, `9e86f0b`)**: Added a Cloudflare KV-synced inline `Edit PBs` drawer inside **YTD Personal Bests** (unlocked mode) to set or reset official chip times (`5K`, `10K`, `Half M`, `Full M`) directly from iPhone across both live and archived years.
- **Schedule Run Filter Chips (`index.html`, `renderSchedule`, `9e86f0b`)**: Added `Outdoor`, `Treadmill`, and `Long ≥10k` quick filter chips alongside `All`, `Base`, and `Speedwork` on the **Schedule** tab.

### Improved
- **Read-Only Shoe & Feel Badge in Run Details (`index.html`, `#rmReadonlyTags`, `openRunModal`, `9e86f0b`)**: Displays a compact read-only pill strip (`👟 Shoe · Feel · Condition · Note`) in **View-Only mode** when tags exist on a run, while keeping edit controls locked.
- **Cold-Sync Shimmer Skeletons, OLED Anodized Rim Bevels & Floating Dock LED (`index.html`, `9e86f0b`)**: Added subtle pulsing shimmer placeholders on cold launch (`html.is-cold-syncing`), crisp `1px` top inner-specular card bevels and higher muted-label contrast in OLED Night mode, plus a glowing TE-Orange LED indicator dot and `scale(0.94)` press spring on the bottom dock.

### Fixed
- **Garmin HRV/VO2max Range Cap & V14 Edge-Case Fixes (`worker/index.js`, `index.html`, `8321541`)**:
  - Capped Garmin `hrv-service/hrv/daily` to a rolling 28-day window (`shortStart`) and `metrics/maxmet/daily` (VO2max) to a rolling 60-day window (`vo2Start`) so neither endpoint hits Garmin's date-range 400 cap as 2027 progresses past 60 days from `PLAN_SYNC_START`.
  - Fixed the **Schedule** empty-state message for `Outdoor`, `Treadmill`, and `Long ≥10k` filters (previously showed `"No Base runs logged yet"`).
  - Enabled the **Edit PBs** button inside **YTD Personal Bests** when unlocked even on a fresh year (`2027 Live`) with `0` Garmin PBs yet, and normalized `pbOverrides`, `ytdArchives`, and `annualGoalKm` inside `loadState()`.
- **2027 Garmin Activity Fetch Limit Truncation (`worker/index.js`, `b8ad7b6`)**: Raised the Garmin activity search window from `limit=60` → `limit=200` so 2027 YTD mileage, monthly totals, and PBs never silently drop older 2027 runs once total runs since `PLAN_SYNC_START` (`2026-11-16`) exceed 60.
- **View-Only Shoe Form Selector & Dead State Cleanup (`index.html`, `b8ad7b6`)**: Fixed the mismatched `html.view-readonly #shoeAddForm` CSS selector → `.shoe-add-form` to match the rendered form class, and removed dead `selectedHmIso` state left over from the removed 12-week heatmap.

## [2026-12-31] — GPS Route Silhouette Gallery, Monthly Wall Calendar & Injury Risk Radar (`64184d0`)

### Added
- **GPS Route Silhouette Gallery (`index.html`, `#routeGalleryCard`, `renderRouteGallery`, `64184d0`)**: Added a 2-column gallery on the **Charts** tab rendering your outdoor Garmin GPS runs as glowing HR-colored silhouettes with Start/Finish dots, `Show All` toggle, and 1-tap jump into Run Details.
- **Monthly Wall Calendar View (`index.html`, `#schedMonthCalCard`, `renderMonthlyCalendar`, `64184d0`)**: Added an interactive `Mon–Sun` monthly calendar card in **Schedule** with `‹` / `›` month navigation (`Dec 2026`, `Jan 2027`, etc.), zone-colored run tiles with distance labels, sick-day indicators, and 1-tap jump to Run Details.
- **Injury & Overtraining Risk Radar (`index.html`, `#injuryRadarCard`, `renderInjuryRadar`, `64184d0`)**: Added a live physiological guardrail card at the top of the **Recovery** tab combining **ACWR Load Ratio**, **7-day HRV/RHR trend**, and **Hard-Day Density** into a green/amber/red strain meter with an actionable coaching cue.

### Improved
- **2026 Recap Story Card — 3 Switchable Centerpiece Modes & Topographic Backdrop (`index.html`, `openYtdStoryCard`, `515ea8e`)**: Unlocked the second selector bar on the 9:16 Recap Story Card with 3 live-switchable visuals (**Radar Compass** 12-month radial sunburst web, **Skyline** gradient bars + Bezier rhythm curve, and **OP-1 Mosaic** 4×3 glowing hardware sequencer pads), plus procedural topographic elevation contour waves and metallic gradient hero typography across all 3 themes (`OLED`, `Tactical`, `OP-1 Light`).
- **2026 Half Marathon PB Update (`index.html`, `e15d24a`)**: Set the 2026 **Half M** PB to `2:46:19` (`7:53/km`, `21.10 km`, `★ PR`) across both the live YTD drawer, the `2026 Archive` view, and the `2026 Recap Story Card`.
- **2026 Recap Story Card Redesign (`index.html`, `openYtdStoryCard`, `9404701`)**: Upgraded the 9:16 Year-in-Review PNG generator across all 3 themes (`OLED`, `Tactical`, `OP-1 Light`) with a giant ghost year watermark, corner registration brackets, real-world distance milestone pill (`Marathons` + `KL→PG`), a 36-tick radial Annual Goal progress dial, a unified 4-column telemetry strip (`Runs`, `Time`, `Avg/Run`, `Avg Pace`), gradient Monthly Skyline bars with a smooth Bezier rhythm curve and highlighted Peak Month pill, Trophy Case PB cards (with automatic `Q1–Q4` quarterly fallback if PBs are empty), a `Season Signature` runner archetype strip (`Active Mo`, `Best Qtr`, `Wkly Avg`), and a hardware barcode footer.

### Fixed
- **2027 Rollover & Post-Declutter Bug Fixes (`index.html`, `1cc0e37`)**:
  - Fixed `openYtdStoryCard` showing `≈ 0.0 MARATHONS · 0 TRACK LAPS` on Jan 1 before the first 2027 run (now displays `FRESH 2027 SEASON · READY TO RUN`) and included `ytdStoryMode` in the exported PNG filename (`runtrack_<yr>_recap_<mode>_<theme>.png`) so saving different centerpiece modes doesn't overwrite the same file.
  - Fixed `buildPbsFrom` returning early when an archived `2026` snapshot had `pbs: null`, ensuring the `2:46:19` Half Marathon PB always renders in `2026 Archive`.
  - Cleaned stale `"or load Demo Data"` empty-state copy in PMC, Fixed-HR, and Last Run strips plus leftover dead `.split8020-foot` CSS rules.

### Removed
- **Dashboard Declutter Pass 3 (`index.html`, `2c6e28a`)**: Trimmed `372` net lines by removing the redundant Overview **Monthly Mileage** row (`#ovMonth*`; covered by the YTD drawer), the Overview **Goal Pace @ 145 bpm** strip (`#ovGoalStrip`, `renderGoalPaceStrip`; covered by Charts), the duplicate **80/20 Intensity Split** mini-bar inside 12-Week Mileage (`#split8020*`; covered by the dedicated Z1–Z5 80/20 card), and the **GPS Route Gallery** card (`#routeGalleryCard`, `renderRouteGallery`), plus defaulted the **Recovery Log** to 7 days with a 1-tap `Show 14d` toggle (`#recLogToggleBtn`) and cleaned up their CSS.
- **Dashboard Declutter Pass 2 (`index.html`, `c7c5b7a`)**: Trimmed another `546` net lines (~28 KB) by removing the **Simulate Low Recovery** test button (`#simLowRecBtn`, `#demoSimWrap`), the **Load Demo Data** buttons & hardcoded `DEMO_PAYLOAD` sample dataset (`#loadDemoBtn`, `#bannerDemoBtn`, `loadDemoData`), the **Pre-Run Calculator** drawer (`#preRunStrip`, `renderPreRunCalc`), and leftover dead CSS rules (`.hm-*`, `.rm-cmp-*`, `.pb-trophy-*`, `.insp-box`, `.check-grid`, `.json-pre`, unused `.prerun-*` sub-classes while preserving shared `#shoeStrip` styles).
- **Dashboard Declutter Pass (`index.html`, `9624383`)**: Trimmed `548` lines of overlapping/low-use UI for a leaner iPhone layout: removed the duplicate standalone Overview PB card (`#ovPbStrip`; PBs remain inside the YTD drawer), the redundant 12-Week Consistency Heatmap on Schedule (superseded by the Monthly Wall Calendar), the Milestone Badges drawer (`#milestoneStrip`), the Ghost Pacer Run-vs-Run comparison box (`#rmCompareBox`), and the debug Worker Payload Raw JSON Inspector in Settings.

## [2026-12-30] — Year Archive Snapshot, Weekly Coach Debrief, Annual Goal, 80/20 Zones & Audit Fixes (`863e1e9`)

### Added
- **`2026` Year Archive Snapshot & Switcher (`index.html`, `state.ytdArchives`, `#ovYtdDrawer`, `863e1e9`)**: Automatically snapshots live annual mileage, 12-month breakdowns, and Personal Bests into Cloudflare KV (`state.ytdArchives`) on sync and adds a `2027 Live | 2026 Archive` year switcher inside the **YTD Mileage** drawer (including 1-tap Recap Story Card export for archived years) so 2026 stats are preserved after Jan 1.
- **Auto Weekly Coach Debrief (`index.html`, `renderSchedule`, `.wk-debrief-box`, `863e1e9`)**: Added an automatic week-over-week coach summary inside each Schedule week card (≥ 2 runs) comparing volume delta vs. prior week, normalized Pace @ 145 bpm change, Zone 2 purity %, average cardiac drift, and a tailored next-week focus cue.
- **Annual Mileage Goal & Ahead/Behind Tracker (`index.html`, `#ovYtdDrawer`, `state.annualGoalKm`, `337dd8a`)**: Added a cloud-synced yearly distance target (default `1,000 km`, editable via 1-tap `800 / 1,000 / 1,200 / 1,500 km` presets or custom input when unlocked) inside the **YTD Mileage** drawer with a progress bar, live `"expected pace today"` vertical hairline marker, ahead/behind km delta, and daily km needed.
- **Block-Wide 80/20 HR Zone Distribution (`index.html`, `#hrZone8020Card`, `renderHrZone8020`, `337dd8a`)**: Added a cumulative **Z1–Z5** time & percentage breakdown card on the **Charts** tab with a stacked polarized bar, `80%` reference hairline tick, `Easy (Z1+Z2)` vs `Mod/Hard (Z3+)` ratio pill, 5-zone hardware tiles, and automatic Z3 gray-zone coaching insight.

### Improved
- **Sliding Active Pill in Bottom Dock (`index.html`, `#navSlider`, `switchTab`, `46661f6`)**: Added a GPU-accelerated spring-gliding capsule indicator (`translate3d`) under the active bottom-dock tab for native iOS navigation feel.
- **Smart Compact Top Bar on Scroll (`index.html`, `.top-bar.is-compact`, `46661f6`)**: Slims header padding, scales the brand icon (`36px → 28px`), and tucks away the sync subtitle when scrolling past `56px` (restores below `24px` with jitter-free hysteresis).
- **Unified OP-1 Rack-Module Card Headers (`index.html`, `.card-title::before`, `46661f6`)**: Added crisp 3px vertical TE-Orange indicator bars beside every card title across all 4 tabs.

### Fixed
- **Topbar Green Accent Popover Mismatch (`index.html`, `07f004e`)**: Fixed `data-accent-pick="emerald"` → `"green"` on the quick hold-to-open topbar accent popover so tapping the green swatch properly activates `html[data-accent="green"]`.
- **Static Security Headers (`_headers`, `07f004e`)**: Added Cloudflare `_headers` (`X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy`) for `https://run.wanji.my/`.
- **Last Run Strip Missing Condition Tag (`index.html`, `renderLastRunStrip`, `46661f6`)**: Displayed saved surface/weather condition tags (`Outdoor`, `Treadmill`, `Rain`, `Cool`, `Track`) alongside feel tags on the Overview Last Run strip.
- **Story Card Share Blob Race (`index.html`, `openRunStoryCard`, `openYtdStoryCard`, `46661f6`)**: Cleared `lastStoryCardBlob` before re-rendering a new card/theme and added an instant `dataURL → Blob` fallback in the Share button so rapid theme switches never share a stale PNG.
- **Escape Key Modal Stacking (`index.html`, `46661f6`)**: Pressing `Escape` now closes only the top-most modal (`#storyCardModal` before `#runModal`) instead of dismissing both simultaneously.

## [2026-12-29] — Weekly Pacing Helper, PB Trophy Strip, HR Drift Tint, Condition Chips & YTD Recap Card (`b7497da`)

### Added
- **Weekly Target Pacing Helper (`index.html`, `#ovWeekPaceHelper`, `b7497da`)**: Added a live pacing strip inside **Block Progress** showing remaining km, days left in the week, and per-run target (or a glowing emerald `WEEK X TARGET HIT` banner once completed).
- **Personal Bests (PB) Hardware Trophy Strip (`index.html`, `#ovPbStrip`, `b7497da`)**: Surfaced a compact 4-tile machined trophy strip on **Overview** showcasing **5K PB**, **10K PB**, **Longest Run**, and **Best Aerobic EF** (tappable to inspect).
- **1-Tap Surface & Weather Condition Chips (`index.html`, `#rmFeelBox`, `.cond-pills`, `b7497da`)**: Added quick **Outdoor / Treadmill / Rain / Cool / Track** condition tags inside Run Details persisted to `state.runNotes` and automatically cloud-synced to Cloudflare KV.
- **1-Tap 9:16 YTD Year-in-Review Story Card (`index.html`, `openYtdStoryCard`, `#ytdShareCardBtn`, `b7497da`)**: Added a **Share Recap Story Card** button inside the **YTD Mileage** drawer that exports a 1080×1920 9:16 Year-in-Review PNG (Total km, Runs, Time, 12-Month glowing bar chart with Peak Month highlight, and Personal Bests) across **OLED**, **Tactical**, and **OP-1 Light** themes.

### Improved
- **Pace vs. HR Drift Dual-Line Chart (`index.html`, `openRunModal`, `.split-drift-callout`, `b7497da`)**: Added a soft emerald gradient wash beneath the pace curve, a subtle amber drift-zone tint above the Zone 2 HR ceiling, and a **1st Half → 2nd Half HR Drift** summary callout right beneath the chart.
- **Peak Month Highlight (`index.html`, `.ytd-bar.peak`, `b7497da`)**: Highlighted the highest-volume month in the expandable **YTD Mileage** bar chart with a glowing TE Orange bar.

## [2026-12-27] — UI Polish V8, Zero-Clip Schedule Table & Widget Cache Fix (`ca5254b`)

### Improved
- **Precision Dial Rings with Glowing Tip Caps (`index.html`, `setRing`, `.ring-ticks`, `.ring-tip`, `ca5254b`)**: Added subtle radial gauge ticks around all 3 **Block Progress** rings (`This Week`, `Zone 2 Comp.`, `Block Total`) plus dynamically positioned leading-edge specular tip dots with OLED night glow.
- **Frosted Hardware Pull-to-Refresh Pill (`index.html`, `initPullToRefresh`, `.ptr-pill`, `ca5254b`)**: Upgraded the iOS PWA pull-to-refresh indicator into a translucent frosted glass pill with a progressively rotating stroke-SVG arrow (`0° → 180°`) and animated sync spinner.
- **7-Day `This Week` Mini Volume Bars (`index.html`, `renderWeekStrip`, `.wk-day-bar`, `ca5254b`)**: Added proportional 3px color-coded volume bars (Z2 emerald, Drift amber, Hard rose, Speedwork purple, muted Planned) along the bottom edge of each `Mon–Sun` tile.
- **Tappable Race Predictor Key-Caps & Instant Split Targets (`index.html`, `renderRacePredictor`, `#racePredSplitDrawer`, `ca5254b`)**: Turned the `5K`, `10K`, and `Half Marathon` tiles into interactive key-caps that expand checkpoint split times and slight negative-split opening/closing pace targets on tap.
- **1-Tap 9:16 Run Story Card Studio (`index.html`, `openRunStoryCard`, `#storyCardModal`, `ca5254b`, `1559eb9`, `fe41157`)**: Added a compact **Card** button to the sticky Run Details header with **3 switchable 1080×1920 themes** (**OLED**, **Tactical Neon Orange**, **OP-1 Light**) and **3 switchable real-data centerpieces** (**Route Map** without radar clutter, **Pace Curve** area chart from km splits, and **OP-1 Performance Dial** with 60 radial ticks — replacing the synthetic HR telemetry wave), plus EF/Cadence badges, beveled metric tiles, live **Km Splits Equalizer**, Shoe pill, and native iOS Web Share / PNG download.
- **Zero-Clip Schedule Week Table (`index.html`, `.sched-wk-table`, `renderSchedule`, `e71aec2`)**: Tightened mobile column padding, switched distance cells to compact `k` notation, and shortened zone badges (`Z2`, `DRIFT`, `SPEED`, `SICK`, `PLAN`) so all 6 columns fit edge-to-edge on 390px iPhones with zero horizontal overflow.
- **Whisper-Light Chart Gridlines & Pinned Halos (`index.html`, `renderPmcChart`, `renderFixedHrChart`)**: Softened dashed chart gridlines (`0.45` opacity) and added translucent outer halos (`.chart-pin-halo`) around active pinned points.
- **Tactile OP-1 Key-Cap Press Feel (`index.html`)**: Added crisp physical press depression (`translateY(1px) scale(0.95)`) and accent-tinted rim highlights on topbar icon buttons and bottom-dock tabs.
- **Cleaner Shoe Wear Cards (`index.html`, `renderShoeStrip`, `.shoe-rem-row`)**: Added 50% / 80% milestone hairline ticks on the capsule shoe wear bar plus a color-coded `% worn` & `km left` footer on every shoe card.
- **Scrollbar-Free Modals & Sticky Header Depth (`index.html`)**: Hid default scrollbars inside bottom sheets and tables and added a soft drop shadow beneath `#runModal`'s sticky header.

### Fixed
- **Older Outdoor Runs (Week 1–4) Missing GPS Routes (`worker/index.js`, `b51d116`)**: Bumped `fitCacheKey` from `/v1/activity/` to `/v2/activity/` and required `Array.isArray(parsed.route)` on cache hits so Cloudflare automatically re-decodes and caches GPS routes for all older runs that were cached before GPS parsing was added.
- **Missing GPS Route on Outdoor Runs (`index.html`, `2183eca`)**: Preserved the `route` array from the Garmin Worker payload inside the frontend run normalizer so both the **Run Details GPS Route Map** and the **Story Card Route Map** now render live HR-colored outdoor routes; also disabled the `Route Map` toggle (labeled `No GPS`) on treadmill/indoor runs.
- **iPhone Scriptable Widget Stale Caching (`widget/RunTrackWidget.js`, `widget/RunTrackLoader.js`, `6af0ce7`)**: Added `?t=<timestamp>` cache-busting query strings and `Cache-Control: no-cache` headers to both the API payload fetch and auto-updater loader, increased request timeout to `15s`, and tightened `REFRESH_MINUTES` from `30` to `15` so iOS `NSURLSession` cannot serve stale responses.

## [2026-12-26] — OP-1 Micro-Polish V5: SVG Chevrons, Pulse Ring, Recovery Micro-Gauges & Quick Accent Swatch (`7cc6ddb`)

### Improved
- **Clean Stroke-SVG Chevrons (`index.html`, `.chev-svg`)**: Replaced text triangles (`▼` / `▸`) across **Today's Run Brief**, **Pre-Run Calc**, **Shoe Rotation**, **Milestones**, **Schedule** week headers, and **14-Day Recovery Log** rows with uniform crisp stroke-SVG chevrons that rotate smoothly on toggle.
- **Machined Segmented Controls & Filter Chips (`index.html`, `.seg-toggle`, `.sched-chip`)**: Refined Charts segmented toggles and Schedule filter chips with deeper recessed tracks, elevated active thumbs, and subtle tactile `:active` feedback.
- **Breathing Pulse Ring on Today's Slot (`index.html`, `.wk-day-cell.is-today`)**: Added a gentle breathing accent glow (`todayPulse`, respecting `prefers-reduced-motion`) on today's cell in Overview's 7-day `This Week` strip plus subtle top-sheen on completed run days.
- **Inline 3px Micro-Gauge Bars on Recovery Tiles (`index.html`, `buildRecoveryTilesHtml`, `.rec-gauge`)**: Added color-coded 3px progress gauges along the bottom edge of the **Sleep Score** and **Body Battery** tiles for instant visual readiness scanning.
- **1-Tap Hardware Accent Swatch Popover (`index.html`, `#accentPopover`, `initAccentController`)**: Hold (420ms) or right-click the topbar Theme button to pop open a frosted 4-dot swatch pill (**TE Orange**, **Signal Yellow**, **Matrix Emerald**, **Cyber Cyan**) and swap hardware finishes in one tap without opening Settings.
- **Smooth Drawers, OP-1 Sequencer Heatmap, Luminous Splits, Frosted Back-to-Top & Cold Shimmer (`index.html`, `41c945b`)**: Added `220ms` slide-reveal animations on collapsible drawers and accordions, beveled LED-pad styling on the 12-Week Consistency Heatmap, luminous gradient km split bars with a vertical avg-pace reference hairline inside Run Details, a frosted floating `↑` Back-to-Top button on deep scroll (`> 420px`), and subtle matte skeleton shimmer on cold launch before Garmin data arrives.

### Fixed
- **iOS Home Screen PWA White Top Status Bar (`index.html`, `manifest.json`, `6d8eb2a`)**: Switched static `apple-mobile-web-app-status-bar-style` from `default` to `black-translucent` and aligned `meta[name="theme-color"]` & `manifest.json` (`theme_color` / `background_color`) to true OLED black `#090908` so the Dynamic Island / status bar blends seamlessly into OLED Night mode instead of rendering an opaque white bar.

## [2026-12-25] — Flagship 10-Point Visual UI Refresh (`326e1ca`)

### Improved
- **True OLED Black Contrast (`index.html`, `html[data-theme="night"]`)**: Deepened Night mode canvas to `#090908` with `#151513` elevated cards and `#040404` deep wells so orange, emerald, and cyan rings and sparklines pop cleanly on OLED screens.
- **Pill De-Noise & Card Hierarchy (`index.html`)**: Softened informational badges (`WEEK 5 OF 12`, `5 PAIRS`, `5 / 8`, `14 DAYS`) into clean borderless tinted labels while keeping bordered pills for true status alerts; differentiated elevated Hero cards from quieter matte utility strips.
- **Borderless Soft-Glow Dock & Bottom Edge Fade (`index.html`)**: Removed the boxy border on the active bottom-dock tab pill, added a smooth vertical bottom gradient vignette (`body::after`) so scrolling cards dissolve cleanly behind the frosted dock, and tightened hero metric kerning with harmonized `14px` / `10px` radii.
- **Soft Gradient Area Washes & Ambient Readiness Glow (`index.html`, `renderPmcChart`, `renderFixedHrChart`, `buildRecSparkSvg`, `renderGoalPaceStrip`)**: Added subtle vertical gradient fills under Pace @ 145 bpm, CTL Fitness, 14-Day RHR/HRV, and Overview Goal Pace curves, radial readiness ambient tints on Today's Run Brief, and rounded capsule hardware meter bars.
- **Sticky Run Details Header & Blurred Backdrop (`index.html`, `#runModal`)**: Added `blur(8px)` modal backdrops and made the Run Details title + Close (`×`) bar sticky while scrolling through splits and Ghost Pacer comparisons.

## [2026-12-24] — GPS Route Map, Ghost Pacer, Race Countdown, Milestones & Interactive UI Suite (`87031e5`)

### Added
- **Minimalist HR-Zone GPS Route Map (`worker/index.js`, `index.html`, `parseFitActivity`, `renderRunRouteBox`)**: Extended the Cloudflare Worker's zero-dependency `.FIT` parser to decode GPS coordinates and per-point HR from Global Message 20 (`record`, downsampled to `<= 140` points, cached under FIT cache `v2`) and render a clean OP-1 route silhouette inside Run Details colored segment-by-segment by Heart Rate Zone (Z2 emerald, Drift amber, Hard rose) with Start/Finish markers.
- **Ghost Pacer Run-vs-Run Comparison (`index.html`, `renderRunCompareBox`)**: Added a live comparison card inside Run Details that auto-matches a comparable-distance run (with a selector to compare any logged run), displaying headline Pace / Avg HR / EF deltas plus a km-by-km split diff table.
- **1-Tap Smart Shoe Tagging (`index.html`, `suggestShoeForRun`, `renderLastRunStrip`)**: Learns your rotation pattern by run type (Base vs. Speedwork vs. Long) and surfaces a 1-tap `Tag <Shoe>?` pill directly on the Last Run strip whenever a newly synced run hasn't been assigned a shoe yet.
- **Race Countdown & Negative-Split Strategy (`index.html`, `worker/index.js`, `renderRaceCountdown`)**: Added a cloud-synced target race countdown (`D-##`) inside the Race Predictor card with live VDOT-projected finish time and an expandable 3-phase negative-split pacing plan (1st Third Easy → Mid Cruise → Final Kick).
- **Hardware Milestone Badges Drawer (`index.html`, `renderMilestoneStrip`)**: Added a collapsible Overview drawer with 8 auto-evaluated hardware LED badges (*1,000 km Club*, *Half Marathoner*, *80/20 Disciplined*, *Sub-6:30 @ 145*, *Cardiac Control*, *Negative Split*, *Week Streak*, *500 km Shoe*) and live progress bars.

### Improved
- **Auto-Collapse Brief After Today's Run (`index.html`, `renderBrief`)**: Automatically compacts Today's Run Brief into a celebratory 1-line strip once today's run is logged and tagged, with 1-tap expand/collapse.
- **Touch-Scrub Hairline on Charts (`index.html`, `attachChartScrub`)**: Added smooth pointer/touch dragging across both **Pace @ 145 bpm** and **Fitness/Fatigue (CTL/ATL/TSB)** charts to scrub data points live.
- **2px Top Sync Progress Bar & OLED Ring Glow (`index.html`, `#topSyncBar`, `animateCountText`)**: Added a gliding 2px orange hairline beneath the sticky header during Garmin sync, subtle OLED Night drop-shadow glow on Block Progress rings, and smooth initial count-up animation on ring readouts.

## [2026-12-23] — Cross-Tab Mobile UI Upgrade (`92d6376`)

### Improved
- **Zero-Clip 14-Day Recovery Table (`index.html`, `.rec-log-table`, `renderRecoveryTab`)**: Tightened mobile column spacing, shortened headers (`Slp`, `Dur`) and status badges (`Pending`, `Partial`, `Low`, `Valid`), and removed repeated `ms` units in HRV cells so all 7 columns fit edge-to-edge on 390px iPhones with zero horizontal overflow.
- **Compact Run Details Hero & Dynamics Strip (`index.html`, `#rmStats`, `openRunModal`)**: Replaced the 8 uniform stat tiles with a 3-column hero row (**Distance + Duration**, **Avg Pace**, **Avg / Max HR**) above a compact 4-cell running dynamics strip (**Cadence**, **Eff. Factor**, **Stride**, **GCT**), bringing the Garmin HR Zone 1–5 bar, Split & Decoupling chart, and km splits immediately into view on open.
- **De-Cluttered Charts Cards (`index.html`, `.split8020-foot`, `.pin-banner`)**: Kept the `80/20 Intensity Split` summary on one clean single line and aligned the `Schedule →` and `Details →` buttons inline inside compact pinned banners so both charts sit higher above the fold.
- **Structured Schedule Week Headers & `→ W#` Jump Pill (`index.html`, `#schedJumpActiveBtn`, `renderSchedule`)**: Switched week accordion summaries to a clean 2-tier layout (Week title + status badges over date range on the left; `km` readout + chevron right-aligned without wrapping) and added a one-tap `→ W#` pill in the filter bar to jump straight to and expand the active week.
- **Directional Tab Transitions (`index.html`, `switchTab`)**: Added subtle `180ms` directional slide-fade transitions (`tabSlideFromRight` / `tabSlideFromLeft`) matching tab order while respecting `prefers-reduced-motion`.

## [2026-12-20] — Auto-Updating iPhone Widget Loader & Cross-Device Cloud Sync (`760c298`)

### Added
- **Auto-Updating iPhone Widget Loader (`widget/RunTrackLoader.js`, `widget/README.md`)**: Added a compact, pure 7-bit ASCII 1-time Scriptable loader that fetches the latest `widget/RunTrackWidget.js` from Cloudflare (`https://iweruntrain.syazwan-ghani.workers.dev/widget/RunTrackWidget.js`), validates and caches the script locally for offline resilience, and executes it automatically so future widget updates roll out to iPhone without manual copy-paste.
- **Cross-Device Cloud Sync Backend (`worker/index.js`, `worker/wrangler.toml`)**: Added optional Cloudflare KV (`env.RUNTRACK_KV`) persistence (`GET /state` and `ADMIN_PIN`-protected `POST /state` with strict field allowlist sanitization, 128 KB size limit, and `409` stale-timestamp conflict guard), plus inline `cloud_sync_enabled` & `cloud_state` delivery in the main `GET /` sync payload (gracefully degrading when `RUNTRACK_KV` is not bound yet).
- **Dashboard Auto-Sync & Settings Controls (`index.html`)**: Automatically detects mutations to shoes, run shoe assignments, run notes, Speedwork/PR toggles, sick days, HR calibration, and plan edits, debounces silent pushes to `POST /state` using the verified Admin PIN, merges newer snapshots safely on `syncWorker()`, and adds a **Cross-Device Cloud Sync** status strip with **Push Now** / **Pull from Cloud** buttons inside Settings.
- **Widget Cloud Parity (`widget/RunTrackWidget.js`)**: Consumes `payload.cloud_state` (`prOverrides`, `autoMaxHr`, `manualMaxHr`, `manualRhr`, `planOverrides`, and `activeBlock`) so the iPhone widget's Zone 2 %, Karvonen Z2 Cap, Week target, and Block target match the web dashboard identically across devices.
- **Activated `RUNTRACK_KV` Binding (`worker/wrangler.toml`, `9308410`)**: Bound the live Cloudflare KV namespace (`RUNTRACK_KV`) so `garmin-sync` automatically persists and serves cross-device dashboard state on every deployment.
- **Full-Year Personal Bests (`worker/index.js`, `a20ef91`)**: Extended `fetchPrePlanYtdSummary` (`v2` edge cache) and YTD merge to compute `ytd.pbs` across all year-to-date runs (`longest_run`, `fastest_1k`, `fastest_3k`, `fastest_5k`, `fastest_10k`, `fastest_hm`, and Garmin `pr_runs`).
- **Public Read-Only (`?view=1`) & Scroll-Only (`?view=locked`) Share Modes (`index.html`, `a4b35cc`)**: Added two clean public viewer URL modes. `?view=1` hides all mutating controls (Settings, Sync, Edit/Reset Plan, Sick-Day actions, Shoe editing/tagging, Run Notes, Speedwork/PR toggles, Pull-to-Refresh), displays a `VIEW ONLY` header pill, and blocks `localStorage` writes & cloud pushes while still letting visitors browse tabs, toggle Light/OLED Night, and inspect YTD & km splits. `?view=locked` additionally disables all clicks inside `<main>` and auto-expands the 12-month YTD chart for a pure scroll-and-switch-tabs showcase.
- **GitHub Feature Documentation & Visual Showcase (`README.md`, `docs/hero_preview.jpg`, `docs/features_trio.jpg`, `c7c9206` / `78b769a`)**: Added a flagship visual `README.md` with badges, live read-only preview link (`?view=1`), Light/OLED Night + iPhone PWA + iOS Widget hero composite, 3-panel feature showcase (Heatmap/Sick-Day, 14-Day RHR/HRV Sparklines, `.FIT` Km Splits), native Mermaid architecture diagram, privacy guide, and 3-step self-hosting instructions.
- **Read-Only by Default + Persistent Admin PIN Unlock (`index.html`, `README.md`, `4cf464c`)**: Flipped the root dashboard URL to **Read-Only by Default** for all unauthenticated visitors (hiding Sync, Edit/Reset Plan, Sick-Day actions, Shoe add/edit/tagging, Run Notes, and Speedwork/PR toggles, and swapping the Settings gear to a subtle 🔒 Lock button). Entering `ADMIN_PIN` once per device persists owner access automatically across visits (`localStorage`), unlocks all edit controls live without reload, and auto-re-locks immediately when tapping **Lock** in Settings (or on HTTP 403). `?view=1` and `?view=locked` remain available as forced viewer previews even on unlocked owner devices.
- **Custom Domain Migration (`run.wanji.my` & `api.wanji.my`, `2a3af54`)**: Migrated `DEFAULT_WORKER_URL` (plus automatic legacy `workers.dev` migration in `loadState()`), `widget/RunTrackWidget.js`, `widget/RunTrackLoader.js`, `README.md`, `widget/README.md`, and `worker/README.md` to the custom Cloudflare domains `https://run.wanji.my` and `https://api.wanji.my`.
- **Live Personal Bests Strip inside YTD Drawer (`index.html`, `5897377`)**: Preserved `ytd.pbs` through `normalizeWorkerPayload` and added an interactive `<YYYY> Personal Bests` grid (5K PB, 10K PB, Half Marathon, Fastest 1K Split, Longest Run with Garmin PR `★` badges and tap-to-inspect run details) cleanly tucked inside Overview's expandable YTD drawer.
- **Simplified App Display Name (`index.html`, `manifest.json`, `a818a41`)**: Shortened the topbar header, `<title>`, `apple-mobile-web-app-title`, and PWA manifest `name`/`short_name` to **`RunTrack`** so it fits cleanly on iPhone headers and Home Screens without truncation.
- **Mobile UI Polish & Rich Link Preview (`index.html`, `50fd62e`)**: Tightened Today's Run Brief top row (removed duplicate `SYNCED JUST NOW` tag and aligned status pill on one single row), compacted the mobile topbar subtitle (`W5/12 · Z2 ≤ 146`) and `VIEW ONLY` pill so nothing truncates with `...`, fixed `LAST RUN` shoe-name orphan wrapping while hiding `+ Pick Shoe` in Read-Only mode, upgraded the floating bottom dock to deeper frosted glass (`blur(18px) saturate(165%)`) with tactile `:active` press feedback on interactive strips & PB tiles, and added Open Graph / Twitter Card meta tags (`og:image` → `https://run.wanji.my/docs/hero_preview.jpg`).
- **True Translucent Frosted Glass Dock (`index.html`, `975ee31`)**: Lowered `--nav-bg` and `--bar-bg` opacity in both Light Chassis (`0.66` / `0.78`) and OLED Night (`0.62` / `0.76`), bumped dock backdrop blur to `blur(22px) saturate(185%)`, added specular glass rim highlights (`--nav-border`, `--nav-outer-ring`, `--nav-inset-hi`), and switched the active tab pill to translucent glass (`--nav-active-bg`) so scrolling cards softly frost through the dock in both themes.

## [2026-12-19] — iPhone Home & Lock Screen Block Progress Widget (`05c3869`)

### Added
- **OP-1 iPhone Block Progress Widget (`widget/RunTrackWidget.js`, `widget/README.md`)**: Built a native Scriptable iOS widget matching the dashboard's OP-1 Teenage Engineering aesthetic (auto Light Chassis / OLED Night via `Color.dynamic`, `@3x` Retina anti-aliased rings via `DrawContext`, offline local JSON cache, and tap-to-open dashboard). Supports **Medium (4×2)** 3-ring Block Progress (`Week km`, `Zone 2 %`, `Block Total` + `Month · YTD` footer), **Small (2×2)**, and **Lock Screen** (`Rectangular` & `Circular`) widgets synced live from `garmin-sync.syazwan-ghani.workers.dev`.

### Fixed
- **Safari Copy-Paste UTF-8 Mojibake & Ring Label Centering (`widget/RunTrackWidget.js`, `8be5501`)**: Replaced raw UTF-8 symbols (`●`, `≤`, `·`) with pure 7-bit ASCII JS Unicode escapes (`\u25cf`, `\u2264`, `\u00b7`) so copying the script from Safari never produces `â—` / `â‰¤` / `Â·`, centered the `WEEK` / `ZONE 2` / `BLOCK` captions symmetrically under each ring, and updated `widget/README.md` to use the live Cloudflare URL.
- **iOS Dark Mode Ring Text & Track Contrast (`widget/RunTrackWidget.js`, `5fe7a40`)**: Moved ring center readouts (`21.1`, `30%`, `81`) out of static `DrawContext` PNGs into native Scriptable `WidgetText` layered over `ring.backgroundImage` (`addRingStack`), and switched ring/bar tracks to translucent neutral `Color("#888888", 0.22)` so Light Chassis and OLED Dark Mode both stay razor-crisp automatically.

## [2026-12-18] — Year-to-Date (Jan → YTD) Mileage & 12-Month Breakdown (`d07da83`)

### Added
- **True Jan 1 → YTD Garmin Mileage Aggregation (`worker/index.js`, `fetchPrePlanYtdSummary`)**: Paginates pre-plan running activities (`Jan 1 → Nov 15`, cached 24h in isolate memory + Cloudflare `caches.default` so repeat syncs make 0 extra Garmin calls) and merges them with live plan runs (`Nov 16 → today MYT`) into `payload.ytd` (`total_km`, `run_count`, `total_duration_s`, and 12-month `monthly` array).
- **Expandable YTD Mileage Strip (`index.html` — Overview Block Progress, `#ovYtdBtn`, `#ovYtdDrawer`)**: Added a compact recessed **`<YYYY> YTD Mileage`** strip right beneath Monthly Mileage showing `Jan – <Today>`, total run count, average km/run, and total km — tapping it expands a clean 12-month **J–D** bar chart with per-month km labels, current-month accent highlight, peak month, monthly average, and total running time. Also upgraded Monthly Mileage's prior-month comparison (`vs Nov`) to use the full month total from `ytd.monthly`.

## [2026-12-18] — Expandable Recovery Day Breakdown & Enhanced Run Split Bars (`d0a20c6`)

### Added
- **Expandable 14-Day Recovery Log Drawer (`index.html` — Recovery tab, `renderRecoveryTab`)**: Tapping any date row smoothly toggles a recessed inline breakdown directly underneath with a 3-color **Sleep Stages** bar (**Deep** / **REM** / **Light** durations), **Steps**, color-coded **Avg Stress**, **Body Battery Charged / Drained** (plus low), and that day's **7d RHR Baseline** delta.
- **Enhanced Km Split Bars & Fastest-Km Highlight (`index.html` — Run Details modal, `openRunModal`)**: Highlights the fastest full km in emerald (`K# ★` + tinted row frame), adds per-km pace delta vs. run average (`-10s` / `+4s`), flags late-run HR climbs (`≥ +8 bpm` vs. K1 with `↑`), and cleanly dims short finish tail laps (`< 0.5 km`) while excluding them from Fastest 1K/3K/5K and Negative Split calculations.

## [2026-12-18] — Recovery Sparklines, Steps/Stress Bar, Midnight Cleanup, FIT Cache & Rolling 7d RHR (`0320257`)

### Added
- **14-Day RHR & HRV Dual Sparkline (`index.html` — Recovery tab, `#recTrendStrip`, `buildRecSparkSvg`)**: Added an OP-1 style dual recessed sparkline strip above the 14-Day Recovery Log showing chronological 14-day RHR (accent stroke, dashed 7-day baseline, rose dots on `+3 bpm` elevated days) and HRV (emerald stroke with shaded personal balanced band), plus elevated RHR highlighting in the table.
- **Daily Steps & Avg Stress Micro-Bar (`index.html` — Recovery tab, `#recActivityStrip`)**: Surfaces live daily **Steps** and color-coded **Avg Stress** (Low / Normal / Moderate / High) with 7-day averages inside **Recovery & Readiness Detail** without adding extra cards or Overview clutter.
- **FIT File Edge & Isolate Caching (`worker/index.js`, `readCachedFit` / `writeCachedFit`)**: Caches decoded km splits and cardiac drift by `activityId` in isolate memory and Cloudflare's Cache API (`caches.default`, 30-day TTL) — making repeat syncs dramatically faster, cutting Garmin API downloads, and allowing older runs beyond the latest 10 to retain full splits & drift.
- **Rolling 7-Day RHR Baseline Computation (`worker/index.js`)**: Automatically computes the true trailing 7-day RHR baseline (`resting_hr_avg_7d`, excluding partial-wear nights) for every historical day where Garmin omits it.

### Fixed
- **Midnight "Awaiting Sleep" Cleanup (`index.html`, `renderRecoveryTab`)**: Suppresses completely empty post-midnight `today` rows from the 14-Day Recovery Log so all 14 rows stay populated with real data (showing `14 days · <Date> awaiting` in `#recDaysPill`), and labels incomplete today rows `Awaiting sleep` instead of `Valid`.

## [2026-12-17] — `garmin-sync` Worker: Full 14–28 Day RHR Fix (`73485fb`)

### Fixed
- **Garmin Personal API `v2/dailysummaries` Parsing (`worker/index.js`, `mergeSummaryRow`)**: Added `numVal` unwrapper and support for Garmin Personal API v2's actual nested field names (`heartRate.restingValue`, `stress.avgLevel`, `movement.steps.value`, `bodyBattery.maxValue/minValue/chargedValue/drainedValue`) and switched the `v2/dailysummaries` query to the rolling 28-day `shortStart` window so it stays within Garmin's 28–31 day range cap.
- **Automatic 14-Day RHR Backfill Fallback (`worker/index.js`)**: Added a conditional parallel backfill via `/usersummary-service/usersummary/daily?calendarDate=...` for any dates in the last 14 days still missing `resting_hr` (0 extra subrequests when `v2/dailysummaries` covers RHR; ≤ 12 subrequests otherwise, safely under Cloudflare's 50-subrequest limit), plus extra diagnostics in `?debug=1`.
- **Cloudflare Dashboard Variables Preservation (`worker/wrangler.toml`, `5ccd01c`)**: Added `keep_vars = true` so `npx wrangler deploy` preserves all Cloudflare Dashboard environment variables and secrets on every push.

## [2026-12-17] — `garmin-sync` Cloudflare Worker Folder Scaffold (`5b8b772`)

### Added
- **Worker Scaffold (`worker/wrangler.toml`, `worker/index.js`, `worker/README.md`)**: Created a dedicated `worker/` directory for managing `garmin-sync` via Cloudflare Workers Git integration (`Root directory: worker`) with a placeholder entrypoint and setup instructions keeping all secrets strictly inside Cloudflare Dashboard.

## [2026-12-17] — Persistent Local RHR Cache & Bulk Garmin RHR Parser (`5016f48`)

### Added
- **Persistent Local RHR Cache (`index.html`, `state.rhrCache`)**: Added `harvestRhrCache` and `mergeRecoveryWithRhrCache` in `syncWorker` and `loadState` so daily `resting_hr`, `resting_hr_avg_7d`, and `worn_min` values synced from Garmin are preserved in `localStorage` (up to 90 days) instead of being wiped to `null` once a date rolls past the Worker's 2-day daily-summary window. Demo Mode data is strictly isolated and never pollutes `rhrCache`.
- **Future-Proof Bulk RHR Ingestion (`index.html`, `normalizeWorkerPayload`)**: Extended `SEPARATE_ARRAYS` (`rhr_history`, `rhrHistory`, `resting_hr_history`) and added direct parsing for Garmin's bulk `allMetrics.metricsMap.WELLNESS_RESTING_HEART_RATE` (`metricId=60`) payload shape so any future Worker bulk-RHR upgrade populates automatically.

## [2026-12-17] — Monthly Mileage on Overview & iOS Floating Dock Scroll Fix (`2443944`)

### Added
- **Monthly Mileage Micro-Footer (`index.html` — Overview tab)**: Added a compact calendar-month mileage readout inside the **Block Progress** card (`<Mon> <YYYY> Mileage`) showing total km logged this month, run count, % of monthly planned km (or average km/run), and comparison vs. the prior month when available.

### Fixed
- **iOS Safari Fast-Scroll Floating Dock Sticking (`index.html`)**: Replaced `overflow-x: hidden` on `body` with `overflow-x: clip` (preventing WebKit from creating a nested scroll container that detaches `position: fixed; bottom` elements during fast momentum scrolling), promoted `.bottom-nav` to its own GPU compositing layer (`translate3d(0, 0, 0)`, `backface-visibility: hidden`, `will-change: transform`), and tuned `backdrop-filter` to `blur(12px)` for smooth 120fps scrolling.

## [2026-12-17] — White OP-1 Dot-Matrix Runner App Icon (`5edc26b`)

### Changed
- **App Icon (`icon.jpg`, `index.html`, `manifest.json`)**: Switched the OP-1 Dot-Matrix Runner icon to a crisp pure white background (`#ffffff`) with matte charcoal body dots and TE orange head/motion trails (`512×512`, `30.6 KB` optimized progressive JPEG), updated `.brand-icon` background to `#ffffff`, and bumped cache-busting links to `?v=3`.

## [2026-12-15] — Shoe Rotation Tracker & Post-Run 1-Tap Shoe Picker (`d6e24fb`)

### Added
- **Preloaded 5-Shoe Rotation (`index.html`, `SEED_SHOES`)**: Seeded with your exact Strava gear mileages (**Adidas Adizero Evo SL** `456 km`, **ASICS Novablast 5 Midnight/Orange** `479 km`, **ASICS Superblast 3 Cobalt** `215 km`, **Nike Vaporfly Next% 3 Vivid Purple** `5 km`, and **ASICS NovaBlast 3** `623 km`), persisted locally in `state.shoes` & `state.runShoes` without needing Garmin gear setup.
- **Instant Post-Run Shoe Picker (`index.html` — Today's Run Brief)**: As soon as a completed run syncs for today, **Today's Run Brief** displays a 1-tap **`Which shoe did you run in?`** pill strip; picking a shoe adds today's km live and collapses to a clean 1-line summary with a `Change` option.
- **Run Details Shoe Selector & Last Run Hint (`index.html`)**: Added a **`Shoe Used`** 1-tap picker inside the **Run Details** bottom sheet so any past or current run can be tagged or reassigned anytime, plus a live shoe badge (or `+ Pick Shoe` accent hint when untagged) on the Overview **Last Run** bar.
- **Collapsible Shoe Rotation Drawer (`index.html` — Overview tab)**: Compact 1-line hardware strip below **Last Run** that expands to show wear progress bars (emerald / amber / rose), live `total / max km`, inline **`+ Add Shoe`**, and per-shoe **`Edit` / `Retire` / `Delete`** controls.

## [2026-12-14] — Swipe-Down Sheets, Tappable Mileage Bars, Accent Switcher & Run Feel Notes (`2606e68`)

### Added
- **Swipe-Down to Dismiss Bottom Sheets (`index.html`)**: Added native finger-tracking vertical drag physics (`initBottomSheetSwipe`) on the grab handle and top header of the Run Details, Settings, and Lock bottom sheets (`> 85px` drag or downward flick dismisses smoothly; lighter pull springs back).
- **Tappable 12-Week Mileage Bars (`index.html` — Charts tab)**: Added `#mileagePin` tap-to-pin readout banner and interactive column hitboxes on every stacked week bar showing `W# · actual / plan km (%) · Base km (%) · Speed km (%)`, a highlighted column frame, and a 1-tap `Schedule` shortcut.
- **Hardware Accent Finish Switcher (`index.html` — Settings modal)**: Added a 4-dot LED finish picker (**TE Orange**, **Braun Yellow**, **Signal Green**, **Ice Cyan**) persisted in `localStorage` (`runtrackiwe_accent`) with zero-flash `<head>` bootstrap and full Light Chassis + OP-1 OLED Night contrast parity.
- **Run Feel Tag + 1-Line Note (`index.html` — Run Details sheet)**: Added a compact 4-pill feel selector (`Fresh`, `Smooth`, `Heavy`, `Hot & Humid`) plus auto-saving 1-line note persisted in `state.runNotes` (`localStorage`), with the saved feel tag also surfaced subtly on the Overview **Last Run** bar.

## [2026-12-10] — OP-1 Dot-Matrix Runner App Icon (`a383f70`)

### Changed
- **App Icon (`icon.jpg`, `index.html`, `manifest.json`)**: Replaced the app icon with the minimalist **OP-1 Dot-Matrix Runner** (`512×512`, `32.6 KB` optimized progressive JPEG) featuring a matte OLED black background, off-white LED dot-matrix runner, and TE orange head/motion trail, plus `?v=2` cache-busting on header, favicon, Apple touch icon, and PWA manifest entries.

## [2026-12-10] — Minimalist UI Polish: Floating Dock, SF Mono & iOS Bottom Sheets (`b5684ea`)

### Changed
- **Floating Hardware Dock (`index.html`)**: Replaced the full-width bottom bar with a frosted floating rounded dock (`18px` radius, `max-width: 460px`), recessed active pill, and glowing TE orange LED indicator dot under the active tab.
- **Decluttered Header (`index.html`)**: Removed the redundant top countdown banner (~44px reclaimed on every screen) and merged live `W#/12 · Z2 ≤ ###` directly into `#headerSyncMeta` alongside sync freshness.
- **Native `SF Mono` Instrument Readouts (`index.html`)**: Added `--font-mono` (`ui-monospace` / `SF Mono`) across all numeric readouts, paces, HR ceilings, pills, kickers, chart ticks, and tables while preserving clean system sans-serif for readable prose.
- **Monochrome 1.8px SVG Chrome Icons (`index.html`)**: Replaced header, Pre-Run Calc, and modal chrome emojis (`⚙️`, `🌙`, `☀`, `◐`, `⚡`, `🔒`, `🔓`, `✕`) with crisp monochrome SVG line icons across Light Chassis and OP-1 OLED Night modes.
- **Fluid Motion & iOS Bottom-Sheet Modals (`index.html`)**: Added a subtle `170ms` fade-lift transition (`@keyframes tabReveal`) when switching tabs, plus iOS-style bottom-sheet slide-up modals with grab handles on mobile (`prefers-reduced-motion` aware).

## [2026-12-07] — Overview Micro-Modules: 7-Day Strip, Goal Pace Sparkline & Last Run Bar (`abef7d4`)

### Added
- **This Week 7-Day Strip (`index.html` — Overview tab)**: Compact `Mon`–`Sun` hardware tile row showing logged km color-coded by HR zone/Speedwork, dashed upcoming planned km, cyan `×` sick days, rest days, and a TE orange outline on **Today**. Tap any logged day to open its Run Details modal directly, or tap any unlogged day to jump to Schedule.
- **Goal Pace Mini-Bar (`Pace @ 145 bpm`, `index.html` — Overview tab)**: Sleek 1-row clickable strip displaying latest normalized **Pace @ 145 bpm**, improvement delta (`▼ Xs faster` / `✓ Goal Hit`), a live inline SVG sparkline with dashed goal reference line, and a hairline progress bar toward `6:00/km`. Tapping jumps straight to the Fixed-HR chart in Charts.
- **Last Run 1-Line Bar (`index.html` — Overview tab)**: Single-row bar surfacing the most recent synced run (`date · distance · pace · avg HR` + zone badge pill) that opens the full Run Details modal (splits, decoupling, HR zones, Speedwork toggle) in 1 tap from Overview.

## [2026-12-07] — Minimalist Cut & Aesthetic Polish (`15d2fdd`)

### Changed
- **1-Screen Overview (`index.html` — Overview tab)**: Replaced the duplicate 5-tile Recovery block with a sleek clickable **1-Row Readiness Strip** (`Sleep · Body Batt · RHR · HRV`, tapping jumps directly to the Recovery tab) and refined **Block Progress** around the 3 circular performance rings (`Week km · Zone 2 % · Block km`) with calmer card spacing (`16px` padding / `14px` rhythm).
- **4 Hero Charts (`index.html` — Charts tab)**: Streamlined Charts to 4 high-signal cards in priority order: **12-Week Mileage + 80/20 Split**, **Pace at Fixed HR (145 bpm)** with an integrated 2-stat **Cardiac Drift & Avg Efficiency** micro-footer, **Fitness, Fatigue & Form (CTL/ATL/TSB)**, and **Race Time & Speedwork Paces** with a live **Garmin VO2 Max + delta pill** in the header.
- **Focused Schedule & Recovery Tabs (`index.html`)**: Kept Schedule strictly to the **12-Week Consistency Heatmap** and **Weekly Plan & Run Log** (`All / Base / Speedwork` filter, `✎ Edit Plan`, `🤒 Sick` Auto-Rescheduler, and Run Details split modal), and Recovery strictly to **Today's Recovery Detail** and the **14-Day Recovery Log**.

### Removed
- Removed 9 redundant/low-use cards and ~1,066 lines of clutter: **Kaiju XP & Badges**, **Aerobic Base KPIs**, **Pace vs. Avg HR**, **Side-by-Side Run Comparator**, **Running Form card** (dynamics remain inside each Run Details modal), standalone **VO2 Max Trend**, standalone **Aerobic Stability & Efficiency**, **Block Trajectory & Goal ETA**, **Season Archive & Block Manager**, and **Recovery → Performance Lab**.

## [2026-12-06] — Return-to-Run Guard, 80/20 Split & VDOT Race Predictor (`c6b99d6`)

### Added
- **Post-Sick Return-to-Run Guard (`index.html` — Overview Run Brief)**: Automatically connects to `state.sickDays` in `renderBrief` to protect the first 1–2 runs within 1–3 days after any `🤒 Sick` day (or within 5 days if resting HR stays elevated `≥ +3 bpm` above the 7-day valid baseline). Applies a gentler **`-5 bpm` HR cap**, scales planned sessions (`> 4 km`) to a ~75% easy shakeout (also synced into the Pre-Run Calculator), and surfaces a **`🛡️ RETURN-TO-RUN`** badge while letting severe Red sleep deficits (`-10 bpm`) take precedence when both apply.
- **80/20 Base vs. Speedwork Split + Stacked Weekly Mileage Bars (`index.html` — Charts tab)**: Upgraded the **12-Week Mileage** card with a live **80/20 Intensity Split** recessed bar (Aerobic Base km vs. Speedwork km), an `80%` TE orange target notch, and dynamic readiness pills (`On Target (80/20)` at `≥ 78%` Base, `Slightly Hard`, or `High Intensity`). Weekly bars now stack **Base** (`var(--emerald)`) and **Speedwork** (`var(--purple)`) cleanly with an active-week TE orange dashed target outline and legend.
- **Race Time & Speedwork Paces Predictor (`index.html` — Charts tab)**: Added a Jack Daniels **VDOT** prediction card projecting **5K**, **10K**, and **Half Marathon (21.1K)** finish times + race paces along with 5 training pace zones (**Easy**, **Marathon/Steady**, **Threshold**, **Interval**, and **Repetition**). Includes a segmented **`Garmin VO2` / `Live Base`** toggle to switch between latest Garmin VO2 Max potential and a conservative estimate anchored to recent **Pace @ 145 bpm** and Karvonen `%HRR`.

## [2026-12-05] — Sick Day Auto-Rescheduler (`d365ceb`)

### Added
- **Sick / Recovery Day Auto-Rescheduler (`index.html`)**: Mark any planned day as **🤒 Sick** from either the **12-Week Consistency Heatmap** detail bar or any **Planned** row in the **Schedule** weekly tables, with 3 safe one-tap auto-reschedule modes:
  - **Move to Open Day**: Automatically shifts the missed run to the next open rest day in the same week (or the following week if none remain).
  - **Split (≤ +2 km/run)**: Gently distributes the missed mileage across up to the next 4 upcoming planned runs, capped at `+2 km` per session to prevent post-illness spikes (safely dropping any excess).
  - **Skip Safely**: Marks the day protected (`🤒 Sick`) and removes that run's km from the target so compliance and trajectory aren't penalized.
- **Exact Reversible Undo & Ledger (`state.sickDays`)**: Every sick reschedule records an exact reversible change ledger so tapping **↺ Undo** restores the original planned day and reverses only that sick day's moves/splits without affecting other edits.
- **Heatmap & Run Brief Integration (`index.html`)**: Added a distinct dashed cyan `×` Sick Day indicator + legend swatch on the 12-Week Consistency Heatmap, rest-day sick marking, and a **`🤒 SICK DAY`** protected recovery card in Today's Run Brief when today is marked sick.

## [2026-12-05] — Training Analytics & Planning Suite (`ca49d3a`)

### Added
- **Fitness, Fatigue & Form Engine (`index.html` — Charts tab)**: Banister TRIMP aerobic load engine computing daily **Fitness (42d CTL)**, **Fatigue (7d ATL)**, **Form (TSB = CTL − ATL)**, and **Acute:Chronic Load Ratio**, plotted on an interactive tap-to-pin TE oscilloscope chart with readiness zone pills (`Fresh / Ready`, `Optimal Build`, `Heavy Build`, `Overreaching`).
- **Recovery → Performance Correlation Lab (`index.html` — Recovery tab)**: Cross-references Aerobic Base runs against overnight Garmin recovery (**Sleep Score**, **Body Battery**, **HRV Readiness**, and **7d RHR Guard**), surfacing average Easy Pace, Efficiency Factor (EF) deltas, and an automated top-signal takeaway banner.
- **Deep Split & Aerobic Decoupling Analyzer (`index.html` — Run Details modal)**: Added a dual-axis km-by-km **Pace + HR SVG chart**, automatic **1st-half vs. 2nd-half Pa:HR Aerobic Decoupling %** calculation, pacing discipline badge (`Negative Split`, `Even Pacing`, `Fade`), and **Fastest 1K / Best 3K / Best 5K** rolling split highlights.
- **Block Trajectory Simulator & Adaptive Schedule Editor (`index.html` — Schedule tab)**: Added projected 12-week finish volume + **Goal Easy Pace ETA** (linear regression on Pace @ 145 bpm), plus an inline **✎ Edit Plan** mode to move planned run days (`Mon`–`Sun`), adjust km (`−`/`+`), add/remove runs, or reset individual weeks/the full plan (`state.planOverrides`).
- **Multi-Block Season Archive & Comparison (`index.html` — Schedule tab)**: Snapshot or archive completed 12-week blocks, start a new progressive 12-week block with custom name, start Monday, Week 1 volume, and goal easy pace (`state.activeBlock` & `state.blockArchives`), compare blocks side-by-side (Volume, Z2 %, Easy Pace, Best @145, VO2 Δ), and restore Default Block 1 anytime.

## [2026-12-05] — Mobile Quality-of-Life Upgrades (`43687c8`)

### Added
- **Pull-to-Refresh Sync (`index.html`)**: Swipe down from the top of the page to reveal a TE Hardware pull pill (`Pull to Sync` → `Release to Sync` → `Syncing…`) and trigger Garmin sync with an overlap guard (`isSyncing`).
- **Live "Last Synced" Header Indicator (`index.html`)**: Added a persistent sync-freshness subline (`Synced just now` / `Synced Xm ago` / `Syncing…`) beneath the header title, auto-refreshing every 60 seconds and on returning to the app (`visibilitychange`).
- **Swipe Between Tabs (`index.html`)**: Added horizontal touch-swipe navigation across `Overview → Charts → Schedule → Recovery` while ignoring modals and horizontally scrollable tables/inputs.
- **Auto-Scroll to Current Week (`index.html`)**: Switching to the **Schedule** tab smoothly scrolls straight to the active week card (`details.wk-card.active-wk`) beneath the sticky header.
- **Quick Schedule Filter Chips (`index.html`)**: Added `All`, `Base`, and `Speedwork` filter chips with live run counts above the weekly schedule list, auto-expanding matching weeks when filtered.
- **Tap Countdown Pill → Jump to Goal Chart (`index.html`)**: Converted the top milestone countdown pill into a clickable button (`↗`) that jumps directly to the **Pace at Fixed HR (145 bpm)** chart with a brief TE orange highlight flash.

## [2026-12-05] — Auto OP-1 OLED Night Mode (`5c9b885`)

### Added
- **Automatic iOS/System Dark Mode (`index.html`)**: Added an **OP-1 OLED Night** palette (`#121210` matte OLED chassis, `#1b1b18` surfaces, `#ff5a14` TE orange, `#4ade80` emerald) that automatically follows iPhone/system Dark Mode via `prefers-color-scheme: dark` with a live `matchMedia` listener and zero-flash `<head>` bootstrap.
- **3-State Header Theme Button (`index.html`)**: Added a compact header toggle (`◐` Auto → `☀` Light Chassis → `🌙` OP-1 OLED Night) persisted in `localStorage` (`runtrackiwe_theme_mode`).
- **Dynamic iOS Status Bar Sync (`index.html`)**: Dynamically updates `<meta name="theme-color">` (`#eceae2` ↔ `#121210`) and `apple-mobile-web-app-status-bar-style` (`default` ↔ `black-translucent`) when switching modes.

### Changed
- **Theme-Aware Charts & UI Components (`index.html`)**: Migrated all SVG charts (Pace vs. Avg HR, VO2 Max, 12-Week Mileage, Pace @ 145 bpm), performance rings, legend dots, Running Form bars, HR Zone 1–5 bars, Km-by-Km split bars, heatmap cells, bottom nav, and modals to CSS variables so every component adapts seamlessly between Light Chassis and OP-1 OLED Night.

## [2026-12-05] — Speedwork Toggle (`d0dfadb`)

### Changed
- **Run Details Toggle (`index.html`)**: Replaced the `PR / Hard` button with a tactile **Speedwork** toggle switch (`Speedwork Off` / `Speedwork On`) with `role="switch"` and `aria-checked` state, preserving existing `localStorage` overrides.
- **Dashboard Labels (`index.html`)**: Updated related labels across the UI from `PR / Hard` / `PR` to `Speedwork` (zone badge pill, Aerobic Base KPI excluded counter, Pace vs. Avg HR `Show Speedwork` filter and readout, Run Comparator `[Speedwork]` tag, and 12-Week Consistency Heatmap legend).

## [2026-12-02] — TE Hardware App Icon (`b5047ef`)

### Changed
- **App & PWA Icon (`icon.jpg`)**: Replaced the previous dark-theme icon (`2048×2048`, 1.64 MB) with the new **TE Hardware UI** `512×512` JPEG icon (88.4 KB), matching the `#eceae2` theme and significantly reducing asset size for faster PWA and Home Screen loading.

## [2026-12-02] — TE Hardware UI Edition (`2871244`)

### Changed
- **Visual Redesign (`index.html`)**: Migrated from the dark slate (*Godzilla / Kaiju*, `#0b1120`) palette to the **Teenage Engineering / Braun Hardware** light theme:
  - Warm chassis background (`#eceae2`) with subtle dot-grid texture, matte card surfaces (`#f7f6f1`), crisp hardware borders (`#cbc6b8` / `#a9a392`), and high-contrast ink typography (`#181816`).
  - Introduced signature TE orange (`#ff4d00`) primary accents, status dots on section headers, tactile button press states, and recessed instrument wells for recovery tiles and performance rings.
  - Restyled sticky hardware header, milestone countdown pill, offline banner, and Today's Run Brief instrument panel.
- **Charts & Data Visualizations (`index.html`)**: Updated SVG trend paths, pinned tooltips, weekly/block/Z2 progress rings, running form meters (cadence, ground contact time, stride), Garmin HR Zone 1–5 bars, and km-by-km split bars to match the light hardware color tokens.
- **PWA Metadata (`manifest.json`, `index.html`)**:
  - Updated `background_color` and `theme_color` in `manifest.json` from `#0b1120` to `#eceae2`.
  - Updated `<meta name="theme-color">` to `#eceae2` and `apple-mobile-web-app-status-bar-style` from `black-translucent` to `default`.

## [2026-12-02] — Initial Release (`2572cbc`)

### Added
- Initial Cloudflare Pages–ready PWA release of the **12-Week Aerobic Base — Garmin Auto-Sync Dashboard** (`index.html`, `manifest.json`, `icon.jpg`).
