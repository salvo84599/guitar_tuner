# Guitar tuner and songs

A free tuner, songbook and chord coach that runs in a phone's web browser. No app to install, no account, no ads.

**Open it: https://salvo84599.github.io/guitar_tuner/**

| Page | What it does |
|---|---|
| **Tuner** | Guides you from the thickest string to the thinnest, with plain hints: "Tighten a little", "In tune ✓" |
| **Songs** | Opens your own songbook PDF as large text with chord diagrams. Changes key, follows along as you play and shows how each chord sounded |
| **Calibrate** | Learns how your guitar, phone and room sound, so the other two pages get more reliable |

Supported guitars: Yamaha GL1 guitalele, standard guitar, Loog Mini, and 4-string toy guitars tuned G C E A or D G B E.

## Using it

1. Open the link in your phone's browser, tap **Start Microphone** and allow it.
2. Tune, then open **Calibrate** and follow the steps. Choose a quiet moment.
3. In **Songs**, unlock the songbook with its password, or choose your own PDF. You only do this once on each phone.
4. To keep an icon, use the browser's **Add to Home screen**.

After the first visit it also works without internet.

### If something goes wrong

| Problem | Try this |
|---|---|
| The microphone is blocked | Allow it for this site in the browser's settings. It never works when a page is opened as a downloaded file |
| The Stop button doesn't fill with green as you play | No sound is reaching the page. Close other apps that use the microphone |
| Chords are misheard | Tune first, then calibrate. In Songs, tap a chord to practise it, and try **String by string**. If it was wrong about you, tap **I played it right** |
| Play is in the wrong place | Tap the chord you're on in the words |
| You see an old version | Tap **New version ready**, or close the tab completely and open it again |

## Privacy

- Sound is analysed on the phone. Nothing is recorded, except during calibration.
- A calibration recording stays in the browser. It leaves the phone only if you tap **Save the recording** and share the file yourself.
- A PDF you choose stays in the browser. `songbook.enc` is an encrypted copy of the owner's songbook, for their home use. Without the password it can't be read. Otherwise this repository holds song titles, artists and chord names, but no lyrics.
- There is no analytics, tracking or outside service.

## For developers

```
src/      what to edit: page templates, sound engines, chord and song data, build script
tests/    sound tests (Node) and page tests (Python with Playwright)
tools/    read the song list and chord shapes from a songbook PDF
docs/     product requirements and history
*.html, sw.js, icon.png, manifest.webmanifest   built files, published by GitHub Pages. Don't edit these
pdfjs/    Mozilla PDF.js, under its own licence
```

Build, then run the quick checks:

```sh
python3 src/build.py
node tests/sound/quick.js          # about 5 seconds
python3 tests/pages/smoke.py       # about 1 second
```

Before a large change to the sound code, also run the longer tests: `node tests/sound/tuner.js`, `node tests/sound/chords.js` and `python3 tests/pages/tuner_page.py`. The last one needs the files made by `tuner.js`.

Pushing to `main` publishes the site.

### How it listens

- **One note** (`src/engine.js`): autocorrelation finds which note it is, then the phase of its first three harmonics measures it precisely. It ignores the first moments of a pluck, when a string is still sharp.
- **Noise removal** (`src/chords.js`): the room's sound is measured while nobody plays and subtracted at each frequency. Then anything spread out, such as breath, knocks and hiss, is removed, because strings make narrow peaks.
- **Chords**: the sound is reduced to a strength per semitone and compared with what each chord shape should produce on that guitar. Calibration moves those expectations towards real strums.
- **Follow along**: a hidden Markov model keeps a probability for every chord in the song, so it can recover after a mistake or a skipped line.

More: [Product requirements](docs/PRD.md) · [History](docs/HISTORY.md) · [Changelog](CHANGELOG.md)
