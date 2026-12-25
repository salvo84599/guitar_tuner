/* ---------- Pitch engine ----------
   Works the way a player does: wait for the pluck to settle, then read the ringing note.
   1. A coarse pass (autocorrelation) finds which note it is.
   2. A fine pass measures how fast the note's own harmonics turn, which ignores
      other strings humming along and most room noise.
   3. The reading is steady when the string is steady, and moves quickly when the peg does. */
const MIN_HZ = 62, MAX_HZ = 600;
const GATE = 0.0015;                           // quietest sound that counts as a note (RMS)
const SETTLE = 130;                            // ms ignored after each pluck, while the string is still sharp

class PitchEngine {
  constructor(rate, strings = []) { this.strings = strings; this.rate = rate; this.size = Math.ceil(rate * 0.16); this.half = new Float32Array(Math.ceil(rate * 0.04)); this.nsdf = new Float32Array(Math.ceil(rate / MIN_HZ) + 4); this.floor = 0.001; this.gate = GATE; this.max = MAX_HZ; this.reset(); }
  reset() { this.value = null; this.recent = []; this.levels = []; this.pluck = -1e9; this.last = 0; this.apart = 0; this.open = false; this.fresh = true; }

  /* x: the newest `size` samples. Returns steady Hz, or 0 when there is nothing new to show.
     target: the chosen string's pitch, if the player chose one. */
  feed(x, now, target = 0) {
    const { rate } = this, dt = Math.min(0.1, Math.max(0.001, (now - this.last) / 1000));
    this.last = now;
    const level = rms(x, x.length - Math.round(rate * 0.03)), body = rms(x, x.length - Math.round(rate * 0.06));
    this.floor = Math.min(body, this.floor * (1 + 0.25 * dt));
    // A jump in loudness is a new pluck: hold the display until it settles.
    this.levels.push([now, level]);
    while (this.levels.length > 2 && now - this.levels[0][0] > 60) this.levels.shift();
    const before = Math.min(...this.levels.map(l => l[1]));
    if (level > this.gate && level > before * 2.2) { this.pluck = now; this.recent = []; this.apart = 0; this.fresh = true; }
    this.open = body > Math.max(this.gate * (this.open ? 0.5 : 1), this.floor * 2);
    if (!this.open || now - this.pluck < SETTLE) return 0;

    const total = body * body, len = Math.round(rate * 0.12), start = x.length - len;
    const power = f => { const [re, im] = slice(x, start, len, f / rate); return 2 * (re * re + im * im) / (len * len); };
    const heard = this.coarse(x.subarray(x.length - Math.round(rate * 0.06)),
      this.fresh && now - this.pluck > 300 && now - this.pluck < 3000 ? 0.6 : 0.8);   // accept a messier sound if a pluck hasn't been read yet
    let hz;
    if (this.fresh) {                           // just plucked: decide which note this is
      if (!heard) return 0;
      hz = this.identify(heard, power, target, this.strings);
      if (!hz) return 0;
    } else {                                    // still ringing: stay with that note
      hz = 440 * 2 ** (this.value / 1200);
      const share = (power(hz) + power(2 * hz) + power(3 * hz)) / total;
      const moved = heard && share < 0.35 && ![1, 2, 3, 4, 1 / 2, 1 / 3, 1 / 4].some(k => Math.abs(1200 * Math.log2(heard / hz / k)) < 80);
      this.apart = moved ? this.apart || now : 0;
      if (moved && now - this.apart > 200) { this.fresh = true; this.recent = []; this.apart = 0; }
      if (moved || share < 0.12) return 0;
    }
    const exact = this.fine(x, hz);
    if (!exact || exact < MIN_HZ || exact > this.max) return 0;
    const cents = 1200 * Math.log2(exact / 440);
    if (this.recent.length && Math.abs(cents - this.recent[this.recent.length - 1][1]) > 60) this.recent = [];
    this.recent.push([now, cents]);
    // Normally the last 100 ms; a slow phone needs longer to collect four readings.
    while (now - this.recent[0][0] > 400 || (this.recent.length > 4 && now - this.recent[0][0] > 100)) this.recent.shift();
    if (this.recent.length < 4) return 0;
    const mid = this.recent.map(r => r[1]).sort((a, b) => a - b)[this.recent.length >> 1];
    this.fresh = false;
    if (this.value === null || Math.abs(mid - this.value) > 60) this.value = mid;
    else {
      const gap = Math.abs(mid - this.value), pull = Math.min(1, Math.max(0, (gap - 3) / 7));
      this.value += (1 - Math.exp(-dt / (0.35 - 0.3 * pull))) * (mid - this.value);
    }
    return 440 * 2 ** (this.value / 1200);
  }

