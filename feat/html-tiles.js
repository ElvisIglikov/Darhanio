// feat/html-tiles.js — список плиток HTML слева: память на все чаты, заголовки, номера, без дублей, сбор HTML из ответов.
// Распил-2 из feat/html.js: данные колонки плиток; её вид — feat/html-tiles-view.js.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.KEYS, D.SEL, D.signal, D.step, D.t,
//   feat/html.js (D.hv.HV_TILES_KEY, D.hv.HV_TILES_OFF, D.hv.HV_TILES_MAX +5), feat/html-tiles-view.js (D.hv.hvTiles),
//   core/loop.js (D.loop.guard), feat/context-2.js (D.context.harvestDirty), feat/select.js (D.select.selList).
// Зовут: feat/html-tiles-view.js ×13, feat/html-panel.js ×3, feat/html-2.js ×2, feat/uizoom.js ×1,
//   feat/html-win.js ×1, feat/html-monitor.js ×1.
// Отдаёт D.hv: hvTileList, hvTileAdd, hvTileHarvest, hvLs, hvTileSave, hvTileOff, hvTileTitle, hvTileGroups,
//   hvTileNum, hvTileState, hvTileCheckAll, hvTileKey, hvImgFree, hvImgGet, hvTileMove.
// Пишет в чужое: D.context.harvestDirty.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - отдельно от вида: «плитка не появилась, двоится, не тот номер или заголовок» — здесь; «не так выглядит, не
//     раскрывается, нет меню» — feat/html-tiles-view.js.
//   - HTML из любых чатов копятся номерами в левой колонке: один список на все чаты и вкладки (localStorage
//     claude.ai, другие вкладки ловят storage), HTML из ответа попадает в него сам (hvTileHarvest); заголовок — title
//     или h1, иначе имя файла; номер на плитке — номер документа до 3 цифр (hvTileNum), иначе наименьший свободный
//     (hvTileFree, r21-nomera2).
//   - тот же файл дважды не показываем, редакции файла и пачки картинок чата — одной плиткой (hvTileGroups).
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
  /* Без v — прочитать строку, v === null — удалить, иначе записать. Нет доступа или места — держим несохранённое
     в этой вкладке: и сбор, и отрисовка должны читать один список. */
  const hvTemp = new Map();
  function hvLs(k, v) {
    if (v === undefined && hvTemp.has(k)) return hvTemp.get(k);
    try {
      const ls = localStorage;
      if (v === undefined) return ls.getItem(k);
      if (v === null) ls.removeItem(k); else ls.setItem(k, v);
      hvTemp.delete(k);
      return v;
    } catch { if (v !== undefined) hvTemp.set(k, v); return null; }
  }
  function hvTileList(raw = hvLs(HV_TILES_KEY)) {
    try {
      const v = JSON.parse(raw || '[]');
      // Битая запись не должна оборвать построение всей колонки. Сайты прежних версий — мимо (hvOpen).
      const pic = (p) => typeof (p?.src || p?.href || p?.k) === 'string';
      const valid = (t) => typeof t?.url === 'string' && t.url && t.kind !== 'web'
        && (t.kind !== 'imgs' || (Array.isArray(t.imgs) && t.imgs.length && t.imgs.every(pic) && (!t.thumb || typeof t.thumb === 'string')));
      if (Array.isArray(v)) return v.filter(valid);
      // Прежний вид — свой список у каждого чата: сливаем в один, свежие чаты и файлы — сверху.
      const seen = new Set();
      const out = [];
      for (const l of Object.values(v || {}).reverse()) if (Array.isArray(l)) for (const t of l.reverse()) if (valid(t) && !seen.has(t.url)) { seen.add(t.url); out.push(t); }
      return out;
    } catch { return []; }
  }
  function hvTileSave(list) {
    // Переполнение — сперва уходят самые старые из ни разу не открытых, потом просто самые старые.
    // Место считает записи, а колонка показывает плитки (hvTileGroups, 0.8.430): пачка картинок на каждое сообщение — своя
    // запись, на экране — одна плитка чата. Чат со 100+ сообщениями с картинками уводил файлы чата (стенд «оживление»:
    // после перезагрузки номера 1 → 4 → 1 — файлы то возвращал сбор, то снова уводили пачки). Поэтому первыми уходят
    // старые части плиток, которые остаются (прежние пачки и редакции, не самая новая часть), и только потом — плитки.
    const gone = [];
    if (list.length > HV_TILES_MAX) {
      const head = new Set(hvTileGroups(list).map((g) => g.grp[0]));
      for (let i = list.length - 1; list.length > HV_TILES_MAX && i >= 0; i -= 1) if (!head.has(list[i])) gone.push(...list.splice(i, 1));
    }
    for (let i = list.length - 1; list.length > HV_TILES_MAX && i >= 0; i -= 1) if (!list[i].opened) gone.push(...list.splice(i, 1));
    gone.push(...list.slice(HV_TILES_MAX));
    hvLs(HV_TILES_KEY, JSON.stringify(list.slice(0, HV_TILES_MAX)));
    if (!gone.length) return;
    hvImgFree(gone, list.slice(0, HV_TILES_MAX)); // копии картинок человека ушедших пачек (bg/blobs.js)
    const fl = gone.filter((t) => t.kind !== 'imgs').map((t) => t.url); // пачки — своим правилом (hvTileImgs)
    if (fl.length) hvLs(HV_TILES_GONE, JSON.stringify([...new Set([...fl, ...hvTileOff(HV_TILES_GONE)])].slice(0, 500)));
  }
  /* noch-nomera: файл, ушедший с переполнением, проход по ленте назад не ставит — как закрытый ✕ (HV_TILES_OFF). Прежде
     hvTileHarvest после каждой перезагрузки (и на новый узел ленты) видел его новым и ставил сверху, а переполнение уводило
     другой — список «дышал». Возвращает открытие файла человеком и новый ответ с ним, дописанный на глазах (hvTileAdd fresh). */
  const HV_TILES_GONE = 'darhanio.hv.tiles.gone';
  D.KEYS.add('html', { [HV_TILES_GONE]: { where: 'local' } }); // опись ключей (core/sel.js)
  // opened — файл открыли (hvOpen); пришёл в ответе и не нажат (hvTileHarvest) — без него. k — список ушедших (HV_TILES_GONE).
  const hvTileOff = (k = HV_TILES_OFF) => { try { const v = JSON.parse(hvLs(k) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
  /* r17 («все файлы чата слева»): облачный файл (карточка SendUserFile без пути на этом Маке — только копия на
     claude.ai, dl) — ключ «dl:<чат>#<имя>»: тот же файл, присланный снова, — та же плитка. Отпечатка содержимого у него
     нет (файл не прочитать с Мака) — версия по размеру с карточки («277 байт»): размер сменился — новая версия; правка,
     не сменившая размера, не подсветится. */
  // Из колонки файл можно открыть в другом чате. У него уже есть ключ исходного чата (hvTileFound).
  const hvTileKey = (f) => f?.url || f?.tileKey || (f?.kind === 'file' && f.dl && /^\/code\//.test(location.pathname) ? `dl:${location.pathname}#${f.dlName || f.name}` : '');
  function hvTileAdd(found, opened, fresh = false) {
    const url = hvTileKey(found);
    if (!url) return;
    const cloud = !found.url;
    const sz = cloud && found.size ? `sz:${found.size}` : '';
    const list = hvTileList();
    const old = list.find((t) => t.url === url);
    // Копия на claude.ai — чтобы облачный PDF открывался и с плитки; тот же путь из другой сессии — свежая копия.
    if (old) {
      let ch = false;
      if (found.dl && old.dl !== found.dl) { old.dl = found.dl; old.dlName = found.dlName; ch = true; }
      if (opened && !old.opened) { old.opened = true; ch = true; }
      // Открыли — просмотрен (vh '?' — до чтения отпечатка); снова пришёл в ленте или открыт — прочитать, не новая ли версия.
      if (sz && old.h !== sz) { if (old.h) old.ver = (old.ver || 1) + 1; old.h = sz; ch = true; }
      if (cloud ? opened && old.vh !== (old.h || '?') : opened && old.vh !== '?') { old.vh = cloud ? old.h || '?' : '?'; ch = true; }
      if (ch) hvTileSave(list);
      hvTileStale(old.url);
      hvTileTitle(old);
      return;
    }
    // Закрытую человеком плитку возвращает только его же открытие файла, не проход по ленте; ушедшую с переполнением — ещё
    // новый ответ с этим файлом (fresh).
    for (const k of [HV_TILES_OFF, HV_TILES_GONE]) {
      const l = hvTileOff(k);
      if (!l.includes(url)) continue;
      if (!opened && !(fresh && k === HV_TILES_GONE)) return;
      hvLs(k, JSON.stringify(l.filter((u) => u !== url)));
    }
    const t = { url, name: found.name || found.dlName || hvBase(found.path || found.url), path: found.path || '', kind: found.kind,
      ...(found.dl ? { dl: found.dl, dlName: found.dlName } : {}), ...(sz ? { h: sz } : {}) };
    // seq — постоянный порядковый номер для файла без своего номера: позиция в списке сдвигается с каждым новым файлом.
    t.seq = hvTileSeq(list, t);
    if (opened) { t.opened = true; t.vh = sz || '?'; }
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
  const hvtTitles = new Map(); // url → { title, h } из ответа ok
  let hvtRetry = 0;
  // tV — версия чтения заголовка: до 2 фон брал «<title>» из комментария заготовки, до 3 не было отпечатка h —
  // такие спросить заново.
  const HVT_TV = 3;
  /* Версии и «просмотрено» — механически, по содержимому файла: h — отпечаток (bg/sys.js), vh — отпечаток на момент
     последнего открытия ('?' — открыли, отпечаток ещё не прочитан), ver — сколько раз содержимое менялось. Новая версия
     место в списке не меняет. Перечитываем, когда файл снова пришёл в ленте или его открыли (hvTileStale), и все файлы
     колонки при открытии её списка, не чаще раза в минуту (hvTileCheckAll). */
  const hvtStale = new Set(); // url — перечитать, хоть заголовок и прочитан
  function hvTileStale(url) {
    hvtStale.add(url);
    const a = hvtAsked.get(url);
    if (a && !a.busy && a.tries >= 5) a.tries = 0;
  }
  let hvtAllAt = 0;
  function hvTileCheckAll() {
    if (Date.now() - hvtAllAt < 60000) return;
    hvtAllAt = Date.now();
    for (const t of hvTileList()) { hvTileStale(t.url); hvTileTitle(t); }
  }
  // Состояние плитки: new — не открывали (ни одну версию), seen — открыт и с тех пор не менялся, changed — изменился
  // после просмотра.
  const hvTileState = (t) => (t.vh && t.vh !== '?' && t.h && t.vh !== t.h ? 'changed' : t.vh || t.opened ? 'seen' : 'new');
  function hvTileTitle(t, done) {
    const stale = hvtStale.has(t.url);
    if (((t.tOk || t.title) && t.tV === HVT_TV && !stale) || !hvOnMac(t.url) || !chrome.runtime?.id) return; // '' без tOk — прежние версии: спросить
    const upd = (y, title, h) => {
      const n = { ...y, title, tOk: true, tV: HVT_TV };
      if (!h) return n;
      if (y.h && y.h !== h) n.ver = (y.ver || 1) + 1;
      n.h = h;
      // Открыт с отпечатком в пути — этот и просмотрен; открытый прежними версиями — просмотрен тот, что прочитан первым.
      if (y.vh === '?' || (!y.vh && y.opened && !y.h)) n.vh = h;
      return n;
    };
    const put = (title, h) => {
      let got = null;
      hvTileSave(hvTileList().map((y) => (y.url === t.url ? (got = upd(y, title, h)) : y)));
      Object.assign(t, got || upd(t, title, h));
      done?.(title);
    };
    if (hvtTitles.has(t.url) && !stale) { const c = hvtTitles.get(t.url); put(c.title, c.h); return; }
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
        hvtStale.delete(t.url);
        const title = String(res.title || '');
        const h = String(res.h || '');
        hvtTitles.set(t.url, { title, h });
        put(title, h);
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
  /* r27-fajly: плиток было много,
     потому что каждая дописка — новая плитка: каждое сообщение со скринами (r23-fajly) и каждый ряд картинок Claude —
     своя пачка, а новая редакция файла (…-red16.html, «… ред. 2», «(1)») — свой номер.
     В колонке (только вид, список в памяти прежний) — одна плитка на файл: его редакции в той же папке (у присланного
     файлом без пути — в том же чате) — одна плитка, сверху самая новая, число редакций — значком, прежние — в её меню;
     одно имя в разных папках (index.html двух проектов, копия в worktree) — разные плитки, кроме того же файла по другому
     пути (то же имя и тот же заголовок). Картинки — одна пачка на чат и автора (ваши / Claude), повторы картинок —
     один раз. Плитка стоит там, где её самая новая часть: новые сверху. */
  const HV_VER = /(?:[-_ ]+(?:red|ред|rev|ver|v)\.?\s?\d+|\s?\(\d+\)|[-_ ]+(?:copy|копия))+(?=\.[a-z0-9]{1,8}$)/gi;
  const hvTileGrpKey = (t) => {
    if (t.kind === 'imgs') return `i:${t.chat || String(t.url).replace(/^imgs:|#.*$/g, '')}:${t.mine ? 'm' : 'c'}`;
    const n = String(t.dlName || t.name || hvBase(t.path || '')).toLowerCase().replace(HV_VER, '');
    // Папка файла: путь без имени; присланный файлом без пути (dl:/code/<чат>#имя) — его чат.
    const u = String(t.url || '');
    const dir = (t.path ? t.path.replace(/[^/]*$/, '')
      : /^dl:/.test(u) ? u.replace(/#.*$/, '/') : u.replace(/[?#].*$/, '').replace(/[^/]*$/, '')).toLowerCase();
    return n ? `f:${dir}${n}` : `u:${t.url}`;
  };
  const hvTileDup = (t) => (t.tOk && t.title ? `${hvBase(t.path || t.name || '')}\n${t.title}` : '');
  const hvImgK = (p) => p.k || p.href || p.src;
  function hvTileGroups(list) {
    const by = new Map(), out = [];
    for (const t of list) {
      const k = hvTileGrpKey(t), d = hvTileDup(t);
      const e = by.get(k) || (d && by.get(d));
      if (e) { e.grp.push(t); if (!by.has(k)) by.set(k, e); if (d && !by.has(d)) by.set(d, e); continue; }
      const n = { ...t, grp: [t] };
      by.set(k, n);
      if (d) by.set(d, n);
      out.push(n);
    }
    for (const e of out) {
      if (e.kind !== 'imgs' || e.grp.length < 2) continue;
      const seen = new Set();
      e.imgs = e.grp.flatMap((y) => y.imgs || []).filter((p) => { const k = hvImgK(p); if (!k || seen.has(k)) return false; seen.add(k); return true; });
      e.thumb = e.grp.find((y) => y.thumb)?.thumb;
      e.name = e.mine ? D.t('Ваши картинки', 'Your images') : D.t('Картинки Claude', 'Claude images');
      // Не открыта хоть одна пачка — «не открыт» вся плитка; открыли — отмечаются все (hvTileSeen по grp).
      if (e.grp.some((y) => hvTileState(y) === 'new')) { delete e.opened; delete e.vh; }
    }
    return out;
  }
  /* номер url — перед номером ref (after — после него; ref нет — в конец). Порядок —
     сам общий список (один на все чаты и вкладки), берём свежий: другая вкладка могла дописать файл. Плитка едет целиком —
     все её части (hvTileGroups: редакции, копии по другому пути, пачки чата) подряд, за ней — её же самая новая часть
     сверху; соседняя плитка — тоже целиком. Новые файлы по-прежнему встают сверху. */
  function hvTileMove(url, ref, after = false) {
    const list = hvTileList();
    const gs = hvTileGroups(list);
    const has = (g, u) => g.grp.some((y) => y.url === u);
    const g = gs.find((x) => has(x, url));
    if (!g || has(g, ref)) return false;
    const rest = gs.filter((x) => x !== g);
    let at = ref ? rest.findIndex((x) => has(x, ref)) : -1;
    if (at < 0) at = rest.length; else if (after) at += 1;
    rest.splice(at, 0, g);
    if (rest.every((x, i) => x === gs[i])) return false; // порядок плиток тот же
    hvTileSave(rest.flatMap((x) => x.grp));
    return true;
  }
  /* r21-nomera2: свой номер файла —
     только короткий, до 3 цифр (сквозная нумерация макетов проекта); 4 цифры и больше — номер задачи, вписанный
     автором файла, — не номер файла: плитка получает свой порядковый. */
  const hvTileNum = (t) => {
    const m = /^\s*(\d{1,3})\s*[·.\-–—:]/.exec(t.title || '') || /^(\d{1,3})[\s._-]/.exec(t.name || '')
      || /[-_ ](\d{1,3})(?:[-_]red\d+)?\.[a-z]+$/i.exec(t.name || '');
    return m ? m[1].replace(/^0+(?=\d)/, '') : String(t.seq || '·');
  };
  /* Порядковый номер новой плитки — наименьший, которого нет на плитках колонки (r21-nomera2): колонка одна на все чаты
     «наибольший + 1» рос без конца; свой счёт у чата дал бы два «1» в одной колонке. Занят и номер на плитке, и
     её порядковый (заголовок не прочитался — плитка покажет его). Закрытая (✕) или ушедшая с переполнением плитка
     освобождает номер — номера остаются короткими, без «сбросить». */
  function hvTileFree(list) {
    const busy = new Set(list.flatMap((t) => [hvTileNum(t), String(t.seq || '')]));
    let n = 1;
    while (busy.has(String(n))) n += 1;
    return n;
  }
  /* noch-nomera: номер — у плитки, не у записи. Новая часть плитки (пачка картинок того же чата, редакция файла —
     hvTileGroups) берёт номер плитки: прежде каждая пачка брала свой порядковый (стенд «оживление» — до 170), номера новых
     файлов росли, хотя файлов мало, а у плитки редакций номер сменялся с каждой новой. Заняты номера плиток (верхней части);
     плитка картинок номера не показывает (hvTileImgsFace) и не занимает. Части прежних версий со своими порядковыми — к номеру
     своей плитки (номер на экране тот же; список пишет зовущий). */
  function hvTileSeq(list, t) {
    const gs = hvTileGroups(list);
    for (const g of gs) if (g.seq) for (const y of g.grp) y.seq = g.seq;
    const k = hvTileGrpKey(t);
    return gs.find((g) => g.grp.some((y) => hvTileGrpKey(y) === k))?.seq || hvTileFree(gs.filter((g) => g.kind !== 'imgs'));
  }
  /* HTML из ответа — в колонку сам, без клика. «Выведена для меня» — только присланное файлом:
     ссылка (a[href]), ссылка со своим текстом (file-ref-link), карточка файла (CardLink), ссылка на файл вне папки
     сессии (code в [data-cds-disabled-reason-wrapper]). Простой текст и code с именем «….html» здесь не плитка (hvFind без
     режима меню) — но всё, что показано превью в ленте (путь в code, строка инструмента), кладёт в колонку hvpScan
     (feat/html-2.js). Берём ссылки на файлы, распознанные hvFind, а у CardLink с download — и другие типы файлов.
     Ждём конца ответа. Картинки и вложения человека собирает hvTileImgs. Один запрос на всю ленту, узел помним (WeakMap по его
     адресу) — в длинном чате каждый раз разбираются только новые и изменившиеся ссылки, текст строк не считается.
     Файлы — по порядку ленты: последний в ответе встаёт выше. Ограничение: собираем с ленты на экране — HTML из чата,
     который ни в одной вкладке не открывали, в колонку не попадёт (без чтения API claude.ai его не видно). */
  const HV_HARVEST = ['a[href]', '[data-testid="file-ref-link"]', '[data-cds="CardLink"]', '[data-cds-disabled-reason-wrapper] code']
    .map((c) => `${HV_SCOPE} [data-testid="transcript-row"] ${c}`).join(', ');
  // Узел → { key, tries, done }: done — итог окончательный (файл найден или узел пропущен), разбирать снова не
  // надо, пока ключ тот же. hvFind вернул файл без пути (путь карточки — в React-пропсах, мостик fiber.js на первом
  // проходе бывает не готов) — не итог: ещё раз через секунду, до HV_HARVEST_TRIES; null у ссылки — не наш файл, итог сразу.
  // Настоящая карточка SendUserFile (dlinny.html) — сама ссылка-загрузка a[data-cds="CardLink"][download] с href
  // …/files/<id>/contents: прежде hvFind разбирал её как обычную ссылку (путь из href — не .html → null) и плиткой она
  // не становилась никогда (круг 4); имя — в download, оно же в ключе и в отсеве «.htm» (в тексте карточки имя
  // бывает сокращено посередине).
  const hvHarvested = new WeakMap();
  const hvRowLive = new WeakSet(); // строки, дописанные на глазах в этой вкладке, — новые ответы (hvTileAdd fresh)
  const HV_HARVEST_TRIES = 10, HV_HARVEST_MS = 1000; // попыток и пауза между ними
  let hvHarvestAt = 0;
  let hvHarvestLater = 0;
  let hvHarvestHref = '';
  let hvImgLater = false, hvImgRound = 0; // повтор по таймеру, сколько бы кадров ни пришло за секунду
  /* Повтор сбора — своим таймером, без полного кадра update(): прежде он ставил harvestDirty и будил кадр всей ленты, а
     тот — обход всех ссылок ленты. На lenta-4000 ссылки file-ref-link без пути (мостик fiber.js не готов) будили так
     ~9 кадров подряд после загрузки (как ожидание адреса вложения до 0.8.611). Теперь: пропущенный проход (раньше секунды
     от прошлого, лента менялась или чат другой) — сбор целиком; иначе — только ждущие узлы (hvHarvestWait); пачки
     картинок с пишущейся строкой — hvTileImgs по прежнему selList (конец записи — смена атрибута, feedN не меняется). */
  const hvHarvestWait = new Set(); // узлы без пути (до HV_HARVEST_TRIES) и в пишущейся строке — ждут повтора
  const hvHarvestSoon = (imgs = false) => {
    if (imgs) hvImgLater = true;
    hvHarvestLater ||= setTimeout(hvHarvestAgain, HV_HARVEST_MS);
  };
  function hvHarvestAgain() {
    hvHarvestLater = 0;
    if (signal.aborted) return;
    if (hvImgLater) { hvImgLater = false; hvImgSeen = null; hvImgRound++; D.loop.guard('hvTileImgs', hvTileImgs); }
    D.loop.guard('hvTileHarvest', () => {
      const full = D.context.harvestDirty || location.href !== hvHarvestHref;
      if (full ? hvTileHarvest() : hvHarvestRun([...hvHarvestWait])) D.hv.hvTiles();
    });
  }
  /* Картинки Claude — в колонку пачкой: все картинки одного ряда карточек в ответе — одна плитка, не по одной. Ряды и
     подписи — те же, что у выделения файлов (D.select.selList, feat/select.js: группа — ряд карточек строки, подпись —
     абзац над ним). Ключ — чат и ряд; у картинки — адрес превью (https), ссылка-загрузка и
     номер «К…». Ряд ещё пишется — ждём. Есть уже — место не меняется, меняется только состав.
     r23-fajly: вложения сообщения человека — туда же. Картинки — пачкой, как у Claude (ряд — его
     сообщение, подпись — текст сообщения); в ленте они data: внутри сообщения (blob: — только что отправленные) — копия в
     IndexedDB расширения (bg/blobs.js, ключ hvimg:<отпечаток>), в списке — ключ и картинка-значок 64 px (thumb): открыть
     пачку можно и после перезагрузки, и из другого чата. Файл (TXT, PDF, HTML — плитка MessageAttachmentsFile) — плиткой
     файла копией claude.ai (D.hv.hvAtt: blob: или …/files/<id>/contents), как облачная карточка ответа (ключ dl:). */
  const HV_IMG = /\.(?:png|jpe?g|gif|webp|avif|heic|bmp)$/i;
  // Строка ленты и «ответ ещё пишется»: метка у строки (data-perf-row-streaming) или внутри (data-is-streaming) — как folds.js.
  const HV_ROW = '[data-testid="transcript-row"]', HV_STREAM = '[data-is-streaming="true"]';
  D.SEL.add('html', { attFile: '[data-cds="MessageAttachmentsFile"]' }); // файл во вложениях сообщения (r23-fajly)
  D.SEL.add('html', { rowLive: '[data-perf-row-streaming="true"]' }); // строка ленты, которая пишется (hvRowBusy)
  const hvRowBusy = (row) => row.getAttribute('data-perf-row-streaming') === 'true' || row.matches(HV_STREAM) || !!row.querySelector(HV_STREAM);
  let hvImgSeen = null;
  /* (lenta-4000, пишется ответ: hvTileSave и перерисовка «Файлов чата» на каждом кадре, D.outN +189 за поток):
     пачек в чате больше места в колонке (HV_TILES_MAX) — переполнение уводит старые, а следующий проход (новый список
     выделения на каждый кадр ответа) видел их «новыми» и ставил снова, уводя другие. Пачку, уже разобранную в этом чате с
     теми же картинками (подпись), второй раз не ставим; перемена картинок или другой чат — разбор заново. */
  const hvImgDone = new Map(); // url пачки → подпись её картинок при последнем разборе в этом чате
  let hvImgChat = '';
  // Фон (bg/blobs.js): { get } → { v }, { put, del } → { ok }; нет фона (расширение обновилось) — null.
  const hvBlob = (msg) => new Promise((ok) => {
    try { chrome.runtime.sendMessage({ type: 'darhanio:blob', ...msg }, (r) => { void chrome.runtime.lastError; ok(r || null); }); } catch { ok(null); }
  });
  // Отпечаток картинки — ключ её копии: та же картинка в другом сообщении — та же копия.
  const hvHash = (s) => {
    let a = 0x811c9dc5, b = 0x9e3779b9;
    for (let i = 0; i < s.length; i += 1) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b ^ c, 2246822519); }
    return `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}${s.length.toString(36)}`;
  };
  // Картинка человека (элемент вложения и её адрес) → { k, d }: k — ключ копии, d — data: для записи; blob: читается раз,
  // пока — null (ждём); другой адрес (https — берётся как у Claude) — false. Память — по элементу (WeakMap): строки в
  // мегабайты не держим после того, как лента выгрузила сообщение.
  const hvMine = new WeakMap(); // элемент → { s, v }
  function hvMineOf(el, s) {
    if (!/^(data:image\/|blob:https:\/\/claude\.ai\/)/.test(s || '')) return false;
    const m = hvMine.get(el);
    if (m?.s === s) return m.v;
    if (s.startsWith('data:')) { const v = { k: `hvimg:${hvHash(s)}`, d: s }; hvMine.set(el, { s, v }); return v; }
    const w = { s, v: null };
    hvMine.set(el, w);
    fetch(s).then((r) => r.blob()).then((b) => new Promise((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = no; fr.readAsDataURL(b); }))
      .then((d) => { w.v = { k: `hvimg:${hvHash(d)}`, d }; }, () => { w.v = false; }).then(hvImgReadDone); // не прочлась — пачка без неё
    return null;
  }
  /* Картинка прочлась — пачки заново, без полного кадра update() (прежде — D.loop.schedule на каждую): проход hvTileImgs по
     тому же selList, прочтённые за один ход — одним проходом. */
  let hvImgReadT = 0;
  function hvImgReadDone() {
    hvImgReadT ||= setTimeout(() => { hvImgReadT = 0; if (signal.aborted) return; hvImgSeen = null; D.loop.guard('hvTileImgs', hvTileImgs); });
  }
  // Значок пачки человека — первая картинка 64 px (плитка 32 px, экран 2×) JPEG: в списке на все чаты — килобайты, не
  // мегабайты. Из своей копии (data:), не из картинки ленты: та при первом проходе ещё не загружена (ленивая).
  const hvThumbBusy = new Set(); // url пачки — значок уже рисуется
  function hvThumbSet(url, d) {
    if (hvThumbBusy.has(url)) return;
    hvThumbBusy.add(url);
    const im = new Image();
    im.src = d;
    im.decode().then(() => {
      const S = 64, c = document.createElement('canvas');
      c.width = c.height = S;
      const r = Math.max(S / im.naturalWidth, S / im.naturalHeight), w = im.naturalWidth * r, h = im.naturalHeight * r;
      c.getContext('2d').drawImage(im, (S - w) / 2, (S - h) / 2, w, h);
      const th = c.toDataURL('image/jpeg', 0.7);
      const list = hvTileList();
      const t = list.find((x) => x.url === url);
      if (!t || t.thumb === th) return;
      t.thumb = th;
      hvTileSave(list);
      D.hv.hvTiles();
    }).catch(() => {}).finally(() => hvThumbBusy.delete(url));
  }
  // Копии картинок ушедших плиток — вон, если их не держит оставшаяся (та же картинка в другом сообщении).
  function hvImgFree(gone, list) {
    if (hvTemp.has(HV_TILES_KEY)) return; // прежний список на диске ещё ссылается на эти картинки
    const keep = new Set(list.flatMap((t) => (t.imgs || []).map((p) => p.k)));
    const del = [...new Set(gone.flatMap((t) => (t.imgs || []).map((p) => p.k)))].filter((k) => k && !keep.has(k));
    if (del.length) hvBlob({ del });
  }
  // Пачка «картинки человека»: ключ → data: (копия в IndexedDB); чего там нет — пусто.
  const hvImgGet = (keys) => hvBlob({ get: keys }).then((r) => r?.v || {});
  const hvAttDone = new WeakMap(); // узел вложения → сообщение, файл, число попыток получить адрес
  /* Вложение человека без адреса: React может дать его позже, без перемены DOM, — повтор раз в секунду только по ждущим
     плиткам (hvAttWait), без полного кадра update(). Прежде повтор будил кадр всей ленты и пересбор selList: на lenta-4000
     (333 вложения без копии) девять кадров подряд тянули тишину после загрузки на 3–4 с (общая проверка 0.8.607, dop). */
  const hvAttWait = new Map(); // узел вложения → { it: запись selList, path: чат }
  let hvAttLater = 0;
  function hvAttTry(it, files) {
    const a = it.el.closest(D.SEL.dlA) || it.el.querySelector(D.SEL.dlA);
    const key = `${location.pathname}|${it.group}|${a?.href || it.href || ''}|${a?.download || ''}|${it.el.textContent}`;
    const was = hvAttDone.get(it.el);
    if (was?.key === key && (was.done || was.round === hvImgRound)) return;
    const f = D.hv.hvAtt(a || it.el, true);
    const tries = (was?.key === key ? was.tries : 0) + 1, done = !!f?.dl || tries >= HV_HARVEST_TRIES;
    hvAttDone.set(it.el, { key, tries, round: hvImgRound, done });
    if (f?.dl) files.set(hvTileKey(f), f);
    if (done) { hvAttWait.delete(it.el); return; }
    hvAttWait.set(it.el, { it, path: location.pathname });
    hvAttLater ||= setTimeout(hvAttAgain, HV_HARVEST_MS);
  }
  function hvAttAgain() {
    hvAttLater = 0;
    if (signal.aborted) return;
    hvImgRound++;
    const files = new Map();
    for (const [el, w] of [...hvAttWait]) {
      if (!el.isConnected || w.path !== location.pathname) { hvAttWait.delete(el); continue; } // ушёл из ленты, другой чат
      hvAttTry(w.it, files);
    }
    for (const f of files.values()) hvTileAdd(f);
    if (files.size) D.hv.hvTiles();
  }
  function hvTileImgs() {
    const all = D.select?.selList;
    if (!all || all === hvImgSeen) return;
    hvImgSeen = all;
    const groups = new Map();
    const files = new Map();
    for (const it of all) {
      if (!it.el?.isConnected) continue;
      const file = it.um && it.el.matches(D.SEL.attFile);
      const im = !file && it.el.querySelector('img');
      if (!file && !im && !HV_IMG.test(it.name || '')) continue;
      const row = it.el.closest(HV_ROW);
      if (!row) continue;
      if (hvRowBusy(row)) { hvHarvestSoon(true); continue; }
      if (file) {
        // React может дать адрес позже, без изменения DOM (повтор — hvAttTry). Виртуальная лента переиспользует узлы.
        if (/^\/code\//.test(location.pathname)) hvAttTry(it, files);
        continue;
      }
      const src = im ? im.currentSrc || im.src : '';
      const mine = it.um && hvMineOf(it.el, it.data || src);
      if (mine === null) { if (!groups.has(it.group)) groups.set(it.group, { wait: true, pics: [] }); else groups.get(it.group).wait = true; continue; }
      const pic = { src: /^https:/.test(src) ? src : '', href: it.href || '', name: it.name || '',
        n: it.el.getAttribute('data-eo-cn') || it.el.querySelector('[data-eo-cn]')?.getAttribute('data-eo-cn') || it.el.getAttribute('data-eo-n') || '' };
      if (mine) pic.k = mine.k;
      if (!pic.src && !pic.href && !pic.k) continue;
      if (!groups.has(it.group)) groups.set(it.group, { name: it.gname || '', pics: [] });
      const g = groups.get(it.group);
      if (mine) { g.mine = true; (g.put ||= {})[mine.k] = mine.d; }
      if (!g.name) g.name = it.gname || '';
      g.pics.push(pic);
    }
    for (const f of files.values()) hvTileAdd(f);
    if (!groups.size) { if (files.size) D.hv.hvTiles(); return; }
    const list = hvTileList();
    const off = hvTileOff();
    if (hvImgChat !== location.pathname) { hvImgChat = location.pathname; hvImgDone.clear(); }
    let ch = false;
    // Для каждой пачки — ближайшая ниже по ленте (новее), которая уже в списке (порядок groups — сверху вниз).
    const inList = new Set(list.map((t) => t.url)), newer = new Map();
    let nx = '';
    for (const k of [...groups.keys()].reverse()) { newer.set(k, nx); const u = `imgs:${location.pathname}#${k}`; if (inList.has(u)) nx = u; }
    for (const [k, g] of groups) {
      if (g.wait || !g.pics.length) continue; // картинка человека ещё читается — пачку целиком в следующий проход
      const url = `imgs:${location.pathname}#${k}`;
      const old = list.find((t) => t.url === url);
      const sig = (l) => (l || []).map((p) => p.src || p.href || p.k).join('\n');
      const now = sig(g.pics), done = hvImgDone.get(url);
      hvImgDone.set(url, now);
      const d0 = g.put?.[g.pics[0].k]; // первая картинка человека — значком
      if (old && sig(old.imgs) === now) { if (d0 && !old.thumb) hvThumbSet(url, d0); continue; }
      if (!old && (off.includes(url) || done === now)) continue; // закрыта или ушла с переполнением — те же картинки не ставим
      if (g.put) hvBlob({ put: g.put }); // копия — до записи в список: открыть пачку сразу после появления
      if (d0) hvThumbSet(url, d0);
      if (old) { old.imgs = g.pics; ch = true; continue; }
      const t = { url, kind: 'imgs', name: g.name, imgs: g.pics, chat: location.pathname, ...(g.mine ? { mine: true } : {}) };
      t.seq = hvTileSeq(list, t); // номер плитки чата — пачка своего не берёт
      // Первый проход в чате (перезагрузка, возврат в чат — памяти hvImgDone нет): пачки нет в списке, а пачка ниже по
      // ленте в нём есть — это старая, ушедшая с переполнением, а не новая: встаёт под ту, что новее, и переполнение
      // уводит её же. Сверху она уводила самые старые из оставшихся — после каждой перезагрузки в плитке чата был другой
      // набор картинок (стенд «оживление»: 248 → 241 → 247), и каждая новая копия переписывала список.
      const nu = done === undefined && newer.get(k), at = nu ? list.findIndex((x) => x.url === nu) : -1;
      if (at < 0) list.unshift(t); else list.splice(at + 1, 0, t);
      ch = true;
    }
    if (ch) hvTileSave(list);
    if (ch || files.size) D.hv.hvTiles();
  }
  // selSync обновляет selList в конце кадра. На тихой странице следующего кадра может не быть.
  D.step('hvTileImgs', hvTileImgs, { after: 'selSync' });
  function hvTileHarvest() {
    // Лента не менялась (наблюдатель mo, harvestDirty) и чат тот же — обхода нет: update() зовётся на любую перемену
    // страницы, а не только ленты (проверяющий, круг 2: раньше запрос по всей ленте шёл раз в секунду всегда).
    if (!D.context.harvestDirty && location.href === hvHarvestHref) return 0;
    // Не чаще раза в секунду; пропущенный кадр догоняем таймером — иначе последняя строка ждала бы следующей перемены.
    if (Date.now() - hvHarvestAt < 1000) { hvHarvestSoon(); return 0; }
    hvHarvestAt = Date.now();
    hvHarvestHref = location.href;
    D.context.harvestDirty = false;
    // Карточка файла бывает только в дописанной строке — пишущиеся помечаем до разбора ссылок.
    for (const s of document.querySelectorAll(`${D.SEL.rowLive}, ${HV_STREAM}`)) { const r = s.closest(HV_ROW); if (r) hvRowLive.add(r); }
    hvHarvestWait.clear(); // обход всей ленты — ждущие заново из него
    return hvHarvestRun(document.querySelectorAll(HV_HARVEST));
  }
  // Разбор узлов-ссылок → сколько файлов в колонку (плитки рисует кадр — шаг hvTiles, повтор по таймеру — сам).
  function hvHarvestRun(nodes) {
    let again = false;
    const rowOk = new Map(); // строка → можно ли брать (не сообщение человека, допечатана) — один раз за проход
    const files = new Map(), live = new Set();
    for (const n of nodes) {
      hvHarvestWait.delete(n);
      const key = `${n.getAttribute('href') || ''}|${n.getAttribute('title') || ''}|${n.getAttribute('download') || ''}|${n.textContent.length < 300 ? n.textContent : ''}`;
      const was = hvHarvested.get(n);
      if (was?.done && was.key === key) continue;
      const row = n.isConnected && n.closest(HV_ROW);
      if (!row) continue; // ждал повтора и ушёл из ленты (виртуальная лента, другой чат)
      if (!rowOk.has(row)) {
        const streaming = hvRowBusy(row);
        // Брать — всё, кроме сообщения человека: карточка файла (SendUserFile) бывает в строке инструмента, а не текста
        // ответа (data-perf-row не обязательно «assistant…»), и строка без признаков ответа её прятала.
        const human = row.getAttribute('data-perf-row') === 'human' || row.matches('.epitaxy-user-turn') || !!row.querySelector('.epitaxy-user-turn, [data-testid="user-message"]');
        rowOk.set(row, streaming ? null : !human);
      }
      const ok = rowOk.get(row);
      // Пишется — разберём, когда допишется (узел не запоминаем). Конец записи — смена data-perf-row-streaming, её mo не
      // видит (attributeFilter): пока есть недописанная строка, через секунду смотрим снова (раньше ждали чужой перемены
      // страницы — вставленные плитки появлялись через 10 с).
      if (ok === null) { again = true; hvHarvestWait.add(n); continue; }
      const done = () => hvHarvested.set(n, { key, done: true });
      if (!ok || n.closest('.epitaxy-user-turn, pre') || !(n.matches('[data-cds="CardLink"]') || n.closest('[data-cds="Prose"]'))) { done(); continue; }
      // r17: все файлы чата, не только HTML — кандидат: имя с расширением (ссылка на сайт hvFind вернёт как web — мимо).
      if (!n.matches('[data-testid="file-ref-link"]') && !/\.[a-z0-9]{1,8}\b/i.test(`${n.getAttribute('href') || ''} ${n.getAttribute('title') || ''} ${n.getAttribute('download') || ''} ${n.textContent.slice(0, 300)}`)) { done(); continue; }
      const cl = n.tagName === 'A' && n.dataset.cds === 'CardLink' && n.hasAttribute('download') ? n : null;
      // Облачная карточка любого типа (.md, .zip…): hvFind открывает копией только текст, PDF и HTML — плитка всё равно
      // нужна, открывается копией (hvOpen → hvCopyOpen) и обычным меню файла.
      const f = hvFind(n, false) || (cl ? { node: n, kind: 'file', name: cl.getAttribute('download'), raw: cl.getAttribute('download'), path: '', url: '', dl: cl.href, dlName: cl.getAttribute('download') } : null);
      if (f && cl) f.size = /(\d[\d\s.,]*\s?(?:байт|[КМГ]Б|bytes?|[KMG]B|B))\s*$/i.exec(cl.textContent.trim())?.[1].replace(/\s+/g, ' ') || '';
      // Ссылка разбирается по своим атрибутам — null у неё итог; карточке без ссылки, file-ref-link и code путь даёт мостик.
      if (!f && n.matches('a[href]')) { done(); continue; }
      const path = (f?.path || f?.url || '').split(/[?#]/)[0];
      if (!f?.url && !(f?.dl && cl)) {
        // Пути нет (мостик fiber.js не готов, папка сессии ещё не известна) — не итог: ещё раз позже.
        const tries = (was?.key === key ? was.tries || 0 : 0) + 1;
        hvHarvested.set(n, { key, tries, done: tries >= HV_HARVEST_TRIES });
        if (tries < HV_HARVEST_TRIES) { again = true; hvHarvestWait.add(n); }
        continue;
      }
      done();
      // Картинки — пачкой (hvTileImgs), не по одной.
      const tk = hvTileKey(f);
      if (f.kind !== 'file' || !tk || HV_IMG.test(path || f.dlName || '')) continue;
      files.set(tk, f); // несколько версий в одном проходе — адрес последней
      if (hvRowLive.has(row)) live.add(tk);
    }
    for (const [tk, f] of files) hvTileAdd(f, false, live.has(tk));
    if (again) hvHarvestSoon();
    return files.size;
  }
  Object.defineProperties(D.hv, Object.getOwnPropertyDescriptors({
     hvTileList, hvTileAdd, hvTileHarvest, hvLs, hvTileSave, hvTileOff, hvTileTitle, hvTileGroups, hvTileNum,
     hvTileState, hvTileCheckAll, hvTileKey, hvImgFree, hvImgGet, hvTileMove,
  }));
})();
