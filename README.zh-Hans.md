<h1 align="center"><img src="site/icon.svg" width="34" height="34" align="absmiddle" alt=""> &nbsp;Bayfront Strike</h1>
<p align="center"><a href="README.md">English</a> &nbsp;·&nbsp; <b>简体中文</b> &nbsp;·&nbsp; <a href="README.zh-Hant.md">繁體中文</a></p>

<p align="center">单人第一人称射击游戏。与四名电脑队友并肩作战，在三座滨海场地迎战五名对手。</p>
<p align="center"><a href="https://ottonicolo.github.io/Bayfront-Strike/?lang=zh-Hans"><img src="docs/readme/play-zh-Hans.svg" alt="在线玩" height="42"></a> &nbsp; <a href="https://github.com/ottonicolo/Bayfront-Strike/releases/latest/download/Bayfront-Strike.zip"><img src="docs/readme/download-zh-Hans.svg" alt="下载离线版" height="42"></a></p>

<p align="center">
  <a href="https://ottonicolo.github.io/Bayfront-Strike/?lang=zh-Hans"><img width="100%" src="docs/readme/lobby.webp" alt="游戏主菜单"></a>
</p>
<p align="center">
  <a href="https://ottonicolo.github.io/Bayfront-Strike/?arena=canopy&amp;lang=zh-Hans"><img width="32%" src="docs/readme/canopy.webp" alt="林荫广场"></a> <a href="https://ottonicolo.github.io/Bayfront-Strike/?arena=switchyard&amp;lang=zh-Hans"><img width="32%" src="docs/readme/switchyard.webp" alt="转运站"></a> <a href="https://ottonicolo.github.io/Bayfront-Strike/?arena=highrise&amp;lang=zh-Hans"><img width="32%" src="docs/readme/highrise.webp" alt="云顶平台"></a>
</p>

## 开始

[打开游戏](https://ottonicolo.github.io/Bayfront-Strike/?lang=zh-Hans)，选择场地和难度，点击**开始**。网页版只保留本次会话，刷新后重新开始。触屏设备用左手移动，右手滑动转向。

- **[攻防](https://ottonicolo.github.io/Bayfront-Strike/?mode=relay&lang=zh-Hans)** · 进攻方在 A 或 B 长按 **E** 连接终端，保护上传 25 秒。防守方可长按 **E** 断开连接。每回合交换攻守，先赢 4 回合获胜。
- **[团战](https://ottonicolo.github.io/Bayfront-Strike/?mode=clash&lang=zh-Hans)** · 自动重生，先击破 30 名对手获胜。时间结束时平分则进入决胜时刻。
- **[靶场](https://ottonicolo.github.io/Bayfront-Strike/?mode=range&lang=zh-Hans)** · 60 秒内挑战移动靶，备弹不限。

## 离线版

[下载 ZIP](https://github.com/ottonicolo/Bayfront-Strike/releases/latest/download/Bayfront-Strike.zip)。Windows 右键选择**全部提取**，macOS 双击解压。保留同一目录下的 **data** 文件夹，用支持 WebGL 2 的 Chrome 或 Edge 打开 **开始.html** 或 **Start.html**。两个入口共用存档。

对局、战绩和设置自动保存在当前浏览器中。移动文件夹、更换浏览器或清理浏览数据前，进入**战绩 → 导出存档**。在新位置选择**导入存档**，打开备份的 JSON 文件即可继续。隐私窗口或浏览器限制存储时，请在关闭前导出。

## 键位

| 操作 | 默认键位 |
| --- | --- |
| 移动、冲刺、蹲下、跳跃 | **W A S D** · **Shift** · **Ctrl** · **空格** |
| 转向、开火、瞄准 | 移动鼠标 · 左键 · 按住右键 |
| 装备、跳过准备、操作终端 | **B** · **空格** · 长按 **E** |
| 换弹、切换武器、主武器、副武器 | **R** · **Q** 或滚轮 · **1** · **2** |
| 计分板、暂停、暂时释放鼠标 | 按住 **Tab** · **Esc** · 按住左 **Alt** 或 **Option** |
| 设置、全屏、帧率 | **H** · **F** · **F3** |

按 **H** 可修改键位、灵敏度、视野和分辨率。浏览器限制鼠标锁定时，可拖动转向。

[构建与运行](docs/development.md) · [测试](docs/verification.md) · [版本下载](https://github.com/ottonicolo/Bayfront-Strike/releases) · [鸣谢与数据来源](site/NOTICE.txt)

游戏使用 [Three.js](https://github.com/mrdoob/three.js) 和 [Yuka](https://github.com/Mugen87/yuka)。三座竞技场均为虚构，周边城市景观改编自香港地政总署的数据。详见[资料声明](site/NOTICE.txt)和 [CSDI 使用条款](https://portal.csdi.gov.hk/csdi-webpage/doc/TNC)。
