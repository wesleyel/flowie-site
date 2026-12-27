# Flowie SVG 动图

官网首页「核心体验」区块的界面演示动图，由 Python 脚本生成：纯 SVG + CSS `@keyframes`，没有 JS，可以直接用 `<img>` 嵌入（GitHub README 同样能播放）。

成品：`public/images/demo/flowie-demo-{en,zh-CN}.svg`（1280×810，18 秒循环，各约 45 KB）。系统开启「减弱动态效果」时停在第 5 秒的静止画面。

## 生成

```bash
cd svg-demo
python3 gen.py                  # 生成全部语言，写入 ../public/images/demo/
python3 gen.py en /tmp/x.svg    # 只生成一种语言，输出到别处
```

## 怎么改

文案在 `strings.py`，每种语言一份，与 Mac App Store 截图 `01-outline` 用同一份大纲。其余都在 `gen.py`：所有动作写在同一条时间线上，单位是秒，最后统一换算成百分比关键帧。

- **`timeline (seconds)`**：每一步发生的时刻（回车、打字、⇧Tab、点击勾选、折叠、复原）和底部字幕的时段 `CAPS`。
- **`palette (Flowie Light)`**：颜色取自主仓 `crates/flowie-ui/themes/flowie-light.json`。
- **布局**：窗口内坐标以 pt 为单位，量自 Mac App Store 截图 `01-outline`：行高 30、缩进 24、侧栏宽 240。应用改版后按新截图重新量。
- **图标与侧栏插画**：路径取自主仓 `crates/flowie-ui/assets/icons/`（Lucide，ISC）和 `crates/flowie-ui/src/components/landscape.rs`。
- `anim(frames)` 接收 `[(秒, {CSS 属性: 值})]`，返回一个 class；所有动画共用 `.f` 的时长，保证同步。`visible((起, 止), …)` 是只控制显隐的简写。

## 文字宽度

胶囊、光标、删除线的位置依赖文字宽度。`measured.json` 保存的是在 Mac 浏览器里实测的宽度，脚本优先使用它；不在表里的文字才用 Pillow 读系统的 SF / 苹方估算（需要 `pip install pillow`）。

改了文案后重新实测：

1. `python3 gen.py`，脚本会把用到的文字写进 `wanted.json`。
2. 在仓库根目录运行 `python3 -m http.server 4391`，用浏览器打开 `http://localhost:4391/public/images/demo/flowie-demo-zh-CN.svg`。
3. 在控制台运行下面这段代码，把输出的 JSON 存为 `measured.json`，再生成一次：

```js
const wanted = await fetch('/svg-demo/wanted.json').then(r => r.json());
const NS = 'http://www.w3.org/2000/svg', svg = document.documentElement, out = {};
for (const k of wanted) {
  const [size, weight, ...rest] = k.split('|');
  const t = document.createElementNS(NS, 'text');
  t.setAttribute('font-size', size); t.setAttribute('font-weight', weight);
  t.textContent = rest.join('|'); svg.appendChild(t);
  out[k] = t.getComputedTextLength(); t.remove();
}
copy(JSON.stringify(out));
```

## 检查某一帧

在浏览器控制台暂停到指定秒数：

```js
document.getAnimations().forEach(a => { a.pause(); a.currentTime = 9.8 * 1000; });
```

## 局限

这是示意图，不是真实渲染：字体用系统字体，Windows / Linux 没有苹方和 SF 时会换字体，宽度会有偏差。
