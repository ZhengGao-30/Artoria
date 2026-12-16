(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const phone = matchMedia('(max-width: 640px)');
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } },
  };
  let lang = 'en';
  const T = (pair) => (lang === 'zh' ? pair[1] : pair[0]);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const onLang = (fn) => document.addEventListener('langchange', fn);
  const icon = (id) => `<svg class="i" aria-hidden="true"><use href="#i-${id}"/></svg>`;
  /* repaint a box, then glide its height from old to new */
  const morph = (el, paint, done) => {
    const h0 = el.offsetHeight;
    el.getAnimations().forEach((a) => a.cancel());
    paint();
    const h1 = el.offsetHeight;
    if (reduce.matches || !h0 || Math.abs(h1 - h0) < 2 || !el.animate) { if (done) done(); return; }
    el.classList.add('is-morph');
    const a = el.animate([{ height: `${h0}px` }, { height: `${h1}px` }], { duration: 360, easing: 'cubic-bezier(.22,1,.36,1)' });
    a.onfinish = () => { el.classList.remove('is-morph'); if (done) done(); };
  };
  /* shrink a wrapped bubble to its widest line so balanced text never leaves side gutters */
  const fitBubble = (el) => {
    el.style.width = '';
    if (el.hidden || !el.offsetWidth) return;
    const r = document.createRange(), rects = [];
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) { r.selectNodeContents(n); rects.push(...r.getClientRects()); }
    const lines = [];
    rects.forEach((q) => {
      if (!q.width) return;
      const L = lines.find((x) => Math.abs(x.t - q.top) < 6);
      if (L) { L.l = Math.min(L.l, q.left); L.r = Math.max(L.r, q.right); } else lines.push({ t: q.top, l: q.left, r: q.right });
    });
    if (lines.length < 2) return;
    const scale = el.getBoundingClientRect().width / el.offsetWidth || 1;
    const cs = getComputedStyle(el);
    const chrome = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth);
    const widest = Math.max(...lines.map((L) => L.r - L.l)) / scale;
    el.style.width = `${Math.ceil(widest + chrome + 2)}px`;
  };

  /* ---------- keep hyphenated compounds (read-only, no-tool…) on one line ---------- */
  const HY = /([A-Za-z0-9]+(?:-[A-Za-z0-9]+)+)/g;
  const nw = (s) => esc(s).replace(HY, '<span class="nw">$1</span>');
  {
    const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (/[A-Za-z0-9]-[A-Za-z0-9]/.test(n.nodeValue) && !n.parentElement.closest('pre, code, script, style, svg, .nw') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
    });
    const hits = [];
    for (let n = tw.nextNode(); n; n = tw.nextNode()) hits.push(n);
    hits.forEach((n) => {
      const f = document.createDocumentFragment();
      n.nodeValue.split(HY).forEach((part, i) => {
        if (!part) return;
        if (i % 2) { const s = document.createElement('span'); s.className = 'nw'; s.textContent = part; f.appendChild(s); } else f.appendChild(document.createTextNode(part));
      });
      n.replaceWith(f);
    });
  }

  /* ---------- i18n ---------- */
  const zhNodes = $$('[data-zh]');
  zhNodes.forEach((n) => { n.dataset.en = n.innerHTML; });
  const attrPairs = [['data-zh-alt', 'alt'], ['data-zh-aria', 'aria-label']];
  const enAttr = new Map();
  attrPairs.forEach(([k, a]) => $$(`[${k}]`).forEach((n) => {
    const m = enAttr.get(n) || {};
    m[a] = n.getAttribute(a) || '';
    enAttr.set(n, m);
  }));
  const TITLES = ['Artoria: one front desk, an entire AI crew', 'Artoria：一个前台，整支 AI 团队'];

  function applyLang(next, persist = true) {
    lang = next === 'zh' ? 'zh' : 'en';
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    document.title = T(TITLES);
    zhNodes.forEach((n) => { n.innerHTML = lang === 'zh' ? n.dataset.zh : n.dataset.en; });
    attrPairs.forEach(([k, a]) => $$(`[${k}]`).forEach((n) => {
      n.setAttribute(a, lang === 'zh' ? n.getAttribute(k) : enAttr.get(n)[a]);
    }));
    $$('#lang button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
    if (persist) store.set('artoria-lang', lang);
    document.dispatchEvent(new CustomEvent('langchange'));
  }
  $$('#lang button').forEach((b) => b.addEventListener('click', () => applyLang(b.dataset.lang)));

  /* ---------- pointer spotlight (cards) ---------- */
  {
    let el = null, px = 0, py = 0, queued = false;
    document.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' || !e.target.closest) return;
      const hit = e.target.closest('.bento-card, .cli-card, .dome-card');
      if (!hit) return;
      el = hit; px = e.clientX; py = e.clientY;
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        const r = el.getBoundingClientRect();
        el.style.setProperty('--mx', `${(px - r.left).toFixed(1)}px`);
        el.style.setProperty('--my', `${(py - r.top).toFixed(1)}px`);
      });
    }, { passive: true });
  }

  /* ---------- hero: 3D tilt ---------- */
  {
    const zone = $('.hero__stage'), stage = $('#stage');
    if (zone && stage && fine.matches && !reduce.matches) {
      let tx = 0, ty = 0, cx = 0, cy = 0, running = false;
      const loop = () => {
        cx += (tx - cx) * 0.12; cy += (ty - cy) * 0.12;
        stage.style.setProperty('--rx', `${cx.toFixed(3)}deg`);
        stage.style.setProperty('--ry', `${cy.toFixed(3)}deg`);
        if (Math.abs(tx - cx) > 0.01 || Math.abs(ty - cy) > 0.01) requestAnimationFrame(loop); else running = false;
      };
      const kick = () => { if (!running) { running = true; requestAnimationFrame(loop); } };
      zone.addEventListener('pointermove', (e) => {
        const r = zone.getBoundingClientRect();
        const nx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width / 2)));
        const ny = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (r.height / 2)));
        ty = nx * 3.5; tx = -ny * 3.5;
        kick();
      }, { passive: true });
      zone.addEventListener('pointerleave', () => { tx = 0; ty = 0; kick(); });
    }
  }

  /* ---------- hero: live workbench ---------- */
  const PERM = { chat: ['Only chat', '仅对话'], ro: ['Read-only', '只读'], code: ['Writes code', '改代码'], plot: ['Plot & preview', '画图与预览'] };
  const COLOR = { gemini: 'var(--lilac)', claude: 'var(--gold)', codex: 'var(--sage)' };
  const DOME = { gemini: 'gemini', claude: 'claude', codex: 'artoria', artoria: 'artoria' };
  const DOME_SRC = {
    artoria: ['assets/domes/artoria-portrait-loop.webm', 'assets/domes/poster-artoria.webp', 864],
    gemini: ['assets/domes/bust-gemini-loop.webm', 'assets/domes/poster-gemini.webp', 716],
    claude: ['assets/domes/bust-claude-loop.webm', 'assets/domes/poster-claude.webp', 716],
  };
  const R = (id, title, agent, model, effort, perm, v, on = true) => ({ id, title, agent, model, effort, perm, v, on });
  const freshBays = () => ({
    research: {
      name: ['Research Bay', '科研舱'], status: ['Dispatching', '派活中'],
      routes: [
        R('lit', ['Literature sweep', '文献调研'], 'Antigravity', 'Gemini 4 Neon', ['Max', '极高'], 'ro', 'gemini'),
        R('scripts', ['Experiment scripts', '实验脚本'], 'Claude Code', 'Ultracode', ['Max', '极高'], 'code', 'claude'),
        R('figs', ['Figures and previews', '图表与预览'], 'Antigravity', 'Gemini 4 Neon', ['High', '高'], 'plot', 'gemini'),
      ],
      tweaks: [
        { chip: ['+ Read-only reviewer', '+ 只读审查'], op: { k: 'add', r: R('rev', ['Independent review', '独立审查'], 'Codex', 'GPT-5.4', ['High', '高'], 'ro', 'codex') } },
        { chip: ['Scripts → Opus', '脚本 → Opus'], op: { k: 'mod', id: 'scripts', set: { model: 'Claude Opus 4.6' }, text: ['Experiment scripts: Ultracode → Claude Opus 4.6', '实验脚本：Ultracode → Claude Opus 4.6'] } },
        { chip: ['10m check-in', '10 分钟巡检'], op: { k: 'watch', to: 10 } },
      ],
    },
    engineering: {
      name: ['Engineering Bay', '工程舱'], status: ['Watching 2 workers', '盯着 2 位 Worker'],
      routes: [
        R('motion', ['Front-end motion boards', '前端动效板'], 'Antigravity', 'Gemini 4 Neon', ['Max', '极高'], 'plot', 'gemini'),
        R('impl', ['Code implementation', '工程代码实现'], 'Claude Code', 'Claude Opus 4.6', ['Max', '极高'], 'code', 'claude'),
        R('review', ['Independent code review', '独立代码审查'], 'Codex', 'GPT-5.4', ['off', '未启用'], 'ro', 'codex', false),
      ],
      tweaks: [
        { chip: ['Enable code review', '启用代码审查'], op: { k: 'mod', id: 'review', set: { on: true, effort: ['High', '高'] }, text: ['Independent code review: off → on', '独立代码审查：关闭 → 开启'] } },
        { chip: ['+ Release notes', '+ 发布说明'], op: { k: 'add', r: R('notes', ['Release notes', '发布说明'], 'Claude Code', 'Claude Opus 4.6', ['High', '高'], 'code', 'claude') } },
        { chip: ['10m check-in', '10 分钟巡检'], op: { k: 'watch', to: 10 } },
      ],
    },
    custom: {
      name: ['Bio Lab', '生物实验室'], status: ['Dispatching 3 workers', '正在派发 3 个 Worker'],
      routes: [
        R('lit', ['Literature and baselines', '文献与基线梳理'], 'Antigravity', 'Gemini 4 Neon', ['Max', '极高'], 'ro', 'gemini'),
        R('bio', ['Bioinformatics scripts', '生信分析脚本'], 'Claude Code', 'Ultracode', ['Max', '极高'], 'code', 'claude'),
        R('audit', ['Stats and leakage audit', '统计与样本泄露审计'], 'Codex', 'GPT-5.4', ['independent', '独立上下文'], 'ro', 'codex'),
      ],
      tweaks: [
        { chip: ['+ Nature figures', '+ Nature 配图'], op: { k: 'add', r: R('fig', ['Nature figures', 'Nature 配图'], 'Claude', 'Claude Opus 4.6', ['High', '高'], 'plot', 'claude') } },
        { chip: ['Audit → Opus', '审计 → Opus'], op: { k: 'mod', id: 'audit', set: { agent: 'Claude', model: 'Claude Opus 4.6', v: 'claude' }, text: ['Stats and leakage audit: Codex GPT-5.4 → Claude Opus 4.6', '统计与样本泄露审计：Codex GPT-5.4 → Claude Opus 4.6'] } },
        { chip: ['10m check-in', '10 分钟巡检'], op: { k: 'watch', to: 10 } },
      ],
    },
  });
  const SLOTS = 5;

  const rig = $('#rig');
  if (rig) {
    const list = $('#rig-list', rig), diff = $('#rig-diff', rig);
    const chips = $$('.chip', rig), tabs = $$('.rig__tab', rig), ink = $('.rig__ink', rig), tabBox = $('.rig__tabs', rig);
    const video = $('#rig-video', rig);
    const S = { bay: 'research', bays: freshBays(), watch: 5, applied: {}, flash: {}, hover: null };
    let pending = null, draftT = 0, toastT = 0, snapshot = null, domeKey = 'artoria', domeT = 0, animate = true;

    const bay = () => S.bays[S.bay];
    const metaOf = (r) => `${r.agent} · ${r.model} · ${T(r.effort)}`;

    function placeInk() {
      const t = tabs.find((x) => x.getAttribute('aria-selected') === 'true');
      if (!t) return;
      ink.style.setProperty('--x', `${t.offsetLeft}px`);
      ink.style.setProperty('--w', `${t.offsetWidth}px`);
    }
    function setDome(key) {
      if (key === domeKey) return;
      domeKey = key;
      clearTimeout(domeT);
      video.classList.add('is-out');
      domeT = setTimeout(() => {
        const [src, poster, h] = DOME_SRC[key];
        video.height = h; video.poster = poster; video.src = src;
        if (!reduce.matches) video.play().catch(() => {});
        requestAnimationFrame(() => video.classList.remove('is-out'));
      }, 140);
    }
    function who() {
      const b = bay(), r = S.hover && b.routes.find((x) => x.id === S.hover);
      if (r) return { key: DOME[r.v], agent: r.agent, model: r.model, status: lang === 'zh' ? `负责：${r.title[1]}` : `Assigned: ${r.title[0]}` };
      return { key: 'artoria', agent: 'Antigravity', model: 'Gemini 4 Neon', status: T(b.status) };
    }
    function renderWho() {
      const w = who();
      $('#rig-agent').textContent = w.agent;
      $('#rig-model').textContent = w.model;
      $('#rig-status em').textContent = w.status;
      setDome(w.key);
    }
    function renderRoutes() {
      const b = bay(), n = b.routes.length;
      $('#rig-bay-name').textContent = S.bay === 'custom' ? `${T(['Custom', '自定义'])} · ${T(b.name)}` : T(b.name);
      $('#rig-count').textContent = lang === 'zh' ? `${n + 1} 条分工` : `${n + 1} routes`;
      const inCls = animate ? ' is-in' : '';
      const desk = `<li class="route${S.flash.desk ? ' is-changed' : ''}${inCls}" style="--n:0;--c:var(--orchid)" tabindex="0" data-hover="">
        <i class="route__dot"></i>
        <div class="route__main"><span class="route__title">${T(['Front desk', '前台'])}</span><span class="route__meta">Antigravity · Gemini 4 Neon · ${lang === 'zh' ? `每 ${S.watch} 分钟巡检` : `checks in every ${S.watch} min`}</span></div>
        <span class="route__tag route__tag--chat">${T(PERM.chat)}</span></li>`;
      const rows = b.routes.map((r, i) => {
        const tag = r.on ? `<span class="route__tag route__tag--${r.perm}">${T(PERM[r.perm])}</span>` : `<span class="route__tag route__tag--off">${T(['Off', '关闭'])}</span>`;
        const cls = ['route', r.on ? '' : 'is-off', S.flash[r.id] === 'new' ? 'is-new' : '', S.flash[r.id] === 'changed' ? 'is-changed' : '', animate ? 'is-in' : ''].filter(Boolean).join(' ');
        return `<li class="${cls}" style="--n:${i + 1};--c:${COLOR[r.v]}" tabindex="0" data-hover="${r.id}">
          <i class="route__dot"></i>
          <div class="route__main"><span class="route__title">${esc(T(r.title))}</span><span class="route__meta">${esc(metaOf(r))}</span></div>${tag}</li>`;
      }).join('');
      const ghosts = Math.max(0, SLOTS - 1 - n);
      const ghost = Array.from({ length: ghosts }, (_, i) => `<li class="route route--ghost${inCls}" style="--n:${n + 1 + i}" aria-hidden="true">${icon('spark')}<span>${T(['Open slot · ask the AI to add a route', '空位 · 让 AI 加一条分工'])}</span></li>`).join('');
      list.innerHTML = desk + rows + ghost;
      animate = false;
    }
    function renderChips() {
      const b = bay(), done = S.applied[S.bay] || {};
      chips.forEach((c, i) => {
        c.textContent = T(b.tweaks[i].chip);
        c.disabled = !!done[i];
        c.setAttribute('aria-pressed', String(!!pending && pending.i === i));
      });
    }
    function opLines(tw) {
      const o = tw.op;
      if (o.k === 'add') return [{ cls: 'add', mark: '+', tag: T(['Added', '新增']), text: `${T(o.r.title)} · ${o.r.agent} · ${T(PERM[o.r.perm])}` }];
      if (o.k === 'mod') return [{ cls: 'mod', mark: '~', tag: T(['Modified', '修改']), text: T(o.text) }];
      return [{ cls: 'mod', mark: '~', tag: T(['Modified', '修改']), text: lang === 'zh' ? `前台巡检：每 ${S.watch} 分钟 → 每 ${o.to} 分钟` : `Front desk check-in: every ${S.watch} min → every ${o.to} min` }];
    }
    function paintDiff() {
      const b = bay();
      if (pending && pending.drafting) {
        diff.innerHTML = `<div class="diffcard"><div class="diffcard__head"><strong>${T(['Drafting…', '正在起草…'])}</strong><span class="badge-lock">${icon('lock')}${T(['Zero-tool sandbox', '零工具沙箱'])}</span></div><div class="dl dl--mod"><b>…</b><span>${T(['No tools, JSON only. Times out after 45s.', '无工具，仅输出 JSON，45 秒超时。'])}</span></div></div>`;
        return;
      }
      if (pending) {
        const tw = b.tweaks[pending.i];
        diff.innerHTML = `<div class="diffcard">
          <div class="diffcard__head"><strong>${T(['AI draft · preview diff', 'AI 草案 · 预览 Diff'])}</strong><span class="badge-lock">${icon('lock')}${T(['Zero-tool sandbox', '零工具沙箱'])}</span></div>
          ${opLines(tw).map((l) => `<div class="dl dl--${l.cls}"><b>${l.mark} ${l.tag}</b><span>${nw(l.text)}</span></div>`).join('')}
          <div class="diffcard__act"><span class="note">${T(['Nothing is written until you apply.', '应用之前不会写入任何配置。'])}</span><div><button type="button" class="ub" data-act="cancel">${T(['Cancel', '取消'])}</button><button type="button" class="ub ub--go" data-act="apply">${T(['Apply', '应用'])}</button></div></div>
        </div>`;
        return;
      }
      if (snapshot) {
        diff.innerHTML = `<div class="toast">${icon('check')}<span>${T(['Applied to the running session.', '已应用到正在运行的会话。'])}<small>${T(['Undo is available for 20 seconds.', '20 秒内可以一键撤销。'])}</small></span><button type="button" class="ub" data-act="undo">${T(['Undo', '撤销'])}</button><i class="toast__bar"></i></div>`;
        return;
      }
      diff.innerHTML = `<div class="hint"><span>${T(['Pick a prompt, read the diff, apply.', '点一条提示，看 Diff，再应用。'])}</span><div class="hint__row"><span>${T(['No tools', '零工具'])}</span><span>${T(['JSON only', '仅 JSON'])}</span><span>${T(['45s timeout', '45 秒超时'])}</span><span>${T(['1-click undo', '一键撤销'])}</span></div></div>`;
    }
    /* centre copy and workbench against the idle rig, so an open diff grows downward without moving the copy */
    const heroCopy = $('.hero__copy'), heroStage = $('.hero__stage');
    const balance = () => {
      if (!$('.hint', diff) || diff.classList.contains('is-morph')) return;
      heroCopy.style.paddingTop = ''; heroStage.style.paddingTop = '';
      if (heroStage.offsetLeft <= heroCopy.offsetLeft + 10) return;
      const d = (heroStage.offsetHeight - heroCopy.offsetHeight) / 2;
      (d > 0 ? heroCopy : heroStage).style.paddingTop = `${Math.round(Math.abs(d))}px`;
    };
    const renderDiff = () => morph(diff, paintDiff, balance);
    function renderTabs() {
      tabs.forEach((t) => {
        const on = t.dataset.bay === S.bay;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
      });
      placeInk();
    }
    function renderAll() { renderTabs(); renderRoutes(); renderWho(); renderChips(); renderDiff(); }

    function openBay(key) {
      if (key === S.bay) return;
      S.bay = key; S.hover = null; S.flash = {};
      pending = null; clearTimeout(draftT);
      animate = true;
      renderAll();
    }
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => openBay(t.dataset.bay));
      t.addEventListener('keydown', (e) => {
        const k = e.key;
        if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(k)) return;
        e.preventDefault();
        const n = k === 'Home' ? 0 : k === 'End' ? tabs.length - 1 : (i + (k === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length;
        tabs[n].focus(); openBay(tabs[n].dataset.bay);
      });
    });

    chips.forEach((c, i) => c.addEventListener('click', () => {
      if (c.disabled) return;
      clearTimeout(draftT);
      pending = { i, drafting: true };
      renderChips(); renderDiff();
      draftT = setTimeout(() => { if (pending) { pending.drafting = false; renderDiff(); } }, reduce.matches ? 0 : 560);
    }));

    function applyTweak() {
      const b = bay(), o = b.tweaks[pending.i].op;
      snapshot = clone({ bays: S.bays, watch: S.watch, applied: S.applied });
      S.flash = {};
      if (o.k === 'add') { b.routes.push(clone(o.r)); S.flash[o.r.id] = 'new'; }
      if (o.k === 'mod') { Object.assign(b.routes.find((x) => x.id === o.id), clone(o.set)); S.flash[o.id] = 'changed'; }
      if (o.k === 'watch') { S.watch = o.to; S.flash.desk = true; }
      (S.applied[S.bay] = S.applied[S.bay] || {})[pending.i] = true;
      pending = null; animate = true;
      renderAll();
      clearTimeout(toastT);
      toastT = setTimeout(() => { snapshot = null; renderDiff(); }, 20000);
    }
    function undoTweak() {
      clearTimeout(toastT);
      S.bays = snapshot.bays; S.watch = snapshot.watch; S.applied = snapshot.applied; S.flash = {};
      snapshot = null; pending = null; animate = true;
      renderAll();
    }
    diff.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      if (b.dataset.act === 'apply') applyTweak();
      if (b.dataset.act === 'cancel') { pending = null; renderChips(); renderDiff(); }
      if (b.dataset.act === 'undo') undoTweak();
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

    onLang(renderAll);
    addEventListener('resize', () => { placeInk(); balance(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { placeInk(); balance(); });
    renderAll();

    /* mobile: the pet perches on the duty-desk strip */
    const stage = $('#stage'), desk = $('.rig__desk', rig);
    const placePet = () => {
      if (!phone.matches) { stage.style.removeProperty('--pet-top'); return; }
      stage.style.setProperty('--pet-top', `${Math.max(0, desk.offsetTop + (desk.offsetHeight - 112) / 2)}px`);
    };
    if ('ResizeObserver' in window) new ResizeObserver(placePet).observe(rig); else addEventListener('resize', placePet);
    placePet();
  }

  /* ---------- pets (hero + studio) ---------- */
  const POSTER = { 'idle-breathe': 'artoria-pet-idle', 'click-wave': 'artoria-pet-happy', 'state-conducting': 'artoria-pet-working', 'state-happy': 'artoria-pet-happy', 'click-pout': 'artoria-pet-oops' };
  const CLIP_MS = { 'click-wave': 5000, 'click-pout': 3500 };
  function petCtl(video, { base = 'idle-breathe', onSay }) {
    let baseClip = base, once = false, pokes = [], revertT = 0;
    const load = (clip, loop, play) => {
      video.loop = loop;
      video.poster = `assets/pet/${POSTER[clip]}.webp`;
      video.src = `assets/pet/${clip}.webm`;
      if (play) video.play().catch(() => {});
    };
    const revert = () => {
      clearTimeout(revertT);
      if (!once) return;
      once = false;
      load(baseClip, true, !reduce.matches);
      if (onSay) onSay(baseClip, false);
    };
    video.addEventListener('ended', revert);
    return {
      setBase(clip) {
        baseClip = clip; once = false; clearTimeout(revertT);
        load(clip, true, !reduce.matches);
        if (onSay) onSay(clip, false);
      },
      poke() {
        const now = performance.now();
        pokes = pokes.filter((t) => now - t < 1400);
        pokes.push(now);
        const clip = pokes.length >= 3 ? 'click-pout' : 'click-wave';
        if (clip === 'click-pout') pokes = [];
        once = true;
        load(clip, false, true);
        clearTimeout(revertT);
        revertT = setTimeout(revert, CLIP_MS[clip] + 600);
        if (onSay) onSay(clip, true);
        return clip;
      },
      base: () => baseClip,
    };
  }

  const heroBtn = $('#hero-pet');
  if (heroBtn) {
    const vid = $('video', heroBtn), bubble = $('#hero-bubble');
    const LINES = {
      'click-wave': ['Hi! Both workers just reported done.', '嗨！两位 Worker 刚汇报完成。'],
      'click-pout': ['Hey! Stop poking, I am conducting!', '喂！别戳了，我在指挥呢！'],
    };
    let hideT = 0, lastClip = '';
    const show = () => {
      if (!lastClip) return;
      bubble.hidden = false;
      bubble.innerHTML = `<b>Artoria</b>${esc(T(LINES[lastClip]))}`;
      bubble.style.animation = 'none'; fitBubble(bubble); bubble.style.animation = '';
    };
    const pet = petCtl(vid, {
      onSay(clip, poked) {
        clearTimeout(hideT);
        if (!poked) { bubble.hidden = true; lastClip = ''; return; }
        lastClip = clip; show();
        hideT = setTimeout(() => { bubble.hidden = true; }, 3200);
      },
    });
    heroBtn.addEventListener('click', () => pet.poke());
    onLang(() => { if (!bubble.hidden) show(); });
  }

  const studioVid = $('#studio-video');
  if (studioVid) {
    const bubble = $('#studio-bubble'), pills = $$('#studio-pills .pillbtn');
    const SAY = {
      'idle-breathe': ['Claude & Gemini finished the build — poke me!', 'Claude 和 Gemini 已完成构建，戳戳我吧！'],
      'click-wave': ['Hi! Want the summary?', '嗨！要听总结吗？'],
      'state-conducting': ['Dispatching three workers. Hold on…', '正在派发三个 Worker，稍等…'],
      'state-happy': ['All green. The build passed!', '全绿！构建通过啦！'],
      'click-pout': ['Hey! I am working here!', '喂！我在工作呢！'],
    };
    let shown = 'idle-breathe';
    const say = (clip) => {
      shown = clip;
      bubble.textContent = T(SAY[clip]);
      bubble.style.animation = 'none'; fitBubble(bubble); bubble.style.animation = '';
    };
    if ('ResizeObserver' in window) new ResizeObserver(() => fitBubble(bubble)).observe($('#studio-stage'));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => fitBubble(bubble));
    const pet = petCtl(studioVid, { onSay: (clip) => say(clip) });
    pills.forEach((p) => p.addEventListener('click', () => {
      pills.forEach((x) => { x.classList.toggle('is-on', x === p); x.setAttribute('aria-pressed', String(x === p)); });
      pet.setBase(p.dataset.clip);
    }));
    $('#studio-poke').addEventListener('click', () => pet.poke());
    onLang(() => say(shown));
    say('idle-breathe');
  }

  /* ---------- delegation flow: wires + watchdog ---------- */
  const flow = $('#flow');
  if (flow) {
    const svg = $('.flow__wires', flow), gutter = $('.flow__gutter', flow), groups = $$('.wire', svg), desk = $('.node--desk', flow), workers = $$('.flow__workers .node', flow);
    const layout = () => {
      const s = gutter.getBoundingClientRect(), w = Math.round(s.width), h = Math.round(s.height);
      if (w < 10 || h < 10) return;
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      const dr = desk.getBoundingClientRect(), dy = dr.top + dr.height / 2 - s.top;
      groups.forEach((g, i) => {
        const r = workers[i].getBoundingClientRect(), y = r.top + r.height / 2 - s.top, m = w / 2;
        const d = `M0 ${dy.toFixed(1)}C${m} ${dy.toFixed(1)} ${m} ${y.toFixed(1)} ${w} ${y.toFixed(1)}`;
        const ps = $$('path', g);
        ps.forEach((p) => p.setAttribute('d', d));
        g.style.setProperty('--len', `${Math.ceil(ps[0].getTotalLength()) + 24}px`);
      });
    };
    if ('ResizeObserver' in window) new ResizeObserver(layout).observe(flow); else addEventListener('resize', layout);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
    layout();
    onLang(() => requestAnimationFrame(layout));

    const watch = $('#watch-time');
    let secs = 298;
    const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    setInterval(() => {
      if (document.hidden) return;
      secs -= 1;
      if (secs < 0) {
        secs = 299;
        desk.classList.add('is-ping');
        setTimeout(() => desk.classList.remove('is-ping'), 1400);
      }
      watch.textContent = fmt(secs);
    }, 1000);
  }

  /* ---------- quota router ---------- */
  const quota = $('#router-list');
  if (quota) {
    const rows = $$('li', quota), nextEl = $('#router-next'), logEl = $('#router-log');
    const name = (a) => (lang === 'zh' ? `账号 ${a}` : `Account ${a}`);
    const left = (r) => Number(r.dataset.left);
    const best = () => rows.filter((r) => !r.classList.contains('is-empty')).sort((a, b) => left(b) - left(a))[0] || null;
    let events = [{ k: 'init', to: 'B' }];
    const evText = (e) => {
      const to = e.to ? `${name(e.to)} (${left(rows.find((r) => r.dataset.acct === e.to))}%)` : '';
      if (e.k === 'init') return lang === 'zh' ? `Worker #3 已派给 ${to}` : `Worker #3 dispatched to ${to}`;
      const head = e.k === 'empty' ? (lang === 'zh' ? `${name(e.acct)} 已标记用完` : `${name(e.acct)} marked empty`) : (lang === 'zh' ? `${name(e.acct)} 已恢复` : `${name(e.acct)} restored`);
      if (!e.to) return `${head} → ${lang === 'zh' ? '所有账号都已用完，等待额度重置' : 'every account is empty, waiting for quota'}`;
      return `${head} → ${lang === 'zh' ? `下一个 Worker 派给 ${to}` : `next worker goes to ${to}`}`;
    };
    function paint() {
      const b = best();
      rows.forEach((r) => {
        const empty = r.classList.contains('is-empty');
        r.classList.toggle('is-next', r === b);
        $('.quota__name', r).textContent = name(r.dataset.acct);
        $('.quota__pct', r).textContent = empty ? '0%' : `${left(r)}%`;
        $('.quota__fill', r).style.setProperty('--v', empty ? '0' : String(left(r) / 100));
        const btn = $('.mini', r);
        btn.textContent = empty ? T(['Restore', '恢复']) : T(['Mark empty', '标记用完']);
        btn.setAttribute('aria-pressed', String(empty));
      });
      nextEl.classList.toggle('is-empty', !b);
      nextEl.textContent = b ? (lang === 'zh' ? `下一个 Worker → ${name(b.dataset.acct)}` : `Next worker → ${name(b.dataset.acct)}`) : T(['All accounts empty · waiting for quota', '所有账号额度用完 · 等待重置']);
      logEl.innerHTML = `<div>${T(['Policy: most remaining quota first, empty accounts skipped.', '策略：优先剩余额度最多的账号，自动跳过已用完的。'])}</div>${events.slice(0, 2).map((e, i) => `<div${i === 0 && events.length > 1 ? ' class="is-fresh"' : ''}>${esc(evText(e))}</div>`).join('')}`;
    }
    quota.addEventListener('click', (e) => {
      const btn = e.target.closest('.mini');
      if (!btn) return;
      const li = btn.closest('li');
      const empty = li.classList.toggle('is-empty');
      const b = best();
      events.unshift({ k: empty ? 'empty' : 'restore', acct: li.dataset.acct, to: b ? b.dataset.acct : null });
      events = events.slice(0, 3);
      paint();
    });
    onLang(paint);
    paint();
  }

  /* ---------- workshop ---------- */
  const wk = $('#wk-view');
  if (wk) {
    const steps = $$('#wk-steps .step');
    const set = (n) => {
      wk.dataset.state = String(n);
      steps.forEach((s) => {
        const on = s.dataset.step === String(n);
        s.classList.toggle('is-on', on);
        s.setAttribute('aria-selected', String(on));
        s.tabIndex = on ? 0 : -1;
      });
    };
    steps.forEach((s, i) => {
      s.addEventListener('click', () => set(s.dataset.step));
      s.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        const n = steps[(i + (e.key === 'ArrowRight' ? 1 : steps.length - 1)) % steps.length];
        n.focus(); set(n.dataset.step);
      });
    });
    /* chat bubbles hug their balanced lines */
    const msgs = $$('.msg', wk);
    const fitMsgs = () => msgs.forEach(fitBubble);
    if ('ResizeObserver' in window) new ResizeObserver(fitMsgs).observe(wk);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitMsgs);
    onLang(fitMsgs);
    $$('[data-go]', wk).forEach((b) => b.addEventListener('click', () => {
      if (b.hasAttribute('data-reset')) { REF.checkin = false; REF.opus = false; paintRefine(); }
      set(b.dataset.go);
    }));

    /* quick refinements: each pill rewrites the draft, then jumps to the diff */
    const REF = { checkin: false, opus: false };
    const every = (m) => [`Front desk check-in: every ${m} min`, `前台巡检：每 ${m} 分钟`];
    const note = (m) => [`Account B auto-assigned. Check-in every ${m} min. The front desk wakes on each worker_done.`, `自动分配账号 B，每 ${m} 分钟巡检；每个 Worker 汇报 worker_done 时唤醒前台。`];
    const WK = {
      audit: ['opus', ['Statistics audit · Codex · read-only, independent', '独立统计审计 · Codex · 只读 · 独立上下文'], ['Statistics audit · Claude Opus 4.6 · read-only, independent', '独立统计审计 · Claude Opus 4.6 · 只读 · 独立上下文']],
      'audit-run': ['opus', ['Codex · independent context', 'Codex · 独立上下文'], ['Claude Opus 4.6 · independent context', 'Claude Opus 4.6 · 独立上下文']],
      checkin: ['checkin', every(5), every(10)],
      'checkin-run': ['checkin', note(5), note(10)],
    };
    function paintRefine() {
      $$('[data-wk]', wk).forEach((el) => {
        const [flag, off, on] = WK[el.dataset.wk];
        $('.wk__line', el).innerHTML = nw(T(REF[flag] ? on : off));
        el.classList.toggle('is-refined', REF[flag]);
      });
      $$('[data-refine]', wk).forEach((b) => b.setAttribute('aria-pressed', String(REF[b.dataset.refine])));
    }
    $$('[data-refine]', wk).forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.refine;
      REF[k] = !REF[k];
      paintRefine();
      if (REF[k]) set(2);
    }));
    onLang(paintRefine);
    paintRefine();
  }

  /* ---------- dome gallery ---------- */
  const domesBox = $('#domes');
  if (domesBox) {
    const cards = $$('.dome-card', domesBox), tel = $('#telemetry');
    const AG = {
      artoria: { n: 'Artoria', c: 'var(--lilac)', spec: ['Front desk · Gemini 4 Neon', '前台 · Gemini 4 Neon'], fence: ['Only chat: the one voice you talk to', '仅对话：你唯一对话的那位'], anim: ['8s portrait loop with orbit rings', '8 秒肖像循环，带轨道环'] },
      gemini: { n: 'Gemini', c: 'var(--lilac)', spec: ['Research · Antigravity · Gemini 4 Neon', '调研 · Antigravity · Gemini 4 Neon'], fence: ['Read-only, or plot & preview', '只读，或画图与预览'], anim: ['5s bust loop, tilts with the pointer', '5 秒半身像循环，随指针倾斜'] },
      claude: { n: 'Claude', c: 'var(--gold)', spec: ['Engineering · Claude Code · Ultracode', '工程 · Claude Code · Ultracode'], fence: ['Writes code inside its own bay', '只在自己的舱里改代码'], anim: ['5s bust loop, tilts with the pointer', '5 秒半身像循环，随指针倾斜'] },
      grok: { n: 'Grok', c: 'var(--rose)', spec: ['Scout · its own dome on the duty desk', '侦察 · 值班台上有自己的穹顶'], fence: ['Fence is set per route', '权限围栏按分工单独设置'], anim: ['5s bust loop, tilts with the pointer', '5 秒半身像循环，随指针倾斜'] },
      kimi: { n: 'Kimi', c: 'var(--orchid)', spec: ['Analyst · its own dome on the duty desk', '分析 · 值班台上有自己的穹顶'], fence: ['Fence is set per route', '权限围栏按分工单独设置'], anim: ['5s bust loop, tilts with the pointer', '5 秒半身像循环，随指针倾斜'] },
    };
    let cur = 'artoria';
    const paint = (swap) => {
      const a = AG[cur];
      tel.innerHTML = `<span class="tel__who" style="color:${a.c}"><i class="dot" style="background:currentColor"></i><b style="color:var(--ink)">${a.n}</b></span><span><em>${T(['Specialty', '专长'])}</em>${nw(T(a.spec))}</span><span><em>${T(['Fence', '围栏'])}</em>${nw(T(a.fence))}</span><span><em>${T(['Signature', '动画'])}</em>${nw(T(a.anim))}</span>`;
      if (swap && !reduce.matches) { tel.classList.remove('is-swap'); void tel.offsetWidth; tel.classList.add('is-swap'); }
    };
    const pick = (key, focus) => {
      cur = key;
      cards.forEach((c) => {
        const on = c.dataset.agent === key;
        c.classList.toggle('is-on', on);
        c.setAttribute('aria-checked', String(on));
        c.tabIndex = on ? 0 : -1;
        if (on && focus) c.focus();
      });
      paint(true);
    };
    cards.forEach((c, i) => {
      c.tabIndex = c.classList.contains('is-on') ? 0 : -1;
      c.addEventListener('click', () => pick(c.dataset.agent));
      c.addEventListener('keydown', (e) => {
        if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
        e.preventDefault();
        const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : cards.length - 1;
        pick(cards[(i + step) % cards.length].dataset.agent, true);
      });
    });
    onLang(() => paint(false));
    paint(false);
  }

  /* ---------- real-app cinema ---------- */
  const cinView = $('#cin-view');
  if (cinView) {
    const img = $('#cin-img'), cap = $('#cin-cap'), tabs = $$('#cin-tabs .tab');
    const SCREENS = [
      { src: 'assets/screens/hero-showcase.png', w: 2880, h: 1720, fit: 'cover', alt: [img.alt, img.dataset.zhAlt], cap: ['The real window: bays on the sky bar, the front-desk chat in the middle, the duty desk on the right.', '真实窗口：顶栏三舱，中间是前台对话，右侧是值班台。'] },
      { src: 'assets/screens/gif-custom-bay-architect.gif', w: 960, h: 560, fit: 'cover', alt: ['The custom team workshop: a chat with the AI architect on the left and a live team blueprint on the right.', '自定义团队工坊：左边是和 AI 架构师的对话，右边是实时团队蓝图。'], cap: ['Chat with the team architect while the blueprint updates live. Up to 24 custom bays.', '和团队架构师聊天，蓝图实时更新。最多 24 个自定义舱。'] },
      { src: 'assets/screens/gif-duty-desk-ai.gif', w: 920, h: 620, fit: 'contain', alt: ['The duty desk inline AI editor: three routes on the left and the diff and undo walkthrough on the right.', '值班台内联 AI 编辑器：左侧三条分工，右侧是 Diff 与撤销的演示。'], cap: ['One sentence at the duty desk, a diff to read, one click to undo.', '在值班台写一句话，读一份 Diff，一键撤销。'] },
      { src: 'assets/screens/gif-duty-desk-domes.gif', w: 960, h: 312, fit: 'contain', alt: ['The duty desk with five animated agent domes in a row.', '值班台上一排五个会动的智能体穹顶。'], cap: ['Five agents, five animated domes that tilt with the pointer and show who is busy.', '五位智能体，五个会动的穹顶，随指针倾斜，谁在忙一目了然。'] },
    ];
    SCREENS[0].alt[1] = img.getAttribute('data-zh-alt');
    let idx = 0, swapT = 0;
    const cache = new Map();
    const warm = (i) => {
      if (cache.has(i)) return cache.get(i);
      const im = new Image(); im.src = SCREENS[i].src; im.decoding = 'async';
      cache.set(i, im);
      return im;
    };
    const paintCap = () => { cap.innerHTML = nw(T(SCREENS[idx].cap)); img.alt = T(SCREENS[idx].alt); };
    function show(i, focus) {
      if (i === idx && !focus) return;
      idx = i;
      tabs.forEach((t, k) => {
        const on = k === i;
        t.classList.toggle('is-on', on);
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        if (on && focus) t.focus();
      });
      const s = SCREENS[i], im = warm(i);
      clearTimeout(swapT);
      cinView.classList.add('is-swap');
      const commit = () => {
        img.src = s.src; img.width = s.w; img.height = s.h;
        cinView.dataset.fit = s.fit;
        paintCap();
        requestAnimationFrame(() => cinView.classList.remove('is-swap'));
      };
      swapT = setTimeout(() => { if (im.complete) commit(); else im.addEventListener('load', commit, { once: true }); }, reduce.matches ? 0 : 160);
    }
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => show(i));
      t.addEventListener('pointerenter', () => warm(i));
      t.addEventListener('focus', () => warm(i));
      t.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        show((i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length, true);
      });
    });
    onLang(paintCap);
    paintCap();
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 1800));
    addEventListener('load', () => idle(() => SCREENS.forEach((_, i) => warm(i))));
  }

  /* ---------- copy ---------- */
  {
    const btn = $('#copy'), code = $('#build');
    if (btn && code) {
      const label = $('span', btn);
      let done = false, t = 0;
      const paint = () => { label.textContent = done ? T(['Copied ✓', '已复制 ✓']) : T(['Copy', '复制']); btn.classList.toggle('is-done', done); };
      btn.addEventListener('click', async () => {
        const txt = $$('.ln', code).map((l) => l.textContent.replace(/^\$\s*/, '')).join('\n');
        try { await navigator.clipboard.writeText(txt); } catch {
          const ta = document.createElement('textarea');
          ta.value = txt; ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
          document.body.appendChild(ta); ta.select();
          try { document.execCommand('copy'); } catch { /* no clipboard */ }
          ta.remove();
        }
        done = true; paint();
        clearTimeout(t);
        t = setTimeout(() => { done = false; paint(); }, 1800);
      });
      onLang(paint);
      paint();
    }
  }

  /* ---------- reveal, videos, scroll-spy ---------- */
  const reveals = $$('[data-reveal]');
  if ('IntersectionObserver' in window && !reduce.matches) {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in');
      io.unobserve(e.target);
    }), { rootMargin: '0px 0px -6% 0px', threshold: 0.05 });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('is-in'));
  }

  const vids = $$('video');
  if (reduce.matches) {
    vids.forEach((v) => { v.removeAttribute('autoplay'); v.pause(); });
  } else if ('IntersectionObserver' in window) {
    const vio = new IntersectionObserver((entries) => entries.forEach((e) => {
      const v = e.target;
      if (e.isIntersecting && !document.hidden) v.play().catch(() => {}); else v.pause();
    }), { threshold: 0.15 });
    vids.forEach((v) => vio.observe(v));
    document.addEventListener('visibilitychange', () => { if (document.hidden) vids.forEach((v) => v.pause()); });
  }

  if ('IntersectionObserver' in window) {
    const links = $$('.nav__links a');
    const spy = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      links.forEach((a) => a.classList.toggle('is-here', a.getAttribute('href') === `#${e.target.id}`));
    }), { rootMargin: '-35% 0px -60% 0px' });
    ['workbench', 'architecture', 'companions', 'download'].forEach((id) => { const s = document.getElementById(id); if (s) spy.observe(s); });
  }

  /* ---------- boot ---------- */
  const qs = new URLSearchParams(location.search).get('lang');
  const saved = store.get('artoria-lang');
  const guess = (navigator.language || '').toLowerCase().startsWith('zh') ? 'zh' : 'en';
  const start = qs === 'zh' || qs === 'en' ? qs : saved === 'zh' || saved === 'en' ? saved : guess;
  applyLang(start, qs === 'zh' || qs === 'en' || !!saved);
})();
