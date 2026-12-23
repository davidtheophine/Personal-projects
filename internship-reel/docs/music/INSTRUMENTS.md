# The instruments (src/film/music/bank.js)

Each: the notes recorded (a note between is the nearest one pitched; keep within ~3 semitones of a recorded note, never past the ends by more than 2), its dynamic layers (vel picks one), takes per note (rr, used in turn), how long the recordings are (s), its release, hall send, pan and stem (bus).

| inst | recorded notes (sounding) | layers | rr | rec. len | release | send | pan | bus |
|---|---|---|---|---|---|---|---|---|
| piano | F1 A1 C#2 F2 A2 C#3 F3 A3 C#4 F4 A4 C#5 F5 A5 C#6 F6 | 1,2,3 | 1 | 9 | 0.3 | 0.25 | 0 | piano |
| bass | F#1 G1 A#1 C2 D2 E2 | 1,2 | 1 | 9.5 | 0.45 | 0.25 | 0.1 | strings |
| cello | E2 G2 B2 D3 F3 | 1,2 | 1 | 9.5 | 0.45 | 0.35 | 0.25 | strings |
| viola | E3 G3 B3 D4 F4 A4 | 1,2 | 1 | 9.5 | 0.45 | 0.35 | -0.1 | strings |
| violin | A3 B3 D4 F#4 A4 C5 E5 | 1,2 | 1 | 9.5 | 0.45 | 0.35 | -0.3 | strings |
| glock | G5 C6 G6 C7 G7 C8 | 1 | 1 | 4.5 | 1.2 | 0.5 | 0.15 | perc |
| clarinet | A#3 D4 F4 A#4 D5 F5 A#5 | 1,2 | 2 | 0.8 | 0.1 | 0.32 | -0.08 | winds |
| clarinet-long | D4 F4 A#4 D5 F5 A#5 | 1,2 | 1 | 8 | 0.4 | 0.35 | -0.08 | winds |
| flute | A4 C5 E5 A5 C6 E6 A6 C7 | 1,2 | 2 | 1.3 | 0.12 | 0.35 | -0.18 | winds |
| flute-long | C5 E5 A5 C6 E6 | 1,2 | 1 | 8 | 0.5 | 0.38 | -0.18 | winds |
| bassoon | A#1 C#2 F2 A2 A#2 C3 G3 C4 | 1,2 | 1 | 7 | 0.35 | 0.3 | 0.12 | winds |
| horn | C2 D#2 A#2 D3 F3 A3 C4 D5 F5 | 1,2,3 | 1 | 8 | 0.6 | 0.42 | -0.3 | brass |
| trumpet | A#3 C4 D#4 G#4 A#4 D5 F5 A5 | 1,2 | 1 | 6 | 0.35 | 0.38 | 0.04 | brass |
| trombone | A#1 C#2 D#2 F2 A#2 D3 F3 C4 C#4 D#4 F4 | 1,2 | 1 | 7 | 0.5 | 0.38 | 0.26 | brass |
| tuba | A#1 D#2 F2 A#2 D3 F3 A#3 D4 | 1,2 | 1 | 7 | 0.5 | 0.3 | 0.34 | brass |
| timpani | F2 B2 C#3 E3 G3 | 1,2 | 2 | 6 | 1 | 0.35 | -0.06 | perc |
| timp-roll | F#2 C3 C#3 E3 | 1,2 | 1 | 6 | 0.05 | 0.35 | -0.06 | perc |
| logdrum | D#3 | 1,2,3 | 2 | 1.5 | 0.2 | 0.3 | 0.2 | perc |
| harp | E1 G1 B1 D2 F2 A2 C3 E3 G3 B3 D4 F4 A4 C5 E5 G5 B5 D6 F6 A6 B6 D7 F7 | 1 | 1 | 5 | 0.5 | 0.35 | 0.22 | harp |
| violin-trem | G3 A3 B3 D4 F#4 A4 C5 E5 G5 B5 D6 | 1,2 | 1 | 7 | 0.45 | 0.35 | -0.3 | strings |
| viola-trem | C3 E3 G3 B3 D4 F4 A4 C5 E5 G5 B5 D6 | 1,2 | 1 | 7 | 0.45 | 0.35 | -0.1 | strings |
| cello-trem | C2 E2 G2 B2 D3 F3 A3 B3 C4 E4 G4 B4 D5 F5 | 1,2 | 1 | 6.5 | 0.45 | 0.35 | 0.25 | strings |
| solo-violin | G3 A3 C4 E4 G4 A4 C5 E5 G5 A5 C6 E6 G6 A6 C7 | 1,2 | 1 | 9 | 0.5 | 0.4 | -0.12 | solo |
| oboe | A#3 D4 F4 A#4 D5 F5 A#5 D6 F6 | 1,2 | 1 | 8 | 0.4 | 0.35 | -0.02 | winds |
| bass-pizz | E1 F#1 G1 A#1 C2 D2 E2 F#2 G#2 A2 C#3 E3 G#3 B3 | 1,2 | 2 | 2.5 | 0.12 | 0.22 | 0.1 | strings |
| cello-pizz | C2 E2 G2 B2 D3 F3 A3 C4 E4 G4 B4 D5 F5 | 1,2 | 2 | 2.5 | 0.12 | 0.3 | 0.25 | strings |
| marimba | F2 C3 G3 B3 F4 C5 G5 B5 F6 C7 | 1 | 1 | 3 | 0.35 | 0.3 | 0.12 | perc |
| violin-pizz | G3 A3 B3 D4 F#4 A4 C5 E5 G5 B5 D6 | 1,2 | 2 | 2 | 0.12 | 0.3 | -0.3 | strings |

Sounds by key (no note): `drum-3`, `drum-5`, `drum-7`, `swell` (hit 3.58 s), `swell-short` (hit 1.157 s), `bowed` (hit 1.6 s), `gong`, `tri-1` (hit 0.058 s), `tri-2` (hit 0.033 s), `tri-3` (hit 0.011 s), `tri-4` (hit 0.051 s), `tri-roll` (hit 0.04 s), `hall`

drum-3/5/7: a concert bass drum (felt), soft→loud. swell / swell-short: a suspended cymbal rolled up to its peak (the hit lands on the peak). bowed: a bowed cymbal. gong: a gong hit. tri-1…4: triangle hits; tri-roll. hall: the reverb IR (not for playing).
