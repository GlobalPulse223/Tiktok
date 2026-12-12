import { raceAudio } from './audio';

export interface ArabicTrackMeta {
  index: number; // 0..107
  number: number; // 1..108
  title: string;
  maqam: MaqamName;
  iqa: IqaName;
  bpm: number;
  rootMidi: number;
  durationSec: number;
  seed: number;
}

type MaqamName =
  | 'Hijaz'
  | 'Bayati'
  | 'Rast'
  | 'Nahawand'
  | 'Kurd'
  | 'Ajam'
  | 'Saba'
  | 'Hijaz Kar'
  | 'Nawa Athar';

type IqaName = 'Maqsoum' | 'Saidi' | 'Malfuf' | 'Ayoub' | 'Baladi' | 'Khaleeji';

// Semitone offsets from root (supporting fractional quarter-tones like 1.5, 3.5, 10.5)
const MAQAM_SCALES: Record<MaqamName, number[]> = {
  Hijaz: [0, 1, 4, 5, 7, 8, 10, 12, 13, 16, 17, 19],
  Bayati: [0, 1.5, 3, 5, 7, 8, 10, 12, 13.5, 15, 17, 19],
  Rast: [0, 2, 3.5, 5, 7, 9, 10.5, 12, 14, 15.5, 17, 19],
  Nahawand: [0, 2, 3, 5, 7, 8, 11, 12, 14, 15, 17, 19],
  Kurd: [0, 1, 3, 5, 7, 8, 10, 12, 13, 15, 17, 19],
  Ajam: [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19],
  Saba: [0, 1.5, 3, 4, 7, 8, 10, 12, 13.5, 15, 16, 19],
  'Hijaz Kar': [0, 1, 4, 5, 7, 8, 11, 12, 13, 16, 17, 19],
  'Nawa Athar': [0, 2, 3, 6, 7, 8, 11, 12, 14, 15, 18, 19],
};

// 16-step percussion patterns: 'D' = Dum, 'T' = Tak, 'K' = Ka, 'S' = Riqq shimmer, '.' = rest
const IQA_PATTERNS: Record<IqaName, string[]> = {
  Maqsoum: ['D', '.', 'T', '.', 'K', '.', 'T', '.', 'D', '.', 'K', '.', 'T', '.', 'S', '.'],
  Saidi: ['D', '.', 'T', '.', 'K', '.', 'D', '.', 'D', '.', 'K', '.', 'T', '.', 'S', '.'],
  Malfuf: ['D', '.', '.', 'T', '.', '.', 'T', '.', 'D', '.', '.', 'T', '.', '.', 'T', 'S'],
  Ayoub: ['D', '.', '.', 'K', 'D', '.', 'T', '.', 'D', '.', '.', 'K', 'D', '.', 'T', 'S'],
  Baladi: ['D', '.', 'D', '.', 'K', '.', 'T', '.', 'D', '.', 'S', '.', 'T', '.', 'K', '.'],
  Khaleeji: ['D', '.', 'K', 'D', '.', '.', 'T', '.', 'D', '.', 'K', 'D', '.', 'T', '.', 'S'],
};

const TITLE_PREFIXES = [
  'Layali',
  'Farah',
  'Sultan',
  'Qamar',
  'Shams',
  'Rihlat',
  'Noor',
  'Saqr',
  'Wardat',
  'Bahr',
  'Lahn',
  'Haneen',
  'Majd',
  'Sama',
  'Zaman',
  'Jawad',
  'Sahra',
  'Amwaj',
];

const TITLE_SUFFIXES = [
  'Al-Sahra',
  'Al-Khayl',
  'Al-Hijaz',
  'Baghdad',
  'Al-Qahira',
  'Al-Riyadh',
  'Al-Sham',
  'Al-Jazeera',
  'Al-Fursan',
  'Al-Badiya',
  'Al-Nile',
  'Al-Arab',
];

const MAQAM_LIST: MaqamName[] = [
  'Hijaz',
  'Bayati',
  'Rast',
  'Nahawand',
  'Kurd',
  'Ajam',
  'Saba',
  'Hijaz Kar',
  'Nawa Athar',
];

const IQA_LIST: IqaName[] = ['Maqsoum', 'Saidi', 'Malfuf', 'Ayoub', 'Baladi', 'Khaleeji'];
const ROOT_MIDIS = [50, 48, 52, 53, 55, 57]; // D3, C3, E3, F3, G3, A3

