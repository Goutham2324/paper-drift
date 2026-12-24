# Paper Drift — Multi-Portal Submission & Monetization Kit (v2.4.1)

All builds below include the **v2.4.1** release: **Endless Sky Drift**, **3 Paper-Shield Hearts**, **Rolling Micro-Bounties**, **6 Discoverable Skyline Wonders**, **5 Stages**, **Hangar Unlocks**, and **6 CC0 1.0 `.mp3` audio files** (`AUDIO_GUIDE.md`).

### Ready-to-Use Local Assets
- **Playable Link (Live):** https://playgama.ai/play/oosuzuhfynho3n
- **Gameplay Video (9.5s, 720p H.264):** `portal-assets/paper-drift-x-gameplay.mp4`
- **Covers:**
  - Landscape (`1920x1080`): `portal-assets/cover-landscape-1920x1080.png`
  - Portrait (`1080x1920`): `portal-assets/cover-portrait-1080x1920.png`
  - Square (`800x800`): `portal-assets/cover-square-800x800.png`
- **Builds (rebuilt with `npm run build:<portal>`):**
  - Playgama (`Bridge v2.5.3`): `paper-drift-playgama.zip` (~1.3 MB)
  - CrazyGames (`SDK v3`, submit **Jan 10**): `paper-drift-crazygames.zip` (~1.3 MB)
  - Poki (`SDK v2`): `paper-drift-poki.zip` (~1.3 MB)
  - itch.io / Newgrounds / Coolmath preview (Standalone): `paper-drift-itch.zip` (~1.3 MB)

---

## 1. Poki Submission (`https://developers.poki.com/`)

Poki curates games via a short pitch form first — you do **not** upload a zip until they invite you into Poki for Developers.

- **Game Title:** `Paper Drift`
- **Playable Link:** `https://playgama.ai/play/oosuzuhfynho3n` *(or your GitHub Pages / itch.io link)*
- **Gameplay Video:** Attach or link `portal-assets/paper-drift-x-gameplay.mp4` (or your X post `https://x.com/Goutham_swejan/status/2135429998169530418`)
- **Genre / Tags:** `3D`, `Arcade`, `Flying`, `Skill`, `Relaxing`, `Endless`, `Desktop + Mobile`
- **Pitch / Description (copy-paste):**
  > Paper Drift is a lightweight (~1.3 MB) 60 FPS 3D origami paper-plane arcade game built in Three.js and TypeScript for desktop and mobile landscape. Players glide across a sunlit bedroom loft, an architect's studio, and a golden-hour harbor skyline with real-time planar water reflections and custom sculpted landmarks.
  >
  > Core loop: **Endless Sky Drift** (45s sky clock with +7s per ring, 1x–5x combos, wave gates, and mood shifts), **3 Paper-Shield Hearts** for forgiving bounce flow, **rolling in-flight micro-bounties**, **6 discoverable skyline wonders**, **5 progressive stages**, and a **Hangar** to unlock new paper planes, wingtip trails, and upgrades.
  >
  > Poki SDK v2 (`gameLoadingFinished`, `gameplayStart/Stop`, `commercialBreak`, `rewardedBreak`) is already integrated (`npm run build:poki`), with instant audio muting and responsive mobile touch controls.
- **When Poki accepts:** Run `npm run build:poki` and upload `paper-drift-poki.zip` in Poki Inspector.

---

## 2. Coolmath Games Submission (`https://www.coolmathgames.com/submit-a-game`)

Coolmath Games loves clean, non-violent, family-friendly skill/physics games — Paper Drift is a natural match.

- **Game Title:** `Paper Drift`
- **Category:** `Skill` / `Arcade` / `Physics`
- **Playable URL:** `https://playgama.ai/play/oosuzuhfynho3n` *(or your itch.io URL once live)*
- **Short Pitch (copy-paste):**
  > Hi Coolmath Games team! I'm submitting **Paper Drift**, a 100% family-friendly 3D origami gliding skill game running smoothly at 60 FPS in any browser (~1.3 MB total, desktop + mobile landscape).
  >
  > Players use dive-and-climb glider physics (WASD/Arrows or mobile thumbstick + Draft boost) to ride thermal updrafts, thread a suspension bridge over reflective jade water, chain infinite golden rings in Endless Sky Drift, clear 5 handcrafted stages across miniature worlds, and unlock new paper planes in the Hangar. No violence, no external logins, crisp CC0 audio, and built cleanly in Three.js/TypeScript.
  >
  > Would love to discuss rev-share or non-exclusive licensing for Coolmath Games!

---

## 3. itch.io Quick Launch (`https://itch.io/game/new`) — Ready Today

1. Set **Kind of project:** `HTML` and upload `paper-drift-itch.zip`.
2. Check **"This file will be played in the browser"**, viewport **`1280 × 720`**, enable **Fullscreen button** and **Mobile friendly**.
3. Set **Pricing:** `$0 or donate` (Pay What You Want).
4. Upload `portal-assets/cover-landscape-1920x1080.png` as the cover and screenshots from `portal-assets/`.
5. **Tagline:** `Glide a paper plane across sunlit rooms, studios & a shimmering harbor skyline in 60 FPS 3D.`
6. **Tags:** `3d`, `arcade`, `flying`, `paper-plane`, `relaxing`, `threejs`, `endless`, `browser`

---

## 4. CrazyGames (`https://developer.crazygames.com/`) — Submit Jan 10

- Holiday pause ends **Jan 10**.
- Upload `paper-drift-crazygames.zip` (already built with **CrazyGames SDK v3** + all **6 CC0 `.mp3` audio files** + **v2.4.1** retention loop!).
- Covers ready in `portal-assets/` (`1920x1080`, `1080x1920`, `800x800`).
