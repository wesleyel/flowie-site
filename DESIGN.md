# Flowie 官网 UI 规范

适用范围：本仓库（Astro 5 + Starlight，纯 CSS，无 Tailwind / 组件库）。营销页样式在 `src/styles/marketing.css`，文档样式在 `src/styles/starlight-custom.css`，页面在 `src/components/views/*.astro`，布局在 `src/layouts/MarketingLayout.astro`。中英双语（`html[lang="zh-CN"]`），明暗双主题（`prefers-color-scheme` + `data-theme`）。

来源：<https://ui.im0o.top/llms.txt> 的 `foundation`、`anti-slop`、`usage`、`craft` 四条轨道。每条规则都可在代码或浏览器中直接判定；"检查"一栏给出 grep 或观察方法。

品牌基调：水墨 · 石青，暖纸底色 + 单一青色强调，低密度、克制动效。

## 0. Token 基线（已落地，不得绕开）

| 项 | 取值 | 检查 |
| --- | --- | --- |
| 间距 | `--space-1..10` = 4/8/12/16/24/32/48/64/96/128 | 新增 padding/margin/gap 只用 `var(--space-*)`，或 4 的倍数 |
| 圆角 | `--radius-sm/md/lg/xl/pill` = 8/12/20/28/999 | 不新增散落的 `border-radius: Npx` |
| 颜色 | 只用 `--bg --bg-subtle --surface --text --text-2 --text-3 --hairline* --brand*` 与状态色 | 组件规则内不出现裸 `#hex`（token 定义块与设备外壳除外） |
| 字体 | `--font-sans` / `--font-display` / `--font-mono` 三个 | 不引入第四个 `font-family` |
| 容器 | `--max-width: 1200px`，正文 `--max-width-text: 680px` | 导航、Hero、正文、页脚共用 `.container` |
| 控件高度 | 按钮 44px，小按钮 34px | 不新增其他按钮高度 |

## 1. 基础规范（foundation，必守）

### 间距与层级
1. 容器内边距大于内部子项间距；不同语义组之间留白约为组内间距的 3 倍（如组内 `--space-2`，组间 `--space-6`）。检查：卡片 `padding` ≥ 其 `gap`。
2. 同级列表项用间距或 hover 浅底区分，不画分割线；只在跨语义的大区块之间用一条 `1px var(--hairline)`。检查：同一列表内无 `border-bottom` 逐项重复。
3. 不嵌套卡片。内层区域用 `--bg-subtle` 面差 + `1px var(--hairline)`，不使用实色重边框。检查：`.card` 内不再出现带边框、带圆角的 `.card`。
4. 嵌套圆角同心：内圆角 = 外圆角 − 内边距（`--radius-lg` 20px 外框、内边距 16px → 内层 4px，内边距 ≥ 20px 时内层取 `--radius-sm` 且不为负）。
5. 含 `position: absolute` 角标的卡片声明 `isolation: isolate`，防止盖过 sticky 顶栏（`.nav` z-index 20）。
6. z-index 只用固定梯度：base 0 / sticky 20 / dropdown 30 / modal 40 / toast 50，不写 9999。

### 排版
7. 字号收敛为三级明度（`--text` / `--text-2` / `--text-3`）与有限字阶；大标题负字距（`.display-*` 已有），全大写小标签正字距 `.06em`。**中文页（`html[lang="zh-CN"]`）字距一律 0，不转大写**（现有 `.eyebrow`、`.display-*` 已按此处理，新增同类类名必须同样加覆盖）。
8. 动态或纵向对齐的数字（版本号、日期、下载量、星标数、基准数据）加 `font-variant-numeric: tabular-nums`。
9. 正文行宽 ≤ 62–75ch（营销长文走 `--max-width-text`）。
10. 同行混排大小字号（标题 + 元信息、数字 + 单位）用 `align-items: baseline`。
11. 标题使用 `text-wrap: balance`（`h1–h3` 已全局设置），长段落用 `text-wrap: pretty`。
12. 字号、按钮、行高用 `rem` / `px` 均可，但容器用 `min-height` 而非写死 `height` + `overflow: hidden`，保证 200% 文字放大不截断。按钮的固定 `--button-height` 允许，内部文字不得被裁。

