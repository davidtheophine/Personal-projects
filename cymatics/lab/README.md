# Exploration lab

An exploration of an asset's look: Templates and Saved on the left, the asset with Save and a row
of suggestions in the middle, a section per aspect (lock, From…) on the right.

```sh
npm install
npm run dev      # open the lab (add ?scratch for a throwaway copy, ?readonly to only look)
npm run check    # headless checks on scratch files; starts and stops its own server
```

- The asset is `src/asset/adapter.jsx` (here, a ticket stub). Everything else is the shell.
- `data/saved.json` is what's saved: Claude reads it. `.lab/inbox.json` is where Claude puts new
  suggestions for the lab to show.
- From the workbench's `exploration-lab` skill (its `reference/` has the adapter guide and the
  file formats).
