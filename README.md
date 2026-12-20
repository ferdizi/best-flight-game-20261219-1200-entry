# Skyward Sortie — Island Air Patrol

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/ferdizi/best-flight-game-20261219-1200-entry/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/ferdizi/best-flight-game-20261219-1200-entry/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

A complete flight game in the browser: eight sorties over the low-poly island
of Vesper Cay — sky-ring runs, parachute cargo drops, a canyon slalom, a
rescue search, a storm return, a judged precision landing, a dawn lighthouse
dash and the evening night-mail run. Throttle and bank
discipline matter: fly slow and she stalls, fly thirsty and the tank empties,
meet the ground hard and the hull remembers. Chase, cockpit and tower
cameras, lit instruments, airspeed/altitude tapes, compass ribbon, island
minimap, objective checklist, hangar upgrades bought with mission stars, and
synthesised engine and wind sound. Ride sun-warmed thermals over the slopes
to save fuel, read each sortie's forecast and route before takeoff, chase
your logged best times, and earn the six pilot-logbook medallions from
First Flight to Island Legend. A pilot career ladder promotes you from
Cadet to Island Legend as sortie stars accumulate, a new patrol order
with its own scoring bonus is posted every calendar day, the tower talks
you through each flight on the radio log, the hangar paint shop offers
five liveries for patrol plane 07, and every debrief stamps an S/A/B/C
grade beside your stars. Press H for scenic photo mode, where the
instruments step aside and the island gets the frame. No library and no
network: plain canvas software 3D, every file under `game/`.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Or serve `game/` with any static HTTP server and open `game/index.html`.

Controls: W/S pitch, A/D bank, Shift/Ctrl throttle, Space drop cargo or
brake, G gear, T flaps, C camera, H scenic photo mode, P pause, M mute.
Mouse drag also steers.

Hand-in build (writes `out/dossier.json` like the grader):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=qgr0hfw9&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
