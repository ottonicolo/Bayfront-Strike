# 開發指南

[OpenPolyU 3D](../../README.zh-Hant.md) · [English](development.md) · [简体中文](development.zh-Hans.md) · 繁體中文

## 建置及測試

使用 Node.js 22.12 或更新的版本、Python 3 和 Google Chrome。在專案根目錄執行下列指令。`site/` 已包含可獨立執行的網站。修改介面或控制邏輯後可直接重新建置網頁。

```sh
python3 -m pip install -r requirements.txt
npm ci
npm run build
npm test
npm run verify
```

`src/app.js` 管理入口及渲染，`src/assembly.js` 組合場景。`src/stair-layout.js` 記錄梯級尺寸，`src/motion.js` 和 `src/physics.js` 處理移動與碰撞。`src/maps.js` 設定材質，`src/lighting.js` 讀取預先計算的光照。

## 座標及模型

[三個 v0.2.4 模型](../../README.zh-Hant.md#下載模型)共用同一原點，以米為單位。香港 1980 方格網 EPSG:2326 的東向座標為 `836560 + X`，北向座標為 `818350 − Z`，`Y` 為香港主水平基準以上的高度。

瀏覽器在啟動時載入基礎幾何、材質和碰撞網格。桌面版先載入附近的反射貼圖，其餘貼圖在視點接近前預載，逐步融入畫面。觸控裝置會簡化陰影和部分細節。靜態 GLB 檔案內嵌紋理，外觀視乎檢視器及光照而定。

## 漫遊範圍

地形及建築物輪廓取自測繪資料。部分室內佈局、植物和街道設施根據影像估算。主校園樓梯模組包含 1,384 級實體梯級，其中有四條扶手電梯的 150 級靜止梯級。飛行上限為角色腳底標高 120 米。俯瞰使用獨立鏡頭。

- [大學廣場項目資料](https://www.polyu.edu.hk/cdo/our-projects/space-enhancement/university-square/?sc_lang=en) · [主入口](../gate.md) · [李嘉誠樓](../tower.md) · [樓梯與天橋](../stairs.md)
- [創新樓](../innovation.md) · [北區](../north.md) · [露台](../terraces.md) · [綠化](../landscaping.md) · [天台](../rooftops.md)
- [紅磡站](../station.md) · [地形與街區](../geodata.md)

## 重建模型

完整重建使用另行儲存的本機 `sources/` 資料夾，內含原始地理資料、材質母版及字型。資料取得與版本核對方法見[地理資料說明](../geodata.md)。完整檢查會讀取 `assets/` 內的三個 GLB，可從[模型下載表](../../README.zh-Hant.md#下載模型)取得相應版本。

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

修改幾何後，重新建置網頁、計算光照、匯出模型並執行測試。

```sh
npm run build
npm run bake -- --export
npm run reflections
npm run qa
python3 tests/interaction.py
python3 tools/audit.py --manifest
shasum -a 256 -c docs/SHA256SUMS
```

修改外觀或幾何後，執行 `npm run reflections` 重新產生 18 組反射貼圖。單獨更新光照可使用 `npm run bake`。如要保留中間資料，可執行 `npm run bake -- --export --jobs 5 --work .cache/bake`。其後可用 `npm run assemble -- --source .cache/bake --square` 單獨匯出大學廣場。`--preview` 和 `--hd` 分別選取輕量版及高清版校園模型。匯出後執行 `python3 tests/models.py` 檢查三個模型。

## 效能

以 `python3 tools/serve.py 47836` 啟動伺服器，在另一個終端機視窗檢查資源載入、離線環視、錯誤復原、畫面更新及 GPU 完成時間。

```sh
python3 tests/resident.py --url http://127.0.0.1:47836/
python3 tests/present.py --seconds 4
python3 tests/hz120.py --method all
```

物理模擬固定每秒 120 步。每秒渲染 120 幀時，每幀約為 8.33 毫秒。`F3` 可顯示瀏覽器實際回呼頻率。`present.py` 預設在背景量度渲染效能，加入 `--display` 可按瀏覽器預設節奏測試。實際幀率視乎裝置、螢幕及解像度而定。

[功能驗收](../acceptance.json) · [模型及幀時間](../verification.json) · [資源驗收](../runtime.md) · [可見性驗收](../visibility.md)

## Mac 應用程式

在配備 Apple 晶片的 Mac 上安裝 Xcode 指令行工具後，執行下列指令。

```sh
npm ci
npm run build
python3 tools/mac/build.py
```

將 `OpenPolyU 3D.app` 保留在 `site/` 和 `tools/` 所在的目錄。應用程式啟動獨立的本機伺服器，優先使用連接埠 47914，如已被佔用則改用臨時連接埠。關閉視窗後伺服器會停止。應用程式只會開啟本機校園頁面，外部連結可透過網頁版瀏覽。

在連接埠 47836 啟動網頁服務後，用 `python3 tests/turning.py` 測試邊緣轉向、長按空白鍵、暫停及模擬原生輸入。亦可在 Mac 應用程式內試用連續轉向和飛行，按 Esc 或切換應用程式，檢查滑鼠游標、選單列及 Dock 是否回復。
