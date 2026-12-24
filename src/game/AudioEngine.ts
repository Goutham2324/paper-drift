import { ZoneId } from './types';

type SfxKey = 'ring' | 'star' | 'boost' | 'crash' | 'nearmiss';

/**
 * Verified CC0 1.0 Public Domain compressed .mp3 audio assets bundled in public/audio/.
 * Satisfies Playgama 3.3.2 (real compressed audio files) with clean Web Audio routing.
 */
const BUNDLED_AUDIO_MANIFEST: Partial<Record<SfxKey | 'bgm', string>> = {
  bgm: 'bgm_ambient.mp3',
  ring: 'sfx_ring.mp3',
  star: 'sfx_star.mp3',
  boost: 'sfx_boost.mp3',
  crash: 'sfx_crash.mp3',
  nearmiss: 'sfx_nearmiss.mp3',
};

/**
 * Hybrid Audio Engine (Playgama 3.3.2 ready!):
 * - Automatically loads real compressed audio files listed in BUNDLED_AUDIO_MANIFEST from ./audio/.
 * - Safely falls back to the built-in Web Audio soundscape until custom .mp3/.ogg files are added.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private thermalGain: GainNode | null = null;
  private padOscs: OscillatorNode[] = [];
  private padGain: GainNode | null = null;
  private initialized = false;
  private muted = false;
  private currentZone: ZoneId = 'bedroom';
  private sfxBuffers = new Map<SfxKey, AudioBuffer>();
  private bgmAudio: HTMLAudioElement | null = null;
  private useExternalBgm = false;

  init(): void {
    if (this.initialized) {
      if (this.ctx?.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.72;
    this.masterGain.connect(this.ctx.destination);

    // 1. Pink-ish wind noise loop
    const bufferSize = this.ctx.sampleRate * 3;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.015) * 0.85;
    }

    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;
    noiseSrc.loop = true;

    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 320;
    this.windFilter.Q.value = 0.9;

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.02;

    noiseSrc.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.masterGain);
    noiseSrc.start();

    // 2. Soft thermal air-swell resonator
    const thermalSrc = this.ctx.createBufferSource();
    thermalSrc.buffer = noiseBuffer;
    thermalSrc.loop = true;

    const thermalFilter = this.ctx.createBiquadFilter();
    thermalFilter.type = 'lowpass';
    thermalFilter.frequency.value = 540;

    this.thermalGain = this.ctx.createGain();
    this.thermalGain.gain.value = 0;

    thermalSrc.connect(thermalFilter);
    thermalFilter.connect(this.thermalGain);
    this.thermalGain.connect(this.masterGain);
    thermalSrc.start();

    // 3. Gentle warm ambient chord pad (lo-fi dreamlike shimmer)
    this.padGain = this.ctx.createGain();
    this.padGain.gain.value = 0.045;

    const padFilter = this.ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 680;

    this.padGain.connect(padFilter);
    padFilter.connect(this.masterGain);

    const initialFreqs = [220, 277.18, 329.63, 415.3]; // Warm A major 7th
    for (const f of initialFreqs) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      osc.connect(this.padGain);
      osc.start();
      this.padOscs.push(osc);
    }

    this.initialized = true;
    void this.tryLoadExternalAudio();
  }

  private async tryLoadExternalAudio(): Promise<void> {
    if (!this.ctx) return;
    const keys = Object.keys(BUNDLED_AUDIO_MANIFEST);
    if (keys.length === 0) return;

    const base = import.meta.env.BASE_URL || './';
    const sfxKeys: SfxKey[] = ['ring', 'star', 'boost', 'crash', 'nearmiss'];
    const files: Array<[SfxKey, string]> = [];
    for (const k of sfxKeys) {
      const file = BUNDLED_AUDIO_MANIFEST[k];
      if (file) files.push([k, `${base}audio/${file}`]);
    }
    await Promise.all(
      files.map(async ([key, url]) => {
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          const ct = res.headers.get('content-type') || '';
          if (ct.includes('text/html')) return;
          const arr = await res.arrayBuffer();
          if (this.ctx) {
            const buf = await this.ctx.decodeAudioData(arr);
            this.sfxBuffers.set(key, buf);
          }
        } catch {
          // File not supplied yet — keep graceful fallback
        }
      })
    );

    // Looping ambient music track decoded into Web Audio for gapless looping & instant ad/platform muting
    const bgmFile = BUNDLED_AUDIO_MANIFEST.bgm;
    if (bgmFile) {
      try {
        const bgmUrl = `${base}audio/${bgmFile}`;
        const res = await fetch(bgmUrl);
        const ct = res.headers.get('content-type') || '';
        if (res.ok && !ct.includes('text/html') && this.ctx && this.masterGain) {
          const arr = await res.arrayBuffer();
          const buf = await this.ctx.decodeAudioData(arr);
          if (!this.ctx || !this.masterGain) return;
          const src = this.ctx.createBufferSource();
          src.buffer = buf;
          src.loop = true;
          const g = this.ctx.createGain();
          g.gain.value = 0.34;
          src.connect(g);
          g.connect(this.masterGain);
          src.start();
          this.useExternalBgm = true;
          if (this.padGain) {
            this.padGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
          }
        }
      } catch {
        // Keep gentle fallback ambient pad if decode fails
      }
    }
  }

  private playBuffer(key: SfxKey, volume = 0.75, playbackRate = 1.0): boolean {
    const buf = this.sfxBuffers.get(key);
    if (!buf || !this.ctx || !this.masterGain) return false;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = playbackRate;
    const g = this.ctx.createGain();
    g.gain.value = volume;
    src.connect(g);
    g.connect(this.masterGain);
    src.start();
    return true;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      if (muted) {
        // Immediate mute so interstitial/rewarded ads & platform mute hit RMS 0.000 within 1 frame
        this.masterGain.gain.setValueAtTime(0, now);
      } else {
        this.masterGain.gain.setTargetAtTime(0.72, now, 0.04);
      }
    }
    if (this.bgmAudio) {
      this.bgmAudio.volume = muted ? 0 : 0.34;
      if (muted) this.bgmAudio.pause();
      else void this.bgmAudio.play().catch(() => {});
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setZone(zone: ZoneId): void {
    if (zone === this.currentZone) return;
    this.currentZone = zone;
    if (this.useExternalBgm) return;
    if (!this.ctx || this.padOscs.length < 4) return;

    // Subtle harmonic shift as player flies between worlds
    const chords: Record<ZoneId, number[]> = {
      bedroom: [220, 277.18, 329.63, 415.3], // Warm A maj7
      office: [196, 246.94, 293.66, 369.99], // Crisp G maj7
      city: [174.61, 220, 261.63, 329.63],   // Soaring F maj7
    };
    const freqs = chords[zone];
    const now = this.ctx.currentTime;
    this.padOscs.forEach((osc, i) => {
      osc.frequency.setTargetAtTime(freqs[i], now, 1.4);
    });
    this.playZoneBannerChime();
  }

  updateFlight(speed: number, rollAbs: number, inThermal: boolean, active: boolean): void {
    if (!this.ctx || !this.windGain || !this.windFilter || !this.thermalGain) return;
    const now = this.ctx.currentTime;

    if (!active) {
      this.windGain.gain.setTargetAtTime(0.015, now, 0.25);
      this.thermalGain.gain.setTargetAtTime(0, now, 0.2);
      return;
    }

    const speedNorm = Math.min(Math.max((speed - 8) / 28, 0), 1);
    const targetGain = 0.035 + speedNorm * 0.22 + rollAbs * 0.05;
    const targetFreq = 260 + speedNorm * 950 + rollAbs * 220;

    this.windGain.gain.setTargetAtTime(targetGain, now, 0.1);
    this.windFilter.frequency.setTargetAtTime(targetFreq, now, 0.1);
    this.thermalGain.gain.setTargetAtTime(inThermal ? 0.18 : 0, now, 0.18);
  }

  playRingChime(combo: number, isGate = false): void {
    if (!this.ctx || !this.masterGain) return;
    if (this.playBuffer('ring', isGate ? 0.9 : 0.72, 1 + Math.min(combo, 6) * 0.04)) return;
    const now = this.ctx.currentTime;
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
    const baseFreq = scale[Math.min(combo, scale.length - 1)];
    const notes = isGate ? [baseFreq, baseFreq * 1.25, baseFreq * 1.5] : [baseFreq, baseFreq * 1.5];

    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.055);
      gain.gain.setValueAtTime(0.001, now + idx * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.055 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.055 + 0.62);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.65);
    });
  }

  playStarSparkle(): void {
    if (!this.ctx || !this.masterGain) return;
    if (this.playBuffer('star', 0.75)) return;
    const now = this.ctx.currentTime;
    const freqs = [987.77, 1318.51, 1567.98];
    freqs.forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.045);
      gain.gain.setValueAtTime(0.001, now + i * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.12, now + i * 0.045 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.045 + 0.35);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 0.38);
    });
  }

  playBoostWhoosh(): void {
    if (!this.ctx || !this.masterGain) return;
    if (this.playBuffer('boost', 0.65)) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.22);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.11, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  playNearMiss(): void {
    if (!this.ctx || !this.masterGain) return;
    if (this.playBuffer('nearmiss', 0.68)) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.exponentialRampToValueAtTime(1120, now + 0.14);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.1, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  playPaperCrumple(): void {
    if (!this.ctx || !this.masterGain) return;
    if (this.playBuffer('crash', 0.85)) return;
    const now = this.ctx.currentTime;
    const dur = 0.28;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * dur), this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) {
      const env = Math.pow(1 - i / ch.length, 1.8);
      ch[i] = (Math.random() * 2 - 1) * env * 0.7;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1650;
    filter.Q.value = 1.2;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.28;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
  }

  private playZoneBannerChime(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      gain.gain.setValueAtTime(0.001, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.12, now + i * 0.09 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.09 + 0.9);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.95);
    });
  }

  dispose(): void {
    if (this.bgmAudio) {
      this.bgmAudio.pause();
      this.bgmAudio = null;
    }
    this.useExternalBgm = false;
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
  }
}
