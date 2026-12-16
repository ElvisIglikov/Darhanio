// fiber.js — мостик к React-данным страницы claude.ai (мир MAIN): по событию на узле кладёт ответ в его атрибут.
// Подробно: content.js живёт в отдельном мире и не видит свойства
// __reactFiber$… у узлов, а путь файла у карточки claude.ai — только там (пропс `path`, у ссылки-упоминания
// `fileRef.path`). content.js шлёт на узел
// событие «darhanio:fiber-path» — мы ставим найденную строку в атрибут data-eo-fiber-path того же узла (событие
// синхронное: content.js читает атрибут сразу после dispatchEvent и снимает его). «darhanio:fiber-cwd» — папка
// сессии (пропс `cwd`) в data-eo-fiber-cwd; «darhanio:fiber-session» — папка сессии строки списка (data-eo-fiber-folder).
// «darhanio:draft» — текст поля ввода для «Окон вместе»; «darhanio:fiber-steps» — фигуры редактора картинок
// (feat/annot-mark.js). Ничего не отправляет.
// Опоры: — (D.* нет: мир MAIN, к Darhanio доступа нет); свойства __reactFiber$… узлов claude.ai (пропсы path, cwd,
//   mode, draft, row, sessionRef …).
// Зовут: событиями на узле — feat/html.js («darhanio:fiber-path», -cwd, -file), feat/viewer-8.js (-file),
//   feat/header.js (-session), feat/modes.js (-mode), feat/folds-feed.js (-time), feat/annot-mark.js (-steps),
//   feat/sync.js и feat/sync-prompt.js («darhanio:draft»); «darhanio:fiber-diag» не шлёт никто (пункта «Скопировать для Claude» в коде
//   больше нет; grep 16.12).
// Отдаёт: атрибуты на том же узле — data-eo-fiber-path, -cwd, -folder, -mode, -time, -file, -steps, -diag,
//   data-eo-draft (событие синхронное: зовущий читает атрибут сразу после dispatchEvent и снимает его);
//   window.__darhanioFiber — номер мостика.
// Почему так:
//   - путь файла у карточки, папка и вид сессии, время хода есть только в пропсах React — их видит только мир MAIN;
//     обмен — событием и атрибутом, без сообщений и без своих объектов на странице.
//   - номер мостика (BRIDGE): автообновление подкладывает fiber.js в открытую вкладку заново — выходим, только если
//     уже стоит та же или новее; новое событие — номер +1.
// Камни:
//   - пропсы React — не договор claude.ai: ищем по нескольким именам и глубже по дереву (pathOf, cwdOf); каждое чтение
//     под try — сломанное свойство не роняет мостик.
//   - мостик ничего не отправляет и ничего не пишет, кроме атрибутов узла, на котором пришло событие.
// Проверка: юниты fajly-chata, papka-bez-remote; tools/test/zones/lenta/vremya-nalozhenie.js.
(() => {
  /* Номер мостика (0.6.92: плашки папки у человека не было). Автообновление разработчика подкладывает fiber.js в
     открытую вкладку заново, а прежняя проверка «уже есть — выходим» оставляла копию 0.6.90 без «darhanio:fiber-session»
     до перезагрузки страницы. Теперь выходим, только если уже стоит та же или новее; старые обработчики безвредны. */
  const BRIDGE = 10; // 3 — 0.6.94: сессия ищется глубже в пропсах и от шапки чата, «darhanio:fiber-diag»; 4 — 0.7.9 «darhanio:fiber-mode»; 5 — «darhanio:fiber-time»; 6 — id ряда в «fiber-time»;
  // 7 — «darhanio:draft»; 8 — kind/sid в fiber-mode; 9 — «darhanio:fiber-file»; 10 — «darhanio:fiber-steps»
  if (typeof window.__darhanioFiber === 'number' && window.__darhanioFiber >= BRIDGE) return;
  window.__darhanioFiber = BRIDGE;
  const fiberOf = (node) => {
    try { for (const k of Object.keys(node)) if (k.startsWith('__reactFiber$')) return node[k]; } catch {}
    return null;
  };
  const str = (v) => (typeof v === 'string' && v ? v : '');
  const pathOf = (p) => {
    if (!p || typeof p !== 'object') return '';
    try {
      return str(p.path) || str(p.fileRef?.path) || str(p.file?.path) || str(p.filePath) || str(p.absolutePath) || '';
    } catch { return ''; }
  };
  const cwdOf = (p) => {
    if (!p || typeof p !== 'object') return '';
    try {
      const c = str(p.cwd) || str(p.session?.cwd) || str(p.sessionCwd) || str(p.workingDirectory) ||
        str(p.session?.data?.cwd) || str(p.source?.data?.cwd) || str(p.session?.source?.data?.cwd) || str(p.data?.cwd);
      return c.startsWith('/') ? c : '';
    } catch { return ''; }
  };
  const walk = (node, hops, pick) => {
    for (let f = fiberOf(node), i = 0; f && i <= hops; i += 1, f = f.return) {
      const v = pick(f.memoizedProps);
      if (v) return v;
    }
    return '';
  };
  document.addEventListener('darhanio:fiber-path', (e) => {
    const node = e.target;
    if (!(node instanceof Element)) return;
    const v = walk(node, 8, pathOf);
    if (v) node.setAttribute('data-eo-fiber-path', v);
  }, true);
  // Папка сессии строки списка слева (0.6.91): у строки в пропсах лежит её сессия (session.ref.id, source.data.cwd, source.data.repoInfo.name). Какой из объектов — сессия этой
  // строки, узнаём по номеру (атрибут data-eo-sid узла); в ней ищем папку неглубоко — имя поля у claude.ai бывает разным.
  const CWD_KEYS = /^(cwd|workingDirectory|working_directory|workDir|projectPath|project_path|rootPath|directory)$/;
  const bare = (x) => (typeof x === 'string' ? x.replace(/^(?:code:)?session_/, '') : '');
  const isSession = (v, sid) => {
    try { return !!v && typeof v === 'object' && [v.id, v.ref?.id, v.sessionId, v.session_id, v.uuid].some((x) => x && bare(x) === sid); } catch { return false; }
  };
  const folderIn = (root) => {
    let cwd = '', repo = '';
    const seen = new Set();
    let level = [root];
    for (let depth = 0; depth < 5 && level.length && !(cwd && repo); depth += 1) {
      const next = [];
      for (const o of level) {
        if (!o || typeof o !== 'object' || seen.has(o) || seen.size > 400 || o instanceof Node) continue;
        seen.add(o);
        let keys = [];
        try { keys = Object.keys(o); } catch { continue; }
        for (const k of keys.slice(0, 80)) {
          let v;
          try { v = o[k]; } catch { continue; }
          if (!cwd && CWD_KEYS.test(k) && typeof v === 'string' && /^(\/|~\/)/.test(v)) cwd = v;
          else if (!repo && k === 'repoInfo' && v && typeof v.name === 'string') repo = v.name;
          else if (v && typeof v === 'object' && k !== 'children' && k !== '_owner') next.push(v);
        }
      }
      level = next;
    }
    return { cwd, repo };
  };
  const sessionIn = (p, sid) => {
    let level = [p];
    const seen = new Set();
    for (let depth = 0; depth < 3 && level.length; depth += 1) {
      const next = [];
      for (const o of level) {
        if (!o || typeof o !== 'object' || seen.has(o) || o instanceof Node || seen.size > 300) continue;
        seen.add(o);
        if (isSession(o, sid)) return o;
        let vals = [];
        try { vals = Array.isArray(o) ? o.slice(0, 50) : Object.entries(o).filter(([k]) => k !== 'children' && k !== '_owner').slice(0, 60).map(([, v]) => v); } catch { continue; }
        for (const v of vals) if (v && typeof v === 'object') next.push(v);
      }
      level = next;
    }
    return null;
  };
  /* «darhanio:fiber-diag» (0.6.94: плашки папки у человека всё нет, живой страницы у агента нет): от узла вверх по
     React-волокну собираем поля, похожие на папку, путь, репозиторий, сессию, и строки-пути — «уровень:путь.к.полю=значение».
     Только по нажатию человека («Скопировать для Claude» в меню названия чата), только в его буфер. */
  const DIAG_KEY = /(cwd|dir|path|folder|repo|project|workspace|root|branch|environment|source|session|title)/i;
  document.addEventListener('darhanio:fiber-diag', (e) => {
    const node = e.target;
    if (!(node instanceof Element)) return;
    const out = [];
    const seen = new Set();
    for (let f = fiberOf(node), i = 0; f && i <= 40 && out.length < 80; i += 1, f = f.return) {
      const p = f.memoizedProps;
      if (!p || typeof p !== 'object' || seen.has(p)) continue;
      let level = [[p, '']];
      for (let depth = 0; depth < 6 && level.length && out.length < 80; depth += 1) {
        const next = [];
        for (const [o, path] of level) {
          if (!o || typeof o !== 'object' || seen.has(o) || o instanceof Node || seen.size > 1500) continue;
          seen.add(o);
          let entries = [];
          try { entries = Array.isArray(o) ? o.slice(0, 10).map((v, j) => [String(j), v]) : Object.entries(o).slice(0, 60); } catch { continue; }
          for (const [k, v] of entries) {
            if (k === 'children' || k === '_owner' || typeof v === 'function') continue;
            const kp = path ? `${path}.${k}` : k;
            if (typeof v === 'string' && (DIAG_KEY.test(k) || /^(\/|~\/|session_)/.test(v))) out.push(`${i}:${kp}=${v.slice(0, 100)}`);
            else if (v && typeof v === 'object') next.push([v, kp]);
          }
        }
        level = next;
      }
    }
    node.setAttribute('data-eo-fiber-diag', JSON.stringify(out.slice(0, 80)));
  }, true);
  document.addEventListener('darhanio:fiber-session', (e) => {
    const node = e.target;
    if (!(node instanceof Element)) return;
    const sid = bare(node.getAttribute('data-eo-sid'));
    if (!sid) return;
    // Папки не нашли — в data-eo-fiber-folder кладём «пробу»: только имена полей (без значений), чтобы по ней найти,
    // где claude.ai держит папку (content.js пишет её в localStorage darhanio.folder.probe).
    const keysOf = (o) => { try { return Object.keys(o).slice(0, 30); } catch { return []; } };
    const hops = [];
    for (let f = fiberOf(node), i = 0; f && i <= 40; i += 1, f = f.return) {
      const p = f.memoizedProps;
      if (!p || typeof p !== 'object') continue;
      if (hops.length < 12) hops.push(keysOf(p).join(','));
      // 0.6.94: сессия бывает не прямо в пропсе, а на уровень-два глубже (props.data.session, props.item…).
      const s = sessionIn(p, sid);
      if (!s) continue;
      const r = folderIn(s);
      const probe = r.cwd || r.repo ? undefined : { session: keysOf(s), source: keysOf(s.source || {}), data: keysOf(s.source?.data || s.data || {}) };
      node.setAttribute('data-eo-fiber-folder', JSON.stringify(probe ? { ...r, probe } : r));
      return;
    }
    node.setAttribute('data-eo-fiber-folder', JSON.stringify({ cwd: '', repo: '', probe: { noSession: true, hops } }));
  }, true);
  document.addEventListener('darhanio:fiber-cwd', (e) => {
    const node = e.target;
    if (!(node instanceof Element)) return;
    let v = '';
    for (let n = node, d = 0; n && !v && d < 6; n = n.parentElement, d += 1) v = walk(n, 60, cwdOf);
    if (v) node.setAttribute('data-eo-fiber-cwd', v);
  }, true);
  /* «darhanio:fiber-mode» (0.7.9): режим разрешений сессии. Меню режима claude.ai для сессий Remote Control
     не даёт Bypass (таблица режимов по виду сессии: bridge — default/acceptEdits/plan). Принимает его только CLI,
     запущенный с Bypass (--permission-mode bypassPermissions, --dangerously-skip-permissions или
     --allow-dangerously-skip-permissions) и не держащий его: Claude Code может сам перевести такую сессию в Auto и
     держать Bypass («on hold», вернуть — только из терминала). Иначе отказ bypass_not_launched, а веб рисует свою
     плашку «Не удалось переключиться…» — ни причину, ни заранее «примет ли» по мосту не передаёт (06.12.2026).
     От узла меню или кнопки вверх по fiber — объект draft сессии (commitPermissionMode — тот же вызов, что у родного
     пункта меню). Атрибут узла data-eo-mode-set — сменить режим; ответ — data-eo-fiber-mode:
     {mode, modes, env, kind, sid, done}. done = 'sent' — вызов не бросил, а не «сессия приняла»: итог приходит позже,
     следить за mode. sid — id сессии (sessionRef.id). kind — вид сессии из тех же пропсов, где draft
     (meta.environmentKind, иначе sessionRef.type): у Remote Control — «bridge», у облачной — «anthropic_cloud»/«remote»;
     draft.envType у обеих «anthropic_cloud» (это место черновика, не вид сессии). */
  document.addEventListener('darhanio:fiber-mode', (e) => {
    const node = e.target;
    if (!(node instanceof Element)) return;
    let P = null;
    const pick = (p) => (p && p.draft && typeof p.draft.commitPermissionMode === 'function' ? p : null);
    for (let n = node, d = 0; n && !P && d < 6; n = n.parentElement, d += 1) P = walk(n, 150, pick) || null;
    if (!P) { node.setAttribute('data-eo-fiber-mode', '{}'); return; }
    const draft = P.draft;
    let kind = '';
    let sid = '';
    try { kind = str(P.meta?.environmentKind) || str(P.sessionRef?.type); sid = str(P.sessionRef?.id); } catch {}
    const set = node.getAttribute('data-eo-mode-set');
    let done = '';
    if (set) {
      node.removeAttribute('data-eo-mode-set');
      try { draft.commitPermissionMode(set); done = 'sent'; }
      catch { done = 'error'; }
    }
    const modes = Array.isArray(draft.permissionModes) ? draft.permissionModes.filter((m) => typeof m === 'string') : [];
    node.setAttribute('data-eo-fiber-mode', JSON.stringify({ mode: str(draft.permissionMode), modes, env: str(draft.envType), kind, sid, done }));
  }, true);
  /* «darhanio:draft» («Окна вместе»): текст поля ввода — документ редактора tiptap (узел поля, свойство editor).
     Атрибут data-eo-draft-set — поставить этот документ (с оповещением: иначе claude.ai не узнает о тексте — кнопка
     отправки, свой черновик); идёт набор через IME — не ставим, ответ busy. Фокус не берём: курсор в конец, только если
     поле уже в фокусе. Ответ — data-eo-draft: {doc, busy}; узел без редактора — {}. Ничего не отправляет. */
  document.addEventListener('darhanio:draft', (e) => {
    const node = e.target;
    if (!(node instanceof Element)) return;
    const ed = node.editor;
    if (!ed || typeof ed.getJSON !== 'function') { node.setAttribute('data-eo-draft', '{}'); return; }
    const set = node.getAttribute('data-eo-draft-set');
    let busy = false;
    if (set) {
      node.removeAttribute('data-eo-draft-set');
      if (ed.view?.composing) busy = true;
      else {
        try {
          const focused = !!ed.isFocused;
          // true — «с оповещением»: в tiptap 2 это второй аргумент emitUpdate, в tiptap 3 там объект, где он по умолчанию вкл.
          ed.commands.setContent(JSON.parse(set), true);
          if (focused) ed.commands.focus('end');
        } catch {}
      }
    }
    let doc = null;
    try { doc = ed.getJSON(); } catch {}
    node.setAttribute('data-eo-draft', JSON.stringify({ doc, busy }));
  }, true);
  /* «darhanio:fiber-time»: время хода Claude для волнистой линии (folds.js). От [data-cds="AssistantMessage"]
     вверх до пропса row (замер: 17 шагов): row.isTurnTail — последний ряд хода, row.turnTailMeta.timestamp — конец хода
     (ISO, UTC), entry.turnEnded / turnClosedByClaude — ход закончен, row.id — id ряда (память времени в folds.js).
     Ответ — data-eo-fiber-time: {id, ts, tail, ended}. */
  document.addEventListener('darhanio:fiber-time', (e) => {
    const node = e.target;
    if (!(node instanceof Element)) return;
    try {
      const pick = (p) => {
        const row = p?.row;
        if (!row || typeof row !== 'object' || !row.entry) return '';
        return JSON.stringify({
          id: str(row.id),
          ts: str(row.turnTailMeta?.timestamp),
          tail: row.isTurnTail === true,
          ended: row.entry.turnEnded === true || row.entry.turnClosedByClaude === true,
        });
      };
      const v = walk(node, 40, pick);
      if (v) node.setAttribute('data-eo-fiber-time', v);
    } catch {}
  }, true);
  /* «darhanio:fiber-file»: файл плитки вложения (data-cds="MessageAttachmentsFile") — в поле ввода /new и в
     сообщениях обычного чата. В пропсах плитки — attachment: текст файла (extracted_content; у неотправленного он уже в
     поле) или файл claude.ai (file_uuid — content.js строит адрес …/files/<id>/contents), или сам File. Текст и File —
     адресом blob: этой страницы (один на объект). Ответ — data-eo-fiber-file: {name, url?, uuid?}; нечем открыть — {name}. */
  const blobs = new WeakMap();
  const blobOf = (key, make) => {
    let u = blobs.get(key);
    if (!u) { u = URL.createObjectURL(make()); blobs.set(key, u); }
    return u;
  };
  const fileOf = (p) => {
    if (!p || typeof p !== 'object') return null;
    for (const o of [p.attachment, p.file, p.fileData]) {
      try {
        if (o instanceof Blob && typeof o.name === 'string') return { name: o.name, url: blobOf(o, () => o) };
        if (!o || typeof o !== 'object') continue;
        const name = str(o.file_name) || str(o.fileName) || str(o.name);
        if (!name) continue;
        if (typeof o.extracted_content === 'string') {
          return { name, url: blobOf(o, () => new Blob([o.extracted_content], { type: str(o.file_type) || 'text/html' })) };
        }
        if (o.file instanceof Blob) return { name, url: blobOf(o.file, () => o.file) };
        const uuid = str(o.file_uuid) || str(o.fileUuid);
        return uuid ? { name, uuid } : { name };
      } catch {}
    }
    return null;
  };
  document.addEventListener('darhanio:fiber-file', (e) => {
    const node = e.target;
    if (!(node instanceof Element)) return;
    try {
      for (let f = fiberOf(node), i = 0; f && i <= 8; i += 1, f = f.return) {
        const v = fileOf(f.memoizedProps);
        if (v) { node.setAttribute('data-eo-fiber-file', JSON.stringify(v)); return; }
      }
    } catch {}
  }, true);
  /* «darhanio:fiber-steps»: фигуры редактора картинок claude.ai — от холста ([data-image-annotator-popup]
     canvas) вверх, хук-ссылка с историей { past, present, future } (замер 12.12: два уровня выше холста, хук 2). Фигура
     «Шаг» — { kind: 'step', value: N }: value — та цифра, что нарисована (после удаления фигуры claude.ai перенумеровывает
     оставшиеся). Ответ — data-eo-fiber-steps: «фигур,прошлое,будущее,вид последней,её value». */
  document.addEventListener('darhanio:fiber-steps', (e) => {
    const node = e.target;
    if (!(node instanceof Element)) return;
    for (let f = fiberOf(node), i = 0; f && i <= 8; i += 1, f = f.return) {
      for (let h = f.memoizedState, j = 0; h && typeof h === 'object' && j < 60; h = h.next, j += 1) {
        const c = h.memoizedState?.current;
        if (!c || !Array.isArray(c.present) || !Array.isArray(c.past)) continue;
        const last = c.present[c.present.length - 1];
        const n = Number(last?.value);
        node.setAttribute('data-eo-fiber-steps', [c.present.length, c.past.length, Array.isArray(c.future) ? c.future.length : 0,
          str(last?.kind), Number.isInteger(n) ? n : ''].join(','));
        return;
      }
    }
  }, true);
})();
