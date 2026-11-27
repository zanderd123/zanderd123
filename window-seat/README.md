# Window Seat (working title)

A cozy, passive people-watching game. You're in your apartment looking down at the
street; people walk past doing the things people do. Tap anyone to see a guess at
their story.

Four prototypes share one simulation:

| Prototype | File | Seat & look | Interaction |
| --- | --- | --- | --- |
| **A · Window Seat** | `prototypes/a-window-seat.html` | First person from a 3rd-floor sill, perspective, painterly light | Tap + Follow |
| **B · Bird's-Eye Pixel** | `prototypes/b-birds-eye.html` | Straight down, pixel art (rotates to vertical on phones) | Spot the 9 regulars |
| **C · Tiny Town** | `prototypes/c-tiny-town.html` | Isometric miniature, tilt-shift | Time-lapse + Follow |
| **D · Sketchbook** | `prototypes/d-sketchbook.html` | Ink & watercolour notebook page | Sketch people into your book |

`index.html` is the showcase (videos, storyboard, questions). Stills are in
`storyboard/frames/`, recordings in `storyboard/video/`.

## Run

```sh
cd window-seat
python3 -m http.server 8000   # then open http://localhost:8000/
```

Drag to pan, tap a person, top-right for clock speed (1×/10×/60×) and weather
(clear → rain → snow).

## Code (`src/`)

- `sim.js` — street space (`x` along the block 0–2400, `z` 0 far side → 1 your side).
  `ARCH` defines archetypes: when they appear, speed, props, the stops they make
  (`plan`) and their captions. `REGULARS` appear at fixed times; `STATIONARY` are the
  pretzel vendor and the busker. Also cars, the 14 bus, pigeons, weather.
- `figures.js` — side-view people with walk cycles and props, dogs, bikes, cars,
  birds; top-down sprites. A `pen` draws them painted or as ink + wash.
- `views/window.js`, `topdown.js`, `iso.js`, `sketch.js` — each projects street space
  to the screen and implements `layout / render / pick / anchor / pan`.
- `main.js` — loop, input, selection, HUD wiring; `hud.js` — themed overlay;
  `post.js` — pixel dither, tilt-shift, paper grain, vignette; `core.js` — RNG, clock, sky.

To add a character type, add an entry to `ARCH` in `sim.js` (and a plan step in
`spawnPed` if they stop for something). `window.__ws` exposes debug hooks
(`setHour`, `weather`, `select`, `sketch`, …) used to make the storyboard.
