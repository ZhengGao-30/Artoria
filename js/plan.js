// How the order form splits a task: the two built-in teams, exactly as the app ships them, and a team of your own.
// It reads Chinese and English on either page. Tested by work/plan-test.mjs.

/** Which knight takes a role by default. */
export const WHO = {
  survey: 'claude',
  idea: 'claude',
  exp: 'gemini',
  fig: 'claude',
  audit: 'gpt',
  motion: 'claude',
  code: 'claude',
  review: 'gpt',
  poke: 'grok',
  test: 'deepseek',
  docs: 'kimi'
}

const R = {
  make: /修|改|加|写|做|实现|开发|重构|报错|\b(?:fix|mend|repair|change|add|write|build|make|create|implement|develop|refactor|rewrite|debug|update|upgrade|migrate|port)(?:s|ing)?\b/i,
  release:
    /上线|全面|体检|\bbefore (?:\w+ ){0,3}(?:launch|release|ship|go(?:es|ing)? live)|\bpre-?(?:launch|release)\b|\b(?:check|review|audit|test) (?:absolutely )?everything\b|\bhealth check\b/i,
  inspect:
    /检查|审查|查一遍|\b(?:check|review|inspect|audit|look (?:over|through)|go (?:over|through)|second opinion)\b/i,
  bug: /bug|报错|崩溃|闪退|\b(?:crash|error|exception|issue)/i,
  paper: /论文|文献|\b(?:papers?|literature)\b/i,
  science:
    /论文|文献|实验|训练|复现|消融|基线|假设|课题|数据集|指标|\b(?:papers?|literature|related work|experiments?|reproduc\w*|replicat\w*|ablations?|baselines?|hypothes[ie]s|research question|datasets?|benchmarks?|fine-?tun\w*|training|train(?:ed)? (?:\w+ ){0,3}(?:model|network|classifier|policy|agent)s?)\b/i,
  survey:
    /文献|调研|综述|论文|复现|基线|\b(?:literature|survey|related work|papers?|reproduc\w*|replicat\w*|baselines?)\b/i,
  idea: /想法|创意|假设|点子|课题|思路|\b(?:ideas?|hypothes[ie]s|brainstorm\w*|directions?|research question)\b/i,
  exp: /实验|训练|复现|消融|跑|代码|\b(?:experiments?|train(?:ing|ed)?|reproduc\w*|replicat\w*|ablations?|run|code|benchmarks?|fine-?tun\w*)\b/i,
  fig: /图|表|画|\b(?:figures?|plots?|charts?|tables?|graphs?|(?:re)?draw)\b/i,
  chart: /图表|画图|配图|曲线|\b(?:figures?|plots?|charts?|graphs?|diagrams?)\b/i,
  look: /调研|资料|对比|选型|\b(?:research|compare|comparison|find out|look into|which (?:library|framework|tool|one))\b/i,
  screen:
    /官网|网页|动效|动画|会动|首屏|界面|前端|页面|样式|落地页|按钮|\b(?:web ?sites?|home ?page|(?:web ?)?pages?|landing|animat\w*|motion|hero|front-?end|ui|interface|buttons?|styles?|css|layout)\b/i
}

/** @returns {{team: 'own' | 'research' | 'engineering', k: string[]}} the team, and the roles in the order they start */
export function plan(t) {
  const has = (k) => R[k].test(t),
    out = [],
    add = (...k) => k.forEach((x) => out.includes(x) || out.push(x))
  // asked to build or mend something: looking at it afterwards is already part of that team's work
  if (has('release') || (has('inspect') && !has('make'))) {
    return { team: 'own', k: ['review', 'poke', 'test', 'docs'] }
  }
  if (has('science') && (has('paper') || !has('bug'))) {
    if (has('survey')) {
      add('survey')
    }
    if (has('idea')) {
      add('idea')
    }
    if (has('exp')) {
      add('exp')
    }
    if (has('fig')) {
      add('fig')
    }
    if (out.includes('exp')) {
      add('audit')
    }
    if (!out.length) {
      add('survey', 'idea')
    }
    return { team: 'research', k: out.slice(0, 4) }
  }
  if (has('chart') && !has('screen')) {
    return { team: 'research', k: ['fig'] }
  }
  if (has('look')) {
    return { team: 'research', k: ['survey', 'idea'] }
  }
  // a fault on a page is a repair, not a new look
  if (has('screen') && !has('bug')) {
    add('motion')
  }
  add('code', 'review')
  return { team: 'engineering', k: out }
}
