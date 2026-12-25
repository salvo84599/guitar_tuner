/* ---------- Chord listener ----------
   Knows which notes a chord shape should make on this guitar, then checks what it hears:
   which shape fits best, whether each string is ringing, and whether a wrong note is sounding. */
const midiHz = m => 440 * 2 ** ((m - 69) / 12);
const PARTIALS = [0, 12, 19, 24, 28, 31, 34, 36];       // a string's overtones, in semitones above it
const LOW = 38, HIGH = 101;

class ChordListener {
  /* open: the open strings as MIDI notes, low to high. shapes: { name: [fret per string, -1 = not played] } */
  /* profile: what calibration has learned about this guitar, phone and room (see Profile). */
  constructor(rate, open, shapes, profile = null) {
    this.rate = rate; this.open = open; this.size = 16384; this.quickSize = 8192;
    const hann = n => Float32Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n));
    this.window = hann(this.size); this.quickWindow = hann(this.quickSize);
    this.noise = null; this.tone = profile?.tone || null; this.learned = profile?.chords || {}; this.enough = profile?.enough || 0.5;
    this.chords = Object.entries(shapes).map(([name, frets]) => {
      const notes = frets.map((f, s) => f < 0 ? null : open[s] + f), sounding = notes.filter(n => n !== null);
      return { name, frets, notes, sounding, template: this.template(sounding, this.learned[name]) };
    });
  }
  /* What a chord should sound like: theory, shaped by this phone's tone, moved towards real strums as they are collected. */
  template(notes, real) {
    const t = new Float32Array(HIGH - LOW);
    for (const n of notes) PARTIALS.forEach((p, h) => { const k = n + p - LOW; if (k < t.length) t[k] += this.pickup(n + p) / (h + 1) ** 1.2; });
    for (let i = 0; i < t.length; i++) t[i] = Math.sqrt(t[i]) * (this.tone ? this.tone[i] : 1);
    const theory = unit(t);
    if (!real?.n) return theory;
    const w = real.n / (real.n + 1);
    return unit(theory.map((v, i) => (1 - w) * v + w * real.mean[i]));
  }
  pickup(m) { const f = midiHz(m); return 1 / (1 + (130 / f) ** 2); }   // phone microphones hear little below 130 Hz

  /* What is sounding at each semitone, allowing for a guitar that is a little sharp or flat overall. */
  listen(x, quick) {
    const window = quick ? this.quickWindow : this.window, n = window.length, bin = this.rate / n;
    const mags = this.clean(spectrum(x.length === n ? x : x.subarray(x.length - n), window));
    const top = (hz, cents) => {
      let best = 0, at = 0; const a = Math.max(1, Math.floor(hz * 2 ** (-cents / 1200) / bin)), b = Math.ceil(hz * 2 ** (cents / 1200) / bin);
      for (let i = a; i <= b; i++) if (mags[i] > best) { best = mags[i]; at = i; }
      return [best, at];
    };
    // How far the whole guitar is from standard pitch. Every peak points to its distance from the nearest semitone,
    // as an angle on a circle, and the average direction is the answer.
    let re = 0, im = 0;
    for (let i = Math.ceil(150 / bin); i < 1300 / bin; i++) if (mags[i] > mags[i - 1] && mags[i] >= mags[i + 1]) {
      const a = Math.log(mags[i - 1] + 1e-9), b = Math.log(mags[i]), c = Math.log(mags[i + 1] + 1e-9), m = 69 + 12 * Math.log2((i + (a - c) / (2 * (a - 2 * b + c) || 1)) * bin / 440);
      const w = mags[i] * mags[i]; re += w * Math.cos(2 * Math.PI * m); im += w * Math.sin(2 * Math.PI * m);
    }
    const shift = Math.max(-40, Math.min(40, Math.atan2(im, re) * 50 / Math.PI));
    const level = Float32Array.from({ length: HIGH - LOW }, (_, i) => top(midiHz(LOW + i + shift / 100), 32)[0]);
    return { mags, bin, top, shift, level, heard: unit(level.map(Math.sqrt)) };
  }
  /* Noise removal, in two steps.
     1. Subtract the room: its power at each frequency, learned while nobody plays.
     2. Subtract what is spread out: a string is a narrow peak, while breath, knocks and hiss are broad.
        The broad part is a moving average that ignores peaks. */
  clean(mags) {
    const n = mags.length, quick = n < this.size / 2, out = new Float32Array(n);
    if (this.noise) for (let i = 0; i < n; i++) {
      const k = quick ? this.noise[2 * i] / 2 : this.noise[i], p = mags[i] * mags[i];      // half the window holds half the noise power
      out[i] = Math.sqrt(Math.max(p - 2.5 * k, 0.01 * p));
    } else out.set(mags);
    const half = quick ? 14 : 24, average = v => {
      const a = new Float32Array(n); let sum = 0;
      for (let i = -half; i < n; i++) { if (i + half < n) sum += v[i + half]; if (i - half - 1 >= 0) sum -= v[i - half - 1]; if (i >= 0) a[i] = sum / (Math.min(n - 1, i + half) - Math.max(0, i - half) + 1); }
      return a;
    };
    const first = average(out), floor = average(out.map((v, i) => Math.min(v, first[i])));
    for (let i = 0; i < n; i++) out[i] = Math.max(0, out[i] - 1.5 * floor[i]);
    return out;
  }
  /* Call while nobody plays. */
  learnNoise(x) {
    const now = spectrum(x, this.window).map(v => v * v);
    if (!this.noise) this.noise = now; else for (let i = 0; i < now.length; i++) this.noise[i] += 0.15 * (now[i] - this.noise[i]);
  }

