# Drum kit + coin shortlist (2026-12-22)

All files: FLAC 48 kHz / 24-bit, start ~2 ms before the onset (`hit` in manifest.json), 1.5 ms fade-in (0.5 ms + 2 ms of prepended silence where the source began on the hit), faded where the hit is ~60 dB down, peak −1 dBFS. Licences checked on every sound page: all Freesound picks are **CC0 1.0**; the Sonniss coin is from the GDC bundle (royalty-free, no attribution).
**Caveat for every Freesound pick:** originals need a login, so these are cut from the ~190 kbps HQ OGG previews (44.1 kHz). Fine for one-shots, but not lossless. Measurements below are from the previews. nf = quietest 50 ms in the source file; t40 = tail to −40 dB below the hit; on→pk = −40 dB to peak.

## Kick (weakest role)
- **kick-1-1** KEVOY "acoustic kick" (82279; original 44.1/16 mono): on→pk 3 ms, t40 0.15 s, nf −89 dBFS, rolls off near 7.6 kHz (no beater click). Tight and short.
- **kick-1-2** KEVOY "kick" (82309): same uploader and session, on→pk 13 ms, t40 0.16 s, nf −89, darker (rolls off at 2.2 kHz). Probably not the same drum, so treat it as an alternate, not a real round-robin.
- **kick-2-1** Shōtotsu "Kick Drum" (689557; original 44.1/32): on→pk 7 ms, t40 0.31 s, has beater click (energy above 12 kHz at −37 dB), the most "produced". A different drum.
- I found no CC0 kick recorded as several takes of one drum in the time I had.
- Rejects: KEVOY "kick 2" clips (38 samples); pjcohen Processed Kick 1/2 nf −45 dBFS; CVLTIV8R Sonor Force clipped (185 samples); KaBlazik Acoustic 2 soft onset (34 ms); Sound_Bar_KK and karolist dull (roll-off 5.8–6.2 kHz); minorr Yamaha BD (only the PP take is CC0).

## Snare: pjcohen "Stereo Processed Snare Drum 1–4" (46529–46532; original 44.1/16 stereo)
- **snare-1-1…1-4**: four takes of the same drum, on→pk 0–1 ms, t40 0.41–0.42 s, >12 kHz −22 to −30 dB (bright), centre hits. The preview peaks overshoot 0 dBFS (4–19 samples) because the originals were normalised to 0 dBFS. That is a decode overshoot, not clipping in the recording; the files are now at −1 dBFS.
- Rejects: jannevse natural (12 clipped samples, nf −43); KEVOY acoustic snare (fine, but a single take); CVLTIV8R brass Ludwig (processed with a reverb tail, t40 0.6–2.9 s).

## Rim
- **rim-1-1** KEVOY "acoustic side stick" (82280; 48/16): cross-stick, on→pk 3 ms, t40 0.16 s, nf −87.
- **rim-2-1** KEVOY "acoustic snare rimshot" (82281; 48/16): on→pk 5 ms, t40 0.53 s, nf −91. Single takes.
- Reject: pjcohen closed rimshot (nf −35).

