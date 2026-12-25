# History

How the project got here, and what each step taught us. For the list of changes, see the [changelog](../CHANGELOG.md).

## 1. A tuner in one file

It began as a single web page for tuning a Yamaha GL1, with a drawing of its headstock. The drawing follows a photo of the real guitar, not the first written description, which had two strings swapped.

**Lesson:** browsers block the microphone when a page is opened as a file. A tiny page, an Android app and a free host were all tried before GitHub Pages solved it.

## 2. Fast, then steady

The first version was about a third of a second behind. The second was fast but jumped around, because it had only been tested with perfect artificial notes. The third waits for each pluck to settle, then measures the string's harmonics.

**Lesson:** test with sounds as messy as real life.

## 3. Songs

The songbook PDF is opened on the phone, because lyrics can't be published. Songs were first shown as pictures cut from the page, and later as real text.

## 4. Listening to chords

Chord shapes were read from the songbook's diagrams, so the software knows which notes each string should make. A C with one finger lifted sounds much like Em, which is why players can tap a chord to say which one they mean.

## 5. Calibration

Follow along worked in tests but not in real use. There were two reasons: steady playing was slowly mistaken for background noise, and once lost it could not recover. In a harsher test, the old version was on the right chord 37–60% of the time. It was rebuilt on probability, noise removal was added, and the Calibrate page was created so the software can learn from real guitars.

**Lesson:** a test that skips part of the real path can't find the bugs there. And slow tests get in the way, so the everyday checks now take seconds.

## 6. The first real recording

A real GL1 recording showed the tuner steady to about one cent, and all 11 real strums named correctly. But four of the 15 "strums" were room noise that the page had accepted. Learning from them made some chords harder to tell apart, while learning from the real ones made them easier.

**Lesson:** what a system learns from matters more than how it learns.

## 7. The first real playing

Thirty seconds of a real song showed that the tuner had saved a ringing string as the "room noise" level, eleven times too high. Play was hearing only 17% of the recording. With the level corrected it hears 86%, and makes both chord changes in the recording. The same recording showed that a strum is best judged about half a second in: earlier it is still building, and later other strings start to hum.

**Lesson:** anything the app learns by itself needs a sanity check before it is trusted.

## 8. A finger on the wrong string

In a second real calibration, two of three C strums had the ring finger on the 4th string instead of the 5th. Calibrate accepted them, so it learned a wrong C. It now names the slip and refuses to learn from it. Both slips were caught, with no false alarms on the other 24 real strums.

**Lesson:** when a strum doesn't match, the player may be the one who slipped. Say what was heard.

## Decisions worth remembering

| Decision | Why |
|---|---|
| Web page, not an app | Nothing to install, and works on any phone |
| No server | Privacy, no cost and offline use |
| "In tune" is 8 cents, not 5 | 5 was frustrating to hit, and the difference is hard to hear |
| No chromatic mode | Kept the screen simple once every guitar had its own tuning |
| Learned data is numbers, not sound | Small, private and quick to use |
