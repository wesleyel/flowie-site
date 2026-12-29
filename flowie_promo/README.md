# Flowie Promo Recorder (Modular Cross-Platform Edition)

## 目录结构

```text
flowie_promo/
├── run_promo.py                 # 命令行入口（支持 --acts 局部重录、--script 切换剧本）
├── preview.html                 # 交互式 30fps 预览页模板（嵌入 manifest.json 与快捷键徽标）
├── assets/
│   └── retention-curve.svg      # site_video 分镜演示用矢量 SVG 图表
├── promo/
│   ├── ipc.py                   # 跨平台 IPC 传输层（Win32 ctypes Named Pipe / Unix Socket）+ JSON-RPC
│   ├── db.py                    # en_db 预处理与 clean 空白库初始化
│   ├── shortcuts.py             # shot.shortcuts 注册表、命令匹配与操作 ID 绑定
│   ├── director.py              # 执行器核心：@shot 装饰器、上下文管理器、30fps 录帧引擎
│   ├── storyboard.py            # @storyboard.act 分镜注册表与 ShowContext
│   ├── runner.py                # 进程生命周期（ExitStack）+ manifest/ffconcat/preview 输出
│   └── scripts/
│       ├── launch_1_2.py        # 7 幕英文大纲宣传片分镜（en_db）
│       └── site_video.py        # 5 幕空白库一镜到底官网宣传片分镜（全部内容逐字手打）
└── tests/
    └── test_smoke.py            # 跨平台内存 MockTransport + Unix Socket 冒烟与单元测试
```

## 项目放置与编译

需要 **Python 3.10 或更高版本**。先运行 `python3 --version` 检查版本。如果默认解释器较旧，请将下文的 `python3` 换成已安装的新版本命令（如 `python3.12`）。

在 `flowie_promo/` 中运行以下命令。将 `--repo-root` 指向 Flowie 源码仓库，将 `--db` 指向准备好的英文大纲。

```bash
python3 run_promo.py --repo-root ../../flowie --db ../../demo-data/flowie.sqlite
```

最终会在 `flowie/target/promo-demo` 路径下产生录制的帧和预览，打开 `flowie/target/promo-demo/preview.html` 即可预览效果，同时生成了 `flowie/target/promo-demo/frames.ffconcat` 方便使用 FFmpeg 生成视频，脚本运行完后也会产生对应的、可直接粘贴使用的 FFmpeg 命令。

相对参数路径均以执行命令时的工作目录为准。录制程序优先使用 `--exe` 或 `FLOWIE_EXE`，否则依次查找 Flowie 仓库的 `target/release/` 和 `target/debug/`。视频帧、预览和录制用数据库都放在 Flowie 仓库的 `target/promo-demo/` 下。

## 准备数据库

默认七幕脚本每次录制都需要 `--db`，可传 SQLite 文件或包含 `flowie.sqlite` 的工作区目录。数据库不随项目分发。请在独立的 Flowie 工作区中导入约定的英文 Markdown，保留原有文章和章节层级，关闭 Flowie 后再录制。导入根节点可以改名，但 Home 下只能有一份同时包含 `Fast inverse square root` 和 `Quantum mechanics` 两篇直属文章的大纲。

请把源库放在录制输出目录之外。脚本只在副本中移除自带教程并按标题和层级定位节点。`--reuse-db` 仅复用同一路径的录制副本。在原路径重新导入 Markdown 后，第一次录制请省略此参数。官网剧本 `site_video` 使用空白库，不传 `--db`。

## 快速用法

以下命令在独立项目根目录 `flowie_promo/` 执行。

```bash
# 查看当前剧本注册的所有分镜
python3 run_promo.py --list-acts

# 全片录制（自动识别 Windows Named Pipe 或 macOS/Linux Unix Socket）
python3 run_promo.py --repo-root ../../flowie --db ../../demo-data

# 只演示大纲滚动、折叠和展开
python3 run_promo.py --repo-root ../../flowie --db ../../demo-data --acts scale

# 复用已预处理的数据库，只重录 math 和 themes 两幕（每次录制会重建 frames/）
python3 run_promo.py --repo-root ../../flowie --db ../../demo-data --reuse-db --acts math,themes

# 关闭自动快捷键浮窗（仅保留 manifest.json 与 preview.html 里的快捷键元数据）
python3 run_promo.py --repo-root ../../flowie --db ../../demo-data --no-shortcut-toast

# 调整快捷键浮窗的额外停留时长（默认 1000ms，设为 0 可取消额外停留）
python3 run_promo.py --repo-root ../../flowie --db ../../demo-data --shortcut-hold-ms 1200

# 切换自定义分镜脚本
python3 run_promo.py --repo-root ../../flowie --db ../../demo-data --script promo.scripts.my_new_demo:show

# 录制官网 5 幕空白库一镜到底英文版（site_video）
python3 run_promo.py --script promo.scripts.site_video:show --list-acts
python3 run_promo.py --repo-root ../../flowie --script promo.scripts.site_video:show

# 运行跨平台单元测试
python3 -m unittest discover -s tests -t . -v
```

## 快捷键绑定与扩展指南

- **初始化自动绑定**：`runner.launch_and_record()` 会在启动后调用 `director.load_shortcuts()` 拉取 `shot.shortcuts`，按 `ActionSpec.shortcut_id` 自动绑定常见操作（`palette_open -> "jump"`、`zoom -> "zoom-in"`、`fold -> "collapse"/"expand"`、`star -> "star"`、`sidebar -> "sidebar"`、`calendar_open -> "calendar"`、`complete -> "complete"`、`settings -> "settings"`、`type_search -> "find"`），`cmd_anim` 也会按 `(command_id, args)` 自动匹配快捷键；最终写入 `manifest.json` 的 `shortcuts` 与每帧的 `shortcut` 字段，并由 `preview.html` 展示。
- **应用内悬浮 Toast 显示（`shot.toast`）**：默认启用 `show_shortcut_toast=True` 且附带 `shortcut_hold_ms=1000`。凡是会弹出 `shot.toast` 浮窗的镜头（无论是绑定快捷键自动生成的 `"<快捷键> · <动作名>"`，还是手动传入的 `toast="Click"` 等自定义提示），都会自动在右下角展示浮窗并附加 `shortcut_hold_ms`（默认 `1s`）视觉停留帧（无额外录制耗时），镜头结束后自动清除；未绑定快捷键或显式抑制时不会触发浮窗与额外停留。
- **自定义或覆盖绑定**：可通过 `director.bind_shortcut(op_name, shortcut_id)` 重新绑定操作；在具体镜头或 `snap(...)` 调用时可传 `toast="自定义文案"` 显示任意提示、`toast=False` / `shortcut=""` 抑制单帧浮窗，或通过 `--no-shortcut-toast` / `--shortcut-hold-ms` 全局调整。
- **添加新动作方法**：在 `promo/director.py` 的 `Director` 类上加 `@shot(default_anim=..., default_hold=..., op=...)`，只需写核心 RPC 调用，自动获得分镜编号、`caption`、快捷键绑定、`anim`/`hold` 参数与 30fps 录帧。
- **添加成对弹窗动作**：参考 `Director.hover_link` / `Director.math_error_card`，用 `@contextmanager` 封装，在 `finally` 里自动关闭。
- **独立运行 `--acts`**：`math`、`links`、`search`、`themes` 等依赖幕内置了 `_ensure_today_focus()` 与 `_ensure_research_todo()` 前置准备（在完整顺序录制时为无帧开销的 no-op）。