function buildPlaylist(): ArabicTrackMeta[] {
  const tracks: ArabicTrackMeta[] = [];
  const total = 108;

  for (let i = 0; i < total; i++) {
    const prefix = TITLE_PREFIXES[i % TITLE_PREFIXES.length];
    const suffix = TITLE_SUFFIXES[Math.floor(i / TITLE_PREFIXES.length) + (i % 6) % TITLE_SUFFIXES.length] || TITLE_SUFFIXES[i % TITLE_SUFFIXES.length];
    const maqam = MAQAM_LIST[(i * 5 + Math.floor(i / 9)) % MAQAM_LIST.length];
    const iqa = IQA_LIST[(i * 7 + Math.floor(i / 6)) % IQA_LIST.length];
    const rootMidi = ROOT_MIDIS[(i * 3) % ROOT_MIDIS.length];
    const bpm = 108 + ((i * 11) % 30); // 108..137 BPM energetic tempo
    const durationSec = 48 + ((i * 7) % 24); // 48..71 seconds per track

    tracks.push({
      index: i,
      number: i + 1,
      title: `${prefix} ${suffix}`,
      maqam,
      iqa,
      bpm,
      rootMidi,
      durationSec,
      seed: (i + 1) * 2654435761,
    });
  }

  return tracks;
}

