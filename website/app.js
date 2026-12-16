(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const phone = matchMedia('(max-width: 699px)');
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } },
  };
  let lang = 'en';
  const T = (pair) => (lang === 'zh' ? pair[1] : pair[0]);
  const frame = (fn) => { let q = false; return (...a) => { if (q) return; q = true; requestAnimationFrame(() => { q = false; fn(...a); }); }; };

  const zhNodes = $$('[data-zh]');
  zhNodes.forEach((n) => { n.dataset.en = n.innerHTML; });
  const zhAttrs = [['data-zh-alt', 'alt'], ['data-zh-aria', 'aria-label']];
  const enAttr = new Map();
  zhAttrs.forEach(([k, attr]) => $$(`[${k}]`).forEach((n) => {
    enAttr.set(n, { ...(enAttr.get(n) || {}), [attr]: n.getAttribute(attr) || '' });
  }));
  const TITLES = ['Artoria: one front desk, many AI agents', 'Artoria：一个前台，多个 AI 智能体'];

  function applyLang(next) {
    lang = next;
    document.documentElement.lang = next === 'zh' ? 'zh-CN' : 'en';
    document.title = T(TITLES);
    zhNodes.forEach((n) => { n.innerHTML = next === 'zh' ? n.dataset.zh : n.dataset.en; });
    zhAttrs.forEach(([k, attr]) => $$(`[${k}]`).forEach((n) => {
      n.setAttribute(attr, next === 'zh' ? n.getAttribute(k) : enAttr.get(n)[attr]);
    }));
    store.set('artoria-lang', next);
    document.dispatchEvent(new CustomEvent('langchange'));
  }
  $('#lang').addEventListener('click', () => applyLang(lang === 'zh' ? 'en' : 'zh'));

  const VIDEO = {
    gemini: ['assets/domes/bust-gemini-loop.webm', 'assets/domes/poster-gemini.webp'],
    claude: ['assets/domes/bust-claude-loop.webm', 'assets/domes/poster-claude.webp'],
    artoria: ['assets/domes/artoria-portrait-loop.webm', 'assets/domes/poster-artoria.webp'],
  };
  const PERM = {
    ro: ['Read-only', '只读', 'route__tag--ro'],
    code: ['Writes code', '改代码', 'route__tag--code'],
    plot: ['Plot & preview', '画图/预览', 'route__tag--plot'],
  };
  const route = (id, title, agent, model, effort, perm, v, on = true) => ({ id, title, agent, model, effort, perm, v, on });
  const freshBays = () => ({
    research: {
      name: ['Research Bay', '科研舱'], lead: 'gemini', lead_: { agent: 'Antigravity', model: 'Gemini 4 Neon', status: ['Front desk, dispatching', '前台，正在派活'] },
      routes: [
        route('lit', ['Literature sweep', '文献调研'], 'Antigravity', 'Gemini 4 Neon', ['Max', '极高'], 'ro', 'gemini'),
        route('scripts', ['Experiment scripts', '实验脚本'], 'Claude Code', 'Ultracode', ['Max', '极高'], 'code', 'claude'),
        route('figs', ['Figures and previews', '图表与预览'], 'Antigravity', 'Gemini 4 Neon', ['High', '高'], 'plot', 'gemini'),
        route('stats', ['Statistics audit', '统计审计'], 'Claude', 'Claude Opus 4.6', ['independent', '独立上下文'], 'ro', 'claude'),
      ],
      tweaks: [
        { chip: ['Add a read-only code reviewer', '加一个只读代码审查'], op: { k: 'add', r: route('rev', ['Independent review', '独立审查'], 'Codex', 'GPT-5.4', ['High', '高'], 'ro', 'artoria') } },
        { chip: ['Put the scripts on Opus', '脚本改用 Opus'], op: { k: 'mod', id: 'scripts', set: { agent: 'Claude Code', model: 'Claude Opus 4.6' }, text: ['Experiment scripts: Ultracode → Claude Opus 4.6', '实验脚本：Ultracode → Claude Opus 4.6'] } },
        { chip: ['Check in every 10 minutes', '每 10 分钟巡检一次'], op: { k: 'watch', to: 10 } },
      ],
    },
    engineering: {
      name: ['Engineering Bay', '工程舱'], lead: 'claude', lead_: { agent: 'Claude Code', model: 'Claude Opus 4.6', status: ['Working: code implementation', '工作中：工程代码实现'] },
      routes: [
        route('motion', ['Front-end motion boards', '前端动效板'], 'Antigravity', 'Gemini 4 Neon', ['Max', '极高'], 'plot', 'gemini'),
        route('impl', ['Code implementation', '工程代码实现'], 'Claude Code', 'Claude Opus 4.6', ['Max', '极高'], 'code', 'claude'),
        route('review', ['Independent code review', '独立代码审查'], 'Codex', 'GPT-5.4', ['off', '未启用'], 'ro', 'artoria', false),
      ],
      tweaks: [
        { chip: ['Turn on the code review', '启用独立代码审查'], op: { k: 'mod', id: 'review', set: { on: true, effort: ['High', '高'] }, text: ['Independent code review: off → on', '独立代码审查：关闭 → 开启'] } },
        { chip: ['Add a release-notes writer', '加一个发布说明撰写'], op: { k: 'add', r: route('notes', ['Release notes', '发布说明'], 'Claude Code', 'Claude Opus 4.6', ['High', '高'], 'code', 'claude') } },
        { chip: ['Check in every 10 minutes', '每 10 分钟巡检一次'], op: { k: 'watch', to: 10 } },
      ],
    },
    custom: {
      name: ['Bio Lab', '生物实验室'], lead: 'artoria', lead_: { agent: 'Artoria', model: 'Front desk · Gemini 4 Neon', status: ['Dispatching 3 workers', '正在派发 3 个 Worker'] },
      routes: [
        route('lit', ['Literature and baselines', '文献与基线梳理'], 'Antigravity', 'Gemini 4 Neon', ['Max', '极高'], 'ro', 'gemini'),
        route('bio', ['Bioinformatics scripts', '生信质控与建模脚本'], 'Claude Code', 'Ultracode', ['Max', '极高'], 'code', 'claude'),
        route('audit', ['Stats and leakage audit', '统计与样本泄露审计'], 'Claude', 'Claude Opus', ['independent', '独立上下文'], 'ro', 'claude'),
      ],
      tweaks: [
        { chip: ['Add a Nature-figure route', '新增「Nature 配图」分工'], op: { k: 'add', r: route('fig', ['Nature figures', 'Nature 配图'], 'Claude', 'Claude', ['High', '高'], 'plot', 'claude') } },
        { chip: ['Move the audit to Codex', '统计审计改用 Codex'], op: { k: 'mod', id: 'audit', set: { agent: 'Codex', model: 'GPT-5.4', v: 'artoria' }, text: ['Stats and leakage audit: Claude Opus → Codex GPT-5.4', '统计与样本泄露审计：Claude Opus → Codex GPT-5.4'] } },
        { chip: ['Check in every 10 minutes', '每 10 分钟巡检一次'], op: { k: 'watch', to: 10 } },
      ],
    },
  });

  const rig = $('#rig');
  if (rig) {
    const list = $('#rig-list', rig), diff = $('#rig-diff', rig), chipsBox = $('#rig-chips', rig), dome = $('#rig-video', rig);
    const chips = $$('.chip', chipsBox), tabs = $$('.rig__tab', rig);
    const S = { bay: 'research', bays: freshBays(), watch: 5, applied: {}, flash: {}, hover: null };
    let pending = null, draftT = 0, toastT = 0, snapshot = null, domeKey = 'gemini', domeT = 0, animate = false;

    const meta = (r) => `${r.agent} · ${r.model} · ${T(r.effort)}`;
    const setDome = (key) => {
      if (key === domeKey) return;
      domeKey = key;
      dome.classList.add('is-out');
      clearTimeout(domeT);
      domeT = setTimeout(() => {
        dome.poster = VIDEO[key][1];
        dome.src = VIDEO[key][0];
        if (!reduce.matches) dome.play().catch(() => {});
        requestAnimationFrame(() => dome.classList.remove('is-out'));
      }, 150);
    };
    const bay = () => S.bays[S.bay];
    const who = () => {
      const b = bay(), r = S.hover && b.routes.find((x) => x.id === S.hover);
      if (r) return { key: r.v, agent: r.agent, model: r.model, status: lang === 'zh' ? `负责：${r.title[1]}` : `Assigned: ${r.title[0]}` };
      return { key: b.lead, agent: b.lead_.agent, model: b.lead_.model, status: T(b.lead_.status) };
    };

    function renderRoutes() {
      const b = bay(), n = b.routes.length;
      $('#rig-bay-name').textContent = S.bay === 'custom' ? `${T(['Custom', '自定义'])} · ${T(b.name)}` : T(b.name);
      $('#rig-count').textContent = lang === 'zh' ? `${n} 条分工` : `${n} route${n === 1 ? '' : 's'}`;
      const desk = `<li class="route route--desk${S.flash.desk ? ' is-changed' : ''}${animate ? ' is-in' : ''}" style="--n:0" tabindex="0" data-hover="">
        <div class="route__main"><span class="route__title">${T(['Front desk', '前台'])}</span><span class="route__meta">Antigravity · Gemini 4 Neon · ${lang === 'zh' ? `每 ${S.watch} 分钟巡检` : `checks in every ${S.watch} min`}</span></div>
        <span class="route__tag">${T(['Only chat', '唯一交互'])}</span></li>`;
      const rows = b.routes.map((r, i) => {
        const p = PERM[r.perm];
        const tag = r.on ? `<span class="route__tag ${p[2]}">${T(p)}</span>` : `<span class="route__tag route__tag--off">${T(['Off', '关闭'])}</span>`;
        const cls = ['route', r.on ? '' : 'is-off', S.flash[r.id] === 'new' ? 'is-new' : '', S.flash[r.id] === 'changed' ? 'is-changed' : '', animate ? 'is-in' : ''].filter(Boolean).join(' ');
        return `<li class="${cls}" style="--n:${i + 1}" tabindex="0" data-hover="${r.id}">
          <div class="route__main"><span class="route__title">${T(r.title)}</span><span class="route__meta">${meta(r)}</span></div>${tag}</li>`;
      }).join('');
      list.innerHTML = desk + rows;
      if (animate) { list.style.animation = 'none'; void list.offsetWidth; list.style.animation = ''; }
      animate = false;
    }
    function renderWho() {
      const w = who();
      $('#rig-agent').textContent = w.agent;
      $('#rig-model').textContent = w.model;
      $('#rig-status').textContent = w.status;
      setDome(w.key);
    }
    function renderChips() {
      const b = bay(), done = S.applied[S.bay] || {};
      chips.forEach((c, i) => {
        const tw = b.tweaks[i];
        c.textContent = T(tw.chip);
        c.disabled = !!done[i];
        c.setAttribute('aria-pressed', String(pending === i));
      });
    }
    const opLines = (tw) => {
      const o = tw.op;
      if (o.k === 'add') {
        const p = PERM[o.r.perm];
        return [{ cls: 'add', tag: T(['Added', '新增']), text: `${T(o.r.title)} · ${o.r.agent} · ${T(p).toLowerCase()}` }];
      }
      if (o.k === 'mod') return [{ cls: 'mod', tag: T(['Modified', '修改']), text: T(o.text) }];
      return [{ cls: 'mod', tag: T(['Modified', '修改']), text: lang === 'zh' ? `前台巡检：每 ${S.watch} 分钟 → 每 ${o.to} 分钟` : `Front desk check-in: every ${S.watch} min → every ${o.to} min` }];
    };
    function renderDiff() {
      const b = bay();
      if (pending !== null && pending.drafting) {
        diff.innerHTML = `<div class="diffcard"><div class="diffcard__head"><strong>${T(['Drafting…', '正在起草…'])}</strong><span>${T(['No tools, JSON only. Times out after 45 s.', '无工具，仅输出 JSON。45 秒超时。'])}</span></div></div>`;
        return;
      }
      if (pending !== null) {
        const tw = b.tweaks[pending.i];
        diff.innerHTML = `<div class="diffcard">
          <div class="diffcard__head"><strong>${T(['AI draft · preview diff', 'AI 调分工 · 预览 Diff'])}</strong><span>${T(['Zero-tool sandbox', '零工具沙箱'])}</span></div>
          ${opLines(tw).map((l) => `<div class="diffline diffline--${l.cls}"><b>${l.cls === 'add' ? '+' : '~'} ${l.tag}</b><span>${l.text}</span></div>`).join('')}
          <div class="diffcard__act"><span class="note">${T(['Nothing is written until you apply.', '应用之前不会写入任何配置。'])}</span><button type="button" class="ub" data-act="cancel">${T(['Cancel', '取消'])}</button><button type="button" class="ub ub--go" data-act="apply">${T(['Apply', '确认应用'])}</button></div>
        </div>`;
        return;
      }
      if (snapshot) {
        diff.innerHTML = `<div class="toast"><svg class="i" aria-hidden="true"><use href="#i-check"/></svg><span>${T(['Applied to the running session.', '已应用到正在运行的会话。'])}</span><button type="button" class="ub" data-act="undo">${T(['Undo', '撤销'])}</button></div>`;
        return;
      }
      diff.innerHTML = `<p class="rig__hint">${T(['Pick a change, read the diff, then apply. The AI only writes JSON and never touches your files.', '点一条改动，先看 Diff，再决定应用。AI 只写 JSON，不碰你的文件。'])}</p>`;
    }
    function renderTabs() {
      tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.bay === S.bay)));
    }
    function renderAll() { renderTabs(); renderRoutes(); renderWho(); renderChips(); renderDiff(); }

    function openBay(key) {
      if (key === S.bay) return;
      S.bay = key; S.hover = null; S.flash = {};
      pending = null; clearTimeout(draftT);
      animate = true;
      renderAll();
    }
    tabs.forEach((t) => t.addEventListener('click', () => openBay(t.dataset.bay)));
    tabs.forEach((t, i) => t.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      n.focus(); openBay(n.dataset.bay);
    }));

    chips.forEach((c, i) => c.addEventListener('click', () => {
      if (c.disabled) return;
      clearTimeout(draftT);
      pending = { i, drafting: true };
      renderChips(); renderDiff();
      draftT = setTimeout(() => { if (pending) { pending.drafting = false; renderDiff(); } }, reduce.matches ? 0 : 620);
    }));

    const clone = (o) => JSON.parse(JSON.stringify(o));
    function apply() {
      const b = bay(), tw = b.tweaks[pending.i], o = tw.op;
      snapshot = clone({ bay: S.bay, bays: S.bays, watch: S.watch, applied: S.applied, flash: S.flash });
      S.flash = {};
      if (o.k === 'add') { b.routes.push(clone(o.r)); S.flash[o.r.id] = 'new'; }
      if (o.k === 'mod') { const r = b.routes.find((x) => x.id === o.id); Object.assign(r, clone(o.set)); S.flash[o.id] = 'changed'; }
      if (o.k === 'watch') { S.watch = o.to; S.flash.desk = true; }
      (S.applied[S.bay] = S.applied[S.bay] || {})[pending.i] = true;
      pending = null;
      animate = true;
      renderAll();
      clearTimeout(toastT);
      toastT = setTimeout(() => { snapshot = null; renderDiff(); }, 20000);
    }
    function undo() {
      const s = snapshot;
      clearTimeout(toastT);
      S.bays = s.bays; S.watch = s.watch; S.applied = s.applied; S.flash = {};
      snapshot = null; pending = null;
      animate = true;
      renderAll();
    }
    diff.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      if (b.dataset.act === 'apply') apply();
      if (b.dataset.act === 'cancel') { pending = null; renderChips(); renderDiff(); }
      if (b.dataset.act === 'undo') undo();
    });

    const hoverRoute = (e) => {
      const li = e.target.closest('[data-hover]');
      if (!li) return;
      S.hover = li.dataset.hover || null;
      renderWho();
    };
    list.addEventListener('pointerover', hoverRoute);
    list.addEventListener('focusin', hoverRoute);
    const leave = () => { if (S.hover === null) return; S.hover = null; renderWho(); };
    list.addEventListener('pointerleave', leave);
    list.addEventListener('focusout', leave);

    document.addEventListener('langchange', renderAll);
    renderAll();
  }

  const track = $('#track');
  if (track) {
    const panels = $$('.panel', track), count = panels.length;
    const now = $('#show-now'), nameEl = $('#show-name'), descEl = $('#show-desc'), countEl = $('#show-count');
    const pad = () => parseFloat(getComputedStyle(track).scrollPaddingLeft) || 0;
    const targetOf = (p) => (phone.matches ? p.offsetLeft + p.offsetWidth / 2 - track.clientWidth / 2 : p.offsetLeft - pad());
    const nearest = () => {
      let best = 0, d = Infinity;
      panels.forEach((p, i) => { const x = Math.abs(targetOf(p) - track.scrollLeft); if (x < d) { d = x; best = i; } });
      return best;
    };
    let active = 0, swapT = 0;
    const text = (i) => {
      const p = panels[i];
      return lang === 'zh' ? [p.dataset.zhName, p.dataset.zhDesc] : [p.dataset.name, p.dataset.desc];
    };
    const paint = (i) => {
      const [n, d] = text(i);
      nameEl.textContent = n; descEl.textContent = d;
      countEl.textContent = lang === 'zh' ? `${i + 1} / ${count}` : `${i + 1} of ${count}`;
    };
    const setActive = (i, swap = true) => {
      if (i === active && swap) return;
      active = i;
      panels.forEach((p, k) => { p.classList.toggle('is-on', k === i); });
      if (!swap || reduce.matches) { paint(i); return; }
      now.classList.add('is-swap');
      clearTimeout(swapT);
      swapT = setTimeout(() => { paint(i); now.classList.remove('is-swap'); }, 170);
    };
    const goTo = (i) => {
      const k = (i + count) % count;
      track.scrollTo({ left: targetOf(panels[k]), behavior: reduce.matches ? 'auto' : 'smooth' });
      setActive(k);
    };
    track.addEventListener('scroll', frame(() => setActive(nearest())), { passive: true });
    $('#show-prev').addEventListener('click', () => goTo(active - 1));
    $('#show-next').addEventListener('click', () => goTo(active + 1));
    track.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); goTo(active + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(active - 1); }
    });
    panels.forEach((p, i) => p.addEventListener('click', (e) => {
      if (i !== active && !e.target.closest('button')) goTo(i);
    }));

    let drag = null, suppress = false;
    track.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('button')) return;
      drag = { x: e.clientX, left: track.scrollLeft, moved: false };
    });
    window.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) > 5) { drag.moved = true; track.classList.add('is-drag'); }
      if (drag.moved) track.scrollLeft = drag.left - dx;
    });
    window.addEventListener('pointerup', () => {
      if (!drag) return;
      const moved = drag.moved;
      drag = null;
      if (!moved) return;
      suppress = true;
      track.classList.remove('is-drag');
      goTo(nearest());
      setTimeout(() => { suppress = false; }, 0);
    });
    track.addEventListener('click', (e) => { if (suppress) { e.preventDefault(); e.stopPropagation(); } }, true);

    document.addEventListener('langchange', () => paint(active));
    paint(0);

    const pet = $('#pet-video'), clips = $('#pet-clips');
    if (pet && clips) clips.addEventListener('click', (e) => {
      const b = e.target.closest('.clip');
      if (!b) return;
      $$('.clip', clips).forEach((c) => c.classList.toggle('is-on', c === b));
      pet.poster = `assets/pet/${b.dataset.poster}.webp`;
      pet.src = `assets/pet/${b.dataset.clip}.webm`;
      if (!reduce.matches) pet.play().catch(() => {});
    });
  }

  const watch = $('#watch-time');
  if (watch) {
    let s = 292;
    setInterval(() => {
      if (document.hidden) return;
      s = s <= 0 ? 300 : s - 1;
      watch.textContent = `${Math.floor(s / 60)}:${s % 60 < 10 ? '0' : ''}${s % 60}`;
    }, 1000);
  }

  const router = $('#router-list');
  if (router) {
    const rows = $$('li', router), next = $('#router-next');
    const paintRouter = () => {
      const open = rows.filter((r) => !r.classList.contains('is-empty'));
      const best = open.sort((a, b) => b.dataset.left - a.dataset.left)[0];
      rows.forEach((r) => r.classList.toggle('is-next', r === best));
      next.textContent = best
        ? (lang === 'zh' ? `下一个 Worker 派给账号 ${best.dataset.acct}` : `Next worker goes to Account ${best.dataset.acct}`)
        : T(['Every account is empty. Waiting for quota.', '所有账号额度都已用完，等待重置。']);
      rows.forEach((r) => {
        const label = $('.acct', r), btn = $('.mini', r);
        label.textContent = lang === 'zh' ? `账号 ${r.dataset.acct}` : `Account ${r.dataset.acct}`;
        const empty = r.classList.contains('is-empty');
        btn.textContent = empty ? T(['Restore', '恢复']) : T(['Mark empty', '标记用完']);
        btn.dataset.zh = empty ? '恢复' : '标记用完';
        btn.dataset.en = empty ? 'Restore' : 'Mark empty';
      });
    };
    router.addEventListener('click', (e) => {
      const b = e.target.closest('.mini');
      if (!b) return;
      const li = b.closest('li');
      const empty = li.classList.toggle('is-empty');
      b.setAttribute('aria-pressed', String(empty));
      paintRouter();
    });
    document.addEventListener('langchange', paintRouter);
    paintRouter();
  }

  const steps = $$('.step'), wb = $('#wb');
  if (steps.length && wb) {
    const setStep = (n) => {
      wb.dataset.state = n;
      steps.forEach((s) => {
        const on = s.dataset.step === String(n);
        s.classList.toggle('is-active', on);
        if (on) s.setAttribute('aria-current', 'step'); else s.removeAttribute('aria-current');
      });
    };
    const stage = $('#how-stage');
    const pick = frame(() => {
      const top = window.matchMedia('(max-width: 1099px)').matches ? stage.getBoundingClientRect().bottom : 0;
      const mid = top + (innerHeight - top) / 2;
      let best = steps[0], d = Infinity;
      steps.forEach((s) => {
        const r = s.getBoundingClientRect();
        const x = Math.abs((r.top + r.bottom) / 2 - mid);
        if (x < d) { d = x; best = s; }
      });
      setStep(best.dataset.step);
    });
    addEventListener('scroll', pick, { passive: true });
    addEventListener('resize', pick);
    steps.forEach((s) => {
      const go = () => {
        setStep(s.dataset.step);
        const top = window.matchMedia('(max-width: 1099px)').matches ? stage.getBoundingClientRect().bottom : 0;
        const r = s.getBoundingClientRect();
        const y = scrollY + (r.top + r.bottom) / 2 - (top + (innerHeight - top) / 2);
        scrollTo({ top: y, behavior: reduce.matches ? 'auto' : 'smooth' });
      };
      s.addEventListener('click', go);
      s.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });
    pick();
  }

  const copyBtn = $('#copy'), build = $('#build');
  if (copyBtn && build) {
    let t = 0;
    copyBtn.addEventListener('click', async () => {
      const txt = build.textContent.trim();
      try { await navigator.clipboard.writeText(txt); } catch {
        const ta = document.createElement('textarea');
        ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); } catch { /* no clipboard */ }
        ta.remove();
      }
      copyBtn.textContent = T(['Copied', '已复制']);
      clearTimeout(t);
      t = setTimeout(() => { copyBtn.textContent = T(['Copy', '复制']); }, 1600);
    });
  }

  const groups = new Map();
  $$('.tile, .ftile').forEach((el) => el.setAttribute('data-reveal', 'tile'));
  $$('[data-reveal]').forEach((el) => {
    const g = groups.get(el.parentElement) || [];
    g.push(el); groups.set(el.parentElement, g);
  });
  groups.forEach((g) => g.forEach((el, i) => el.style.setProperty('--i', Math.min(i, 8))));
  const targets = $$('[data-reveal], [data-reveal-lines]');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in');
      io.unobserve(e.target);
    }), { rootMargin: '0px 0px -10% 0px', threshold: 0.06 });
    targets.forEach((el) => io.observe(el));
    const shut = $('.shutter');
    if (shut) {
      const so = new IntersectionObserver((entries) => entries.forEach((e) => {
        if (e.isIntersecting) { shut.classList.add('is-shut'); so.disconnect(); }
      }), { threshold: 0.3 });
      so.observe($('#showcase'));
    }
  } else {
    targets.forEach((el) => el.classList.add('is-in'));
    $$('.shutter').forEach((el) => el.classList.add('is-shut'));
  }

  const vids = $$('video');
  const vio = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => entries.forEach((e) => {
    const v = e.target;
    if (reduce.matches) return;
    if (e.isIntersecting && !document.hidden) v.play().catch(() => {}); else v.pause();
  }), { threshold: 0.2 }) : null;
  vids.forEach((v) => {
    if (reduce.matches) { v.removeAttribute('autoplay'); v.pause(); return; }
    if (vio) vio.observe(v);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) vids.forEach((v) => v.pause()); });

  const saved = store.get('artoria-lang');
  if (saved === 'zh') applyLang('zh'); else document.dispatchEvent(new CustomEvent('langchange'));
})();