  /* Other strings hum along, which can disguise a note as one an octave or more away. */
  identify(hz, power, target, strings) {
    const isString = f => strings.some(s => Math.abs(1200 * Math.log2(f / s)) < 150);
    const sum = list => list.reduce((t, f) => t + power(f), 0), steps = n => Array.from({ length: n }, (_, i) => i + 1);
    // How much of the sound belongs to this note alone, and not to the note m times higher?
    const own = m => { const a = sum(steps(2 * m).filter(h => h % m).map(h => h * hz)); return a / (a + sum([m * hz, 2 * m * hz]) || 1); };
    // Humming strings can make a note look three or four times lower than it is. Undo that first,
    // whichever string was chosen: never say "tighten" because of the wrong note, that is how strings snap.
    for (const m of [3, 4]) if (hz * m < this.max && own(m) < 0.25) { hz *= m; break; }
    if (hz * 2 < this.max && (isString(hz * 2) || !isString(hz)) && own(2) < 0.12) hz *= 2;
    if (strings.length && hz < 0.7 * Math.min(...strings)) return 0;
    const away = target ? Math.abs(1200 * Math.log2(hz / target)) : 9999;
    if (away < 600) return hz;                              // the chosen string, perhaps very slack
    if (!isString(hz) && isString(hz / 2)) return hz / 2;   // 220 Hz is the low A's overtone, not a string
    if (target && Math.abs(1200 * Math.log2(hz / target)) > 150) {
      // Is the chosen string sounding underneath? Look for its own harmonics.
      const { nsdf } = this, rate = this.rate / 2, from = Math.round(rate / (target * 1.12)), to = Math.min(Math.round(rate / (target * 0.89)), Math.ceil(rate / MIN_HZ));
      let lag = from;
      for (let k = from; k <= to; k++) if (nsdf[k] > nsdf[lag]) lag = k;
      if (lag > from && lag < to && nsdf[lag] > 0.35) {
        const t = rate / lag;
        const own = sum(steps(5).map(h => h * t).filter(f => { const r = f / hz, near = Math.max(1, Math.round(r)); return Math.abs(1200 * Math.log2(r / near)) > 60; }));
        if (own > 0.3 * (own + sum([hz, 2 * hz, 3 * hz]))) return t;
      }
    }
    return hz;
  }

  /* Runs at half the sample rate: four times less work, and the fine pass restores the precision. */
  coarse(full, clarity) {
    const { nsdf, half } = this, rate = this.rate / 2, n = full.length >> 1, x = half;
    for (let i = 0; i < n; i++) x[i] = (full[2 * i] + full[2 * i + 1]) / 2;
    const maxLag = Math.min(n >> 1, Math.ceil(rate / MIN_HZ) + 2);
    let energy = 0;
    for (let i = 0; i < n; i++) energy += 2 * x[i] * x[i];
    for (let lag = 0; lag <= maxLag; lag++) {
      if (lag) energy -= x[lag - 1] ** 2 + x[n - lag] ** 2;
      let sum = 0;
      for (let i = 0, end = n - lag; i < end; i++) sum += x[i] * x[i + lag];
      nsdf[lag] = energy > 0 ? 2 * sum / energy : 0;
    }
    let lag = 1, best = 0;
    while (lag < maxLag && nsdf[lag] > 0) lag++;
    const peaks = [];
    for (; lag < maxLag; lag++) {
      const v = nsdf[lag];
      if (v > 0.5 && v > nsdf[lag - 1] && v >= nsdf[lag + 1]) { peaks.push(lag); if (v > best) best = v; }
    }
    if (best < clarity) return 0;
    const p = peaks.find(k => nsdf[k] >= best * 0.92);
    const a = nsdf[p - 1], b = nsdf[p], c = nsdf[p + 1], d = a - 2 * b + c;
    const hz = rate / (p + (d ? (a - c) / (2 * d) : 0));
    return hz >= MIN_HZ && hz <= this.max ? hz : 0;
  }

  /* Compare the phase of each harmonic in two overlapping slices 40 ms apart. */
  fine(x, hz) {
    const { rate } = this, gap = Math.round(rate * 0.04), len = Math.round(rate * 0.12), start = x.length - gap - len;
    for (let pass = 0; pass < 2; pass++) {
      let top = 0, bottom = 0;
      for (let h = 1; h <= 3; h++) {
        const f = hz * h, a = slice(x, start, len, f / rate), b = slice(x, start + gap, len, f / rate);
        const expected = 2 * Math.PI * f * gap / rate;
        let turn = Math.atan2(b[1], b[0]) - Math.atan2(a[1], a[0]) - expected;
        turn -= 2 * Math.PI * Math.round(turn / (2 * Math.PI));
        const off = turn * rate / (2 * Math.PI * gap) / h, weight = (b[0] ** 2 + b[1] ** 2) * h;
        if (Math.abs(1200 * Math.log2(Math.max(0.5, 1 + off / hz))) < 70) { top += off * weight; bottom += weight; }
      }
      if (!bottom) return 0;
      hz += top / bottom;
    }
    return hz;
  }
}
function rms(x, from) { let s = 0; for (let i = from; i < x.length; i++) s += x[i] * x[i]; return Math.sqrt(s / (x.length - from)); }
/* One frequency's strength and phase, with a smooth (Hann) window. */
function slice(x, start, len, turnsPerSample) {
  const w = -2 * Math.PI * turnsPerSample, c = Math.cos(w), s = Math.sin(w), v = 2 * Math.PI / len, vc = Math.cos(v), vs = Math.sin(v);
  let re = 0, im = 0, a = 1, b = 0, p = 1, q = 0;
  for (let i = 0; i < len; i++) {
    const g = x[start + i] * (1 - p);
    re += g * a; im += g * b;
    let t = a * c - b * s; b = a * s + b * c; a = t;
    t = p * vc - q * vs; q = p * vs + q * vc; p = t;
  }
  return [re, im];
}
