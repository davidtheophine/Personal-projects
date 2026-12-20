# The working files behind Ondo

Everything made along the way, kept so the work can carry on from another computer.

| Folder | What |
| --- | --- |
| `figma-build/` | how the Figma file was built: the plans per flow (`plan-*.md`), the story and navmap, the registries of parts and design-system nodes (`registry-*.json`), the dumped screens (`dump/<flow>/`) and the build scripts (`lib.js`, `tools/`) |
| `research/` | references (Apple Home, Hue, Cash App, La Marzocco, Rivian and more) gathered for the directions |
| `shots/` | screenshots of every round's boards and screens |
| `rounds/` | the canvases and pages from rounds 4 and 5, the harness's round canvases, the dark canvas |
| `plans/` | the plans for the first rounds of directions |
| `brief-attachments/` | the briefs and reference images David attached along the way |

`figma-build/tools/dump.mjs` looks for puppeteer-core at a path on David's work Mac; set `PUPPETEER_CORE` to another copy to run it elsewhere.
