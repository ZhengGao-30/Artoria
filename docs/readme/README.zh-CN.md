<p align="center">
  <img src="../assets/artoria/hero-banner.svg" alt="Artoria — 面向多智能体协同的科研与工程桌面工作台" width="100%" />
</p>

<p align="center">
  <a href="https://github.com/ZhengGao-30/Artoria/releases/latest"><img src="https://img.shields.io/github/v/release/ZhengGao-30/Artoria?style=for-the-badge&color=b69cff&labelColor=161224&label=RELEASE" alt="最新版本" /></a>
  <a href="https://github.com/ZhengGao-30/Artoria/releases/latest/download/artoria-windows-setup.exe"><img src="https://img.shields.io/badge/Windows_x64-下载一键安装包-f2d29b?style=for-the-badge&labelColor=161224&logo=windows11&logoColor=f2d29b" alt="下载 Windows 安装包" /></a>
  <a href="https://github.com/ZhengGao-30/Artoria/blob/main/LICENSE"><img src="https://img.shields.io/badge/License-MIT-78d6a6?style=for-the-badge&labelColor=161224" alt="MIT 开源协议" /></a>
  <a href="https://github.com/stablyai/orca"><img src="https://img.shields.io/badge/Fork_of-stablyai%2Forca-d5bdff?style=for-the-badge&labelColor=161224" alt="Fork 自 stablyai/orca" /></a>
</p>

<p align="center">
  <a href="../../README.md"><strong>English</strong></a> &nbsp;·&nbsp; <strong>简体中文</strong> &nbsp;·&nbsp; <a href="https://github.com/ZhengGao-30/Artoria/releases/latest/download/artoria-windows-setup.exe"><strong>⬇ 下载 Windows 安装包 (.exe)</strong></a> &nbsp;·&nbsp; <a href="https://zhenggao-30.github.io/Artoria/"><strong>🌐 官方发布网站</strong></a>
</p>

<br />

<p align="center">
  <img src="../assets/artoria/hero-showcase.png" alt="Artoria 桌面工作台全貌 — 科研/工程/自定义三舱、多 AI 并行协作、动态桌宠 v2 与星穹值班台" width="100%" />
</p>

<p align="center">
  <em>你只需与唯一的前台总控对话，科研舱、工程舱与自定义舱中的多个后台 AI（Antigravity / Gemini、Claude Code、Codex 等）自动按协议分工并行执行、多账号按余量分流，并按周期自动巡检汇报。</em>
</p>

---

## 🆕 v0.2.0 新功能

- **Artoria 远程**：手机或平板浏览器扫码就能打开你的工作台，不用装 App。可以走局域网、Tailscale 或自己的域名，也可以通过 Cloudflare 快速隧道在任何地方连接。链接只能用一次并且会过期，所有已连接设备都能看到，也能随时撤销。拿到有效链接的人可以控制你的电脑，请像密码一样保管。
- **真正的多账号并发**：同时启动的助手会分到不同的已保存账号；恢复会话或重启 Artoria 之后，仍然留在原来的账号上。额度用完的账号会被跳过，直到重置。
- **所有额度一眼看全**：刷新一次就能读取全部账号，值班台会显示每位助手正在用哪个账号、哪个具体模型。

---

## ✨ 核心亮点实景演示

<table>
<tr>
<td width="44%" valign="middle">

### 1. 三舱切换 + 双模式自定义团队工坊

顶栏原生支持 **科研 ｜ 工程 ｜ 自定义 ▾** 一键切舱（最多支持 **24** 个自定义多 AI 团队）：

- **✨ AI 对话共建**：直接用大白话说需求（如*“建一个专门做分子生物学科研的团队”*），左侧多轮追问对齐，右侧实时生成团队蓝图并高亮 Diff 变动，确认即一键启用；
- **🛠️ 手动编排工坊**：支持空白创建或从科研/工程模板复制起步，自由设定模型、思考深度、Ultracode、权限范围，并支持单卡 **「✨ AI 补全路由与说明」**。

</td>
<td width="56%" valign="middle">
  <img src="../assets/artoria/gif-custom-bay-architect.gif" alt="Artoria 双模式自定义团队工坊实机演示" width="100%" />
</td>
</tr>
<tr>
<td width="56%" valign="middle">
  <img src="../assets/artoria/gif-duty-desk-ai.gif" alt="Artoria 值班台 AI 调分工实机演示" width="100%" />
</td>
<td width="44%" valign="middle">

### 2. 右侧值班台「✨ AI 调分工」：一句话改团队，先审 Diff 再落盘

手动填写「何时路由」「角色说明」太繁琐？在任意舱室的右侧值班台或设置页：

