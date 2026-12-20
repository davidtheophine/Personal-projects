# Reference apps: pair a device, then control it

For Ondo, a grind-and-brew machine companion app. Every note below comes from screens I looked at, or from the vendor's own support text where I say so. Image paths are relative to `.context/research/refs/`.

Sources: US App Store pages (iPhone screenshots, from `srcset`), apple.com/home-app, Apple Support 104998 (Add a smart home accessory) and the iPhone guide "Control accessories with Home", MakeUseOf (iOS 16 light-control screenshots), Sonos support (Add a new product, Set up Era 100 / Move, the sonos.com setup guide), Engadget's Sonos setup guide, the Philips Hue Bridge setup page (with its app screenshots), Fellow's product/app pages and help snippets, and La Marzocco's app launch post plus its Linea Mini pairing guide.

---

## Apple Home

**Philosophy:** your home as one calm scrolling page of rooms, and every device is the same tile.

**Signature elements:** a big "My Home" title over a blurred photo wallpaper (warm field, blue sky). A row of category status pills under the title: Climate 74–80°, Lights 5 On, Security No Alerts. These are a summary of the whole house in four chips. Then Cameras, Scenes, and one section per room. A floating glass tab bar (Home, Automation, Discover) with an amber active pill (iOS 26).

**Type, colour, material, shape:** SF Pro. Large-title bold white over the photo. Tile names are semibold, and the state under them is regular grey. The tile tells on from off by material: an **on** tile is opaque cream-white with a saturated yellow icon disc, and an **off** tile is translucent, smoked into the wallpaper with a dim icon. Big temperatures sit in the tile in orange (heating) or blue (cooling) as the hero number. Radius is about 22 pt on tiles, and pills are full capsules. Settings sheets drop to plain iOS grouped lists (white rows on #F2F2F7, green toggles).

**Controls worth studying:**
- **The tall pill brightness slider** (31). A tall rounded rectangle about 170×480 pt, filled from the bottom in the light's own colour (peach at 60%), with a bulb glyph sitting in the fill. Drag anywhere on it. The header reads "Lamps · 60% Brightness". Six colour circles below are presets, and the first is the Adaptive one.
- **The thermostat arc** (04). A 270° track with two thumbs for a range ("Keep between 68–78"), a warm-to-cool gradient between them, and the big number centred. Under it a capsule mode picker ("Auto ⌃⌄") and a schedule hint ("Holding until next event").
- **The tile split:** the icon (left) toggles and the name (right) opens the control sheet (Apple's guide). Touch and hold also opens settings.
- Colour wheel with a Color | Temperature segmented control (32).

**Pairing flow** (Apple Support 104998 + 30):
1. Power the accessory and keep it nearby.
2. Tap + (a glass menu: Add Accessory, Scene, Automation, Room, People, Home).
3. Either scan its code or hold the iPhone near the accessory.
4. The accessory appears, and you tap it. Allow it to join the network.
5. Pick a room and give it a name.
6. Continue, then Done. It shows up as a tile in that room.

**Status and problems:** each state is one word under the tile name (Unlocked, Heating to 70°, Off, Closed). The category pills roll up problems ("1 Unlocked"). Activity history is a plain timestamped list (06). Schedules show as a row with a calendar icon, "9:00 AM – 5:00 PM / Weekdays", and Edit in the accent colour (07).

**Borrow:** (1) on and off told by material, opaque against translucent, not by a toggle; (2) the status-pill row as the machine's vitals (Water · Beans · Care); (3) the tall fill slider for strength, filled in the coffee's colour.
**Avoid:** the generic photo wallpaper. It makes the whole app look like everyone's home, so give Ondo its own ground.

**Best screenshots:** `apple-home/31-muo-ios16-light-dimmer.jpg`, `apple-home/22-applecom-endframe.jpg`, `apple-home/04-IMG_2535.jpg`, `apple-home/30-support-add-accessory-menu.png` (also 01, 07).

*Not found as an image: Home's Control Center tiles and Live Activities. Apple's guide confirms you can add a Home scene or accessory to Control Center, but I have no screenshot.*

---

## Sonos

**Philosophy:** the speaker disappears and the music is the interface. Rooms are just where it plays.

**Signature elements:** a black home page (My House) with a **persistent now-playing bar** floating above the tab bar: artwork, room name ("Kitchen, Patio"), the track, a speaker-count badge, play/pause in a circle, and a full-width volume line with its number (50) on the right. The bar takes a tint from the album art (teal here). The rooms view (03) is a stack of dark cards, one per room, each with its own volume line. The playing room's card is lit with the artwork's colour.

**Type, colour, material, shape:** a grotesk (Sonos's own sans), heavy large titles, tight. Pure black ground, #222 cards, white text, grey secondary. The only colour comes from the content (album art, service logos in circles). Radius about 20 pt on cards. Capsule tab bar with a separate circular search button. Settings is a dark sheet of product rows, each with a small photo of the actual speaker (05).

**Controls worth studying:**
- **Volume as a thin line with a numeral**, the same control in the mini bar, on each room card and in now playing (01, 02, 03). Thick white fill on a grey track, no thumb.
- **Now playing** (01): a sheet with big art, title, source logo, a scrubber with elapsed and remaining time, transport controls, volume, and then a row of three: queue, the room-group pill ("Kitchen, Patio" + battery), and more.
- **A play/pause ring** that doubles as progress (the arc around the pause button on 03).
- Setup suggestions as a horizontal card carousel at the top of Settings ("Tune Sonos Ace for Living Room · Estimated time 8 min").

**Pairing flow** (Sonos support + Engadget):
1. Plug it in and wait for the light to flash green.
2. Open the app. A pop-up card presents the found product, and you tap Add (or go to Settings, Add Speaker or Component).
3. Sign in or create an account.
4. Join Wi-Fi (phone and speaker on the same network).
5. Choose a room: a list of preset names or a custom one (11 shows the Room row).
6. Optional Trueplay: walk the room with the phone while test tones play.
7. Add services, then play.
(Third-party guides say the app asks you to bring the phone close to the speaker. Sonos's own articles don't spell this out.)

**Status and problems:** battery shown inline with a glyph and percent next to the room name ("Patio 63%"). The speaker count is a badge on the speaker icon. Setup tasks wait as dismissable cards.

**Borrow:** (1) a persistent "now brewing" bar that floats above the tabs on every screen; (2) a line slider with the value as a plain numeral, no thumb; (3) a pop-up card that finds the device the moment the app opens ("Ondo found nearby · Add").
**Avoid:** all-black with colour borrowed only from content. A coffee app has no album art, so it would go dead grey.

**Best screenshots:** `sonos/01-iPhone__U00286_9__U0029_-_1.jpg`, `sonos/03-iPhone__U00286_9__U0029_-_3.jpg`, `sonos/02-iPhone__U00286_9__U0029_-_2.jpg`, `sonos/05-iPhone__U00286_9__U0029_-_5.jpg`.

---

## Philips Hue

**Philosophy:** light is colour, so the UI is tinted with the colour your lights are right now.

**Signature elements:** room cards that are **gradients of the scene's actual colours** (purple→amber, blue→pink), each with a toggle and a full-width brightness slider inside the card (02). Scenes as square tiles with a circular photo swatch (Tropical twilight, Arctic Aurora) (03). A colour wheel with draggable teardrop pins, one per light, joined by a curve (05). A sync screen with a big round start button between WHAT and WHERE (08).

**Type, colour, material, shape:** Philips's own sans, with small spaced CAPS section labels (ROOMS, MY SCENES, COLOURS). Dark charcoal ground. The colour comes from the user's scenes. Blue (#0A6CFF-like) is for system actions (+, toggles on, Get started). Cards about 14 pt radius. Pill buttons.

**Controls worth studying:**
- **Brightness on the card itself** (02, 03): a thin track with a white thumb running across the bottom of each room card, so there's no need to open anything.
- **A compact vertical brightness pill** next to the wheel, labelled "80%" above (05).
- **Palette dots** for a scene: five overlapping colour circles and a shuffle button (04).
- Light tiles: a square with an icon, its name and a toggle at the foot, tinted the light's colour (03, 05).
- Automations: grouped by type (Wake up, Go to sleep, Custom), each row "07:00 • Wake up / Weekdays" with a toggle (07).

**Pairing flow** (Hue support + 21–23):
1. The app asks "Do you want to set up a Bridge?", with a 3D Bridge illustration and No / Yes (21). Later: Settings, Devices, then the blue +.
2. Scan the QR code on the bottom of the Bridge. The camera fills the screen and a green tick lands on the code (22).
3. "Hue Bridge found!" A ringed 3D Bridge with an orange arrow pointing at its centre button: press it to connect (23). Third-party guides give about a 30-second window.
4. Add lights, assign rooms, pick a first scene.

**Status and problems:** "All lights are on" under each room. The security summary sits at the top ("Disarmed · Ready to arm"; "Timeline · Nothing new"; "Devices · Everything OK") (02, 06). A Bluetooth-only mode is a header saying "All lights connected" (03).

**Borrow:** (1) a 3D render of the machine with an arrow at the exact button to press, then a "found!" moment; (2) scan the QR code on the device to identify it, then confirm on the hardware; (3) "Everything OK" as a one-line status that turns specific when it isn't.
**Avoid:** cramming four functions (security, sync, explore, automations) into five tabs. Ondo should stay one machine and one page.

**Best screenshots:** `hue/23-support-bridge-setup.jpg`, `hue/02-90b72563-24db-43d7-9c18-958aaa.jpg`, `hue/05-359757d0-6439-424d-bfd0-930fb3.jpg`, `hue/22-support-bridge-setup.jpg` (also 07).

---

## Fellow — Brew with Aiden

**Philosophy:** a precision brewer's recipe book, with the machine as a quiet object you check on.

**Signature elements:** the home page reads "Grab your favorite mug · Anytime is coffee time." over a list of devices, each a card with a circular photo of the machine and a green dot labelled **Online** (04). The device page shows the machine photo in a circle with a green status dot, then a **Profiles | Schedules** segmented control (02). Profiles come in collapsible groups: Fellow, Fellow Drops (ⓘ), Custom. Each profile row shows two facts with icons: thermometer "205° F" and a half-moon "1:16" ratio. The machine itself has a round ring display (gradient ring, "ready") and a single knob (12).

**Type, colour, material, shape:** a condensed grotesk for headlines (tight, editorial) and a neutral sans for the UI. Near-black #141414 ground, #2A2A2A cards, white text. Accent: a warm **mustard yellow** (Save, toggles on, step numbers). Setup illustrations are flat line art in cream, sage and pale blue (01). Cards about 16 pt radius. A full-width white capsule CTA ("Continue").

**Controls worth studying:**
- **Profile editor as a plain list** (03): Temperature 210° F ›, Coffee-to-Water Ratio 1:16 ›, Cold Brew toggle, Bloom toggle with a one-line explanation, then Bloom Ratio / Duration / Temperature, then pulses. Each row drills into a picker. It's dense and honest, but no control is designed for its value.
- A dashed "Create new profile +" row as the empty slot.
- Firmware is one page, "Version 1.4.5", plus a note that Aiden updates itself (05).

**Pairing flow** (01 + Fellow help snippets):
1. Add Device, then "Setup your device": (1) plugged in and close by, (2) Bluetooth on. Continue.
2. The app scans over Bluetooth for "Fellow Aiden".
3. Pick a 2.4 GHz Wi-Fi network and enter the password.
4. Account registration (some reviews blame failures here for blocking firmware updates).
5. Name the device. It appears on the home page as Online.
6. First use: the Learn tab, with a step-by-step "Making your first drink" guide (06).
Schedules (per Fellow): Create new, set the Ready time, choose a profile, set the quantity, set the frequency (once, daily, custom), Save. You need the clock set first. **Drops:** when connected, the machine downloads each week's new roaster profile by itself.

**Status and problems:** a green dot with "Online" is the only state on the home page. Help is FAQ links, not in-context fixes. Reviewers report schedules that didn't fire and Wi-Fi trouble.

**Borrow:** (1) a profile summed up in two glyph facts (temperature, ratio), which is the right density for a list of bags or recipes; (2) Drops: new recipes arrive by themselves, the model for scan-a-bag auto-adjust; (3) a numbered, illustrated pre-flight checklist before pairing.
**Avoid:** a settings-list profile editor where strength, ratio and temperature all look like the same chevron row. That is the opposite of taste-based.

**Best screenshots:** `fellow/02-6_7__App_Store_-_30.jpg`, `fellow/04-6_7__App_Store_-_33.jpg`, `fellow/01-6_7__App_Store_-_35.jpg`, `fellow/03-6_7__App_Store_-_31.jpg`, plus the machine `fellow/12-aiden-machine-ring-display.jpg`.

---

## La Marzocco

**Philosophy:** an engineer's instrument panel. Every boiler, dose and timer is a labelled readout.

**Signature elements:** the machine header shows a serial-style name (KB000001), the model, and a green "CONNECTED" with a Wi-Fi glyph, beside a photo of the machine. There's a power button in a ringed circle at the top right (02). Then sections ruled off with centred CAPS headers (BOILERS, MANAGE DOSES, PRE-BREWING, MACHINE). Each item is a card with a **coloured left edge** for its state (green on, tan heating, grey off). On the right of the card a ruled cell holds the big value with a small CAPS unit ("95.5 °C / TEMP", "1:2.05 / RATIO", "1.0 s / ON TIME"). The new app's home (21) is cream, with a "Coffee Station" promo card, an ALL DEVICES list (Linea Mini, Pico, each "connected"), and a black ADD DEVICE pill.

**Type, colour, material, shape:** a condensed grotesk (DIN-like) for the names and values, with lowercase labels ("coffee boiler 1", "heating up"). A light grey #F3F3F3 ground, white cards with a faint shadow, small radius (about 4 pt), black text. State colours are muted sage green and sand. The Watch app goes black, with one huge number (Shot timer "7s") or the machine photo plus an orange "Heating" capsule (07, 08).

**Controls worth studying:**
- **The value cell**: a big number with a CAPS unit under it, in a ruled grid inside the card. A schedule reads "10:17 ON | 10:18 OFF | thu DAY OFF" (03).
- **The state stripe** on each card's left edge.
- Watch: two circular actions (power, steam) and preset buttons "32gr / 42gr" for brew by weight. A low-battery warning badge on the scale (10).
- Last-brew report: 10 s extraction, the profile (Continuo), 93.9 °C target (09).

**Pairing flow** (Linea Mini guide):
1. Power on with the rocker switch.
2. Put it in pairing mode on the machine: power off, paddle left, power on, then paddle right (on the Micra, hold the buttons until the display reads "Conf").
3. App: Add new machine. Pick it from Found Devices (Bluetooth).
4. Choose a 2.4 GHz Wi-Fi network and enter the password. If it fails, move closer to the router.
5. Name it and give it a location. Done. Auto Update keeps the firmware current.

**Status and problems:** a word per component ("Heating up", "On", "Off"), the stripe colour, CONNECTED in the header. Machines can end up on Bluetooth only (the Play listing warns about Micra Wi-Fi). The scale's battery shows as a red warning badge on its photo.

**Borrow:** (1) the value cell, a big number over a tiny CAPS unit, for grams, °C, ratio and minutes; (2) the left-edge state stripe, a status you can scan with no icons; (3) a heating or brewing state with one huge number on the Watch and Lock Screen.
**Avoid:** pairing that needs a secret paddle-and-switch ritual on the machine. Ondo should need one obvious button press, or none.

**Best screenshots:** `lamarzocco/01-IMG_0325_resized.jpg`, `lamarzocco/03-IMG_0326_resized.jpg`, `lamarzocco/08-timer.jpg`, `lamarzocco/21-lm-coffeestation01.jpg` (also 07, 10).

---

## Patterns across them

**The pairing pattern that feels best: Hue's "show me the button".** The app opens on a found-device card (Sonos), you scan the code on the machine (Apple Home, Hue), and then you see a 3D render of *your* machine with an arrow at the one button to press, and "found!" when you do (Hue 23). Then you name it and pick a room in one step (Apple Home), and finish on a first-brew guide (Fellow's Learn). Wi-Fi is the weak step everywhere: Fellow and La Marzocco both need 2.4 GHz and both get Wi-Fi complaints. Ask for Wi-Fi after the button press, with the network picked in advance.

**The best control for a continuous value (strength): Apple Home's tall fill slider.** It's a fat rounded column you drag anywhere on, filled from the bottom, with the value stated in words in the header ("60% Brightness"). For Ondo, the fill takes the colour of the brew (pale amber for light, near-black for strong). The header reads it back as taste ("Bold · 1:15"), and stops at light / balanced / bold give a soft click. The runner-up is Sonos's thumbless line with a numeral, for the compact form on a card.

**The best control for a small count (cups): discrete steps you can see, never a slider.** Nobody here has a good one: Fellow hides quantity in a list row, and La Marzocco uses preset buttons ("32gr / 42gr" on the Watch). Take La Marzocco's approach: one round button per real choice (1 · 2 · 4 · 6 · 8 cups, or mug / carafe), with the choice filled, laid out like Hue's palette dots. Then pair it with a La Marzocco value cell showing the result in water ("600 ml").

**How a schedule is shown:** the same shape everywhere: **time first, big, then the recurrence underneath, then a toggle on the right** (Hue "07:00 • Wake up / Weekdays", Apple "9:00 AM – 5:00 PM / Weekdays · Edit"). La Marzocco shows it as a ruled grid of cells (ON 10:17 | OFF 10:18 | DAY OFF thu). Fellow's model is the right one for coffee: you set the **ready time**, not the start time. So show "Ready at 7:00 · Weekdays · Balanced, 4 cups" with a toggle, and the next run as a countdown on the home page.

**A running process on the Lock Screen (brewing):** none of the five shows a Live Activity in its screenshots. The closest are La Marzocco's Watch screens (one huge number, "Shot timer 7s", or the machine with an orange "Heating" capsule) and Sonos's now-playing bar with its progress ring. Put them together: a Live Activity and Dynamic Island showing the stage in words (Grinding, Blooming, Brewing, Ready), one big time-to-ready number, and a progress ring like the Sonos pause ring around a small machine glyph. When it finishes, it turns into a "Ready" state that you can dismiss. The phone app's persistent "now brewing" bar (Sonos) shows the same thing inside the app.
