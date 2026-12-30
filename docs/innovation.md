# 赛马会创新楼

## 尺度与参考

楼体采用香港地政总署模型 `B365321848401063A0`，入口平台接 `B365561835502063A0`。场景坐标为米。X 向东，Y 是香港主水平基准以上的高度，Z 向南。由香港 1980 方格网换算时，X 等于东距减 836560，Z 等于 818350 减北距。

| 定位 | X | Y | Z |
| --- | ---: | ---: | ---: |
| 2 楼东南入口左门脚 | −19.897 | 12.790 | −81.924 |
| 2 楼东南入口右门脚 | −16.160 | 12.790 | −86.911 |
| 入口楼梯上沿西侧 | −14.586 | 12.768 | −79.264 |
| 入口楼梯上沿东侧 | −8.607 | 12.790 | −76.734 |
| 北立面英文楼名安装面中心 | −12.04 | 70.21 | −164.34 |
| 最东一台冷却机风口 | −4.488 | 73.27 | −163.297 |

建筑用途、名称见[香港理工大学设计学院](https://www.polyu.edu.hk/en/sd/school/jockey-club-innovation-tower/)。空间关系参考 Zaha Hadid Architects 公布的[二层平面](https://www.archdaily.com/505374/jockey-club-innovation-tower-zaha-hadid-architects/5370da6bc07a806f330000ac-jockey-club-innovation-tower-zaha-hadid-architects-2nd-floor-plan)、[屋顶平面](https://www.archdaily.com/505374/jockey-club-innovation-tower-zaha-hadid-architects/5370dbc6c07a80c5850000b2-jockey-club-innovation-tower-zaha-hadid-architects-roof-plan)、[AA 剖面](https://www.archdaily.com/505374/jockey-club-innovation-tower-zaha-hadid-architects/5370dd96c07a806f330000b6-jockey-club-innovation-tower-zaha-hadid-architects-section-aa)及[FF 剖面](https://www.archdaily.com/505374/jockey-club-innovation-tower-zaha-hadid-architects/5370dd5cc07a800c9e0000d1-jockey-club-innovation-tower-zaha-hadid-architects-section-ff)。白色遮阳翼参考[幕墙节点](https://www.archdaily.com/505374/jockey-club-innovation-tower-zaha-hadid-architects/5370ddc7c07a806f330000b7-jockey-club-innovation-tower-zaha-hadid-architects-facade-detail)、[项目照片与四向立面](https://www.archdaily.com/505374/jockey-club-innovation-tower-zaha-hadid-architects)和地政总署贴图。外部照片和图纸仅用于核对。

## 构建方法

`innovation(scene, solid, maps)` 在载入楼体后运行。模块通过材质名或 `userData.detail` 标识识别 13 个原始网格。发布模型仅保留其几何与标识，原壳继续参与碰撞。实测外壳上的 30 个水平剖切位置生成铝翼，弯折高度、翼端曲率和玻璃分格按实景估计。屋面设备保留实测位置，七组风口按各自轴心补建叶片与网罩。两处露台复用校园草皮。入口玻璃门后有一段用于表现纵深的简化门厅，门扇保持关闭。门厅后墙、两侧墙、地板、吊顶、楼梯侧板和踏步共 158 个三角形，碰撞与渲染共用同一组几何。测试从门后 3.67 米飞向背墙，核对半径 0.29 米的角色阻挡距离。楼外路径可步行。上部玻璃的百叶、雨棚采光缝、灯光和室内暗部使用材质模拟。照明、门厅深度、屋顶植物和窗内陈设属于近似表现。

## 东南入口与平台

入口平台以玻璃门左下角为原点，横向沿东南门面向右，纵向朝门外。参考[东南入口实景](https://www.luxuo.com/culture/design/hong-kong-jockey-club-innovation-tower-honored.html)和[同一实景的入口近照](https://cdn.luxuo.com/2016/10/jcit_hkpu_ib_08.f3d61122926.h0.jpg)。198 号阶梯左侧的挡墙由平台原网格上 15 个点、19 个三角面重建。近门一侧向梯脚倾斜，最高标高为 13.952 米。右侧实测转角折线用于分段布置混凝土护墙与两道金属横杆。墙体模板接缝、拉杆孔、横杆间距与支座尺寸按图像比例估计。

雨篷下的 U 形灯带沿四块倾斜底面采样，扩散罩外缘设两道压条。门内呈现斜向墙灯、扶手和防滑地垫。侧墙照明、扶手与地面材质采用估计尺寸。楼身铝翼按水平截线连成长弧，以约 1.37 米为分格基准计算累计弧长，接缝按屏幕像素覆盖率渐淡。平直短边在法线与位置接近时合并。浏览器用材质表现接缝，通用 GLB 保存铝翼主体形状。

## 裙楼开口

`src/innovationPodium.js` 以 X −24、Z −121 米为定位点，从北方顺时针 62° 朝向的外法线建立投影平面。参照地政总署原模型的正投影和[幕墙承建商的 Poly-U Innovation Tower 项目照片](https://www.janghofacade.com/projects/)，东面遮阳翼下方有三组向右上方倾斜的玻璃带，左侧有一组狭长通风口，底部另有一段后退玻璃墙。代码沿折面切出开口并设置窗洞侧壁、竖框及四组百叶。模型内三组斜窗的标高约为 20.15–22.08、22.28–24.23 和 24.41–26.38 米。西侧和北侧底层玻璃按各自外壳倾角补设窗框及门把手。

铝板、玻璃和混凝土在几何上分开，便于导出模型保留墙面分区。斜窗、百叶与底部玻璃在投影方向上的凹入量采用 171、94、111 毫米。凹入量、板缝和格栅尺寸、门扇分格均为建模估算。

返回的函数可传入校园现有的立方体反射贴图。未启用反射探针时，玻璃使用天空贴图。各距离共用同一组铝翼和竖框，飞行时保持轮廓连续。

## 验收

运行 `node --test tests/innovation.test.js` 读取发布用 GLB，验证门面碰撞、13 个原始网格、顶点属性、索引、包围盒、相机距离无关的几何预算及缺楼时的处理。独立几何测试统计共 89,650 个三角形，包含裙楼开口、随玻璃倾角布置的两道安装横梁与立体英文楼名。另有 11 条射线比较模型表面与原始碰撞壳的距离差，按设计凹入量设置 1 毫米的计算容差。该容差只用于检查几何生成结果，实际建筑的尺寸精度取决于测绘数据与参考图的分辨率。

入口专项测试在灯罩中心线上取 145 个点检查灯罩至原雨篷的间距，并在 U 形灯槽中间取 20 个点检查留空。

独立无头 Chrome 使用 Metal 和校园的光照参数，对照运动场侧、南立面、西侧上空、北立面、屋顶、入口、楼名和远景，检查了有无反射探针两种模式。集成后的可见面数和帧率随镜头及其他建筑变化。
