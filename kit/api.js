// kit/api.js — один вход во внутренний API claude.ai: номер организации, вопрос модели во временном чате, лимиты подписки, данные сессии Code (Р2.6).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.signal, D.t.
// Зовут: feat/ext-api.js ×4, feat/dock.js ×1, feat/limits.js ×1, feat/context-2.js ×1, feat/improve.js ×1,
//   feat/tiles.js ×1, feat/viewer-6.js ×1, feat/html-panel.js ×1, feat/chatday.js ×1, feat/mods-chat.js ×1.
// Отдаёт D.api: org, ask, warm, release, chatFile, httpErr, usage, session, sessionId, FAST.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - вся неизвестность внутреннего API claude.ai — здесь (план распила, п. 3.6): адреса, формы тел, поток событий,
//     коды отказа. Раньше — две копии временного чата (feat/improve.js improveAsk, раздел 55; feat/ext.js extAsk,
//     раздел 68), номер организации в feat/limits.js orgId, лимиты там же (weekFetch), сессия — feat/context-2.js
//     (ctxFetch). D.api зовут 10 зон (feat/improve.js, feat/ext-api.js, feat/chatday.js …); с (шаг 5) сюда
//     ходят и лимиты, и контекст: usage() зовёт feat/limits.js (weekFetch — когда и как часто), session() — feat/context-2.js
//     (ctxFetch). Здесь — только запрос и разбор ответа, частота, кэш и что делать при сбое — у зоны.
//   - вопрос — во временном служебном чате (is_temporary), размышление выключено только у него (PUT settings
//     thinking_mode 'off'): с ним первый текст шёл через 8–14 с, без него ~0,7 с (проверено 06.12 на стенде, раздел 55).
//     Настройки аккаунта не трогаем. Не приняли is_temporary — повтор без него; такой чат удаляем и при уходе со страницы.
//   - модель — имя или список по порядку; claude.ai не принял имя (4xx кроме 401/403/404/408/429) — следующее, затем без
//     поля model (модель чата по умолчанию): имена моделей стареют. Отвергнутые имена помним до перезагрузки.
//   - owner — один чат на владельца (окно калькулятора): вопрос — один запрос completion без создания и удаления;
//     каждый вопрос — новая ветка от корня (parent — нулевой uuid), прошлые вопросы модель не видит; чат удаляет
//     release(owner), уход со страницы и выключение копии. Без owner — свой чат на вопрос, удаляется сразу после ответа.
//   - поток читаем по мере прихода и заканчиваем на message_stop: ждать конца потока нельзя — бывало, после ответа 200
//     9+ с не приходило ничего. Сроки (W6): создание, заголовки ответа, простой потока (сброс на каждом куске, в т. ч.
//     ping и размышление), общий потолок — растёт на perK за каждую тысячу знаков сверх 2000.
//   - ошибки — Error с why (по-человечески, на языке страницы), pair ([ru, en] того же why), code и status: потребитель
//     показывает why как есть; хранит на потом (запись, подсказка) — pair, why по смене языка не переведётся.
//   - вопрос тратит лимит подписки — звать, только когда сами не справились (калькулятор сначала считает сам).
// Камни:
//   - хрупкое в claude.ai: POST /api/organizations/<org>/chat_conversations (uuid, name, is_temporary), PUT …/<uuid>
//     (settings), POST …/<uuid>/completion (prompt, parent_message_uuid, model, rendering_mode: 'messages') — поток
//     text/event-stream: content_block_delta / text_delta, message_start (model), error, message_stop; старая форма —
//     поле completion. GET /api/organizations/<org>/usage — five_hour, seven_day или limits[] (kind weekly_all,
//     weekly_scoped у Fable). GET /v1/code/sessions/<id> с заголовком anthropic-version — external_metadata.context_usage
//     (бывает внутри response_shape). Ни один адрес не описан публично: поменяют — чинить здесь.
//   - организация — кука lastActiveOrg; нет её — номер из адресов запросов, которые страница уже сделала.
//   - гонка: ответ пришёл после смены чата или закрытия окна — потребитель передаёт signal и проверяет его сам; signal
//     копии (D.signal) обрывает всё при автообновлении.
//   - служебный чат owner пропал (404 на completion) — создаём заново один раз.
//   - отмена или срок во время создания (POST ушёл, ответа, r.json() или PUT не дождались) — чат мог появиться: uuid
//     заводим до POST, удаляем по флагу made (как feat/improve.js, где DELETE в finally всегда); отвергнутый POST
//     (не 2xx) — без DELETE.
//   - DELETE — keepalive и в фоне: ответ не ждёт удаления; код удаления — в stat.del (не 2xx — видно разработчику).
//   - при загрузке файл ничего не вешает (журнал шпиона без разницы): уборка чатов владельцев (pagehide, D.signal) —
//     с первого такого чата, уборка чата одного вопроса — на время вопроса.
// Проверка: tools/test/kit/pole-api/ (вопрос по кускам, отмена, отказ 429, запасной ход без модели и без is_temporary,
//   чат владельца, лимиты, сессия) — на заготовках ответов (t.pg.route), лимит подписки не тратит.
// Образец вызова:
//   const ac = new AbortController();
//   try {
//     const text = await D.api.ask({ prompt, model: D.api.FAST, signal: ac.signal, onChunk: (d, all) => show(all) });
//   } catch (err) { if (err.code !== 'cancel') D.ui.toast(err.why); }        // why: «лимит claude.ai исчерпан» …
//   await D.api.ask({ prompt, owner: 'calc', model: D.api.FAST, stat });   // чат владельца; stat — модель, мс, …
//   D.api.release('calc');                                                 // закрыли окно — удалить его чат
//   D.api.org()                                   // 'xxxxxxxx-…' или ''
//   const u = await D.api.usage();                // { week: { pct, resetAt }, five, fable, raw } или null
//   const s = await D.api.session();              // текущая сессия Code: { context: { used, max } | null, raw } или null
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;
  const ORG_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  function org() {
    let o = '';
    try { o = decodeURIComponent(document.cookie.match(/(?:^|;\s*)lastActiveOrg=([^;]+)/)?.[1] || '').trim(); } catch { o = ''; } // кука с битым %
    if (!ORG_RE.test(o)) o = performance.getEntriesByType('resource').map((e) => e.name.match(/\/api\/organizations\/([0-9a-f-]{36})\//i)?.[1]).find((x) => x && ORG_RE.test(x)) || '';
    return ORG_RE.test(o) ? o : '';
  }
  const base = () => { const o = org(); return o ? `/api/organizations/${encodeURIComponent(o)}/chat_conversations` : ''; };

  // why — строка на языке страницы; pair — [ru, en] той же причины: хранить на потом — пару (r21-yazyk5).
  const err = (code, [r, en], status = 0) => { const why = D.t(r, en); return Object.assign(new Error(why), { code, why, pair: [r, en], status }); };
  function httpErr(s) {
    if (s === 429) return err('limit', ['лимит claude.ai исчерпан', 'claude.ai limit reached'], s);
    if (s === 401) return err('auth', ['войдите в claude.ai', 'sign in to claude.ai'], s);
    if (s === 403) return err('auth', ['claude.ai отказал в доступе', 'claude.ai denied access'], s);
    if (s === 408) return err('timeout', ['истекло время запроса к claude.ai', 'claude.ai request timed out'], s);
    return err('http', [`ошибка claude.ai (код ${s})`, `claude.ai error (code ${s})`], s);
  }
  const json = (url, method, body, sig) => fetch(url, { method, credentials: 'include', signal: sig,
    headers: { accept: 'application/json', 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  const del = (b, conv) => fetch(`${b}/${conv}`, { method: 'DELETE', credentials: 'include', keepalive: true });
  // Форму не приняли (лишнее поле, имя модели) — повтор без него; вход, лимит и «нет чата» — не форма.
  const soft = (r) => r.status >= 400 && r.status < 500 && ![401, 403, 404, 408, 429].includes(r.status);

  const NIL = '00000000-0000-4000-8000-000000000000';
  const FAST = Object.freeze(['claude-haiku-4-5', 'claude-haiku-4-5-20251001']); // быстрые, по порядку (раздел 68)
  const TIMES = Object.freeze({ create: 10e3, headers: 15e3, idle: 20e3, total: 60e3, perK: 5e3 });
  const rejected = new Set(); // имена моделей, которые claude.ai не принял

  // Служебный чат: создать (временный; не приняли — обычный), размышление выключить. c — { conv, made, temp }, uuid
  // заводит вызывающий; made — чат мог появиться (POST ушёл и не отвергнут): удаляет вызывающий, даже если create
  // оборвали отменой или сроком. onTemp(temp) — сразу после POST, до PUT. → c
  const chat0 = () => ({ conv: crypto.randomUUID(), made: false, temp: null });
  async function create(b, name, sig, c, onTemp) {
    c.made = true;
    let r = await json(b, 'POST', { uuid: c.conv, name, is_temporary: true }, sig);
    if (soft(r)) r = await json(b, 'POST', { uuid: c.conv, name }, sig);
    if (!r.ok) { c.made = false; throw httpErr(r.status); }
    try { const j = await r.json(); c.temp = typeof j?.is_temporary === 'boolean' ? j.is_temporary : null; } catch (e) { if (sig.aborted) throw e; }
    onTemp?.(c.temp);
    await json(`${b}/${c.conv}`, 'PUT', { settings: { thinking_mode: 'off' } }, sig).catch((e) => { if (sig.aborted) throw e; });
    return c;
  }
  const owners = new Map(); // owner → Promise<{ conv, temp }>
  let tidy = false; // уборка чатов владельцев при уходе и выключении — с первого такого чата (при загрузке слушателей нет)
  function ownerChat(owner, sig) {
    if (!owners.has(owner)) {
      if (!tidy) {
        tidy = true;
        addEventListener('pagehide', releaseAll, { signal });
        signal.addEventListener('abort', releaseAll, { once: true });
      }
      const b = base(), c = chat0();
      const p = b ? create(b, `Darhanio: ${owner}`, AbortSignal.any([signal, AbortSignal.timeout(TIMES.create)]), c)
        : Promise.reject(err('org', ['не нашёл аккаунт claude.ai', 'no claude.ai account']));
      p.catch(() => { if (owners.get(owner) === p) owners.delete(owner); if (c.made) del(b, c.conv).catch(() => {}); });
      owners.set(owner, p);
    }
    const p = owners.get(owner);
    return sig ? Promise.race([p, new Promise((_, no) => { if (sig.aborted) no(sig.reason); else sig.addEventListener('abort', () => no(sig.reason), { once: true }); })]) : p;
  }
  function release(owner) {
    const p = owners.get(owner);
    if (!p) return;
    owners.delete(owner);
    const b = base();
    p.then(({ conv }) => b && del(b, conv).catch(() => {}), () => {});
  }
  function releaseAll() { for (const o of [...owners.keys()]) release(o); }

  // Вопрос модели. → Promise<текст>; ошибка — Error { code, why, status }: org, cancel, limit, auth, http, api, timeout,
  // net, empty. stat (свой объект) — заполняется: model (ответила), asked, ms, first (мс до первого текста), temp, del.
  // stat.stop === 'max_tokens' — текст есть, но достигнут предел длины. Показываем как часть ответа.
  async function ask({ prompt, model = null, signal: sg, onChunk, owner = '', system = '', times = {}, stat = {} } = {}) {
    if (typeof prompt !== 'string' || !prompt) throw new TypeError('D.api.ask({ prompt })');
    const T = { ...TIMES, ...times };
    const t0 = performance.now();
    const ms = () => Math.round(performance.now() - t0);
    const tm = new AbortController(); // сроки: why — какой срок вышел
    let late = '';
    const fire = (why) => () => { late ||= why; stat.why = late; tm.abort(); };
    const sig = AbortSignal.any([signal, tm.signal, ...(sg ? [sg] : [])]);
    const text = system ? `${system}\n\n${prompt}` : prompt;
    const total = T.total + Math.max(0, Math.ceil((text.length - 2000) / 1e3)) * T.perK;
    const tTotal = setTimeout(fire('total'), total);
    let tStage = 0, tIdle = 0, stage = 'create';
    const step = (name, t) => { stage = name; stat.stage = name; clearTimeout(tStage); tStage = t ? setTimeout(fire('stage'), t) : 0; };
    const idle = () => { clearTimeout(tIdle); tIdle = setTimeout(fire('idle'), T.idle); };
    const models = (Array.isArray(model) ? model : model ? [model] : []).filter((m) => !rejected.has(m));
    let b = '', chat = null, mine = null, out = '', rd; // mine — свой чат вопроса (без owner): удаляем в finally
    const ph = new AbortController(); // уборка не временного чата при закрытии вкладки
    Object.assign(stat, { model: '', asked: '', ms: 0, first: -1, temp: null, del: 0, stage: '', why: '', stop: '' });
    try {
      b = base();
      if (!b) throw err('org', ['не нашёл аккаунт claude.ai', 'no claude.ai account']);
      step('create', T.create);
      if (owner) chat = await ownerChat(owner, sig);
      else {
        const c = chat0();
        mine = c;
        chat = await create(b, 'Darhanio', sig, c, (temp) => {
          if (temp !== true) addEventListener('pagehide', () => { del(b, c.conv).catch(() => {}); }, { signal: AbortSignal.any([signal, ph.signal]) });
        });
      }
      stat.temp = chat.temp;
      const body = { prompt: text, parent_message_uuid: NIL, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        attachments: [], files: [], sync_sources: [], rendering_mode: 'messages' };
      const send = () => {
        if (models.length) body.model = models[0]; else delete body.model;
        stat.asked = body.model || '';
        return fetch(`${b}/${chat.conv}/completion`, { method: 'POST', credentials: 'include', signal: sig,
          headers: { accept: 'text/event-stream', 'content-type': 'application/json' }, body: JSON.stringify(body) });
      };
      step('headers', T.headers);
      let r = await send();
      // имя модели не приняли — следующее; в отвергнутые — только если повтор без него прошёл (иначе дело не в имени)
      while (soft(r) && body.model) { const m = models.shift(); r = await send(); if (r.ok) rejected.add(m); }
      if (r.status === 404 && owner) { owners.delete(owner); chat = await ownerChat(owner, sig); r = await send(); } // чат пропал
      if (!r.ok) throw httpErr(r.status);
      step('stream', 0);
      if (!r.body) throw err('empty', ['пустой ответ', 'empty answer']);
      idle();
      rd = r.body.getReader();
      const dec = new TextDecoder();
      let buf = '', stop = false, deltas = false, limited = false;
      for (let end = false; !end && !stop;) {
        const ch = await rd.read();
        idle();
        end = ch.done;
        buf += dec.decode(ch.value || new Uint8Array(), { stream: !end });
        const lines = buf.split('\n');
        buf = end ? '' : lines.pop();
        for (const line of lines) {
          if (!line.startsWith('data:')) continue;
          let ev = null;
          const data = line.slice(5).trim();
          if (!data || data === 'ping' || data === '[DONE]') continue;
          try { ev = JSON.parse(data); } catch { throw err('api', ['ответ claude.ai повреждён', 'invalid response from claude.ai']); }
          let d = '';
          if (ev?.type === 'error') {
            const type = ev.error?.type;
            if (type === 'rate_limit_error') throw httpErr(429);
            if (type === 'authentication_error') throw httpErr(401);
            if (type === 'permission_error') throw httpErr(403);
            if (type === 'timeout_error') throw httpErr(408);
            throw err('api', ['ошибка claude.ai', 'claude.ai error']);
          }
          // Причина остановки может прийти раньше message_stop или вместе с последним куском completion.
          if ((ev?.delta?.stop_reason ?? ev?.stop_reason) === 'max_tokens') limited = true;
          if (ev?.type === 'message_start') stat.model = String(ev.message?.model || '').slice(0, 60);
          else if (ev?.type === 'content_block_delta' && ev.delta?.type === 'text_delta') {
            if (typeof ev.delta.text !== 'string') throw err('api', ['ответ claude.ai повреждён', 'invalid response from claude.ai']);
            deltas = true;
            d = ev.delta.text;
          } else if (typeof ev?.completion === 'string') d = ev.completion; // старая форма потока
          if (d) {
            if (stat.first < 0) stat.first = ms();
            out += d;
            try { onChunk?.(d, out); } catch (e) { reportError(e); }
          }
          if (ev?.type === 'message_stop') { stop = true; stat.stop = 'message_stop'; break; }
        }
      }
      if (!stop) stat.stop = 'конец потока';
      out = out.trim();
      if (!out) throw err('empty', ['пустой ответ', 'empty answer']);
      // У старой формы completion конец потока штатный. Дельты без message_stop — только часть ответа.
      if (deltas && !stop) throw err('api', ['ответ claude.ai оборвался', 'claude.ai response was cut off']);
      if (limited) stat.stop = 'max_tokens';
      return out;
    } catch (e) {
      if (sg?.aborted || signal.aborted) throw err('cancel', ['отменено', 'cancelled']);
      if (e?.why) throw e;
      if (tm.signal.aborted) {
        throw err('timeout', late === 'idle' ? [`claude.ai замолчал на ${T.idle / 1e3} с`, `claude.ai went silent for ${T.idle / 1e3} s`]
          : late === 'total' ? [`claude.ai думал дольше ${Math.round(total / 1e3)} с`, `claude.ai took longer than ${Math.round(total / 1e3)} s`]
            : [`claude.ai не ответил за ${T[stage] / 1e3} с`, `claude.ai did not answer in ${T[stage] / 1e3} s`]);
      }
      // У заранее открываемого чата владельца свой AbortSignal.timeout, не связанный с tm.
      if (e?.name === 'TimeoutError') throw err('timeout', ['claude.ai не ответил вовремя', 'claude.ai did not respond in time']);
      throw err('net', ['нет связи с claude.ai', 'no connection to claude.ai']);
    } finally {
      clearTimeout(tTotal); clearTimeout(tStage); clearTimeout(tIdle);
      rd?.cancel().catch(() => {});
      ph.abort();
      stat.ms = ms();
      stat.stop ||= sig.aborted ? 'оборван' : 'ошибка';
      if (mine?.made) del(b, mine.conv).then((x) => { stat.del = x.status; }, () => { stat.del = -1; });
    }
  }
  const warm = (owner) => { ownerChat(owner).catch(() => {}); };

  // Копия файла из чата. Срок включает чтение тела. Страница ошибки не должна стать вложением «image.png».
  async function chatFile(url, { image = false, timeout = 30e3 } = {}) {
    const timer = AbortSignal.timeout(timeout);
    try {
      const r = await fetch(url, { credentials: image ? 'same-origin' : 'include', signal: AbortSignal.any([signal, timer]) });
      if (!r.ok) throw httpErr(r.status);
      if (!image) return await r.text();
      const blob = await r.blob();
      if (!blob.size || (blob.type && !/^(image\/|application\/octet-stream\b)/i.test(blob.type))) {
        throw err('api', ['вместо картинки пришёл другой ответ', 'expected an image']);
      }
      return blob;
    } catch (e) {
      if (signal.aborted) throw err('cancel', ['отменено', 'cancelled']);
      if (timer.aborted) throw err('timeout', ['истекло время загрузки файла', 'file download timed out']);
      throw e;
    }
  }

  // Момент сброса — до ближайшей минуты: API даёт «…00:59:59.646», часы писали бы 03:59.
  const minute = (x) => { const t = typeof x === 'number' ? x : Date.parse(x || ''); return Number.isFinite(t) ? Math.round(t / 60e3) * 60e3 : null; };
  const pct = (x) => { const v = parseFloat(x); return Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : 0; };
  // Лимиты подписки (GET …/usage, только чтение, как окно лимитов claude.ai). → { week, five, fable, raw } или null;
  // week — { pct, resetAt } или null (числа нет), five и fable — null, если у человека такого лимита нет.
  async function usage({ signal: sg } = {}) {
    const o = org();
    if (!o) return null;
    try {
      const r = await fetch(`/api/organizations/${encodeURIComponent(o)}/usage`, { credentials: 'include', headers: { accept: 'application/json' },
        signal: AbortSignal.any([signal, ...(sg ? [sg] : [])]) });
      if (!r.ok) return null;
      const raw = await r.json();
      const lim = Array.isArray(raw?.limits) ? raw.limits : [];
      const lw = lim.find((x) => x?.kind === 'weekly_all');
      const l5 = lim.find((x) => /five|5h|session/i.test(x?.kind || ''));
      const lf = lim.find((x) => x?.kind === 'weekly_scoped' && /^fable$/i.test(String(x.scope?.model?.display_name ?? '').trim()));
      const wv = Number(raw?.seven_day?.utilization ?? lw?.percent);
      return {
        week: Number.isFinite(wv) && (raw?.seven_day?.utilization ?? lw?.percent) != null ? { pct: Math.round(pct(wv)), resetAt: minute(raw?.seven_day?.resets_at ?? lw?.resets_at) } : null,
        five: raw?.five_hour == null && !l5 ? null : { pct: pct(raw?.five_hour?.utilization ?? l5?.percent), resetAt: minute(raw?.five_hour?.resets_at ?? l5?.resets_at) },
        fable: lf ? { pct: pct(lf.percent), resetAt: minute(lf.resets_at) } : null,
        raw,
      };
    } catch { return null; }
  }
  // Сессия Code (GET /v1/code/sessions/<id>, только чтение). id по умолчанию — из адреса. → { context, raw } или null.
  const sessionId = () => location.pathname.match(/session_[\w-]+/)?.[0] || '';
  async function session(id = sessionId(), { signal: sg } = {}) {
    if (!id) return null;
    try {
      const r = await fetch(`/v1/code/sessions/${encodeURIComponent(id)}`, { credentials: 'include',
        headers: { accept: 'application/json', 'anthropic-version': '2023-06-01' }, signal: AbortSignal.any([signal, ...(sg ? [sg] : [])]) });
      if (!r.ok) return null;
      const j = await r.json();
      const raw = j?.response_shape ?? j;
      const cu = raw?.external_metadata?.context_usage;
      // Нет числа (null, пустая строка) — context: null, а не ноль: Number(null) = 0 затёр бы прежнее число (ctxFetch).
      if (cu?.used_tokens == null || cu.used_tokens === '') return { context: null, raw };
      const used = Number(cu.used_tokens), max = Number(cu.max_tokens);
      return { context: Number.isFinite(used) && used >= 0 && Number.isFinite(max) && max > 0 ? { used, max } : null, raw };
    } catch { return null; }
  }

  D.api = { org, ask, warm, release, chatFile, httpErr, usage, session, sessionId, FAST };
})();
