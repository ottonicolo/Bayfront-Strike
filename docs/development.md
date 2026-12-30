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
- [Profiles](../src/profile.js) enable persistence only for the offline package loaded from a file URL. The local profile holds one active match, career records and settings. Both launcher names resolve to the same page. A JSON export lets a player transfer a profile to a different browser or folder. Browser storage policies can affect persistence.

## Maps and packaging

The geometric source layers use metres, a horizontal origin of 836560 E, 818350 N in EPSG:2326 and elevations in Hong Kong Principal Datum. East is +X and north is −Z. Gameplay uses a separate local coordinate frame for each fictional arena. See [data and third-party notices](../site/NOTICE.txt), [the Noto font licence](../site/FONT.txt) and [the Barlow font licence](../site/BARLOW.txt).

`npm run level` repacks the checked-in model files and ambient field as `city.bin` and `bounce.bin`. This step uses NumPy. The [city loader](../src/city.js) requests those files alongside the [four surrounding layers](../src/payload.js) and material textures. The scene builder yields between groups so the lobby can respond to input and display progress. Use `python3 -m pip install -r requirements.txt` for the wider scenery toolchain. Rebuilding the source surveys uses local authoring material in `sources/`. These raw survey files and the large intermediate GLB exports stay outside the game distributions.

[Publish](../tools/publish.py) copies the resources needed by the game. For the web edition, [optimization](../tools/optimize.cjs) selects 11 checked-in distant textures and losslessly compresses three scene buffers. The [texture index](../site/distant/index.json) pairs each source with its web version so different build machines serve identical images. [Release packaging](../tools/release.py) uses full-size textures and wraps local data so opening the HTML from disk works without a server. [Installation](../tools/install.py) checks the archive and preserves player files on upgrade.

## Share a setup

The URL accepts `arena` (canopy, switchyard, highrise), `mode` (relay, clash, range), `level` (easy, normal, expert), `weapon` (rifle, smg, marksman) and `lang` (en, zh-Hans, zh-Hant). [Try the rooftop range](https://ottonicolo.github.io/Bayfront-Strike/?arena=highrise&mode=range&level=easy&weapon=marksman). Press Play to capture the pointer and unlock audio.

[DIVE](https://github.com/Mugen87/dive) and [TinyStrike](https://github.com/guyz/tinystrike) are useful references for shooter AI and browser play. The game uses the Yuka library directly. Its match rules, arenas, weapons, characters and local save format are specific to Bayfront Strike.