- 一句话提出新增/修改/删除分工需求；
- 先展示紧凑 **`+ 新增` / `~ 修改` / `- 删除`** Diff 预览卡，可展开细看 AI 自动补全的触发条件与角色指令；
- 点击 **确认应用** 后通过 SHA-256 哈希实时热更新至当前聊天，并弹 Toast 支持 **精确快照一键撤销**。

</td>
</tr>
</table>

---

## 🌟 动态星穹值班台 & 24fps 动态桌宠 v2

<p align="center">
  <img src="../assets/artoria/gif-duty-desk-domes.gif" alt="Artoria 动态星穹值班台 — 5 位智能体 Live2D 风格动态穹顶" width="100%" />
</p>

<p align="center">
  <strong>Live2D 风格星穹值班台</strong> — 5 位核心智能体（Artoria、Gemini、Claude、Grok、Kimi）真实 24fps 动态立绘循环，融合鼠标 3D 视差倾斜、紫金极光、星轨罗盘与实时工作状态雷达脉冲。
</p>

<br />

<p align="center">
  <img src="../assets/artoria/gif-desk-pet-v2.gif" alt="Artoria 动态桌宠 v2 — 24fps VP9 透明通道逐帧动作" width="100%" />
</p>

<p align="center">
  <strong>告别“静态贴纸”的桌宠 v2</strong> — 内置 13 套真实 24fps VP9 透明通道 Q 版动作（待机呼吸、点击招手、指挥后台协作、任务完工欢呼、连点鼓腮、打盹等），配合拖拽速度倾角弹簧与落地 Q 弹物理引擎。
</p>

---

## 🔒 多 AI 编排架构 & 5 层零工具安全沙箱

AI 辅助建队与调分工在物理层面与项目代码完全隔离——**只能生成分工配置 JSON，绝不碰项目文件、绝不执行 Shell 命令、绝不搞崩 App**：

<p align="center">
  <img src="../assets/artoria/architecture-sandbox.svg" alt="Artoria 多智能体协同与 5 层零工具安全沙箱架构图" width="100%" />
</p>

| 能力维度           | 传统单 AI 聊天窗口           | Artoria 多智能体工作台                                                                     |
| ------------------ | ---------------------------- | ------------------------------------------------------------------------------------------ |
| **多 AI 分工协作** | 手动在不同工具间来回复制粘贴 | 唯一前台总控写 Spec、自动派发多个独立后台 AI 子会话并翻译汇报                              |
| **角色与权限隔离** | 单模型混做调研/写码/审稿     | 每个分工独立配置子模型、思考深度、Ultracode 与 `只读`/`画图预览`/`改代码` 围栏             |
| **长任务进度监管** | 后台卡死无感知，全靠人盯     | 内置 **定时巡检看门狗** 按周期自动查岗纠偏 + `worker_done` 完工自动唤醒                    |
| **自定义团队编排** | 手写冗长系统提示词文件       | **✨ AI 对话共建** + **🛠️ 手动编排** + 值班台 **✨ AI 调分工**（5 层 `toolFree` 沙箱护航） |
| **多账号配额分流** | 撞限额后手动切号重登         | **多账号余量自动调度**，并行拉起多个 Worker 时自动挑选剩余配额最足的账号                   |

---

## 🚀 快速开始

### 方式一：直接下载 Windows 一键安装包（推荐）

1. 下载 **[artoria-windows-setup.exe（最新版，Windows x64）](https://github.com/ZhengGao-30/Artoria/releases/latest/download/artoria-windows-setup.exe)**。
2. 双击安装即可使用（兼容您本机已登录的 `claude`、`agy` / Antigravity、`codex`、`gemini` 等 CLI）。

### 方式二：从源码编译运行

**环境要求**：Node.js 22+、`pnpm` 10+。

```bash
git clone https://github.com/ZhengGao-30/Artoria.git
cd Artoria

# 安装依赖
pnpm install

# 启动开发环境
pnpm run dev

# 运行智能体模式与零工具沙箱核心单测
pnpm exec vitest run --config config/vitest.config.ts \
  src/shared/agent-modes/ \
  src/main/runtime/agent-session/launch/workspace-agent-mode-instructions.test.ts \
  src/main/text-generation/policies/source-control-read-only-policy.test.ts

# 构建 Electron 生产包与 Windows 安装包
pnpm run build:electron-vite
pnpm run verify:built-skills-cli
pnpm run build:web-from-renderer
pnpm run ensure:electron-runtime
pnpm exec electron-builder --config config/electron-builder.config.cjs --win
```

---

## 📜 上游致谢与开源协议

**Artoria** 基于 Lovecast Inc. 开源的 **[Orca](https://github.com/stablyai/orca)** 二次开发，遵循 **MIT License** 开源协议，完整版权与许可声明见 [LICENSE](../../LICENSE)。