/* How well every chord matches the sound right now. */
  fits(x) { const { heard } = this.listen(x, true); return Object.fromEntries(this.chords.map(c => [c.name, dot(heard, c.template)])); }
  /* A first guess, from half as much sound. */
  quick(x, names) {
    let best = null, fit = 0;
    for (const [name, f] of Object.entries(this.fits(x))) { const v = f + (names.includes(name) ? 0.015 : 0); if (v > fit) { fit = v; best = name; } }
    return fit > this.enough ? best : null;
  }

  /* x: the newest `size` samples. names: the chords worth naming first (this song's).
     target: the chord being practised, if one was chosen. */
  hear(x, names, target = null) {
    const sound = this.listen(x), { heard } = sound;
    const ranked = this.chords.map(c => ({ c, fit: dot(heard, c.template) + (names.includes(c.name) ? 0.015 : 0) })).sort((a, b) => b.fit - a.fit);
    const top = ranked[0];
    if (target) {
      const aim = ranked.find(r => r.c.name === target), same = String(aim.c.frets) === String(top.c.frets);
      if (top.fit < this.enough) return { name: null, fit: top.fit, problems: [], heard };
      if (same) return { name: target, fit: aim.fit, heard, ...this.check(aim.c, sound) };
      if (aim.fit < top.fit - 0.16) return { name: top.c.name, fit: top.fit, problems: [], missed: true, heard, why: this.check(aim.c, sound).problems };
      const { problems, tuning } = this.check(aim.c, sound);
      return { name: target, fit: aim.fit, problems: problems.length ? problems : [{ string: -1, kind: 'wrong' }], tuning, heard };
    }
    if (top.fit < this.enough) return { name: null, fit: top.fit, problems: [], heard };
    return { name: top.c.name, fit: top.fit, heard, ...this.check(top.c, sound) };
  }

  /* Is every string ringing, and nothing else? Only says so when the sound really shows it. */
  check(chord, sound) {
    const { level } = sound;
    const at = m => m >= LOW && m < HIGH ? level[m - LOW] / this.pickup(m) : 0;
    const strength = chord.sounding.map(at).sort((a, b) => a - b), usual = strength[strength.length >> 1];
    const problems = [], tuning = [];
    // How sharp or flat is this string? Only answered when no other string sounds near the same note.
    const cents = n => {
      const [size, i] = sound.top(midiHz(n + sound.shift / 100), 70), { mags, bin } = sound;
      if (size / this.pickup(n) < usual * 0.2 || size < Math.max(mags[i - 1], mags[i + 1])) return null;
      const a = Math.log(mags[i - 1] + 1e-9), b = Math.log(mags[i]), c = Math.log(mags[i + 1] + 1e-9);
      const off = 1200 * Math.log2((i + (a - c) / (2 * (a - 2 * b + c))) * bin / midiHz(n));
      return Math.abs(off - sound.shift) < 60 ? off : null;                 // further away is a different note
    };
    chord.notes.forEach((n, s) => {
      if (n === null || midiHz(n) < 105) return;
      // An overtone of a lower string can hide a silent one, so don't judge those.
      if (chord.sounding.some(o => o < n && PARTIALS.includes(n - o))) return;
      if (chord.sounding.filter(o => o === n).length > 1) return;
      const off = chord.sounding.some(o => o !== n && PARTIALS.some(p => Math.abs(o + p - n) <= 1)) ? null : cents(n);
      if (off !== null) tuning.push({ string: s, cents: off });
      if (off !== null && Math.abs(off - sound.shift) > 33) problems.push({ string: s, kind: 'tune', sharp: off > 0 });
      else if (at(n) < usual * 0.07) problems.push({ string: s, kind: 'quiet' });
    });
    for (let s = 0; s < this.open.length; s++) {
      const o = this.open[s];
      if (chord.frets[s] === 0 || chord.sounding.includes(o) || midiHz(o) < 105) continue;
      if (chord.sounding.some(n => PARTIALS.includes(o - n)) || chord.sounding.some(n => Math.abs(n - o) === 1 && at(n) > at(o) * 2)) continue;
      const own = chord.notes[s];
      if (own !== null && at(own) > at(o) * 0.7) continue;            // its fretted note is clearly there
      if (at(o) > usual * 0.45) problems.push({ string: s, kind: chord.frets[s] < 0 ? 'extra' : 'open' });
    }
    // A strong note that isn't in the chord at all, whichever string it comes from.
    {
      const already = problems.some(p => p.kind !== 'quiet');
      const classes = new Set(chord.sounding.map(n => n % 12));
      for (let m = this.open[0]; m <= this.open[this.open.length - 1] + 7; m++) {
        if (midiHz(m) < 105 || classes.has(m % 12) || chord.sounding.some(n => PARTIALS.includes(m - n))) continue;
        if (at(m) > usual * 0.6 && at(m) > at(m - 1) && at(m) > at(m + 1)) {
          // One fret away from where one finger should be, with the right note missing: that finger is on the wrong fret.
          const slips = chord.notes.map((n, s) => ({ s, by: m - n, n })).filter(q => q.n !== null && chord.frets[q.s] > 0 && Math.abs(q.by) === 1 && at(q.n) < at(m) * 0.4);
          if (slips.length === 1) { problems.unshift({ string: slips[0].s, kind: 'fret', by: slips[0].by }); break; }
          if (!already) { problems.push({ string: -1, kind: 'wrong' }); break; }
        }
      }
    }
    // A string that rings open is also missing its fretted note: say it once.
    return { tuning, problems: problems.filter(p => !['quiet', 'tune'].includes(p.kind) || !problems.some(q => q.string === p.string && ['open', 'fret'].includes(q.kind))) };
  }
}
/* Follows a song by probability. Every chord in the song is a place the player might be. Each moment of sound makes
   the places whose chord matches more likely, and the player mostly stays, often moves on by one, and rarely jumps.
   Because every place is always considered, it finds its way back after a mistake, a repeat or a skipped line. */
