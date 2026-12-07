---
title: 性能架构与基准测试
description: 了解 Flowie 在 GPUI 上如何让数十万级节点大纲保持流畅，以及核心引擎、桌面端交互与百兆维基百科语料的实测数据。
---

Flowie 从底层设计上就面向超大规模单一知识库：即使单个大纲累积到数十万条目，缩放进入任意子树、全局折叠展开与实时搜索依然保持即时响应，无需拆分文件。

## 为什么超大规模大纲依然流畅

### 基于 GPUI 的视口级 GPU 渲染

Flowie 通过 [GPUI](https://gpui.rs)（经由 [gpui-kit](https://crates.io/crates/gpui-kit)）原生调用 GPU 渲染。每一帧只对当前视口内可见的行做排版与绘制，而不会遍历整棵大纲树。无论当前页面有 50 行还是 24.7 万行，稳态视口渲染耗时都保持在约 2–5 ms。

### 基于 Fenwick 树的精确虚拟列表高度映射（`scrollmap`）

大纲条目高度各不相同（自动换行段落、标题、代码块、行内 LaTeX 公式与图片）。Flowie 使用 [`scrollmap`](https://crates.io/crates/scrollmap)（`HeightMap`）以整数毫像素（milli-pixel）记录每一行高度，并借助树状数组（Fenwick Tree）维护前缀和：

- 前缀和查询与滚动偏移定位复杂度均为 `O(log N)`，彻底消除 `f32` 浮点累加漂移，即便在 25 万～74 万行下滚动条依然精准。
- 初始排版先用快速估算高度，再在空闲帧里渐进细化真实行高，避免冷启动或整页展开时出现卡顿。

### 扁平 Arena + 分数索引（`treeloom` + `midrank`）与后台 SQLite 持久化

文档核心模型使用 [`treeloom`](https://crates.io/crates/treeloom) 的扁平内存 Arena 存储节点，并用 [`midrank`](https://crates.io/crates/midrank) 分数索引维护兄弟节点顺序：

- 创建、移动、缩进与删除等结构性编辑直接原地修改内存 Arena，无需重排兄弟节点索引。
- 撤销栈记录紧凑的结构化增量（1.3 万～5.4 万行批量操作仅占约 0.6–2.6 MB），而不是整棵树深拷贝。
- 变更脏页在后台按批次异步写入 SQLite WAL 数据库，打字与导航完全不阻塞于磁盘 I/O。

### 增量搜索与补全缓存

页内过滤（<kbd>⌘F</kbd>）与快速跳转（<kbd>⌘K</kbd>）复用增量搜索与补全索引缓存，在数十万条中英文混排节点中检索依然流畅，甚至可以在实时过滤结果里直接打字编辑。

## 测试环境与方法

以下全部实测数据均在同一台机器与统一口径下采集：

- **硬件与系统**：Apple M4（10 核 CPU，16 GB 统一内存），macOS
- **工具链与测量器**：`rustc 1.98.1`、`hyperfine 2.0.0`、Release 构建（`--locked`）
- **内存统计口径**：区分 **Rust 活跃堆内存**（通过 `CountingAllocator` 仅统计 `Tree` / `Workspace` 的实时堆分配）与 **操作系统整进程峰值常驻内存**（`memory_peak_resident`，包含 GPU/Metal 缓冲区、字体缓存与 SQLite 页缓存）。
- **冷启动耗时**：从磁盘打开 SQLite 数据库（或读取 Markdown）一直计至绘制出第一帧 GPUI 窗口画面。

## 实测数据

### 核心引擎与 SQLite 扩展性（`flowie-core`，`large_outline`）

解析、导入 `Tree`、撤销增量记录、全量展开 `flatten`、SQLite 批量落盘、移入废纸篓、彻底清空及空闲页回收在两种规模下的表现：

| 操作 | `13,505` 行（`scale=5`） | `54,020` 行（`scale=20`） |
|---|---|---|
| 解析维基 Markdown（`38,000` 行 `6.4 MB` / `152,000` 行 `25.5 MB`） | `9.7 ms`（`26.2 MB` 堆） | `21.4 ms` |
| 解析 `moby_dick.opml`（`1.3 MB`，`2,701` 行） | `4.3 ms`（`3.1 MB` 堆） | — |
| 导入 `moby_dick.opml` 至 `Tree` | `32.6 ms`（`11.7 MB` `Tree` 活跃堆） | `112.6 ms`（`52.4 MB` `Tree` 活跃堆） |
| 记录完整撤销步 | `0.6 ms`（`+0.6 MB` 增量） | `2.0 ms`（`+2.6 MB` 增量） |
| `flatten`（全部展开） | `0.6 ms` | `1.8 ms` |
| 批量写入 SQLite（`16.8 MB` / `67.3 MB` 数据库） | `162.1 ms` | `842.1 ms` |
| 全部移入废纸篓 | `1.0 ms` | `3.3 ms` |
| 彻底删除（清空） | `20.5 ms` | `171.9 ms` |
| 回收 SQLite 空闲页（`16.8 → 0.9 MB` / `67.3 → 3.5 MB`） | `4.0 ms` | `21.7 ms` |

### GPUI 桌面端真实交互操作（`flowie-app`，`super_outline`）

在 `1280×800` 桌面窗口中，面向 **247,001 个中英文混排节点**（`19,000` 篇维基词条、`94.8 MB` SQLite 数据库）的真实交互端到端耗时：

| 操作 | 引擎 / 查询 | GPUI 渲染 | 总耗时 |
|---|---|---|---|
| 从 SQLite 冷启动 → `NodePage` → 首帧（`295.8 MB` 活跃堆） | `577.5 ms`（`463.0` DB + `114.5` flatten） | `3.9 ms` | `581.4 ms` |
| 暖态视口渲染 | — | `5.2 ms` | `5.2 ms` |
| 缩放进入 `Wikipedia`（`19k` 子项，`247k` 子树） | `34.3 ms` | `2.6 ms` | `36.9 ms` |
| 缩放出回主页（`247k` 可见行） | `30.0 ms` | `2.6 ms` | `32.6 ms` |
| 缩放进入单篇词条（`13` 行） | — | — | `6.7 ms` |
| 折叠 `Wikipedia`（`247k → 1` 行） | `1.1 ms` | `< 0.1 ms` | `1.1 ms` |
| 展开 `Wikipedia`（`1 → 247k` 行） | `28.4 ms` | `2.6 ms` | `31.0 ms` |
| 整页「全部折叠」至首帧绘制 | `11.9 ms` | `0.2 ms` | `12.1 ms` |
| 整页「全部展开」（`247,001` 行）至首帧绘制 | `40.2 ms` | `2.6 ms` | `42.8 ms` |
| `⌘F` 页内增量过滤（`"另外"` / `"whale"`，`142,214` 条命中） | `2.7 ms` / `2.6 ms` | `120.6 ms` / `93.7 ms` | `123.3 ms` / `96.3 ms` |
| `⌘K` 快速跳转（`"另外"` / `"whale"`，弹窗前 40 条命中） | `67.4 ms` / `78.5 ms` | `13.0 ms` / `10.3 ms` | `80.4 ms` / `88.8 ms` |
| 在实时搜索结果内打字编辑 | — | — | `31.5 ms` |
| 清空搜索 → 恢复 `247k` 可见行 | — | — | `34.8 ms` |
| 在 `247k` 大纲上单节点 `create` / `move_down` / `delete` | `24.6` / `18.1` / `17.5 ms` | `2.8` / `2.3` / `1.3 ms` | `27.4` / `20.4` / `18.8 ms` |

### 端到端 ~100 MiB 维基百科大纲基准（`hyperfine`）

每个语料均采用 **20 次正式采样 + 2 次预热**，每次独立冷启进程（背景详见 [Discussion #34](https://github.com/wesleyel/flowie/discussions/34)）。

#### 1. 固定的 2023 年 11 月 Wikimedia 公共 ~100 MiB Markdown（`just bench-wiki`）

| 语料 | 体积与节点数 | `open` 中位数（P95） | `collapse all` 中位数（P95） | `expand all` 中位数（P95） | 整进程墙钟中位数 | 峰值 RSS 中位数 |
|---|---|---|---|---|---|---|
| `wiki-zh.md` | `100.0 MiB`（`740,141` 节点） | `1207.0 ms`（`1275.1 ms`） | `9.9 ms`（`10.5 ms`） | `66.8 ms`（`75.0 ms`） | `1.37 s` | `1,211 MiB` |
| `wiki-en.md` | `100.0 MiB`（`643,088` 节点） | `1084.7 ms`（`1321.9 ms`） | `19.1 ms`（`22.2 ms`） | `67.8 ms`（`74.3 ms`） | `1.25 s` | `1,174 MiB` |

#### 2. Discussion #34 社区贡献 ~100 MiB 维基百科 Markdown

| 语料 | 体积与结构 | `open` 中位数（P95） | `collapse all` 中位数（P95） | `expand all` 中位数（P95） | 整进程墙钟中位数 | 峰值 RSS 中位数 |
|---|---|---|---|---|---|---|
| `维基语料.md` | `96.5 MiB`（`270,337` 节点，`1` 个根节点） | `677.7 ms`（`832.2 ms`） | `4.7 ms`（`9.4 ms`） | `29.1 ms`（`41.9 ms`） | `0.76 s` | `684 MiB` |
| `goodwiki_all.md` | `94.6 MiB`（`248,316` 节点，`6,000` 个根节点） | `520.9 ms`（`608.6 ms`） | `22.7 ms`（`34.6 ms`） | `32.7 ms`（`44.5 ms`） | `0.62 s` | `681 MiB` |

## 在本地复现基准测试

请先参考[从源码编译](/zh-cn/dev/building/)配置好 Rust 工具链。若需运行端到端维基百科大纲基准，请额外安装 Python 3、[`just`](https://github.com/casey/just) 与 [`hyperfine`](https://github.com/sharkdp/hyperfine)。

```bash
# 1. 核心引擎与 SQLite 基准（默认 scale=5：13,505 行）
just bench-core
FLOWIE_BENCH_SCALE=20 just bench-core   # scale=20：54,020 行

# 2. GPUI 桌面端交互基准（247,001 个中英文节点）
just bench-app

# 3. 端到端 ~100 MiB Wikimedia 公共语料基准（自动拉取固定的 2023 年 11 月语料）
just bench-wiki

# 4. 使用自定义的中文 / 英文 Markdown 语料运行维基百科基准
python3 scripts/bench/wikipedia.py <zh.md> <en.md>
```

每次维基百科基准运行都会将输入文件 SHA-256 哈希、节点统计、`wall-clock.json` 与各阶段中位数 / P95 指标写入 `target/bench-data/results/`。