### 溢出与对齐
13. 所有 flex / grid 子项含文本时设置 `min-width: 0`；截断场景才加 `overflow: hidden; text-overflow: ellipsis`。检查：窄至 320px 无横向滚动条（`body` 的 `overflow-x: hidden` 不能用来掩盖）。
14. 并排卡片的标题、描述、操作行同行对齐：优先 `subgrid` 或 `grid-template-rows: subgrid`，不写死卡片高度。
15. 导航栏背景可通栏，Logo、链接、主按钮与正文共用同一 `.container` 边距。检查：滚动到任意页，导航 Logo 左缘 = 正文左缘。
16. 图片、视频、截图、动图必须带 `width`/`height` 或 `aspect-ratio`，防止 CLS。设备外壳与演示动图的容器预留固定比例。
17. 根节点：`html` 设背景色与 `color-scheme: light dark`（已有），保证橡皮筋回弹不露白。

### 控件与状态
18. 同一卡片、弹窗或工具栏仅 1 个 Primary 按钮；其余 Secondary / Ghost。
19. 图标按钮视觉 16–20px，热区用 `::after` 扩到触屏 ≥ 44px、桌面 ≥ 32px。
20. 只有真正可点击的元素带 `:hover` 与 `cursor: pointer`；静态卡片不加 hover 变化。
21. hover 不推挤邻项：不在 hover 改 `font-weight`、`margin`、`border-width`；选中加粗需预留宽度或用 `::after` 占位。
22. 交互控件（按钮、标签页、可点行）`user-select: none`；正文、编号、日志保持可选。
23. 状态不只靠颜色：成功 / 警告 / 错误同时有图标或文字（`added` / `fixed` 标签含文案）。
24. 只对异常项用警示色；正常项用中性色。
25. 表单：字段名用 `<label>`，不把字段名只写在 `placeholder`；失焦后才校验，修正后输入时立刻清错；报错保留已填内容并写明原因与重试方式。
26. 下拉、抽屉、弹层内部列表加 `overscroll-behavior: contain`。
27. 弹窗打开锁定背景焦点，关闭后焦点回到触发按钮。
28. 所有页面保留键盘跳转链接与语义地标（`header / nav / main / footer`）。
29. 筛选、排序、标签页状态写入 URL（`?tag=`、`#hash`），刷新与后退不丢状态。检查：博客标签、Changelog 版本锚点复制链接后可复现。

### 色彩与可访问性
30. 对比度：正文 ≥ 4.5:1，大字与控件边框 ≥ 3:1（WCAG 2.1 AA）。当前实测（见 §6）有一项不达标。
31. 暗色模式用更浅的底色逐级抬升层级，加 `1px` 细边与顶边微亮，不依赖黑色阴影（`--surface` > `--bg` > `--bg-subtle` 的亮度顺序在两主题都保持）。
32. 深色声明 `color-scheme`，原生滚动条与表单控件跟随主题（已有 `color-scheme: light dark`）。
33. 毛玻璃（`backdrop-filter`）元素的任一祖先不得 `opacity < 1`，淡入改用背景色透明度。仅 `.nav` 允许使用，且全页只保留这一个。
34. 主题切换整屏同步：切换瞬间临时 `transition: none`，或使用 View Transitions，不产生半明半暗帧。
35. `prefers-reduced-motion: reduce`：位移、缩放、弹跳改为原地淡入；加载旋转与进度条继续。禁止用 `* { transition: none !important }` 一刀切（现状见 §6）。
36. 多语言：宽度用 `min-width` 与逻辑属性（`margin-inline`、`padding-inline`、`inset-inline`），不写死中英文按钮宽度；中文长度约英文 0.6 倍，德 / 俄等长词可撑开不截断。
37. 性能：长列表（Changelog、博客索引）不挂载上千节点；hover 里不读 `offsetHeight` 等同步布局接口；批量测量先读后写。

