// Web Audio API 零外部资源程序化合成音效引擎
// 仅用于物理交互听觉反馈，不含任何外部音频文件。

let audioCtx: AudioContext | null = null;
let muted = false;

export function setSoundMuted(isMuted: boolean): void {
  muted = isMuted;
}

function getCtx(): AudioContext | null {
  if (muted || typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/** 精密微动开关清脆点击声 */
export function playClick(pitch = 680): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(pitch, now);
  osc.frequency.exponentialRampToValueAtTime(180, now + 0.032);
  gain.gain.setValueAtTime(0.09, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.038);
}

/** 摇奖号码球落槽清脆音阶叮咚 */
export function playBallPop(index = 0): void {
  const ctx = getCtx();
  if (!ctx) return;
  const scale = [523.25, 587.33, 659.25, 783.99, 880, 987.77, 1046.5];
  const freq = scale[index % scale.length];
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq * 0.9, now);
  osc.frequency.exponentialRampToValueAtTime(freq, now + 0.03);
  gain.gain.setValueAtTime(0.12, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.19);
}

/** 金属硬币弹起清脆银鸣声 */
export function playCoinClink(): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  [2480, 3790, 5120].forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.06 / (idx + 1), now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.26 - idx * 0.04);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);
  });
}

/** 骰盅摇晃碰撞单步短促木质脆响 */
export function playDiceTick(): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(340, now);
  osc.frequency.exponentialRampToValueAtTime(115, now + 0.045);
  gain.gain.setValueAtTime(0.06, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.055);
}

let lastDiceImpactMs = 0;

/** 3D 物理骰子碰撞声：按相对撞击速度与接触材质（象牙互撞 / 绒布皮革内壁）实时调制 */
export function playDiceImpact(impactSpeed: number, surface: 'die' | 'wall'): void {
  const nowMs = performance.now();
  if (impactSpeed < 0.7 || nowMs - lastDiceImpactMs < 32) return;
  lastDiceImpactMs = nowMs;

  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const intensity = Math.min(1, Math.max(0.12, (impactSpeed - 0.6) / 11));

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  if (surface === 'die') {
    osc.type = 'triangle';
    const startFreq = 780 + intensity * 420;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.032);
    gain.gain.setValueAtTime(0.03 + intensity * 0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  } else {
    osc.type = 'sine';
    const startFreq = 220 + intensity * 140;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.048);
    gain.gain.setValueAtTime(0.025 + intensity * 0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.052);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }
}

/** 幸运转盘棘轮拨片咔哒声 */
export function playWheelTick(): void {
  playClick(920);
}

/** 卡牌滑动/翻牌轻擦声 */
export function playCardFlip(): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const bufferSize = Math.floor(ctx.sampleRate * 0.07);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    // 确定性伪白噪波形（仅作音频振荡包络，不参与任何抽签逻辑）
    data[i] = (Math.sin(i * 12.9898) * 43758.5453) % 1;
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1600, now);
  filter.frequency.exponentialRampToValueAtTime(650, now + 0.07);
  filter.Q.value = 1.6;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.08, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

  noise.connect(filter).connect(gain).connect(ctx.destination);
  noise.start(now);
}

/** 热敏彩票机步进电机走纸脉冲音 */
export function playPrinterStep(stepIdx = 0): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  const base = 185 + (stepIdx % 3) * 14;
  osc.frequency.setValueAtTime(base, now);
  osc.frequency.linearRampToValueAtTime(base + 35, now + 0.028);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 820;

  gain.gain.setValueAtTime(0.045, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.036);

  osc.connect(filter).connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.04);
}

/** 热敏彩票机出票完成清脆撕纸音 */
export function playPaperTear(): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const dur = 0.14;
  const bufferSize = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = ((Math.sin(i * 78.233) * 43758.5453) % 1) * 2 - 1;
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.setValueAtTime(1400, now);
  filter.frequency.linearRampToValueAtTime(3600, now + dur);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.09, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

  noise.connect(filter).connect(gain).connect(ctx.destination);
  noise.start(now);
}

/** 揭晓/获胜轻快三和弦 */
export function playRevealChord(): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  [523.25, 659.25, 783.99].forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const start = now + idx * 0.045;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.09, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.3);
  });
}

