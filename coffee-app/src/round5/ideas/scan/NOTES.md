# Found it: Straight into the sentence (retired in round 5)

Round 4's idea for scan-found (`into-sentence`) is no longer a key screen in round 5 (keys.tsx has only the menu,
Home and Recalibrated), so its code here is deleted: nothing imported it.

What was borrowed: its second action. Found it (src/round5/coffees/scan.tsx, In focus, on the camera sheet) has
**Brew it** as a Key beside **Add to my coffees**: it adds the bag and goes into the sentence ("Make me 2 cups of
Kiambu AA", now: the order's time is dropped, the idea's "a bag you've just scanned is one you want to taste now").
Its machine display and the "Read off the bag" line didn't come along: the sentence view is drawn by its own part.

Round 4's version stays in src/round4/ideas/scan for reference.
