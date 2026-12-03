/* DSH 元素周期表 · 左侧栏入口（生成物，勿手改；由 tools/build.mjs 从 src/page.template.js 生成） */
window.__ModuleLoader__.load({
  id: '__PKG_NAME__',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    /* ---------------------------------------------------------------- data */
    const CATALOG = __CATALOG__;

    /* 周期表 UI 引擎（与 B 版页面共用同一份实现） */
    const CORE = (function () {
      /*__CORE__*/
      const api = window.__ElementalCore;
      try { delete window.__ElementalCore; } catch (err) { window.__ElementalCore = undefined; }
      return api;
    })();
    if (!CORE) throw new Error('elemental table: core failed to initialize');

    const MODELS = CATALOG.models.slice().sort(function (a, b) { return a.capabilityRank - b.capabilityRank; });

    /* 把卡片目录折成 modelDirectories 快照的 groups 形状 */
    const GROUPS = (function () {
      const groups = [];
      const byProvider = new Map();
      for (const m of MODELS) {
        if (!byProvider.has(m.providerId)) {
          const group = { id: m.providerId, name: m.account, models: [] };
          byProvider.set(m.providerId, group);
          groups.push(group);
        }
        byProvider.get(m.providerId).models.push({
          id: m.modelId,
          name: m.displayName,
          contextWindow: m.contextWindow,
          reasoning: {
            efforts: (m.reasoningLevels || []).map(function (id) {
              return { id: id, name: (m.reasoningDisplayMap || {})[id] || id };
            }),
            defaultEffort: (m.reasoningLevels || [])[(m.reasoningLevels || []).length - 1],
          },
        });
      }
      return groups;
    })();
    const GROUP_BY_ID = new Map(GROUPS.map(function (g) { return [g.id, g]; }));

    function findModel(provider, model) {
      const group = GROUP_BY_ID.get(provider);
      if (!group) return null;
      return group.models.find(function (m) { return m.id === model; }) || null;
    }

    function defaultSelection() {
      const d = MODELS.find(function (m) { return m.modelId === (CATALOG.defaultModelId || 'deepseek-flash'); }) || MODELS[0];
      const levels = d.reasoningLevels || [];
      const effort = levels[levels.length - 1];
      return effort === undefined
        ? { provider: d.providerId, model: d.modelId }
        : { provider: d.providerId, model: d.modelId, reasoningEffort: effort };
    }

    const STORE_KEY = 'dsh.elemental.table.selection';

    function validSelection(saved) {
      if (!saved || typeof saved !== 'object') return null;
      const model = findModel(saved.provider, saved.model);
      if (!model) return null;
      const efforts = model.reasoning.efforts;
      const effort = efforts.some(function (e) { return e.id === saved.reasoningEffort; })
        ? saved.reasoningEffort
        : model.reasoning.defaultEffort;
      return effort === undefined
        ? { provider: saved.provider, model: saved.model }
        : { provider: saved.provider, model: saved.model, reasoningEffort: effort };
    }

    function createStore() {
      let current = (function () {
        let saved = null;
        try { saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); } catch (err) { saved = null; }
        return validSelection(saved) || defaultSelection();
      })();
      const listeners = new Set();
      return {
        getSnapshot: function () {
          return { status: 'ready', groups: GROUPS, current: Object.assign({}, current), error: null };
        },
        subscribe: function (fn) {
          listeners.add(fn);
          return function () { listeners.delete(fn); };
        },
        select: function (selection) {
          const model = findModel(selection.provider, selection.model);
          if (!model) return Promise.resolve({ ok: false, error: { code: 'model/missing', message: '模型不在当前目录' } });
          const wanted = selection.reasoningEffort;
          if (wanted !== undefined && !model.reasoning.efforts.some(function (e) { return e.id === wanted; })) {
            return Promise.resolve({ ok: false, error: { code: 'model/effort', message: '该模型不支持推理等级 ' + wanted } });
          }
          current = wanted === undefined
            ? { provider: selection.provider, model: selection.model }
            : { provider: selection.provider, model: selection.model, reasoningEffort: wanted };
          try { localStorage.setItem(STORE_KEY, JSON.stringify(current)); } catch (err) { /* 忽略 */ }
          for (const fn of Array.from(listeners)) {
            try { fn(); } catch (err) { /* 忽略单个订阅者 */ }
          }
          return Promise.resolve({ ok: true, value: undefined });
        },
      };
    }

    /* 宿主服务：apply 在服务可用时填入；页面组件不直接接触 ctx */
    const SERVICES = { models: undefined, sessions: undefined };

    /* 侧栏开关：是否把对话里的模型胶囊换成元素周期表 */
    const SEAT_KEY = 'dsh.elemental.seat.enabled';
    const SEAT = { enabled: true, fiber: null, host: null };
    try {
      const saved = localStorage.getItem(SEAT_KEY);
      SEAT.enabled = saved === null ? true : saved === '1';
    } catch (err) { SEAT.enabled = true; }

    function saveSeat(enabled) {
      SEAT.enabled = enabled;
      try { localStorage.setItem(SEAT_KEY, enabled ? '1' : '0'); } catch (err) { /* 忽略 */ }
    }

    /** 从 sessions 快照里挑出当前会话 id（不同版本字段略不同，全部兜住）。 */
    function pickSessionId(snapshot) {
      if (!snapshot) return undefined;
      const current = snapshot.current;
      if (typeof current === 'string') return current;
      if (current && typeof current === 'object') return current.sessionId || current.id;
      const list = snapshot.list || snapshot.sessions;
      if (Array.isArray(list) && list.length) {
        const first = list[0];
        return typeof first === 'string' ? first : (first && (first.sessionId || first.id));
      }
      return undefined;
    }

    function isZh() {
      const htmlLang = typeof document !== 'undefined' && document.documentElement
        ? document.documentElement.lang
        : '';
      const navLang = typeof navigator !== 'undefined' ? navigator.language : '';
      return String(htmlLang || navLang || 'zh').toLowerCase().indexOf('zh') === 0;
    }
    function text(zh, en) { return isZh() ? zh : en; }

    function describe(selection) {
      if (!selection) return text('目录尚未载入', 'Catalog not loaded');
      const model = findModel(selection.provider, selection.model);
      const name = model ? model.name : selection.model;
      const effort = model && selection.reasoningEffort !== undefined
        ? (model.reasoning.efforts.find(function (e) { return e.id === selection.reasoningEffort; }) || {}).name
        : undefined;
      return effort === undefined ? name : name + ' · ' + effort;
    }

    const CSS = [
      '.dse-page{position:relative;isolation:isolate;padding:calc(var(--dsh-frame-top-clearance,0px) + 28px) 32px 40px;max-width:1080px;margin:0 auto;color:var(--dsw-alias-label-primary,#1b1f27);font-size:13px}',
      /* 化合物底色：收进页面自己的层叠上下文，永远画在页面文字下面，不遮内容 */
      '.dse-page .elx-theme{position:fixed;inset:0;z-index:-1;pointer-events:none}',
      '.dse-eyebrow{margin:0 0 8px;font-size:10px;letter-spacing:.18em;text-transform:uppercase;color:var(--dsw-alias-label-tertiary,#8a8f99)}',
      '.dse-title{margin:0;font-size:26px;line-height:1.2;font-weight:650;letter-spacing:-.02em}',
      '.dse-sub{margin:10px 0 0;font-size:12.5px;line-height:1.7;color:var(--dsw-alias-label-secondary,#5c6270);max-width:62ch}',
      '.dse-card{margin-top:22px;border:1px solid var(--dsw-alias-border-2,rgba(0,0,0,.1));border-radius:16px;background:var(--dsw-alias-bg-layer-1,#fff);padding:16px 18px;display:flex;align-items:center;gap:16px;flex-wrap:wrap}',
      '.dse-card-main{min-width:220px;flex:1 1 260px}',
      '.dse-label{font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:var(--dsw-alias-label-tertiary,#8a8f99)}',
      '.dse-current{margin-top:5px;font-size:14px;font-weight:600;letter-spacing:-.01em}',
      '.dse-tag{display:inline-flex;align-items:center;height:20px;padding:0 8px;margin-left:8px;border-radius:999px;font-size:10px;font-weight:500;letter-spacing:0;color:var(--dsw-alias-label-secondary,#5c6270);background:var(--dsw-alias-bg-layer-2,rgba(0,0,0,.04))}',
      '.dse-btn{appearance:none;border:0;cursor:pointer;height:34px;padding:0 16px;border-radius:10px;font-size:12.5px;font-weight:600;color:#fff;background:var(--dsw-alias-brand-primary,#4d6bfe);transition:filter .16s ease}',
      '.dse-btn:hover{filter:brightness(1.06)}',
      '.dse-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#4d6bfe);outline-offset:2px}',
      '.dse-btn[disabled],.dse-btn-ghost[disabled]{opacity:.55;cursor:default}',
      '.dse-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
      '.dse-btn-ghost{appearance:none;cursor:pointer;height:34px;padding:0 14px;border-radius:10px;font-size:12.5px;font-weight:500;color:var(--dsw-alias-label-primary,#1b1f27);background:var(--dsw-alias-bg-layer-2,rgba(0,0,0,.05));border:1px solid var(--dsw-alias-border-2,rgba(0,0,0,.1))}',
      '.dse-status{margin:10px 0 0;font-size:11.5px;line-height:1.6}',
      '.dse-status[data-state="applied"]{color:var(--dsw-alias-label-success,#1c8a4d)}',
      '.dse-status[data-state="failed"]{color:var(--dsw-alias-label-danger,#c4382c)}',
      '.dse-status[data-state="unavailable"],.dse-status[data-state="idle"],.dse-status[data-state="pending"]{color:var(--dsw-alias-label-tertiary,#8a8f99)}',
      '.dse-sessionline{margin:10px 0 0;font-size:11.5px;color:var(--dsw-alias-label-secondary,#5c6270)}',
      '.dse-switch{display:flex;align-items:center;justify-content:space-between;gap:18px;margin-top:22px;border:1px solid var(--dsw-alias-border-2,rgba(0,0,0,.1));border-radius:16px;background:var(--dsw-alias-bg-layer-1,#fff);padding:14px 18px}',
      '.dse-switch-title{font-size:13px;font-weight:600}',
      '.dse-switch-sub{margin-top:4px;font-size:11.5px;line-height:1.6;color:var(--dsw-alias-label-secondary,#5c6270);max-width:52ch}',
      '.dse-toggle{appearance:none;border:0;cursor:pointer;width:44px;height:26px;border-radius:999px;background:var(--dsw-alias-bg-layer-3,rgba(0,0,0,.16));position:relative;flex:none;transition:background-color .18s ease}',
      '.dse-toggle[data-on="1"]{background:var(--dsw-alias-brand-primary,#4d6bfe)}',
      '.dse-toggle:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#4d6bfe);outline-offset:2px}',
      '.dse-toggle span{position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:999px;background:#fff;transition:transform .18s cubic-bezier(.22,1,.36,1)}',
      '.dse-toggle[data-on="1"] span{transform:translateX(18px)}',
      '.dse-list{margin-top:18px;border:1px solid var(--dsw-alias-border-2,rgba(0,0,0,.1));border-radius:16px;overflow:hidden;background:var(--dsw-alias-bg-layer-1,#fff)}',
      '.dse-row{display:grid;grid-template-columns:38px 1fr auto;align-items:center;gap:12px;padding:9px 16px;border-top:1px solid var(--dsw-alias-border-2,rgba(0,0,0,.07))}',
      '.dse-row:first-child{border-top:0}',
      '.dse-row[data-on="1"]{background:var(--dsw-alias-bg-layer-2,rgba(77,107,254,.05))}',
      '.dse-rank{font-size:11px;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-tertiary,#8a8f99)}',
      '.dse-name{font-size:12.5px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.dse-meta{font-size:11px;color:var(--dsw-alias-label-secondary,#5c6270);white-space:nowrap}',
      '.dse-note{margin:14px 0 0;font-size:11.5px;line-height:1.7;color:var(--dsw-alias-label-tertiary,#8a8f99)}',
      '.dse-host{position:relative}',
      '.dse-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}',
    ].join('\n');

    /* ------------------------------------------------------------- components */

    function ElementalIcon(props) {
      const size = (props && props.size) || 16;
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': true,
        style: { display: 'block' },
      },
        h('g', { fill: 'currentColor' },
          h('rect', { x: 2.6, y: 3.4, width: 6, height: 5, rx: 1.7, opacity: 0.95 }),
          h('rect', { x: 9.8, y: 3.4, width: 6, height: 5, rx: 1.7, opacity: 0.62 }),
          h('rect', { x: 17, y: 3.4, width: 4.4, height: 5, rx: 1.7, opacity: 0.34 }),
          h('rect', { x: 2.6, y: 9.6, width: 6, height: 5, rx: 1.7, opacity: 0.62 }),
          h('rect', { x: 9.8, y: 9.6, width: 6, height: 5, rx: 1.7, opacity: 0.95 }),
          h('rect', { x: 2.6, y: 15.8, width: 6, height: 5, rx: 1.7, opacity: 0.34 }),
          h('rect', { x: 9.8, y: 15.8, width: 6, height: 5, rx: 1.7, opacity: 0.62 })));
    }

    /* 对话输入框里的模型胶囊：开启时用周期表取代原生菜单 */
    const SEAT_CSS = [
      '.elx-seat-host{display:inline-flex;align-items:center;min-width:0}',
      /* 化合物底色不要盖住对话内容 */
      '.elx-seat-host .elx-theme{position:fixed;inset:0;z-index:-1;pointer-events:none}',
    ].join('\n');

    function ElementalSeat(props) {
      const triggerRef = React.useRef(null);
      const layerRef = React.useRef(null);

      React.useEffect(function () {
        const directory = props && props.directory;
        if (!directory || !triggerRef.current || !layerRef.current) return undefined;
        const store = {
          getSnapshot: function () { return directory.getSnapshot(); },
          subscribe: function (fn) { return directory.subscribe(fn); },
          select: function (selection) { return props.select(selection); },
        };
        const ui = CORE.create({
          trigger: triggerRef.current,
          layer: layerRef.current,
          store: store,
          mode: 'auto',
          onTheme: function () { /* 不在对话里改宿主背景 */ },
        });
        try { if (typeof props.load === 'function') props.load(); } catch (err) { /* 目录状态自己会呈现 */ }
        return function () {
          try { ui.destroy(); } catch (err) { /* 忽略 */ }
        };
      }, [props && props.directory]);

      if (props && props.available === false) return null;

      return h('div', { className: 'elx-seat-host', 'data-elx-seat': '' },
        h('style', null, SEAT_CSS),
        h('div', { ref: triggerRef }),
        h('div', { ref: layerRef }));
    }

    function ElementalPage(props) {
      const pageRef = React.useRef(null);
      const triggerRef = React.useRef(null);
      const layerRef = React.useRef(null);
      const uiRef = React.useRef(null);
      const storeRef = React.useRef(null);
      const [current, setCurrent] = React.useState(null);
      const [apply, setApply] = React.useState({ state: 'idle', message: '' });
      const [sessionModel, setSessionModel] = React.useState(null);

      const sessionsSnapshot = props && props.useSessions
        ? props.useSessions(function (snapshot) { return snapshot; })
        : null;
      const sessionId = pickSessionId(sessionsSnapshot);
      const sessionIdRef = React.useRef(null);
      sessionIdRef.current = sessionId;

      const [seatOn, setSeatOn] = React.useState(SEAT.enabled);

      function toggleSeat() {
        const next = !SEAT.enabled;
        const ok = typeof SEAT.setEnabled === 'function' ? SEAT.setEnabled(next) : false;
        setSeatOn(next);
        if (!ok) {
          setApply({
            state: 'unavailable',
            message: text(
              '当前宿主不支持即时切换：选择已保存，刷新窗口（Ctrl+R）后生效。',
              'This host cannot hot-switch: the choice is saved and applies after a window refresh (Ctrl+R).'),
          });
        } else {
          setApply({
            state: 'idle',
            message: next
              ? text('已开启：任意对话输入框右下角点模型胶囊，弹出的就是元素周期表。', 'On: the composer model chip opens the elemental table in every conversation.')
              : text('已关闭：模型胶囊恢复 DSH 原生模型菜单。', 'Off: the composer chip is the built-in model menu again.'),
          });
        }
      }

      React.useEffect(function () {
        if (!pageRef.current || !triggerRef.current || !layerRef.current) return undefined;
        const store = createStore();
        storeRef.current = store;
        setCurrent(store.getSnapshot().current);

        const ui = CORE.create({
          trigger: triggerRef.current,
          layer: layerRef.current,
          store: store,
          mode: 'auto',
          onTheme: function () { /* 页面内不改变宿主背景 */ },
        });
        uiRef.current = ui;

        const unsubscribe = store.subscribe(function () {
          try { setCurrent(store.getSnapshot().current); } catch (err) { /* 忽略 */ }
        });
        const timer = window.setTimeout(function () {
          try { ui.open(); } catch (err) { /* 打开失败时保留页面上的按钮 */ }
        }, 80);

        /* Esc 直接收起周期表面板 */
        function onKeyDown(event) {
          if (event.key !== 'Escape' || !uiRef.current) return;
          try {
            if (uiRef.current.getState().open) {
              event.stopPropagation();
              uiRef.current.close();
            }
          } catch (err) { /* 忽略 */ }
        }
        document.addEventListener('keydown', onKeyDown, true);

        /* 会话真实模型：只读回显，选完再显式应用 */
        let stopSession = null;
        const models = SERVICES.models;
        if (models && sessionId) {
          try {
            const directory = models.directoryFor(sessionId);
            const readSession = function () {
              try {
                const snapshot = directory.store.getSnapshot();
                setSessionModel(snapshot.current || null);
              } catch (err) { setSessionModel(null); }
            };
            readSession();
            stopSession = directory.store.subscribe(readSession);
            directory.load().catch(function () { /* 失败落在目录状态里 */ });
          } catch (err) { stopSession = null; }
        } else {
          setSessionModel(null);
        }

        return function () {
          window.clearTimeout(timer);
          document.removeEventListener('keydown', onKeyDown, true);
          if (stopSession) { try { stopSession(); } catch (err) { /* 忽略 */ } }
          try { unsubscribe(); } catch (err) { /* 忽略 */ }
          try { ui.destroy(); } catch (err) { /* 忽略 */ }
          uiRef.current = null;
          storeRef.current = null;
        };
      }, [sessionId]);

      function applyToSession() {
        const models = SERVICES.models;
        const id = sessionIdRef.current;
        if (!models || !id || !current) {
          setApply({
            state: 'unavailable',
            message: text(
              '没有可用的会话目录，本页仍是独立目录模式——先在会话里发一条消息再回来。',
              'No session directory yet, so this page stays in local mode. Send one message in a conversation, then come back.'),
          });
          return;
        }
        setApply({ state: 'pending', message: text('正在应用…', 'Applying…') });
        let pending;
        try {
          pending = models.directoryFor(id).select({
            provider: current.provider,
            model: current.model,
            ...(current.reasoningEffort === undefined ? {} : { reasoningEffort: current.reasoningEffort }),
          });
        } catch (err) {
          setApply({ state: 'failed', message: String((err && err.message) || err) });
          return;
        }
        Promise.resolve(pending).then(function (result) {
          if (result && result.ok) {
            setApply({
              state: 'applied',
              message: text('已应用到当前会话：下一次请求使用该模型与推理等级。', 'Applied to this session: the next request uses this model and effort.'),
            });
          } else {
            const error = result && result.error;
            setApply({
              state: 'failed',
              message: (error && (error.message || error.code)) || text('宿主拒绝了这个选择。', 'The host rejected this selection.'),
            });
          }
        }, function (err) {
          setApply({ state: 'failed', message: String((err && err.message) || err) });
        });
      }

      function openTable() {
        const ui = uiRef.current;
        if (!ui) return;
        try { ui.open(); } catch (err) { /* 忽略 */ }
      }

      const rows = MODELS.map(function (m) {
        const levels = (m.reasoningLevels || []).map(function (id) {
          return (m.reasoningDisplayMap || {})[id] || id;
        }).join(' / ');
        const on = current && current.model === m.modelId ? '1' : '0';
        return h('div', { key: m.providerId + '/' + m.modelId, className: 'dse-row', 'data-on': on },
          h('span', { className: 'dse-rank' }, '#' + m.capabilityRank),
          h('span', { className: 'dse-name' }, m.displayName),
          h('span', { className: 'dse-meta' }, m.account + (levels ? ' · ' + levels : '')));
      });

      return h('div', { className: 'dse-page', ref: pageRef },
        h('style', null, CSS),
        h('p', { className: 'dse-eyebrow' }, 'Elemental table · DSH'),
        h('h1', { className: 'dse-title' }, text('元素周期表', 'Elemental table')),
        h('p', { className: 'dse-sub' }, text(
          '16 个模型按能力顺序落位在元素上：氢最弱，往后是锂、铍、硼……杂化轨道越复杂，对应的推理等级越高。点元素查看杂化，点杂化切换强度。',
          'Sixteen models sit on the periodic table in capability order: hydrogen is the weakest, then lithium, beryllium, boron… the more complex the hybrid orbital, the higher the reasoning level. Pick an element, then a hybrid.')),

        h('section', { className: 'dse-switch' },
          h('div', null,
            h('div', { className: 'dse-switch-title' }, text('对话中的元素周期表', 'Elemental table in conversations')),
            h('div', { className: 'dse-switch-sub' }, text(
              '开启后，任意对话输入框右下角的模型胶囊点开就是元素周期表：点元素看杂化，点杂化直接切换模型与推理等级。关闭则恢复 DSH 原生模型菜单。',
              'When on, the composer model chip opens the elemental table in any conversation: pick an element, then a hybrid, to switch model and effort. Off restores the built-in model menu.'))),
          h('button', {
            type: 'button', role: 'switch',
            'aria-checked': seatOn ? 'true' : 'false',
            'aria-label': text('对话中的元素周期表', 'Elemental table in conversations'),
            className: 'dse-toggle', 'data-on': seatOn ? '1' : '0', onClick: toggleSeat,
          }, h('span', null))),

        h('section', { className: 'dse-card' },
          h('div', { className: 'dse-card-main' },
            h('div', { className: 'dse-label' }, text('当前选择', 'Selection')),
            h('div', { className: 'dse-current' },
              describe(current),
              h('span', { className: 'dse-tag' }, sessionId
                ? text('会话目录', 'session catalog')
                : text('独立目录', 'local catalog')))),
          h('div', { className: 'dse-actions' },
            h('button', {
              type: 'button', className: 'dse-btn', onClick: applyToSession,
              disabled: apply.state === 'pending',
            }, text('应用到当前会话', 'Apply to this session')),
            h('button', { type: 'button', className: 'dse-btn-ghost', onClick: openTable },
              text('打开元素周期表', 'Open the table')))),

        sessionModel
          ? h('p', { className: 'dse-sessionline' }, text('会话当前：', 'Session now: ') + describe(sessionModel))
          : null,
        apply.message
          ? h('p', { className: 'dse-status', 'data-state': apply.state, role: 'status' }, apply.message)
          : null,

        h('div', { className: 'dse-list', role: 'list' }, rows),

        h('p', { className: 'dse-note' }, text(
          '在周期表里点元素、点杂化选好组合后，按「应用到当前会话」写回真实模型与推理等级；写入失败时会在上方说明原因（模型不在目录、等级不支持、或会话被另一个实例占用）。元素与杂化的对应关系是固定的，不随宿主目录变化。',
          'Pick an element and a hybrid in the table, then press “Apply to this session” to write the real model and effort back. A failure states its reason above (model not in the catalog, unsupported effort, or the session held by another instance). The element mapping stays fixed and does not follow the host catalog.')),

        h('div', { className: 'dse-host', 'aria-hidden': 'true' },
          h('div', { ref: triggerRef, style: { display: 'none' } }),
          h('div', { ref: layerRef })));
    }

    /* ----------------------------------------------------------------- row */
    return {
      inject: ['slots'],
      apply(ctx) {
        if (!ctx.slots) return;

        /* 宿主服务可选：没有它们时页面退回本地目录模式，插件仍然可用 */
        if (typeof ctx.inject === 'function') {
          ctx.inject(['modelDirectories'], function (scope) {
            SERVICES.models = scope.modelDirectories;
          });
          ctx.inject(['sessions'], function (scope) {
            SERVICES.sessions = scope.sessions;
          });
        }

        /* 对话里的模型胶囊：用一个子插件承载，开关即 mount/unmount */
        function mountSeat() {
          if (SEAT.fiber || typeof ctx.plugin !== 'function') return;
          SEAT.fiber = ctx.plugin({
            name: 'elemental-seat',
            inject: ['slots'],
            apply: function (scope) {
              scope.slots.inject('conversation.input.model', function () {
                return scope.slots.register({
                  name: 'conversation.input.model',
                  children: {
                    'conversation.input.model.label': { kind: 'single', scope: 'session', inline: true },
                    'conversation.input.model.options': { kind: 'list', scope: 'session' },
                  },
                  inject: function (sessionId) {
                    const models = SERVICES.models;
                    const sessions = SERVICES.sessions;
                    if (!models) {
                      return {
                        available: false,
                        directory: null,
                        load: function () {},
                        select: function () {
                          return Promise.resolve({ ok: false, error: { message: '模型目录服务不可用' } });
                        },
                      };
                    }
                    const directory = models.directoryFor(sessionId);
                    const available = !sessions || sessions.subagentAddress(sessionId) === undefined;
                    return {
                      available: available,
                      directory: directory.store,
                      load: function () {
                        if (!available) return;
                        directory.load().catch(function () { /* 状态落在 store 上 */ });
                      },
                      select: function (selection) {
                        return available
                          ? directory.select(selection)
                          : Promise.resolve({ ok: false, error: { message: '子代理会话不支持切换模型' } });
                      },
                    };
                  },
                }, ElementalSeat);
              });
            },
          });
        }

        function unmountSeat() {
          if (!SEAT.fiber) return;
          try { SEAT.fiber.dispose(); } catch (err) { /* 忽略 */ }
          SEAT.fiber = null;
        }

        SEAT.host = ctx;
        SEAT.setEnabled = function (enabled) {
          if (enabled) mountSeat();
          else unmountSeat();
          saveSeat(enabled);
          return enabled ? !!SEAT.fiber : !SEAT.fiber;
        };

        if (SEAT.enabled) mountSeat();

        ctx.slots.inject('sidebar.panellist', function () {
          return ctx.slots.register({
            name: 'sidebar.panellist',
            id: 'elemental-table',
            order: 55,
            label: function () { return text('元素周期表', 'Elemental table'); },
          }, ElementalIcon);
        });

        ctx.slots.inject('main', function () {
          return ctx.slots.register({
            name: 'main',
            key: 'elemental-table',
          }, ElementalPage);
        });
      },
    };
  },
});
