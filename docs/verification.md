# Release checks for 1.2.0

[Play](https://ottonicolo.github.io/PolyU-Battleground/) · [Build](development.md) · [Compatibility workflow](https://github.com/ottonicolo/PolyU-Battleground/actions/workflows/compatibility.yml)

## What the tests cover

| Area | Check |
| --- | --- |
| Rules | Four game modes, AI at five difficulty levels, timed rounds, parachutes, weather, damage and final results |
| Campus | 97 model files, 422 texture references, roof access, interior routes, doors and floor changes |
| Characters | Twelve animal heads at three resolutions, seven optional hats, eye clearance, body animation, camera bounds and crowd geometry |
| Browser | Localized menus, first session training, keyboard and mouse input, map pins, delayed loading and mobile share page |
| Rooms | Host invitation, guest approval, synchronization, reconnection and bot completion |
| Offline | Both HTML launchers, local profile, portable ZIP integrity and restore checks on Windows and macOS |

Run `npm test`, `npm run verify`, `python3 tools/audit.py` and `python3 tools/qa.py --pack-only` from the checkout. The last command compares both editions and checks two independent builds of the archive. Run the compatibility workflow for desktop browser coverage.

The 1.2.0 candidate passed 465 Node tests. The web and portable packages have 80 corresponding runtime files. The ZIP contains 56 embedded resources. For a downloaded copy, run `shasum -a 256 -c SHA256SUMS` in the directory containing both files.

## Timing

The game simulates 120 steps per second. Automated matches at normal difficulty averaged about 22 minutes for solo and squad survival, and 33 to 34 minutes for solo and co-op campaigns. The duration of a particular match depends on the players. Software rendering on the test machines checks correctness. Frame rates on player hardware vary.