## Claps
- **clap-1-1…1-4**: tosha73 "A few samples of clapping" (502701; 48/24): real single claps, on→pk 1–7 ms, t40 0.05–0.07 s (very dry), >12 kHz −9 dB (bright). Silence between the claps is digital zero, so the uploader gated it.
- **clapgroup-1-1…1-4**: Wakerone "Claps Few People" (417554; 96/24): real group claps, on→pk 2–5 ms, t40 0.2–0.3 s, nf −70. Rr 1 runs 0.92 s (into the next clap's gap); the others are 0.13–0.31 s.
- Rejects: waveplaySFX unsliced claps (band-limited at 13 kHz, clipped); stuntstudio (clips, 78 ms onsets); olehenriksen (t40 about 1 s of room); synthnisse (a sample-pack clap).

## Snaps: snapssound "Finger Snaps_01" (535895; 48/24 mono)
- **snap-1-1…1-4**: same hand, same mic, peaks −4 to −5 dB, nf −66, full bandwidth, on→pk 14–27 ms (the finger slide before the crack). Room tail capped at 0.6 s with a fade.
- Rejects: dylanperitz (87 clipped samples, nf −38); Unicornaphobist (rolls off at 10.9 kHz); MrFossy (triples only); zmobie (single take, nf −59).

## Hi-hats: minorr Paiste 302+ 14" (original 44.1/16 stereo)
- **hatc-1-1 / 1-2** closed PP / P, **hatc-2-1 / 2-2** closed F / FF: on→pk 5–13 ms, t40 0.17–0.21 s, nf −90 to −102 dBFS, full band to 22 kHz. One take per dynamic, so the PP/P and F/FF pairs stand in for round-robins.
- **hato-1-1 / 1-2** semi-open PP / P, **hato-2-1 / 2-2** semi-open F / FF: t40 0.34–0.42 s, files 0.77–0.95 s, nf −102. The fully open takes ring 1.3–1.7 s, over the 1 s limit.
- **hatp-1-1** pjcohen Zildjian A Custom pedal "chic" (45668): nf −98, t40 0.18 s. Different hats from minorr's.
- Rejects: pjcohen closed (clips, nf −55); TheEndOfACycle "Closed Hit 02" (a good backup: 4 ms, t40 0.12 s, nf −94).

## Shaker: shpira "shaker21 130" (317102; 48/24)
- **shaker-1-1 / 1-2** soft (−16/−17 dB), **shaker-2-1…2-3** accents (−12 dB): on→pk 8–18 ms, about 0.1 s each, full band, nf −60. All from one played take, so they're 16th-note ready.
- Rejects: cernoel (dark, >16 kHz −48 dB); quatricise Tea Can (nf −37); fernandolins86 (a single take).

## Ride bell (optional): minorr Zildjian K Custom Session bell
- **ride-1-1** bell P (104235), **ride-2-1** bell F (104233): on→pk 3 ms, nf −76 / −83, capped at 3.5 s with a fade.

## Coin
- **coin-flick-1 (pick, cleanest)**: Sonniss GDC 2026, Cinematic Sound Design "Foley Coin Flip Single Fast" (96/24 WAV original). nf −80 dBFS, full band to 24 kHz+, ring partials 2591 / 2852 Hz (0 dB), 3373 / 8650 / 9298 Hz (−4 dB), wobble about 3 Hz, t40 0.43 s, t60 0.77 s. Clean, but the ring is short.
- **coin-flick-2 (pick, the purest "ting")**: sorce "coin,flip,toss,ring,metal,flick,catch" (425130; 96/24 original, HQ preview) at 19.64 s. on→pk 5 ms, one dominant partial at 4392 Hz with 6.9 / 9.9 kHz above it at −14 dB, a slow 1.7 Hz beating wobble (deep, about 30 dB peak to peak), rings to the room floor in about 0.45 s. The room bed is about −50 dBFS RMS (−40 dB below the ting) and mostly below 500 Hz, so I high-passed it at 250 Hz and gave it a 0.5 s fade.
- **coin-flick-3 / -4**: same file at 12.02 s (partials 4453 / 4603 / 4770 / 5060 / 6885 Hz, wobble 2.8 Hz) and at 32.58 s (6926 Hz dominant, 4450 / 9943 Hz, wobble 6.8 Hz). Same treatment.
- **No clean "spinning in the air" texture found.** sorce's 55.5 s "long ring" turned out to be low-frequency room noise.
- Rejects: Sonniss "Ting Coins" (a 656 / 1315 Hz jingle of several coins); SpaceJoe "Coin Spin 7" (spinning on a table); Eiravaein Eulerian (spinning on stone); dpren "Shimmer" (t40 0.28 s, 15 kHz fizz); jrsevers3 (nf −52); EricsSoundschmiede (nf −57); el_boss (t40 0.41 s, nf −61); FDP 557115 (the current one: t40 0.55 s, nf −62, thick 29 ms onset); artisan187 (band-limited, nf −50); rundog (peak −36 dB, nf −52).
