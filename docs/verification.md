# Release checks

[Play](https://ottonicolo.github.io/Bayfront-Strike/) · [Build](development.md) · [Windows and macOS runs](https://github.com/ottonicolo/Bayfront-Strike/actions/workflows/compatibility.yml)

## Reproduce the checks

Use Node.js, Python 3.11 or newer, a current Chrome installation and the Python dependencies. The full three-browser run also uses Microsoft Edge and Playwright WebKit.

```sh
npm ci
python3 -m pip install -r requirements.txt
python3 -m playwright install webkit
npm run build
npm run qa -- --browsers chrome msedge webkit --full
node tests/simulation.js 32
```

`npm run qa` uses Chrome by default. The `--full` flag plays out the offline modes in real time, checks the source scenery and inspects any locally installed model exports. Use `--pack-only` for a check of the committed bundle, web assets, reproducible ZIP and in-place upgrade. The [site checksums](SHA256SUMS) cover the source site directory. The downloadable ZIP has its own checksum attached to the release.

## Version 1.0.1

| Area | Evidence |
| --- | --- |
| [Simulation](../tests/simulation.js) | 1,152 of 1,152 matches ended. Of 30,329 respawns, zero overlapped cover or another teammate and zero were within six metres of a rival. |
| [Browser](../tests/browser.py) | Three arenas × three modes × Chrome, Edge and WebKit. All 27 combinations passed. Changes of arena worked offline after initial loading. No calls to the browser storage APIs under test. |
| [Scene data](../tests/payload.test.js) | All six scene buffers start in the first batch. The browser test counts the requests. The loader tests cover out-of-order responses, plain and compressed data, missing files and retry. |
| [Sky](../tests/horizon.py) | The renderer looks across the sky texture boundary at eight bearings and three elevations. The test measures the colour change between neighbouring columns to catch thin vertical seams. |
| [Desktop](../tests/player.py) | The test uses pointer and keyboard input and reads the scene for assertions. It checks aim, first elimination, reloading, jumping, crouching, more than one full turn, rapid menu toggles and the drag fallback. |
| [Touch](../tests/touch.py) | Simulated touch input across three languages and eight viewport sizes, including rotation, aiming, firing and loadout selection. |
| [Offline](../tests/offline.py) | Both entry names opened in Chrome, Edge and WebKit with networking disabled. Tests check the resource bytes and the local references in the two HTML files. |
| [Profiles](../tests/transfer.py) | Continue, export, import, eight malformed saves, overwrite confirmation, interrupted storage access and full quota. |
| [Source geometry](../tools/audit.py) | 97 component models and 27 material files. Only the resources required by the game are published to the website. |

The match simulation covers all combinations of two competitive modes, three arenas, three difficulty levels, two player behaviours and 32 seeds. One behaviour gives the player the same control logic as a bot. The other leaves the player stationary. Both skip preparation. A match exceeding 710 simulated seconds fails the run.

## Performance

With a local server running on port 47836, use `python3 tests/benchmark.py` to hold forward and fire in Team clash on all three arenas. The test samples browser animation callbacks with frame limiting disabled. Use `--vsync` to keep the browser limit or `--width 1920 --height 1080` to change the buffer size. Reports include the 95th and 99th percentile frame intervals and WebGL errors. Browser callback rates measure the test environment. Players can use **F3** to check their own session.

## Published package

The manual [compatibility check](../.github/workflows/compatibility.yml) accepts a release asset URL and its SHA-256 digest. Each run pairs Windows with either Apple Silicon or Intel macOS. Both runners download the same ZIP and verify its contents. With networking blocked, headless Chrome opens the Chinese entry point, fires a shot, pauses and reloads. The test then closes the browser, launches a new process with the same temporary profile and resumes the round through the English entry point. The hosted runners use software WebGL for portability. These runs check launch, input and local persistence.

Run `python3 tests/upgrade.py /path/to/previous.zip` after `npm run release` to test an in-place update. The [upgrade check](../tests/upgrade.py) resumed a 1.0.0 round in 1.0.1 on Chrome and Edge, preserved an extra player file, and verified the installed ZIP and its checksum.
