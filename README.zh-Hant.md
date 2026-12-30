<h1 align="center"><img src="site/icon.svg" width="34" height="34" align="absmiddle" alt=""> &nbsp;Bayfront Strike</h1>
<p align="center"><a href="README.md">English</a> &nbsp;·&nbsp; <a href="README.zh-Hans.md">简体中文</a> &nbsp;·&nbsp; <b>繁體中文</b></p>

<p align="center">單人第一人稱射擊遊戲。與四名電腦隊友並肩作戰，在三座濱海場地迎戰五名對手。</p>
<p align="center"><a href="https://ottonicolo.github.io/Bayfront-Strike/?lang=zh-Hant"><img src="docs/readme/play-zh-Hant.svg" alt="線上玩" height="42"></a> &nbsp; <a href="https://github.com/ottonicolo/Bayfront-Strike/releases/latest/download/Bayfront-Strike.zip"><img src="docs/readme/download-zh-Hant.svg" alt="下載離線版" height="42"></a></p>

<p align="center">
  <a href="https://ottonicolo.github.io/Bayfront-Strike/?lang=zh-Hant"><img width="100%" src="docs/readme/lobby.webp" alt="遊戲主選單"></a>
</p>
<p align="center">
  <a href="https://ottonicolo.github.io/Bayfront-Strike/?arena=canopy&amp;lang=zh-Hant"><img width="32%" src="docs/readme/canopy.webp" alt="林蔭廣場"></a> <a href="https://ottonicolo.github.io/Bayfront-Strike/?arena=switchyard&amp;lang=zh-Hant"><img width="32%" src="docs/readme/switchyard.webp" alt="轉運站"></a> <a href="https://ottonicolo.github.io/Bayfront-Strike/?arena=highrise&amp;lang=zh-Hant"><img width="32%" src="docs/readme/highrise.webp" alt="雲頂平台"></a>
</p>

## 開始

[開啟遊戲](https://ottonicolo.github.io/Bayfront-Strike/?lang=zh-Hant)，選擇場地和難度，再按**開始**。網頁版只保留這次遊戲的進度，重新整理後從頭開始。使用觸控螢幕時，左手移動，右手滑動轉向。

- **[攻防](https://ottonicolo.github.io/Bayfront-Strike/?mode=relay&lang=zh-Hant)** · 進攻方在 A 或 B 按住 **E** 連接終端，守住終端 25 秒以完成上傳。防守方可按住 **E** 中斷連線。每回合交換攻守，先贏 4 回合獲勝。
- **[團戰](https://ottonicolo.github.io/Bayfront-Strike/?mode=clash&lang=zh-Hant)** · 自動重生，先擊破 30 名對手獲勝。時間結束時如雙方平手，則進入決勝時刻。
- **[靶場](https://ottonicolo.github.io/Bayfront-Strike/?mode=range&lang=zh-Hant)** · 60 秒內挑戰移動靶，備彈不限。

## 離線版

[下載 ZIP](https://github.com/ottonicolo/Bayfront-Strike/releases/latest/download/Bayfront-Strike.zip)。Windows 按右鍵選擇**全部解壓縮**，macOS 按兩下解壓。保留同一目錄下的 **data** 資料夾，使用支援 WebGL 2 的 Chrome 或 Edge 開啟 **Start.html** 或 **开始.html**。兩個入口共用存檔。

遊戲進度、戰績和設定會自動儲存在目前的瀏覽器內。移動資料夾、更換瀏覽器或清除瀏覽資料前，請先前往**戰績 → 匯出存檔**。在新位置選擇**匯入存檔**，開啟備份的 JSON 檔案即可繼續。使用私人瀏覽或瀏覽器限制儲存時，請在關閉前匯出。

## 按鍵

| 操作 | 預設按鍵 |
| --- | --- |
| 移動、衝刺、蹲下、跳躍 | **W A S D** · **Shift** · **Ctrl** · **空白鍵** |
| 轉向、開火、瞄準 | 移動滑鼠 · 左鍵 · 按住右鍵 |
| 裝備、略過準備、操作終端 | **B** · **空白鍵** · 按住 **E** |
| 換彈、切換武器、主武器、副武器 | **R** · **Q** 或滾輪 · **1** · **2** |
| 計分板、暫停、暫時釋放滑鼠 | 按住 **Tab** · **Esc** · 按住左 **Alt** 或 **Option** |
| 設定、全螢幕、幀率 | **H** · **F** · **F3** |

按 **H** 可調整按鍵、靈敏度、視野和解像度。瀏覽器限制滑鼠鎖定時，可拖曳轉向。

[建置與執行](docs/development.md) · [測試](docs/verification.md) · [版本下載](https://github.com/ottonicolo/Bayfront-Strike/releases) · [鳴謝與資料來源](site/NOTICE.txt)

遊戲採用 [Three.js](https://github.com/mrdoob/three.js) 和 [Yuka](https://github.com/Mugen87/yuka)。三座競技場均屬虛構，周邊城市景觀改編自香港地政總署的資料。詳見[資料聲明](site/NOTICE.txt)和 [CSDI 使用條款](https://portal.csdi.gov.hk/csdi-webpage/doc/TNC)。
