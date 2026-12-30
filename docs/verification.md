# Release checks

[Play](https://ottonicolo.github.io/Bayfront-Strike/) · [Build](development.md) · [Compatibility runs](https://github.com/ottonicolo/Bayfront-Strike/actions/workflows/compatibility.yml)

## Version 1.1.1

The release checks use a fixed simulation step of 1/120 second. Match counts below come from reproducible simulation runs. Browser tests cover rendering, input and persistence separately.

| Check | Result |
| --- | --- |
| [Team matches](../tests/simulation.js) | All 1,152 matches ended. Of 30,697 respawns, none overlapped cover or a teammate or came within six metres of a rival. |
| [Royale](../tests/royale-simulation.js) | 288 matches across three difficulty levels and three player behaviours. All 96 fully simulated matches finished with one survivor. The other runs checked placement at elimination or victory. The test captured 1,525 checkpoints and reconstructed a sample for state comparison. |
| [Player movement](../tests/royale-pilot.js) | A simulated player finished 48 more Royale matches using movement, aiming, shooting and supply pickups. |
| [Map and geometry](../tests/campus-field.test.js) | Building faces, ground bounds, coordinates, supply markers, visibility and all seven safe-zone stages agree with gameplay. [Map tests](../tests/cartography.test.js) check screen-to-world conversions, zooming and touch gestures. |
| [Characters](../tests/suits.test.js) | [Wardrobe tests](../tests/wardrobe.test.js) cover 128 presets, 124 animated sets, seven effects, unique equipment draws and item pricing. [Camera tests](../tests/perspective.test.js) cover walls, aiming, the crosshair and shoulder view. |
| [Pointer](../tests/capture.py) | Chrome and Edge captured the pointer. Injected denials and WebKit also exercised controls without native capture. Checks include unrestricted turning, pause, temporary release and recovery. |
| [Touch](../tests/touch.py) | Simulated touch in English, Simplified Chinese and Traditional Chinese. The suite checks eight viewport sizes, rotation, movement, opening the map, marking, changing perspective and firing. A [store and map check](../tests/touch-store.py) covers ten layouts, including the 568 × 320 landscape view. |
| [Startup](../tests/streaming.py) | Direct Royale play and outfit previews skipped the six city scene buffers. Switching to a team map fetched each layer once. A cancelled load could complete without changing the active match. |
| [Web and ZIP](../tests/editions.py) | The web edition discarded changes on reload. Offline Chrome restored a 100-player match, purchase balance, clothes, language and camera setting after a restart. |
| [Upgrade](../tests/upgrade.py) | An in-place 1.0.1 upgrade resumed the saved round, retained a separate player file and checked the installed archive and checksum. |
| [Source assets](../tools/audit.py) | 97 component models, 422 survey images and 29 materials. The game distributions include the required runtime resources. |

The team simulation runs two game modes, three arenas, three difficulty levels, two player behaviours and 32 seeds. Both player behaviours skip round preparation. A team match exceeding 710 simulated seconds fails the check.

## Reproduce without a browser

Use Node.js 22.14 or newer and Python 3.11 or newer. Run these commands in the project root.

```sh
npm ci
python3 -m pip install Pillow
npm test
npm run verify
python3 tools/audit.py
npm run qa -- --pack-only
node tests/simulation.js 32
node tests/royale-simulation.js 32 71
node tests/royale-pilot.js 16
```

The packaging check compares the checked-in bundle against a clean build, verifies the web and offline files, builds the ZIP twice and tests the installer. The [site checksums](SHA256SUMS) cover the source site directory. The downloadable ZIP has its own checksum attached to the release.

## Browser checks

The manual [compatibility workflow](../.github/workflows/compatibility.yml) runs the web and game tests on Linux and pairs Windows with Apple Silicon or Intel macOS for offline tests. An optional release URL and SHA-256 digest let both operating systems test the exact published ZIP.

Use an isolated machine or runner for tests that exercise pointer lock, fullscreen and touch input. Install the Python dependencies with `python3 -m pip install -r requirements.txt`. The following commands use Chrome and software WebGL.

```sh
npm run release
python3 tests/field-review.py input
python3 tests/outfits.py
python3 tests/capture.py --browsers chrome
python3 tests/streaming.py
python3 tests/editions.py --web local --swiftshader
python3 tests/editions.py --archive target/archive/Bayfront-Strike.zip --swiftshader
python3 tests/transfer.py --archive target/archive/Bayfront-Strike.zip --swiftshader
python3 tests/touch.py --site target/web --strict --lang zh-Hans
python3 tests/touch-store.py --site target/web --lang zh-Hans
```

The [input review](../tests/field-review.py) enters every mode, sets and clears a waypoint, switches perspective, tests the scope, pauses, resumes and fires. Use `teams`, `campus` or `closet` in place of `input` to capture repeatable screenshots. The [outfit review](../tests/outfits.py) renders each group of eight from the front and back using the game models. Compare the results with the [outfit catalog](outfits.md). The [edition checks](../tests/editions.py) run the packaged client. The [profile checks](../tests/transfer.py) include import and export, damaged saves, blocked storage and quota limits.

To check an update, run `python3 tests/upgrade.py /path/to/previous.zip` after `npm run release`. The offline tests block networking, open **开始.html**, play and save, close Chrome and resume through **Start.html** in the same browser profile.

## Frame rate

Press **F3** during play to see the frame rate and drawing buffer size. Display refresh, browser scheduling, graphics hardware and scene complexity all affect the measurement. The hosted software renderer checks functionality. Measure performance on the target hardware.

On an isolated test machine with the local server on port 47836, run `python3 tests/benchmark.py --vsync --width 1920 --height 1080` to measure Team clash. The report includes the 95th and 99th percentiles of frame intervals and WebGL errors.
