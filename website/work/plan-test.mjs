// How the order form splits a task. Run: node work/plan-test.mjs
import { plan } from '../js/plan.js'

const own = 'review,poke,test,docs'
const cases = [
  ['复现一篇论文，把图画好', 'survey,exp,fig,audit'],
  ['给官网做一个会动的首屏', 'motion,code,review'],
  ['上线前，替我全面查一遍', own],
  ['修一个 bug，然后检查一遍', 'code,review'],
  ['检查一下登录模块', own],
  ['写个自动备份的脚本', 'code,review'],
  ['给按钮加一个动画', 'motion,code,review'],
  ['把这段代码重构一下，再审查', 'code,review'],
  ['训练一个小模型，做消融实验并画表', 'exp,fig,audit'],
  ['复现这个 bug，然后修掉', 'code,review'],
  ['帮我画一张配图', 'fig'],
  ['调研一下有哪些向量数据库', 'survey,idea'],
  ['Reproduce a paper, with figures', 'survey,exp,fig,audit'],
  ['Build a moving hero for our site', 'motion,code,review'],
  ['Check everything before launch', own],
  ['Fix the login bug, then check it', 'code,review'],
  ['Review the payment module', own],
  ['Write a script that backs up my notes', 'code,review'],
  ['Add an animation to the button', 'motion,code,review'],
  ['Refactor this code and review it', 'code,review'],
  ['Train a small model, run ablations and draw the table', 'exp,fig,audit'],
  ['Reproduce the crash and fix it', 'code,review'],
  ['Draw a chart of monthly sales', 'fig'],
  ['Compare three vector databases', 'survey,idea'],
  ['Which library should we use for PDF export?', 'survey,idea'],
  ['Go over the whole repo before we ship', own],
  ['Write a literature survey on diffusion models', 'survey'],
  ['Brainstorm hypotheses for my next experiment', 'idea,exp,audit'],
  ['Build a train timetable app', 'code,review'],
  ['make me a landing page', 'motion,code,review'],
  ['Fix a bug on the login page, then review it', 'code,review'],
  ['修复首页按钮点不动的报错', 'code,review'],
  ['hello', 'code,review']
]
let failed = 0
for (const [task, want] of cases) {
  const p = plan(task),
    got = p.k.join()
  if (got !== want) {
    failed++
  }
  console.log(
    got === want ? 'ok  ' : 'FAIL',
    task,
    '->',
    p.team,
    got,
    got === want ? '' : `(wanted ${want})`
  )
}
console.log(failed ? `${failed} failed` : `all ${cases.length} passed`)
process.exitCode = failed ? 1 : 0
