# Changelog

Newest first. All dates are 2026.

## 25 December, 16:35: More than one password

**Added**
- The songbook can have several passwords. Guessing one is now three times slower.

## 25 December, 16:05: Songbook with a password

**Added**
- A private link can unlock the songbook with one tap.
- Songs can open an encrypted copy of the songbook with a password, once per phone. Choosing your own PDF still works.

## 25 December, 15:40: Finger slips

**Added**
- Calibrate and chord practice say when a finger is on the wrong fret, such as "String 4 is one fret too high".

**Fixed**
- Calibrate no longer learns from a strum with a misplaced finger. Opening it once relearns from your last recording without those strums.

## 25 December, 15:25: Lessons from real playing

**Fixed**
- The menu now stays at the bottom of the Songs page, including inside a song.
- The tuner could mistake a ringing string for room noise. Play then ignored most of what it heard. Phones that learned a wrong level correct themselves.

**Changed**
- Play judges each strum once, half a second in, and only reports a problem it hears twice in that strum.
- Long ringing chords no longer count as evidence that you moved on.

## 25 December, 15:11: Play

**Added**
- One **Play** button follows you through the song, colours each chord by how it sounded, and sums up at the end.
- Repeats such as "Chorus again" are written out in full.
- Tap any chord to practise it on a large diagram, all together or **String by string**.
- **Use the easiest key**, with the capo position that matches the original.
- The tuner ends with one strum of all strings, to catch any that shifted.
- "Keep tightening, 2 notes to go" for very loose strings.
- 30-second recording of real playing, saved only if you choose.
- Back up and restore everything the app has learned.
- A notice when a new version is ready, and a tip when strums are too loud for the phone.

**Changed**
- Words come first in Songs. Guitar, text size and key moved into Settings.
- The tuner's note and hint are much larger while listening.
- Strings are numbered from the thinnest on every page.
- Calibrate skips the strings if you tuned with the app in the last six hours.

**Removed**
- "Check my chords" and "Follow along" as separate buttons.

## 25 December, 15:00: First lessons from a real guitar

**Changed**
- Measures how sharp or flat the whole guitar is in a better way, which makes real chords match more closely.
- Calibration only accepts sounds clearly louder than the room, and waits until every string is ringing.
- Loudness limits in Songs come from the player's own strums.
- When a chord isn't clear at first, the chord check listens a little longer.

**Fixed**
- Room noise could be accepted as a strum and learned. Earlier calibrations are relearned from the recording on the phone, without the noise.

## 25 December, 14:42: Calibrate

**Added**
- Calibrate page. It learns the room, the strings and common chords, and shows a before-and-after score.
- Noise removal for chord check, follow along and calibration.
- **I played it right** button, and learning from correct strums while practising.
- Option to save the calibration recording as a WAV file.
- Source code, tests and documentation in this repository.
- Quick checks that take seconds.

**Changed**
- Follow along now weighs every place in the song, so it can recover when lost.

**Fixed**
- Follow along stopped hearing the guitar during steady playing.
- The tuner could read a note three times too low, and wrongly say "Tighten".

## 25 December, 13:59: Coach

**Added:** guided tuning, out-of-tune warning, follow along, words as text with adjustable size, key change, offline use.
**Changed:** faster chord check. The same guitar list on every page.

## 25 December, 13:29: Chord check

**Added:** checks chords through the microphone, practises a chosen chord, and supports GL1, standard guitar and Loog Mini.

## 25 December, 11:54: Chords in view

**Added:** a strip of chord diagrams that stays on screen while scrolling.

## 25 December, 10:08 to 10:37: Songs

**Added:** Songs page with search and filters, reading the player's own PDF.
**Changed:** calmer tuner, with "in tune" at 8 cents. Larger chord diagrams.

## 25 December, 09:54: First release

**Added:** tuner for five instruments, with automatic and single-string modes and reference notes.
