# RunTrack iPhone Widget (Scriptable)

An OP-1 Teenage Engineering–styled **iPhone Home Screen & Lock Screen widget** showing your live **12-Week Block Progress** (`Week km`, `Zone 2 %`, `Block Total`, `Monthly km`, and `YTD km`) synced directly from `https://garmin-sync.syazwan-ghani.workers.dev`.

## Supported Widget Sizes
- **Medium (4×2 — Recommended):** Full 3-ring **Block Progress** instrument (`Week km` · `Zone 2 %` · `Block Total`) + `Month · YTD` hardware footer.
- **Small (2×2):** Compact `W#/12` + `Z2%` header, center Week km ring, Block Total bar, and YTD footer.
- **Lock Screen (Rectangular & Circular):** Clean monochrome iOS Lock Screen progress widgets.

Automatically switches between **Light Chassis** and **OP-1 OLED Night** with iOS Light/Dark Mode, caches data offline, and opens your live dashboard when tapped.

## 2-Minute iPhone Setup (Auto-Updating — Paste Once Forever)

1. Install **Scriptable** (free on the iOS App Store).
2. Open the **Auto-Updating Loader** link on your iPhone and copy all of it:
   `https://iweruntrain.syazwan-ghani.workers.dev/widget/RunTrackLoader.js`
   *(Prefer standalone without auto-updates? Copy `https://iweruntrain.syazwan-ghani.workers.dev/widget/RunTrackWidget.js` instead.)*
3. Open **Scriptable** → tap **`+`** (top right) → paste the script → tap the title at the top and rename it to **`RunTrack`** → tap **Done**.
   *(Optional: tap the ▶ Play button once to preview the Medium widget immediately.)*
4. Go to your **iPhone Home Screen** → long-press empty space → tap **`+`** (or **Edit → Add Widget**) → search **Scriptable** → pick **Medium** (or **Small**) → **Add Widget**.
5. Tap the newly added Scriptable widget → set **Script** to **`RunTrack`** and **When Interacting** to **Open URL** (or **Run Script**).

That's it — iOS refreshes your Block Progress in the background every ~30 minutes, caches the script & data offline, and **automatically pulls future widget updates** whenever new changes are pushed to GitHub!