class ChordFollower {
  constructor(steps, sameShape) { this.steps = steps; this.same = sameShape; this.names = [...new Set(steps)]; this.go(-1); }
  go(i) {
    const n = this.steps.length;
    this.at = i; this.p = new Float64Array(n);
    if (i < 0) for (let k = 0; k < n; k++) this.p[k] = (k ? 0.3 / n : 0.7); else this.p[i] = 1;
  }
  /* fits: how well each chord matches the sound now. trust: how much this moment counts, from 0 to 1,
     both as evidence and as time in which you may have moved on.
     Returns true when the place on screen should move. */
  hear(fits, trust = 1) {
    const { steps, p } = this, n = steps.length, best = Math.max(...this.names.map(c => fits[c]));
    if (best < 0.4) return false;                        // talking, or nothing like this song
    const next = new Float64Array(n);
    let sum = 0;
    for (let k = 0; k < n; k++) {
      const come = p[k] * (1 - 0.085 * trust) + trust * ((k ? p[k - 1] * 0.08 : 0) + (k > 1 ? p[k - 2] * 0.002 : 0) + 0.002 / n);
      next[k] = come * Math.exp(7 * trust * (fits[steps[k]] - best));
      sum += next[k];
    }
    let top = 0;
    for (let k = 0; k < n; k++) { next[k] /= sum; if (next[k] > next[top]) top = k; }
    this.p = next;
    const near = top === this.at + 1;
    if (top === this.at || next[top] < (near ? 0.55 : 0.8)) return false;
    this.at = top;
    return true;
  }
}