export const ARABIC_PLAYLIST: ArabicTrackMeta[] = buildPlaylist();

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function seededRand(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

class ArabicMusicEngine {
  private playing = false;
  private shuffle = false;
  private trackIndex = 0;
  private schedulerId: number | null = null;
  private masterGain: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private busCtx: AudioContext | null = null;

  private nextStepTime = 0;
  private currentStep = 0;
  private trackStartTime = 0;
  private melodyMotifA: number[] = [];
  private melodyMotifB: number[] = [];

  private listeners = new Set<(state: { playing: boolean; track: ArabicTrackMeta; shuffle: boolean }) => void>();

  constructor() {
    this.prepareTrackMotifs(ARABIC_PLAYLIST[0]);
    raceAudio.onUnlock(() => {
      if (this.playing) {
        this.ensureMusicBus();
      }
    });
  }

  public subscribe(
    cb: (state: { playing: boolean; track: ArabicTrackMeta; shuffle: boolean }) => void
  ): () => void {
    this.listeners.add(cb);
    cb(this.getState());
    return () => {
      this.listeners.delete(cb);
    };
  }

  private emitState(): void {
    const snap = this.getState();
    this.listeners.forEach((cb) => cb(snap));
  }

  public getState(): { playing: boolean; track: ArabicTrackMeta; shuffle: boolean } {
    return {
      playing: this.playing,
      track: ARABIC_PLAYLIST[this.trackIndex],
      shuffle: this.shuffle,
    };
  }

  public setShuffle(shuffle: boolean): void {
    this.shuffle = shuffle;
    this.emitState();
  }

  private prepareTrackMotifs(track: ArabicTrackMeta): void {
    const rand = seededRand(track.seed);
    const motifLen = 16;
    const scaleLen = MAQAM_SCALES[track.maqam].length;

    const buildMotif = (highBias: boolean): number[] => {
      const steps: number[] = [];
      let deg = highBias ? 4 : 0;
      for (let s = 0; s < motifLen; s++) {
        // Phrase rests on weak subdivisions
        if (s % 4 === 2 && rand() < 0.25) {
          steps.push(-1);
          continue;
        }
        if (s === 0) {
          deg = highBias ? 4 : 0;
        } else if (s === motifLen - 1) {
          deg = highBias ? 3 : 0;
        } else {
          const jump = rand() < 0.72 ? (rand() < 0.5 ? 1 : -1) : rand() < 0.5 ? 2 : -2;
          deg = Math.max(0, Math.min(scaleLen - 1, deg + jump));
        }
        steps.push(deg);
      }
      return steps;
    };

    this.melodyMotifA = buildMotif(false);
    this.melodyMotifB = buildMotif(true);
  }

  private ensureMusicBus(): AudioContext | null {
    const ctx = raceAudio.ensureContext(true);
    if (!ctx) return null;

    if (this.busCtx !== ctx || !this.masterGain) {
      this.busCtx = ctx;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.ratio.value = 3;

      const master = ctx.createGain();
      master.gain.value = raceAudio.isMuted() ? 0 : 0.28;

      // Subtle desert hall delay/echo feedback
      const delayL = ctx.createDelay(0.5);
      delayL.delayTime.value = 0.22;
      const delayFilter = ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 2600;
      const delayFb = ctx.createGain();
      delayFb.gain.value = 0.24;
      const delayOut = ctx.createGain();
      delayOut.gain.value = 0.22;

      const send = ctx.createGain();
      send.gain.value = 0.65;

      send.connect(delayL);
      delayL.connect(delayFilter);
      delayFilter.connect(delayFb);
      delayFb.connect(delayL);
      delayFilter.connect(delayOut);
      delayOut.connect(compressor);

      master.connect(compressor);
      compressor.connect(ctx.destination);

      this.masterGain = master;
      this.reverbSend = send;

      // White noise buffer for Darbuka crisp Tak & Riqq jingles
      const len = ctx.sampleRate * 0.4;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }

    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(raceAudio.isMuted() ? 0 : 0.28, ctx.currentTime, 0.05);
    }

    return ctx;
  }

  public syncMuteState(): void {
    const ctx = this.busCtx;
    if (ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(raceAudio.isMuted() ? 0 : 0.28, ctx.currentTime, 0.05);
    }
  }

  public start(): void {
    const ctx = this.ensureMusicBus();
    if (!ctx) return;

    this.playing = true;
    this.trackStartTime = ctx.currentTime;
    this.nextStepTime = ctx.currentTime + 0.04;

    if (this.schedulerId === null) {
      this.schedulerId = window.setInterval(() => this.scheduleTick(), 80);
    }
    this.emitState();
  }

  public stop(): void {
    this.playing = false;
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    this.emitState();
  }

  public nextTrack(): void {
    if (this.shuffle) {
      let next = Math.floor(Math.random() * ARABIC_PLAYLIST.length);
      if (next === this.trackIndex) {
        next = (next + 1) % ARABIC_PLAYLIST.length;
      }
      this.trackIndex = next;
    } else {
      this.trackIndex = (this.trackIndex + 1) % ARABIC_PLAYLIST.length;
    }
    this.currentStep = 0;
    this.prepareTrackMotifs(ARABIC_PLAYLIST[this.trackIndex]);
    if (this.busCtx) {
      this.trackStartTime = this.busCtx.currentTime;
    }
    this.emitState();
  }

  public prevTrack(): void {
    this.trackIndex = (this.trackIndex - 1 + ARABIC_PLAYLIST.length) % ARABIC_PLAYLIST.length;
    this.currentStep = 0;
    this.prepareTrackMotifs(ARABIC_PLAYLIST[this.trackIndex]);
    if (this.busCtx) {
      this.trackStartTime = this.busCtx.currentTime;
    }
    this.emitState();
  }

  private scheduleTick(): void {
    if (!this.playing) return;
    const ctx = this.ensureMusicBus();
    if (!ctx || ctx.state !== 'running') return;

    const track = ARABIC_PLAYLIST[this.trackIndex];
    const stepDuration = 60 / track.bpm / 4; // 16th-note step

    while (this.nextStepTime < ctx.currentTime + 0.25) {
      if (this.nextStepTime - this.trackStartTime >= track.durationSec && this.currentStep % 16 === 0) {
        this.nextTrack();
      }
      const activeTrack = ARABIC_PLAYLIST[this.trackIndex];
      this.scheduleStep(ctx, activeTrack, this.currentStep, this.nextStepTime, stepDuration);
      this.nextStepTime += stepDuration;
      this.currentStep += 1;
    }
  }

  private scheduleStep(
    ctx: AudioContext,
    track: ArabicTrackMeta,
    step: number,
    time: number,
    stepDur: number
  ): void {
    if (!this.masterGain) return;

    const stepInBar = step % 16;
    const barNum = Math.floor(step / 16);
    const section = barNum % 8; // 0..3 motif A, 4..6 motif B + Ney, 7 percussion fill

    // 1. Darbuka & Riqq Percussion
    const pattern = IQA_PATTERNS[track.iqa];
    const hit = pattern[stepInBar];
    if (hit === 'D') this.playDarbukaDum(ctx, time);
    else if (hit === 'T') this.playDarbukaTak(ctx, time, 0.9);
    else if (hit === 'K') this.playDarbukaTak(ctx, time, 0.35);
    else if (hit === 'S') this.playRiqqShimmer(ctx, time);

    // 2. Warm Root/Fifth Bass Drone on beats 1 & 9
    const scale = MAQAM_SCALES[track.maqam];
    if (stepInBar === 0 || stepInBar === 8) {
      const bassSemis = stepInBar === 0 ? 0 : 7;
      this.playBassPulse(ctx, midiToFreq(track.rootMidi - 12 + bassSemis), time, stepDur * 6);
    }

    // 3. Oud Plucked Melody
    const motif = section >= 4 && section < 7 ? this.melodyMotifB : this.melodyMotifA;
    const deg = motif[stepInBar];
    if (deg >= 0 && deg < scale.length && section !== 7) {
      const freq = midiToFreq(track.rootMidi + 12 + scale[deg]);
      const dur = stepInBar % 4 === 0 ? stepDur * 2.4 : stepDur * 1.3;
      this.playOudNote(ctx, freq, time, dur);

      // Qanun octave sparkle on strong beats
      if (stepInBar % 4 === 0 && (barNum % 2 === 1 || section >= 4)) {
        this.playQanunSparkle(ctx, freq * 2, time + 0.015, stepDur * 1.4);
      }

      // Ney soulful lead voice during chorus sections (bars 4..6)
      if (section >= 4 && section <= 6 && stepInBar % 2 === 0) {
        this.playNeyLead(ctx, freq, time, stepDur * 2.6);
      }
    }
  }

  private playDarbukaDum(ctx: AudioContext, time: number): void {
    if (!this.masterGain) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(128, time);
    osc.frequency.exponentialRampToValueAtTime(52, time + 0.12);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.exponentialRampToValueAtTime(0.45, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.24);
  }

  private playDarbukaTak(ctx: AudioContext, time: number, level: number): void {
    if (!this.masterGain || !this.noiseBuffer) return;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1850;
    filter.Q.value = 2.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.exponentialRampToValueAtTime(0.24 * level, time + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.075);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    if (this.reverbSend) gain.connect(this.reverbSend);

    src.start(time);
    src.stop(time + 0.085);

    // Subtle membrane rim click
    const rim = ctx.createOscillator();
    const rimGain = ctx.createGain();
    rim.type = 'triangle';
    rim.frequency.setValueAtTime(480, time);
    rim.frequency.exponentialRampToValueAtTime(240, time + 0.04);
    rimGain.gain.setValueAtTime(0.14 * level, time);
    rimGain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
    rim.connect(rimGain);
    rimGain.connect(this.masterGain);
    rim.start(time);
    rim.stop(time + 0.06);
  }

  private playRiqqShimmer(ctx: AudioContext, time: number): void {
    if (!this.masterGain || !this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 6200;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.exponentialRampToValueAtTime(0.1, time + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.09);

    src.connect(hp);
    hp.connect(gain);
    gain.connect(this.masterGain);
    src.start(time);
    src.stop(time + 0.1);
  }

  private playBassPulse(ctx: AudioContext, freq: number, time: number, dur: number): void {
    if (!this.masterGain) return;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    filter.type = 'lowpass';
    filter.frequency.value = 280;

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.exponentialRampToValueAtTime(0.24, time + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private playOudNote(ctx: AudioContext, freq: number, time: number, dur: number): void {
    if (!this.masterGain) return;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 1.003, time); // Subtle doubled oud course shimmer

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 4.5, time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.4), time + dur);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.exponentialRampToValueAtTime(0.18, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    if (this.reverbSend) gain.connect(this.reverbSend);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + dur + 0.02);
    osc2.stop(time + dur + 0.02);
  }

  private playQanunSparkle(ctx: AudioContext, freq: number, time: number, dur: number): void {
    if (!this.masterGain) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.exponentialRampToValueAtTime(0.075, time + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(gain);
    gain.connect(this.masterGain);
    if (this.reverbSend) gain.connect(this.reverbSend);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private playNeyLead(ctx: AudioContext, freq: number, time: number, dur: number): void {
    if (!this.masterGain) return;
    const osc = ctx.createOscillator();
    const vib = ctx.createOscillator();
    const vibGain = ctx.createGain();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);

    vib.frequency.value = 5.2;
    vibGain.gain.value = freq * 0.012;
    vib.connect(vibGain);
    vibGain.connect(osc.frequency);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.exponentialRampToValueAtTime(0.11, time + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(gain);
    gain.connect(this.masterGain);
    if (this.reverbSend) gain.connect(this.reverbSend);

    osc.start(time);
    vib.start(time);
    osc.stop(time + dur + 0.02);
    vib.stop(time + dur + 0.02);
  }
}

export const arabicMusic = new ArabicMusicEngine();