## 2. 去 AI 味（anti-slop，必守）

1. **按钮轻重按对齐边排序**
   - 左对齐（Hero、表单）：主按钮贴左缘，左重右轻。
   - 右对齐（弹窗、卡片底栏）：主按钮贴右缘，左轻右重。
   - 竖排堆叠：上重下轻。
   - 全站统一，不混排。检查：Hero 的 `下载` 在左、次要链接在右。
2. **不用左侧单边彩色竖线**：提示块、卡片分区、列表 hover / active 禁用 `border-left: 3px solid var(--brand)`，改用全周 `1px var(--hairline)` + 面差 + 文字明度；选中态用 `border-radius: 8px` 柔底（`color-mix(in oklab, var(--text) 7%, transparent)`）。例外：`blockquote` 与代码 diff。检查：`grep -nE "border-left: *[2-9]px" src/styles/*.css` 应为空（现状见 §6）。
3. **UI 文案两步法**
   - 删套话：不用「赋能」「无缝」「开启……之旅」「值得注意的是」，不用装饰 emoji、感叹号、卖萌口语、三段式凑数标题。
   - 收束：标题、按钮、标签、单句提示、空态标题末尾不加中文句号（两句及以上正文保留）；按钮写「动词 + 对象」，避免「确定」「提交」；错误写「原因 + 下一步」；placeholder 给格式示例，不重复 label。
   - 检查：`grep -nE "[！!]{1}|✨|🎉|🚀" src/components src/pages` 逐条人工复核。
4. **其他去模板感**：不用渐变文字、紫蓝渐变光斑、悬浮发光；同屏最多 1 个高对比色块；阴影不超过两层且仅用于浮层。

## 3. 组件用法（usage，选型表）

| 场景 | 选这个 | 不选这个 | 本站对应 |
| --- | --- | --- | --- |
| 只读短说明（hover / focus） | Tooltip | 含按钮、链接、输入时改 Popover（点击触发） | 图标按钮 `title` 仅作 Tooltip，不放链接 |
| 破坏性确认、简短决策 | 居中 Modal | — | 官网基本不用，需要时用原生 `<dialog>` |
| 详情、属性查看、移动端长面板 | 贴边 Drawer | Modal | 移动端导航 |
| 2–5 个短互斥选项（语言、平台、周期） | Segmented Control | 超过 5 个或页面主导航用底线 Tabs | 下载页平台切换用 Segmented |
| 页面主视图切换 | Tabs（底线） | Segmented | 文档页签、基准图表切换 |
| 立即生效的偏好 | Switch | 需保存的表单项用 Checkbox | 主题切换 |
| 操作回执 | Toast（自动消失，3–5s） | 他人推送 / 错过会漏事用 Notification（驻留） | 复制成功回执用 Toast，`role="status"` |
| 等待 0.3–3s 局部动作 | 按钮内 Spinner | — | 复制、提交按钮 |
| 结构已知的区块加载 | 等高 Skeleton | Spinner | GitHub 星标 / 讨论区加载 |
| 超 3s 可量化任务 | Progress | — | 下载 / 同步进度 |
| 空状态 | 整页：线框预览；区块：图标 + 一句引导；小卡片：单行 | 一套模板通吃 | 讨论区、搜索无结果 |
| 小标签 | Badge（只读状态 / 计数）、Chip（可切换筛选）、Tag（可移除分类）、Pill（高强调入口） | 混用 | Changelog `Added/Fixed` 为 Badge，不带 hover；博客标签筛选为 Chip |
| 吸顶 | 区块内 `sticky` | 全站常驻才用 `fixed` | `.nav` 与 Changelog 侧栏 `.cl-rail` 都是 sticky |
| 溢出截断 | 句子 / 标题：尾部；文件名 / 版本：中部；路径：头部 | 一律尾部 | 下载文件名、命令路径用中部 / 头部截断 |
| 翻页 | 需要跳页和分享：分页；连续浏览不推页脚：加载更多；无终点信息流：无限滚动 | — | 博客索引 ≤ 20 篇不分页，之后用分页 |
| 窄屏宽表 | 数字对比：冻结首列横滚；逐条阅读：转卡片；主次分明：隐藏次列 | — | 基准表、功能对比表用冻结首列 |
| 主导航 | 桌面 3–5 个平级入口放顶栏；≥ 6 个或分组用侧栏；移动 3–5 个放底栏 | — | 营销站顶栏；文档站侧栏（Starlight） |
| 列表详情 | 连续处理：左右分栏；偶尔看：抽屉；复杂或要分享：整页 | — | Changelog、博客均整页 |
| 区域区分 | 大块用底色；并排卡片与控件用 `1px` 细边；阴影只给浮层 | 静态卡片加阴影 | `--shadow-md` 仅用于下拉、弹层与设备外壳 |
| 表单 | 选项少且独立：单页；后项依赖前项或很长：多步 | — | 反馈 / 订阅单页 |
| 页面转场 | 同级换视图：Context；列表进详情：Drill；卡片展开铺满：Continuity | — | 跨页用零 JS View Transitions（见 §4） |

