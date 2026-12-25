/* ---------- Guitars and chord diagrams ---------- */
// Every chord: [fret on each string, low to high (-1 = not played), fingers as [first string, last string, fret, finger]]
const BOOK = CHORDBOOK;
const GUITARS = GUITARLIST;
const NOTES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const remember = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch {} return null; };
let guitar = GUITARS.find(g => g.id === remember('instrument')) || GUITARS[0], shapes = {};
function useGuitar(g) {
  guitar = g;
  // Guitars with fewer strings use the thinnest strings of the same shape.
  shapes = Object.fromEntries(Object.entries(BOOK).map(([k, v]) => [k, v[0].slice(6 - g.open.length)]));
}
useGuitar(guitar);
const sameShape = (a, b) => !!a && !!b && String(shapes[a]) === String(shapes[b]);
function shift(name, steps) {
  const [, root, kind] = name.match(/^([A-G][b#]?)(.*)$/);
  return NOTES[(NOTES.indexOf(root) + steps + 120) % 12] + kind;
}
const COLOURS = ['#1f6fd8', '#1f6fd8', '#17834a', '#cf6a00', '#b52d86'];
function diagram(name) {
  const frets = shapes[name], n = frets.length, skip = 6 - n, gap = n > 4 ? 10 : 13, left = 36 - (n - 1) * gap / 2, x = s => left + s * gap;
  const high = Math.max(...frets), base = high > 4 ? Math.min(...frets.filter(f => f > 0)) : 1, top = 34, step = 12.5, y = f => top + (f - base + .5) * step;
  let d = '';
  for (let f = 1; f <= 4; f++) d += `<path d="M${x(0)} ${top + f * step}H${x(n - 1)}" stroke="#c9cfd6" stroke-width=".8"/>`;
  frets.forEach((f, s) => {
    d += `<path d="M${x(s)} ${top}V${top + 4 * step}" stroke="${f < 0 ? '#c9cfd6' : '#5d6875'}" stroke-width="${1.7 - (s + skip) * .2}"/>`;
    if (f < 0) d += `<path d="M${x(s) - 2.2} ${top - 9.2}l4.4 4.4m0-4.4l-4.4 4.4" stroke="#c62f2f" stroke-width="1.2"/>`;
    if (f === 0) d += `<circle cx="${x(s)}" cy="${top - 7}" r="2.4" fill="none" stroke="#1d2530"/>`;
  });
  d += base === 1 ? `<path d="M${x(0) - 1} ${top}H${x(n - 1) + 1}" stroke="#1d2530" stroke-width="2.4"/>` : `<text x="36" y="${top + 4 * step + 11}" font-size="8.5" fill="#c62f2f">starts at fret ${base}</text>`;
  for (let [a, b, f, finger] of BOOK[name][1]) {
    a = Math.max(0, a - skip); b -= skip;
    if (b < 0) continue;
    d += `<rect x="${x(a) - 4.7}" y="${y(f) - 4.7}" width="${x(b) - x(a) + 9.4}" height="9.4" rx="4.7" fill="${COLOURS[finger]}"/><text x="${(x(a) + x(b)) / 2}" y="${y(f) + 2.6}" font-size="7.4" fill="#fff">${finger}</text>`;
  }
  const t = document.createElement('template');
  t.innerHTML = `<svg viewBox="0 0 72 98" data-chord="${name}" role="img" aria-label="${name} chord" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700"><text x="36" y="16" font-size="16" fill="#0b4aa2">${name}</text>${d}</svg>`;
  return t.content.firstChild;
}

/* Strings are counted the usual way: 1 is the thinnest. */
const stringName = s => { const n = guitar.open.length, k = n - s; return `String ${k}${k === 1 ? ' (thinnest)' : k === n && guitar.id !== 'toy-uke' ? ' (thickest)' : ''}`; };
function advice(p) {
  if (p.string < 0) return 'One note sounds wrong. Check your fingers';
  const s = stringName(p.string);
  return p.kind === 'quiet' ? `${s} isn’t ringing` : p.kind === 'open' ? `${s} isn’t pressed down` : p.kind === 'fret' ? `${s} is one fret too ${p.by > 0 ? 'high' : 'low'}` : p.kind === 'tune' ? `${s} is out of tune` : `Don’t play s${s.slice(1)}`;
}
/* Problems that mean a finger is in the wrong place, so this strum must not be learned from. */
const misplaced = h => [...h.problems, ...(h.why || [])].filter(p => p.kind === 'fret' || p.kind === 'open');

/* ---------- What calibration has learned, per guitar ---------- */
const loadProfile = () => {
  try {
    const p = JSON.parse(remember('sound-' + guitar.id));
    if (p?.v !== 2) return null;                                // older ones could contain room noise
    // A room can't be nearly as loud as a strum: that was a ringing string, mistaken for the room.
    if (p.room > 0.04 || (p.loud && p.room > p.loud * 0.12)) { p.room = 0.015; p.gate = 0.003; }
    return p;
  } catch { return null; }
};
const saveProfile = p => remember('sound-' + guitar.id, JSON.stringify(p));

/* An ordinary WAV sound file, with notes about what was played tucked inside it. */
function saveWav(name, rate, pieces, notes) {
  const size = pieces.reduce((t, p) => t + p.length, 0) * 2; let note = JSON.stringify(notes);
  let text = new TextEncoder().encode(note); if (text.length % 2) text = new TextEncoder().encode(note + ' ');
  const head = new DataView(new ArrayBuffer(44)), tail = new DataView(new ArrayBuffer(8)), put = (v, o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  put(head, 0, 'RIFF'); head.setUint32(4, 44 + size + text.length, true); put(head, 8, 'WAVEfmt '); head.setUint32(16, 16, true); head.setUint16(20, 1, true); head.setUint16(22, 1, true);
  head.setUint32(24, rate, true); head.setUint32(28, rate * 2, true); head.setUint16(32, 2, true); head.setUint16(34, 16, true); put(head, 36, 'data'); head.setUint32(40, size, true);
  put(tail, 0, 'note'); tail.setUint32(4, text.length, true);
  saveFile(name, new Blob([head, ...pieces, tail, text], { type: 'audio/wav' }));
}
function saveFile(name, blob) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

