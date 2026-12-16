<h1 align="center">
  <img src="resources/build/icon.png" alt="Artoria" width="68" valign="middle" /> Artoria
</h1>

<p align="center">
  <strong>Multi-Agent Research &amp; Engineering Desktop Workbench</strong><br />
  Talk to one Front-Desk AI while specialized background agents (Antigravity / Gemini, Claude Code, Codex, and more) divide and execute real work across Research, Engineering, and Custom Bays.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/license-MIT-b69cff?style=flat" alt="License: MIT" />
  <img src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-78d6a6?style=flat" alt="Platforms: Windows, macOS, Linux" />
  <img src="https://img.shields.io/badge/fork%20of-stablyai%2Forca-f2d29b?style=flat" alt="Fork of stablyai/orca" />
</p>

<p align="center">
  <sub><strong>English</strong> · <a href="docs/readme/README.zh-CN.md">简体中文</a></sub>
</p>

---

## Highlights

### 1. Three-Bay Multi-Agent Workbench (`Research` · `Engineering` · `Custom`)
- **Single Front-Desk Coordinator**: You communicate with one lead model (default `Antigravity / Gemini`) that translates requirements, writes unambiguous Specs, delegates to specialist background workers, and reports concrete results back in clear natural language.
- **Research Bay (`科研舱`)**: Pre-configured division of labor for literature survey, novel hypothesis ideation, fail-fast experiment coding, publication-grade figures, and independent pre-GPU anti-trap audits.
- **Engineering Bay (`工程舱`)**: Front-desk coordination paired with interactive motion/style sampler previews before UI implementation, full-stack production coding (`Claude Code`), and independent diff review.
- **Custom Bay (`自定义舱`)**: First-class third bay in the top SkyBar (`科研 | 工程 | 自定义 ▾`) supporting up to 24 custom multi-agent teams with sidebar project binding, hot-reloaded routing protocols, and automatic supervisor check-in watchdogs.

### 2. Dual-Mode Custom Team Workshop & Inline Duty Desk AI Editor
- **Conversational Team Architect (`✨ AI 对话共建`)**: Describe the team you want in plain language (e.g., *"a molecular biology research team with literature synthesis, bioinformatics scripting, Nature-style plotting, and statistical audit"*) — chat on the left while a live formation blueprint updates on the right with highlighted diffs.
- **Manual Team Studio (`🛠️ 手动编排`)**: Start blank or clone from Research/Engineering templates, fine-tune every route's agent, sub-model, thinking effort, Ultracode toggle, permission scope, and fallback — plus one-click **`✨ AI 补全路由与说明`** to draft trigger conditions and instructions.
- **Inline Duty Desk `✨ AI 调分工`**: Edit or add specialist routes inside the right-sidebar Duty Desk or Settings with a single sentence, preview the structured diff (`+ Added` / `~ Modified` / `- Removed`), confirm to apply, and roll back anytime with 1-click Toast **Undo**.

### 3. 5-Layer Zero-Tool Sandbox for AI Formation Editing
AI-assisted team/route design is strictly isolated so it **only** generates `AgentModeProfile` configuration data and can never touch project source code, app internals, or shell commands:
1. **Isolated Private Temp Directory**: Subprocess executes strictly in `os.tmpdir()/artoria-agent-mode-architect` with symlink and ownership checks.
2. **CLI-Level `toolFree: true` Enforcement**: Allowlists only verified tool-free providers (`antigravity` and `claude`), disabling all file, shell, MCP, hook, and network tools.
3. **Strict Zod JSON Schema & Semantic Allowlist**: Rejects malformed payloads, locks built-in mode IDs (`research`, `engineering`), validates agents against selectable catalogs, and passes final output through `sanitizeAgentModesSettings()`.
4. **Human-in-the-Loop Diff Preview + Snapshot Undo**: Backend never mutates settings directly; every change requires explicit user confirmation and supports instant rollback.
5. **Timeout, Cancel & Fault Isolation**: 45-second hard cap with per-request cancellation and graceful inline error recovery.

### 4. Multi-Account Quota Auto-Dispatch & Expressive Astral UI
- **Quota-Aware Account Pool**: Automatically picks the saved account with the most remaining quota when launching parallel chats or background workers.
- **Live Desk Pet v2**: 24fps VP9-alpha transparent animated Artoria chibi companion with drag tilt spring physics, Q-bounce landing, multi-state team awareness, and interactive bubbles.
- **Dynamic Astral Duty Desk**: Live2D-style animated agent dome portraits with subtle/lively aurora, orbital astrolabe ring, pointer parallax tilt, and real-time worker activity telemetry.

---

## Quick Start

### Download Prebuilt Installer
Check the [Releases](https://github.com/ZhengGao-30/Artoria/releases) page for prebuilt Windows installers (`artoria-windows-setup.exe`).

### Build from Source

**Prerequisites**: Node.js 22+, `pnpm` 10+, and your preferred local agent CLIs (`claude`, `agy` / Antigravity, `codex`, `gemini`, etc.).

```bash
# 1. Install dependencies
pnpm install

# 2. Run in development mode
pnpm run dev

# 3. Run unit tests
pnpm exec vitest run --config config/vitest.config.ts src/shared/agent-modes/

# 4. Build Electron production bundles
pnpm run build:electron-vite

# 5. Package Windows installer (after electron-vite build)
pnpm run verify:built-skills-cli
pnpm run build:web-from-renderer
pnpm run ensure:electron-runtime
pnpm exec electron-builder --config config/electron-builder.config.cjs --win
```

---

## Architecture Overview

| Layer | Key Paths | Responsibility |
|---|---|---|
| Shared Mode Contracts | `src/shared/agent-modes/` | Built-in presets, routing compiler, Zod architect schema, diff/patch engine, sanitizer |
| Main Process Sandbox & Orchestration | `src/main/agent-modes/`, `src/main/runtime/orchestration/` | `toolFree` AI architect service, workspace protocol injection & hot-reload, supervisor check-in watchdog, worker dispatch |
| Preload & IPC | `src/main/ipc/agent-modes.ts`, `src/preload/api/agent-modes/` | Lazy IPC handlers (`agentModes:aiAssist`, `agentModes:cancelAiAssist`) |
| Renderer UI | `src/renderer/src/components/agent-modes/`, `src/renderer/src/components/right-sidebar/duty-desk/`, `src/renderer/src/components/desk-pet/`, `src/renderer/src/app-shell/chrome/SkyBarBaySwitch.tsx` | Three-bay SkyBar, Dual-Mode Custom Workshop, Duty Desk AI bar, Desk Pet v2, Astral Dome |

---

## Upstream Attribution & License

**Artoria** is an open-source fork of **[Orca](https://github.com/stablyai/orca)** by Lovecast Inc., licensed under the **MIT License**. See [LICENSE](LICENSE) for full copyright and license terms.