let lastBambooShakeMs = 0;

/** 签筒竹签碰撞清脆声（用于点击摇签与体感摇晃反馈） */
export function playBambooShake(intensity = 0.7): void {
  const nowMs = performance.now();
  if (nowMs - lastBambooShakeMs < 70) return;
  lastBambooShakeMs = nowMs;

  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const vol = Math.min(1, Math.max(0.25, intensity));

  // 中空竹管共振双音
  const baseFreq = 980 + ((Math.round(nowMs) % 5) * 65);
  [baseFreq, baseFreq * 1.48].forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = idx === 0 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.62, now + 0.042);
    gain.gain.setValueAtTime((idx === 0 ? 0.075 : 0.04) * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.052);
  });

  // 短促木击擦声
  const dur = 0.036;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = (Math.sin(i * 19.31) * 43758.5453) % 1;
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1950, now);
  filter.Q.value = 3.2;

  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.055 * vol, now);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

  noise.connect(filter).connect(nGain).connect(ctx.destination);
  noise.start(now);
}

/** 单支竹签滑出筒口轻落桌面声 */
export function playBambooDrop(): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const hits = [
    { delay: 0, freq: 1120, amp: 0.09 },
    { delay: 0.11, freq: 890, amp: 0.055 },
  ];
  hits.forEach(({ delay, freq, amp }) => {
    const t = now + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.42, t + 0.065);
    gain.gain.setValueAtTime(amp, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.08);
  });
}

let lastJiaobeiImpactMs = 0;

/** 掷筊硬木清脆叩击声（双共振木音 + 确定性瞬态木屑擦响） */
export function playJiaobeiClack(intensity = 0.85, pitchOffset = 0): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const vol = Math.min(1, Math.max(0.18, intensity));
  const f1 = Math.max(260, 620 + pitchOffset * 90 + vol * 110);
  const f2 = Math.max(600, 1460 + pitchOffset * 180 + vol * 220);

  // 实木双共振峰
  [
    { freq: f1, end: f1 * 0.48, amp: 0.11 * vol, dur: 0.058, type: 'triangle' as OscillatorType },
    { freq: f2, end: f2 * 0.62, amp: 0.065 * vol, dur: 0.036, type: 'sine' as OscillatorType },
  ].forEach(({ freq, end, amp, dur, type }) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(end, now + dur);
    gain.gain.setValueAtTime(amp, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.006);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  });

  // 确定性短促木撞击瞬态
  const nDur = 0.028;
  const len = Math.max(1, Math.floor(ctx.sampleRate * nDur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) {
    const h = Math.sin(i * 41.73 + pitchOffset * 7.1) * 43758.5453;
    data[i] = ((h - Math.floor(h)) * 2 - 1) * (1 - i / len);
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1650 + pitchOffset * 200, now);
  filter.Q.value = 2.6;

  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.08 * vol, now);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + nDur);

  noise.connect(filter).connect(nGain).connect(ctx.destination);
  noise.start(now);
}

/** 3D 物理掷筊碰撞声：按撞击速度与接触材质（木筊互撞 / 供案桌面）实时调制 */
export function playJiaobeiImpact(impactSpeed: number, surface: 'block' | 'altar'): void {
  const nowMs = performance.now();
  if (impactSpeed < 0.7 || nowMs - lastJiaobeiImpactMs < 35) return;
  lastJiaobeiImpactMs = nowMs;
  const intensity = Math.min(1, Math.max(0.18, (impactSpeed - 0.5) / 10));
  if (surface === 'block') {
    playJiaobeiClack(intensity * 0.95, 2.2);
  } else {
    playJiaobeiClack(intensity * 0.88, -1.1);
  }
}

let lastDrumTickMs = 0;

/** 3D 卡牌滚筒拨动节流轻响（50ms 内防高频重叠） */
export function playDrumTick(): void {
  const nowMs = performance.now();
  if (nowMs - lastDrumTickMs < 50) return;
  lastDrumTickMs = nowMs;

  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1180, now);
  osc.frequency.exponentialRampToValueAtTime(420, now + 0.022);
  gain.gain.setValueAtTime(0.052, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.028);
}
