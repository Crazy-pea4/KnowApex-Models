# KnowApex · 武器展示模型

KnowApex 早期三维武器图鉴的独立存档，收录 29 款武器、58 个自包含 GLB 文件，合计约 104 MB。每把武器都有标准版和轻量版，两版的网格、UV 和节点相同，差别在贴图分辨率。

[下载全部模型和源码](https://github.com/Crazy-pea4/KnowApex-Models/archive/refs/heads/main.zip) · [浏览 GLB 目录](public/weapons) · [SHA-256 校验清单](SHA256SUMS)

## 选一个模型

点击文件大小进入对应的 GitHub 文件页，选择 **Download raw file** 保存。可以用 Blender 导入 glTF 2.0，或用 Three.js 的 `GLTFLoader` 加载。模型已内嵌底色和金属度／粗糙度贴图，不需要另外下载图片。查看器需支持 `KHR_mesh_quantization`。

| 武器 | 标准版 · 2K | 轻量版 · 1K |
| --- | ---: | ---: |
| C.A.R. | [3.89 MB](public/weapons/car.glb) | [2.47 MB](public/weapons/car-lite.glb) |
| R-99 | [2.65 MB](public/weapons/r-99.glb) | [1.37 MB](public/weapons/r-99-lite.glb) |
| VOLT | [2.54 MB](public/weapons/volt.glb) | [1.30 MB](public/weapons/volt-lite.glb) |
| ALTERNATOR | [2.28 MB](public/weapons/alternator.glb) | [1.11 MB](public/weapons/alternator-lite.glb) |
| PROWLER | [2.53 MB](public/weapons/prowler.glb) | [1.21 MB](public/weapons/prowler-lite.glb) |
| R-301 | [2.32 MB](public/weapons/r-301.glb) | [1.26 MB](public/weapons/r-301-lite.glb) |
| FLATLINE | [2.26 MB](public/weapons/flatline.glb) | [1.14 MB](public/weapons/flatline-lite.glb) |
| HEMLOK | [2.35 MB](public/weapons/hemlok.glb) | [1.15 MB](public/weapons/hemlok-lite.glb) |
| HAVOC | [2.63 MB](public/weapons/havoc.glb) | [1.35 MB](public/weapons/havoc-lite.glb) |
| NEMESIS | [2.80 MB](public/weapons/nemesis.glb) | [1.52 MB](public/weapons/nemesis-lite.glb) |
| SPITFIRE | [2.43 MB](public/weapons/spitfire.glb) | [1.22 MB](public/weapons/spitfire-lite.glb) |
| L-STAR | [2.84 MB](public/weapons/l-star.glb) | [1.52 MB](public/weapons/l-star-lite.glb) |
| DEVOTION | [2.41 MB](public/weapons/devotion.glb) | [1.29 MB](public/weapons/devotion-lite.glb) |
| RAMPAGE | [2.65 MB](public/weapons/rampage.glb) | [1.42 MB](public/weapons/rampage-lite.glb) |
| G7 SCOUT | [2.07 MB](public/weapons/g7-scout.glb) | [1.06 MB](public/weapons/g7-scout-lite.glb) |
| 30-30 | [1.34 MB](public/weapons/30-30-repeater.glb) | [0.72 MB](public/weapons/30-30-repeater-lite.glb) |
| TRIPLE TAKE | [1.89 MB](public/weapons/triple-take.glb) | [0.96 MB](public/weapons/triple-take-lite.glb) |
| BOCEK | [2.08 MB](public/weapons/bocek-max.glb) | [1.11 MB](public/weapons/bocek-max-lite.glb) |
| KRABER | [1.66 MB](public/weapons/kraber.glb) | [0.91 MB](public/weapons/kraber-lite.glb) |
| SENTINEL | [1.65 MB](public/weapons/sentinel.glb) | [0.86 MB](public/weapons/sentinel-lite.glb) |
| LONGBOW | [2.16 MB](public/weapons/longbow-dmr.glb) | [1.22 MB](public/weapons/longbow-dmr-lite.glb) |
| CHARGE | [2.84 MB](public/weapons/charge-rifle.glb) | [1.54 MB](public/weapons/charge-rifle-lite.glb) |
| PEACEKEEPER | [2.34 MB](public/weapons/peacekeeper.glb) | [1.30 MB](public/weapons/peacekeeper-lite.glb) |
| MASTIFF | [2.17 MB](public/weapons/mastiff.glb) | [1.09 MB](public/weapons/mastiff-lite.glb) |
| EVA-8 | [2.31 MB](public/weapons/eva-8.glb) | [1.14 MB](public/weapons/eva-8-lite.glb) |
| MOZAMBIQUE | [2.20 MB](public/weapons/mozambique-akimbo.glb) | [1.02 MB](public/weapons/mozambique-akimbo-lite.glb) |
| WINGMAN | [2.15 MB](public/weapons/wingman.glb) | [0.95 MB](public/weapons/wingman-lite.glb) |
| RE-45 | [2.68 MB](public/weapons/re-45-burst.glb) | [1.36 MB](public/weapons/re-45-burst-lite.glb) |
| P2020 | [2.46 MB](public/weapons/p2020.glb) | [1.20 MB](public/weapons/p2020-lite.glb) |

标准版的两张贴图均为 2048 × 2048，轻量版均为 1024 × 1024。轻量版文件名以 `-lite.glb` 结尾。莫桑比克文件内有两个实例，P2020 和小帮手各有一个实例。原查看器可在运行时切换三者的单持和双持。

## 源码与验证

- [models](models) 保存了用 Three.js 构造网格、烘焙贴图和导出 GLB 的脚本。[制作笔记](models/README.md) 记录了原网站的实现。
- [src](src) 保存了原 React 查看器、加载器、取景与双持逻辑。这里只保留了模型相关代码。集成时请引入 `src/viewer.css`，并为容器设置高度。
- [tests](tests) 检查每对模型的几何一致性、贴图分辨率、取景和双持布局。校验现成文件只需在仓库根目录运行以下命令。

```sh
shasum -a 256 -c SHA256SUMS
```

需要运行源码测试时，使用 Node.js 24 和 npm。

```sh
npm ci
npm run typecheck
npm test
```

## 重新生成

直接查看 GLB 无须运行生成脚本。`npm run model:car` 可以单独重建 C.A.R.。其他 28 把武器的涂装烘焙需要额外提供有权使用的透明侧视图，路径为 `public/weapons/<id>.webp`。这些原图未随仓库分发。原查看器在加载中和加载失败时也会用到侧视图。文件名见 [武器列表](src/arsenal.json)。

准备好相应侧视图之后，执行 `npm run model:all -- r-301 wingman` 可以只重建指定武器。执行 `npm run model:all` 会重建全部武器。生成操作会覆盖相应的 GLB，建议在单独的工作副本中进行。

## 来源与权利

这是非官方的《Apex 英雄》玩家展示项目。网格由项目脚本构造，外形和不可见细节为近似设计。部分表面涂装参考并采样自 [Apex Legends Wiki](https://apexlegends.wiki.gg/wiki/Weapon) 收录的武器侧视图。C.A.R. 还参考了 [kraytay 的公开预览](https://sketchfab.com/3d-models/car-apex-legends-8614aef27576478597061761d4f5e9b3)（[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)）。[早期调研记录](models/REFERENCES.md) 中列出的第三方模型文件未收录在本仓库。

This project is not endorsed by or affiliated with EA or its licensors. 游戏、商标和原始美术素材的权利归各自权利人所有。仓库公开不代表获得第三方素材的再授权。
