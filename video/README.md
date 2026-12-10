# Flowie 宣传视频项目

在 16:9 Studio 舞台壳（`1440×810`）中嵌入真实的 Flowie 网页版（`web/dist`），按 5 幕分镜脚本自动操作、推镜与模拟光标，输出中英文双语 `flowie-promo.mp4`。

## 前置条件

- Node 20+、`ffmpeg` 在 `PATH` 中
- 主仓已构建网页版 `$FLOWIE_REPO/web/dist` 并安装 `$FLOWIE_REPO/web/node_modules`（Playwright 从这里加载）
- 环境变量 `FLOWIE_REPO` 指向主仓根目录（不在脚本里写死路径）

## 使用

```bash
cd video
export FLOWIE_REPO=/path/to/flowie

npm run scenes                  # 列出 5 幕分镜
npm run record:zh               # 录制中文完整版 -> out/zh-CN/flowie-promo.mp4
npm run record:en               # 录制英文完整版 -> out/en/flowie-promo.mp4
npm run record:hero:zh          # 仅录制 Act 1 首屏一镜到底（中文）
npm run record:hero:en          # 仅录制 Act 1 首屏一镜到底（英文）
npm run record:all              # 同时录制中英文完整版
```

`out/` 已在 `.gitignore` 中，成品视频不提交。

## 目录

```
video/
├── project.config.mjs          画幅（1440×810）、应用窗口、打字节奏、语言、crf
├── assets/
│   └── retention-curve.svg     演示用原生矢量 SVG 图表
├── locales/
│   ├── zh-CN.json              中文示例大纲、输入词、章节眉标、字幕、结尾卡片
│   └── en.json                 英文对应配置
└── src/
    ├── cli.mjs                 命令行入口（--locale / --scenes / --theme / --out / --list）
    ├── server.mjs              同源静态服务（web/dist + /__stage__.html）
    ├── stage-html.mjs          16:9 舞台壳、顶部叙事栏与进度条、镜头缩放、模拟光标、按键胶囊、结尾卡
    ├── stage.mjs               导演 API（focus / caretBox / cursor / camera / press / paste / theme）
    ├── encode.mjs              ffmpeg 转码（libx264 / yuv420p / faststart）
    └── scenes/
        ├── index.mjs           5 幕顺序
        ├── 01-hero-oneshot.mjs 首屏一镜到底：标题/待办/光标展开标记/七色/LaTeX 容错/引用/代码卡片/SVG/query/Live Mirror/F2 全局改标签
        ├── 02-structure-zoom.mjs 大纲侧栏 ⌘\、层级折叠 ⌃1/⌃0、无限缩放 ⌘]/⌘[
        ├── 03-links-search.mjs   双链 [[、悬停预览、反向链接、⌘F 结构化搜索
        ├── 04-keyboard-flow.mjs  ⌘K 快速跳转、⌘⇧K 命令面板
        └── 05-themes-outro.mjs   ⌘, 12 套主题墙切换深色 + 深色侧栏定格 + 生态收尾卡
```
