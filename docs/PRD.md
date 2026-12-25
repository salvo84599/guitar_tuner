# Product requirements

Last updated: 25 December 2026

## Problem

Tuning a small guitar and learning songs on it takes several apps, many with ads, and few support instruments such as the Yamaha GL1 guitalele or the three-string Loog. Beginners also can't tell whether a chord sounds right.

## Who it's for

People learning at home on small or toy guitars, on their own or with children. They hold the guitar with both hands and have a phone in front of them.

## Principles

1. **Simple.** One main action per screen, in plain words.
2. **Trustworthy.** Say "not sure" rather than guess. Never suggest tightening because of the wrong string.
3. **Hands-free.** Once playing, nobody should need to touch the phone.
4. **Private.** Sound and songbooks stay on the phone.

## Requirements

Status: ✅ live · 🟡 live, needs proof on real guitars · ⬜ planned

### Tuner

| ID | Requirement | Status |
|---|---|---|
| T1 | Read strings from E2 (82 Hz) to A4 (440 Hz) | 🟡 |
| T2 | Show note, distance and a plain hint. "In tune" means within 8 cents | ✅ |
| T3 | Stay steady while a string rings, and follow the peg as it turns | 🟡 |
| T4 | Guide the player from thickest to thinnest, moving on automatically | ✅ |
| T5 | Let the player choose a string by tapping it on a drawing of the headstock | ✅ |
| T6 | Say "That sounds like E4" when another string is plucked, never "Tighten" | 🟡 |
| T7 | Play each string's note as a reference | ✅ |
| T8 | Readable from a metre away | 🟡 |
| T9 | Clear guidance for very slack strings | ✅ |
| T10 | Confirm the whole guitar with one strum | 🟡 |

### Songs

| ID | Requirement | Status |
|---|---|---|
| S1 | Open the player's own PDF without uploading it, or the owner's encrypted copy with a password | ✅ |
| S2 | Search by title, artist or chords, and filter by level | ✅ |
| S3 | Show words as text with adjustable size, and change key | ✅ |
| S4 | Keep chord diagrams visible while reading | ✅ |
| S5 | Say whether a strummed chord is right, and what to fix | 🟡 |
| S6 | Practise one chosen chord | ✅ |
| S7 | Warn when the guitar is out of tune | 🟡 |
| S8 | Follow the player through the song, scroll, and show how each chord sounded | 🟡 |
| S9 | Favourites and recent songs | ⬜ |
| S10 | Mark the problem string on the large diagram | 🟡 |
| S11 | Check a chord string by string | 🟡 |
| S12 | Write repeated sections out in full | ✅ |
| S13 | Suggest the easiest key | ✅ |

### Calibrate

| ID | Requirement | Status |
|---|---|---|
| C1 | Learn the room's noise, each string and common chords in a few minutes | 🟡 |
| C2 | Remove background noise before learning or judging | 🟡 |
| C3 | Use what was learned in the tuner, chord check and follow along | 🟡 |
| C4 | Show an honest before-and-after score | ✅ |
| C5 | Keep learning from correct strums while practising | 🟡 |
| C6 | Let the player save the recording, to help improve the software for everyone | ✅ |
| C7 | Reuse what the tuner heard, so strings are not asked for twice | ✅ |
| C8 | Back up and restore what was learned | ✅ |

### Everywhere

| ID | Requirement | Status |
|---|---|---|
| E1 | Work in a phone browser, with nothing to install | ✅ |
| E2 | Work without internet after the first visit | ✅ |
| E3 | Offer the same guitars, with the same names, on every page | ✅ |
| E4 | Everyday checks finish in under 10 seconds | ✅ |
| E5 | Keep the microphone on between pages | ⬜ |
| E6 | Say when a new version is ready | ✅ |

## Not planned

- Accounts, ads, analytics or a server.
- Publishing lyrics. They are other people's work.
- Judging which finger was used. A microphone can't hear that.

## How we measure it

These figures come from **simulated** guitars. They compare versions, but don't prove how well it works on a real one.

| Measure | Target | Latest |
|---|---|---|
| Tuner: typical error | under 2 cents | 0.6 cents |
| Tuner: first reading after a pluck | under 0.4 s | 0.23 s |
| Tuner: misleading readings when the wrong string is plucked | 0 | 0 in ten sets of random strings |
| Chord check: good chord marked right | over 93% | 97–100% * |
| Chord check: wrong chord passed as right | 0 | 0 * |
| Chord check: silent string noticed (six strings) | over 90% | about 70% * |
| Follow along: time on the right chord, hard conditions | over 90% | 88% |

\* Measured before noise removal was added on 25 December 2026. To be repeated.

## Open questions

- How well does each 🟡 item work on real guitars and phones? Shared calibration recordings are the best way to find out.
- Pegs on 4-string toy guitars vary, so the drawing may not match.
- The songbook reader expects one particular PDF layout. Other PDFs open as plain pages.
