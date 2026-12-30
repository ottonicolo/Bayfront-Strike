# Developer guide

[OpenPolyU 3D](../../README.md) · English · [简体中文](development.zh-Hans.md) · [繁體中文](development.zh-Hant.md)

## Build and test

Use Node.js 22.12 or later, Python 3 and Google Chrome. Run the commands from the repository root. The prebuilt website in `site/` can run independently of the source data. For UI or control changes, edit the source and rebuild the JavaScript bundle.

```sh
python3 -m pip install -r requirements.txt
npm ci
npm run build
npm test
npm run verify
```

| Source | Purpose |
| --- | --- |
| `src/app.js`, `src/assembly.js` | Application entry point, rendering and scene assembly |
| `src/stair-layout.js` | Tread dimensions and locations |
| `src/motion.js`, `src/physics.js` | Movement and collisions |
| `src/maps.js`, `src/lighting.js` | Surface materials and baked lighting |

## Coordinates and models

The three [v0.2.4 downloads](../../README.md#download-the-models) use the same scene origin and metres as their unit. For a point `(X, Y, Z)`, the Hong Kong 1980 Grid (EPSG:2326) easting is `836560 + X` and the northing is `818350 − Z`. The height above Hong Kong Principal Datum is `Y`.

The browser assembles the base geometry, local materials and collision meshes at startup. Desktop browsers load the nearby reflection captures first and blend in distant captures as the camera approaches. Touch devices use lighter shadows and fewer details. The static GLB files include textures. Their appearance depends on the viewer and its lighting.

## Modelling notes

The scene mixes surveyed terrain and building outlines with details estimated from imagery, including interiors, planting and street furniture. The main campus stair module has 1,384 individual steps, including 150 stationary steps on four escalators. Flight is limited to a foot elevation of 120 metres, and the overview uses a separate camera.

These notes document the reconstruction and its limitations. The technical notes are in Chinese.

- [University Square project](https://www.polyu.edu.hk/cdo/our-projects/space-enhancement/university-square/?sc_lang=en) · [Main entrance](../gate.md) · [Li Ka Shing Tower](../tower.md) · [Stairs and footbridges](../stairs.md)
- [Innovation Tower](../innovation.md) · [North campus](../north.md) · [Terraces](../terraces.md) · [Landscaping](../landscaping.md) · [Roofs](../rooftops.md)
- [Hung Hom Station](../station.md) · [Terrain and streets](../geodata.md)

## Rebuild source assets

A full rebuild requires the original geospatial data, texture masters and fonts in the local `sources/` directory. These are held separately from the published website and code. See the [geodata notes](../geodata.md) for acquisition and version checks. For a full audit, place the three GLB files under `assets/` and use checksums from the matching release.

```sh
python3 tools/north.py sources --offline
npm run assets
npm run verify
python3 tools/district.py
python3 tools/skyline.py
node tools/materials.cjs
python3 tools/letterforms.py
python3 tools/wood.py
```

After geometry changes, rebuild the website, bake lighting, export the models and run the checks.

```sh
npm run build
npm run bake -- --export
npm run reflections
npm run qa
python3 tests/interaction.py
python3 tools/audit.py --manifest
shasum -a 256 -c docs/SHA256SUMS
```

Use `npm run reflections` to regenerate 18 reflection captures after visual or geometry changes. Use `npm run bake` for lighting alone. To retain the intermediate data, run `npm run bake -- --export --jobs 5 --work .cache/bake`. To rebuild just the square, run `npm run assemble -- --source .cache/bake --square`. Choose `--preview` or `--hd` for either campus export. Run `python3 tests/models.py` to verify the models.

## Performance

Start a server with `python3 tools/serve.py 47836`. In a second terminal, check resource loading, offline viewing, recovery, rendering callbacks and GPU completion times.

```sh
python3 tests/resident.py --url http://127.0.0.1:47836/
python3 tests/present.py --seconds 4
python3 tests/hz120.py --method all
```

Physics runs at 120 steps per second. A frame at 120 fps takes 8.33 ms. Use `F3` to see the browser callback rate. The headless renderer measures throughput. For normal browser scheduling, add `--display` to `present.py`. Actual rates vary by device, display and resolution.

[Acceptance results](../acceptance.json) · [Model and frame checks](../verification.json) · [Resource checks](../runtime.md) · [Visibility checks](../visibility.md)

## Mac app

On Apple silicon, install the Xcode command line tools and build the local app.

```sh
npm ci
npm run build
python3 tools/mac/build.py
```

Keep `OpenPolyU 3D.app` beside `site/` and `tools/`. It starts its own server on port 47914, or a temporary port if busy, and shuts it down when the window closes. The app loads only the local tour. Use the browser version for external links.

With the browser server running on port 47836, run `python3 tests/turning.py` to check fallback turning, the Space key, pausing and the simulated native input bridge. On a Mac, check continuous turning and flight in the app itself. Press `Esc` or switch applications and check that the pointer, menu bar and Dock return.