## 4. 细节打磨（craft，按技术栈挑选）

选入标准：纯 CSS / 原生能力可实现，Astro 静态站无需引入动效库。

| # | 规则 | 参数 / 做法 | 检查 |
| --- | --- | --- | --- |
| C1 | 行高与均衡折行 | 正文 `1.6`、标题 `1.04–1.2`；标题 `text-wrap: balance` | 中英标题折行无孤字 |
| C2 | 双层阴影 | 浮层用 近景 + 远景 两层（`--shadow-md`）；不用单层大糊影 | 全站只有 `--shadow-sm/md/device` |
| C3 | 非对称缓动 | 进场 200–250ms `cubic-bezier(.2,.8,.2,1)`，退场 ≈150ms `ease-in` | 无 `transition: all`，无线性缓动做位移 |
| C4 | 可打断动效 | 悬停与展开用 CSS `transition`，不用必须播完的 keyframes | 快速移入移出不卡顿或跳帧 |
| C5 | 按压反馈 | 按钮 `:active { transform: scale(.97) }`（仅有位移的按钮） | 触控设备可见 |
| C6 | 悬停延时 | 首次悬停预览 ≥ 145ms；浮层 mouseleave 宽限 80–100ms | 掠过不触发 |
| C7 | 按钮光学内边距 | 带图标按钮：图标侧 padding 比文字侧小 2–4px | 图标与文字视觉居中 |
| C8 | 图标光学居中 | 三角、箭头等不对称图标按视觉重心偏移 1–2px | 放大 400% 目视居中 |
| C9 | 带色调中性灰 | 中性色向品牌色相偏移（本站 `#1f2328`、`#f8f6f1` 已偏暖），不用纯 `#000` / `#fff` 文字底色 | `grep -nE "#(000|fff)\b"` 只允许出现在 `--on-brand` 与阴影 |
| C10 | OKLCH / `color-mix` | 派生 hover、选中色用 `color-mix(in oklab, …)`，不手算十六进制 | 新增色不写新 hex |
| C11 | 容器查询 | 卡片网格按所在容器宽度自适应：`container-type: inline-size` + `@container` | 同卡片在窄栏与宽栏都不溢出 |
| C12 | 边缘渐隐 | 横向滚动区（导航链接、宽表）两端 `mask-image` 渐隐，暗示可滚动 | 窄屏 `.nav-links` 可见渐隐 |
| C13 | 滚动入场 | 仅用 `animation-timeline: view()`，并包在 `@supports` 与 `prefers-reduced-motion: no-preference` 内 | 不支持的浏览器直接显示 |
| C14 | 零 JS 跨页转场 | `@view-transition { navigation: auto }` 做整页淡变 ≤ 200ms | 切换页面不闪白 |
| C15 | 相对时间 | 博客、Changelog 日期显示绝对日期；若用相对时间，悬停给出绝对值（`<time datetime title>`） | `time` 元素带 `datetime` |
| C16 | 面包屑与当前页 | 当前页 `aria-current="page"`，不做链接 | 文档页顶部 |
| C17 | 标签折叠 | 博客标签超过 4 个折叠为 `+N` | 窄屏不换成三行 |
| C18 | 渐进披露限两层 | 高频内容放主界面，次级放一层折叠；不做第三层 | FAQ、安装步骤最多两层 |
| C19 | 动作外露 | 高频 1–2 个动作直接显示；次级菜单项用动宾短语 | 下载页主按钮直达 |
| C20 | 图片渐进载入 | 首屏图片 `fetchpriority="high"`，其余 `loading="lazy"` + `decoding="async"` | `img` 均声明 |
| C21 | 暗色层级 | 见 §1.31 | 两主题截图对照 |
| C22 | 悬停预览 | 需要时用原生 `popover="hint"` + `interestfor`，不写 JS 定时器 | 仅在支持的浏览器启用，其他回退为点击 |

