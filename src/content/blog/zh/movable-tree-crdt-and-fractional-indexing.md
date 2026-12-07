---
title: "无环可移动树同步与分数索引：Flowie 如何消除大纲重排写放大与离线移动成环"
description: "Flowie 架构拆解系列（一）：用大纲简图一步步拆解 10,000 行节点重排雪崩、离线互拖死循环与废纸篓吞没新笔记的成因，以及 HLC、Base-62 分数索引（midrank）与状态级可移动树 CRDT（treeloom）的工程解法与 Apple M4 实测对比。"
pubDate: 2026-12-07
lang: zh
slugId: movable-tree-crdt-and-fractional-indexing
tags:
  - rust
  - crdt
  - data-structures
  - treeloom
  - midrank
---

> **Flowie 架构拆解系列（一 / 共四篇）**：本系列分四篇深入拆解支撑 [Flowie](/) 在单文件数十万行规模下保持 120fps 响应与离线可靠同步的底层设计。本文为第一篇，聚焦 **无环可移动树同步与分数索引（[`treeloom`](https://crates.io/crates/treeloom) + [`midrank`](https://crates.io/crates/midrank)）**；后续三篇将依次展开 GPUI 纯视口渲染、`scrollmap` 树状数组高度映射与 `mathglyph` 原生矢量公式排版。

---

## 一、 遇到的问题：树形大纲同步如何拖垮性能并造成丢字灾难

同步纯文本或扁平卡片只需要合并内容本身；而大纲笔记（Outliner）里的每一行同时携带**内容属性**（标题、备注、待办勾选、块类型）与**树形坐标**（父节点归属、同级兄弟先后顺序）。当一份大纲积累到数万行，并在电脑、手机、平板之间离线编辑时，传统的整数排序列与朴素「最后写入胜出（LWW）」同步会在性能和可靠性两端同时诱发灾难。

我们把这些问题拆开来看。

### 1. 性能雪崩：往顶部插一行笔记，被迫改写整张一万行表

最直观的排序设计是在数据库里存一列整数 `order = 0, 1, 2…`。在只有几十行时它毫无破绽；但当你的「收件箱」或「读书摘录」积累到 `10,000` 个同级条目时，只要在顶部新建或拖入一条新灵感（见下图左侧），原本排在 `0..9999` 的 **`10,000` 行旧节点必须全部顺延 `+1` 重写**：

![把一条新笔记插到 10,000 行大纲顶部：整数顺位重排 vs. midrank 分数键](/images/blog/01-reorder-avalanche-zh.svg)

一次看似只有几个字节的单行插入，在底层引发双重放大：

- **本地 I/O 写放大**：SQLite 需要在一个事务内更新上万行记录并刷写大量脏页；
- **同步队列风暴**：每一行被改了 `order` 的旧节点都会被标为待同步变更，一次按键或拖拽瞬间向网络队列塞入上万个同步包。

### 2. 子树凭空消失：两台离线设备互拖节点引发「内存孤岛环」

比卡顿更严重的是树形移动冲突。设想一个日常离线场景：你在飞机上用 Mac 把 `项目 X` 拖进 `归档` 整理（记录 `ProjectX.parent = Archive`，时间戳 `t10`）；下飞机联网前，你又在 iPhone 上把 `归档` 拖进了 `项目 X` 下面（记录 `Archive.parent = ProjectX`，时间戳 `t12`）。

![离线并发互拖节点：为什么朴素合并会让整棵大纲子树从屏幕上消失？](/images/blog/02-cycle-vanish-zh.svg)

两台设备各自的本地操作都是合法的树移动。但当两端联网、按「谁时间戳新就保留谁的 `parent`」合并两条记录后，`归档` 的父节点变成了 `项目 X`，`项目 X` 的父节点变成了 `归档`——两者锁死成一个脱离 `首页 (Root)` 的**闭环孤岛**。大纲渲染器从 `首页` 向下展开遍历时找不到任何入口，两个目录连同里面的接口设计稿、发布检查表在界面上**整棵蒸发**。

### 3. 另外两处静默丢数据陷阱：乱序分批到达与「删父留子」

即使没有发生循环互拖，网络分页拉取与跨端删除同样会埋下两处隐蔽的数据丢失隐患：

![另外两类静默丢数据现场：分批乱序到达 vs. 已删文件夹吞没离线新笔记](/images/blog/03-orphan-and-tombstone-zh.svg)

- **分批到达导致子节点迷路（左）**：增量同步通常分页拉取。若新建的子节点在同步包 `#1` 先落地，而它的父目录还在同步包 `#2` 在途传输，朴素校验一旦按「查无此父节点」丢弃记录，数据就此遗失；若强行改挂到首页，又会永久破坏原有的缩进结构。
- **已删目录吞没离线新笔记（右）**：你在 Mac 上把空的 `临时草稿箱` 删进废纸篓（`t5`）；但尚未同步的 iPhone 在 `t8` 往 `临时草稿箱` 里记下了一段重要的客户电话纪要。合并后如果渲染层只检查祖先是否有删除标记，整棵草稿箱会继续躺在废纸篓里，把 `t8` 新写的纪要无声掩埋。

---

## 二、 已知解决方案及其工程边界

针对「同级排序」与「防成环树同步」这两个核心问题，工业界与分布式系统研究已有几代演进方案。

### 1. 从整数下标、浮点二分到字符串分数索引

为了把插入开销从 `O(N)` 降到 `O(1)`，最自然的想法是在相邻两个编号之间取中点（如在 `0` 与 `1` 之间取 `0.5`）。但把 `f64` 浮点数放在数轴放大镜下（见下图第 1 栏），它的物理极限很快暴露：IEEE-754 双精度浮点数只有 **53 位有效尾数**。只要用户在同一个节点上方连续按 53 次头插，区间就会被对折 53 次直至精度归零（`mid == 0.0`），新旧节点叠在同一坐标上，顺序彻底崩溃。

![排序数轴放大镜：为什么 f64 浮点二分 53 次就会撞墙，而 midrank 可无限细分且不撞键？](/images/blog/04-ordering-ruler-zh.svg)

Figma 等协同工具推广的 **字符串分数索引（Fractional Indexing）** 将定长浮点数换成了可按需向后延伸的字符串，突破了 53 次折半上限。然而标准确定性分数索引仍留有一个离线痛点：当两台未联网设备同时在 `("a0", "a1")` 同一个空隙插入新节点时，确定性中点算法会在两端算出**一模一样的排序键 `"a0V"`**（见上图第 3 栏红线），合并时100% 发生键碰撞。

### 2. Kleppmann 操作日志可移动树 CRDT 与快照存储约束

针对离线并发移动成环，Martin Kleppmann 等人在论文 *A Highly-Available Move Operation for Replicated Trees* 中给出了经典解法：全网维护一条按逻辑时钟严格排序的 `Move` **操作日志（Op-Log）**。每当收到一个时间戳早于本地最新操作的远端移动时，引擎依次把受影响的本地移动 **undo（回滚）**，执行该远端移动（若此时成环则判定为无操作跳过），再把刚才回滚的操作逐条 **redo（重放）**。

Op-Log 方案在理论上无懈可击，但它的工程前提是**服务端与客户端必须长期存储并传输完整的历史移动日志流**（或实现复杂的全网日志裁剪水位协议）。而 Flowie 需要同时支持**极简自托管 HTTP 服务**与 **Apple 私有 CloudKit**——这两类后端本质上都是「记录快照存储（最新记录 + `ETag` 乐观锁）」，只存每个节点当前状态，不保留无限膨胀的历史操作流。

这意味着我们必须回答一个关键工程问题：**能不能不存操作日志，仅凭每个节点固定大小的当前快照，就做到 100% 确定性破环收敛？**

---

## 三、 深入原理：HLC、`midrank` 与状态级拓扑结算

Flowie 将答案拆进了两个完全零 I/O 依赖的 Rust 基础库：负责排序键生成的 [`midrank`](https://crates.io/crates/midrank) 与负责时钟、拓扑及合并引擎的 [`treeloom`](https://crates.io/crates/treeloom)。

### 1. 拆开一行大纲节点：混合逻辑时钟（HLC）与字段级独立计时

多端离线协同既不能相信设备的本地系统时间（可能因时区或 NTP 校时回拨），也不能按「整行覆盖」同步（否则手机勾一下复选框就会冲掉电脑刚补完的长备注）。

`treeloom` 把每一行大纲节点拆解成多个各自携带 **16 字节混合逻辑时钟（`Hlc`）** 的独立寄存器：

![拆开一行大纲节点：按字段独立计时的 HLC 如何让「手机勾待办」与「电脑改备注」无损合体](/images/blog/05-hlc-bullet-anatomy-zh.svg)

- **单调不回退的 16 字节全序戳**：`Hlc` 由 `48-bit wall`（毫秒物理时间）、`16-bit counter`（同毫秒单调计数器）与 `64-bit actor`（设备唯一 ID）按大端序拼成 16 字节。每次本地编辑或收到远端记录时，`wall` 取 `max(local, remote, now_ms)`；若物理时间未前进（例如同毫秒高频写入或系统时间回拨），`counter` 自动 `+1`，最后由 `actor` 兜底破平。大端编码使得原始字节序直接等价于全局因果全序。
- **字段级解耦合并（`Clocks<N>`）**：如上图所示，iPhone 勾选待办只推进 `completed` 的时钟（`t11`），Mac 补充备注只推进 `note` 的时钟（`t12`）。合并时每个字段各取自身最高 `Hlc` 的版本，勾选状态与新备注自动合体到同一行节点上。

### 2. `midrank` 的三段式 Base-62 键与前缀防越界

回到前面的排序数轴图（图 4 第 2、3 栏），[`midrank`](https://github.com/wesleyel/flowie/blob/main/crates/midrank/src/lib.rs) 用紧凑的 Base-62 字符集（`0-9A-Za-z`，严格对齐 ASCII 字节序、Rust `str::cmp` 与 SQLite 默认 `BINARY` 索引）构造三段式排序键（例如 `"a0V3k9m"`）：

1. **变长有符号整数头（`a0` / `Zz`）**：首字母同时编码正负号与整数位数——`a..z` 引导 2～27 位非负整数（`a0..az`, `b00..`），`Z..A` 引导负整数（`Zz..Z0`, `Yzz..`），并保留最小整数 `A000...` 作为不可单独成键的下界哨兵。在列表头部或尾部连续追加节点时，算法直接递减或递增整数头（`a0 → Zz → Zy…`），**连续头插 1,000 次后键长依然只有 `7` 字节**。
2. **Base-62 小数中点（`V`）**：在两个相邻节点之间插入时，对小数部分做 62 进制折半，且严格禁止小数末尾为 `'0'`，保证任意两个合法键之间永远可继续二分。
3. **4 位防碰撞抖动后缀（`3k9m`）**：每个新生成的键末尾追加 4 位随机 Base-62 字符（末位取自 `1..=z` 共 61 个非零字符），在单个插入缝隙内打开 $62^3 \times 61 = 14,539,336$ 个微刻度槽位。

**前缀防越界保护（Prefix Guard）**：拼接随机后缀有一个极易踩坑的边界——如果算出的确定性中点恰好是右界 `b` 的前缀（例如左界 `a = "a0"`、右界 `b = "a0V5"`，中点算得 `"a0V"`），直接拼上后缀 `"9k2m"` 就会得到 `"a0V9k2m" > "a0V5"`，越过右界导致顺序错乱！因此 `midrank::base_between` 在追加后缀前会循环检查：只要当前中点仍是 `b` 的前缀，就沿 `b` 的下一位继续向左取半（扩位成 `"a0V2"`），从而在数学上保证追加任意 4 位后缀后依然严格满足 `a < key < b`。

### 3. 无操作日志的四步拆环手术：`treeloom::undo_cycles`

既然快照后端不保存历史操作日志，`treeloom` 是如何在只有当前节点状态的情况下解开 `归档 ⇄ 项目 X` 死循环的？秘密在于：移动节点时，我们把**离开的原父节点 `from`** 连同新 `parent`、`rank` 一起打包进了同一个原子位置寄存器 `Position { parent, rank, from }`。

![无需历史操作日志：treeloom::undo_cycles 如何用自带的 from 字段四步拆开死循环](/images/blog/06-cycle-breaking-steps-zh.svg)

配合这段直接运行在快照字典上的核心算法（节选自 [`crates/treeloom/src/topology.rs`](https://github.com/wesleyel/flowie/blob/main/crates/treeloom/src/topology.rs)）：

```rust
pub fn undo_cycles<Id, M, S>(records: &M, root: Id) -> HashMap<Id, Id, S>
where
    Id: Copy + Eq + Ord + Hash,
    M: RecordMap<Id>,
    S: BuildHasher + Default,
{
    let mut moved: HashMap<Id, Id, S> = HashMap::default();
    let mut undone: HashMap<Id, u32, S> = HashMap::default();
    let mut ids = Vec::with_capacity(records.record_count());
    records.push_ids_excluding(root, &mut ids);
    ids.sort();
    while let Some(cycle) = find_cycle(records, &ids, &moved, root) {
        let latest = cycle
            .into_iter()
            .max_by_key(|c| (records.get_record(c).expect("cycle member exists").pos_at(), *c))
            .expect("cycle is non-empty");
        let times = undone.entry(latest).or_default();
        *times += 1;
        let from = records.get_record(&latest).expect("latest exists").moved_from();
        let back = *times == 1 && from != latest && (from == root || records.contains_record(&from));
        moved.insert(latest, if back { from } else { root });
    }
    moved
}
```

拆环过程如上图四格所示，完全确定且与网络包到达先后无关：

1. **发现闭环**：沿父指针向上追踪，定位出 `归档 (@ t12) ⇄ 项目 X (@ t10)` 闭环；
2. **剪断环上最晚移动**：全网所有设备面对同一份 `(pos_at, id)` 比较，都会一致挑出较晚的 `归档 (@ t12)`，保留较早的 `项目 X → 归档 (@ t10)`；
3. **顺着 `from` 挂回原父节点**：读取 `归档` 寄存器里自带的 `from = 首页`，在首次撤销时将 `归档` 重新挂回 `首页`（若在多节点复杂连环中挂回 `from` 仍成环，第二次撤销自动兜底挂回 `首页`）；
4. **全端收敛**：所有设备无需任何额外网络协商，立刻呈现出完全相同的 `首页 → 归档 → 项目 X` 无环大纲树。

与此同时，第 1 节提到的另外两类陷阱也在同一趟拓扑重建中一并解决（回看图 3 右侧绿色卡片）：`view_parent` 让父节点在途未到的子节点暂隐等待、父节点已进 `purged` 永久墓碑的子节点安全上浮首页；`revivals` 自底向上扫描子树最晚创建时间，一旦发现 `t8 > deleted_at(t5)`，立即在视图中复活被删父目录，保住离线新建的笔记。

---

## 四、 Flowie 的工程调整与最终方案

将上述算法放进日用几十万行节点的桌面与移动端产品里，Flowie 在 [`treeloom`](https://github.com/wesleyel/flowie/tree/main/crates/treeloom)、[`midrank`](https://github.com/wesleyel/flowie/tree/main/crates/midrank) 与 [`flowie-core`](https://github.com/wesleyel/flowie/blob/main/crates/flowie-core/src/tree/mod.rs) 中做了四项关键工程裁剪：

![最后两道安全阀：单向派生视图防止「同步互踢」，三路比对留存「冲突副本」](/images/blog/07-derived-view-and-conflicts-zh.svg)

### 1. 原始记录层与派生大纲层严格单向隔离（零同步回声）

分布式树修复有一个极易掉入的工程陷阱（图 7 上半部分左侧）：如果设备 A 在本地发现环后，把「归档挂回首页」直接当作一次新修改写回 SQLite 并生成新的 `Hlc` 推送上云，就会与正在合并的设备 B 互相覆盖，引发无限循环的**同步乒乓风暴**。

Flowie 将树模型严格切为两层：

- **底层 `Records`（持久化层）**：原样保存合并后的每一条 `NodeRecord`，只有用户的真实编辑才会修改记录并置位 `unsent` 同步掩码；
- **上层 `TopologyIndex`（只读内存派生层）**：破环映射（`moved`）、暂隐集合（`hidden`）与复活集合（`revived`）**纯粹由 `Records` 单向推导生成，零字节反写回数据库**。只要两台设备收齐相同的记录集合，无论乱序或重复投递多少次，推导出的可见大纲 100% 一致。

### 2. 三路比对与「冲突副本」抽屉：解决同字段并发改写的最后一公里

字段级 HLC 让「改标题」「改备注」「勾待办」互不干扰；但如果两台离线设备偏偏改了**同一行节点的标题正文**（图 7 下半部分：Mac 把 `周五发布 RC1` 改成了 `周五发布 RC2（含修复）`，iPhone 离线改成了 `推迟到下周一上午发布`），单靠 LWW 会让较早的 `t14` 文本无声消失。

为此，[`treeloom::Engine`](https://github.com/wesleyel/flowie/blob/main/crates/treeloom/src/engine.rs) 为每条已同步记录保留上次服务器确认的 `(etag, base)` 基准快照：

- 上传时携带 `base.etag` 执行条件保存，防止盲写覆盖远端刚落地的更新；
- 合并时调用 `lost_reg(base, local, remote)` 做三路比对——只要检测到 `local` 与 `remote` 都在 `base` 之后改写了同一文本字段且内容不同，较新的 `t15` 直接在主大纲生效，而被取代的 `t14` 文本自动归档进 **「设置 → 同步 → 冲突副本」**，随时可对照查看或一键复制找回。

### 3. `midrank` 针对大纲高频录入的三项专门优化

相较通用的 `fractional-indexing` 实现，`midrank` 针对大纲笔记的操作习惯做了三处定制：

1. **头插优先递减整数头**：当列表首行带有小数位（如刚发生过顶部拆分插入）时，`between(None, Some(first))` 优先递减整数部分而非继续在小数位前叠字符，确保高频「顶部速记」永远保持短键；
2. **默认内置 4 位非零抖动后缀**，同时提供确定性接口 `between_with(a, b, entropy)` 供属性测试（Property Testing）精确重放随机并发种子；
3. **提供 `n_between(a, b, n)` 批量平衡二分**：一次粘贴几百行 Markdown 或导入 OPML 时，对有界区间按 `mid = n / 2` 递归二分生成键，避免逐行插入造成阶梯式键长增长。

### 4. 一套零 I/O 状态机同时驱动自建 Docker 与 Apple CloudKit

`treeloom::Engine` 不绑定任何网络库或异步运行时，仅通过 `RecordStore` 与 `Backend` 两个精简 Trait 交互：在开源版中由 `ureq` / Web `fetch` 对接自建 `flowie-server`，在 App Store 通用版中直接对接原生 Swift CloudKit 回调，两端共享完全相同的破环、复活与冲突副本语义。

---

## 五、 与此前技术的改进对比：Apple M4 实测数据

我们在 **Apple M4（10 核 CPU，16 GB 统一内存，macOS，`rustc 1.98.1 --release`）** 上对 `midrank` 与 `treeloom` 进行了基准实测，并与传统整数排序、浮点二分、无抖动分数索引及 Op-Log / 朴素 LWW 方案逐项对比（整树桌面端数据同步收录于 [性能架构与基准测试](/zh-cn/dev/performance/)）：

### 1. 同级节点排序：传统方案 vs. `midrank`

| 测试场景 | 此前技术表现 | `midrank` 实测数据 | 改进幅度 |
| :--- | :--- | :--- | :--- |
| **10,000 个兄弟节点中随机插入 1,000 次** | 整数列顺延重排：平均每次改写 **`5,168.2` 行** | 恒定改写 **`1` 行/次**，单次生成耗时 **`4.55 µs`**，平均键长 **`7.69 B`** | 数据库写入与同步包数量降至 **`1 / 5,168`** |
| **同一列表顶部连续头插 1,000 次** | `f64` 二分在 **第 53 次耗尽精度崩溃**；朴素小数头插键长线性膨胀 | 整数头步进：单次 **`1.22 µs`**，1,000 次后键长仅 **`7 B`** | 突破 53 次上限，键长保持对数级 |
| **双端离线在同一空隙并发插入 10,000 轮** | 无抖动 `fractional-indexing`：**`10,000 / 10,000`（100%）撞键** | 4 位 Base-62 后缀：**`0 / 10,000` 撞键**（理论碰撞率 $6.88 \times 10^{-8}$） | 消除离线同位插入键冲突 |
| **10,000 行大纲批量导入建键 (`n_between`)** | 逐行更新或全表事务重排 | 总耗时 **`15.27 ms`**（平均键长 **`7.60 B`**，最长 **`8 B`**） | 批量导入即获平衡短键 |

### 2. 可移动树拓扑结算：Op-Log / 朴素 LWW vs. `treeloom`

以下拓扑重算测试在树中同时注入了 **50 组并发互拖死循环、50 个父节点在途等待节点与 50 组已删目录离线新建子节点**：

| 测试场景 | 此前技术表现 | `treeloom` 实测数据 | 改进幅度 |
| :--- | :--- | :--- | :--- |
| **单节点累计移动 10,000 次后的同步状态体积** | Op-Log 需累积存储/传输 10,000 条历史移动记录 | 单个 `Position` 寄存器 JSON 恒定 **`169 B`** | 状态体积与历史移动次数 **`O(1)` 解耦** |
| **10,000 节点全树拓扑结算 (`TopologyIndex::rebuild`)** | 朴素 LWW：50 组环全部断链消失、50 条新笔记被废纸篓吞没 | 中位数 **`1.51 ms`**（最小 `1.44 ms`），50 环破除、50 处祖先复活全部精准还原 | 毫秒级无损收敛 |
| **50,000 节点全树拓扑结算** | — | 中位数 **`10.42 ms`**（最小 `8.71 ms`） | 五万行大纲保持即时结算 |
| **247,001 节点全量拓扑结算 / 桌面单步移动** | — | 全量重算中位数 **`113.05 ms`**；桌面 `super_outline` 单步 `move_down` 引擎耗时 **`18.1 ms`** | 24.7 万行单文件支持无环同步与流畅拖拽 |

---

## 独立开源与下篇预告

[`treeloom`](https://crates.io/crates/treeloom) 与 [`midrank`](https://crates.io/crates/midrank) 已作为零业务耦合的独立 Rust 库发布至 `crates.io`（`MIT OR Apache-2.0` 双许可，原生支持 `wasm32-unknown-unknown`）。你也可以直接在[官网首页的浏览器交互沙盒](/zh-cn/#sandbox)中敲击 `Tab` 与快捷键上下移动子树，体验这套引擎在本地内存与 OPFS 上的实际手感。

下一篇（系列二），我们将进入渲染层，拆解 **Flowie 如何绕过浏览器 DOM，利用 GPUI 在 24.7 万行展开的大纲上把每帧绘制稳定压在 `2.6–5.2 ms` 以内**。
