# 李嘉誠樓平台入口

[校方校园出入说明](https://www.polyu.edu.hk/cfso/informationhub/access-to-campus-and-premises/)列出李嘉誠樓的地面入口和平台入口。[校方健康及安全事务处的场所资料](https://www.polyu.edu.hk/hso/news-and-events/other-resources/automated-external-defibrillator-aed/)确认平台服务柜台。此处建模范围为面向大学广场的入口及其后的部分门厅。

电梯造型参照 [REC 工程项目](https://www.rec-eng.com/project/27_35/)的[现场照片](https://www.rec-eng.com/wp-content/uploads/ctr27_35_01.jpg)。照片可见 2、3 号并排升降机、门扇点状装饰、中央深色铭牌、上方的中英文楼名、两侧石材包柱和垃圾桶。点状装饰用门板上的细小面片表现。铭牌采用校徽和楼名。电梯门保持闭合，游览可从平台中门进出。

## 模型定位

香港地政总署三维建筑物模型 B365581834201063A0 提供主楼，B365561835502063A0 提供平台。以 `src/fabric.js` 的校内局部坐标计量，平台标高约 12.289 米，原主楼玻璃所在平面由 X −14.01、Z 15.65 延伸至 X 16.41、Z 15.55。外挑楼板底面标高约 18.633 米。

`src/towerhall.js` 在主楼原壳 X −11.974 至 14.067、Z 15.32 至 15.74、Y 12.298 至 18.235 范围内开出门厅。地面取 12.305 米，净高约 5.93 米。玻璃透明度随视角变化，门厅内外可透视。入口处原有三根外柱、楼名和雨棚保留。门厅进深、服务台与等候座的位置、门扇分格、灯具数量和饰面色泽根据外壳尺寸和照片比例估算。

`Li Ka Shing Tower · podium hall` 对应可见构件，`Li Ka Shing Tower · podium hall · stonework` 对应带碰撞的可见构件。两组材质以 `userData.towerHall` 标识。顶灯按 3 排共 36 盏布置，灯心标高 18.19 米。

## 复验

在项目根目录执行下列命令。

```sh
node --test tests/tower.test.js tests/facades.test.js
python3 tests/routes-qa.py
python3 tests/stairs-qa.py
python3 tests/sight.py . test-output/sight/tower.json --sweep
```

专项测试读取原主楼和平台的二进制模型，检查平台索引、材质、玻璃碰撞、两侧关闭的门扇、升降机背墙、柱脚标高和门厅几何规模。通过同一物理引擎按步行与跑步两种速度，沿中门、升降机、座椅和服务台往返。遮挡测试同时检查进出中门时的连续画面。
