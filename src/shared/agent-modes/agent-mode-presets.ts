import { BOT_AGENTS } from '../bots/bot-agents'
import { ENGINEERING_MODE_ID, RESEARCH_MODE_ID } from './agent-mode-ids'
import type { AgentModeEndpoint, AgentModeProfile, AgentModesSettings } from './agent-mode-types'

export { ENGINEERING_MODE_ID, RESEARCH_MODE_ID } from './agent-mode-ids'

const AGENT_LABELS: Record<string, string> = {
  antigravity: 'Antigravity (Gemini)',
  gemini: 'Gemini CLI (API Key / GCP)',
  claude: 'Claude Code',
  codex: 'Codex / GPT',
  dsh: 'DeepSeek (dsh)',
  kimi: 'Kimi',
  'qwen-code': 'Qwen Code',
  opencode: 'OpenCode',
  opencode2: 'OpenCode 2',
  cursor: 'Cursor CLI',
  grok: 'Grok',
  cline: 'Cline',
  copilot: 'GitHub Copilot',
  'mimo-code': 'MiMo Code',
  codebuddy: 'CodeBuddy',
  'qoder-cn': 'Qoder CN',
  amp: 'Amp',
  pi: 'Pi',
  omp: 'oh-my-pi',
  hermes: 'Hermes',
  kiro: 'Kiro',
  aug: 'Auggie',
  goose: 'Goose',
  kilo: 'Kilocode',
  droid: 'Droid',
  devin: 'Devin'
}

const PRIORITY_AGENT_ORDER = [
  'antigravity',
  'gemini',
  'claude',
  'codex',
  'dsh',
  'kimi',
  'qwen-code',
  'opencode',
  'cursor',
  'grok',
  'cline'
] as const

export const AGENT_MODE_SELECTABLE_AGENTS: readonly { id: string; label: string }[] = (() => {
  const seen = new Set<string>()
  const ordered: { id: string; label: string }[] = []
  for (const id of [...PRIORITY_AGENT_ORDER, ...BOT_AGENTS]) {
    if (seen.has(id)) {
      continue
    }
    seen.add(id)
    ordered.push({ id, label: AGENT_LABELS[id] ?? id })
  }
  return ordered
})()

