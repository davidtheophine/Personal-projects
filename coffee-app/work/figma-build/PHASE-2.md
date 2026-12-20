# Phase 2: build the phones

Go. The design system is landing in two registries, `.context/figma/registry-ds-a.json` (status bar, menu/back
buttons, lead pill, page title, warning, icons, every Ondo/Glass paint + effect style; then Circle, Circles, Primary,
Key, Bar, Segmented) and `.context/figma/registry-ds-b.json` (Machine with `Show drinks`, Display/Drum, Display/Says;
then coffee cards, wheels, menu head/rows, settings rows, toggle, coffee marks + Ondo/Coffee/* paint styles, level
ruler). Some are still being built.

1. **Now:** build what doesn't wait on a missing component:
   - your `Parts · <flow>` components (the pieces only your flow uses),
   - in every phone: the status bar, the top sheet (paint style `Ondo/Sheet/Ground` + effect `Ondo/Sheet/Edge`, its
     dumped radii), the machine + its display content, page titles, warnings, statements, the sentence, lists and
     text, the lead pill, menu/back buttons.
   Leave the places for components not yet in the registry empty: don't hand-build stand-ins for them.
2. **Before each phone, re-read both registries.** Use each component as soon as it appears. When a registry has
   `"_status": "done"`, everything in it is final.
3. When both are done: fill in the rest, then the arrows, the prototype links, and the checks (FLOW-AGENT.md phase 2
   steps 2–6, BRIEF.md "Quality bar"). If a registry still isn't done when you've built everything else, reply
   "waiting on <component names>" and stop; you'll get a message.
