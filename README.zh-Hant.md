<h1 align="center">
  <img src="site/icon.svg" width="34" height="34" alt="" align="absmiddle">&nbsp; OpenPolyU 3D
</h1>

<p align="center"><a href="README.md">English</a> &nbsp;·&nbsp; <a href="README.zh-Hans.md">简体中文</a> &nbsp;·&nbsp; <strong>繁體中文</strong></p>

<p align="center">香港理工大學紅磡校園 · 第一身漫遊</p>

<p align="center">
  <a href="https://ottonicolo.github.io/OpenPolyU-3D/?lang=zh-Hant"><img src="docs/readme/visit-zh-Hant.svg" alt="進入校園" height="40"></a>&nbsp;
  <a href="https://github.com/ottonicolo/OpenPolyU-3D/releases/tag/v0.2.4"><img src="docs/readme/models-zh-Hant.svg" alt="下載模型" height="40"></a>
</p>

<p align="center">
  <a href="https://ottonicolo.github.io/OpenPolyU-3D/?lang=zh-Hant"><img src="site/square.jpg" width="100%" alt="大學廣場與鐘樓"></a><br>
  <a href="docs/readme/courtyard.jpg"><img src="docs/readme/courtyard.jpg" width="32%" alt="玻璃天幕下的庭院"></a>
  <a href="docs/readme/innovation.jpg"><img src="docs/readme/innovation.jpg" width="32%" alt="賽馬會創新樓入口"></a>
  <a href="docs/readme/library.jpg"><img src="docs/readme/library.jpg" width="32%" alt="圖書館大堂"></a>
</p>

<p align="center"><a href="https://ottonicolo.github.io/OpenPolyU-3D/?start=station&amp;lang=zh-Hant">紅磡站</a> &nbsp;·&nbsp; <a href="https://ottonicolo.github.io/OpenPolyU-3D/?start=hhb&amp;lang=zh-Hant">紅磡灣校園</a></p>

## 開始漫遊

在支援 WebGL 2 的瀏覽器[開啟校園](https://ottonicolo.github.io/OpenPolyU-3D/?lang=zh-Hant)，按「進入」。從大學廣場鐘樓出發，沿有蓋行人天橋步行，或連按兩次空白鍵飛越紅磚樓群。按 **M** 俯瞰校園與維多利亞港，再按一次返回原位。

使用手機或平板電腦時，用左側搖桿移動，在右側滑動轉向。輕觸 **↑** 跳躍，連按兩次切換飛行，按住 **↑** 或 **↓** 調整高度。

從主校園走到天橋盡頭，在 A1 左轉。沿站內公共通道的 **B1** 指示牌前行，出站後跟着 **HHB** 標誌走到校園入口。[路線依據](docs/station.md)

### 電腦操作

| 操作 | 預設按鍵 |
| --- | --- |
| 移動及轉向 | `W` `A` `S` `D` 移動，滑鼠轉向 |
| 疾跑 | 連按兩次 `W`，或在移動時按住 `Ctrl` |
| 跳躍及潛行 | 按 `空白鍵` 跳躍，按住 `Shift` 潛行 |
| 開啟或取消飛行 | 連按兩次 `空白鍵` |
| 上升及下降 | 飛行時按住 `空白鍵` 上升，按住 `Shift` 下降 |
| 俯瞰及返回廣場 | `M` 切換俯瞰，`R` 返回廣場 |
| 釋放滑鼠 | 按住左 `Alt` 或 `Option` 暫時釋放，`Esc` 暫停 |
| 更改按鍵 | `H` 開啟「按鍵」 |
| 全螢幕及幀率 | `F` 切換全螢幕，`F3` 顯示幀率 |

按一下鍵帽，再按新鍵。瀏覽器會儲存這個網站的設定。若滑鼠移到螢幕邊緣，可再按一下畫面要求鎖定滑鼠。

## 下載模型

每個檔案均為以米為單位的靜態 glTF 2.0 場景，內嵌紋理。網頁版另提供即時移動、碰撞及光照效果。

紅磡站公共通道及紅磡灣校園路線可在網頁版體驗。下列模型保留上一版主校園場景。

| 檔案 · v0.2.4 | 內容 |
| --- | --- |
| [HungHom-HD.glb](https://github.com/ottonicolo/OpenPolyU-3D/releases/download/v0.2.4/HungHom-HD.glb) · 236 MiB | 校園及周邊街道，部分表面附有法線及遮蔽貼圖。 |
| [HungHom.glb](https://github.com/ottonicolo/OpenPolyU-3D/releases/download/v0.2.4/HungHom.glb) · 98 MiB | 輕量版校園模型，檢視器需支援 `KHR_mesh_quantization` 和 `KHR_texture_transform`。 |
| [UniversitySquare.glb](https://github.com/ottonicolo/OpenPolyU-3D/releases/download/v0.2.4/UniversitySquare.glb) · 34 MiB | 可獨立編輯的大學廣場。兩份校園模型均已包含廣場。 |

請隨模型保留[來源及權屬說明](site/NOTICE.txt)和[字型授權條款](site/FONT.txt)。校驗值見[發佈頁](https://github.com/ottonicolo/OpenPolyU-3D/releases/tag/v0.2.4)，座標換算見[開發指南](docs/readme/development.zh-Hant.md)。

## 本機執行

在專案根目錄以 Python 3 啟動伺服器。

```sh
python3 tools/serve.py 47836
```

開啟[本機校園](http://127.0.0.1:47836/?lang=zh-Hant)。在終端機按 `Ctrl` + `C` 停止服務。macOS 亦可連按兩下「打开校园.command」。

[建置及測試](docs/readme/development.zh-Hant.md) · [Mac 應用程式](docs/readme/development.zh-Hant.md#mac-應用程式) · [建模說明](docs/readme/development.zh-Hant.md#漫遊範圍)

## 來源及署名

本項目獨立製作，主要呈現校園外景及部分大堂。局部細節為近似復原。實際出行請參閱[校方地圖](https://www.polyu.edu.hk/campus-map/pdf/CampusMap.pdf)及現場指示。

三維地圖、建築物及道路資料由香港特別行政區政府地政總署經 [CSDI 空間數據共享平台](https://portal.csdi.gov.hk/csdi-webpage/metadata/landsd_rcd_1671676915450_88604/html)及 [Open3Dhk](https://3d.map.gov.hk/mapviewer/app/download-api/) 提供。政府及相關機構保留資料和所有副本的知識產權。分發時請保留署名，並遵守[平台條款](https://portal.csdi.gov.hk/csdi-webpage/doc/TNC)。
