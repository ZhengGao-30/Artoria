// Everything the scripts say, in the language of the page. The words that stand still are in index.html and en/index.html.
const zh = {
  names: { artoria: '阿尔托莉雅' },
  role: {
    survey: ['前沿调研', 'Claude Opus，Claude Code', 'r'],
    idea: ['创意构思', 'Claude Fable，Claude Code', 'r'],
    exp: ['实验代码', 'Gemini，Antigravity', 'w'],
    fig: ['论文图表', 'Claude，Claude Code', 'd'],
    audit: ['独立审计', 'GPT，Codex', 'r'],
    motion: ['动效样板间', 'Claude，Claude Code', 'd'],
    code: ['代码实现', 'Claude，Claude Code', 'w'],
    review: ['独立审查', 'GPT，Codex', 'r'],
    poke: ['挑刺', 'Grok，自己的订阅', 'r'],
    test: ['补测试', 'DeepSeek，dsh', 'w'],
    docs: ['通读文档', 'Kimi，自己的账号', 'r']
  },
  may: { r: '只读', d: '只能画图和做预览', w: '可以改代码' },
  team: { research: '科研团队', engineering: '工程团队', own: '自己组的队' },
  done: '已完成',
  set: '「圆桌已就位。」',
  take: '「这件事，交给最合适的骑士。」',
  off: (team, n, m) => `${team}开工了，${n} 张单子在 ${m} 位骑士手上。你可以去喝口水。`,
  back: (n) => `「辛苦了，我的骑士们。」${n} 张单子都收回来了。`,
  tell: (n) => `「辛苦了，我的骑士们。」${n} 张单子都收回来了，结果我说给你听。`,
  reading: '正在读取四个账号',
  refresh: '刷新全部额度',
  approved: '已批准',
  running: '已批准，正在执行',
  push: (name) => `推一下 ${name} 的立牌`,
  turn: ['转过来看背面', '转回正面'],
  close: '关闭',
  big: ['主窗口的大图', '团队工坊的大图']
}
const all = (n) => (n > 2 ? `All ${n} slips are` : n > 1 ? 'Both slips are' : 'The slip is')
const en = {
  names: { artoria: 'Artoria' },
  role: {
    survey: ['Literature', 'Claude Opus in Claude Code', 'r'],
    idea: ['Ideas', 'Claude Fable in Claude Code', 'r'],
    exp: ['Experiments', 'Gemini in Antigravity', 'w'],
    fig: ['Figures', 'Claude in Claude Code', 'd'],
    audit: ['Audit', 'GPT in Codex', 'r'],
    motion: ['Motion study', 'Claude in Claude Code', 'd'],
    code: ['Code', 'Claude in Claude Code', 'w'],
    review: ['Code review', 'GPT in Codex', 'r'],
    poke: ['Devil’s advocate', 'Grok, on your subscription', 'r'],
    test: ['Missing tests', 'DeepSeek in dsh', 'w'],
    docs: ['Docs check', 'Kimi, on your account', 'r']
  },
  may: { r: 'Read only', d: 'May plot and preview', w: 'May edit code' },
  team: {
    research: 'The research team',
    engineering: 'The engineering team',
    own: 'Your own team'
  },
  done: 'Done',
  set: '“The table is set.”',
  take: '“I know just who should take this.”',
  off: (team, n, m) =>
    `${team} is on it: ${n} ${n > 1 ? 'slips' : 'slip'}, ${m} ${m > 1 ? 'knights' : 'knight'}. Go and get a glass of water.`,
  back: (n) => `“Well done, my knights.” ${all(n)} back.`,
  tell: (n) => `“Well done, my knights.” ${all(n)} back. Here is how it went.`,
  reading: 'Reading four accounts',
  refresh: 'Refresh all limits',
  approved: 'Approved',
  running: 'Approved, running now',
  push: (name) => `Push ${name}’s standee`,
  turn: ['Turn it around', 'Turn it back'],
  close: 'Close',
  big: ['The main window, full size', 'The team workshop, full size']
}
export const LANG = document.documentElement.lang.startsWith('en') ? 'en' : 'zh'
export const SAY = LANG === 'en' ? en : zh
