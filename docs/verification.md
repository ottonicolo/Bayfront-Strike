# Release checks for 1.3.1

[Play](https://ottonicolo.github.io/PolyU-Battleground/) · [Build](development.md) · [Compatibility workflow](https://github.com/ottonicolo/PolyU-Battleground/actions/workflows/compatibility.yml)

## What the tests cover

| Area | Check |
| --- | --- |
| Rules | Four game modes, AI at five difficulty levels, timed campaign rounds, untimed 200-player survival, parachutes, weather, fall damage and final results |
| Campus | 97 model files, 422 texture references, roof edges, low walls, desks, walk-through doorways and stairs |
| Characters | Twelve animal heads at three resolutions, seven optional hats, eye clearance, body animation, camera bounds and crowd geometry |
| Browser | Localized menus, first session training, keyboard and mouse input, map pins, delayed loading and mobile share page |
| Rooms | Host invitation, guest approval, synchronization, reconnection and bot completion |
| Offline | Both HTML launchers, local profile, portable ZIP integrity and restore checks on Windows and macOS |

Run `npm test`, `npm run verify`, `python3 tools/audit.py` and `python3 tools/qa.py --pack-only` from the checkout. The last command compares both editions and checks two independent builds of the archive. Run the compatibility workflow for desktop browser coverage.

The 1.3.1 candidate passed 489 Node tests. The web and portable packages have 80 corresponding runtime files. The ZIP contains 56 embedded resources. For a downloaded copy, run `shasum -a 256 -c SHA256SUMS` in the directory containing both files.

## Frame pacing

Run `python3 tests/field-review.py crossings --width 960` for the library route. The test records submitted triangles, draw calls and new shader programs. It forces a GPU readback for each view, so the elapsed times include synchronization. In Chrome with SwiftShader, the first view looking out through the library door compiled 84 programs during play in 1.3.0 and zero in 1.3.1. The corridor view submitted 117,871 triangles, down from 1,894,907.

## Timing

The game simulates 120 steps per second. In two automated matches at normal difficulty with 200 bots, solo lasted 5 minutes 32 seconds and squads lasted 6 minutes 11 seconds. These matches used seed 43019. There is no time limit or shrinking zone in either survival mode. Actual match length depends on the players. Software rendering on the test machines checks correctness. Frame rates on player hardware vary.
