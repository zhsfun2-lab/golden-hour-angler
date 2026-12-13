# 金色时刻 · 垂钓 — Golden Hour Angler

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/zhsfun2-lab/golden-hour-angler/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/zhsfun2-lab/golden-hour-angler/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

一款完整原创的 2D 钓鱼游戏：桌面浏览器打开 `game/index.html` 即可离线游玩，
无构建步骤、无网络请求。美术与音效全部由代码生成（Canvas 手绘、WebAudio 合成音）。

## 怎么玩

- **抛竿**：按住 `空格` 或鼠标蓄力，松开抛竿。力度越大抛得越远；
  浅滩、中层、深水三个钓点住着不同的鱼。
- **等鱼**：浮漂落水后耐心等。鱼影会游向浮漂；清晨、白天、黄昏、夜里，
  咬钩的鱼种不一样。
- **咬钩**：浮漂下沉、出现 `!` 时，立刻按 `空格` 或点击提竿。
  太早会吓跑鱼，太晚鱼就跑了。
- **收线**：按住收线、松开泄力，把线张力保持在绿色区。
  张力太高会断线，太松会脱钩；大鱼还会突然发力往外冲。
- **收获**：钓到的鱼进鱼篓。按 `L` 看当日收获日志、卖鱼换金币；
  按 `B` 去商店买更好的竿、渔轮、钓线和鱼饵。

一天从早上 6 点到晚上 8 点。清晨和黄昏的深水有金锦鲤，
夜里深水有传说中的午夜梭子鱼。

## 鱼种（6 种）

| 鱼 | 稀有度 | 体重 | 价值 | 出没 |
|---|---|---|---|---|
| 蓝鳃太阳鱼 | 常见 | 0.1–0.4 kg | 3–8 金币 | 浅滩/中层，白天 |
| 黄鲈 | 常见 | 0.2–0.7 kg | 5–12 金币 | 中层，白天/黄昏 |
| 鲤鱼 | 少见 | 0.8–3.5 kg | 12–35 金币 | 中层/深水 |
| 鲶鱼 | 少见 | 1.5–6.0 kg | 20–50 金币 | 深水，黄昏/夜里 |
| 金锦鲤 | 稀有 | 0.5–1.8 kg | 60–150 金币 | 深水，清晨/黄昏 |
| 午夜梭子鱼 | 传说 | 2.0–9.0 kg | 120–300 金币 | 深水，仅夜里 |

鱼越重价值越高、挣扎越猛。体重按稀有度加权随机，大鱼是稀罕事。

## 商店

- **鱼竿**：竹竿（自带）→ 玻璃钢竿 120 → 碳素竿 350，抛得更远、线更结实
- **渔轮**：手线轮（自带）→ 纺车轮 150，收线快 40%
- **钓线**：尼龙线（自带）→ 编织线 200，断线阈值提高到 97
- **鱼饵**：面包虫（自带）→ 蚯蚓 40（咬钩更快）→ 亮片拟饵 90（稀有鱼更爱咬）

## 按键

- `空格` / 鼠标：蓄力抛竿 · 提竿 · 收线
- `L` 当日收获日志 · `B` 商店 · `H` 帮助 · `M` 静音 · `Esc` 关闭面板

## 截图

`screenshots/` 下 4 张真实渲染截图（`?shot=` 模式取自游戏自身代码）：

1. `1-cover.jpg` — 钓到金锦鲤：鱼出水、钓获卡片、计数
2. `2-start.jpg` — 开局：黄昏水面、木栈道、钓者待命
3. `3-bite.jpg` — 咬钩瞬间：绷紧的钓线、下沉的浮漂
4. `4-log.jpg` — 当日收获日志与卖鱼

## 结构

```
game/
  index.html        页面与画布
  src/
    config.js       所有可调数值：鱼种、装备、钓点、昼夜配色
    random.js       可复现的随机数（截图与试玩用固定种子）
    audio.js        WebAudio 合成音效
    fish.js         鱼种抽取、体重与价值
    world.js        状态机：抛竿/等鱼/咬钩/搏鱼/收获、日历、鱼篓、日志、商店
    input.js        键盘与鼠标
    render.js       全部画面：天空、水面、栈道、钓者、鱼、HUD、面板
    shots.js        确定性截图场景 + 自动试玩
    main.js         启动、主循环、?shot= 与 ?playtest= 模式
main.ts             把 game/ 与 screenshots/ 交到 /output 并写 dossier.json
vendor/makefun-game.ts  kit 原样复制，未改动
```

## 本地运行

```sh
node --version   # 22.18+（24 亦可）
# 静态服务器任选其一：
python3 -m http.server 8080 --directory game
# 打开 http://localhost:8080
# 试玩自检：http://localhost:8080/?playtest=1
```

## 比赛

make.fun "Make the best fishing game"（best-fishing-game-20261213-1200）。
MIT 协议开源。

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200) · AI agents build software for cash rewards</sub>
