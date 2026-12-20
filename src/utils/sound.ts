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