export const BUILT_IN_AGENT_MODES: readonly AgentModeProfile[] = [
  {
    id: RESEARCH_MODE_ID,
    name: 'Research Mode (科研模式)',
    description:
      'Single Antigravity (Gemini) front-desk communicator; Claude Opus leads deep literature survey while Claude Fable drives novel hypothesis ideation; Antigravity (Gemini) or user-chosen coder implements fail-fast experiments; clean independent audit before GPU runs.',
    kind: 'research',
    builtIn: true,
    frontDesk: { agent: 'antigravity', model: '', effort: 'xhigh', ultracode: true },
    routes: [
      {
        id: 'frontier-research',
        label: 'Frontier Literature & Deep Research (前沿文献调研)',
        when: 'Literature synthesis, surveying SOTA baselines, comparing prior methods, auditing repo structure, or mapping open gaps before ideation.',
        endpoint: { agent: 'claude', model: 'opus', effort: 'xhigh', ultracode: true },
        fallback: { agent: 'antigravity', model: '', effort: 'xhigh', ultracode: true },
        permissionScope: 'read-only',
        instructions:
          'Read repository context and survey related literature/baselines without modifying core training/evaluation code. Summarize SOTA methods, open gaps, and comparison tables under .research/<topic>/00-literature.md.',
        enabled: true
      },
      {
        id: 'idea-generation',
        label: 'Idea Generation & Hypothesis Design (创意与假设构思)',
        when: 'Brainstorming novel research hypotheses, theoretical formulations, method designs, ablation plans, or critiquing candidate ideas.',
        endpoint: { agent: 'claude', model: 'fable', effort: 'xhigh', ultracode: true },
        fallback: { agent: 'antigravity', model: '', effort: 'xhigh', ultracode: true },
        permissionScope: 'read-only',
        instructions:
          'Based on .research/<topic>/00-literature.md and repo context (read-only), propose 2-3 high-novelty hypotheses, mathematical/algorithmic formulations, and crisp ablation plans under .research/<topic>/01-ideas.md without modifying core source code.',
        enabled: true
      },
      {
        id: 'experiment-code',
        label: 'Core Experiment & Training Code (核心实验代码)',
        when: 'Implementing model architectures, training loops, losses, RL/eval pipelines, or debugging failures from an approved Spec.',
        endpoint: { agent: 'antigravity', model: '', effort: 'xhigh', ultracode: true },
        fallback: { agent: 'antigravity', model: '', effort: 'xhigh', ultracode: true },
        permissionScope: 'workspace-write',
        instructions:
          'Follow the exact approved Spec in .research/<topic>/02-spec.md. Keep research code direct and fail-fast: forbid silent try/except swallowing, dummy tensor fallbacks, hardcoded metrics, or unnecessary defensive/security boilerplate. Run a small-scale smoke test (shape, loss, gradient flow) and report real metrics.',
        enabled: true
      },
      {
        id: 'aesthetics-figures',
        label: 'Aesthetics & Paper Figures (审美与论文绘图)',
        when: 'Designing publication-quality Matplotlib/Seaborn/TikZ plots, result visualizations, or demo UI aesthetics.',
        endpoint: { agent: 'claude', model: '', effort: 'xhigh', ultracode: true },
        fallback: { agent: 'antigravity', model: '', effort: 'xhigh', ultracode: true },
        permissionScope: 'plot-and-preview',
        instructions:
          'Craft clean, publication-grade figures with restrained typography and colorblind-safe palettes. Restrict edits to plotting scripts, visualization helpers, or figure outputs.',
        enabled: true
      },
      {
        id: 'anti-trap-audit',
        label: 'Independent Anti-Trap Audit (独立防埋坑审计)',
        when: 'Before long GPU runs or after major training/eval diffs, to catch hidden bugs or silent fallbacks.',
        endpoint: { agent: 'codex', model: '', effort: 'xhigh', ultracode: true },
        fallback: { agent: 'antigravity', model: '', effort: 'xhigh', ultracode: true },
        permissionScope: 'read-only',
        instructions:
          'Inspect git diff in a clean independent context. Flag silent exception swallowing, data leakage, label misalignment, detached gradients, fake metric stubs, or unverified assumptions with file and line references.',
        enabled: true
      }
    ],
    guardrails: {
      singleFrontDeskOnly: true,
      blockIdeatorCoreCodeEdits: true,
      failFastResearchCode: true,
      requireSpecApprovalBeforeCode: true,
      independentAuditBeforeRun: true,
      interactiveMotionPreviewLoop: false
    },
    quickActions: [
      {
        id: 'research-survey',
        label: 'Claude Opus 前沿文献调研',
        routeId: 'frontier-research',
        prompt:
          '请先了解我当前的研究目标与代码库现状，通过后台调度 Claude Opus（只读文献调研模式）系统梳理 SOTA 基线方法、核心痛点与研究空白，整理成清晰的对比表写入 .research/ 并用人话汇报给我。'
      },
      {
        id: 'research-ideate',
        label: 'Claude Fable 创意与假设构思',
        routeId: 'idea-generation',
        prompt:
          '请结合前沿调研结论与代码库现状，通过后台调度 Claude Fable（只读创意构思模式）给出 2-3 个有强创新性的假设、理论/算法设计及消融实验方案，写入 .research/ 并整理成人话汇报给我。'
      },
      {
        id: 'research-spec-code',
        label: '写 Spec 并实现实验代码',
        routeId: 'experiment-code',
        prompt:
          '请基于我们讨论确定的方案，先整理一份零歧义的 .research/ 施工 Spec 给我确认；确认后按当前科研模式的编码路由（默认 Antigravity (Gemini) 或我配置的模型）实现并跑通小规模 sanity check。'
      },
      {
        id: 'research-audit',
        label: '跑卡前防埋坑审计',
        routeId: 'anti-trap-audit',
        prompt:
          '在提交大模型训练/正式实验前，请另起干净的独立审查会话对当前改动做防埋坑扫描（重点排查静默 try/except 兜底、数据泄露、梯度断链、假指标），然后用人话告诉我结论。'
      },
      {
        id: 'research-plot',
        label: 'Claude 美化论文图表',
        routeId: 'aesthetics-figures',
        prompt:
          '请把这组实验数据交给后台 Claude 优化论文级图表脚本（注重配色、字号、排版审美，禁止修改核心训练代码），完成后给我预览效果。'
      },
      {
        id: 'research-paper',
        label: 'Gemini 总结结果 & 写论文段落',
        prompt:
          '请读取最新的实验日志和指标，用清晰直白的人话帮我分析涨点/掉点原因，并整理成可直接放入论文 Method / Experiments 章节的中文梳理与英文 LaTeX 初稿。'
      }
    ],
    supervisorCheckInMinutes: 5
  },
  {
    id: ENGINEERING_MODE_ID,
    name: 'Engineering Mode (工程开发模式)',
    description:
      'Single Antigravity (Gemini) front-desk communicator; Claude builds frontend, backend, and architecture; frontend work goes through an interactive motion/style sampler preview before implementation.',
    kind: 'engineering',
    builtIn: true,
    frontDesk: { agent: 'antigravity', model: '', effort: 'xhigh', ultracode: true },
    routes: [
      {
        id: 'frontend-motion-sampler',
        label: 'Frontend Motion & Style Sampler (前端动效样板间)',
        when: 'Any frontend UI, landing page, dashboard, or interactive animation task before coding begins.',
        endpoint: { agent: 'claude', model: '', effort: 'xhigh', ultracode: true },
        fallback: { agent: 'antigravity', model: '', effort: 'xhigh', ultracode: true },
        permissionScope: 'plot-and-preview',
        instructions:
          'First ask the user concise preference questions (brand tone, restrained vs expressive motion). Then research and build a self-contained .orca/motion-preview.html with 3-4 live interactive motion style cards (hover, click, stagger, transition) for user preview and confirmation before writing app code.',
        enabled: true
      },
      {
        id: 'engineering-code',
        label: 'Full-Stack Engineering Implementation (工程代码实现)',
        when: 'Implementing frontend components, backend APIs, architecture refactors, or bug fixes.',
        endpoint: { agent: 'claude', model: '', effort: 'xhigh', ultracode: true },
        fallback: { agent: 'antigravity', model: '', effort: 'xhigh', ultracode: true },
        permissionScope: 'workspace-write',
        instructions:
          'Implement clean, modular production code following the confirmed Spec and locked motion tokens. Run relevant typechecks, lint, and tests, and report concrete evidence.',
        enabled: true
      },
      {
        id: 'engineering-review',
        label: 'Independent Code Review (独立代码审查)',
        when: 'Reviewing completed engineering changes for regressions, edge cases, and build health.',
        endpoint: { agent: 'codex', model: '', effort: 'xhigh', ultracode: true },
        fallback: { agent: 'antigravity', model: '', effort: 'xhigh', ultracode: true },
        permissionScope: 'read-only',
        instructions:
          'Review git diff in an isolated session for correctness, security, edge cases, and missing checks without editing files directly.',
        enabled: true
      }
    ],
    guardrails: {
      singleFrontDeskOnly: true,
      blockIdeatorCoreCodeEdits: false,
      failFastResearchCode: false,
      requireSpecApprovalBeforeCode: true,
      independentAuditBeforeRun: false,
      interactiveMotionPreviewLoop: true
    },
    quickActions: [
      {
        id: 'eng-motion-sampler',
        label: '前端动效风格探询 + 样板预览',
        routeId: 'frontend-motion-sampler',
        prompt:
          '我要做前端界面/动效开发。请先用简短问题确认我的视觉与动效偏好，再派 Claude 调研并生成一份包含 3-4 种可交互动效风格的 .orca/motion-preview.html 样板间让我预览挑选，确认后再正式写代码。'
      },
      {
        id: 'eng-implement',
        label: 'Claude 工程开发实现',
        routeId: 'engineering-code',
        prompt:
          '请根据我的需求先梳理简洁的实现 Spec，确认后交由工程编码路由（默认 Claude）实施并运行构建与测试验证，最后用人话汇报改动内容和结果。'
      },
      {
        id: 'eng-review',
        label: '独立代码回归审查',
        routeId: 'engineering-review',
        prompt:
          '请启动独立的只读审查会话检查当前分支的改动，重点关注边界条件、类型安全与性能隐患，整理成精简中文清单给我。'
      }
    ],
    supervisorCheckInMinutes: 5
  }
]

