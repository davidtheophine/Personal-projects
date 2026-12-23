# The reel's music: where it stands

No track is picked yet. Two rounds of three 17 s snippets (0–17 s: the open, the montage, Mint's landing) were
written in code on the engine in `keyframes/src/film/music/` and rejected:

- **Round 1**: Drive, Anthem, Clockwork (`round1/`, brief `brief-round1.md`). "Too silly": about 500 events each,
  pizzicato, marimba, glock and harp.
- **Round 2**: Pulse, Weight, Engine (`keyframes/src/film/music/tracks/`, brief `brief-round2.md`). Minimal: about
  100 events each, low strings, piano octaves, low brass, timpani, a kick. Not liked either.

The recordings are all CC0: VS Chamber Orchestra CE (as in the Placeprint film), the Knights Hall impulse response,
and a drum kit cut from Freesound sounds (`kit/manifest.json` and `kit/SHORTLIST.md` name each one).
`INSTRUMENTS.md` lists what's recorded.

To check a render you can't listen to, use the tools in `tools/`:
- `review.py`: an onset at every cut, loudness and the low end.
- `lows.py`: which stem owns the low end.
- `count.mjs`: events, and the banned colours.
- `spec.sh`: a spectrogram with the cuts marked.
- `perdrum.py`: the kit's peaks.

Their paths point at `/tmp/reel-music/`. Render first with
`node keyframes/scripts/music-render.mjs --track <key> --to 17 --sfx`.
