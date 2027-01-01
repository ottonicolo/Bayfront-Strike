# Release checks for 1.6.0

[Play](https://ottonicolo.github.io/PolyU-Battleground/) · [Build](development.md) · [Compatibility workflow](https://github.com/ottonicolo/PolyU-Battleground/actions/workflows/compatibility.yml)

## What the tests cover

| Area | Check |
| --- | --- |
| Rules | Four game modes, AI at five difficulty levels, timed campaign rounds, 100–200 players, partial squads, shrinking circles, indoor exposure, parachutes, weather, fall damage and final results |
| Campus | 97 model files, 422 texture references, 45 playable sites, 303 indoor floors, 90 two-way ground and rooftop entrances, 508 interior doorways and 59 recessed displays and counters |
| Characters | Twelve animal heads at three resolutions, seven optional hats, eye clearance, blinking, gaze, ear and tail response at different frame rates, body animation, camera bounds and crowd geometry |
| God characters | Packed mesh integrity, joint weights, foot contact, accessory anchors, independent skeletons, first-person and third-person casting, beam duration, splash and area damage, cooldowns, flight across frame rates, safe landings, doorway effects, team health bars, lighting, player slots, saves and reconnection |
| Browser | Localized menus, first session training, four replayable tutorials, keyboard and mouse input, map pins, delayed loading and mobile share page |
| Rooms | Host invitation, guest approval, synchronization, reconnection and bot completion |
| Offline | Both HTML launchers, local profile, portable ZIP integrity and restore checks on Windows and macOS |

Run `npm test`, `npm run verify`, `python3 tools/audit.py` and `python3 tools/qa.py --pack-only` from the checkout. The last command compares both editions and checks two independent builds of the archive. Run the compatibility workflow for desktop browser coverage.

The 1.6.0 build passed 622 Node tests. The web and portable packages have 113 corresponding runtime files. The ZIP contains 86 embedded resources. For a downloaded copy, run `shasum -a 256 -c SHA256SUMS` in the directory containing both files.

## Map loading

The offline edition prepares the first map before the 3D renderer starts. One worker serves the page across arena changes. A queued map can be superseded, and the renderer closes stale bitmaps. Running `node --test tests/map-cache.test.js` covers these cases and recovery after a worker error. The Windows and macOS tests log local script and image requests and fail on any request error.

## Frame pacing

Run `python3 -m playwright install chromium --only-shell` after installing the Playwright Python package. Then run `python3 tests/campus-pacing.py route rain flight --output test-output/pacing`. Add `--strict` on a hardware renderer to flag new shader programs and image uploads in the measured frames. This headless test uses fixed camera poses and simulation steps. It disables audio, fullscreen and pointer capture.

The route visits 12 entrances and the surrounding rooms, sweeps across the campus from the air, turns in the square and checks eight roof approaches. The table reports the median of three runs per build after five warm-up frames per run, using headless Chromium on an Apple M4 Pro with ANGLE Metal at 1280 × 720, Ultra, 200 characters and seed 43018. Frame intervals include browser scheduling. CPU times measure the render call. These figures describe this computer and test route.

| Metric | 1.4.0 | 1.5.0 |
| --- | ---: | ---: |
| Local page ready, warmed shader cache | 5.21 s | 3.81 s |
| Measured frames per run | 1,642 | 1,642 |
| Median frame interval | 16.7 ms | 16.7 ms |
| 99th percentile frame interval | 25.0 ms | 19.1 ms |
| 99th percentile CPU time | 9.7 ms | 5.1 ms |
| New shader programs along route | 38 | 0 |
| Pixels uploaded from image sources along route | 34.59 million | 0 |

Across 4,926 measured frames per build, 9 intervals exceeded 33.4 ms in 1.4.0 and 2 in 1.5.0. Both of the latter followed an instantaneous camera jump from an upper floor to a crowd outside another building. The rainy route adds the HUD and checks all 45 sites, all 303 indoor levels and the roofs. It recorded 1,809 frames with a 19.8 ms 99th percentile and a 25.7 ms maximum. The flight test simulates the first 70 seconds of a 200-player squad match, including parachute descent and combat. In that run the first call to paint the HUD took 2.0 ms, down from 236.6 ms in 1.4.0. Across 4,200 frames the 99th percentile interval was 18.5 ms and the maximum was 21.0 ms.

`python3 tests/field-review.py crossings --width 960` provides a separate library test using SwiftShader. It reads pixels back after each view. The timing includes GPU synchronization.

## Timing

The game simulates 120 steps per second. At normal difficulty, automated 200-player matches using seed 43019 lasted 3 minutes 26 seconds in Solo Royale and 3 minutes 37 seconds in Squad Royale. To repeat the test, run `node tests/royale-simulation.js 1 43019 normal all auto 400 200`. The final argument is the player count.

The first contraction starts 60 to 90 seconds after takeoff. Each of the six stages has its own countdown and population threshold. Thresholds scale with the opening roster. The last circle closes on a walkable outdoor point. All floors use the same horizontal distance to the circle. Once the radius reaches zero, supplies stop working and damage continues until one side remains.
