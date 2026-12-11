// feat/html-tiles.js — список плиток HTML слева: память на все чаты, заголовки, номера, без дублей, сбор HTML из ответов.
// Распил-2 из feat/html.js: данные колонки плиток; её вид — feat/html-tiles-view.js.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.signal, feat/html.js (D.hv.HV_TILES_KEY, D.hv.HV_TILES_OFF, D.hv.HV_TILES_MAX +4),
//   feat/html-tiles-view.js (D.hv.hvTiles), feat/context-2.js (D.context.harvestDirty),
//   core/loop.js (D.loop.schedule).
// Зовут: feat/html-tiles-view.js ×8, feat/html-panel.js ×3, feat/uizoom.js ×1, feat/html-2.js ×1, feat/html-win.js ×1.
// Отдаёт D.hv: hvTileList, hvTileAdd, hvTileHarvest, hvLs, hvTileSave, hvTileOff, hvTileTitle, hvTileDup, hvTileUniq,
//   hvTileNum.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - отдельно от вида: «плитка не появилась, двоится, не тот номер или заголовок» — здесь; «не так выглядит, не
//     раскрывается, нет меню» — feat/html-tiles-view.js.
//   - HTML из любых чатов копятся номерами в левой колонке: один список на все чаты и вкладки (localStorage
//     claude.ai, другие вкладки ловят storage), HTML из ответа попадает в него сам (hvTileHarvest); заголовок — title
//     или h1, иначе имя файла; номер на плитке — номер документа (hvTileNum).
//   - тот же файл дважды не показываем (hvTileDup, hvTileUniq).
// Камни:
//   - плитка не ждёт чужой перемены страницы: карточка без пути — повтор раз в 1 с до 10 раз, заголовок — через 3,1 с
//     до 5 раз.
//   - другая вкладка может затереть только что добавленные плитки (hvTileKeep возвращает их).
//   - перерисовку колонки зовём D.hv.hvTiles (feat/html-tiles-view.js, ниже по манифесту) — только при вызове.
// Проверка: tools/test/zones/html/html-panel.js, tools/test/zones/fajly/.
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;
  const { HV_TILES_KEY, HV_TILES_OFF, HV_TILES_MAX, HV_SCOPE, hvBase, hvOnMac, hvFind } = D.hv; // feat/html.js

  /* Плитки открытых HTML (п. 2 плана): под последним значком левой полосы (меню свёрнуто); первые буквы имени,
     наведение — полное имя и ✕; нажал — файл в просмотре, нажал горящую — просмотр прячется, плитка остаётся.
     С 05.12 — один список на все чаты и вкладки
     (localStorage claude.ai; другие вкладки ловят событие storage), новый — сверху, закрывает человек (✕).
     С 06.12 — плитка появляется сама, как только HTML пришёл в ответе (hvTileHarvest), на
     плитке — номер документа (hvTileNum), а не буквы. */
  /* localStorage claude.ai одним местом: без v — прочитать строку, v === null — удалить, иначе записать. Нет доступа
     (хранилище закрыто) — null: список и выбор панели живут до перезагрузки. */
  function hvLs(k, v) {
    try {
      const ls = localStorage;
      if (v === undefined) return ls.getItem(k);
      if (v === null) ls.removeItem(k); else ls.setItem(k, v);
      return v;
    } catch { return null; }
  }
  function hvTileList(raw = hvLs(HV_TILES_KEY)) {
    try {
      const v = JSON.parse(raw || '[]');
      if (Array.isArray(v)) return v.filter((t) => t?.kind !== 'web'); // сайты прежних версий — не в колонку (hvOpen)
      // Прежний вид — свой список у каждого чата: сливаем в один, свежие чаты и файлы — сверху.
      const seen = new Set();
      const out = [];
      for (const l of Object.values(v || {}).reverse()) for (const t of [...(l || [])].reverse()) if (t?.url && t.kind !== 'web' && !seen.has(t.url)) { seen.add(t.url); out.push(t); }
      return out;
    } catch { return []; }
  }
  function hvTileSave(list) {
    // Переполнение — сперва уходят самые старые из ни разу не открытых, потом просто самые старые.
    for (let i = list.length - 1; list.length > HV_TILES_MAX && i >= 0; i -= 1) if (!list[i].opened) list.splice(i, 1);
    try { localStorage.setItem(HV_TILES_KEY, JSON.stringify(list.slice(0, HV_TILES_MAX))); } catch {}
  }
  // opened — файл открыли (hvOpen); пришёл в ответе и не нажат (hvTileHarvest) — без него.
  const hvTileOff = () => { try { const v = JSON.parse(localStorage.getItem(HV_TILES_OFF) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
  function hvTileAdd(found, opened) {
    const list = hvTileList();
    const old = list.find((t) => t.url === found.url);
    // Копия на claude.ai — чтобы облачный PDF открывался и с плитки; тот же путь из другой сессии — свежая копия.
    if (old) {
      let ch = false;
      if (found.dl && old.dl !== found.dl) { old.dl = found.dl; old.dlName = found.dlName; ch = true; }
      if (opened && !old.opened) { old.opened = true; ch = true; }
      if (ch) hvTileSave(list);
      return;
    }
    // Закрытую человеком плитку возвращает только его же открытие файла, не проход по ленте.
    const off = hvTileOff();
    if (off.includes(found.url)) {
      if (!opened) return;
      try { localStorage.setItem(HV_TILES_OFF, JSON.stringify(off.filter((u) => u !== found.url))); } catch {}
    }
    // seq — постоянный порядковый номер для файла без своего номера: позиция в списке сдвигается с каждым новым файлом.
    const seq = list.reduce((m, t) => Math.max(m, t.seq || 0), 0) + 1;
    const t = { url: found.url, name: found.name || hvBase(found.path || found.url), path: found.path || '', kind: found.kind, seq,
      ...(found.dl ? { dl: found.dl, dlName: found.dlName } : {}) };
    if (opened) t.opened = true;
    list.unshift(t);
    hvTileSave(list);
    hvtAdded.set(t.url, { t, at: Date.now() });
    hvTileTitle(t);
  }
  /* Другая вкладка затёрла только что добавленные плитки (r6, r8, r9: из 4 файлов ответа в колонке 2). Соседняя вкладка
     на событие storage пишет заголовок из своего кэша (hvTileTitle → put) синхронно — читает список, где ещё нет
     следующих записей этой вкладки, и пишет его целиком; сбор узлы уже запомнил и сам их не вернёт. Своё, добавленное
     за последние 3 с, пропавшее не через ✕ (нет в .off), возвращаем — только на событие другой вкладки (isTrusted), через
     0,15 с, чтобы её запись .off после ✕ успела прийти. */
  const hvtAdded = new Map(); // url → { t, at } — добавлено этой вкладкой
  let hvtKeepT = 0;
  function hvTileKeep() {
    if (!hvtAdded.size || hvtKeepT) return;
    hvtKeepT = setTimeout(() => {
      hvtKeepT = 0;
      if (signal.aborted) return;
      const list = hvTileList();
      const off = hvTileOff();
      let ch = false;
      for (const [u, a] of hvtAdded) {
        if (Date.now() - a.at > 3000) { hvtAdded.delete(u); continue; }
        if (!off.includes(u) && !list.some((x) => x.url === u)) { list.unshift(a.t); ch = true; }
      }
      if (ch) { hvTileSave(list); D.hv.hvTiles(); }
    }, 150);
  }
  /* Заголовок файла (<title>, background.js darhanio:title) — сразу при добавлении: из него номер плитки. Ответ «прочитан»
     ({ ok, title }, title бывает '') — в список с tOk и в кэш страницы hvtTitles: заголовок, затёртый другой вкладкой
     (список пишут целиком все вкладки claude.ai), возвращается из кэша без нового запроса. Не прочитан (облачный файл,
     нет доступа, фон перезапускался) — ничего не пишем: ещё раз не раньше чем через 3 с, не больше 5 раз за страницу
     (повтор — hvTiles своим таймером через 3 с: на тихой странице без перемен ленты другого запуска может не быть).
     Пока заголовка нет — номер из имени или порядковый. Прежде url запоминался до ответа
     навсегда, а пустой ответ писался в список как '' во всех вкладках — «47 ·» в заголовке, на плитке «1». */
  const hvtAsked = new Map(); // url → { at, tries, busy }
  const hvtTitles = new Map(); // url → заголовок из ответа ok
  let hvtRetry = 0;
  // tV — версия чтения заголовка: до 2 фон брал «<title>» из комментария заготовки — такие спросить заново.
  const HVT_TV = 2;
  function hvTileTitle(t, done) {
    if (((t.tOk || t.title) && t.tV === HVT_TV) || !hvOnMac(t.url) || !chrome.runtime?.id) return; // '' без tOk — прежние версии: спросить
    const put = (title) => {
      hvTileSave(hvTileList().map((y) => (y.url === t.url ? { ...y, title, tOk: true, tV: HVT_TV } : y)));
      t.title = title;
      t.tOk = true;
      t.tV = HVT_TV;
      done?.(title);
    };
    if (hvtTitles.has(t.url)) { put(hvtTitles.get(t.url)); return; }
    const a = hvtAsked.get(t.url) || { at: 0, tries: 0, busy: false };
    if (a.busy || a.tries >= 5 || Date.now() - a.at < 3000) return;
    Object.assign(a, { at: Date.now(), tries: a.tries + 1, busy: true });
    hvtAsked.set(t.url, a);
    const fail = () => {
      a.busy = false;
      a.at = Date.now();
      if (a.tries < 5 && !hvtRetry && !signal.aborted) hvtRetry = setTimeout(() => { hvtRetry = 0; if (!signal.aborted) D.hv.hvTiles(); }, 3100);
    };
    try {
      chrome.runtime.sendMessage({ type: 'darhanio:title', url: t.url }).then((res) => {
        if (!res?.ok) { fail(); return; }
        hvtAsked.delete(t.url);
        const title = String(res.title || '');
        hvtTitles.set(t.url, title);
        put(title);
        D.hv.hvTiles();
      }, fail);
    } catch { fail(); }
  }
  addEventListener('storage', (e) => { if (e.key === HV_TILES_KEY) { if (e.isTrusted) hvTileKeep(); D.hv.hvTiles(); } }, { signal });
  /* Номер на плитке: номер документа — первым в <title> («47 · VkusOps ·
     …», SkilZZZ/HTML.md), иначе в начале имени файла («240 Память….html»), иначе последним словом имени
     («…-dostavki-47-red15.html»); нет нигде — порядковый номер плитки. */
  /* тот же файл приходит по разным
     путям — ссылки на папку через ссылку-синоним и копии в worktree; список хранит их
     по адресу (url) порознь. В колонке — один номер на файл: то же имя и тот же прочитанный заголовок — одна плитка (верхняя). */
  const hvTileDup = (t) => (t.tOk && t.title ? `${hvBase(t.path || t.name || '')}\n${t.title}` : '');
  function hvTileUniq(list) {
    const seen = new Set();
    return list.filter((t) => { const k = hvTileDup(t); if (!k) return true; if (seen.has(k)) return false; seen.add(k); return true; });
  }
  const hvTileNum = (t) => {
    const m = /^\s*(\d{1,5})\s*[·.\-–—:]/.exec(t.title || '') || /^(\d{1,5})[\s._-]/.exec(t.name || '')
      || /[-_ ](\d{1,5})(?:[-_]red\d+)?\.[a-z]+$/i.exec(t.name || '');
    return m ? m[1].replace(/^0+(?=\d)/, '') : String(t.seq || '·');
  };
  /* HTML, присланный в ответе, — в колонку сам, без клика. «Выведена для меня» — только присланное файлом:
     ссылка (a[href]), ссылка со своим текстом (file-ref-link), карточка файла (CardLink), ссылка на файл вне папки
     сессии (code в [data-cds-disabled-reason-wrapper]). Простой текст и code с именем «….html» — не плитка (hvFind без
     режима меню). Только HTML (PDF — когда откроют, как раньше), только допечатанные ответы — не поле ввода и не
     сообщение человека. Обход дешёвый: один запрос кандидатов на всю ленту, разобранный узел помним (WeakMap по его
     адресу) — в длинном чате каждый раз разбираются только новые и изменившиеся ссылки, текст строк не считается.
     Файлы — по порядку ленты: последний в ответе встаёт выше. Ограничение: собираем с ленты на экране — HTML из чата,
     который ни в одной вкладке не открывали, в колонку не попадёт (без чтения API claude.ai его не видно). */
  const HV_HARVEST = ['a[href]', '[data-testid="file-ref-link"]', '[data-cds="CardLink"]', '[data-cds-disabled-reason-wrapper] code']
    .map((c) => `${HV_SCOPE} [data-testid="transcript-row"] ${c}`).join(', ');
  // Узел → { key, tries, done }: done — итог окончательный (плитка добавлена или узел точно не HTML), разбирать снова не
  // надо, пока ключ тот же. hvFind вернул файл без пути (путь карточки — в React-пропсах, мостик fiber.js на первом
  // проходе бывает не готов) — не итог: ещё раз через секунду, до HV_HARVEST_TRIES; null у ссылки — не наш файл, итог сразу.
  // Настоящая карточка SendUserFile (dlinny.html) — сама ссылка-загрузка a[data-cds="CardLink"][download] с href
  // …/files/<id>/contents: прежде hvFind разбирал её как обычную ссылку (путь из href — не .html → null) и плиткой она
  // не становилась никогда (круг 4); имя — в download, оно же в ключе и в отсеве «.htm» (в тексте карточки имя
  // бывает сокращено посередине).
  const hvHarvested = new WeakMap();
  const HV_HARVEST_TRIES = 10;
  let hvHarvestAt = 0;
  let hvHarvestLater = 0;
  let hvHarvestHref = '';
  const hvHarvestSoon = () => { D.context.harvestDirty = true; hvHarvestLater ||= setTimeout(() => { hvHarvestLater = 0; D.loop.schedule(); }, 1000); };
  function hvTileHarvest() {
    // Лента не менялась (наблюдатель mo, harvestDirty) и чат тот же — обхода нет: update() зовётся на любую перемену
    // страницы, а не только ленты (проверяющий, круг 2: раньше запрос по всей ленте шёл раз в секунду всегда).
    if (!D.context.harvestDirty && location.href === hvHarvestHref) return;
    // Не чаще раза в секунду; пропущенный кадр догоняем таймером — иначе последняя строка ждала бы следующей перемены.
    if (Date.now() - hvHarvestAt < 1000) { hvHarvestSoon(); return; }
    hvHarvestAt = Date.now();
    hvHarvestHref = location.href;
    D.context.harvestDirty = false;
    let again = false;
    const rowOk = new Map(); // строка → можно ли брать (не сообщение человека, допечатана) — один раз за проход
    const seen = new Set();
    for (const n of document.querySelectorAll(HV_HARVEST)) {
      const key = `${n.getAttribute('href') || ''}|${n.getAttribute('title') || ''}|${n.getAttribute('download') || ''}|${n.textContent.length < 300 ? n.textContent : ''}`;
      const was = hvHarvested.get(n);
      if (was?.done && was.key === key) continue;
      const row = n.closest('[data-testid="transcript-row"]');
      if (!rowOk.has(row)) {
        // Ответ ещё пишется: метка у строки (data-perf-row-streaming) или внутри (data-is-streaming) — как folds.js.
        const streaming = row.getAttribute('data-perf-row-streaming') === 'true' || row.matches('[data-is-streaming="true"]') || !!row.querySelector('[data-is-streaming="true"]');
        // Брать — всё, кроме сообщения человека: карточка файла (SendUserFile) бывает в строке инструмента, а не текста
        // ответа (data-perf-row не обязательно «assistant…»), и строка без признаков ответа её прятала.
        const human = row.getAttribute('data-perf-row') === 'human' || row.matches('.epitaxy-user-turn') || !!row.querySelector('.epitaxy-user-turn, [data-testid="user-message"]');
        rowOk.set(row, streaming ? null : !human);
      }
      const ok = rowOk.get(row);
      // Пишется — разберём, когда допишется (узел не запоминаем). Конец записи — смена data-perf-row-streaming, её mo не
      // видит (attributeFilter): пока есть недописанная строка, через секунду смотрим снова (раньше ждали чужой перемены
      // страницы — вставленные плитки появлялись через 10 с).
      if (ok === null) { again = true; continue; }
      const done = () => hvHarvested.set(n, { key, done: true });
      if (!ok || n.closest('.epitaxy-user-turn, pre') || !(n.matches('[data-cds="CardLink"]') || n.closest('[data-cds="Prose"]'))) { done(); continue; }
      if (!n.matches('[data-testid="file-ref-link"]') && !/\.htm/i.test(`${n.getAttribute('href') || ''} ${n.getAttribute('title') || ''} ${n.getAttribute('download') || ''} ${n.textContent.slice(0, 300)}`)) { done(); continue; }
      const f = hvFind(n, false);
      // Ссылка разбирается по своим атрибутам — null у неё итог; карточке без ссылки, file-ref-link и code путь даёт мостик.
      if (!f && n.matches('a[href]')) { done(); continue; }
      const path = (f?.path || f?.url || '').split(/[?#]/)[0];
      if (!f?.url) {
        // Пути нет (мостик fiber.js не готов, папка сессии ещё не известна) — не итог: ещё раз позже.
        const tries = (was?.key === key ? was.tries || 0 : 0) + 1;
        hvHarvested.set(n, { key, tries, done: tries >= HV_HARVEST_TRIES });
        if (tries < HV_HARVEST_TRIES) again = true;
        continue;
      }
      done();
      if (f.kind !== 'file' || !/\.html?$/i.test(path) || seen.has(f.url)) continue;
      seen.add(f.url);
      hvTileAdd(f);
    }
    if (again) hvHarvestSoon();
  }
  Object.defineProperties(D.hv, Object.getOwnPropertyDescriptors({
     hvTileList, hvTileAdd, hvTileHarvest, hvLs, hvTileSave, hvTileOff, hvTileTitle, hvTileDup, hvTileUniq, hvTileNum,
  }));
})();
