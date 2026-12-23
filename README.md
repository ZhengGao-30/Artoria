<p align="center">
  <img src="docs/assets/artoria/hero-banner.svg" alt="Artoria — Multi-Agent Research, Engineering & Custom-Bay Desktop Workbench" width="100%" />
</p>

<p align="center">
  <a href="https://github.com/ZhengGao-30/Artoria/releases/latest"><img src="https://img.shields.io/github/v/release/ZhengGao-30/Artoria?style=for-the-badge&color=b69cff&labelColor=161224&label=RELEASE" alt="Latest Release" /></a>
  <a href="https://github.com/ZhengGao-30/Artoria/releases/latest/download/artoria-windows-setup.exe"><img src="https://img.shields.io/badge/Windows_x64-Download_Installer-f2d29b?style=for-the-badge&labelColor=161224&logo=windows11&logoColor=f2d29b" alt="Download Windows Installer" /></a>
  <a href="https://github.com/ZhengGao-30/Artoria/blob/main/LICENSE"><img src="https://img.shields.io/badge/License-MIT-78d6a6?style=for-the-badge&labelColor=161224" alt="MIT License" /></a>
  <a href="https://github.com/stablyai/orca"><img src="https://img.shields.io/badge/Fork_of-stablyai%2Forca-d5bdff?style=for-the-badge&labelColor=161224" alt="Fork of stablyai/orca" /></a>
</p>

<p align="center">
  <strong>English</strong> &nbsp;·&nbsp; <a href="docs/readme/README.zh-CN.md"><strong>简体中文</strong></a> &nbsp;·&nbsp; <a href="https://github.com/ZhengGao-30/Artoria/releases/latest/download/artoria-windows-setup.exe"><strong>⬇ Download Windows Installer (.exe)</strong></a> &nbsp;·&nbsp; <a href="https://zhenggao-30.github.io/Artoria/en/"><strong>🌐 Official Launch Site</strong></a>
</p>

<br />

<p align="center">
  <img src="docs/assets/artoria/hero-showcase.png" alt="Artoria Desktop Workbench — Three-Bay SkyBar, Multi-Agent Delegation, Live Desk Pet v2 & Astral Duty Desk" width="100%" />
</p>

<p align="center">
  <em>Talk to one Front-Desk AI while specialized background agents (Antigravity / Gemini, Claude Code, Codex, and more) divide labor across Research, Engineering, and Custom Bays — with automatic quota balancing, supervisor watchdogs, and a 5-layer zero-tool sandbox.</em>
</p>

---

## 🆕 New in v0.2.0

- **Artoria Remote** — open your workbench in a phone or tablet browser by scanning a QR code; there is no app to install. Connect over your local network, over Tailscale or your own domain, or from anywhere through a Cloudflare Quick Tunnel. Links are single-use and expire, every connected device is listed, and you can revoke any of them at once. Whoever holds a valid link controls your computer, so treat it like a password.
- **Real multi-account parallelism** — workers that start together spread over different saved accounts, and each stays on its own account when it resumes or Artoria restarts. An account that has used up its quota is skipped until it resets.
- **All quotas at a glance** — one refresh reads every saved account, and the Duty Desk shows which account and which exact model each running specialist uses.

---

## ✨ What Makes Artoria Different

<table>
<tr>
<td width="44%" valign="middle">

### 1. Three-Bay Workbench & Dual-Mode Custom Team Workshop

Switch seamlessly across **Research (`科研`)**, **Engineering (`工程`)**, and **Custom (`自定义 ▾`)** bays directly from the top SkyBar (up to **24** custom multi-AI teams):

- **✨ Conversational Team Architect**: Describe any team in plain language (e.g. _molecular biology research_, _quant research_, _full-stack shipping_) — chat on the left while a live team blueprint updates on the right with highlighted diffs.
- **🛠️ Manual Team Studio**: Clone from presets or start blank, configure every specialist's model, thinking effort, Ultracode, permission scope, and fallback — plus one-click **AI route & instruction completion**.

</td>
<td width="56%" valign="middle">
  <img src="docs/assets/artoria/gif-custom-bay-architect.gif" alt="Artoria Dual-Mode Custom Team Workshop Demo" width="100%" />
</td>
</tr>
<tr>
<td width="56%" valign="middle">
  <img src="docs/assets/artoria/gif-duty-desk-ai.gif" alt="Artoria Duty Desk Inline AI Route Editor Demo" width="100%" />
</td>
<td width="44%" valign="middle">

### 2. Duty Desk `✨ AI 调分工` — One Sentence, Live Diff, Instant Undo

Editing multi-agent routing rules, trigger conditions (`when`), and role instructions by hand is tedious. Inside the right-sidebar **Duty Desk** (and Settings):

