---
title: "单文件 74 万行大纲如何保持 120fps：Flowie 的 Rust、GPUI、树状数组与可移动树 CRDT 架构拆解"
description: "为什么传统 DOM 大纲工具在破万节点后开始掉帧？我们如何用整数毫像素树状数组消除 f32 滚动漂移、在不引入 WebView 的前提下原位排版 LaTeX 公式，并用可移动树 CRDT 实现无环离线同步。"
pubDate: 2026-12-07
lang: zh
slugId: gpu-outliner-at-740k-rows
tags:
  - rust
  - gpui
  - 数据结构
  - crdt
  - latex
---

大纲笔记（Outliner）看起来似乎是世界上最简单的软件形态——直到你把几年的日记、文献摘录、项目拆解与数学推导全部放进**同一棵大纲树**里。

在 500 个节点时，任何技术栈都能做到流畅跟手；但当单份大纲增长到上万乃至数十万行节点时，基于 Electron 或浏览器 DOM 的大纲工具往往会遇到四个瓶颈：展开深层子树时主线程卡顿、折行段落与公式导致滚动条跳变、在搜索过滤视图中打字滞后，以及多台设备离线并发移动节点时出现数据覆盖甚至子树成环。

用 Rust 从零构建 **Flowie** 时，我们定下了一个明确的目标：**即使把一份 100 MiB、74 万个节点的维基百科导入单个本地 SQLite 大纲文件，冷启动、折叠展开、原位公式排版与键盘跳转依然要像只有 50 行一样干脆**——不强迫用户把知识库拆成几千个小文件，不需要账号或托管云端，也不为性能牺牲排版质量。

