# Audio Assets & CC0 License Record (Playgama Requirement 3.3.2)

All 6 compressed `.mp3` audio files bundled in `public/audio/` are sourced from **CC0 1.0 Universal (Public Domain)** releases on OpenGameArt.org (commercial use permitted, no attribution required, normalized with FFmpeg):

| Bundled File | Role | Source & License |
|---|---|---|
| `public/audio/bgm_ambient.mp3` | 67s looping chill ambient soundtrack | *Chill (Loopable)* by Pro Sensory — [OpenGameArt](https://opengameart.org/content/chill-loopable) (**CC0 1.0**) |
| `public/audio/sfx_ring.mp3` | Golden ring chime | *Completion sound* — [OpenGameArt](https://opengameart.org/content/completion-sound) (**CC0 1.0**) |
| `public/audio/sfx_star.mp3` | Origami Star pickup sparkle | *Plingy Coin* — [OpenGameArt](https://opengameart.org/content/plingy-coin) (**CC0 1.0**) |
| `public/audio/sfx_boost.mp3` | Wing-tuck draft boost whoosh | *Air whoosh* — [OpenGameArt](https://opengameart.org/content/air-whoosh) (**CC0 1.0**) |
| `public/audio/sfx_nearmiss.mp3` | Close Call / Shield Bounce chime | *Interface Sounds* (`glass_005`) by Kenney — [OpenGameArt](https://opengameart.org/content/interface-sounds) (**CC0 1.0**) |
| `public/audio/sfx_crash.mp3` | Recorded paper crumple on crash | *Various Paper Sound Effects* (`paper_crushed_-_1`) by Luckius — [OpenGameArt](https://opengameart.org/content/various-paper-sound-effects) (**CC0 1.0**) |

Loaded via `BUNDLED_AUDIO_MANIFEST` in `src/game/AudioEngine.ts` through Web Audio (`masterGain`) so platform mute and ad mute take effect within 1 frame.
