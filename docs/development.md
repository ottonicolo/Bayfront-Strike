# Building PolyU Battleground

[Play](https://ottonicolo.github.io/PolyU-Battleground/) · [README](../README.md) · [Verification](verification.md)

## Quick start

A release runs directly from its extracted folder. To work on the source, use Node.js 22.14 or newer and Python 3.11 or newer. The commands below use a shell with `python3` on the path.

```sh
npm ci
npm run build
python3 tools/serve.py 47836
```

Open [localhost](http://127.0.0.1:47836/). Run `npm run build` after editing a client module. A fresh checkout contains the scenery, light maps, shaders and fonts required for the game.

| Command | Output |
| --- | --- |
| `npm test` | Rules, equipment, navigation, movement, geometry, input and local profile checks |
| `npm run verify` | Validate all 97 source models and their material references |
| `npm run qa -- --pack-only` | Compare the client bundle, package twice and check the installer without starting a browser |
| `npm run textures` | Refresh web texture variants after editing their full-size sources |
| `npm run web` | A static deployment in `target/web` |
| `npm run release` | Both editions and `target/archive/PolyU-Battleground.zip` |
| `npm run local` | Install the game in `release/PolyU Battleground`, refresh the ZIP and SHA-256 file together, and add both HTML launchers at the project root |
| `python3 tools/mac/build.py` | Optional universal macOS launcher using the Xcode command line tools |

The launcher looks for the installed game alongside the application and falls back to the public website. The portable ZIP has no native executable. Keep the extracted `data` directory beside the HTML pages. To distribute a release, upload `PolyU-Battleground.zip` with that spelling. The lobby and the three READMEs use the latest-release URL.

## Game code

[The lobby](../src/lobby.js) loads the desktop client and keeps phones on a lightweight share page. Start links accept `lang=en`, `lang=zh-Hans` and `lang=zh-Hant`. See [the map guide](maps.md) and [the outfit catalogue](outfits.md) for working links. The four mode values are `royale`, `squad`, `campaign` and `coop`. Difficulty ranges from `friendly` through `easy`, `normal`, `hard` and `expert`.

[Battle](../src/battle.js) uses a 1/120 s simulation step. Actual rendering speed depends on the browser, GPU, scene and graphics settings. [The renderer](../src/renderer.js) handles streaming and [character instances](../src/frames.js). [Building layouts](campus-buildings.md) and [floor plans](../src/floorplan.js) define the playable interiors. The layouts provide gameplay routes and are fictionalized.

[Map preparation](../src/map-cache.js) runs alongside the scene download. The browser starts a worker from `map-worker.js`, and the portable edition reads the bundled copy. The main canvas can also draw the map when workers are unavailable. [Scene preparation](../src/gpu-warmup.js) compiles shader variants and uploads textures and large buffers in batches. The [door view](../src/door-view.js) draws only the visible opening when looking between spaces.

[Profiles](../src/profile.js) store progress in the offline edition. Browser storage can depend on the file path and browser profile. Export before moving the installation, then import from the new location. Older compatible profiles retain settings and inventory. A match on a retired map cannot be restored on the new campus.

## Rebuilding art assets

The checkout includes the runtime meshes, lighting and textures. The local authoring archive contains survey inputs in `sources/` and the character references under `sources/artwork/PolyU-Battleground-1.3/characters/`. The added material originals live in `sources/artwork/PolyU-Battleground-1.5/`. The model files and layered source archive are separate from the public build.

The [three God characters](../src/celestial-model.js) share their skinned meshes across the character viewer and the match. [Casting effects](../src/celestial-fx.js) attach to the animated hands. Use `node tools/celestial-art.cjs --check` with the local artwork in `sources/artwork/PolyU-Battleground-1.6/` to verify the covers, body textures and spell textures. Omit `--check` to rebuild them. The website and ZIP include the ready-to-use textures.

The [runtime character loader](../src/couture.js) reads one compressed mesh per selected character. Each mesh carries skin weights, tapered hair ribbons, material ramps and expression coordinates. The viewer and the match share geometry while keeping joint transforms and facial animation independent. [The export tool](../tools/couture.py) is optional. Rebuilding from the original private Blender files uses Python with bpy, NumPy, SciPy and fast-simplification, plus the project’s installed Node dependencies. Run `python3 tools/couture.py GPT.blend Gemini.blend Claude.blend` with the three original project paths. The web and offline builds use the checked-in runtime assets directly.

The [animal coat](../src/animal-coat.js) follows the animated head surface. Human hair and clothing use the [suit geometry](../src/suit-geometry.js) and [materials](../src/suit-material.js). The [window](../src/glazing.js), [brickwork](../src/microfacet.js) and [interior](../src/interior-light.js) details run on top of the original campus survey geometry.

With those sources present, `node tools/cover.mjs` packs the cover illustrations and wardrobe icons. Character depth sampling uses Python, PyTorch and Transformers with [Depth Anything V2 Small](https://huggingface.co/depth-anything/Depth-Anything-V2-Small-hf). Use the local checkpoint with its configuration and the weight checksum verified by the script.

```sh
python3 tools/character-depth.py --model /path/to/local/checkpoint
node tools/characters.mjs
npm run build
python3 tools/audit.py --manifest
```

The character builder packs front, side, rear and eyelid textures, together with depth samples. [The head builder](../src/animal-head.js) creates three mesh resolutions with shaped ears, snouts, hair and horns. The wardrobe and the live match share these meshes. [Motion profiles](../src/animal-motion.js) control ear flex, gaze, blinking and delayed tail motion across the twelve species. [Fur shading](../src/animal-fur.js) adds surface detail at close range. [The studio test](../tests/turntable.py) uses Playwright Chromium and the game renderer. For a video, install imageio-ffmpeg and pass `--faces 9 --frames 120 --fps 24`.

See [the credits](../site/NOTICE.txt) for source data and licences.
