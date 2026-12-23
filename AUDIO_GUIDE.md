# Audio Assets Guide (Playgama Requirement 3.3.2)

Playgama catalog moderation requires **real compressed `.mp3` or `.ogg` audio files** (not code-synthesized Web Audio tones).

`src/game/AudioEngine.ts` automatically loads and plays any of these files as soon as they exist in `public/audio/`:

| File | What it plays | Suggested CC0 Source |
|---|---|---|
| `public/audio/bgm_ambient.mp3` | Soft looping ambient acoustic/piano music | Pixabay / OpenGameArt / Freesound (CC0) |
| `public/audio/sfx_ring.mp3` | Bright chime when flying through a golden ring | Freesound (CC0) |
| `public/audio/sfx_star.mp3` | Sparkle pickup sound for Origami Stars | Freesound (CC0) |
| `public/audio/sfx_boost.mp3` | Soft wind-whoosh for Space / Draft boost | Freesound (CC0) |
| `public/audio/sfx_nearmiss.mp3` | Crisp air-swoosh on Close Call / wing-skim bounce | Freesound (CC0) |
| `public/audio/sfx_crash.mp3` | Gentle paper crumple / thud on crash | Freesound (CC0) |

After dropping the files in `public/audio/`, run `npm run build:playgama` (and `npm run build:crazygames`). They are bundled straight inside the archive with zero extra code changes.
