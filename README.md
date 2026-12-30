# OpenPolyU 3D

**[进入校园 · Explore in 3D](https://ottonicolo.github.io/OpenPolyU-3D/)**　·　[下载模型 · Download GLB](https://github.com/ottonicolo/OpenPolyU-3D/releases/tag/v0.2.4)　·　[操作说明](#操作)

从大学广场出发，步行穿过香港理工大学红磡校园，或飞到空中俯瞰创新楼、红磡站和维港沿岸。支持电脑与触屏浏览器。

[![大学广场与钟楼，点击进入校园](site/square.jpg)](https://ottonicolo.github.io/OpenPolyU-3D/)

An independent, browser-based tour of The Hong Kong Polytechnic University’s Hung Hom campus. Click **进入** to start. Move with WASD, look around with the mouse, and double-tap Space to fly. Press Esc to release the pointer.

## 操作

| 操作 | 按键 |
| --- | --- |
| 转向 | 单击画面或「进入」隐藏光标，移动鼠标转向 |
| 移动、疾跑 | W A S D，连按两次 W 或按住 Control 移动 |
| 跳跃、潜行 | 按空格跳跃，按住 Shift 潜行 |
| 开启或取消飞行 | 300 毫秒内连按两次空格 |
| 飞行时上升、下降 | 按住空格、Shift |
| 俯瞰 / 返回原位 | M 开关俯瞰，R 回到广场 |
| 临时释放鼠标 | 按住左 Option 或左 Alt，松开恢复视角 |
| 暂停、按键说明 | Esc、H |
| 帧率、全屏 | F3、F |

右上角的「键位」或 H 打开设置。点击键帽再按新键可改键，占用中的键会与原键对调。Esc 固定用于暂停和取消改键。键位保存在当前浏览器的本地站点，换浏览器或换端口时相互独立。按 Esc 暂停并释放鼠标，再单击画面继续。浏览器限制鼠标锁定时，将鼠标移至画面左右边缘可持续转向，向内移即停。靠近上下边缘时视角会提前抬高或降低，反向移动即停。再次单击会重试锁定。允许浏览器锁定鼠标可避免光标移到程序坞。

触屏左侧摇杆移动，右侧拖动转向。轻点 ↑ 跳跃，双击 ↑ 切换飞行。飞行时按住 ↑ 或 ↓ 调整高度。

## 漫游范围

从大学广场出发，可以近看图书馆和李嘉诚楼入口、庭院、天桥与连廊。按 M 切到空中，可查看北区校园、创新楼、红磡站及临海街区。再按 M 返回原位，按 R 回到广场。自由飞行以角色脚底标高 120 米为上限。俯瞰使用独立相机，地图外缘用八段隐形墙限制移动。

模型以校园外景为主，开放部分门厅。楼梯模块包含 1,384 级实体踏步，其中四条扶梯的 150 级踏板保持静止。建筑轮廓和地形来自测绘数据。楼梯级数、室内布置、立面细部、植被和街道设施结合影像及现场照片估算。远景主要用于辨认方位。实际出行请参照[校方地图](https://www.polyu.edu.hk/campus-map/pdf/CampusMap.pdf)及现场指引。

分区说明列有复原依据、估算位置和检查方法。

- [大学广场项目资料](https://www.polyu.edu.hk/cdo/our-projects/space-enhancement/university-square/?sc_lang=en)、[主入口](docs/gate.md)、[李嘉诚楼](docs/tower.md)、[楼梯与天桥](docs/stairs.md)
- [创新楼](docs/innovation.md)、[北区](docs/north.md)、[露台](docs/terraces.md)、[绿化](docs/landscaping.md)、[屋顶](docs/rooftops.md)
- [红磡站](docs/station.md)、[地形与街区](docs/geodata.md)

## 复用模型

下载时请一并保留[来源与权属说明](site/NOTICE.txt)和[字体许可](site/FONT.txt)。原始地理数据由香港特别行政区政府地政总署通过 CSDI 和 Open3Dhk 提供，政府及相关机构保留数据与副本的知识产权。

| 文件 | 用途 |
| --- | --- |
| [HungHom-HD.glb](https://github.com/ottonicolo/OpenPolyU-3D/releases/download/v0.2.4/HungHom-HD.glb) · 236 MiB | 高清整合模型，包含校园和周边街区，为部分表面附加法线和遮蔽贴图 |
| [HungHom.glb](https://github.com/ottonicolo/OpenPolyU-3D/releases/download/v0.2.4/HungHom.glb) · 98 MiB | 轻量整合模型，查看器需支持 `KHR_mesh_quantization` 和 `KHR_texture_transform` |
| [UniversitySquare.glb](https://github.com/ottonicolo/OpenPolyU-3D/releases/download/v0.2.4/UniversitySquare.glb) · 34 MiB | 大学广场局部构件，可单独编辑。两份整合模型已包含这部分内容 |

三个文件采用 glTF 2.0 二进制格式，内嵌图像，共用同一坐标原点。单位为米。香港 1980 方格网 EPSG:2326 的东坐标为 836560 + X，北坐标为 818350 − Z。Y 为香港主水平基准以上的高度。GLB 提供静态场景，材质观感随查看器和照明而变。实时反射、动画、程序化纹理及行走碰撞在网页中实现。

`site/` 是独立网站，运行时只需该目录。网页载入 97 个底模分块和 26 张本地材质，组装建筑细部和碰撞网格。分块保留原始影像的文件名以便追溯。近看建筑时，砖墙、石材和金属等表面由可重复材质和程序化细节表现。入口加载所有基础材质、几何和碰撞数据。桌面端还会加载广场及邻区的 12 组预计算反射，另 6 组按位置提前读取，逐渐混入。触屏设备会简化反射、阴影和部分场景细节。

## 本地运行

下载或克隆本仓库，进入工程根目录。网站已构建，可直接通过 Python 3 启动。

```sh
python3 tools/serve.py 47836
```

浏览器访问 [本地校园](http://127.0.0.1:47836/)。在终端按 Control + C 停止服务。macOS 也可双击「打开校园.command」。希望在游玩时隐藏程序坞，可按下文的步骤构建 Mac 窗口。

## 开发与检查

开发环境使用 Node.js 22.12 或更新版本、Python 3 和 Google Chrome。以下命令均在工程根目录运行。仅修改界面或控制逻辑时，可直接构建网页。

```sh
python3 -m pip install -r requirements.txt
npm ci
npm run build
npm test
npm run verify
```

`src/app.js` 管理入口和渲染，`src/assembly.js` 组织场景。`src/stair-layout.js` 记录踏步尺寸，`src/motion.js` 和 `src/physics.js` 处理移动与碰撞。`src/maps.js` 配置材质，`src/lighting.js` 读取预计算光照。

完整重建依赖本地 `sources/`，其中有原始地理数据、材质母版和字体。地理数据获取与版本核对见[底模说明](docs/geodata.md)。仓库包含可直接运行的网页和处理脚本。原始数据、材质母版、字体与临时输出另行保存。完整审计读取 `assets/` 中的三个 GLB，可从上方表格下载后放入该目录。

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

更改几何后运行下列命令，依次构建网页、重算光照、导出并检查三个 GLB，最后核对工程和文件摘要。导出程序在临时目录中检查模型，三份模型通过验收且轻量版小于 100 MiB 时，才将结果写入 `assets/`。

```sh
npm run build
npm run bake -- --export
npm run reflections
npm run qa
python3 tests/interaction.py
python3 tools/audit.py --manifest
shasum -a 256 -c docs/SHA256SUMS
```

修改外观、几何或光照后，运行 `npm run reflections` 重新生成 18 组反射。只重算光照时运行 `npm run bake`，六个文件写入 `site/lighting/`。默认自动清理临时目录。若要指定并行进程数并保留采集结果，可运行 `npm run bake -- --export --jobs 5 --work .cache/bake`。此后可用 `npm run assemble -- --source .cache/bake --square` 单独重导大学广场。`--preview` 和 `--hd` 分别选择轻量与高清整合模型。单独重导后可运行 `python3 tests/models.py` 复核三份模型。

## 加载与帧率

保持本机服务运行，在另一终端执行下列命令。第一项核对预加载、断网环视和失败重试。第二项记录步行、飞行、转向、俯瞰和返回时的渲染回调。第三项用像素回读、GPU 同步栅栏和双帧流水线测量完成时间。

```sh
python3 tests/resident.py --url http://127.0.0.1:47836/
python3 tests/present.py --seconds 4
python3 tests/hz120.py --method all
```

物理模拟固定每秒 120 步。渲染目标为每帧 8.33 毫秒，F3 显示浏览器实际回调帧率。`present.py` 默认解除无头浏览器的帧率限制，加 `--display` 可按浏览器默认节奏测试。无头测试衡量渲染吞吐量，实际显示还受分辨率、设备和刷新率影响。本机测试记录见[功能验收](docs/acceptance.json)和[模型及帧时间](docs/verification.json)。测试方法详见[运行资源验收](docs/runtime.md)和[可见性验收](docs/visibility.md)。

## 来源与许可

本项目独立制作。三维地图、建筑物和道路数据来自香港特别行政区政府地政总署，经[空间数据共享平台](https://portal.csdi.gov.hk/csdi-webpage/metadata/landsd_rcd_1671676915450_88604/html)和 [Open3Dhk](https://3d.map.gov.hk/mapviewer/app/download-api/) 提供。政府及相关机构保留原数据及其所有副本的知识产权。使用与分发时请保留归属，并查阅[平台条款](https://portal.csdi.gov.hk/csdi-webpage/doc/TNC)、[软件与数据声明](site/NOTICE.txt)和[字形许可](site/FONT.txt)。

## Mac 窗口与转向测试

在安装了 Xcode 命令行工具的 Apple 芯片 Mac 上运行下列命令。打包脚本使用当前项目的标志和程序源码，在本机签名并校验网页资源。生成的 `OpenPolyU 3D.app` 与网页共用资源，请保留在 `site` 和 `tools` 所在目录。进入漫游后使用相对鼠标输入，并隐藏程序坞与菜单栏。按 Esc 或切换应用可恢复。应用为窗口启动独立的本机服务，首选端口为 47914，关闭窗口后服务退出。端口被占用时会使用临时端口。应用仅允许打开配套的本地校园页面，资料外链可在浏览器版访问。

```sh
npm ci
npm run build
python3 tools/mac/build.py
```

网页服务在 47836 端口运行时，使用 `python3 tests/turning.py` 检查边缘转向、长按空格、暂停和原生输入接口。原生输入部分在测试页模拟窗口消息。Mac 前台验收可在漫游时沿一个方向持续移动鼠标，连按两次空格并保持第二次按下，核对升空和程序坞状态。按 Esc 或切换到其他应用后，核对光标和系统界面恢复。
