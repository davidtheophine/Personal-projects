# Bottle Lab

An exploration of the bottle's look: Templates and Saved on the left, the bottle with Save and a
row of suggestions in the middle, a section per aspect (lock, From…) on the right. The bottle is the
app's own engine (`../src/engine`), so what's saved here is a `look.js` design the app can use as is.

```sh
npm install
npm run dev      # open the lab (add ?scratch for a throwaway copy, ?readonly to only look)
npm run check    # headless checks on scratch files; starts and stops its own server
```

- The asset is `src/asset/` (the adapter, the engines and their render queue, the views). Everything
  else is the shell. Views: Alone (drag to swing), In the island (his home screen at true size),
  Every state (8 directions × upright and flat), Every bottle (the look on every kind).
- `npm run check` runs Chrome on the Mac's real GPU (the shader is too heavy for SwiftShader).
- `data/saved.json` is what's saved: Claude reads it. `.lab/inbox.json` is where Claude puts new
  suggestions for the lab to show.
- From the workbench's `exploration-lab` skill (its `reference/` has the adapter guide and the
  file formats).
