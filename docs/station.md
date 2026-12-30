# From A1 to Hung Hom Bay

[Start at Hung Hom Station](https://ottonicolo.github.io/OpenPolyU-3D/?start=station) · [Start at the campus steps](https://ottonicolo.github.io/OpenPolyU-3D/?start=hhb)

From the main campus footbridge, turn left at A1. At the A3 stairs turn right, pass A2 and B2, then follow B1 around the bends. The public route stays outside the fare gates. Beyond B1, follow the HHB signs across the covered bridge, along the pavement and up the stairs to the campus entrance. Press **R** to return to University Square.

The [MTR station layout](https://www.mtr.com.hk/archive/en/services/layouts/huh.pdf) identifies the public passage and its connections to the concourse and bus terminus. The [MTR street map](https://www.mtr.com.hk/archive/en/services/maps/huh.pdf) locates the exits in relation to the footbridges. The [PolyU HKCC campus map](https://www.hkcc-polyu.edu.hk/tc/admission/hhb-map/index.html) identifies B1 as the exit for Hung Hom Bay Campus. See [street and building geometry](hhb.md) for the exterior.

The model follows these connections. Passage widths, bends, slopes, stair counts, lighting and finishes are approximations. The bilingual wayfinding panels and wall art were drawn for the tour. The three side stairs end at upper landings. The ticket halls, paid areas, platforms and rooms at Hung Hom Bay are outside this version. Follow local signs for travel.

# 红磡站交汇处与北侧高架

从 P 座跨过康庄道，向北可见红磡站巴士总站。上层交汇处标高约 13.60 米，站北露天铁路沿较低的地势铺设。两处视野相连，高程及碰撞分开处理。

## 对照资料

[港铁红磡站位置图](https://www.mtr.com.hk/archive/en/services/maps/huh.pdf)和[车站分层图](https://www.mtr.com.hk/archive/en/services/layouts/huh.pdf)用于核对巴士总站、过海巴士站及天桥的位置。[运输署通告](https://www.td.gov.hk/en/traffic_notices/index_id_80132.html)记录了交汇处与安运道、畅运道、都会道的联系。

香港特别行政区政府地政总署[三维地图数据](https://portal.csdi.gov.hk/csdi-webpage/metadata/landsd_rcd_1671676915450_88604/html)的 11-NW-25C、11-NW-25D 图幅提供几何与影像依据。道路标线、道床、车窗、屋面及立面分格以几何和材质重绘。站区局部坐标由世界坐标绕 Y 轴旋转 5.4° 得到，单位为米。模型原点与地形坐标见[地理数据说明](geodata.md)。

| 部位 | 核对对象 | 处理方式 |
| --- | --- | --- |
| 交汇处 | B368441814902063A0 | 沿 8 座长条形上盖的实测轮廓布置月台。原简模的连续封墙由立柱、长椅与站牌承托结构替代。上盖和平台沿用原高程 |
| 站北铁路 | T36000180000106E12、T36750180000106E13 | 根据正射图中可见的走向和地形高程近似布置 6 组轨道。每根钢轨有独立顶面和侧面。枕木、碎石和排水带由坐标生成 |
| 高架 | I367821836007063A1、I367781830407063A1、I367821829907063A1 | 由桥面横截面估计中线和转弯半径。两条高架与车站引道分别计算标线 |
| 置富都会 | B368441814902063A0 的 035、036、061 号立面影像 | 从交汇处向东核对两段折面、浅色外墙和横窗位置，按楼体坐标分格 |

巴士停靠数量、车型细节、车身颜色、站牌版式、棚顶光伏板划分、标线与机电设备属于近似表现。4 辆双层巴士共用 2 份车身几何，作为停放车辆参与碰撞。铁路的道岔、运营分线与站内调度以实际设施为准。

## 验收

运行 `node --test tests/station.test.js` 检查月台上盖及踏面、交汇处双向实走、泊车碰撞与 24 个车轮的接地误差。测试从原地形向下投射近 1.2 万条射线，检查两侧钢轨的高度及成对间距。几何距离指场景各构件之间的对齐误差。

运行 `python3 tests/streets.py --output test-output/streets` 复查车站接驳、周边街道及渲染。加 `--mobile` 使用触屏浏览器配置。命令从已启动的本地服务加载素材。

初次验收中，新增站区网格合计 10 批，重复实例按实际绘制次数计算为 14,840 个三角面。8 处候车区撤下 95 个封墙面，站区净增 14,745 面。康庄道东侧斜坡沿实测高程设置连续路缘，替代原先随陡坡起伏的分段栏杆。独立模型保留钢轨、车辆与站台几何。道路标线、玻璃反光和细部材质随查看器而异。