- Type one sentence to add, refine, or delete specialist routes in any bay;
- Review the compact **`+ Added` / `~ Modified` / `- Removed`** Diff preview before anything touches disk;
- Click **Apply** to hot-reload the active session's protocol immediately via SHA-256 hash tracking — with **1-click Toast Snapshot Undo**.

</td>
</tr>
</table>

---

## 🌟 Live Astral Duty Desk & 24fps Desk Pet v2

<p align="center">
  <img src="docs/assets/artoria/gif-duty-desk-domes.gif" alt="Artoria Astral Duty Desk — 5 Live2D-Style Animated Agent Domes" width="100%" />
</p>

<p align="center">
  <strong>Live2D-Style Astral Duty Desk</strong> — Real 24fps animated agent bust loops (Artoria, Gemini, Claude, Grok, Kimi) framed inside glowing obsidian-lilac-gold domes with pointer 3D parallax tilt, silk aurora, rotating orbital rings, and live worker radar beacons.
</p>

<br />

<p align="center">
  <img src="docs/assets/artoria/gif-desk-pet-v2.gif" alt="Artoria Desk Pet v2 — 24fps VP9-Alpha Live Motions" width="100%" />
</p>

<p align="center">
  <strong>Desk Pet v2 (Not a Static Sticker)</strong> — 13 real 24fps VP9-alpha transparent chibi animations reacting to live team activity (idle breathe, wave, conducting workers, working, happy cheer, sleepy loop, 4× click pout) paired with velocity-spring drag tilt and Q-bounce landing physics.
</p>

---

## 🔒 Architecture & 5-Layer Zero-Tool Sandbox

AI-assisted team building and route editing are **physically isolated** from your workspace and app internals — the AI architect can **only** draft `AgentModeProfile` JSON and can never execute shell commands, read/write project files, or corrupt settings.

<p align="center">
  <img src="docs/assets/artoria/architecture-sandbox.svg" alt="Artoria Multi-Agent Division of Labor & 5-Layer Zero-Tool Sandbox Architecture" width="100%" />
</p>

| Capability                     | Traditional Single-Agent Chat             | Artoria Workbench                                                                                                        |
| ------------------------------ | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| **Multi-AI Division of Labor** | Copy-paste manually across tabs           | One Front-Desk coordinator dispatches isolated background workers (`Antigravity`, `Claude Code`, `Codex`)                |
| **Role & Model Isolation**     | One model does everything                 | Per-route sub-model, thinking effort, Ultracode, permission fence (`read-only` / `plot-and-preview` / `workspace-write`) |
| **Long-Run Supervision**       | Forget background tasks or stall silently | Automated **Supervisor Watchdog** wakes the Front-Desk every N minutes + instant `worker_done` push                      |
| **Team Customization**         | Hand-edit brittle prompt files            | **✨ AI 对话共建** + **🛠️ 手动编排** + inline **✨ AI 调分工** inside a **5-layer `toolFree` sandbox**                   |
| **Multi-Account Quotas**       | Hit rate limits and manually relogin      | Automatic **Quota Auto-Dispatch** balances saved OAuth accounts by remaining capacity                                    |

---

## 🚀 Quick Start

### Option A · One-Click Windows Installer (Recommended)

1. Download **[artoria-windows-setup.exe (latest, Windows x64)](https://github.com/ZhengGao-30/Artoria/releases/latest/download/artoria-windows-setup.exe)**.
2. Double-click to install — sign in to your local agent CLIs (`claude`, `agy` / Antigravity, `codex`, `gemini`) and start orchestrating immediately.

### Option B · Build from Source

**Prerequisites**: Node.js 22+, `pnpm` 10+, and your preferred local agent CLIs.

```bash
git clone https://github.com/ZhengGao-30/Artoria.git
cd Artoria

# Install dependencies
pnpm install

# Launch in development mode
pnpm run dev

# Run core agent-mode & sandbox unit tests
pnpm exec vitest run --config config/vitest.config.ts \
  src/shared/agent-modes/ \
  src/main/runtime/agent-session/launch/workspace-agent-mode-instructions.test.ts \
  src/main/text-generation/policies/source-control-read-only-policy.test.ts

# Build Electron production bundles & Windows installer
pnpm run build:electron-vite
pnpm run verify:built-skills-cli
pnpm run build:web-from-renderer
pnpm run ensure:electron-runtime
pnpm exec electron-builder --config config/electron-builder.config.cjs --win
```

---

## 📜 Upstream Attribution & License

**Artoria** is an open-source fork of **[Orca](https://github.com/stablyai/orca)** by Lovecast Inc., released under the **MIT License**. See [LICENSE](LICENSE) for full copyright notices and permissions.
