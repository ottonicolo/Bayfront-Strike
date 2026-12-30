<h1 align="center">
  <img src="site/icon.svg" width="34" height="34" alt="" align="absmiddle">&nbsp; OpenPolyU 3D
</h1>

<p align="center"><a href="README.md">English</a> &nbsp;·&nbsp; <strong>简体中文</strong> &nbsp;·&nbsp; <a href="README.zh-Hant.md">繁體中文</a></p>

<p align="center">香港理工大学红磡校园 · 第一人称漫游</p>

<p align="center">
  <a href="https://ottonicolo.github.io/OpenPolyU-3D/?lang=zh-Hans"><img src="docs/readme/visit-zh-Hans.svg" alt="进入校园" height="40"></a>&nbsp;
  <a href="https://github.com/ottonicolo/OpenPolyU-3D/releases/tag/v0.2.4"><img src="docs/readme/models-zh-Hans.svg" alt="下载模型" height="40"></a>
</p>

<p align="center">
  <a href="https://ottonicolo.github.io/OpenPolyU-3D/?lang=zh-Hans"><img src="site/square.jpg" width="100%" alt="大学广场与钟楼"></a><br>
  <a href="docs/readme/courtyard.jpg"><img src="docs/readme/courtyard.jpg" width="32%" alt="玻璃天幕下的庭院"></a>
  <a href="docs/readme/innovation.jpg"><img src="docs/readme/innovation.jpg" width="32%" alt="赛马会创新楼入口"></a>
  <a href="docs/readme/library.jpg"><img src="docs/readme/library.jpg" width="32%" alt="图书馆门厅"></a>
</p>

<p align="center"><a href="https://ottonicolo.github.io/OpenPolyU-3D/?start=station&amp;lang=zh-Hans">红磡站</a> &nbsp;·&nbsp; <a href="https://ottonicolo.github.io/OpenPolyU-3D/?start=hhb&amp;lang=zh-Hans">红磡湾校园</a></p>

## 开始漫游

在支持 WebGL 2 的浏览器中[打开校园](https://ottonicolo.github.io/OpenPolyU-3D/?lang=zh-Hans)，点击**进入**。从大学广场钟楼出发，沿有盖天桥步行，或连按两次空格飞越红砖楼群。按 **M** 俯瞰校园与维多利亚港，再按一次回到原位。

手机和平板可用左侧摇杆移动，在右侧滑动转向。轻点 **↑** 跳跃，连按两次切换飞行，按住 **↑** 或 **↓** 调整高度。

从主校园走到天桥尽头，在 A1 左转。沿站内公共通道的 **B1** 指示牌前行，出站后跟着 **HHB** 标志走到校园入口。[路线依据](docs/station.md)

### 电脑操作

| 操作 | 默认键位 |
| --- | --- |
| 移动和转向 | `W` `A` `S` `D` 移动，鼠标转向 |
| 疾跑 | 连按两次 `W`，或移动时按住 `Ctrl` |
| 跳跃和潜行 | 按 `空格` 跳跃，按住 `Shift` 潜行 |
| 开启或取消飞行 | 连按两次 `空格` |
| 上升和下降 | 飞行时按住 `空格` 上升，按住 `Shift` 下降 |
| 俯瞰和返回广场 | `M` 切换俯瞰，`R` 回到广场 |
| 释放鼠标 | 按住左 `Alt` 或 `Option` 临时释放，`Esc` 暂停 |
| 修改按键 | `H` 打开「键位」 |
| 全屏和帧率 | `F` 切换全屏，`F3` 显示帧率 |

点击键帽，按下新键，浏览器会为本站保存设置。若鼠标移到屏幕边缘，可再次单击画面请求锁定鼠标。

## 下载模型

每个文件都是以米为单位的静态 glTF 2.0 场景，内嵌纹理。网页版另有实时移动、碰撞与光照效果。

红磡站公共通道和红磡湾校园路线可在网页版体验。下方模型保留上一版主校园场景。

| 文件 · v0.2.4 | 内容 |
| --- | --- |
| [HungHom-HD.glb](https://github.com/ottonicolo/OpenPolyU-3D/releases/download/v0.2.4/HungHom-HD.glb) · 236 MiB | 校园和周边街区，部分表面配有法线和遮蔽贴图。 |
| [HungHom.glb](https://github.com/ottonicolo/OpenPolyU-3D/releases/download/v0.2.4/HungHom.glb) · 98 MiB | 轻量版校园模型，查看器需支持 `KHR_mesh_quantization` 和 `KHR_texture_transform`。 |
| [UniversitySquare.glb](https://github.com/ottonicolo/OpenPolyU-3D/releases/download/v0.2.4/UniversitySquare.glb) · 34 MiB | 可单独编辑的大学广场。两份校园模型均已包含广场。 |

请随模型保留[来源与权属说明](site/NOTICE.txt)及[字体许可](site/FONT.txt)。校验值见[发布页](https://github.com/ottonicolo/OpenPolyU-3D/releases/tag/v0.2.4)，坐标换算见[开发指南](docs/readme/development.zh-Hans.md)。

## 本地运行

在工程根目录通过 Python 3 启动服务。

```sh
python3 tools/serve.py 47836
```

打开[本地校园](http://127.0.0.1:47836/?lang=zh-Hans)。在终端按 `Ctrl` + `C` 停止服务。macOS 也可双击「打开校园.command」。

[构建与测试](docs/readme/development.zh-Hans.md) · [Mac 应用](docs/readme/development.zh-Hans.md#mac-窗口与转向测试) · [建模说明](docs/readme/development.zh-Hans.md#漫游范围)

## 来源与署名

本项目独立制作，主要呈现校园外景和部分门厅。局部细节为近似复原。实际出行请参照[校方地图](https://www.polyu.edu.hk/campus-map/pdf/CampusMap.pdf)及现场指引。

三维地图、建筑物和道路数据由香港特别行政区政府地政总署经 [CSDI 空间数据共享平台](https://portal.csdi.gov.hk/csdi-webpage/metadata/landsd_rcd_1671676915450_88604/html)和 [Open3Dhk](https://3d.map.gov.hk/mapviewer/app/download-api/) 提供。政府及相关机构保留数据和所有副本的知识产权。分发时请保留署名，并遵守[平台条款](https://portal.csdi.gov.hk/csdi-webpage/doc/TNC)。
