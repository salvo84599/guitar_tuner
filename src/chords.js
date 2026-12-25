/* ---------- Chord listener ----------
   Knows which notes a chord shape should make on this guitar, then checks what it hears:
   which shape fits best, whether each string is ringing, and whether a wrong note is sounding. */
const midiHz = m => 440 * 2 ** ((m - 69) / 12);
const PARTIALS = [0, 12, 19, 24, 28, 31, 34, 36];       // a string's overtones, in semitones above it
const LOW = 38, HIGH = 101;

class ChordListener {
  /* open: the open strings as MIDI notes, low to high. shapes: { name: [fret per string, -1 = not played] } */
  constructor(rate, open, shapes) {
    this.rate = rate; this.open = open; this.size = 16384; this.quickSize = 8192;
    const hann = n => Float32Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n));
    this.window = hann(this.size); this.quickWindow = hann(this.quickSize);
    this.chords = Object.entries(shapes).map(([name, frets]) => {
      const notes = frets.map((f, s) => f < 0 ? null : open[s] + f), sounding = notes.filter(n => n !== null);
      return { name, frets, notes, sounding, template: this.template(sounding) };
    });
  }
  template(notes) {
    const t = new Float32Array(HIGH - LOW);
    for (const n of notes) PARTIALS.forEach((p, h) => { const k = n + p - LOW; if (k < t.length) t[k] += this.pickup(n + p) / (h + 1) ** 1.2; });
    for (let i = 0; i < t.length; i++) t[i] = Math.sqrt(t[i]);
    return unit(t);
  }
  pickup(m) { const f = midiHz(m); return 1 / (1 + (130 / f) ** 2); }   // phone microphones hear little below 130 Hz

  /* What is sounding at each semitone, allowing for a guitar that is a little sharp or flat overall. */
  listen(x, quick) {
    const window = quick ? this.quickWindow : this.window, n = window.length, bin = this.rate / n;
    const mags = spectrum(x.length === n ? x : x.subarray(x.length - n), window);
    const top = (hz, cents) => {
      let best = 0, at = 0; const a = Math.max(1, Math.floor(hz * 2 ** (-cents / 1200) / bin)), b = Math.ceil(hz * 2 ** (cents / 1200) / bin);
      for (let i = a; i <= b; i++) if (mags[i] > best) { best = mags[i]; at = i; }
      return [best, at];
    };
    let shift = 0, most = 0;
    for (let c = -40; c <= 40; c += 10) {
      let sum = 0;
      for (let m = 52; m < 84; m++) sum += top(midiHz(m + c / 100), 12)[0] ** 2;
      if (sum > most) { most = sum; shift = c; }
    }
    const level = Float32Array.from({ length: HIGH - LOW }, (_, i) => top(midiHz(LOW + i + shift / 100), 32)[0]);
    return { mags, bin, top, shift, level, heard: unit(level.map(Math.sqrt)) };
  }
  fits(x) { const { heard } = this.listen(x, true); return Object.fromEntries(this.chords.map(c => [c.name, dot(heard, c.template)])); }
  /* A first guess, from half as much sound. */
  quick(x, names) {
    let best = null, fit = 0;
    for (const [name, f] of Object.entries(this.fits(x))) { const v = f + (names.includes(name) ? 0.015 : 0); if (v > fit) { fit = v; best = name; } }
    return fit > 0.72 ? best : null;
  }

  /* x: the newest `size` samples. names: the chords worth naming first (this song's).
     target: the chord being practised, if one was chosen. */
  hear(x, names, target = null) {
    const sound = this.listen(x), { heard } = sound;
    const ranked = this.chords.map(c => ({ c, fit: dot(heard, c.template) + (names.includes(c.name) ? 0.015 : 0) })).sort((a, b) => b.fit - a.fit);
    const top = ranked[0];
    if (target) {
      const aim = ranked.find(r => r.c.name === target), same = String(aim.c.frets) === String(top.c.frets);
      if (top.fit < 0.72) return { name: null, fit: top.fit, problems: [] };
      if (same) return { name: target, fit: aim.fit, ...this.check(aim.c, sound) };
      if (aim.fit < top.fit - 0.16) return { name: top.c.name, fit: top.fit, problems: [], missed: true };
      const { problems, tuning } = this.check(aim.c, sound);
      return { name: target, fit: aim.fit, problems: problems.length ? problems : [{ string: -1, kind: 'wrong' }], tuning };
    }
    if (top.fit < 0.72) return { name: null, fit: top.fit, problems: [] };
    return { name: top.c.name, fit: top.fit, ...this.check(top.c, sound) };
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
    if (!problems.some(p => p.kind !== 'quiet')) {
      const classes = new Set(chord.sounding.map(n => n % 12));
      for (let m = this.open[0]; m <= this.open[this.open.length - 1] + 7; m++) {
        if (midiHz(m) < 105 || classes.has(m % 12) || chord.sounding.some(n => PARTIALS.includes(m - n))) continue;
        if (at(m) > usual * 0.6 && at(m) > at(m - 1) && at(m) > at(m + 1)) { problems.push({ string: -1, kind: 'wrong' }); break; }
      }
    }
    // A string that rings open is also missing its fretted note: say it once.
    return { tuning, problems: problems.filter(p => p.kind !== 'quiet' || !problems.some(q => q.string === p.string && q.kind === 'open')) };
  }
}
/* Follows a song: given the chords in order, notices when the player moves to the next one.
   It only has to tell the present chord from the next, which is far easier than naming any chord. */
class ChordFollower {
  constructor(steps, sameShape) { this.steps = steps; this.same = sameShape; this.go(-1); }
  go(i) { this.at = i; this.ready = this.skip = 0; }
  /* fits: how well each chord matches the sound now. Returns true when it moves on. */
  hear(fits) {
    const now = this.at < 0 ? 0.6 : fits[this.steps[this.at]], next = this.steps[this.at + 1], after = this.steps[this.at + 2];
    if (!next) return false;
    this.ready = fits[next] > 0.68 && fits[next] > now + 0.03 ? this.ready + 1 : 0;
    this.skip = after && this.at >= 0 && !this.same(after, this.steps[this.at]) && fits[after] > 0.72 && fits[after] > Math.max(now, fits[next]) + 0.06 ? this.skip + 1 : 0;
    if (this.ready >= 2) { this.go(this.at + 1); return true; }
    if (this.skip >= 7) { this.go(this.at + 2); return true; }        // one was missed: catch up
    return false;
  }
}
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
