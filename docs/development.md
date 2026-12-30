# Building Bayfront Strike

[Play](https://ottonicolo.github.io/Bayfront-Strike/) · [README](../README.md) · [Verification](verification.md)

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
| `npm run release` | Both editions and `target/archive/Bayfront-Strike.zip` |
| `npm run local` | Install the game in `release/Bayfront Strike`, refresh the ZIP and SHA-256 file together, and add both HTML launchers at the project root |
| `python3 tools/mac/build.py` | Optional universal macOS launcher using the Xcode command line tools |

The launcher looks for the installed game alongside the application and falls back to the public website. The portable ZIP has no native executable. Keep the extracted `data` directory beside the HTML pages. To distribute a release, upload `Bayfront-Strike.zip` with that spelling. The lobby and the three READMEs use the latest-release URL.

## Client

- [App](../src/app.js), [input](../src/controls.js) and [HUD](../src/hud.js) handle the lobby, pointer lock, touch controls, loadout, feedback, spectating and results. The [language table](../src/language.js) contains English, Simplified Chinese and Traditional Chinese.
- [Battle](../src/battle.js) advances at 120 simulation steps per second. Rendering follows the browser. [Weapons](../src/ordnance.js) define damage, ammunition, accuracy and reload behaviour. [Sound](../src/sound.js) generates short effects using Web Audio.
- [Arena](../src/arena.js) defines level bounds, spawn points, terminals, ramps and cover in metres. The same shapes feed hit detection and the [3D field](../src/field.js). [Yuka](https://github.com/Mugen87/yuka) supplies the navigation graph and A* search. [Squad decisions](../src/squad.js) use sight, recent sounds, cover and the current objective.
- [Rendering](../src/renderer.js) uses [Three.js](https://github.com/mrdoob/three.js). [Frames](../src/frames.js), [view models](../src/arsenal.js), [dynamic shadows](../src/frame-shadows.js) and [impacts](../src/impact.js) share state with the simulation. Lower-spec devices keep contact shadows. Performance mode also skips the extra shadow pass.
- [Profiles](../src/profile.js) enable persistence for the offline package loaded from a file URL. The local profile holds one active match, career records, clothing, credits and settings. Both launcher names resolve to the same page. Export a JSON backup before moving a folder, changing browsers or clearing browser data. When another tab writes a newer profile, the older tab keeps its state in memory for export.

## Campus and equipment

The [campus plan](../src/campus.js) divides a 432 m square into 25 blocks. The [campus renderer](../src/campus-field.js), [map](../src/map-art.js), [visibility checks](../src/arena-index.js) and movement rules share that geometry. [Royale](../src/royale.js) assigns 100 starting positions, distributes 152 supply cases and runs seven stages of the safe zone. Each of the [99 bots](../src/royale-bots.js) can seek supplies, spot rivals or move toward the next ring. The [save format](../src/royale-save.js) preserves the ring, remaining supplies and individual actors.

[Cartography](../src/cartography.js) projects the same world coordinates into the minimap and full screen map. [Map gestures](../src/map-panel.js) convert taps and mouse clicks back into metres. The middle button uses the [sight line](../src/perspective.js) through the crosshair. The map pauses the simulation and releases the pointer until the player returns. See the [map guide](maps.md).

[Outfits](../src/wardrobe.js) combine seven slots. The seeded draw selects 99 different equipment combinations and reserves the player's combination. Changing clothes during a suspended match preserves the other outfits wherever possible. [Store](../src/store.js) prices are computed from the unowned components in the preview. Only an explicit purchase changes the balance. [Fitting](../src/fitting.js) and the match use the same character geometry, textiles, faces and effects. The first-person [gloves and sleeves](../src/weapon-hands.js) follow the equipped look.

The [camera](../src/perspective.js) checks the space behind the player before moving into third person. Aiming through a sight brings it forward. [Adaptive resolution](../src/frame-timing.js) samples frame intervals, adjusts after sustained misses and waits between changes. High and Performance use fixed pixel budgets. Press **F3** to see the actual frame rate and drawing buffer size.

## Maps and packaging

The geometric source layers use metres, a horizontal origin of 836560 E, 818350 N in EPSG:2326 and elevations in Hong Kong Principal Datum. East is +X and north is −Z. Gameplay uses a separate local coordinate frame for each fictional arena. See [data and third-party notices](../site/NOTICE.txt), [the Noto font licence](../site/FONT.txt) and [the Barlow font licence](../site/BARLOW.txt).

`npm run level` repacks the checked-in model files and ambient field as `city.bin` and `bounce.bin`. This step uses NumPy. The [city loader](../src/city.js) requests those files alongside the [four surrounding layers](../src/payload.js) for the three team arenas. A direct Royale session skips that download. An outfit link starts with the fitting room and prepares the lobby scene when the player returns. Switching from a pending city load to Royale or the store suspends scene assembly. Returning to the city reuses the same download.

Use `python3 -m pip install -r requirements.txt` for the wider scenery toolchain. Rebuilding source surveys uses local authoring material in `sources/`. Source surveys and intermediate GLB exports stay outside game distributions. The checked-in interface font covers all three languages. After adding Chinese text, place the licensed Noto Sans CJK HK Medium font in `sources/type/NotoSansCJKhk-Medium.otf` and run `python3 tools/interface_font.py`.

[Publish](../tools/publish.py) copies the resources needed by the game. For the web edition, [optimization](../tools/optimize.cjs) selects 11 checked-in distant textures and losslessly compresses three scene buffers. The [texture index](../site/distant/index.json) pairs each source with its web version so different build machines serve identical images. [Release packaging](../tools/release.py) uses full-size textures and wraps local data so opening the HTML from disk works without a server. [Installation](../tools/install.py) checks the archive and preserves player files on upgrade.

## Share a setup

The URL accepts `arena` (canopy, switchyard, highrise), `mode` (relay, clash, range, royale), `level` (easy, normal, expert), `weapon` (rifle, smg, marksman), `quality` (auto, performance, ultra), `view` (first, third), `lang` (en, zh-Hans, zh-Hant) and `outfit` (001 to 128). Royale always uses Bay Campus. An outfit link opens a free preview.

[Try the rooftop range](https://ottonicolo.github.io/Bayfront-Strike/?arena=highrise&mode=range&level=easy&weapon=marksman) · [Third-person Royale](https://ottonicolo.github.io/Bayfront-Strike/?mode=royale&view=third) · [Try Lifeline 003](https://ottonicolo.github.io/Bayfront-Strike/?outfit=003)

Press Play to capture the pointer and unlock audio.

[DIVE](https://github.com/Mugen87/dive) and [TinyStrike](https://github.com/guyz/tinystrike) are useful references for shooter AI and browser play. The game uses the Yuka library directly. Its match rules, arenas, weapons, characters and local save format are specific to Bayfront Strike.
