<h1 align="center">
  <img src="../../resources/build/icon.png" alt="Artoria" width="68" valign="middle" /> Artoria
</h1>

<p align="center">
  <strong>面向多智能体协同的科研与工程桌面工作台</strong><br />
  你只需与唯一的前台主控对话，科研舱、工程舱与自定义团队中的多个后台 AI（Antigravity / Gemini、Claude Code、Codex 等）自动各司其职、并行协作并主动汇报。
</p>

<p align="center">
  <img src="https://img.shields.io/badge/license-MIT-b69cff?style=flat" alt="许可证: MIT" />
  <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-78d6a6?style=flat" alt="支持平台" />
  <img src="https://img.shields.io/badge/fork%20of-stablyai%2Forca-f2d29b?style=flat" alt="Fork 自 stablyai/orca" />
</p>

<p align="center">
  <sub><a href="../../README.md">English</a> · <strong>简体中文</strong></sub>
</p>

---

## 核心特性

### 1. 三舱多智能体分工工作台（`科研` · `工程` · `自定义`）
- **唯一前台主控**：全程只与一位主控沟通，由主控拆解需求、编写零歧义 Spec、真实拉起不同后台 AI 子会话执行任务，再把指标与改动翻译成清晰自然的人话汇报给你。
- **科研舱（Research Bay）**：内置前沿文献调研、创新假设构思、Fail-Fast 核心实验代码、论文级图表美化、跑卡前独立防埋坑审计完整分工链。
- **工程舱（Engineering Bay）**：支持前端动效样板间先预览选型再编码、全栈工程代码实现（Claude Code）与独立回归审查。
- **自定义舱（Custom Bay）**：顶栏 `科研 ｜ 工程 ｜ 自定义 ▾` 一等公民入口，支持最多 24 个自定义多 AI 团队、侧边栏项目归类、修改分工即时热更新生效与后台定时巡检看门狗。

### 2. 双模式自定义团队工坊 + 值班台「✨ AI 调分工」
- **✨ AI 对话共建**：直接用大白话说出需求（例如*“帮我搭一个专门做分子生物学科研的团队，要能查文献、写生信分析脚本、画 Nature 风格配图、还要有只读统计审稿员”*），左侧多轮对齐、右侧实时呈现团队蓝图与高亮 Diff，确认后一键生成并启用。
- **🛠️ 手动编排工坊**：支持空白创建或从科研/工程舱复制模板起步，自由设定每个成员的 Agent、子模型、思考深度、Ultracode、权限范围与兜底模型，每张卡片附带 **「✨ AI 补全路由与说明」** 一键润色触发条件与角色指令。
- **右侧值班台 & 设置页「✨ AI 调分工」**：在任意舱室里用一句话增删改分工 → 展开紧凑 **Diff 预览卡**（绿标新增 / 金标修改 / 红标删除）→ 确认落库即时热更新，并支持 Toast **一键撤销**。

### 3. 5 层零工具安全沙箱（AI 调分工绝不触碰代码与系统）
为了确保与 AI 交互设计分工时绝不误改项目代码或破坏 App 稳定性，编排助手经过 5 层硬隔离：
1. **私有临时空目录**：子进程仅运行在 `tmpdir/artoria-agent-mode-architect`，并强制校验符号链接与目录归属，对项目代码完全不可见。
2. **CLI 级零工具沙箱（`toolFree: true`）**：白名单仅允许已验证的 `Antigravity` 与 `Claude`，彻底禁用一切文件读写、Shell 命令、MCP、Hooks 与网络工具。
3. **严格 Zod JSON 白名单校验**：锁死内置模式 ID 不可覆盖或删除、校验 Agent 与字段长度上限、并经 `sanitizeAgentModesSettings()` 清洗。
4. **先预览 Diff、人工确认落库 + 快照一键撤销**：后端从不直接写配置，必须用户点击确认才生效。
5. **45 秒超时 + 随时取消 + 异常熔断**：模型超时或返回乱码时仅温和提示重试，绝不污染现有配置。

### 4. 多账号配额自动调度 + 灵动视觉交互
- **多账号余量自动分流**：开启自动调度后，并行启动聊天或后台 Worker 时自动选择剩余配额最充足的已登录账号。
- **动态桌宠 v2**：24fps VP9-alpha 透明通道 Q 版 Artoria 桌宠，支持拖拽速度倾角弹簧、落地 Q 弹反馈、团队状态感知与点击气泡互动。
- **星穹动态值班台**：24fps Live2D 风格值班立绘循环、柔光极光、星轨罗盘、鼠标 3D 视差倾斜与后台协作实况监控。

---

## 快速开始

### 直接安装
前往 [Releases](https://github.com/ZhengGao-30/Artoria/releases) 下载最新 Windows 一键安装包（`artoria-windows-setup.exe`）。

### 从源码构建

**环境要求**：Node.js 22+、`pnpm` 10+，以及本地已登录的智能体 CLI（如 `claude`、`agy` / Antigravity、`codex`、`gemini` 等）。

```bash
# 1. 安装依赖
pnpm install

# 2. 启动开发模式
pnpm run dev

# 3. 运行智能体模式核心单元测试
pnpm exec vitest run --config config/vitest.config.ts src/shared/agent-modes/

# 4. 构建 Electron 生产包
pnpm run build:electron-vite

# 5. 打包 Windows 安装包
pnpm run verify:built-skills-cli
pnpm run build:web-from-renderer
pnpm run ensure:electron-runtime
pnpm exec electron-builder --config config/electron-builder.config.cjs --win
```

---

## 上游致谢与开源协议

**Artoria** 基于 Lovecast Inc. 开源的 **[Orca](https://github.com/stablyai/orca)** 二次开发，遵循 **MIT License** 开源协议，完整版权与许可声明见 [LICENSE](../../LICENSE)。
