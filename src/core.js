/* DSH 元素周期模型选择器 · v9 core
   数据 → 元素映射 → 列间杂化栏 → 真实化合物纵向渐变 → 可复用 UI 引擎 */
(function (global) {
  'use strict';

  const ELEMENTS_RAW = __ELEMENTS__;
  const COMPOUNDS_RAW = __COMPOUNDS__;
  /* v9 模型目录：唯一数据源。界面、映射、筛选项、胶囊、诊断与持久化都读这一份。 */
  const CATALOG_RAW = __CATALOG__;

  /* ------------------------------------------------------------------ data */
  const HYBRIDS = {
    sp: { label: 'sp', geo: '直线形', shape: 'linear', task: '单步问答', cn: '轻量' },
    sp2: { label: 'sp²', geo: '平面三角', shape: 'trigonal', task: '日常拆解', cn: '均衡' },
    sp3: { label: 'sp³', geo: '正四面体', shape: 'tetra', task: '多步推理', cn: '深入' },
    sp3d: { label: 'sp³d', geo: '三角双锥', shape: 'bipyramid', task: '复杂规划', cn: '极致' },
    sp3d2: { label: 'sp³d²', geo: '正八面体', shape: 'octa', task: '证明架构', cn: '研究' },
  };
  const LEVEL_CN = { minimal: '极轻', low: '轻量', medium: '均衡', high: '深入', xhigh: '极致', max: '最强', off: '思考关', on: '思考开' };
  const CATALOG_VERSION = (CATALOG_RAW && CATALOG_RAW.catalogVersion) || 'v9';
  const CATALOG_MODELS = (CATALOG_RAW && Array.isArray(CATALOG_RAW.models)) ? CATALOG_RAW.models : [];
  const DEFAULT_PROVIDER_GROUP = (CATALOG_RAW && CATALOG_RAW.defaultProviderGroup) || 'deepseek';
  const DEFAULT_MODEL_ID = (CATALOG_RAW && CATALOG_RAW.defaultModelId) || 'deepseek-flash';
  const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
  const NOBLE = new Set(['He', 'Ne', 'Ar', 'Kr', 'Xe', 'Rn', 'Og']);
  const ALKALI = new Set(['Li', 'Na', 'K', 'Rb', 'Cs', 'Fr']);
  const ALKALINE = new Set(['Be', 'Mg', 'Ca', 'Sr', 'Ba', 'Ra']);
  const FOUR = new Set(['Al', 'Ga', 'In', 'Tl']);

  const EL = new Map();
  const BY_Z = new Map();
  const CM = Object.create(null);
  let COMPOUNDS = [];

  function periodOf(z) {
    if (z <= 2) return 1;
    if (z <= 10) return 2;
    if (z <= 18) return 3;
    if (z <= 36) return 4;
    if (z <= 54) return 5;
    if (z <= 86) return 6;
    return 7;
  }

  function mappingSlots(e) {
    if (NOBLE.has(e.sym)) return [];
    if (e.block === 'd' || e.block === 'f') return [];
    if (e.z === 1) return ['sp', 'sp2', 'sp3'];
    if (e.block === 's') {
      if (ALKALI.has(e.sym)) return ['sp'];
      if (ALKALINE.has(e.sym)) return ['sp', 'sp2'];
      return ['sp'];
    }
    if (e.block === 'p') {
      if (e.sym === 'F') return ['sp'];
      if (e.period === 2) return ['sp', 'sp2', 'sp3'];
      if (FOUR.has(e.sym)) return ['sp', 'sp2', 'sp3', 'sp3d'];
      return ['sp', 'sp2', 'sp3', 'sp3d', 'sp3d2'];
    }
    return [];
  }

  function browseSlots(e) {
    if (e.block === 'd') return ['sp3d2'];
    return mappingSlots(e);
  }

  for (const row of ELEMENTS_RAW) {
    const [z, sym, en, zh, mass, shells, x, y, block, config] = row;
    const e = { z, sym, en, zh, mass, shells, x, y, block, config, period: periodOf(z) };
    e.hybrids = mappingSlots(e);
    e.browse = browseSlots(e);
    EL.set(sym, e);
    BY_Z.set(z, e);
  }

  for (const cmp of COMPOUNDS_RAW) {
    const list = (CM[cmp.sym] || (CM[cmp.sym] = {}));
    (list[cmp.hyb] || (list[cmp.hyb] = [])).push(cmp);
    COMPOUNDS.push(cmp);
  }

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }
  function svg(tag, attrs) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const k in attrs) node.setAttribute(k, attrs[k]);
    return node;
  }
  function sup(n) { return String(n).split('').map((d) => SUP[d]).join(''); }
  function prettyConfig(c) { return String(c).replace(/([spdf])(\d+)/g, (m, l, d) => l + sup(d)); }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function normHex(hex) {
    if (typeof hex !== 'string') return null;
    let h = hex.trim().toUpperCase();
    if (/^#[0-9A-F]{3}$/.test(h)) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3];
    return /^#[0-9A-F]{6}$/.test(h) ? h : null;
  }
  function rgbOf(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function lumOf(rgb) {
    const ch = rgb.map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  }
  function labelLevel(level) { return LEVEL_CN[level] || level; }
  /* DeepSeek 的思考开关在界面显示为中文，内部仍保留接口原值 off / on。 */
  function levelLabel(level) {
    if (level === 'off') return '思考关';
    if (level === 'on') return '思考开';
    return level;
  }
  function billingLabel(model) {
    if (!model) return '—';
    if (model.billingNote) return model.billingNote;
    if (model.billingMultiplier == null) return '—';
    return '×' + Number(model.billingMultiplier).toFixed(2);
  }
  function normalizeModelName(name) {
    return String(name || '').toLowerCase().replace(/×[0-9.]+/g, '').replace(/[^a-z0-9\u4e00-\u9fff]/g, '');
  }
  /* 白名单里的 DeepSeek 只显示思考关 / 思考开；真实宿主可能声明 off / low / high / max。
     写回时优先用合法原值，读回时把宿主值折回这两档用于显示。 */
  function hostEffortOf(model, level) {
    if (!level) return level;
    const host = (model && model.hostLevels) || [];
    if (!host.length || host.indexOf(level) >= 0) return level;
    if (level === 'on') {
      if (host.indexOf('high') >= 0) return 'high';
      if (host.indexOf('max') >= 0) return 'max';
      return host[host.length - 1];
    }
    if (level === 'off') return host.indexOf('off') >= 0 ? 'off' : host[0];
    return level;
  }
  function displayLevelOf(model, level) {
    if (!level || !model || !model.levels) return level;
    if (model.levels.indexOf(level) >= 0) return level;
    if (model.providerKey === 'deepseek') {
      if ((level === 'on' || level === 'high' || level === 'max') && model.levels.indexOf('on') >= 0) return 'on';
      if ((level === 'off' || level === 'minimal') && model.levels.indexOf('off') >= 0) return 'off';
    }
    return level;
  }
  function orbital(shape, cls) {
    const n = { linear: 2, trigonal: 3, tetra: 4, bipyramid: 5, octa: 6 }[shape] || 2;
    const s = svg('svg', { viewBox: '0 0 20 20', class: cls || 'orb', 'aria-hidden': 'true', focusable: 'false' });
    for (let i = 0; i < n; i += 1) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / n;
      s.append(svg('line', {
        x1: 10 + Math.cos(a) * 2.1, y1: 10 + Math.sin(a) * 2.1,
        x2: 10 + Math.cos(a) * 6.3, y2: 10 + Math.sin(a) * 6.3,
        stroke: 'currentColor', 'stroke-width': '1.15', 'stroke-linecap': 'round', opacity: '.75',
      }));
      s.append(svg('circle', { cx: 10 + Math.cos(a) * 7.3, cy: 10 + Math.sin(a) * 7.3, r: '.95', fill: 'currentColor', opacity: '.65' }));
    }
    s.append(svg('circle', { cx: 10, cy: 10, r: '1.35', fill: 'currentColor' }));
    return s;
  }
  function checkIcon() {
    const s = svg('svg', { viewBox: '0 0 12 12', class: 'elx-hyb-check', 'aria-hidden': 'true', focusable: 'false' });
    s.append(svg('path', {
      d: 'm2.7 6.2 2.2 2.2 4.4-4.7', fill: 'none', stroke: 'currentColor',
      'stroke-width': '1.5', 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
    }));
    return s;
  }

  /* ------------------------------------------------------------------ css */
  const CSS = `
.elx-root{
  --bg:var(--dsw-alias-bg-base,#FFFFFF);--bg-soft:var(--dsw-alias-bg-layer-2,#FAFBFC);
  --ink:var(--dsw-alias-label-primary,#0E1319);--ink-2:var(--dsw-alias-label-secondary,#3F4750);
  --muted:var(--dsw-alias-label-caption,#6E7783);--faint:#A1A9B3;
  --line:var(--dsw-alias-border-l2,rgba(14,19,25,.075));--line-2:rgba(14,19,25,.14);--line-3:rgba(14,19,25,.24);
  --accent:#4B63E6;--accent-ink:#3549C4;--accent-wash:rgba(75,99,230,.085);--accent-line:rgba(75,99,230,.36);
  --grad-end:#FFFFFF;
  --sans:-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;
  --mono:ui-monospace,"SF Mono",SFMono-Regular,Consolas,"Liberation Mono",monospace;
  --ease:cubic-bezier(.22,1,.36,1);--ease-out:cubic-bezier(.4,0,.2,1);
  /* Motion tokens. --mt is the global duration multiplier written by the
     motion presets; --spring is a real spring easing generated at runtime
     (WAAPI linear() sampling), not a bezier approximation. */
  --mt:1;--spring:cubic-bezier(.16,1,.3,1);--spring-soft:cubic-bezier(.24,1.02,.36,1);
  --d-panel:420ms;--d-rail:320ms;--d-grid:420ms;--d-item:260ms;
  color:var(--ink);font-family:var(--sans);
  -webkit-tap-highlight-color:transparent;
}
.elx-root[data-mode="dark"]{
  --bg:#171D25;--bg-soft:#1C232C;--ink:#EEF1F5;--ink-2:#C6CDD6;--muted:#98A1AC;--faint:#68717C;
  --line:rgba(255,255,255,.08);--line-2:rgba(255,255,255,.17);--line-3:rgba(255,255,255,.28);
  --accent:#8FA3FF;--accent-ink:#B9C5FF;--accent-wash:rgba(143,163,255,.14);--accent-line:rgba(143,163,255,.4);
  --grad-end:#0E1116;
}
.elx-root [data-p="deepseek"]{--accent:#4B63E6;--accent-ink:#3549C4;--accent-wash:rgba(75,99,230,.09);--accent-line:rgba(75,99,230,.38)}
.elx-root [data-p="workbuddy"]{--accent:#B2682B;--accent-ink:#8E4E18;--accent-wash:rgba(178,104,43,.1);--accent-line:rgba(178,104,43,.38)}
.elx-root[data-mode="dark"] [data-p="deepseek"]{--accent:#9FB0FF;--accent-ink:#C3CEFF;--accent-wash:rgba(159,176,255,.15);--accent-line:rgba(159,176,255,.42)}
.elx-root[data-mode="dark"] [data-p="workbuddy"]{--accent:#E7B183;--accent-ink:#F0C69E;--accent-wash:rgba(231,177,131,.15);--accent-line:rgba(231,177,131,.42)}
.elx-root,.elx-root *{box-sizing:border-box}
.elx-root button{font:inherit;color:inherit;background:none;border:0;padding:0}
.elx-root :focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:8px}
.elx-trigger-root{display:inline-flex}
.elx-host{display:inline-flex;align-items:center;min-width:0}
.elx-host-trigger{display:inline-flex}
.elx-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}

/* pill */
.elx-pill{
  display:inline-flex;align-items:center;gap:7px;height:30px;padding:0 9px 0 5px;
  border:1px solid var(--line-2);border-radius:999px;background:var(--bg);color:var(--ink);
  cursor:pointer;white-space:nowrap;
  transition:border-color .18s var(--ease),box-shadow .18s var(--ease),background-color .3s var(--ease);
}
.elx-pill:hover{border-color:var(--line-3)}
.elx-pill[aria-expanded="true"]{border-color:var(--accent-line);box-shadow:0 0 0 3px var(--accent-wash)}
.elx-pill .badge{
  display:grid;place-items:center;width:20px;height:20px;border-radius:6px;flex:none;
  background:var(--accent-wash);color:var(--accent-ink);font-size:10.5px;font-weight:650;letter-spacing:-.01em;
}
.elx-pill .mid{font-family:var(--mono);font-size:9.5px;letter-spacing:-.01em;color:var(--muted)}
.elx-pill .name{font-size:11px;font-weight:560;max-width:170px;overflow:hidden;text-overflow:ellipsis}
.elx-pill .chev{color:var(--faint);flex:none;transition:transform .24s var(--ease)}
.elx-pill[aria-expanded="true"] .chev{transform:rotate(180deg)}
.elx-pill.is-pulse{animation:elxPulse .48s var(--ease)}
@keyframes elxPulse{0%{transform:scale(1)}38%{transform:scale(1.014)}100%{transform:scale(1)}}

/* backdrop layers */
.elx-theme{position:fixed;inset:0;z-index:0;pointer-events:none;overflow:hidden}
.elx-grad{position:absolute;inset:0;opacity:0;will-change:opacity;background-repeat:no-repeat}
.elx-grad.g1{z-index:1}
.elx-grad.g2{z-index:2}

/* panel */
.elx-panel{
  position:fixed;left:50%;bottom:88px;z-index:2147482000;pointer-events:auto;
  width:min(1280px,calc(100vw - 40px));max-height:calc(100dvh - 150px);
  display:flex;flex-direction:column;overflow:hidden;
  background:var(--bg);border:1px solid var(--line-2);border-radius:26px;
  box-shadow:0 34px 90px -40px rgba(9,14,22,.38),0 2px 8px rgba(9,14,22,.05);
  opacity:0;transform:translateX(-50%) translateY(12px) scale(.985);
  transition:background-color calc(.3s * var(--mt)) var(--ease),border-color calc(.3s * var(--mt)) var(--ease);
  will-change:opacity,transform;
}
.elx-root[data-mode="dark"] .elx-panel{box-shadow:0 40px 100px -40px rgba(0,0,0,.75),0 0 0 1px rgba(255,255,255,.03)}
.elx-panel[hidden]{display:none}
.elx-panel.is-in{opacity:1;transform:translateX(-50%) translateY(0) scale(1)}

.elx-head{flex:none;display:flex;align-items:flex-start;justify-content:space-between;gap:16px;padding:14px 20px 8px}
.elx-heading{min-width:0}
.elx-eyebrow{margin:0 0 4px;font-size:9px;letter-spacing:.17em;text-transform:uppercase;color:var(--faint);white-space:nowrap}
.elx-title{margin:0;font-size:16px;font-weight:600;letter-spacing:-.018em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.elx-title-sep{margin:0 8px;color:var(--faint);font-weight:400}
.elx-title-now{font-size:11.5px;font-weight:500;letter-spacing:0;color:var(--muted)}
.elx-tools{display:flex;align-items:center;gap:9px;flex:none}
.elx-seg{display:inline-flex;gap:2px;padding:2px;border-radius:999px;background:rgba(14,19,25,.055);transition:background-color .3s}
.elx-root[data-mode="dark"] .elx-seg{background:rgba(255,255,255,.07)}
.elx-seg button{height:24px;padding:0 11px;border-radius:999px;font-size:10.5px;color:var(--muted);cursor:pointer;transition:background-color .2s var(--ease),color .2s var(--ease),box-shadow .2s var(--ease)}
.elx-seg button:hover{color:var(--ink)}
.elx-seg button[aria-pressed="true"]{background:var(--bg);color:var(--ink);box-shadow:0 1px 2px rgba(9,14,22,.1)}
.elx-root[data-mode="dark"] .elx-seg button[aria-pressed="true"]{background:#232A33;box-shadow:0 1px 2px rgba(0,0,0,.4)}
.elx-icon{display:grid;place-items:center;width:28px;height:28px;border-radius:9px;color:var(--muted);cursor:pointer;transition:background-color .16s var(--ease),color .16s var(--ease)}
.elx-icon:hover{background:rgba(14,19,25,.05);color:var(--ink)}
.elx-root[data-mode="dark"] .elx-icon:hover{background:rgba(255,255,255,.07)}

/* table */
.elx-body{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;overflow:hidden}
.elx-tablewrap{flex:1 1 auto;min-height:110px;padding:1px 20px 4px;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:rgba(14,19,25,.16) transparent}
.elx-root[data-mode="dark"] .elx-tablewrap{scrollbar-color:rgba(255,255,255,.18) transparent}
.elx-table{
  position:relative;display:grid;gap:4px;--cell-h:56px;
  grid-template-columns:repeat(18,minmax(0,1fr));
  grid-template-rows:repeat(7,var(--cell-h,56px)) 10px repeat(2,var(--cell-h,56px));
}
/* Element cell: one inner content layer, 6/7/5 safe inset, three stable rows.
   The base rule is scoped through .elx-root because the generic button reset
   (.elx-root button{padding:0;border:0}) otherwise wins on specificity. */
.elx-root .el{
  position:relative;display:block;min-width:0;overflow:hidden;
  padding:6px clamp(6px,.55vw,8px) 5px;
  border:1px solid var(--line);border-radius:10px;background:var(--bg);
  color:var(--ink);text-align:left;cursor:pointer;
  transition:border-color .16s var(--ease),background-color calc(.24s * var(--mt)) var(--ease),box-shadow .2s var(--ease),opacity calc(.22s * var(--mt)) var(--ease),color .3s var(--ease),transform calc(.2s * var(--mt)) var(--spring);
}
.elx-root .el:active{transform:scale(.982)}
.el-in{display:grid;grid-template-rows:auto minmax(0,1fr) auto;gap:1px;height:100%;min-width:0}
.el:hover{border-color:var(--line-3);background-image:linear-gradient(rgba(14,19,25,.022),rgba(14,19,25,.022))}
.elx-root[data-mode="dark"] .el:hover{background-image:linear-gradient(rgba(255,255,255,.035),rgba(255,255,255,.035))}
.el.is-mapped{border-color:var(--line-2)}
.el.is-noLevel{border-style:dashed;border-color:var(--line-2)}
.el.is-reserved{opacity:.56}
.el.is-faded{opacity:.26}
.el.is-current.is-faded{opacity:.62}
.el.is-current{border-color:var(--accent-line);box-shadow:0 0 0 1px var(--accent-line)}
.el.is-selected{border-color:var(--accent);box-shadow:0 0 0 1.5px var(--accent),0 3px 10px -4px var(--accent-wash);z-index:2;opacity:1}
.el:focus-visible{outline:none;border-color:var(--accent);box-shadow:0 0 0 2px var(--accent-wash),0 0 0 3px var(--accent-line)}
.el-top{display:flex;justify-content:space-between;align-items:baseline;gap:2px;padding:0 1px;font-family:var(--mono);font-size:7.4px;line-height:1;color:var(--muted);font-variant-numeric:tabular-nums;letter-spacing:-.03em;white-space:nowrap}
.el-sym{font-size:18px;font-weight:600;line-height:1;align-self:center;justify-self:start;letter-spacing:-.015em;padding-left:1px}
.el[data-long="1"] .el-sym{font-size:17px}
.el-cfg{font-family:var(--mono);font-size:7px;line-height:1.12;color:var(--muted);letter-spacing:-.025em;word-break:normal;overflow-wrap:normal;padding:0 0 0 1px;font-variant-numeric:tabular-nums}
.el-cfg[data-long="1"]{font-size:6.3px;letter-spacing:-.045em}
.el.is-reserved .el-sym{color:var(--muted)}
.el.is-dim-hide{opacity:.22}
.el.flash{animation:elxFlash .5s var(--ease)}
@keyframes elxFlash{0%{box-shadow:0 0 0 1.5px var(--accent),0 0 0 4px var(--accent-wash)}100%{box-shadow:0 0 0 1.5px var(--accent)}}
.fblabel{display:flex;flex-direction:column;justify-content:center;font-size:8.5px;line-height:1.35;letter-spacing:.05em;color:var(--faint);padding-left:2px;white-space:nowrap}
.fblabel b{font-weight:500;font-size:8.5px;color:var(--muted)}
.fblabel span{font-family:var(--mono);font-size:7px}

/* inline rail */
.elx-rail{
  grid-row:1 / 11;align-self:start;z-index:3;min-width:0;max-height:100%;
  display:flex;flex-direction:column;gap:7px;padding:13px;
  border:1px solid var(--line-2);border-radius:16px;background:var(--bg);
  box-shadow:0 14px 36px -26px rgba(9,14,22,.5);
}
.elx-root[data-mode="dark"] .elx-rail{box-shadow:0 18px 44px -26px rgba(0,0,0,.8)}
.elx-rail[hidden]{display:none}
/* Rail entrance / item stagger / drawer slide are driven from js (WAAPI) so a
   new selection can interrupt the previous one instead of replaying a keyframe
   from zero. The classes stay as stable hooks for tooling. */
.elx-rail-scroll{display:flex;flex-direction:column;gap:7px;min-height:0;flex:1 1 auto;overflow:auto;scrollbar-width:none;overscroll-behavior:contain}
.elx-rail-scroll::-webkit-scrollbar{display:none}
.elx-rail-head{display:flex;align-items:flex-start;justify-content:space-between;gap:7px}
.elx-rail-el{display:flex;align-items:baseline;gap:6px;min-width:0}
.elx-rail-el b{font-size:21px;font-weight:600;line-height:1;letter-spacing:-.02em}
.elx-rail-el span{font-size:9.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.elx-tag{flex:none;font-size:8px;letter-spacing:.04em;color:var(--muted);border:1px solid var(--line-2);border-radius:999px;padding:2px 6px;white-space:nowrap}
.elx-tag[data-mode="model"]{color:var(--accent-ink);border-color:var(--accent-line);background:var(--accent-wash)}
.elx-rail-model{display:flex;align-items:flex-start;gap:5px;font-size:11px;line-height:1.3;min-width:0;margin-top:-2px}
.elx-rail-model i{width:4.5px;height:4.5px;border-radius:50%;background:var(--accent);flex:none;margin-top:4px}
.elx-rail-model div{display:flex;flex-direction:column;gap:1px;min-width:0}
.elx-rail-model b{font-weight:560;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.elx-rail-model span{font-size:8.5px;color:var(--faint);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.elx-rail-model.is-empty{display:block;font-size:11px;font-weight:560;color:var(--muted)}
.elx-rail-meta{font-family:var(--mono);font-size:7.6px;line-height:1.3;color:var(--faint);margin-top:-3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.elx-rail-note{margin:0;font-size:9.5px;line-height:1.45;color:var(--muted)}
.elx-rail-sec{display:flex;justify-content:space-between;align-items:baseline;gap:6px;margin-top:1px;font-size:7.5px;letter-spacing:.13em;text-transform:uppercase;color:var(--faint)}
.elx-rail-sec em{font-style:normal;letter-spacing:0;text-transform:none;font-size:8px}
.elx-hybs,.elx-cmps{display:flex;flex-direction:column;gap:2px}
.elx-hyb{display:flex;align-items:center;gap:7px;padding:5px 5px;border:1px solid transparent;border-radius:9px;text-align:left;cursor:pointer;transition:background-color .16s var(--ease),border-color .16s var(--ease),transform calc(.18s * var(--mt)) var(--spring)}
.elx-hyb:active:not(.is-off){transform:scale(.985)}
.elx-hyb:hover{background:rgba(14,19,25,.04)}
.elx-root[data-mode="dark"] .elx-hyb:hover{background:rgba(255,255,255,.05)}
.elx-hyb[aria-pressed="true"]{border-color:var(--accent-line);background:var(--accent-wash)}
.elx-hyb .orb{width:16px;height:16px;flex:none;color:var(--faint)}
.elx-hyb[aria-pressed="true"] .orb{color:var(--accent-ink)}
.elx-hyb-main{display:flex;flex-direction:column;gap:0;flex:1;min-width:0}
.elx-hyb-main b{font-size:10.5px;font-weight:560;line-height:1.25}
.elx-hyb-main span{font-size:8.5px;color:var(--faint);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.elx-hyb-lv{font-family:var(--mono);font-size:8.5px;color:var(--muted);letter-spacing:.01em;flex:none}
.elx-hyb[aria-pressed="true"] .elx-hyb-lv{color:var(--accent-ink)}
.elx-hyb-check{width:9px;height:9px;flex:none;color:var(--accent-ink);margin-left:-2px}
.elx-hyb.is-off{cursor:default;opacity:.4}
.elx-hyb.is-off:hover{background:none}
.elx-cmp{display:flex;align-items:center;gap:7px;padding:4px 5px;border:1px solid transparent;border-radius:9px;text-align:left;cursor:pointer;transition:background-color .16s var(--ease),border-color .16s var(--ease),transform calc(.18s * var(--mt)) var(--spring)}
.elx-cmp:active{transform:scale(.99)}
.elx-cmp:hover{background:rgba(14,19,25,.04)}
.elx-root[data-mode="dark"] .elx-cmp:hover{background:rgba(255,255,255,.05)}
.elx-cmp[aria-pressed="true"]{border-color:var(--line-3);background:rgba(14,19,25,.035)}
.elx-root[data-mode="dark"] .elx-cmp[aria-pressed="true"]{background:rgba(255,255,255,.055)}
.elx-sw{width:14px;height:14px;flex:none;border-radius:4px;border:1px solid var(--line-2);background:#fff}
.elx-sw.is-none{background:repeating-linear-gradient(45deg,#fff 0 2.5px,rgba(14,19,25,.1) 2.5px 4.5px)}
.elx-cmp-main{display:flex;flex-direction:column;gap:0;min-width:0}
.elx-cmp-main b{font-size:10px;font-weight:560;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.elx-cmp-main span{font-size:8px;line-height:1.3;color:var(--faint);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.elx-cmp-src{display:block;font-size:7.5px;color:var(--faint);opacity:.85;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.elx-rail-empty{margin:0;font-size:9px;line-height:1.45;color:var(--faint)}
.elx-rail-foot{margin-top:auto;padding-top:5px;display:flex;flex-wrap:wrap;gap:3px 8px;align-items:center;font-size:8.5px;color:var(--faint)}
.elx-rail-foot .elx-link{font-size:8.5px}
.elx-theme-chip{display:inline-flex;align-items:center;gap:5px;min-width:0;color:var(--muted);font-size:8.5px}
.elx-theme-chip i{width:9px;height:9px;border-radius:3px;border:1px solid var(--line-2);flex:none}
.elx-link{color:var(--accent-ink);text-decoration:underline;text-underline-offset:2px;cursor:pointer;font-size:9px}

/* drawer (narrow) */
.elx-drawer{flex:none;padding:0 20px 10px;max-height:min(46vh,420px);overflow:auto;display:none}
.elx-drawer.is-on{display:block}
.elx-drawer .elx-rail{grid-row:auto;align-self:auto;width:100%;max-width:560px;margin:0 auto;max-height:none;border:1px solid var(--line-2);box-shadow:0 -10px 30px -24px rgba(9,14,22,.35)}
.elx-drawer-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:2px 2px 6px;font-size:9.5px;color:var(--muted)}
.elx-drawer-head b{font-weight:560;color:var(--ink);font-size:10px}

/* footer */
.elx-foot{flex:none;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:6px 20px 7px;border-top:1px solid var(--line);font-size:9px;color:var(--faint)}
.elx-foot-left{display:flex;align-items:center;gap:8px;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.elx-foot-right{display:flex;align-items:center;gap:10px;flex:none}
.elx-foot .elx-link{font-size:9px}
.elx-foot .warn{color:#A05A12}
.elx-root[data-mode="dark"] .elx-foot .warn{color:#E7B183}
.elx-foot .elx-hint{font-size:8.5px;color:var(--faint);letter-spacing:.01em}
.elx-foot-theme{display:inline-flex;align-items:center;gap:5px;min-width:0;color:var(--muted);font-size:8.5px}
.elx-foot-theme i{width:9px;height:9px;border-radius:3px;border:1px solid var(--line-2);flex:none}
.elx-foot-theme .elx-link{font-size:8.5px}

/* tooltip */
.elx-tip{
  position:fixed;left:0;top:0;z-index:2147482100;pointer-events:none;width:max-content;max-width:274px;
  padding:9px 11px;border:1px solid var(--line-2);border-radius:12px;background:var(--bg);color:var(--ink-2);
  box-shadow:0 18px 44px -20px rgba(9,14,22,.45),0 1px 2px rgba(9,14,22,.04);
  font-size:10px;line-height:1.45;opacity:0;transform:translate3d(0,0,0);
  transition:opacity .16s var(--ease-out),transform calc(.22s * var(--mt)) cubic-bezier(.2,.92,.28,1);will-change:transform,opacity;
}
.elx-tip.is-in{opacity:1}
.elx-tip b{font-weight:600;color:var(--ink)}
.elx-tip .tip-model{display:flex;align-items:center;gap:5px;margin-top:3px;font-size:10px;color:var(--ink)}
.elx-tip .tip-model i{width:4.5px;height:4.5px;border-radius:50%;background:var(--accent);flex:none}
.elx-tip .tip-model.is-empty{color:var(--muted)}
.elx-tip .tip-mono{margin-top:3px;font-family:var(--mono);font-size:8.5px;color:var(--faint)}
.elx-tip .tip-hint{margin-top:4px;font-size:8.5px;color:var(--faint)}

/* toast */
.elx-toast{
  position:fixed;left:50%;top:16px;z-index:2147482200;transform:translate(-50%,-8px);
  display:flex;align-items:center;gap:7px;max-width:min(560px,calc(100vw - 32px));
  padding:8px 13px;border-radius:999px;background:#11161D;color:#F7F8FA;
  font-size:10.5px;line-height:1.3;box-shadow:0 12px 30px -12px rgba(0,0,0,.5);
  opacity:0;pointer-events:none;transition:opacity calc(.22s * var(--mt)) var(--ease),transform calc(.28s * var(--mt)) var(--spring);will-change:transform,opacity;
}
.elx-toast.is-in{opacity:1;transform:translate(-50%,0)}
.elx-toast i{width:6px;height:6px;border-radius:50%;background:#8FA3FF;flex:none}
.elx-toast .tone-ok i{background:#6BD3A0}
.elx-toast .tone-warn i{background:#E7B183}

/* dialogs */
.elx-dialog{
  width:min(820px,calc(100vw - 36px));max-height:82dvh;padding:0;margin:auto;
  border:1px solid var(--line-2);border-radius:20px;background:var(--bg);color:var(--ink);
  box-shadow:0 50px 120px -40px rgba(0,0,0,.5);overflow:hidden;
}
.elx-dialog::backdrop{background:rgba(9,13,19,.34);backdrop-filter:blur(3px)}
.elx-dialog[open]{display:flex;flex-direction:column}
.elx-dialog:focus{outline:none}
.elx-dlg-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 18px;border-bottom:1px solid var(--line);flex:none}
.elx-dlg-head h2{margin:0;font-size:13px;font-weight:600}
.elx-dlg-head p{margin:2px 0 0;font-size:9.5px;color:var(--muted)}
.elx-dlg-body{padding:14px 18px 18px;overflow:auto;font-size:11px;line-height:1.6;color:var(--ink-2)}
.elx-dlg-body h3{margin:14px 0 6px;font-size:9px;letter-spacing:.09em;text-transform:uppercase;color:var(--faint);font-weight:500}
.elx-dlg-body p{margin:5px 0;color:var(--muted)}
.elx-dlg-body table{width:100%;border-collapse:collapse;font-size:9.5px}
.elx-dlg-body th{position:sticky;top:0;text-align:left;font-weight:500;color:var(--faint);font-size:8.5px;letter-spacing:.05em;padding:4px 8px 5px 0;border-bottom:1px solid var(--line);background:var(--bg);z-index:1}
.elx-dlg-body td{padding:4px 8px 4px 0;border-bottom:1px solid var(--line);vertical-align:top}
.elx-dlg-body td.mono{font-family:var(--mono);font-size:8.5px;color:var(--muted)}
.elx-dlg-body .ok{color:#1E7A4E}
.elx-root[data-mode="dark"] .elx-dlg-body .ok{color:#7BD3A4}
.elx-dlg-body .warn{color:#A05A12}
.elx-root[data-mode="dark"] .elx-dlg-body .warn{color:#E7B183}
.elx-dlg-body .sw-cell{display:inline-block;width:10px;height:10px;border-radius:3px;border:1px solid var(--line-2);vertical-align:-1px;margin-right:4px}

/* selection ping (one node per click, removed when the tween ends) */
.elx-ping{position:fixed;z-index:2147482300;pointer-events:none;border:1.5px solid var(--accent);border-radius:11px;box-shadow:0 0 0 3px var(--accent-wash);will-change:transform,opacity}

/* motion hud */
.elx-lab{
  position:fixed;left:14px;top:8px;z-index:2147482400;width:298px;max-width:calc(100vw - 28px);
  padding:10px 12px 10px;border:1px solid var(--line-2);border-radius:16px;background:var(--bg);color:var(--ink);
  box-shadow:0 30px 70px -40px rgba(9,14,22,.55),0 1px 2px rgba(9,14,22,.05);
  opacity:0;transform:translateY(-10px) scale(.985);will-change:transform,opacity;
}
.elx-lab[hidden]{display:none}
.elx-lab.is-in{opacity:1;transform:none}
.elx-lab-head{display:flex;align-items:baseline;gap:7px;margin-bottom:9px}
.elx-lab-head b{font-size:11.5px;font-weight:650;letter-spacing:-.01em}
.elx-lab-head span{font-size:8.5px;font-family:var(--mono);color:var(--faint)}
.elx-lab-head .x{margin-left:auto;align-self:center;width:20px;height:20px;border-radius:6px;display:grid;place-items:center;color:var(--muted);cursor:pointer}
.elx-lab-head .x:hover{background:rgba(14,19,25,.05);color:var(--ink)}
.elx-root[data-mode="dark"] .elx-lab-head .x:hover{background:rgba(255,255,255,.08)}
.elx-lab-row{display:flex;gap:3px;margin-bottom:9px}
.elx-root .elx-lab-chip{height:22px;padding:0 9px;border-radius:999px;border:1px solid var(--line-2);font-size:10px;color:var(--muted);cursor:pointer;transition:background-color .16s var(--ease),border-color .16s var(--ease),color .16s var(--ease),transform .18s var(--spring)}
.elx-root .elx-lab-chip:active{transform:scale(.96)}
.elx-root .elx-lab-chip[aria-pressed="true"]{background:var(--accent-wash);border-color:var(--accent-line);color:var(--accent-ink);font-weight:600}
.elx-lab-field{display:grid;grid-template-columns:32px 1fr 42px;align-items:center;gap:8px;font-size:9.5px;color:var(--muted);margin-bottom:5px}
.elx-lab-field input{width:100%;height:14px;accent-color:var(--accent);cursor:pointer}
.elx-lab-field output{font-family:var(--mono);font-size:8.5px;color:var(--ink);text-align:right}
.elx-lab-bars{display:flex;align-items:flex-end;gap:1px;height:28px;margin:10px 0 5px;border-bottom:1px solid var(--line)}
.elx-lab-bars i{flex:1 1 auto;min-width:1px;height:2px;background:var(--line-3);border-radius:1px 1px 0 0;transition:height .2s var(--ease-out),background-color .2s var(--ease-out)}
.elx-lab-bars i.is-over{background:#DDA05C}
.elx-root[data-mode="dark"] .elx-lab-bars i{background:rgba(255,255,255,.3)}
.elx-root[data-mode="dark"] .elx-lab-bars i.is-over{background:#E7B183}
.elx-lab-stat{display:flex;justify-content:space-between;gap:6px;font-family:var(--mono);font-size:8.5px;color:var(--faint)}
.elx-lab-stat b{color:var(--ink);font-weight:600}
.elx-lab-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:10px}
.elx-root .elx-lab-play{height:26px;padding:0 11px;border-radius:8px;background:var(--ink);color:var(--bg);font-size:10px;font-weight:600;cursor:pointer;transition:transform .18s var(--spring),opacity .18s var(--ease)}
.elx-root .elx-lab-play:active{transform:scale(.97)}
.elx-root .elx-lab-play[disabled]{opacity:.45;cursor:default}
.elx-lab-note{font-size:8px;line-height:1.4;color:var(--faint);margin:7px 0 0}

@supports (corner-shape: squircle){
  .el,.elx-panel,.elx-rail,.elx-pill,.elx-dialog,.elx-seg,.elx-hyb,.elx-cmp,.elx-sw,.elx-tip{corner-shape:squircle}
}

/* narrow */
@media (max-width:1100px){
  .elx-panel{width:calc(100vw - 20px);bottom:10px;max-height:calc(100dvh - 20px);border-radius:22px}
  .elx-head{padding:14px 14px 8px}
  .elx-tablewrap{padding:1px 14px 4px}
  .elx-foot{padding:7px 14px 8px}
  .elx-drawer{padding:0 14px 8px}
  .elx-title-now{display:none}
  .elx-foot .elx-hint{display:none}
}
@media (max-width:720px){
  .elx-head{flex-wrap:wrap;gap:8px}
  .elx-tools{width:100%;justify-content:space-between}
  .elx-seg button{padding:0 9px}
  .elx-foot .elx-foot-left{max-width:46%}
}
@media (prefers-reduced-motion:reduce){
  .elx-root *,.elx-root *::before,.elx-root *::after{transition-duration:.01ms!important;animation-duration:.01ms!important}
}
`;

  /* ---------------------------------------------------------------- motion
     One motion model for the whole UI. Three things live here:
       1. a duration multiplier (--mt) so every transition can be slowed or
          stopped from one place;
       2. a real damped-spring easing, solved numerically and emitted as a
          css linear() easing — WAAPI accepts it, so overshoot is genuine
          instead of a bezier faking it;
       3. a wrapper that cancels the previous tween on the same node before
          starting a new one, so rapid clicks interrupt instead of stacking.
     prefers-reduced-motion still wins over everything. */
  const Motion = (() => {
    const PRESETS = {
      silk: { label: '丝滑', scale: 1, stiffness: 175, damping: 25, mass: 1 },
      light: { label: '轻盈', scale: 0.72, stiffness: 255, damping: 31, mass: 1 },
      calm: { label: '沉稳', scale: 1.32, stiffness: 115, damping: 21, mass: 1 },
      off: { label: '关闭', scale: 0, stiffness: 175, damping: 25, mass: 1 },
    };
    const KEY = 'dsh.elemental.motion';
    const q = typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    let reduced = !!(q && q.matches);
    const subs = new Set();
    const st = { preset: 'silk', scale: 1, stiffness: 175, damping: 25, mass: 1 };
    const FALLBACK = 'cubic-bezier(.16,1,.3,1)';
    let springCache = FALLBACK;

    const linearOK = (() => {
      try {
        if (typeof document === 'undefined' || !document.createElement) return false;
        const probe = document.createElement('div');
        const a = probe.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1, easing: 'linear(0, 1)' });
        a.cancel();
        return true;
      } catch (err) { return false; }
    })();

    function emit() { for (const fn of Array.from(subs)) { try { fn(st); } catch (err) { /* 忽略 */ } } }
    function forcedOff() {
      return typeof document !== 'undefined' && document.documentElement
        && document.documentElement.dataset.elxReduced === '1';
    }
    if (q && q.addEventListener) q.addEventListener('change', (event) => { reduced = !!event.matches; emit(); });

    /* x(t) for a unit step response of m x'' + c x' + k x = k, x(0)=x'(0)=0. */
    function buildSpring(k, c, m) {
      const w0 = Math.sqrt(k / m);
      if (!isFinite(w0) || w0 <= 0) return null;
      const zeta = c / (2 * Math.sqrt(k * m));
      function response(t) {
        if (zeta < 0.999) {
          const wd = w0 * Math.sqrt(1 - zeta * zeta);
          return 1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + (zeta * w0 / wd) * Math.sin(wd * t));
        }
        if (zeta <= 1.001) return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
        const s = w0 * Math.sqrt(zeta * zeta - 1);
        const r1 = -zeta * w0 + s;
        const r2 = -zeta * w0 - s;
        return 1 - (r2 * Math.exp(r1 * t) - r1 * Math.exp(r2 * t)) / (r2 - r1);
      }
      let settle = 0.3;
      for (let t = 0; t <= 2.4; t += 0.01) if (Math.abs(1 - response(t)) > 0.004) settle = t;
      settle = Math.min(1.8, Math.max(0.3, settle + 0.04));
      const steps = 22;
      const parts = [];
      for (let i = 1; i <= steps; i += 1) {
        const t = (settle * i) / steps;
        const v = i === steps ? 1 : response(t);
        parts.push(Math.round(v * 1e4) / 1e4 + ' ' + Math.round((i / steps) * 1e4) / 100 + '%');
      }
      return 'linear(0, ' + parts.join(', ') + ')';
    }

    function refresh() {
      const built = buildSpring(st.stiffness, st.damping, st.mass || 1);
      springCache = built && linearOK ? built : FALLBACK;
    }

    function save() {
      try {
        localStorage.setItem(KEY, JSON.stringify({
          preset: st.preset, scale: st.scale, stiffness: st.stiffness, damping: st.damping,
        }));
      } catch (err) { /* 预览环境禁用存储时忽略 */ }
    }

    (function load() {
      let raw = null;
      try { raw = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (err) { raw = null; }
      if (!raw || typeof raw !== 'object') return;
      if (raw.preset && PRESETS[raw.preset]) Object.assign(st, PRESETS[raw.preset], { preset: raw.preset });
      for (const k of ['scale', 'stiffness', 'damping']) {
        if (typeof raw[k] === 'number' && isFinite(raw[k])) st[k] = raw[k];
      }
    })();
    refresh();

    const api = {
      PRESETS,
      get state() { return st; },
      get reduced() { return reduced || forcedOff(); },
      get on() { return !api.reduced && st.scale > 0 && st.preset !== 'off'; },
      dur(ms) { return Math.max(0, ms * st.scale); },
      get spring() { return springCache; },
      ease: 'cubic-bezier(.22,1,.36,1)',
      easeOut: 'cubic-bezier(.16,1,.3,1)',
      easeIn: 'cubic-bezier(.45,0,.9,.24)',
      subscribe(fn) {
        subs.add(fn);
        try { fn(st); } catch (err) { /* 忽略 */ }
        return () => subs.delete(fn);
      },
      apply(node) {
        if (!node || !node.style) return;
        node.style.setProperty('--mt', String(st.scale));
        node.style.setProperty('--spring', springCache);
        node.dataset.elxMotion = st.preset;
      },
      setPreset(name) {
        const p = PRESETS[name];
        if (!p) return;
        Object.assign(st, p, { preset: name });
        refresh();
        save();
        emit();
      },
      tune(patch) {
        Object.assign(st, patch || {}, { preset: 'custom' });
        refresh();
        save();
        emit();
      },
      stop(node, all) {
        if (!node || typeof node.getAnimations !== 'function') return;
        for (const a of node.getAnimations()) if (all || a.__elx) a.cancel();
      },
      animate(node, frames, opts) {
        if (!node || typeof node.animate !== 'function') return null;
        const o = opts || {};
        api.stop(node);
        if (!api.on) {
          if (o.onEnd) o.onEnd();
          return null;
        }
        let anim = null;
        try {
          anim = node.animate(frames, {
            duration: Math.max(1, api.dur(o.duration == null ? 320 : o.duration)),
            delay: Math.max(0, api.dur(o.delay || 0)),
            easing: o.easing || springCache,
            fill: o.fill || 'none',
            composite: o.composite || 'replace',
          });
        } catch (err) {
          if (o.onEnd) o.onEnd();
          return null;
        }
        anim.__elx = true;
        if (o.onEnd) anim.addEventListener('finish', () => { try { o.onEnd(); } catch (err) { /* 忽略 */ } });
        return anim;
      },
    };
    return api;
  })();

  let styleRefs = 0;  function injectStyle() {
    if (styleRefs === 0) {
      let node = document.getElementById('elx-style');
      if (!node) {
        node = document.createElement('style');
        node.id = 'elx-style';
        node.textContent = CSS;
        document.head.append(node);
      }
    }
    styleRefs += 1;
    return function release() {
      styleRefs -= 1;
      if (styleRefs <= 0) {
        const node = document.getElementById('elx-style');
        if (node) node.remove();
        styleRefs = 0;
      }
    };
  }

  const PANEL_HTML = [
    '<aside class="elx-panel" role="dialog" aria-labelledby="elxTitle" hidden>',
    '<header class="elx-head"><div class="elx-heading">',
    '<p class="elx-eyebrow">元素周期 · 模型与推理等级</p>',
    '<h2 class="elx-title" id="elxTitle">能力谱<span class="elx-title-sep">/</span><span class="elx-title-now" data-ref="titleNow"></span></h2>',
    '</div><div class="elx-tools">',
    '<div class="elx-seg" role="group" aria-label="提供方筛选">',
    '<button type="button" data-filter="all" aria-pressed="true">全部</button>',
    '<button type="button" data-filter="deepseek" aria-pressed="false">DeepSeek</button>',
    '<button type="button" data-filter="workbuddy" aria-pressed="false">WorkBuddy</button>',
    '</div>',
    '<button type="button" class="elx-icon" data-act="close" aria-label="关闭选择器">',
    '<svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
    '</button></div></header>',
    '<div class="elx-body"><div class="elx-tablewrap" data-ref="tableWrap">',
    '<div class="elx-table" data-ref="table" role="group" aria-label="118 元素周期表"></div>',
    '</div><div class="elx-drawer" data-ref="drawer" hidden></div></div>',
    '<footer class="elx-foot"><span class="elx-foot-left" data-ref="footLeft"></span>',
    '<span class="elx-foot-right"><span class="elx-hint">方向键移动 · Enter 展开 · Esc 收起</span>',
    '<button type="button" class="elx-link" data-act="motion">动效</button>',
    '<button type="button" class="elx-link" data-act="evidence">颜色证据</button>',
    '<button type="button" class="elx-link" data-act="diag">映射诊断</button></span></footer>',
    '</aside>',
    '<div class="elx-tip" data-ref="tip" hidden aria-hidden="true"></div>',
    '<div class="elx-toast" data-ref="toast" role="status" aria-live="polite"><i></i><span data-ref="toastText"></span></div>',
    '<div class="elx-sr" data-ref="live" role="status" aria-live="polite"></div>',
    '<dialog class="elx-dialog" data-ref="evidence" tabindex="-1"><header class="elx-dlg-head"><div><h2>化合物颜色证据</h2><p>屏幕色值只作观测外观的显示近似；无色与白色统一回到 DSH 默认白。</p></div><button type="button" class="elx-icon" data-close="evidence" aria-label="关闭"><svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg></button></header><div class="elx-dlg-body" data-ref="evidenceBody"></div></dialog>',
    '<dialog class="elx-dialog" data-ref="diag" tabindex="-1"><header class="elx-dlg-head"><div><h2>映射诊断</h2><p data-ref="diagSub"></p></div><button type="button" class="elx-icon" data-close="diag" aria-label="关闭"><svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg></button></header><div class="elx-dlg-body" data-ref="diagBody"></div></dialog>',
  ].join('');

  /* ------------------------------------------------------------------ util */
  function providerKeyOf(id, name) {
    const s = (String(id) + ' ' + String(name)).toLowerCase();
    if (s.includes('workbuddy')) return 'workbuddy';
    if (s.includes('deepseek')) return 'deepseek';
    return 'other';
  }
  function providerRegion(id, name) {
    const s = (String(id) + ' ' + String(name)).toLowerCase();
    return /(^|[-_ ])(global|intl|international)([-_ ]|$)/.test(s) || s.includes('国际') ? '国际' : '';
  }
  function providerLabel(key, name) {
    if (key === 'deepseek') return 'DeepSeek';
    if (key === 'workbuddy') return 'WorkBuddy';
    return name || key;
  }
  function levelEfforts(model) {
    const r = model.reasoning;
    if (!r || !Array.isArray(r.efforts)) return [];
    return r.efforts.filter((e) => e && e.id).map((e) => ({ id: String(e.id), name: e.name || String(e.id) }));
  }

  /* --------------------------------------------------------------- factory */
  function createElementalUI(options) {
    const opts = options || {};
    if (!opts.trigger || !opts.layer) throw new Error('createElementalUI: trigger and layer are required');
    const store = opts.store || null;
    const releaseStyle = injectStyle();
    const ac = new AbortController();
    const on = (target, type, fn, extra) => target.addEventListener(type, fn, Object.assign({ signal: ac.signal }, extra || {}));

    const state = {
      open: false,
      selected: null,
      railHyb: null,
      filter: 'all',
      theme: null,
      mode: opts.mode || 'light',
      catalog: { status: 'loading', groups: [], current: null, error: null },
      mapping: null,
      pending: false,
      lastSelected: null,
      railEnter: false,
      lastHyb: null,
    };
    const timers = new Set();
    const later = (fn, ms) => {
      const id = window.setTimeout(() => { timers.delete(id); fn(); }, ms);
      timers.add(id);
      return id;
    };
    function clearTimers() { for (const id of timers) window.clearTimeout(id); timers.clear(); }

    /* trigger */
    const triggerRoot = el('div', 'elx-root elx-trigger-root');
    triggerRoot.dataset.mode = state.mode;
    const pill = el('button', 'elx-pill');
    pill.type = 'button';
    pill.setAttribute('aria-haspopup', 'dialog');
    pill.setAttribute('aria-expanded', 'false');
    pill.setAttribute('aria-controls', 'elx-panel');
    const badge = el('span', 'badge');
    const mid = el('span', 'mid');
    const nameEl = el('span', 'name');
    const chev = svg('svg', { viewBox: '0 0 12 12', width: '10', height: '10', class: 'chev', 'aria-hidden': 'true', focusable: 'false' });
    chev.append(svg('path', { d: 'M3 4.5 6 7.5 9 4.5', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.4', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
    pill.append(badge, mid, nameEl, chev);
    triggerRoot.append(pill);
    opts.trigger.append(triggerRoot);

    /* layer */
    const root = el('div', 'elx-root');
    root.dataset.mode = state.mode;
    root.innerHTML = PANEL_HTML;
    const ref = (k) => root.querySelector('[data-ref="' + k + '"]');
    const panel = root.querySelector('.elx-panel');
    panel.id = 'elx-panel';
    const table = ref('table');
    const tableWrap = ref('tableWrap');
    const drawer = ref('drawer');
    const tip = ref('tip');
    const toastEl = ref('toast');
    const toastText = ref('toastText');
    const live = ref('live');
    const themeLayer = el('div', 'elx-theme');
    const gradA = el('div', 'elx-grad g1');
    const gradB = el('div', 'elx-grad g2');
    themeLayer.append(gradA, gradB);
    root.prepend(themeLayer);
    opts.layer.append(root);

    /* ------------------------------------------------------------- motion hud
       A small modeless card, not a modal: you have to be able to watch the
       panel animate while the frame meter runs. */
    const lab = el('div', 'elx-lab');
    lab.hidden = true;
    lab.innerHTML = [
      '<header class="elx-lab-head"><b>动效</b><span data-lab="curve">k 175 · c 25</span>',
      '<button type="button" class="x" data-lab="close" aria-label="关闭动效面板"><svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button></header>',
      '<div class="elx-lab-row" role="group" aria-label="动效预设">',
      '<button type="button" class="elx-lab-chip" data-preset="silk" aria-pressed="true">丝滑</button>',
      '<button type="button" class="elx-lab-chip" data-preset="light" aria-pressed="false">轻盈</button>',
      '<button type="button" class="elx-lab-chip" data-preset="calm" aria-pressed="false">沉稳</button>',
      '<button type="button" class="elx-lab-chip" data-preset="off" aria-pressed="false">关闭</button>',
      '</div>',
      '<label class="elx-lab-field">弹性<input type="range" min="90" max="340" step="5" data-lab="stiffness" aria-label="弹性"><output data-out="stiffness"></output></label>',
      '<label class="elx-lab-field">阻尼<input type="range" min="12" max="46" step="1" data-lab="damping" aria-label="阻尼"><output data-out="damping"></output></label>',
      '<label class="elx-lab-field">时长<input type="range" min="60" max="160" step="5" data-lab="scale" aria-label="时长倍率"><output data-out="scale"></output></label>',
      '<div class="elx-lab-bars" data-lab="bars" aria-hidden="true"></div>',
      '<div class="elx-lab-stat"><span>平均 <b data-out="avg">—</b></span><span>p95 <b data-out="p95">—</b></span><span>&gt;24ms <b data-out="drop">—</b></span></div>',
      '<div class="elx-lab-foot"><button type="button" class="elx-lab-play" data-lab="play">回放一遍</button>',
      '<span class="elx-lab-note">弹簧解采样成 linear()<br>不是贝塞尔近似</span></div>',
    ].join('');
    root.append(lab);
    const labBars = lab.querySelector('[data-lab="bars"]');
    for (let i = 0; i < 44; i += 1) labBars.append(el('i'));
    let labBusy = false;

    function setOut(key, value) {
      const node = lab.querySelector('[data-out="' + key + '"]');
      if (node) node.textContent = value;
    }
    function syncLab() {
      if (!lab) return;
      const st = Motion.state;
      for (const chip of lab.querySelectorAll('[data-preset]')) {
        chip.setAttribute('aria-pressed', String(chip.dataset.preset === st.preset));
      }
      const values = { stiffness: st.stiffness, damping: st.damping, scale: Math.round(st.scale * 100) };
      for (const key of Object.keys(values)) {
        const input = lab.querySelector('[data-lab="' + key + '"]');
        const out = lab.querySelector('[data-out="' + key + '"]');
        if (input && document.activeElement !== input) input.value = String(values[key]);
        if (out) out.textContent = key === 'scale' ? (values[key] / 100).toFixed(2) + '×' : String(values[key]);
      }
      const curve = lab.querySelector('[data-lab="curve"]');
      if (curve) curve.textContent = st.preset === 'off' ? '已关闭' : 'k ' + st.stiffness + ' · c ' + st.damping;
    }
    function renderFrames(frames) {
      if (!frames || !frames.length) return;
      const bars = lab.querySelectorAll('.elx-lab-bars i');
      /* Scale to the p90 of this run so the strip stays readable on slow and
         fast machines alike, instead of pinning every bar to the ceiling. */
      const sorted = frames.slice().sort((a, b) => a - b);
      const span = Math.max(16.7, sorted[Math.floor(sorted.length * 0.9)] || 33);
      const sample = frames.slice(-bars.length);
      sample.forEach((dt, i) => {
        const bar = bars[bars.length - sample.length + i];
        if (!bar) return;
        bar.style.height = Math.max(2, Math.min(28, (dt / span) * 26)).toFixed(1) + 'px';
        bar.classList.toggle('is-over', dt > 24);
      });
      const avg = frames.reduce((sum, v) => sum + v, 0) / frames.length;
      const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
      const over = frames.filter((v) => v > 24).length;
      setOut('avg', avg.toFixed(1) + 'ms');
      setOut('p95', p95.toFixed(1) + 'ms');
      setOut('drop', over + '/' + frames.length);
    }
    function measureFrames(ms) {
      return new Promise((resolve) => {
        const frames = [];
        let last = performance.now();
        const start = last;
        function tick(now) {
          frames.push(now - last);
          last = now;
          if (now - start < ms) requestAnimationFrame(tick);
          else resolve(frames);
        }
        requestAnimationFrame(tick);
      });
    }
    function openMotion() {
      if (!lab.hidden) return;
      lab.hidden = false;
      lab.classList.add('is-in');
      syncLab();
      Motion.animate(lab, [
        { opacity: 0, transform: 'translateY(-10px) scale(.985)' },
        { opacity: 1, transform: 'translateY(0px) scale(1)' },
      ], { duration: 320, easing: Motion.easeOut });
    }
    function closeMotion() {
      if (lab.hidden) return;
      lab.classList.remove('is-in');
      Motion.animate(lab, [
        { opacity: 1, transform: 'translateY(0px) scale(1)' },
        { opacity: 0, transform: 'translateY(-8px) scale(.99)' },
      ], {
        duration: 200,
        easing: Motion.easeIn,
        onEnd: () => { if (!lab.classList.contains('is-in')) lab.hidden = true; },
      });
    }
    function wait(ms) { return new Promise((resolve) => { later(resolve, ms); }); }
    async function replay() {
      if (labBusy) return;
      labBusy = true;
      const btn = lab.querySelector('[data-lab="play"]');
      if (btn) btn.disabled = true;
      for (const bar of lab.querySelectorAll('.elx-lab-bars i')) {
        bar.style.height = '2px';
        bar.classList.remove('is-over');
      }
      const meter = measureFrames(5400);
      try {
        if (!state.open) open();
        else if (state.selected) closeRail();
        await wait(560);
        const pick = EL.has('S') ? 'S' : 'C';
        selectElement(pick, { force: true });
        await wait(700);
        const rows = CM[pick] && state.railHyb && CM[pick][state.railHyb];
        if (rows && rows.length) applyCompoundKey(pick + '|' + state.railHyb + '|0');
        else applyCompoundKey('C|sp2|0');
        await wait(760);
        const other = state.selected === 'S' ? 'C' : 'S';
        if (EL.has(other)) {
          selectElement(other, { force: true });
          await wait(700);
        }
        closeRail();
        await wait(560);
        close();
        await wait(420);
        open();
        await wait(560);
      } finally {
        renderFrames(await meter);
        if (btn) btn.disabled = false;
        labBusy = false;
      }
    }

    const CSSV = getComputedStyle(root);
    const noMotion = () => !Motion.on;
    const offMotion = Motion.subscribe(() => { Motion.apply(root); Motion.apply(triggerRoot); syncLab(); });
    ac.signal.addEventListener('abort', offMotion);

    /* grid */
    const CELLS = new Map();
    const FB_LABELS = [];
    for (const e of BY_Z.values()) {
      const cell = el('button', 'el');
      cell.type = 'button';
      cell.dataset.sym = e.sym;
      cell.tabIndex = -1;
      cell.style.gridRow = String(e.y);
      const inner = el('span', 'el-in');
      const top = el('span', 'el-top');
      top.append(el('span', 'el-z', String(e.z)), el('span', 'el-mass', e.mass));
      const sym = el('span', 'el-sym', e.sym);
      const cfg = el('span', 'el-cfg');
      const longCfg = e.shells.length > 12;
      cfg.dataset.long = longCfg ? '1' : '0';
      cfg.dataset.base = longCfg ? '6.5' : '7';
      fillShells(cfg, e.shells);
      cell.dataset.long = longCfg ? '1' : '0';
      inner.append(top, sym, cfg);
      cell.append(inner);
      table.append(cell);
      CELLS.set(e.sym, cell);
    }

    /* Electron shells are rendered as unbreakable number groups separated by
       <wbr>, so a narrow cell only ever wraps on a comma — never inside "32". */
    function fillShells(cfg, shells) {
      const parts = shells.split(',');
      cfg.textContent = '';
      parts.forEach((n, i) => {
        if (i) cfg.append(document.createTextNode(','), document.createElement('wbr'));
        cfg.append(document.createTextNode(n));
      });
    }

    function cfgLines(cfg) {
      const range = document.createRange();
      range.selectNodeContents(cfg);
      let count = 0;
      let last = -1e9;
      for (const r of range.getClientRects()) {
        if (r.height <= 0) continue;
        if (Math.abs(r.top - last) > 0.6) { count += 1; last = r.top; }
      }
      return count || 1;
    }

    let fittedWidth = -1;
    function fitShells() {
      const probe = CELLS.get('H');
      if (!probe) return;
      const width = probe.getBoundingClientRect().width;
      if (Math.abs(width - fittedWidth) < 0.25) return;
      fittedWidth = width;
      for (const cell of CELLS.values()) {
        const cfg = cell.querySelector('.el-cfg');
        if (!cfg) continue;
        const base = Number(cfg.dataset.base) || 7;
        let size = base;
        cfg.style.fontSize = size.toFixed(2) + 'px';
        let lines = cfgLines(cfg);
        if (lines > 1 && size > 6.4) {
          size = 6.4;
          cfg.style.fontSize = size.toFixed(2) + 'px';
          lines = cfgLines(cfg);
        }
        let guard = 0;
        while (lines > 2 && size > 5.6 && guard < 8) {
          size -= 0.2;
          cfg.style.fontSize = size.toFixed(2) + 'px';
          lines = cfgLines(cfg);
          guard += 1;
        }
        cell.dataset.lines = String(lines);
      }
    }
    for (const [row, text, range] of [[9, '镧系', 'La–Lu'], [10, '锕系', 'Ac–Lr']]) {
      const label = el('div', 'fblabel');
      label.style.gridRow = String(row);
      label.style.gridColumn = '1';
      const b = el('b', null, text);
      b.textContent = text;
      label.append(b, el('span', null, range));
      table.append(label);
      FB_LABELS.push(label);
    }
    /* rail */
    const rail = el('aside', 'elx-rail');
    rail.setAttribute('aria-label', '杂化与化合物');
    rail.hidden = true;
    const railScroll = el('div', 'elx-rail-scroll');
    rail.append(railScroll);
    let railEnterPending = false;

    let map = null;
    let modelMap = new Map();
    let modelBySelection = new Map();
    let catalogModels = [];
    let skipped = [];
    let unmapped = [];
    let issues = [];
    let signature = '';

    /* ---------------------------------------------------------- mapping */
    function hostModelList(catalog) {
      const out = [];
      const groups = catalog && Array.isArray(catalog.groups) ? catalog.groups : [];
      groups.forEach((group, gi) => {
        if (!group || !Array.isArray(group.models)) return;
        const key = providerKeyOf(group.id, group.name);
        const region = providerRegion(group.id, group.name);
        group.models.forEach((model, mi) => {
          if (!model || !model.id) return;
          out.push({
            groupId: String(group.id),
            key,
            region,
            id: String(model.id),
            name: model.name || String(model.id),
            ctx: model.contextWindow || model.ctx || '',
            efforts: levelEfforts(model).map((x) => x.id),
            order: gi * 1000 + mi,
          });
        });
      });
      return out;
    }

    /* 白名单目录是显示的唯一来源；宿主目录只用来确认可用性与提供真实 ID。 */
    function flattenCatalog(catalog) {
      const host = hostModelList(catalog);
      const loading = !catalog || catalog.status === 'loading';
      const byUid = new Map();
      for (const hm of host) {
        const k = hm.groupId + '/' + hm.id;
        if (!byUid.has(k)) byUid.set(k, hm);
      }
      const nameCount = new Map();
      for (const entry of CATALOG_MODELS) {
        const n = normalizeModelName(entry.displayName);
        nameCount.set(n, (nameCount.get(n) || 0) + 1);
      }
      function hostFor(entry) {
        if (!host.length) return null;
        const exact = byUid.get(entry.providerId + '/' + entry.modelId);
        if (exact) return exact;
        const pool = host.filter((hm) => hm.key === entry.providerGroup);
        if (!pool.length) return null;
        const score = (hm) => (hm.groupId === entry.providerId ? 0 : hm.groupId === entry.providerGroup ? 1 : 2);
        pool.sort((a, b) => score(a) - score(b) || a.order - b.order);
        const byIdMatch = pool.find((hm) => hm.id === entry.modelId);
        if (byIdMatch) return byIdMatch;
        /* 同名变体（三个 Hy4）只认真实 ID，避免互相顶替 */
        const n = normalizeModelName(entry.displayName);
        if ((nameCount.get(n) || 0) > 1) return null;
        return pool.find((hm) => normalizeModelName(hm.name) === n) || null;
      }
      return CATALOG_MODELS.map((entry) => {
        const match = hostFor(entry);
        const levels = Array.isArray(entry.reasoningLevels) ? entry.reasoningLevels.slice() : [];
        return {
          uid: entry.providerGroup + '/' + entry.modelId,
          id: match ? match.id : entry.modelId,
          modelId: entry.modelId,
          name: entry.displayName,
          providerGroup: entry.providerGroup,
          providerId: match ? match.groupId : entry.providerId,
          providerKey: entry.providerGroup,
          providerName: entry.account || providerLabel(entry.providerGroup, ''),
          region: match ? match.region : '',
          levels,
          efforts: levels.map((id) => ({ id, name: (entry.reasoningDisplayMap && entry.reasoningDisplayMap[id]) || LEVEL_CN[id] || id })),
          ctx: (match && match.ctx) || entry.contextWindow || '',
          hostLevels: match ? match.efforts.slice() : [],
          rank: entry.capabilityRank,
          billingMultiplier: entry.billingMultiplier,
          billingNote: entry.billingNote || '',
          available: match ? true : loading,
          hostUid: match ? match.groupId + '/' + match.id : '',
          catalogVersion: entry.catalogVersion || CATALOG_VERSION,
        };
      }).sort((a, b) => a.rank - b.rank);
    }

    function buildMapping(models) {
      const nextMap = new Map();
      const nextModelMap = new Map();
      const nextBySelection = new Map();
      const nextSkipped = [];
      const nextUnmapped = [];
      const free = new Set(BY_Z.keys());
      let cursor = 1;
      /* 能力 #16 最低，从 H 开始；之后按 15→1 的能力递增顺序与原子序数顺延。 */
      const ordered = models.slice().sort((a, b) => b.rank - a.rank);
      for (const model of ordered) {
        let target = null;
        while (cursor <= 118) {
          const cand = BY_Z.get(cursor);
          if (!free.has(cursor)) { cursor += 1; continue; }
          if (cand.hybrids.length >= Math.max(1, model.levels.length)) { target = cand; cursor += 1; break; }
          if (cand.hybrids.length > 0) nextSkipped.push(cand.sym);
          cursor += 1;
        }
        if (!target) {
          nextUnmapped.push({ model, reason: '没有剩余元素能容纳该模型的档位数' });
          continue;
        }
        free.delete(target.z);
        const pairs = model.levels.map((level, i) => ({ hyb: target.hybrids[i], level }));
        const entry = {
          model,
          element: target,
          pairs,
          extra: target.hybrids.slice(pairs.length),
          noLevels: model.levels.length === 0,
        };
        nextMap.set(target.sym, entry);
        nextModelMap.set(model.uid, entry);
      }
      const nextIssues = [];
      const seen = new Set();
      for (const [sym, entry] of nextMap) {
        if (seen.has(sym)) nextIssues.push(sym + ' 重复映射');
        seen.add(sym);
        const used = new Set();
        for (const pair of entry.pairs) {
          if (used.has(pair.hyb)) nextIssues.push(sym + ' 杂化重复');
          used.add(pair.hyb);
          if (!entry.element.hybrids.includes(pair.hyb)) nextIssues.push(sym + ' 不支持 ' + pair.hyb);
          if (!entry.model.levels.includes(pair.level)) nextIssues.push(entry.model.name + ' 缺少等级 ' + pair.level);
        }
      }
      for (const model of models) {
        if (!nextModelMap.has(model.uid) && !nextUnmapped.some((u) => u.model.uid === model.uid)) {
          nextIssues.push(model.name + ' 未映射且未记录原因');
        }
        nextBySelection.set(model.providerId + '/' + model.id, model);
        nextBySelection.set(model.providerKey + '/' + model.id, model);
        nextBySelection.set(model.providerId + '/' + model.modelId, model);
        nextBySelection.set(model.providerKey + '/' + model.modelId, model);
      }
      /* 目录自身的一致性校验：数量、账号归属、rank、思考开关、Hy4 去重键 */
      if (models.length !== 16) nextIssues.push('白名单应为 16 个模型，实际 ' + models.length);
      const ranks = models.map((m) => m.rank).slice().sort((a, b) => a - b);
      if (ranks.some((r, i) => r !== i + 1)) nextIssues.push('能力排名应为 1–16 连续且不重复');
      const dsModels = models.filter((m) => m.providerKey === 'deepseek');
      const wbModels = models.filter((m) => m.providerKey === 'workbuddy');
      if (dsModels.length !== 2) nextIssues.push('DeepSeek 账号应为 2 个模型，实际 ' + dsModels.length);
      if (wbModels.length !== 14) nextIssues.push('WorkBuddy 账号应为 14 个模型，实际 ' + wbModels.length);
      const seenUid = new Set();
      for (const model of models) {
        if (seenUid.has(model.uid)) nextIssues.push(model.name + ' 目录重复');
        seenUid.add(model.uid);
        if (model.providerKey === 'deepseek' && model.levels.join(',') !== 'off,on') {
          nextIssues.push('DeepSeek 思考开关应为 off / on：' + model.name);
        }
        if (model.providerKey !== 'deepseek' && model.levels.some((l) => l === 'off' || l === 'on')) {
          nextIssues.push(model.name + ' 混入 DeepSeek 思考开关');
        }
      }
      const variantKeys = new Set();
      for (const model of models) {
        if (normalizeModelName(model.name) !== 'hy4' && normalizeModelName(model.name) !== 'hy4flash') continue;
        const key = normalizeModelName(model.name) + '|' + String(model.billingMultiplier);
        if (variantKeys.has(key)) nextIssues.push('Hy4 变体唯一键重复：' + key);
        variantKeys.add(key);
      }
      map = nextMap;
      modelMap = nextModelMap;
      modelBySelection = nextBySelection;
      catalogModels = models;
      skipped = nextSkipped;
      unmapped = nextUnmapped;
      issues = nextIssues;
      applyMappingClasses();
      applyFilter();
      renderFoot();
      renderPill(false);
      renderTitleNow();
      updateSelection();
    }

    function syncCatalog(next) {
      state.catalog = next || { status: 'ready', groups: [], current: null, error: null };
      const models = flattenCatalog(state.catalog);
      const sig = models.map((m) => m.uid + ':' + m.levels.join(',') + ':' + (m.available ? '1' : '0') + ':' + m.id).join('|');
      if (sig !== signature) {
        signature = sig;
        buildMapping(models);
      }
      renderPill(false);
      if (state.open && state.selected === null) {
        const entry = appliedEntry();
        if (entry) selectElement(entry.element.sym, { silent: true });
      }
      if (state.open) renderRail(state.selected);
    }

    function defaultModelEntry() {
      const model = modelBySelection.get(DEFAULT_PROVIDER_GROUP + '/' + DEFAULT_MODEL_ID)
        || catalogModels.filter((m) => m.providerKey === DEFAULT_PROVIDER_GROUP)[0]
        || catalogModels[0];
      return model ? modelMap.get(model.uid) || null : null;
    }
    function currentModelEntry() {
      const cur = state.catalog && state.catalog.current;
      if (!cur) return null;
      const model = modelBySelection.get(cur.provider + '/' + cur.model) || null;
      return model ? modelMap.get(model.uid) || null : null;
    }
    /* 宿主当前模型不在白名单时，视觉状态回退到默认白名单模型；
       不回写宿主会话，等用户主动点选。 */
    function appliedEntry() {
      const cur = state.catalog && state.catalog.current;
      if (!cur) return null;
      return currentModelEntry() || defaultModelEntry();
    }
    function appliedLevel() {
      const cur = state.catalog && state.catalog.current;
      const entry = appliedEntry();
      if (!cur || !entry || !cur.reasoningEffort) return null;
      const level = displayLevelOf(entry.model, cur.reasoningEffort);
      return entry.pairs.some((p) => p.level === level) ? level : null;
    }
    function isAppliedElement(sym) {
      const entry = appliedEntry();
      return !!(entry && entry.element.sym === sym);
    }

    /* ------------------------------------------------------------ classes */
    function applyMappingClasses() {
      for (const [sym, cell] of CELLS) {
        const entry = map.get(sym);
        cell.classList.toggle('is-mapped', !!entry && !entry.noLevels);
        cell.classList.toggle('is-noLevel', !!entry && entry.noLevels);
        cell.classList.toggle('is-reserved', !entry);
        if (entry) cell.dataset.p = entry.model.providerKey;
        else delete cell.dataset.p;
        cell.setAttribute('aria-label', ariaFor(EL.get(sym), entry));
      }
      applyFilter();
      updateSelection();
    }

    function ariaFor(e, entry) {
      const base = e.zh + ' ' + e.sym + ' ' + e.en + '，原子序数 ' + e.z + '，电子层 ' + e.shells.replace(/,/g, '·') + '，相对原子质量 ' + e.mass;
      if (!entry) return base + '，预留位，暂无模型。按 Enter 查看化学信息';
      if (entry.noLevels) return base + '，模型 ' + entry.model.name + '，目录未声明推理等级。按 Enter 展开';
      return base + '，模型 ' + entry.model.name + '。按 Enter 展开杂化栏';
    }

    /* ------------------------------------------------------------- filter */
    function applyFilter() {
      for (const [sym, cell] of CELLS) {
        cell.classList.remove('is-faded');
        if (state.filter === 'all') continue;
        const entry = map.get(sym);
        if (!entry) continue;
        if (entry.model.providerKey !== state.filter) cell.classList.add('is-faded');
      }
      for (const btn of root.querySelectorAll('.elx-seg button[data-filter]')) {
        btn.setAttribute('aria-pressed', String(btn.dataset.filter === state.filter));
      }
    }

    function setFilter(filter, persist) {
      state.filter = ['all', 'deepseek', 'workbuddy'].includes(filter) ? filter : 'all';
      applyFilter();
      if (persist !== false) persistState();
    }

    /* ---------------------------------------------------------------- pill */
    function renderPill(pulse) {
      const entry = appliedEntry();
      const cur = state.catalog && state.catalog.current;
      if (!entry) {
        pill.dataset.p = 'other';
        badge.textContent = '—';
        mid.textContent = '选择模型';
        nameEl.textContent = cur ? (cur.model || '') : '元素周期表';
        pill.setAttribute('aria-label', '打开元素周期模型选择器');
      } else {
        const level = appliedLevel();
        const pair = entry.pairs.find((p) => p.level === level) || entry.pairs[entry.pairs.length - 1];
        pill.dataset.p = entry.model.providerKey;
        badge.textContent = entry.element.sym;
        mid.textContent = pair ? HYBRIDS[pair.hyb].label + ' · ' + levelLabel(pair.level) : '等级未声明';
        nameEl.textContent = entry.model.name;
        const detail = pair ? '杂化 ' + HYBRIDS[pair.hyb].label + '，推理等级 ' + levelLabel(pair.level) : '目录未声明推理等级';
        pill.setAttribute('aria-label', '当前模型 ' + entry.model.name + '，元素 ' + entry.element.zh + ' ' + entry.element.sym + '，' + detail + '。点击打开元素周期表');
        pill.title = entry.model.name + ' · ' + entry.element.zh + ' ' + entry.element.sym + (pair ? ' · ' + HYBRIDS[pair.hyb].label + ' · ' + levelLabel(pair.level) : '') + ' · 能力 #' + entry.model.rank + ' · ' + billingLabel(entry.model);
      }
      if (pulse && !noMotion()) {
        pill.classList.remove('is-pulse');
        void pill.offsetWidth;
        pill.classList.add('is-pulse');
      }
    }

    function renderTitleNow() {
      const now = ref('titleNow');
      const entry = appliedEntry();
      if (!entry) { now.textContent = '尚未映射'; return; }
      const pair = entry.pairs.find((p) => p.level === appliedLevel()) || entry.pairs[entry.pairs.length - 1];
      now.textContent = entry.element.sym + ' · ' + entry.model.name + (pair ? ' · ' + HYBRIDS[pair.hyb].label + ' ' + levelLabel(pair.level) : ' · 等级未声明');
    }

    /* ---------------------------------------------------------------- rail */
    function modeOf(sym) {
      const entry = map.get(sym);
      if (!entry) return 'browse';
      return entry.noLevels ? 'plain' : 'model';
    }
    function defaultHyb(sym, entry, slots) {
      if (!slots || !slots.length) return null;
      if (entry && entry.pairs.length) {
        const cur = appliedLevel();
        const match = entry.pairs.find((p) => p.level === cur);
        if (match) return match.hyb;
        return entry.pairs[entry.pairs.length - 1].hyb;
      }
      const withCompounds = slots.find((h) => CM[sym] && CM[sym][h] && CM[sym][h].length);
      return withCompounds || slots[0];
    }

    function renderRail(sym) {
      if (!sym) return;
      const e = EL.get(sym);
      if (!e) return;
      const entry = map.get(sym);
      const mode = modeOf(sym);
      const model = entry ? entry.model : (appliedEntry() ? appliedEntry().model : null);
      rail.dataset.p = model ? model.providerKey : 'other';
      railScroll.textContent = '';

      const head = el('div', 'elx-rail-head');
      const nameBox = el('div', 'elx-rail-el');
      nameBox.append(el('b', null, e.sym), el('span', null, e.zh + ' · ' + e.en + ' · ' + e.z));
      const tag = el('span', 'elx-tag', mode === 'model' ? '模型选择' : mode === 'plain' ? '无等级模型' : '化学浏览');
      tag.dataset.mode = mode === 'model' ? 'model' : mode;
      head.append(nameBox, tag);
      railScroll.append(head);

      const mrow = el('div', 'elx-rail-model');
      if (entry) {
        const box = el('div');
        const sub = [entry.model.providerName, '能力 #' + entry.model.rank, billingLabel(entry.model), entry.model.ctx].filter(Boolean).join(' · ');
        box.append(el('b', null, entry.model.name), el('span', null, sub));
        if (!entry.model.available) box.append(el('span', null, '当前 DSH 目录不可用'));
        mrow.append(el('i'), box);
      } else {
        mrow.classList.add('is-empty');
        mrow.textContent = '模型预留位 · 暂无模型';
      }
      railScroll.append(mrow);

      const meta = el('div', 'elx-rail-meta', e.mass + ' · ' + e.shells.replace(/,/g, '·') + ' · ' + prettyConfig(e.config));
      meta.title = '相对原子质量 · 电子层排布 · 电子排布式';
      railScroll.append(meta);

      const noteText = mode === 'model'
        ? (e.sym === 'H' ? '能力最低的模型落在氢。氢不形成经典杂化，杂化档位只作等级隐喻，化合物取含氢小分子。' : POEM[sym] || '这个位置由当前能力顺序自然落到。')
        : mode === 'plain'
          ? '目录未声明推理等级；可直接使用该模型，不生成杂化—等级对应。'
          : e.block === 'd'
            ? 'd 区以配位化合物为主，以下为八面体配位，仅用于浏览。'
            : e.block === 'f'
              ? 'f 区以离子化学为主，本版不展开 sp 杂化示例。'
              : NOBLE.has(e.sym)
                ? '稀有气体不形成常规杂化，仅可查看元素信息。'
                : '此位置保留给后续模型；仅浏览，不切换模型。';
      railScroll.append(el('p', 'elx-rail-note', noteText));

      const slots = mode === 'browse' ? e.browse : e.hybrids;
      const sec = el('div', 'elx-rail-sec');
      sec.append(el('span', null, mode === 'browse' ? (e.block === 'd' ? '配位几何 · 仅浏览' : '杂化 · 仅浏览') : '杂化 · 推理等级'));
      sec.append(el('em', null, mode === 'model' ? '点选即写回' : mode === 'plain' ? '等级未声明' : ''));
      railScroll.append(sec);

      const hybBox = el('div', 'elx-hybs');
      if (!slots.length) {
        hybBox.append(el('p', 'elx-rail-empty', NOBLE.has(e.sym) ? '该元素不形成常规杂化。' : '该元素无可用杂化示例。'));
      } else {
        let idx = 0;
        for (const h of slots) {
          const pair = entry ? entry.pairs.find((p) => p.hyb === h) : null;
          const off = !!(entry && entry.pairs.length && !pair);
          const pressed = !off && !!pair && state.railHyb === h && isAppliedElement(sym) && appliedLevel() === pair.level;
          const btn = el('button', 'elx-hyb' + (off ? ' is-off' : ''));
          btn.type = 'button';
          btn.dataset.hyb = h;
          btn.style.setProperty('--i', String(Math.min(idx, 6)));
          idx += 1;
          if (off) btn.disabled = true;
          else btn.setAttribute('aria-pressed', String(pressed));
          btn.append(orbital(HYBRIDS[h].shape));
          const main = el('span', 'elx-hyb-main');
          const sub = HYBRIDS[h].geo + ' · ' + HYBRIDS[h].task;
          main.append(el('b', null, HYBRIDS[h].label), el('span', null, sub));
          btn.append(main);
          if (off) btn.append(el('span', 'elx-hyb-lv', '无档位'));
          else if (pair) btn.append(el('span', 'elx-hyb-lv', levelLabel(pair.level)));
          else btn.append(el('span', 'elx-hyb-lv', mode === 'browse' ? '仅浏览' : '浏览'));
          if (pressed) btn.append(checkIcon());
          if (!off) {
            btn.setAttribute('aria-label', HYBRIDS[h].label + '，' + HYBRIDS[h].geo + (pair ? '，推理等级 ' + levelLabel(pair.level) : '，仅浏览'));
            btn.addEventListener('click', () => {
              if (mode === 'model' && pair) applyHybrid(sym, h);
              else {
                state.railHyb = h;
                state.lastHyb = h;
                renderRail(sym);
                persistState();
                if (root.dataset.kbd === '1') {
                  const again = rail.querySelector('[data-hyb="' + h + '"]');
                  if (again) again.focus({ preventScroll: true });
                }
              }
            }, { signal: ac.signal });
          }
          hybBox.append(btn);
        }
      }
      railScroll.append(hybBox);

      const sec2 = el('div', 'elx-rail-sec');
      sec2.append(el('span', null, '化合物 · 真实外观'), el('em', null, state.railHyb ? '点击换背景' : ''));
      railScroll.append(sec2);
      railScroll.append(compoundList(sym, state.railHyb));

      const foot = el('div', 'elx-rail-foot');
      if (mode === 'model') {
        const on = isAppliedElement(sym) && appliedLevel();
        const pair = on ? entry.pairs.find((p) => p.level === appliedLevel()) : null;
        foot.append(el('span', null, pair ? '已应用 · ' + HYBRIDS[pair.hyb].label + ' · ' + levelLabel(pair.level) : '点选杂化即写回模型与等级'));
      } else if (mode === 'plain') {
        if (isAppliedElement(sym)) foot.append(el('span', null, '已选择此模型 · 等级未声明'));
        else {
          const use = el('button', 'elx-link', '直接使用此模型');
          use.type = 'button';
          use.addEventListener('click', () => applyModel(sym), { signal: ac.signal });
          foot.append(use);
        }
      } else {
        foot.append(el('span', null, '仅浏览 · 不写回模型或等级'));
      }
      if (state.theme) {
        const chip = el('span', 'elx-theme-chip');
        const sw = el('i');
        sw.style.background = state.theme.hex;
        chip.append(sw, el('span', null, '背景 ' + state.theme.name));
        foot.append(chip);
        const reset = el('button', 'elx-link', '恢复默认白');
        reset.type = 'button';
        reset.addEventListener('click', () => clearTheme(true), { signal: ac.signal });
        foot.append(reset);
        const peek = el('button', 'elx-link', '收起看背景');
        peek.type = 'button';
        peek.addEventListener('click', () => close(), { signal: ac.signal });
        foot.append(peek);
      }
      railScroll.append(foot);

      if (state.selected) {
        rail.hidden = false;
        const fresh = !!state.railEnter;
        state.railEnter = false;
        railEnterPending = fresh;
        if (!fresh && Motion.on) animateRail(false);
      }
    }

    function compoundList(sym, hyb) {
      const box = el('div', 'elx-cmps');
      const rows = (CM[sym] && hyb && CM[sym][hyb]) || [];
      if (!hyb) {
        box.append(el('p', 'elx-rail-empty', '选择一个杂化后查看对应化合物。'));
        return box;
      }
      if (!rows.length) {
        const has = (EL.get(sym).browse.length || EL.get(sym).hybrids.length);
        box.append(el('p', 'elx-rail-empty', has ? '暂无可核实的化合物颜色，保持 DSH 默认白。' : '该元素无可浏览的杂化。'));
        return box;
      }
      rows.forEach((cmp, i) => {
        const key = sym + '|' + hyb + '|' + i;
        const btn = el('button', 'elx-cmp');
        btn.type = 'button';
        btn.dataset.key = key;
        btn.style.setProperty('--i', String(Math.min(i, 6)));
        btn.setAttribute('aria-pressed', String(!!state.theme && state.theme.key === key));
        const sw = el('i', 'elx-sw' + (cmp.hex === '#FFFFFF' ? ' is-none' : ''));
        if (cmp.hex !== '#FFFFFF') sw.style.background = cmp.hex;
        const main = el('span', 'elx-cmp-main');
        main.append(el('b', null, cmp.name), el('span', null, cmp.formula + ' · ' + cmp.form + ' · ' + cmp.color));
        main.append(el('span', 'elx-cmp-src', cmp.source + ' · 核对 ' + cmp.verifiedAt.slice(5)));
        btn.append(sw, main);
        btn.setAttribute('aria-label', cmp.name + ' ' + cmp.formula + '，' + cmp.form + '，' + cmp.color + (cmp.hex === '#FFFFFF' ? '，无色，回到默认白' : '，屏幕近似 ' + cmp.hex) + '，来源 ' + cmp.source + '。点击切换背景');
        btn.title = cmp.name + ' · ' + cmp.conditions + ' · ' + cmp.source;
        btn.addEventListener('click', () => setTheme(cmp, key), { signal: ac.signal });
        box.append(btn);
      });
      return box;
    }

    /* ------------------------------------------------------------- layout */
    function insertColumn() {
      const e = EL.get(state.selected);
      if (!e) return 19;
      return e.x >= 18 ? 18 : e.x + 1;
    }

    function computeLayout() {
      const wrapW = tableWrap.clientWidth;
      const cs = getComputedStyle(tableWrap);
      const inner = Math.max(320, wrapW - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight));
      const tableW = Math.max(inner, 930);
      const narrow = inner < 1000;
      const inline = !narrow && !!state.selected;
      const insert = inline ? insertColumn() : 19;
      const railW = inline ? 232 : 0;
      const gap = 4;
      const colCount = inline ? 19 : 18;
      const cellW = (tableW - (colCount - 1) * gap - railW) / 18;
      return { inner, tableW, narrow, inline, insert, railW, cellW, colCount };
    }

    let lastCellW = -1;
    function layout(animate) {
      const info = computeLayout();
      const cells = [...CELLS.values()];
      const labels = FB_LABELS.slice();
      lastCellW = info.cellW;
      let before = null;
      if (animate && state.open && Motion.on) {
        before = cells.map((c) => c.getBoundingClientRect());
      }
      table.classList.toggle('is-tight', info.cellW < 46);
      table.style.width = info.tableW.toFixed(1) + 'px';
      table.style.minWidth = info.tableW.toFixed(1) + 'px';
      const cols = [];
      for (let i = 1; i <= info.colCount; i += 1) cols.push((i === info.insert ? info.railW : info.cellW).toFixed(2) + 'px');
      table.style.gridTemplateColumns = cols.join(' ');
      for (const [sym, cell] of CELLS) {
        const e = EL.get(sym);
        cell.style.gridColumn = String(e.x + (info.inline && e.x >= info.insert ? 1 : 0));
      }
      for (const label of labels) label.style.gridColumn = String(1 + (info.inline && info.insert <= 1 ? 1 : 0));
      fitShells();

      if (state.open && state.selected) {
        if (info.inline) {
          if (rail.parentNode !== table) table.append(rail);
          rail.style.gridColumn = String(info.insert);
          rail.style.gridRow = '1 / 11';
          rail.style.width = '';
          rail.classList.remove('is-full');
          drawer.classList.remove('is-on');
          drawer.hidden = true;
          drawer.textContent = '';
        } else {
          if (rail.parentNode !== drawer) {
            drawer.textContent = '';
            drawer.append(rail);
          }
          rail.style.gridColumn = '';
          rail.style.gridRow = '';
          rail.style.width = '100%';
          drawer.hidden = false;
          drawer.classList.add('is-on');
          const head = drawer.querySelector('.elx-drawer-head');
          if (!head) {
            const h = el('div', 'elx-drawer-head');
            const e = EL.get(state.selected);
            const b = el('b', null, '杂化与化合物 · ' + e.sym);
            const close = el('button', 'elx-link', '收起');
            close.type = 'button';
            close.addEventListener('click', () => closeRail(), { signal: ac.signal });
            h.append(b, close);
            drawer.prepend(h);
          } else {
            head.querySelector('b').textContent = '杂化与化合物 · ' + EL.get(state.selected).sym;
          }
        }
        rail.hidden = false;
      } else {
        rail.hidden = true;
        rail.style.gridColumn = '';
        rail.style.gridRow = '';
        drawer.classList.remove('is-on');
        drawer.hidden = true;
        drawer.textContent = '';
      }

      if (before) flipCells(cells, before);
      tableWrap.classList.toggle('is-narrow', info.narrow);
    }

    /* FLIP: one measurement pass, then transform-only tweens. Every cell keeps
       its own animation handle, so a second selection cancels the first one on
       that cell instead of stacking two transforms. */
    function flipCells(cells, before) {
      requestAnimationFrame(() => {
        for (let i = 0; i < cells.length; i += 1) {
          const node = cells[i];
          const b = before[i];
          if (!node || !b) continue;
          const a = node.getBoundingClientRect();
          const dx = b.left - a.left;
          const dy = b.top - a.top;
          if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
          Motion.animate(node, [
            { transform: 'translate(' + dx.toFixed(2) + 'px,' + dy.toFixed(2) + 'px)' },
            { transform: 'translate(0px,0px)' },
          ], { duration: 430, easing: Motion.spring });
        }
      });
    }

    /* Rail: entrance, item stagger, and a light settle whenever the rail is
       re-rendered in place (switching hybrid or compound). */
    function animateRail(fresh) {
      if (!Motion.on || rail.hidden) return;
      if (fresh) {
        Motion.animate(rail, [
          { opacity: 0, transform: 'translateY(8px)' },
          { opacity: 1, transform: 'translateY(0px)' },
        ], { duration: 300, easing: Motion.easeOut });
        const items = Array.from(rail.querySelectorAll('.elx-hyb, .elx-cmp'));
        items.forEach((node, i) => {
          Motion.animate(node, [
            { opacity: 0, transform: 'translateY(5px)' },
            { opacity: 1, transform: 'translateY(0px)' },
          ], { duration: 260, delay: 40 + Math.min(i, 7) * 22, easing: Motion.spring, fill: 'backwards' });
        });
      } else {
        Motion.stop(railScroll);
        const anim = Motion.animate(railScroll, [
          { opacity: 0.55, transform: 'translateY(2px)' },
          { opacity: 1, transform: 'translateY(0px)' },
        ], { duration: 190, easing: Motion.easeOut });
        if (anim && railScroll.scrollTop) railScroll.scrollTop = Math.min(railScroll.scrollTop, railScroll.scrollHeight);
      }
    }

    function reveal(sym) {
      const cell = CELLS.get(sym);
      if (!cell) return;
      if (tableWrap.scrollWidth > tableWrap.clientWidth + 4) {
        const target = cell.offsetLeft - tableWrap.clientWidth / 2 + cell.offsetWidth / 2;
        tableWrap.scrollLeft = Math.max(0, target);
      }
      if (tableWrap.scrollHeight > tableWrap.clientHeight + 4) {
        const pitch = cell.offsetHeight + 4;
        const rowsAbove = Math.max(0, Math.floor((tableWrap.clientHeight - cell.offsetHeight) / pitch));
        const top = cell.offsetTop - rowsAbove * pitch;
        tableWrap.scrollTop = Math.max(0, Math.min(top, tableWrap.scrollHeight - tableWrap.clientHeight));
      }
    }

    /* ------------------------------------------------------------ selection */
    function updateSelection() {
      const applied = appliedEntry();
      for (const [sym, cell] of CELLS) {
        cell.classList.toggle('is-selected', sym === state.selected);
        cell.classList.toggle('is-current', !!(applied && applied.element.sym === sym));
        if (sym === state.selected) cell.setAttribute('aria-current', 'true');
        else cell.removeAttribute('aria-current');
        cell.tabIndex = sym === state.selected ? 0 : -1;
      }
      if (!state.selected && applied) {
        const cell = CELLS.get(applied.element.sym);
        if (cell) cell.tabIndex = 0;
      }
    }

    function selectElement(sym, o) {
      const e = EL.get(sym);
      if (!e) return;
      const options2 = o || {};
      if (state.selected === sym && !options2.force) { closeRail(); return; }
      state.selected = sym;
      state.lastSelected = sym;
      state.railEnter = true;
      const entry = map.get(sym);
      const mode = modeOf(sym);
      if (entry && entry.pairs.length) {
        const cur = appliedLevel();
        const match = entry.pairs.find((p) => p.level === cur);
        state.railHyb = (match || entry.pairs[entry.pairs.length - 1]).hyb;
      } else if (entry) {
        state.railHyb = defaultHyb(sym, entry, e.hybrids);
      } else {
        state.railHyb = defaultHyb(sym, null, e.browse);
      }
      state.lastHyb = state.railHyb;
      renderRail(sym);
      renderTitleNow();
      updateSelection();
      layout(true);
      if (state.open) {
        animateRail(railEnterPending);
        railEnterPending = false;
        pingAt(sym);
      }
      reveal(sym);
      persistState();
      if (!options2.silent) announce(e.zh + ' ' + e.sym + '，' + (mode === 'browse' ? '化学浏览' : '已展开杂化栏'));
      if (root.dataset.kbd === '1' && !options2.silent) {
        later(() => {
          const first = rail.querySelector('.elx-hyb:not(.is-off):not(:disabled), .elx-link, .elx-cmp');
          if (first) first.focus({ preventScroll: true });
        }, 50);
      }
    }

    function closeRail() {
      if (!state.selected) return;
      const sym = state.selected;
      state.selected = null;
      state.railHyb = null;
      rail.hidden = true;
      drawer.classList.remove('is-on');
      drawer.hidden = true;
      drawer.textContent = '';
      layout(true);
      updateSelection();
      renderTitleNow();
      const cell = CELLS.get(sym);
      if (cell) cell.focus({ preventScroll: true });
      announce('已收起杂化栏');
      persistState();
    }

    /* A single ring that expands out of the selected cell. One node per click,
       removed when its tween ends — no permanent layer, no layout work. */
    function pingAt(sym) {
      const cell = CELLS.get(sym);
      if (!cell || !Motion.on) return;
      for (const old of root.querySelectorAll('.elx-ping')) old.remove();
      const rect = cell.getBoundingClientRect();
      const ring = el('span', 'elx-ping');
      ring.style.left = rect.left.toFixed(1) + 'px';
      ring.style.top = rect.top.toFixed(1) + 'px';
      ring.style.width = rect.width.toFixed(1) + 'px';
      ring.style.height = rect.height.toFixed(1) + 'px';
      root.append(ring);
      Motion.animate(ring, [
        { opacity: 0.62, transform: 'scale(1)' },
        { opacity: 0, transform: 'scale(1.34)' },
      ], {
        duration: 520,
        easing: Motion.easeOut,
        onEnd: () => ring.remove(),
      });
      later(() => { if (ring.parentNode) ring.remove(); }, 700);
    }

    function flash(sym) {
      const cell = CELLS.get(sym);
      if (!cell || noMotion()) return;
      cell.classList.remove('flash');
      void cell.offsetWidth;
      cell.classList.add('flash');
    }

    async function applyHybrid(sym, hyb) {
      const entry = map.get(sym);
      if (!entry) return;
      const pair = entry.pairs.find((p) => p.hyb === hyb);
      if (!pair || state.pending) return;
      if (!entry.model.available) { showToast('该模型不在当前 DSH 目录中，未写回', 'warn'); return; }
      state.pending = true;
      const sel = { provider: entry.model.providerId, model: entry.model.id, reasoningEffort: hostEffortOf(entry.model, pair.level) };
      let result = null;
      try { result = store ? await store.select(sel) : null; } catch (err) { result = { ok: false, error: { message: String(err && err.message ? err.message : err) } }; }
      state.pending = false;
      if (result && result.ok === false) {
        const msg = result.error && result.error.message ? result.error.message : '写回失败';
        showToast('模型切换失败：' + msg, 'warn');
        renderPill(false);
        return;
      }
      state.railHyb = hyb;
      state.lastHyb = hyb;
      if (store) state.catalog = store.getSnapshot();
      renderPill(true);
      renderTitleNow();
      renderRail(sym);
      updateSelection();
      flash(sym);
      persistState();
      announce('已应用 ' + entry.element.zh + ' ' + entry.model.name + '，' + HYBRIDS[hyb].label + '，推理等级 ' + levelLabel(pair.level));
      showToast('已应用 · ' + entry.element.sym + ' ' + HYBRIDS[hyb].label + ' · ' + levelLabel(pair.level));
      if (root.dataset.kbd === '1') {
        later(() => {
          const again = rail.querySelector('[data-hyb="' + hyb + '"]');
          if (again) again.focus({ preventScroll: true });
        }, 40);
      }
    }

    async function applyModel(sym) {
      const entry = map.get(sym);
      if (!entry || entry.pairs.length || state.pending) return;
      if (!entry.model.available) { showToast('该模型不在当前 DSH 目录中，未写回', 'warn'); return; }
      state.pending = true;
      const sel = { provider: entry.model.providerId, model: entry.model.id };
      let result = null;
      try { result = store ? await store.select(sel) : null; } catch (err) { result = { ok: false, error: { message: String(err && err.message ? err.message : err) } }; }
      state.pending = false;
      if (result && result.ok === false) {
        showToast('模型切换失败', 'warn');
        return;
      }
      if (store) state.catalog = store.getSnapshot();
      renderPill(true);
      renderTitleNow();
      renderRail(sym);
      updateSelection();
      persistState();
      announce('已选择 ' + entry.model.name + '，目录未声明推理等级');
      showToast('已选择 ' + entry.model.name + ' · 等级未声明');
    }

    /* --------------------------------------------------------------- theme
       v10：把化合物背景从“实色遮罩”降成“颜色雾层”。色相、渐变方向、
       0 / 20 / 48 / 72 / 100% 的停靠位置全部保持原样，只降低 alpha：
       顶部 0.38 → 48% 0.24 → 72% 0.10 → 底部回到宿主背景。层本身仍是
       position:fixed + z-index:0 + pointer-events:none，挂在页面文字之后，
       所以 DSH 白底、左侧导航和顶部标题重新透出来，成为可读主体。
       两层交叉淡化、缓动和时长一律不动。 */
    const COMPOUND_BG_TOP_ALPHA = 0.38;
    const COMPOUND_BG_MID_ALPHA = 0.24;
    const COMPOUND_BG_LOW_ALPHA = 0.10;
    /* incoming 层的上浮位移；旧层只在顶部保留这么宽的一条交接带。 */
    const THEME_SLIDE_PX = 16;
    const grad = { front: gradA, back: gradB, generation: 0, timer: 0 };
    function gradientFor(rgb) {
      const r = rgb[0], g = rgb[1], b = rgb[2];
      const tint = 'rgba(' + r + ',' + g + ',' + b + ',';
      return 'linear-gradient(180deg, '
        + tint + COMPOUND_BG_TOP_ALPHA + ') 0%, '
        + tint + COMPOUND_BG_TOP_ALPHA + ') 20%, '
        + tint + COMPOUND_BG_MID_ALPHA + ') 48%, '
        + tint + COMPOUND_BG_LOW_ALPHA + ') 72%, '
        + 'var(--grad-end)' + ' 100%)';
    }
    function opacityOf(node) {
      const value = Number(getComputedStyle(node).opacity);
      return isFinite(value) ? value : 0;
    }
    function paintGradient(hex, instant) {
      const css = gradientFor(rgbOf(hex));
      grad.generation += 1;
      const gen = grad.generation;
      const off = instant || noMotion();
      const a = opacityOf(gradA);
      const b = opacityOf(gradB);
      const visible = Math.max(a, b);
      /* The dimmer layer receives the new gradient, so a mid-flight switch
         never repaints the layer the user is currently looking at. */
      const incoming = visible < 0.02 ? gradA : (a <= b ? gradA : gradB);
      const outgoing = incoming === gradA ? gradB : gradA;
      Motion.stop(incoming, true);
      Motion.stop(outgoing, true);
      incoming.style.backgroundImage = css;
      incoming.style.zIndex = '3';
      incoming.style.transform = 'translate3d(0,0,0)';
      incoming.style.clipPath = 'none';
      incoming.style.opacity = '1';
      if (off) {
        outgoing.style.opacity = '0';
        outgoing.style.zIndex = '1';
        grad.front = incoming;
        return;
      }
      /* v10：雾层是半透明的，两层同时在场会把 alpha 叠成更深的脏色。
         旧层只在顶部保留 incoming 还没盖住的 16px 交接带，下面立即退场；
         观感仍是原来的“新颜色上浮、旧颜色从顶边退去”，但没有叠色。 */
      outgoing.style.clipPath = 'inset(0 0 calc(100% - ' + THEME_SLIDE_PX + 'px) 0)';
      const start = visible < 0.02 ? 0 : opacityOf(incoming);
      Motion.animate(incoming, [
        { opacity: start, transform: 'translate3d(0,' + THEME_SLIDE_PX + 'px,0)', offset: 0, easing: 'cubic-bezier(.16,1,.3,1)' },
        { opacity: 1, transform: 'translate3d(0,4px,0)', offset: 0.62, easing: 'cubic-bezier(.22,1,.36,1)' },
        { opacity: 1, transform: 'translate3d(0,0,0)', offset: 1 },
      ], { duration: 640 });
      if (visible < 0.02) {
        outgoing.style.opacity = '0';
      } else {
        /* Freeze the outgoing at full instead of letting it dip: its colour is
           still the previous target, and the incoming layer covers it before it
           is retired. */
        const oa = opacityOf(outgoing);
        outgoing.style.opacity = '0';
        Motion.animate(outgoing, [
          { opacity: Math.max(oa, 0.98) },
          { opacity: 1, offset: 0.22 },
          { opacity: 0 },
        ], { duration: 340, delay: 280, easing: Motion.easeIn, fill: 'backwards' });
      }
      later(() => {
        if (grad.generation !== gen) return;
        outgoing.style.opacity = '0';
        outgoing.style.zIndex = '1';
        incoming.style.zIndex = '2';
        grad.front = incoming;
      }, 660);
    }
    function fadeGradient(instant) {
      grad.generation += 1;
      const gen = grad.generation;
      const a = opacityOf(gradA);
      const b = opacityOf(gradB);
      const front = a >= b ? gradA : gradB;
      const back = front === gradA ? gradB : gradA;
      if (instant || noMotion()) {
        gradA.style.opacity = '0';
        gradB.style.opacity = '0';
        return;
      }
      const start = opacityOf(front);
      front.style.opacity = '0';
      /* 清空交接带裁剪，恢复默认白时整层一起淡出，不留下一条色带。 */
      front.style.clipPath = 'none';
      Motion.animate(front, [{ opacity: start }, { opacity: 0 }], { duration: 380, easing: Motion.easeIn, fill: 'backwards' });
      back.style.opacity = '0';
      back.style.clipPath = 'none';
      later(() => {
        if (grad.generation !== gen) return;
        Motion.stop(front);
      }, 420);
    }

    function setTheme(cmp, key) {
      const hex = normHex(cmp.hex);
      if (!hex || hex === '#FFFFFF') {
        clearTheme(false);
        showToast(cmp.name + ' · ' + cmp.color + '，保持 DSH 默认白', 'ok');
        announce(cmp.name + '，' + cmp.color + '，背景保持默认白');
        return;
      }
      state.theme = {
        sym: cmp.sym, hyb: cmp.hyb, key, name: cmp.name, formula: cmp.formula,
        form: cmp.form, color: cmp.color, hex, source: cmp.source,
        conditions: cmp.conditions, verifiedAt: cmp.verifiedAt,
      };
      paintGradient(hex, false);
      root.dataset.theme = 'on';
      triggerRoot.dataset.theme = 'on';
      const rgb = rgbOf(hex);
      const dark = lumOf(rgb) < 0.42;
      if (typeof opts.onTheme === 'function') {
        opts.onTheme({
          name: cmp.name, formula: cmp.formula, color: cmp.color, hex,
          form: cmp.form, source: cmp.source, conditions: cmp.conditions,
          dark, key,
        });
      }
      renderRail(state.selected);
      renderFoot();
      persistState();
      announce(cmp.name + '，' + cmp.color + '，背景已切换');
      showToast(cmp.name + ' · ' + cmp.color + ' · 背景已切换', 'ok');
    }

    function clearTheme(byUser) {
      state.theme = null;
      fadeGradient(false);
      root.removeAttribute('data-theme');
      triggerRoot.removeAttribute('data-theme');
      if (typeof opts.onTheme === 'function') opts.onTheme(null);
      renderRail(state.selected);
      renderFoot();
      persistState();
      if (byUser) {
        showToast('已恢复 DSH 默认白', 'ok');
        announce('已恢复 DSH 默认白');
      }
    }

    function applyCompoundKey(key) {
      const parts = String(key || '').split('|');
      const rows = CM[parts[0]] && CM[parts[0]][parts[1]];
      const cmp = rows && rows[Number(parts[2])];
      if (cmp) setTheme(cmp, key);
      return !!cmp;
    }

    /* --------------------------------------------------------------- foot */
    function renderFoot() {
      const left = ref('footLeft');
      left.textContent = '';
      const total = map.size;
      const ok = issues.length === 0;
      const unavailable = catalogModels.filter((m) => !m.available).length;
      left.append(el('span', null, '校验' + (ok ? '通过' : '异常') + ' · 映射 ' + total + '/' + catalogModels.length + ' · 预留 ' + (118 - total)));
      if (unavailable) left.append(el('span', 'warn', ' · ' + unavailable + ' 个模型不可用'));
      if (unmapped.length) left.append(el('span', 'warn', ' · ' + unmapped.length + ' 个模型未映射'));
      if (state.theme) {
        const chip = el('span', 'elx-foot-theme');
        const sw = el('i');
        sw.style.background = state.theme.hex;
        chip.append(sw, el('span', null, state.theme.name));
        left.append(chip);
        const reset = el('button', 'elx-link', '恢复默认白');
        reset.type = 'button';
        reset.addEventListener('click', () => clearTheme(true), { signal: ac.signal });
        left.append(reset);
        const peek = el('button', 'elx-link', '看背景');
        peek.type = 'button';
        peek.addEventListener('click', () => close(), { signal: ac.signal });
        left.append(peek);
      }
    }

    /* --------------------------------------------------------------- tip */
    let tipSym = null;
    const mouse = { x: 0, y: 0 };
    let hideTimer = 0;
    function showTip(cell) {
      const sym = cell.dataset.sym;
      const e = EL.get(sym);
      if (!e) return;
      window.clearTimeout(hideTimer);
      tipSym = sym;
      const entry = map.get(sym);
      tip.textContent = '';
      const line = el('div');
      line.append(el('b', null, e.zh), document.createTextNode(' · ' + e.sym + ' · ' + e.en));
      tip.append(line);
      const mrow = el('div', 'tip-model');
      if (entry) {
        mrow.append(el('i'), el('span', null, entry.model.name));
        mrow.dataset.p = entry.model.providerKey;
      } else {
        mrow.classList.add('is-empty');
        mrow.textContent = '预留位 · 暂无模型';
      }
      tip.append(mrow);
      if (entry) {
        const meta = [
          entry.model.providerName,
          '能力 #' + entry.model.rank,
          billingLabel(entry.model),
          entry.model.levels.length ? entry.model.levels.map(levelLabel).join(' / ') : '等级未声明',
        ].filter(Boolean).join(' · ');
        tip.append(el('div', 'tip-mono', meta + (entry.model.available ? '' : ' · 目录不可用')));
      }
      tip.append(el('div', 'tip-mono', 'Z ' + e.z + ' · ' + e.mass + ' · ' + e.shells.replace(/,/g, '·')));
      tip.append(el('div', 'tip-mono', prettyConfig(e.config)));
      let hint = '点击查看化学信息';
      if (entry && !entry.noLevels) hint = '点击在列间展开杂化栏';
      else if (entry) hint = '点击展开 · 等级未声明';
      tip.append(el('div', 'tip-hint', hint));
      tip.hidden = false;
      placeTip(cell);
      requestAnimationFrame(() => tip.classList.add('is-in'));
    }
    /* Tooltip position lives in a transform, and a css transition does the
       gliding, so switching cells never teleports the card. Inside one cell the
       card follows the pointer exactly — a transition per pointermove would
       lag the cursor. */
    let tipPlaced = false;
    function placeTip(cell) {
      if (tip.hidden) return;
      const rect = cell.getBoundingClientRect();
      const tw = tip.offsetWidth;
      const th = tip.offsetHeight;
      let x = mouse.x + 14;
      let y = mouse.y + 18;
      if (x + tw > window.innerWidth - 10) x = Math.max(8, mouse.x - tw - 14);
      if (y + th > window.innerHeight - 10) y = Math.max(8, mouse.y - th - 14);
      if (document.activeElement === cell) {
        x = Math.min(rect.left, window.innerWidth - tw - 10);
        y = rect.bottom + 8;
        if (y + th > window.innerHeight - 10) y = Math.max(8, rect.top - th - 8);
      }
      const overlapX = x < rect.right && x + tw > rect.left;
      const overlapY = y < rect.bottom && y + th > rect.top;
      if (overlapX && overlapY) {
        if (rect.right + 8 + tw < window.innerWidth) x = rect.right + 8;
        else if (rect.left - 8 - tw > 0) x = rect.left - 8 - tw;
        else y = rect.top - th - 8 > 0 ? rect.top - th - 8 : rect.bottom + 8;
      }
      const tx = Math.round(x);
      const ty = Math.round(y);
      const target = 'translate3d(' + tx + 'px,' + ty + 'px,0)';
      if (!tipPlaced) {
        /* First appearance: place without travelling, then let the css
           transition do the gliding for every later cell change. */
        tip.style.transition = 'opacity .16s var(--ease-out)';
        tip.style.transform = target;
        void tip.offsetWidth;
        tip.style.transition = '';
        tipPlaced = true;
      } else {
        tip.style.transform = target;
      }
    }
    function hideTip() {
      tipPlaced = false;
      tip.classList.remove('is-in');
      tipSym = null;
      hideTimer = window.setTimeout(() => { tip.hidden = true; }, 160);
    }

    /* --------------------------------------------------------------- toast */
    let toastTimer = 0;
    function showToast(message, tone) {
      window.clearTimeout(toastTimer);
      toastText.textContent = message;
      toastEl.className = 'elx-toast is-in' + (tone ? ' tone-' + tone : '');
      toastTimer = window.setTimeout(() => { toastEl.classList.remove('is-in'); }, 2800);
    }
    function announce(message) {
      live.textContent = '';
      later(() => { live.textContent = message; }, 20);
    }

    /* --------------------------------------------------------------- nav */
    function nav(from, dx, dy) {
      let best = null;
      let bestScore = Infinity;
      if (dx) {
        for (const e of EL.values()) {
          if (e.y !== from.y) continue;
          const ddx = e.x - from.x;
          if (Math.sign(ddx) !== dx) continue;
          const score = Math.abs(ddx);
          if (score < bestScore) { bestScore = score; best = e; }
        }
        if (best) return best;
      }
      if (dy) {
        for (const e of EL.values()) {
          if (e.x !== from.x) continue;
          const ddy = e.y - from.y;
          if (Math.sign(ddy) !== dy) continue;
          const score = Math.abs(ddy);
          if (score < bestScore) { bestScore = score; best = e; }
        }
        if (best) return best;
      }
      return null;
    }
    function focusCell(sym) {
      for (const cell of CELLS.values()) cell.tabIndex = -1;
      const cell = CELLS.get(sym);
      if (!cell) return;
      cell.tabIndex = 0;
      cell.focus({ preventScroll: true });
    }

    /* ------------------------------------------------------------- dialogs */
    function openEvidence() {
      const dlg = ref('evidence');
      const body = ref('evidenceBody');
      body.textContent = '';
      body.append(el('p', null, '共 ' + COMPOUNDS.length + ' 条。颜色取文献外观描述；屏幕色值为显示近似，不反过来定义物质颜色。核对日期 2026-12-03。'));
      const tbl = el('table');
      const head = el('thead');
      const hr = el('tr');
      for (const t of ['元素', '杂化', '化合物', '化学式', '物态 / 条件', '观测外观', '屏幕色值', '出处', '核对']) hr.append(el('th', null, t));
      head.append(hr);
      tbl.append(head);
      const tb = el('tbody');
      for (const cmp of COMPOUNDS) {
        const tr = el('tr');
        tr.append(el('td', 'mono', cmp.sym), el('td', 'mono', HYBRIDS[cmp.hyb] ? HYBRIDS[cmp.hyb].label : cmp.hyb));
        tr.append(el('td', null, cmp.name), el('td', 'mono', cmp.formula));
        tr.append(el('td', null, cmp.form + ' · ' + cmp.conditions), el('td', null, cmp.color));
        const td = el('td', 'mono');
        if (cmp.hex === '#FFFFFF') td.append(el('span', null, '默认白'));
        else {
          const sw = el('span', 'sw-cell');
          sw.style.background = cmp.hex;
          td.append(sw, el('span', null, cmp.hex));
        }
        tr.append(td, el('td', null, cmp.source), el('td', 'mono', cmp.verifiedAt));
        tb.append(tr);
      }
      tbl.append(tb);
      body.append(tbl);
      body.append(el('p', null, '无色、透明或白色的物质统一映射到 DSH 默认白，不创建彩色渐变。条件不同颜色可能不同（如碘晶体与碘蒸气），条目已分别标注。'));
      dlg.showModal();
      dlg.focus({ preventScroll: true });
    }

    function openDiag() {
      const dlg = ref('diag');
      const body = ref('diagBody');
      const models = flattenCatalog(state.catalog);
      const unavailable = models.filter((model) => !model.available);
      const drift = models.filter((model) => model.providerKey !== 'deepseek'
        && model.hostLevels && model.hostLevels.length
        && model.hostLevels.join(',') !== model.levels.join(','));
      ref('diagSub').textContent = models.length + ' 个模型 · 已映射 ' + modelMap.size + ' · 未映射 ' + unmapped.length + ' · 预留元素位 ' + (118 - map.size) + ' · 目录 ' + CATALOG_VERSION;
      body.textContent = '';
      const cur = state.catalog.current;
      const curModel = currentModelEntry();
      let curText = '尚无当前模型';
      if (cur) {
        curText = '当前：' + cur.provider + ' / ' + cur.model + (cur.reasoningEffort ? ' / ' + levelLabel(cur.reasoningEffort) : ' / 等级未声明');
        if (!curModel) curText += '（不在白名单，界面回退显示默认模型；未改写宿主会话）';
      }
      body.append(el('p', null, curText + '。'));
      if (issues.length) body.append(el('p', 'warn', '校验发现 ' + issues.length + ' 项异常：' + issues.join('；')));
      else body.append(el('p', 'ok', '完整性校验通过：元素唯一、模型唯一、账号归属 2 / 14、排名 1–16、杂化—等级一一对应。'));
      if (unavailable.length) {
        body.append(el('p', 'warn', '当前 DSH 目录未确认（已标注不可用，不写回）：' + unavailable.map((m) => m.name + '（' + m.modelId + '）').join('、') + '。'));
      }
      if (drift.length) {
        body.append(el('p', 'warn', '宿主等级与表格不一致（界面按表格显示与写回）：' + drift.map((m) => m.name + '（' + m.modelId + '：宿主 ' + m.hostLevels.join('/') + '，表格 ' + (m.levels.length ? m.levels.join('/') : '未声明') + '）').join('；') + '。'));
      }

      const tbl = el('table');
      const thead = el('thead');
      const hr = el('tr');
      for (const t of ['能力序', '模型', '账号', '倍率', '推理等级', '元素', '杂化 → 等级']) hr.append(el('th', null, t));
      thead.append(hr);
      tbl.append(thead);
      const tb = el('tbody');
      models.forEach((model) => {
        const entry = modelMap.get(model.uid);
        const tr = el('tr');
        tr.append(el('td', 'mono', '#' + model.rank));
        const td = el('td');
        td.append(el('div', null, model.name + (model.available ? '' : '（不可用）')), el('div', 'mono', model.modelId + (model.ctx ? ' · ' + model.ctx : '')));
        tr.append(td);
        tr.append(el('td', null, model.providerName + (model.region ? ' · ' + model.region : '')));
        tr.append(el('td', 'mono', billingLabel(model)));
        tr.append(el('td', 'mono', model.levels.length ? model.levels.map(levelLabel).join(' / ') : '未声明'));
        tr.append(el('td', 'mono', entry ? entry.element.sym + ' · ' + entry.element.zh : '—'));
        const mc = el('td', 'mono');
        if (entry && entry.pairs.length) mc.textContent = entry.pairs.map((p) => HYBRIDS[p.hyb].label + '→' + levelLabel(p.level)).join('  ');
        else if (entry) mc.textContent = '直接选择 · 无等级映射';
        else mc.textContent = '—';
        tr.append(mc);
        if (!entry) tr.classList.add('warn');
        tb.append(tr);
      });
      tbl.append(tb);
      body.append(tbl);

      body.append(el('h3', null, '规则'));
      body.append(el('p', null, '能力序固定为 1 最强、16 最弱，取 model-catalog 的 capabilityRank，不按名称、倍率或旧目录顺序猜。能力 #16（Hy4 ×0.00）映射到 H，之后按 15→1、原子序数顺延；元素可用杂化数少于模型等级数时跳过该元素。倍率只作计费参考，0.00 是限免状态，不参与能力排序。'));
      body.append(el('p', null, '目录未声明等级的模型仍占元素位并可直接选择，不伪造等级。因档位不足被跳过的元素：' + (skipped.join('、') || '无') + '。'));
      if (unmapped.length) body.append(el('p', 'warn', '未映射：' + unmapped.map((u) => u.model.name).join('、') + '。'));
      body.append(el('h3', null, '写回'));
      body.append(el('p', null, '独立预览：写入 sessionStorage，不会调用真实模型。插件：入口注册在 conversation.input.model，读写 DSH 的 ctx.modelDirectories / directory.select()；真实写回未在本机运行中的 DSH 内实测，详见 README 的限制说明。'));
      dlg.showModal();
      dlg.focus({ preventScroll: true });
    }

    /* ------------------------------------------------------------- persist */
    const PKEY = 'dsh.elemental.v10';
    try { sessionStorage.removeItem('dsh.elemental.v9'); } catch (err) { /* 预览环境禁用存储时忽略 */ }
    function persistState() {
      try {
        sessionStorage.setItem(PKEY, JSON.stringify({
          filter: state.filter,
          theme: state.theme ? state.theme.key : null,
          last: state.lastSelected,
          hyb: state.lastHyb,
        }));
      } catch (err) { /* 预览环境禁用存储时忽略 */ }
    }
    function restoreState() {
      let data = null;
      try { data = JSON.parse(sessionStorage.getItem(PKEY) || 'null'); } catch (err) { data = null; }
      if (!data) return;
      if (['all', 'deepseek', 'workbuddy'].includes(data.filter)) state.filter = data.filter;
      if (data.last && EL.has(data.last)) state.lastSelected = data.last;
      if (data.hyb && HYBRIDS[data.hyb]) state.lastHyb = data.hyb;
      if (data.theme) {
        const parts = String(data.theme).split('|');
        const rows = CM[parts[0]] && CM[parts[0]][parts[1]];
        const cmp = rows && rows[Number(parts[2])];
        if (cmp) {
          state.theme = {
            sym: cmp.sym, hyb: cmp.hyb, key: data.theme, name: cmp.name, formula: cmp.formula,
            form: cmp.form, color: cmp.color, hex: cmp.hex, source: cmp.source,
            conditions: cmp.conditions, verifiedAt: cmp.verifiedAt,
          };
        }
      }
    }

    /* ---------------------------------------------------------------- open */
    /* The panel is tweened from its resting css state, never transitioned from
       a class, so a click-to-close during the opening still interrupts cleanly
       and the current matrix is used as the new starting point. */
    function panelTween(opening) {
      const running = panel.getAnimations ? panel.getAnimations().length : 0;
      let cur = null;
      if (running) {
        const cs = getComputedStyle(panel);
        cur = { opacity: cs.opacity, transform: cs.transform === 'none' ? 'none' : cs.transform };
      }
      Motion.stop(panel, true);
      if (opening) {
        panel.hidden = false;
        panel.classList.add('is-in');
      } else {
        panel.classList.remove('is-in');
      }
      if (!Motion.on) {
        if (!opening) panel.hidden = true;
        return;
      }
      const rest = { opacity: '0', transform: 'translateX(-50%) translateY(10px) scale(.985)' };
      const shown = { opacity: '1', transform: 'translateX(-50%) translateY(0px) scale(1)' };
      const from = cur || (opening ? rest : shown);
      Motion.animate(panel, [from, opening ? shown : rest], {
        duration: opening ? 430 : 250,
        easing: opening ? Motion.easeOut : Motion.easeIn,
        onEnd: () => {
          if (!opening && !state.open) panel.hidden = true;
        },
      });
    }

    function open() {
      if (state.open) return;
      if (!map || !map.size) {
        showToast('模型目录为空，无法展开周期表', 'warn');
        return;
      }
      state.open = true;
      const applied = appliedEntry();
      let target = state.lastSelected && EL.has(state.lastSelected) ? state.lastSelected : null;
      if (!target && applied) target = applied.element.sym;
      if (!target) target = [...map.keys()][0];
      pill.setAttribute('aria-expanded', 'true');
      panelTween(true);
      selectElement(target, { silent: true, force: true });
      applyFilter();
      renderFoot();
      renderTitleNow();
      updateSelection();
      later(() => {
        if (!state.open) return;
        const cell = CELLS.get(target);
        if (cell) cell.focus({ preventScroll: true });
      }, 120);
      later(() => {
        if (!state.open) return;
        reveal(target);
        if (Math.abs(computeLayout().cellW - lastCellW) > 0.4) layout(false);
      }, 380);
      announce('已展开元素周期表');
    }

    function close() {
      if (!state.open) return;
      state.open = false;
      panelTween(false);
      pill.setAttribute('aria-expanded', 'false');
      hideTip();
      later(() => {
        if (state.open) return;
        panel.hidden = true;
        state.selected = null;
        state.railHyb = null;
        rail.hidden = true;
        drawer.classList.remove('is-on');
        drawer.hidden = true;
        applyFilter();
        updateSelection();
        renderTitleNow();
      }, 300);
      pill.focus({ preventScroll: true });
      announce('已关闭元素周期表');
    }

    /* -------------------------------------------------------------- events */
    pill.addEventListener('click', () => { if (state.open) close(); else open(); }, { signal: ac.signal });
    panel.addEventListener('click', (event) => {
      const act = event.target.closest('[data-act]');
      if (act) {
        if (act.dataset.act === 'close') close();
        if (act.dataset.act === 'diag') openDiag();
        if (act.dataset.act === 'evidence') openEvidence();
        if (act.dataset.act === 'motion') openMotion();
        return;
      }
      const fb = event.target.closest('[data-filter]');
      if (fb) { setFilter(fb.dataset.filter, true); return; }
    }, { signal: ac.signal });

    table.addEventListener('click', (event) => {
      const cell = event.target.closest('.el');
      if (!cell) return;
      selectElement(cell.dataset.sym);
      if (event.detail === 0) {
        later(() => {
          const first = rail.querySelector('.elx-hyb:not(.is-off):not(:disabled), .elx-cmp, .elx-link');
          if (first) first.focus({ preventScroll: true });
        }, 40);
      }
    }, { signal: ac.signal });

    table.addEventListener('keydown', (event) => {
      const cell = event.target.closest('.el');
      if (!cell) return;
      const e = EL.get(cell.dataset.sym);
      const dirs = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      const dir = dirs[event.key];
      if (!dir) return;
      event.preventDefault();
      const next = nav(e, dir[0], dir[1]);
      if (next) { hideTip(); focusCell(next.sym); }
    }, { signal: ac.signal });

    table.addEventListener('pointerover', (event) => {
      const cell = event.target.closest('.el');
      if (!cell) return;
      mouse.x = event.clientX;
      mouse.y = event.clientY;
      if (tipSym === cell.dataset.sym) return;
      showTip(cell);
    }, { signal: ac.signal });
    table.addEventListener('pointermove', (event) => {
      if (!tipSym) return;
      mouse.x = event.clientX;
      mouse.y = event.clientY;
      const cell = event.target.closest('.el');
      if (cell) placeTip(cell);
    }, { signal: ac.signal });
    table.addEventListener('pointerout', (event) => {
      const to = event.relatedTarget;
      if (to && to.closest && to.closest('.el')) return;
      hideTip();
    }, { signal: ac.signal });
    table.addEventListener('focusin', (event) => {
      const cell = event.target.closest('.el');
      if (!cell || root.dataset.kbd !== '1') return;
      mouse.x = 0;
      mouse.y = 0;
      showTip(cell);
    }, { signal: ac.signal });
    table.addEventListener('focusout', () => {
      later(() => { if (!table.contains(document.activeElement)) hideTip(); }, 10);
    }, { signal: ac.signal });

    document.addEventListener('pointerdown', (event) => {
      root.dataset.kbd = '0';
      if (!state.open) return;
      if (event.target.closest('.elx-panel, .elx-pill, .elx-dialog, .elx-tip, .elx-lab')) return;
      close();
    }, { signal: ac.signal });

    lab.addEventListener('click', (event) => {
      const preset = event.target.closest('[data-preset]');
      if (preset) { Motion.setPreset(preset.dataset.preset); syncLab(); return; }
      const act = event.target.closest('[data-lab]');
      if (!act) return;
      if (act.dataset.lab === 'close') closeMotion();
      else if (act.dataset.lab === 'play') replay();
    }, { signal: ac.signal });

    lab.addEventListener('input', (event) => {
      const input = event.target;
      const key = input && input.dataset ? input.dataset.lab : null;
      if (!key || key === 'close' || key === 'play' || key === 'bars') return;
      const value = Number(input.value);
      if (!isFinite(value)) return;
      Motion.tune(key === 'scale' ? { scale: value / 100 } : { [key]: value });
      syncLab();
    }, { signal: ac.signal });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Tab' || event.key.indexOf('Arrow') === 0 || event.key === 'Enter' || event.key === ' ' || event.key === 'Escape') {
        root.dataset.kbd = '1';
      }
      if (event.key !== 'Escape') return;
      const evidence = ref('evidence');
      const diag = ref('diag');
      if ((evidence && evidence.open) || (diag && diag.open)) return;
      if (!lab.hidden) {
        event.preventDefault();
        closeMotion();
        return;
      }
      if (!state.open) return;
      if (state.selected) {
        event.preventDefault();
        closeRail();
      } else {
        event.preventDefault();
        close();
      }
    }, { signal: ac.signal });

    for (const dlg of [ref('evidence'), ref('diag')]) {
      dlg.addEventListener('click', (event) => {
        const closeBtn = event.target.closest('[data-close]');
        if (closeBtn) dlg.close();
        if (event.target === dlg) {
          const rect = dlg.getBoundingClientRect();
          if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dlg.close();
        }
      }, { signal: ac.signal });
    }

    on(window, 'resize', () => { hideTip(); layout(false); });
    on(window, 'scroll', () => hideTip(), true);

    on(window, 'message', (event) => {
      const data = event.data || {};
      if (data.type === 'elemental:cmd') {
        if (data.cmd === 'open') open();
        if (data.cmd === 'close') close();
        if (data.cmd === 'apply' && data.sym) {
          const entry = map.get(data.sym);
          if (!entry) return;
          if (entry.pairs.length) {
            const pair = entry.pairs.find((p) => p.hyb === data.hyb) || entry.pairs[0];
            if (pair) applyHybrid(data.sym, pair.hyb);
          } else applyModel(data.sym);
        }
      }
    });

    /* --------------------------------------------------------------- store */
    let unsubscribe = null;
    if (store) {
      if (typeof store.subscribe === 'function') unsubscribe = store.subscribe(() => {
        const snap = store.getSnapshot();
        const prev = state.catalog.current;
        state.catalog = snap;
        const nextCur = snap.current;
        const models = flattenCatalog(snap);
        const sig = models.map((m) => m.uid + ':' + m.levels.join(',') + ':' + (m.available ? '1' : '0') + ':' + m.id).join('|');
        if (sig !== signature) { signature = sig; buildMapping(models); }
        renderPill(false);
        renderTitleNow();
        if (state.open && nextCur && (!prev || prev.provider !== nextCur.provider || prev.model !== nextCur.model)) {
          const entry = appliedEntry();
          if (entry && entry.element.sym !== state.selected) selectElement(entry.element.sym, { silent: true, force: true });
        }
        if (state.open) { renderRail(state.selected); updateSelection(); renderFoot(); }
      });
      state.catalog = store.getSnapshot();
    }

    /* ---------------------------------------------------------------- mode */
    function setMode(mode) {
      state.mode = mode === 'dark' ? 'dark' : 'light';
      triggerRoot.dataset.mode = state.mode;
      root.dataset.mode = state.mode;
    }
    function detectMode() {
      if (opts.mode === 'dark' || opts.mode === 'light') return opts.mode;
      if (document.body) return document.body.hasAttribute('data-ds-dark-theme') ? 'dark' : 'light';
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
      return 'light';
    }
    if (!opts.mode || opts.mode === 'auto') {
      setMode(detectMode());
      if (window.matchMedia) {
        const mq = window.matchMedia('(prefers-color-scheme: dark)');
        const fn = () => { if (!opts.mode || opts.mode === 'auto') setMode(detectMode()); };
        if (mq.addEventListener) mq.addEventListener('change', fn, { signal: ac.signal });
      }
      const mo = new MutationObserver(() => { if (!opts.mode || opts.mode === 'auto') setMode(detectMode()); });
      mo.observe(document.body, { attributes: true, attributeFilter: ['data-ds-dark-theme'] });
      ac.signal.addEventListener('abort', () => mo.disconnect());
    }

    /* ---------------------------------------------------------------- boot */
    restoreState();
    if (state.theme) {
      paintGradient(state.theme.hex, true);
      root.dataset.theme = 'on';
      triggerRoot.dataset.theme = 'on';
      if (typeof opts.onTheme === 'function') {
        const cmp = state.theme;
        opts.onTheme({
          name: cmp.name, formula: cmp.formula, color: cmp.color, hex: cmp.hex,
          form: cmp.form, source: cmp.source, conditions: cmp.conditions,
          dark: lumOf(rgbOf(cmp.hex)) < 0.42, key: cmp.key,
        });
      }
    }
    if (state.catalog) {
      state.catalog = store ? store.getSnapshot() : state.catalog;
      const models = flattenCatalog(state.catalog);
      signature = models.map((m) => m.uid + ':' + m.levels.join(',') + ':' + (m.available ? '1' : '0') + ':' + m.id).join('|');
      buildMapping(models);
      setFilter(state.filter, false);
      renderPill(false);
      renderTitleNow();
      renderFoot();
    }
    layout(false);
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => { if (state.open) layout(false); });
      ro.observe(tableWrap);
      ac.signal.addEventListener('abort', () => ro.disconnect());
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => { if (state.open) layout(false); }).catch(() => { /* 忽略 */ });
    }
    later(() => { if (state.open) layout(false); }, 260);

    /* ----------------------------------------------------------------- api */
    const handle = {
      open,
      close,
      clearTheme: () => clearTheme(true),
      setFilter,
      setMode,
      openEvidence,
      openDiag,
      openMotion,
      closeMotion,
      setMotion(name) { Motion.setPreset(name); syncLab(); },
      getMotion: () => ({ preset: Motion.state.preset, scale: Motion.state.scale, stiffness: Motion.state.stiffness, damping: Motion.state.damping, reduced: Motion.reduced }),
      replayMotion: replay,
      applyCompoundKey,
      getState: () => ({
        open: state.open, selected: state.selected, railHyb: state.railHyb,
        filter: state.filter, theme: state.theme, mode: state.mode,
        applied: state.catalog.current, motion: Motion.state.preset,
      }),
      selectElement,
      destroy() {
        clearTimers();
        window.clearTimeout(toastTimer);
        window.clearTimeout(hideTimer);
        if (unsubscribe) { try { unsubscribe(); } catch (err) { /* 忽略 */ } unsubscribe = null; }
        if (state.theme && typeof opts.onTheme === 'function') {
          try { opts.onTheme(null); } catch (err) { /* 忽略 */ }
        }
        Motion.stop(panel, true);
        Motion.stop(rail, true);
        for (const layer of [gradA, gradB]) Motion.stop(layer, true);
        ac.abort();
        triggerRoot.remove();
        root.remove();
        releaseStyle();
      },
    };
    return handle;
  }

  const POEM = {
    H: '一切的起点，最轻的原子。',
    B: '缺电子的三角，天生的路易斯酸。',
    C: '有机世界的骨架，最稳的底座。',
    N: '空气的大头，三键很难拆。',
    O: '电负性第二，几乎什么都想抢。',
    Al: '轻、钝，但撑得住。',
    Si: '半导体的母语。',
    P: '五价的花样最多。',
    S: '黄色的耐心，成键很灵活。',
    Cl: '黄绿色的强氧化者。',
    Ga: '手心就能融化的金属。',
    Ge: '半导体家族的老二。',
    Ca: '骨头的矿物基底。',
    Sc: '轻稀土的门槛。',
  };

  global.__ElementalCore = { create: createElementalUI, HYBRIDS, LEVEL_CN };
})(typeof window !== 'undefined' ? window : globalThis);