这篇文章会完整拆解支撑这一目标的四块核心拼图，以及我们从中剥离并独立发布到 `crates.io`（采用 `MIT OR Apache-2.0` 双许可）的四个基础 Rust 库：[`scrollmap`](https://crates.io/crates/scrollmap)、[`mathglyph`](https://crates.io/crates/mathglyph)、[`treeloom`](https://crates.io/crates/treeloom) 与 [`midrank`](https://crates.io/crates/midrank)。

![Flowie 演示：多级大纲、原位 LaTeX 公式、矢量图表、反向链接与深浅护眼主题](https://media.flowie.org/demo.gif)

---

## 一、 绕过 DOM：基于 GPUI 的纯视口 GPU 渲染

在传统浏览器 DOM 中，每一个挂载的节点都背负着样式匹配、盒模型重排、无障碍树与命中测试开销。即便引入了前端虚拟列表（Virtual List），一旦同一行里混排了中英文自动折行、行内 `#标签` 胶囊和数学公式，前端框架就不得不在滚动中途频繁调用 `getBoundingClientRect()` 同步回读高度，引发同步布局重排（Layout Thrashing）。

Flowie 彻底绕过了 DOM。桌面端与网页版共享同一套基于 [GPUI](https://gpui.rs)（`gpui-kit`）编写的 Rust 渲染层：在 macOS 上直通 Metal，在 Windows / Linux 上直通 DirectX / Vulkan，在浏览器中则编译为 WebAssembly 驱动画布渲染。

每一帧的绘制路径都被严格收敛在固定预算内：

1. 在 `O(log N)` 时间内根据当前像素滚动偏移量，精确定位与视窗相交的可见行切片 `[first_row..last_row]`；
2. 仅对屏幕上真正可见的 **25～45 行**执行文本塑形（Text Shaping）与图元提交；
3. 渲染路径上绝不遍历整棵大纲树。

在 Apple M4 实测中，面对一份包含 **247,001 个节点**的中英双语大纲，常规视口重绘仅需 **`2.6–5.2 ms`**——稳稳落在 120Hz ProMotion 屏幕 `8.33 ms` 的单帧预算之内。无论当前页面展开了 50 行还是 24.7 万行，GPU 每帧做的事情几乎完全相同。

---

## 二、 用整数毫像素树状数组消除 `f32` 滚动漂移（`scrollmap`）

如果列表每一行都是固定的 `28px`，虚拟列表只需要一行除法：`row = (scroll_y / 28.0).floor()`。但大纲编辑器的难点在于**每一行的高度都不同且随时变化**——长段落折行、多级标题、独立 `$$…$$` 公式块、代码卡片与带图注的矢量图混排在一起，敲一个字或拉宽窗口都会改变行高。

大规模可变行高虚拟列表有两个常见的工程陷阱：

1. **线性前缀和扫描（`O(N)`）**：每次滚动都累加 `heights[0..i]`，在几十万行下每帧就要消耗数毫秒。
2. **`f32` 单精度浮点数的累积舍入误差**：IEEE-754 单精度浮点数 `f32` 只有 **24 位有效尾数**（最大精确整数 `2^24 = 16,777,216`）。当一份大纲有 74 万行、平均行高 `32px` 时，文档总高度超过 **`23,680,000` 像素**——越过 `1677 万` 像素后，`f32` 已无法精确表示 `1px` 的增减。每次增量更新 `total += new_h - old_h` 都会积累舍入误差，滚到底部时要么截断最后几行，要么留下一截空白。

为此，我们在独立库 [`scrollmap`](https://crates.io/crates/scrollmap) 中使用 **`i64` 整数毫像素（`1 px = 1,000 mpx`）+ 树状数组（Fenwick Tree / Binary Indexed Tree）** 解决了这两个问题：

```text
节点下标 (1-based):  1      2      3      4      5      6      7      8
                   │      ▲      │      ▲      │      ▲      │      ▲
                   └──────┤      └──────┤      └──────┤      └──────┘
                          └─────────────┤             │
                                        └─────────────┴──────────────► O(log N) 前缀和与倍增二分查找
```

```rust
// 整数毫像素（1 px = 1000 mpx）：在任意文档长度下避免 IEEE-754 浮点累积漂移。
pub const MPX_PER_PX: i64 = 1_000;

impl HeightMap {
    /// 单行实测高度回写：O(log N) 更新树状数组节点。
    pub fn set_px(&mut self, row: usize, height_px: f32) {
        let next_mpx = (f64::from(height_px) * MPX_PER_PX as f64).round() as i64;
        let delta = next_mpx - self.rows[row];
        if delta != 0 {
            self.rows[row] = next_mpx;
            self.add_fenwick(row + 1, delta);
        }
    }

    /// 给定纵向滚动坐标 y_px，通过树状数组二进制倍增（Bit-Lifting）在 O(log N) 内单趟定位行号与行内偏移。
    pub fn row_at_offset(&self, y_px: f32) -> (usize, f32) { /* ... */ }
}
```

同时，为了避免冷启动或点击「全部展开」时同步测量 74 万行文本，Flowie 采用了**「快速估算 + 空闲帧渐进校准」**双阶段策略：

- **毫秒级估算建树**：展开瞬间仅根据字符长度与块类型做一次极轻量的线性估算（5.4 万行仅需 `1.8 ms`），让滚动条比例立即可用；
- **视口实测与静默校准**：渲染视口可见行时顺手将真实排版高度以 `O(log N)` 写回 `HeightMap`，并在空闲帧后台静默校准视窗邻近行高——既不阻塞首屏，也不会在后台校准时唤醒或抖动滚动条。

---

## 三、 不依赖 WebView 的原位矢量公式渲染（`mathglyph`）

绝大多数笔记软件渲染数学公式依赖浏览器内核运行 MathJax 或 KaTeX，一个中等复杂度的公式就会生成上百个嵌套 `<span>`；而在原生客户端里如果把公式预渲染成位图纹理，在 Retina 高分屏缩放时又会发虚、占用大量显存。

Flowie 将纯 Rust 的 [RaTeX](https://github.com/erweixin/RaTeX) 排版引擎与内置 KaTeX OpenType 数学字体封装进了 [`mathglyph`](https://crates.io/crates/mathglyph)：

- 每个数学符号、分式横线、根号与大型定界符都在纯 Rust 中直接计算出精确的矢量字形坐标与几何矩形，作为原生 GPU 图元提交给 GPUI 场景图，任意缩放均保持绝对锐利。
- **光标感知的原位源码折叠**：输入 `$R = e^{-t/S}$` 或 `$$P(H \mid E) = \frac{P(E \mid H)\,P(H)}{P(E)}$$` 时，无需依赖单独的预览栏——光标不在公式内时直接原位显示排版后的公式；**仅当光标移入或选区触及该公式时展开为 LaTeX 源码**，离开后再次收合。

---

## 四、 离线并发移动与防成环同步：可移动树 CRDT 与分数索引（`treeloom` + `midrank`）

同步扁平文档很容易，但同步一棵**允许离线移动子树的大纲**要复杂得多。设想一个常见场景：手机在离线状态下把节点 `项目 A` 移到了 `归档` 下面；与此同时，另一台未联网的电脑把 `归档` 移到了 `项目 A` 下面。如果只对父节点指针做简单的「最后写入胜出（LWW）」，合并后就会产生 `项目 A ⇄ 归档` 的**成环孤立子树**，无法再从根节点访问。

Flowie 将大纲同步拆解进了两个零 I/O 耦合的基础库中：

1. **无环可移动树 CRDT（`treeloom`）**：实现了 Martin Kleppmann 提出的 *Movable-Tree CRDT* 算法，并以 **混合逻辑时钟（HLC）** 建立全局确定性全序。当多端离线并发移动到达时，引擎按 HLC 全序重放操作日志：一旦检测到某步移动会使其目标成为自身的后代（成环），该移动自动安全回退为无操作，并在收到更早时间戳操作时通过「回滚—重放」收敛——**在数学上严格保证所有设备离线任意编辑后，最终必定收敛为完全一致的无环树**。
2. **抗并发冲突的 Base-62 分数索引（`midrank`）**：兄弟节点的先后顺序通过按 ASCII 字节序排列的紧凑分数键（如 `"V"`、`"V0"`、`"Vm"`）编码。在 10,000 个同级条目中间插入或拖动一行，只需修改**被移动那 1 个节点**的排序键（`O(1)`），无需重排其余 9,999 行；配合确定性抖动后缀，多台设备离线在同一位置插入也不会撞键。
3. **字段级独立合并 + 冲突副本零丢字**：条目的正文、备注、完成状态、块类型各自维护独立的 HLC 时钟——手机上勾选待办、电脑上补充备注可以无损合并。即便两台设备离线同时改了同一条目的正文，较新版本生效的同时，被覆盖的旧文本也会自动留存进 **「设置 → 同步 → 冲突副本」**，确保一字不丢。

同一套 `treeloom` 同步模型既驱动着开源版的自托管 Docker 容器（`flowie-server`），也驱动着 App Store 通用版里的私有 iCloud（CloudKit）加密同步。

---

## 五、 Apple M4 基准测试数据：从 24.7 万行桌面窗口到 100 MiB 维基百科

源于社区在 [GitHub Discussion #34](https://github.com/wesleyel/flowie/discussions/34) 中关于超大文件极限性能的讨论，我们在 Apple M4（16 GB 统一内存）上对真实桌面窗口与 100 MiB 中英文维基百科语料（`hyperfine` 每次冷进程重复实测 20 轮）进行了系统基准测试：

| 测试负载 | 规模 | 冷启动打开（中位数） | 全部折叠 | 全部展开 | 视口重绘 / 聚焦跳转 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`super_outline`（GPUI 真实桌面窗口）** | `247,001` 节点（`94.8 MB` SQLite） | `581.4 ms` | `12.1 ms` | `42.8 ms` | `5.2 ms` 绘制 / `36.9 ms` 聚焦 |
| **Wikimedia 公开语料 `wiki-zh.md`** | `100.0 MiB`（`740,141` 节点） | `1,207.0 ms` | `9.9 ms` | `66.8 ms` | `O(log N)` 视口恒定 |
| **Wikimedia 公开语料 `wiki-en.md`** | `100.0 MiB`（`643,088` 节点） | `1,084.7 ms` | `19.1 ms` | `67.8 ms` | `O(log N)` 视口恒定 |
| **Discussion #34 社区语料 `维基语料.md`** | `96.5 MiB`（`270,337` 节点） | `677.7 ms` | `4.7 ms` | `29.1 ms` | `O(log N)` 视口恒定 |

完整的 P95 延迟分布、`CountingAllocator` 精确 Rust 堆内存统计、系统峰值常驻内存（Peak RSS）以及本地一键复现命令（`just bench-core`、`just bench-app`、`just bench-wiki`），均已整理在独立文档 [性能架构与基准测试](/zh-cn/dev/performance/) 中。

---

## 开源复用：四个可独立使用的 Rust 基础库

因为可变高虚拟列表、原生公式排版与可移动树 CRDT 并不是大纲软件独有的问题，我们将这四个底层模块做成了零业务耦合的独立 crate（`MIT OR Apache-2.0` 双许可），欢迎在你的 Rust 或 GPUI 项目中直接引入：

- **[`scrollmap`](https://crates.io/crates/scrollmap)** — 整数毫像素树状数组可变高虚拟列表映射与可选 GPUI 悬浮滚动条组件。
- **[`mathglyph`](https://crates.io/crates/mathglyph)** — 纯 Rust 矢量 KaTeX 数学公式排版与可选 GPUI 渲染元素。
- **[`treeloom`](https://crates.io/crates/treeloom)** — 零 I/O 混合逻辑时钟（HLC）、防成环可移动树 CRDT 与字段级 LWW 合并引擎。
- **[`midrank`](https://crates.io/crates/midrank)** — 按 ASCII 字节序排列的 Base-62 分数索引键生成器。

得益于整套核心层对 `wasm32-unknown-unknown` 的无损支持，你现在就可以回到[官网首页的实时交互沙盒](/zh-cn/#sandbox)里，在纯本地浏览器内存中亲手敲几个 `Tab`、`[[` 双链和 `$…$` 公式试试手感。