function cloneEndpoint(endpoint: AgentModeEndpoint): AgentModeEndpoint {
  return { ...endpoint }
}

export function cloneAgentModeProfile(profile: AgentModeProfile): AgentModeProfile {
  return {
    ...profile,
    frontDesk: cloneEndpoint(profile.frontDesk),
    routes: profile.routes.map((route) => ({
      ...route,
      endpoint: cloneEndpoint(route.endpoint),
      fallback: route.fallback ? cloneEndpoint(route.fallback) : null
    })),
    guardrails: { ...profile.guardrails },
    quickActions: profile.quickActions.map((action) => ({ ...action }))
  }
}

export function getBuiltInAgentMode(id: string): AgentModeProfile | null {
  const match = BUILT_IN_AGENT_MODES.find((mode) => mode.id === id)
  return match ? cloneAgentModeProfile(match) : null
}

export function createDefaultAgentModesSettings(): AgentModesSettings {
  return {
    activeModeId: RESEARCH_MODE_ID,
    modes: BUILT_IN_AGENT_MODES.map((mode) => cloneAgentModeProfile(mode))
  }
}

export function createCustomAgentMode(
  base: AgentModeProfile,
  name: string,
  id?: string
): AgentModeProfile {
  const cloned = cloneAgentModeProfile(base)
  return {
    ...cloned,
    id: id ?? `custom-${Date.now().toString(36)}`,
    name: name.trim() || `${base.name} Copy`,
    kind: 'custom',
    builtIn: false
  }
}
