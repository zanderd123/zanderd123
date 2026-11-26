# Small Hours (working title)

A passive, cozy people-watching game. You look at a street of apartment buildings
through one night (7 PM → 6 AM). Lights turn on and off as residents go about their
evenings; tap a window (or a whole building) to watch someone's life for a while.

## What's here

| Path | What it is |
| --- | --- |
| `index.html` | Showcase page: prototypes, storyboard, videos, open questions |
| `prototypes/a-dusk-realism.html` | **A** · soft "animated realism" · continuous zoom into a window |
| `prototypes/b-lofi-pixel.html` | **B** · low-res dithered pixel art · iris-wipe into a window |
| `prototypes/c-paper-dollhouse.html` | **C** · flat cut-paper · tap a building, the front wall lifts off |
| `app/` | Baseline app all three prototypes run on (`?style=dusk|pixel|paper`) |
| `storyboard/frames/` | Storyboard stills (phone + desktop) |
| `storyboard/video/` | Screen recordings of each prototype |

## Run

ES modules need a local server:

```sh
cd small-hours
python3 -m http.server 8000
# open http://localhost:8000/            (showcase)
#      http://localhost:8000/app/        (baseline app)
```

Controls: drag to pan the street, tap a window/building, `Esc` goes back, `→` jumps
to the next lit window. Top-right: clock speed (1× ≈ 11 min night, 60× ≈ 11 s) and rain.

## Architecture (`app/src`)

- `residents.js` — content: buildings, 10 hand-written residents with schedules,
  name/routine pools for procedurally generated neighbours.
- `sim.js` — pure data. Builds the world from a seed; each frame moves every
  apartment to its current schedule entry and eases its light toward the target.
- `core.js` — seeded RNG, `NightClock`, easing, colour helpers.
- `style.js` — the three art-direction presets + sky keyframes + pixel palette.
- `render/` — `sky.js` (sky, stars, moon, skyline, rain), `building.js` (facades,
  windows, silhouettes, street), `room.js` (12 activity scenes + lighting),
  `figure.js` (people, cats), `post.js` (dither, paper grain, vignette).
- `main.js` — loop, camera, input, transitions; `hud.js` — DOM overlay.

To add a resident, add an entry to `FEATURED` keyed `buildingId-<floor><unit>`
(e.g. `alder-4B`) with `[startHour, activity, caption]` rows. Hours past midnight
are written as 24+ (1 AM = 25).

`window.__sh` exposes debug hooks (`setHour`, `open`, `openBuilding`, `next`, …)
used to generate the storyboard.