/* What calibration learns. Kept on the phone, one per guitar, and small: numbers only, no sound. */
const Profile = {
  empty: () => ({ v: 2, clean: true, room: 0, loud: 0, chords: {}, tone: null, enough: 0.5 }),
  /* Adds one real strum. Recent strums count more, so it keeps up with new strings or a new room. */
  add(profile, name, heard) {
    const c = profile.chords[name] ??= { n: 0, mean: Array(heard.length).fill(0) }, k = Math.min(c.n, 11);
    c.mean = [...unit(Float32Array.from(c.mean, (v, i) => (v * k + heard[i]) / (k + 1)))].map(v => +v.toFixed(4)); c.n++;
  },
  /* This phone's tone: how real strums differ from theory at each pitch, smoothed. It improves chords never recorded. */
  finish(profile, open, shapes) {
    profile.tone = null;
    const plain = new ChordListener(48000, open, shapes), n = HIGH - LOW, top = new Float64Array(n), low = new Float64Array(n);
    for (const [name, c] of Object.entries(profile.chords)) {
      const t = plain.chords.find(x => x.name === name)?.template;
      if (t) for (let i = 0; i < n; i++) if (t[i] > 0.05) { top[i] += c.mean[i]; low[i] += t[i]; }
    }
    const raw = Array.from(top, (v, i) => low[i] ? Math.log((v + 0.02) / (low[i] + 0.02)) : null);
    profile.tone = raw.map((_, i) => {
      let a = 0, w = 0;
      for (let k = Math.max(0, i - 6); k <= Math.min(n - 1, i + 6); k++) if (raw[k] !== null) { const g = Math.exp(-((k - i) ** 2) / 8); a += g * raw[k]; w += g; }
      return +Math.min(2.5, Math.max(0.4, w ? Math.exp(a / w) : 1)).toFixed(3);
    });
    return profile;
  },
};
function unit(v) { let s = 0; for (const x of v) s += x * x; s = Math.sqrt(s) || 1; return v.map(x => x / s); }
function dot(a, b) { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }
/* Strength of each frequency (a standard fast Fourier transform). */
function spectrum(x, window) {
  const n = window.length, re = new Float32Array(n), im = new Float32Array(n), out = new Float32Array(n / 2);
  for (let i = 0, j = 0; i < n; i++) {
    re[j] = x[i] * window[i];
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
  }
  for (let len = 2; len <= n; len <<= 1) {
    const half = len / 2, step = -2 * Math.PI / len;
    for (let k = 0; k < half; k++) {
      const c = Math.cos(step * k), s = Math.sin(step * k);
      for (let i = k; i < n; i += len) {
        const j = i + half, a = re[j] * c - im[j] * s, b = re[j] * s + im[j] * c;
        re[j] = re[i] - a; im[j] = im[i] - b; re[i] += a; im[i] += b;
      }
    }
  }
  for (let i = 0; i < n / 2; i++) out[i] = Math.hypot(re[i], im[i]);
  return out;
}