不选（原因）：拖拽、乐观更新、画布缩放、输入框历史、虚拟滚动（官网为静态展示，无此交互）；Number Ticker、Book-Flip、Lasso 等装饰性动效（违背"低密度、克制"基调）。

## 5. 可选灵感参考（最多 3 条）

- `scroll-stacked-cards`：功能亮点区的滚动叠层，仅桌面启用。
- `shared-element-continuity`：下载页平台卡 → 详情的连续转场。
- `live-activity`：仅作"同步进度"演示素材的灵感，不进入实现。

## 6. 现状对照

| 规则 | 结论 |
| --- | --- |
| §2.2 左侧竖线 | `marketing.css` 中两处 `border-left: 3px solid var(--brand)` 都是 Markdown `blockquote`（`.disc-markdown`、`.blog-prose`），属于规则允许的例外，保留 |
| §1.30 对比度 | 已修复：`--text-3` 浅色 `#656c75`（在 `--bg` 上 4.92:1，在 `--bg-subtle` 上 4.58:1），深色 `#8c939e`（在 `--bg` 上 5.62:1，在 `--surface` 上 5.02:1） |
| §1.35 减弱动画 | 站点目前只有颜色类 `transition`，没有位移、缩放或 `animation`，现有写法不会伤害用户。新增位移或 `animation` 时必须改为淡入降级，不再沿用 `*` 一刀切 |
| §1.13 溢出 | `body { overflow-x: hidden }` 保留；每次改版需在 320px 临时去掉它，确认无元素溢出 |

## 7. 验收流程（每次改页面后）

1. 浏览器视口 1440 / 768 / 390px 各看一遍，无横向滚动条，无文字被裁。
2. 浅色与深色各一次，切换瞬间无半明半暗帧。
3. 中文与英文各一次：字距、大写、折行、按钮宽度。
4. 仅用键盘 Tab 走完整页：焦点环可见、顺序合理、有跳转链接。
5. 开启「减少动态效果」：位移与缩放变淡入。
6. 页面缩放到 200%：无截断、无重叠。
7. 运行 `npm run build`（含 `check-links.mjs`）通过。
8. 用 `ui-audit`（骨架 x-ray + 眯眼模糊）看整页焦点：主操作应是最显眼的唯一高对比元素。
