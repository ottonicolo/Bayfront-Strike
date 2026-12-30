<h1 align="center"><img src="site/icon.svg" width="34" height="34" align="absmiddle" alt=""> &nbsp;Bayfront Strike</h1>
<p align="center"><b>English</b> &nbsp;·&nbsp; <a href="README.zh-Hans.md">简体中文</a> &nbsp;·&nbsp; <a href="README.zh-Hant.md">繁體中文</a></p>

<p align="center">A single-player, 5v5 tactical shooter. Team up with four bots against five rivals on the waterfront.</p>
<p align="center"><a href="https://ottonicolo.github.io/Bayfront-Strike/"><img src="docs/readme/play-en.svg" alt="Play now" height="42"></a> &nbsp; <a href="https://github.com/ottonicolo/Bayfront-Strike/releases/latest/download/Bayfront-Strike.zip"><img src="docs/readme/download-en.svg" alt="Download ZIP" height="42"></a></p>

<p align="center">
  <a href="https://ottonicolo.github.io/Bayfront-Strike/"><img width="100%" src="docs/readme/lobby.webp" alt="Game menu"></a>
</p>
<p align="center">
  <a href="https://ottonicolo.github.io/Bayfront-Strike/?arena=canopy"><img width="32%" src="docs/readme/canopy.webp" alt="Canopy"></a> <a href="https://ottonicolo.github.io/Bayfront-Strike/?arena=switchyard"><img width="32%" src="docs/readme/switchyard.webp" alt="Switchyard"></a> <a href="https://ottonicolo.github.io/Bayfront-Strike/?arena=highrise"><img width="32%" src="docs/readme/highrise.webp" alt="Highrise"></a>
</p>

## Play

[Open the game](https://ottonicolo.github.io/Bayfront-Strike/), choose an arena and difficulty, then press **Play**. The web edition keeps each session in memory. Reloading starts fresh. On a touch screen, move on the left and swipe on the right to look around.

- **[Uplink](https://ottonicolo.github.io/Bayfront-Strike/?mode=relay)** · Attackers hold **E** at A or B, then protect the upload for 25 seconds. Defenders can cut the link with **E**. Sides switch each round. First to four wins.
- **[Team clash](https://ottonicolo.github.io/Bayfront-Strike/?mode=clash)** · Respawn and race to 30 eliminations. A tie at the time limit goes to sudden death.
- **[Range](https://ottonicolo.github.io/Bayfront-Strike/?mode=range)** · Hit moving targets for 60 seconds with unlimited reserve ammo.

## Offline edition

[Download the ZIP](https://github.com/ottonicolo/Bayfront-Strike/releases/latest/download/Bayfront-Strike.zip) for Windows or macOS. On Windows, right-click the ZIP and choose **Extract All**. On macOS, double-click the ZIP. Keep the **data** folder next to **Start.html** and **开始.html**. Either page opens the same local game. Chrome or Edge with WebGL 2 is recommended.

The game saves the current match, career and settings in your browser profile. Open **Career → Export save** before moving the folder, switching browsers or clearing browser data. Use **Import save** to restore the JSON file. In private browsing or when storage is blocked, export before closing.

## Controls

| Action | Default |
| --- | --- |
| Move, sprint, crouch, jump | **W A S D** · **Shift** · **Ctrl** · **Space** |
| Look, fire, aim | Move mouse · Left click · Hold right button |
| Loadout, skip preparation, use terminal | **B** · **Space** · Hold **E** |
| Reload, swap, primary, sidearm | **R** · **Q** or wheel · **1** · **2** |
| Scoreboard, pause, free cursor | Hold **Tab** · **Esc** · Hold left **Alt** or **Option** |
| Settings, full screen, frame rate | **H** · **F** · **F3** |

Press **H** to rebind keys and adjust sensitivity, field of view or resolution. If the browser declines mouse capture, drag to look.

[Build and run](docs/development.md) · [Testing](docs/verification.md) · [Releases](https://github.com/ottonicolo/Bayfront-Strike/releases) · [Credits and data sources](site/NOTICE.txt)

Built with [Three.js](https://github.com/mrdoob/three.js) and [Yuka](https://github.com/Mugen87/yuka). The arenas are fictional. The surrounding city uses adapted data from the Hong Kong Lands Department. See the [data notices](site/NOTICE.txt) and [CSDI terms](https://portal.csdi.gov.hk/csdi-webpage/doc/TNC).
