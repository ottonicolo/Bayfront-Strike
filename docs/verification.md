# Release checks for 1.4.0

[Play](https://ottonicolo.github.io/PolyU-Battleground/) · [Build](development.md) · [Compatibility workflow](https://github.com/ottonicolo/PolyU-Battleground/actions/workflows/compatibility.yml)

## What the tests cover

| Area | Check |
| --- | --- |
| Rules | Four game modes, AI at five difficulty levels, timed campaign rounds, 100–200 players, partial squads, shrinking circles, indoor exposure, parachutes, weather, fall damage and final results |
| Campus | 97 model files, 422 texture references, roof edges, low walls, desks, walk-through doorways and stairs |
| Characters | Twelve animal heads at three resolutions, seven optional hats, eye clearance, body animation, camera bounds and crowd geometry |
| Browser | Localized menus, first session training, keyboard and mouse input, map pins, delayed loading and mobile share page |
| Rooms | Host invitation, guest approval, synchronization, reconnection and bot completion |
| Offline | Both HTML launchers, local profile, portable ZIP integrity and restore checks on Windows and macOS |

Run `npm test`, `npm run verify`, `python3 tools/audit.py` and `python3 tools/qa.py --pack-only` from the checkout. The last command compares both editions and checks two independent builds of the archive. Run the compatibility workflow for desktop browser coverage.

The 1.4.0 candidate passed 513 Node tests. The web and portable packages have 80 corresponding runtime files. The ZIP contains 56 embedded resources. For a downloaded copy, run `shasum -a 256 -c SHA256SUMS` in the directory containing both files.

## Frame pacing

Run `python3 tests/field-review.py crossings --width 960` for the library route. The test records submitted triangles, draw calls and new shader programs. It forces a GPU readback for each view, so the elapsed times include synchronization. In Chrome with SwiftShader, the first view looking out through the library door compiled 84 programs during play in 1.3.0 and zero in 1.3.1. The corridor view submitted 117,871 triangles, down from 1,894,907.

## Timing

The game simulates 120 steps per second. At normal difficulty, automated 200-player matches using seed 43019 lasted 3 minutes 31 seconds in Solo Royale and 3 minutes 57 seconds in Squad Royale. To repeat the test, run `node tests/royale-simulation.js 1 43019 normal all auto 400 200`. The final argument is the player count.

The first contraction starts 60 to 90 seconds after takeoff. Each of the six stages has its own countdown and population threshold. Thresholds scale with the opening roster. The last circle closes on a walkable outdoor point. All floors use the same horizontal distance to the circle. Once the radius reaches zero, supplies stop working and damage continues until one side remains.
