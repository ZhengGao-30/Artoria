import { brandAppName } from '../brand/brand-config'
export type MotionStylePreset = {
  id: string
  name: string
  tagline: string
  timing: string
  easing: string
  tokens: string
}

export const MOTION_STYLE_PRESETS: readonly MotionStylePreset[] = [
  {
    id: 'crisp-minimal',
    name: '1. Crisp Minimal (克制微交互)',
    tagline: '极短时长、几乎无回弹，适合高密度后台、工具类产品。',
    timing: '140ms',
    easing: 'cubic-bezier(0.2, 0, 0, 1)',
    tokens: '--ease-crisp: cubic-bezier(0.2, 0, 0, 1); --dur-crisp: 140ms;'
  },
  {
    id: 'tactile-spring',
    name: '2. Tactile Spring (物理弹簧手感)',
    tagline: '按钮与卡片带轻微过冲弹性，反馈感强、现代消费级产品感。',
    timing: '380ms',
    easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
    tokens: '--ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1); --dur-spring: 380ms;'
  },
  {
    id: 'fluid-stagger',
    name: '3. Fluid Editorial Stagger (流体交错进场)',
    tagline: '列表与模块按节奏依次平滑浮现，适合内容展示与官网着陆页。',
    timing: '460ms (45ms stagger)',
    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    tokens: '--ease-fluid: cubic-bezier(0.22, 1, 0.36, 1); --stagger-step: 45ms;'
  },
  {
    id: 'kinetic-depth',
    name: '4. Kinetic Depth (景深层叠转场)',
    tagline: '悬停位移 + 阴影/边框呼吸响应，适合创意展示与交互叙事页。',
    timing: '320ms',
    easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
    tokens: '--ease-kinetic: cubic-bezier(0.16, 1, 0.3, 1); --lift-y: -6px;'
  }
]

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

