# A 座主入口

畅运道一侧的主入口以 25C 图幅正射影像和 B36455、B36556 两个原始网格定位。[香港理工大学揭幕公告](https://www.polyu.edu.hk/media/media-releases/2022/0824_polyu-main-entrance-unveiling-ceremony-marks--a-key-milestone-in-the-universitys-history/)记录了路名和 2022 年 8 月的揭幕活动。[校园发展处项目页](https://www.polyu.edu.hk/cdo/our-projects/campus-key-revitalisation-and-extension/main-entrance-at-core-a-and-core-p/?sc_lang=en)区分 A 座主入口与 P 座雨棚，并说明了柱廊、绿墙、镜池和光伏组件。

## 定位

以 B36455 顶部前缘两端的中点为局部原点。场景平面坐标为 x = −133.155 m、z = 138.375 m。局部 u 轴指向从街道进入时的右侧，v 轴指向校内。两轴转换为场景坐标的公式如下。

```
x = -133.155 + 0.493467u + 0.869765v
z =  138.375 + 0.869765u - 0.493467v
```

外门通道中心取 u = −2.36 m、v = −26.75 m，对应香港 1980 方格网约 E 836402.4、N 818200.5 m。原网格中可识别的左侧柱脚、梁底和梁顶分别约为 4.0、8.71 和 10.10 m HKPD。上部雨棚约为 20.5 × 25 m，高度约 17.5 m HKPD。横向地砖、门侧绿墙和另一段下部雨棚依据正射图与楼梯方向对齐。

前庭石材面跟随地形三角面。主体碰撞包含门柱、绿墙、池缘、柱廊、花池、闸机和楼梯平台护墙。阶梯、中央扶手与梯侧花槽由 stairs.js 生成。镜池使用局部平面反射近似，水柱静态。装饰构件、植物、校名和图形标识根据影像估计，保留标识所涉及的原有权利。模型坐标用于场景对位，精度受底模和照片视角限制。

## 复验

```sh
python3 tests/gate.py --url http://127.0.0.1:47910/ --output test-output/gate
```

后台 Chrome 检查左右门柱、入口、直行路线、侧通道和绿墙，输出街道、门内、镜池、楼梯、屋顶、标识等九个视角。增加 `--quick` 可用基础贴图检查结构。

楼梯顶棚排列和扶手方向另参考 [Bigthreedragon 拍摄的 A 座入口楼梯照片](https://commons.wikimedia.org/wiki/File:Main_Entrance_at_Core_A,_2022.png)。
