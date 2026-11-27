# Tiny Town

A cozy, passive people-watching game. From a high balcony you watch one little
street as an isometric miniature: commuters, dog walkers, a busker, kids at the
fountain, a late-night karaoke crowd. Nothing to lose; just things to notice.

![Afternoon](screenshots/2-afternoon.jpg)

## Play

```sh
cd tiny-town
python3 -m http.server 8000   # open http://localhost:8000/
```

| Input | Does |
| --- | --- |
| Drag | Pan around the block |
| Scroll / pinch | Zoom |
| Tap a person | See who they might be; **Follow** keeps them in view |
| Gold star above someone | A regular you haven't met, or a moment you haven't noticed |
| Pause · 1× · 10× · 60× | Clock speed (60× = a day in about 19 minutes). People and cars speed up too: 3× at 10×, 7× at 60×, so they stay watchable |
| **Spot it** | 30-second mini-game, see below |
| Weather button | Cycle clear → rain → snow |
| Book button / `J` | Journal |
| Note / speaker | Music / all sound |
| Space · Esc | Pause · close |

## The loop

- **A day** runs 7 AM → 2 AM. At the end you get a summary of what you noticed, and
  tomorrow's forecast. Each day has its own weather.
- **Regulars (9):** people who show up at about the same time every day (Biscuit
  the corgi at 7:35, Mr. Feld and the pigeons, Sal's pretzel cart, Marguerite the
  busker...). Tap them to meet them; the journal shows when to look for the rest.
- **Moments (16):** small things that happen. Tap someone *while* it happens: a
  balloon let go, a grocery bag giving up, a hat chased down the block, a tip for the
  busker, someone making the bus, a wish in the fountain, sharing an umbrella...
- Progress (day, journal, sound settings) is saved in the browser.

## Spot It

Press **Spot it** in the top bar. A Wanted card describes someone with a stand-out
look (a red beanie, a top hat, a dalmatian, a surfboard, a pink suitcase, a yellow
umbrella...). They walk onto the street among the crowd; tap them before they leave
the screen.

- 30 seconds; one target at a time, the next appears as soon as you find one.
- A wrong tap, or letting the target walk off screen, costs 2 seconds.
- Every find ramps it up: targets need 2 then 3 features to identify, decoys share
  all but one of them, the crowd gets denser and a little faster.
- The whole street moves at the 10× pace during a round, and the target walks at
  the same speed as everyone else, so speed never gives them away.
- Your best score is saved. During a round the tilt-shift blur is off and trees are
  see-through, so nobody is unfairly hidden.

## Code (`src/`)

| File | Role |
| --- | --- |
| `sim.js` | The street: archetypes and their routines, regulars, café, park path, cars, the 14 bus, pigeons, weather |
| `figures.js` | People (walk cycles, props), dogs, bikes, birds |
| `cars.js` | Detailed vehicles: wheels with hubcaps, raked glass, pillars, doors, mirrors, lights, plates; taxi sign, delivery-van livery, bus with passengers |
| `spotit.js` | The Spot It mini-game: targets, decoys, difficulty ramp, HUD, instructions and results |
| `render.js` | Isometric renderer: buildings, park, fountain, pond, café tables, lighting, sparkles; pan/zoom/pick |
| `post.js` | Tilt-shift blur (quarter-res) |
| `journal.js` | Regulars & moments content, forecast, save/load |
| `audio.js` | Procedural WebAudio: city hum, rain, birds, crickets, music box, chimes |
| `ui.js` | Title, top bar, person card, toasts, journal drawer, day summary |
| `main.js` | Loop, input (drag, pinch, wheel, tap), progression |

**Adding content:** a new kind of passer-by is an entry in `ARCH` (`sim.js`), plus
any stops it makes in `spawnPed`. A new moment is one line in `MOMENTS`
(`journal.js`) with a `test(p, S)`. A new regular goes in `REGULARS`.

`window.__tt` exposes debug hooks (`setHour`, `weather`, `select`, `endDay`, …).

## Next steps worth considering

- Wrap as a phone app (Capacitor) or desktop app (Tauri/Electron for Steam).
- More blocks / seasons, unlockable by filling the journal.
- Small multi-day stories between regulars.
- Hand-drawn sprites replacing the procedural figures.