export function buildMotionPreviewShowcaseHtml(
  projectTitle = `${brandAppName()} Frontend Motion Sampler`
): string {
  const safeTitle = escapeHtml(projectTitle)
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${safeTitle}</title>
<style>
  :root { color-scheme: dark; --bg: #0e1015; --card: #161922; --border: #262b38; --fg: #f3f4f6; --muted: #9ca3af; --accent: #60a5fa; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 24px; font-family: ui-sans-serif, system-ui, sans-serif; background: var(--bg); color: var(--fg); }
  header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 20px; }
  h1 { font-size: 18px; margin: 0 0 4px; }
  p { margin: 0; color: var(--muted); font-size: 13px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 16px; }
  .card { background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 16px; display: flex; flex-direction: column; gap: 12px; cursor: pointer; }
  .card.selected { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }
  .stage { height: 96px; border-radius: 8px; background: #0b0d12; border: 1px dashed #2d3343; display: flex; align-items: center; justify-content: center; gap: 8px; overflow: hidden; padding: 12px; }
  .btn-demo { padding: 8px 14px; border-radius: 8px; border: 1px solid #3b82f6; background: #1d4ed8; color: #fff; font-size: 12px; font-weight: 600; cursor: pointer; }
  .crisp .btn-demo { transition: transform 140ms cubic-bezier(0.2, 0, 0, 1), background-color 140ms ease; }
  .crisp:hover .btn-demo { transform: translateY(-1px); background: #2563eb; }
  .crisp .btn-demo:active { transform: scale(0.98); }
  .spring .btn-demo { transition: transform 380ms cubic-bezier(0.34, 1.56, 0.64, 1); }
  .spring:hover .btn-demo { transform: translateY(-4px) scale(1.06); }
  .spring .btn-demo:active { transform: scale(0.92); }
  .stagger-bars { display: flex; gap: 6px; width: 100%; justify-content: center; }
  .bar { width: 34px; height: 42px; border-radius: 6px; background: #334155; transition: transform 460ms cubic-bezier(0.22, 1, 0.36, 1), background-color 460ms ease; }
  .stagger.active .bar:nth-child(1) { transform: translateY(-8px); background: #60a5fa; transition-delay: 0ms; }
  .stagger.active .bar:nth-child(2) { transform: translateY(-12px); background: #38bdf8; transition-delay: 45ms; }
  .stagger.active .bar:nth-child(3) { transform: translateY(-16px); background: #818cf8; transition-delay: 90ms; }
  .kinetic-box { width: 140px; height: 52px; border-radius: 10px; background: linear-gradient(135deg, #1e293b, #0f172a); border: 1px solid #475569; display: grid; place-items: center; font-size: 12px; transition: transform 320ms cubic-bezier(0.16, 1, 0.3, 1), box-shadow 320ms ease, border-color 320ms ease; }
  .kinetic:hover .kinetic-box { transform: translateY(-6px) scale(1.03); border-color: #60a5fa; box-shadow: 0 12px 24px rgba(37, 99, 235, 0.25); }
  .meta { font-size: 12px; color: var(--muted); font-family: ui-monospace, monospace; }
  .footer { margin-top: 18px; padding: 14px; border-radius: 10px; background: var(--card); border: 1px solid var(--border); display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; }
  code { font-size: 12px; color: #93c5fd; word-break: break-all; }
  .copy-btn { padding: 8px 14px; border-radius: 8px; border: 1px solid var(--border); background: #222736; color: var(--fg); cursor: pointer; font-size: 12px; }
</style>
</head>
<body>
  <header>
    <div>
      <h1>${safeTitle}</h1>
      <p>悬停或点击下方卡片试手感，选中后可复制动效规范发给 Gemini（哈基米）锁定开发。</p>
    </div>
    <button class="copy-btn" onclick="replayAll()">重播 Stagger 动效</button>
  </header>
  <section class="grid">
    ${MOTION_STYLE_PRESETS.map((preset, idx) => {
      const cls = ['crisp', 'spring', 'stagger active', 'kinetic'][idx]
      const stageInner =
        idx === 2
          ? '<div class="stagger-bars"><div class="bar"></div><div class="bar"></div><div class="bar"></div></div>'
          : idx === 3
            ? '<div class="kinetic-box">Hover Depth</div>'
            : '<button class="btn-demo" type="button">Hover / Click Me</button>'
      return `<article class="card ${cls}${idx === 1 ? ' selected' : ''}" data-id="${preset.id}" data-tokens="${escapeHtml(preset.tokens)}" data-name="${escapeHtml(preset.name)}" onclick="pick(this)">
        <div class="stage">${stageInner}</div>
        <strong>${escapeHtml(preset.name)}</strong>
        <p>${escapeHtml(preset.tagline)}</p>
        <div class="meta">${escapeHtml(preset.timing)} · ${escapeHtml(preset.easing)}</div>
      </article>`
    }).join('\n    ')}
  </section>
  <div class="footer">
    <div>
      <div style="font-size:12px;color:var(--muted);margin-bottom:4px;">已选风格规范（可直接发给 Gemini）：</div>
      <code id="spec-out"></code>
    </div>
    <button class="copy-btn" id="copy-btn" onclick="copySpec()">复制已选规范</button>
  </div>
<script>
  const out = document.getElementById('spec-out');
  function syncSpec(card) {
    out.textContent = card.dataset.name + ' => ' + card.dataset.tokens;
  }
  function pick(card) {
    document.querySelectorAll('.card').forEach(c => c.classList.remove('selected'));
    card.classList.add('selected');
    if (card.classList.contains('stagger')) {
      card.classList.remove('active');
      void card.offsetWidth;
      card.classList.add('active');
    }
    syncSpec(card);
  }
  function replayAll() {
    document.querySelectorAll('.stagger').forEach(el => {
      el.classList.remove('active');
      void el.offsetWidth;
      el.classList.add('active');
    });
  }
  function copySpec() {
    navigator.clipboard?.writeText(out.textContent).then(() => {
      const btn = document.getElementById('copy-btn');
      btn.textContent = '已复制 ✓';
      setTimeout(() => btn.textContent = '复制已选规范', 1500);
    });
  }
  const initial = document.querySelector('.card.selected');
  if (initial) syncSpec(initial);
</script>
</body>
</html>`
}
