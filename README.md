<h1 align="center">
  <img src="site/icon.svg" width="34" height="34" alt="" align="absmiddle">&nbsp; OpenPolyU 3D
</h1>

<p align="center"><strong>English</strong> &nbsp;·&nbsp; <a href="README.zh-Hans.md">简体中文</a> &nbsp;·&nbsp; <a href="README.zh-Hant.md">繁體中文</a></p>

<p align="center">Walk or fly through the Hung Hom campus of The Hong Kong Polytechnic University.</p>

<p align="center">
  <a href="https://ottonicolo.github.io/OpenPolyU-3D/"><img src="docs/readme/visit-en.svg" alt="Explore in 3D" height="40"></a>&nbsp;
  <a href="https://github.com/ottonicolo/OpenPolyU-3D/releases/tag/v0.2.4"><img src="docs/readme/models-en.svg" alt="Get models" height="40"></a>
</p>

<p align="center">
  <a href="https://ottonicolo.github.io/OpenPolyU-3D/"><img src="site/square.jpg" width="100%" alt="University Square and its clock tower"></a><br>
  <a href="docs/readme/courtyard.jpg"><img src="docs/readme/courtyard.jpg" width="32%" alt="Courtyard beneath a glazed canopy"></a>
  <a href="docs/readme/innovation.jpg"><img src="docs/readme/innovation.jpg" width="32%" alt="Entrance to the Jockey Club Innovation Tower"></a>
  <a href="docs/readme/library.jpg"><img src="docs/readme/library.jpg" width="32%" alt="Library lobby"></a>
</p>

<p align="center"><a href="https://ottonicolo.github.io/OpenPolyU-3D/?start=station&amp;lang=en">Hung Hom Station</a> &nbsp;·&nbsp; <a href="https://ottonicolo.github.io/OpenPolyU-3D/?start=hhb&amp;lang=en">Hung Hom Bay Campus</a></p>

## First visit

[Open the tour](https://ottonicolo.github.io/OpenPolyU-3D/) in a WebGL 2 browser and select **Enter**. Start at the clock tower in University Square. Walk under the covered bridges or double-tap **Space** to fly above the red brick rooftops. Press **M** for a view of the campus and Victoria Harbour, then press it again to return.

On a phone or tablet, move with the left stick and swipe on the right to look around. Tap **↑** to jump, double-tap it to fly, and hold **↑** or **↓** to change altitude.

At the end of the footbridge from the main campus, turn left at A1. Follow the **B1** signs through the public passage, then the **HHB** signs to the campus entrance. [Route notes](docs/station.md)

### Desktop controls

| Action | Default |
| --- | --- |
| Move and look around | `W` `A` `S` `D` and the mouse |
| Sprint | Double-tap `W` or hold `Ctrl` while moving |
| Jump or crouch | Tap `Space` or hold `Shift` |
| Start or stop flying | Double-tap `Space` |
| Ascend or descend | Hold `Space` or `Shift` in flight |
| Overview or return to the square | `M` toggles the overview. `R` returns to the square. |
| Release the pointer | Hold left `Alt` or `Option` temporarily. `Esc` pauses the tour. |
| Change keys | `H` opens **Keys** |
| Toggle fullscreen or the frame counter | `F` or `F3` |

Select a key and press its replacement. The browser saves your bindings for this site. If the pointer reaches the screen edge, click the scene again to request pointer lock.

## Download the models

Each file is a static glTF 2.0 scene in metres with embedded textures. The web tour includes interactive movement, collisions and lighting effects.

The new station passage and Hung Hom Bay route are part of the web tour. The downloads below cover the earlier main campus scene.

| File · v0.2.4 | Contents |
| --- | --- |
| [HungHom-HD.glb](https://github.com/ottonicolo/OpenPolyU-3D/releases/download/v0.2.4/HungHom-HD.glb) · 236 MiB | Full campus and surrounding streets, with normal and occlusion maps on selected surfaces. |
| [HungHom.glb](https://github.com/ottonicolo/OpenPolyU-3D/releases/download/v0.2.4/HungHom.glb) · 98 MiB | A smaller campus model for viewers that support `KHR_mesh_quantization` and `KHR_texture_transform`. |
| [UniversitySquare.glb](https://github.com/ottonicolo/OpenPolyU-3D/releases/download/v0.2.4/UniversitySquare.glb) · 34 MiB | A separate copy of University Square for editing. Both campus files include the square. |

Keep the [data notices](site/NOTICE.txt) and [font licence](site/FONT.txt) with the models. See the [release](https://github.com/ottonicolo/OpenPolyU-3D/releases/tag/v0.2.4) for checksums and the [developer guide](docs/readme/development.md) for map coordinates.

## Run locally

From the repository root, start the local server with Python 3.

```sh
python3 tools/serve.py 47836
```

Open [the local tour](http://127.0.0.1:47836/). Press `Ctrl` + `C` in the terminal to stop the server. On macOS, you can also double-click `打开校园.command`.

[Build and test](docs/readme/development.md) · [Mac app](docs/readme/development.md#mac-app) · [Modelling notes](docs/readme/development.md#modelling-notes)

## Sources and credits

This independent reconstruction covers campus exteriors and selected entrance halls. Some details are approximate. For directions, see the [university map](https://www.polyu.edu.hk/campus-map/pdf/CampusMap.pdf) and signs on campus.

The Lands Department of the Hong Kong SAR Government supplied the 3D maps, building data and road data through the [CSDI Portal](https://portal.csdi.gov.hk/csdi-webpage/metadata/landsd_rcd_1671676915450_88604/html) and [Open3Dhk](https://3d.map.gov.hk/mapviewer/app/download-api/). The Government and relevant organisations retain intellectual property rights in the data and all copies. Keep the attribution when sharing and follow the [CSDI terms](https://portal.csdi.gov.hk/csdi-webpage/doc/TNC).
