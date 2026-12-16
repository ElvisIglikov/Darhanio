// feat/themes.js — темы, области, оформление вкладки.
// Пила (tools/pila) из content.js: «18. Темы». Часть 1 из 2: порядок действий при загрузке (п. 2.3).
//
// Разделы: 18. Темы.
// Стили: css/23-themes.css, css/27-themes.css, css/31-themes.css, css/33-themes.css, css/41-themes.css,
//   css/57-themes.css, css/61-themes.css.
// Опоры: D.KEYS, D.SEL, D.html, D.qsAll, D.sidePane, D.signal, D.t,
//   feat/dock.js (D.dock.paneBox, D.dock.drop, D.dock.DROP_KEY +2),
//   feat/limits.js (D.limits.WM_TEXT_KEY, D.limits.WM_CUSTOM_KEY, D.limits.WM_FONT_KEY +2),
//   core/loop.js (D.loop.schedule, D.loop.ro), core/store-2.js (D.store.lookGet),
//   feat/themes-2.js (D.themes.applyTheme), feat/themes-menu.js (D.svoy.mainThemeMenu),
//   feat/context.js (D.context.sessionId), kit/toast.js (D.ui.toast), feat/uizoom.js (D.uizoom.asideW),
//   core/store.js (D.store.LOOK_PANELS).
// Зовут: feat/themes-2.js ×21, feat/themes-cveta.js ×21, feat/themes-svoy.js ×9, feat/themes-first.js ×8,
//   feat/themes-menu.js ×7, feat/glass.js ×5, core/store-2.js ×3, feat/limits.js ×1, feat/viewer-5.js ×1.
// Отдаёт D.themes: THEME_KEY, THEMES, isGrad, themeSwatch, MATCH_KEY, DEFAULT_THEME, themeId, theme, preview, AREAS,
//   AREA_COLORS, DEFAULT_AREAS, areaKey, areaColor, areaShown, areaSrc, areaPair, tunnelSync, leftPanel, CUSTOM_KEY,
//   CUSTOM_ACTIVE, VIEWER_LOOK_KEY, LOOK_THEME, LOOK_KEYS, lookDrop, baseTheme, areaBase, CHAT_THEMES_KEY, CHAT_MAX,
//   chatOwn, chatTheme, setChatTheme, chatDropCustom, chatAny, extWatch, extEdit, EXT_KEEP, extCached.
// Пишет в чужое: D.dock.drop, D.dock.lowH.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - набор тем выбран 03.12 из тестовых; цвет кружка в меню светлее и насыщеннее фона, чтобы темы различались.
//   - фон панелей темнее чата во всех темах; тема включает
//     светлый или тёмный режим claude.ai (data-mode, applyTheme).
//   - порядок тем: «Океан» — сразу после Claude; переименование — только name, id прежние.
// Камни:
//   - id тем не менять: выбор лежит в localStorage и в своих темах человека.
//   - туннели (CSS 34): края темнее, центр светлее; рваный переход вверху правой панели у «Океана» уже был
//     — проверять все туннели.
//   - ключ, входящий в тему, класть в оба списка: в опись (theme: true, core/store.js) и в LOOK_THEME ниже — главный
//     пока LOOK_THEME («Сохранить тему», обмен темами, «Применить ко всем вкладкам»); из описи — задача Р3.7.
//   - для проверок, не мёртвое: D.themes.CHAT_THEMES_KEY и CHAT_MAX — их читает только юнит; модули не читают — не
//     убирать.
// Проверка: tools/test/zones/temy/; подробно — docs/resheniya/temy.md.
(() => {
  const D = globalThis.Darhanio;
  const { html, sidePane, signal } = D;

  /* ───────────── 18. Темы ─────────────
     Темы: Исходная (как есть у claude.ai), Чёрная, Графит, Кофейная (убрана WF1 09.12),
     цветные (Зелёная, Синяя, Фиолетовая, Красная — со скриншотов прошлого проекта человека; Графит, Кофейная, Пурпурная,
     Ягодная — человек выбрал из тестовых 03.12.2026), Светлая. Цвет левого меню — «Панели ›» (html[data-eo-left], CSS 28).
     Цветные только подменяют переменные цветов
     claude.ai (CSS, раздел 34) и включают его тёмный режим, светлая — его светлый (data-mode, applyTheme). */
  const THEME_KEY = 'darhanio.theme';
  // color — цвет кружка в меню: светлее и насыщеннее фона темы, чтобы темы различались.
  const THEMES = [
    // имя — «Исходная» (вид самого claude.ai), не «Claude»: чужой знак в именах своих тем не пишем. id прежний.
    { id: 'claude', get name() { return D.t('Исходная', 'Original'); }, color: '#4a4a4a' },
    // «Океан» — сразу после Claude, «Тёмный графит» — сразу после «Чёрной» (с r6-fony — в самом низу),
    // «Графит» назван «Какао». id прежние: выбор лежит в localStorage и своих темах. Туннели (CSS раздел 34) —
    // Океан, Тёмный графит, Полночь; их id не переименовывать.
    // WF1 09.12 (п. 6 человека): «Полночь» — третьей, сразу за «Океаном»; «Кофейная» (coffee) и «Стекло» (glass) убраны —
    // их id читает THEME_OLD ниже.
    { id: 't-ocean', get name() { return D.t('Океан', 'Ocean'); }, color: '#1d6f8a' },
    { id: 't-midnight', get name() { return D.t('Полночь', 'Midnight'); }, color: '#27376b' },
    { id: 'black', get name() { return D.t('Чёрная', 'Black'); }, color: '#1c1f24' },
    { id: 'graphite', get name() { return D.t('Какао', 'Cocoa'); }, color: '#58524b' },
    { id: 'green', get name() { return D.t('Зелёная', 'Green'); }, color: '#2e6b50' },
    { id: 'blue', get name() { return D.t('Синяя', 'Blue'); }, color: '#2c4c96' },
    { id: 'violet', get name() { return D.t('Фиолетовая', 'Violet'); }, color: '#4e3597' },
    { id: 'purple', get name() { return D.t('Пурпурная', 'Purple'); }, color: '#6f3582' },
    { id: 'berry', get name() { return D.t('Ягодная', 'Berry'); }, color: '#7b3265' },
    { id: 'red', get name() { return D.t('Красная', 'Red'); }, color: '#822b45' },
    { id: 'light', get name() { return D.t('Светлая', 'Light'); }, color: '#ffffff' },
    /* десять градиентных — туннель, как у Океана и Полночи (CSS раздел 34,
       html[data-eo-theme^="t-"]): тёмные края, светлый центр со свечением сверху. id — «t-…» (по префиксу туннель и
       правила Океана), не переименовывать: выбор лежит в хранилище и своих темах. */
    { id: 't-sunset', get name() { return D.t('Закат', 'Sunset'); }, color: '#a8553f' },
    { id: 't-dusk', get name() { return D.t('Сумерки', 'Dusk'); }, color: '#5b4a9e' },
    { id: 't-amethyst', get name() { return D.t('Аметист', 'Amethyst'); }, color: '#6c3fb0' },
    { id: 't-sakura', get name() { return D.t('Сакура', 'Sakura'); }, color: '#a54a80' },
    { id: 't-amber', get name() { return D.t('Янтарь', 'Amber'); }, color: '#9c7224' },
    { id: 't-emerald', get name() { return D.t('Изумруд', 'Emerald'); }, color: '#17805e' },
    { id: 't-aurora', get name() { return D.t('Аврора', 'Aurora'); }, color: '#2a7d78' },
    { id: 't-arctic', get name() { return D.t('Арктика', 'Arctic'); }, color: '#4d7894' },
    { id: 't-neon', get name() { return D.t('Неон', 'Neon'); }, color: '#8a2f9e' },
    { id: 't-copper', get name() { return D.t('Медь', 'Copper'); }, color: '#9a5d36' },
    // r6-fony — последним в «Градиентах».
    { id: 't-graphite', get name() { return D.t('Тёмный графит', 'Dark graphite'); }, color: '#3d4047' },
  ];
  /* «Цвета» — подменю «Градиенты» и «Однотонные» (r6-fony 10.12: «Живые фоны» выпилены, «Градиентные» →
     «Градиенты»). Градиенты — темы-туннели (id «t-…»), однотонные — остальные; порядок в подменю — порядок THEMES
     (Океан, Полночь первыми — п. 6 WF1 09.12; «Тёмный графит» последним — r6-fony). Кружок
     градиентной — её свечение над основой (themeSwatch), однотонной — цвет color. */
  const isGrad = (id) => String(id || '').startsWith('t-');
  const themeSwatch = (t) => (isGrad(t?.id) ? `var(--eo-sw-${t.id})` : t?.color || '#888'); // кружки — css/00-tokens.css
  const MATCH_KEY = 'darhanio.match';
  if (localStorage.getItem(THEME_KEY) === 'gray') { localStorage.setItem(THEME_KEY, 'claude'); localStorage.setItem(MATCH_KEY, '1'); }
  /* 0.6.92: тема по умолчанию — Синяя, а у областей по
     умолчанию — его вид со снимка 00:12: панели слева и справа и поле ввода — самый тёмный тон, чат — средний. Только
     тема Claude (выбрана в «Цвета») оставляет области как у claude.ai.
     П-новые-02:
     на снимке — «Аврора» (левая панель #040c12, выбранный чат с мятным акцентом, центр сине-бирюзовый), по умолчанию —
     она. Сверка снимка с темами — plans/shots/noch-temy/tema-umolch. */
  const DEFAULT_THEME = 't-aurora';
  /* WF1 09.12 (п. 6 человека): убранные темы — заменой при каждом чтении id (выбор вкладки, база «Моих тем», тема из блока
     кода), хранилище не переписываем: старая копия скрипта в соседней вкладке ещё знает эти id. «Кофейная» → «Какао»
     (ближайший тон); «Стекло» → тема по умолчанию. Без замены theme() отдал бы DEFAULT_THEME и «Кофейной» — тема по умолчанию. */
  const THEME_OLD = { coffee: 'graphite', glass: DEFAULT_THEME };
  const themeId = (t) => (Object.hasOwn(THEME_OLD, t) ? THEME_OLD[t] : t);
  const known = (t) => THEMES.some((x) => x.id === t);
  const baseTheme = () => { const t = themeId(D.store.lookGet(THEME_KEY)); return known(t) ? t : DEFAULT_THEME; };
  /* круг 4 (ревью круга 3: Astra блокеры 1–2, важно 1–2; Claude «нужно» 2): «Мои темы» и карта тем чатов — по
     одному хранилищу, chrome.storage.local; два хранилища (localStorage и chrome.storage) давали гонки двух окон, каждый
     круг ревью находил новую. Правка — только extEdit: под замком Web Locks (он общий для всех вкладок claude.ai) свежее
     чтение → правка → запись; правки двух окон идут по очереди, удалённое не возвращается. В памяти — только значение из
     storage.onChanged или своей подтверждённой записи. localStorage — копия для первого кадра следующей загрузки
     (extCached), правки её не читают. Нет chrome.storage (старая копия скрипта после автообновления) — правка не
     применена, вызывающий даёт плашку «не сохранено». */
  const extArea = () => { try { return chrome.storage?.local || null; } catch { return null; } };
  /* Круг 5 (ревью Astra круга 4, блокер 1): имя замка — из ключа, здесь и только здесь: перенос и правка одного ключа шли
     под разными именами и вклинивались друг в друга. Важно 1: без Web Locks правку не делаем — отказ, плашка «не
     сохранено». Web Locks в Chrome (с 69) есть на любой https-странице; своя очередь вкладки другие вкладки не остановит, а
     сверка после записи потерянное не вернёт. async — нет API или исключение при вызове тоже уходят в .catch правки. */
  const extLock = async (key, f) => navigator.locks.request(`darhanio-lock:${key}`, f);
  /* Метка переноса в chrome.storage: перенос копии старой версии сделан, копия в localStorage — дальше только для первого
     кадра. Без метки первая правка (или загрузка) под замком ключа объединяет chrome.storage с копией (extMerge). */
  const extMoved = (key) => `${key}.moved`;
  /* Блокер 3: старая версия писала в оба хранилища, запись chrome могла отказать — тема оставалась только в копии.
     Объединение: свежая запись chrome + из копии то, чего в chrome нет (список — по id, карта — по ключу).
     Круг 6 (ревью Astra круга 5, блокер 1): вид значения — по ключу («Мои темы» — список, карта чатов — объект); копия
     не того вида (`{}` вместо списка, `[]` вместо карты) или не читается — в переносе не участвует, запись chrome как есть.
     Важно 3: объединённая карта — под тот же предел CHAT_MAX, что и правка (chatCap). */
  const extIsMap = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const extMerge = (key, v, old) => {
    if (key === CUSTOM_KEY) {
      if (!Array.isArray(old)) return v;
      const a = Array.isArray(v) ? v : [];
      return [...a, ...old.filter((x) => x?.id && !a.some((y) => y?.id === x.id))];
    }
    if (key !== CHAT_THEMES_KEY || !extIsMap(old)) return v;
    const m = chatCap(chatParse({ ...old, ...(extIsMap(v) ? v : {}) }));
    return Object.keys(m).length ? { ...m } : null;
  };
  const extLocal = (f) => { try { return f(localStorage); } catch { return null; } }; // копия и пометки; закрыт или полон — null
  const extCached = (key) => extLocal((ls) => JSON.parse(ls.getItem(key) || 'null'));
  const extKeys = new Map(); // ключ → { raw: JSON значения в памяти, take(v, own) }
  let extHeard = false;
  /* Следить за ключом: take(v, own) — новое значение (own — своя запись: открытое меню вызывающий перестроит сам).
     Загрузка — из chrome.storage; событие пришло раньше ответа — ответ устаревший, не берём (gen). Ключа в chrome.storage
     нет, а копия в localStorage есть (запись до круга 4) — переносим её под замком. → Promise загрузки.
     Круг 5: перенос — по метке extMoved, копию старой версии (old) берём при запуске, пока её не переписала take. */
  const extWatch = (key, take) => {
    const k = { gen: 0, raw: JSON.stringify(extCached(key)), old: extCached(key) };
    // Круг 6 (важно 2): перенос отказал — прочитанное только в вид: копию не переписываем, метку не ставим.
    // Круг 7 (ревью Astra круга 6, важно 1): отпечаток в памяти (raw) — показанного, иначе удаление ключа другим окном
    // («null», как у пустой копии) событием не отличалось бы от прежнего и чат оставался бы в теме до перезагрузки.
    k.show = (v) => { k.raw = JSON.stringify(v ?? null); take(v ?? null, false); };
    k.take = (v, own = false) => {
      k.gen++;
      const raw = JSON.stringify(v ?? null);
      if (raw === k.raw) return;
      k.raw = raw;
      extLocal((ls) => (v == null ? ls.removeItem(key) : ls.setItem(key, raw))); // копия не записалась — не беда
      take(v ?? null, own);
    };
    extKeys.set(key, k);
    const st = extArea();
    if (!st) return Promise.resolve();
    if (!extHeard) {
      extHeard = true;
      try { chrome.storage.onChanged.addListener((ch, area) => { if (area !== 'local' || D.signal?.aborted) return; for (const [x, w] of extKeys) if (x in ch) w.take(ch[x].newValue); }); } catch {}
    }
    const g = k.gen;
    let got;
    try { got = st.get([key, extMoved(key)]); } catch { return Promise.resolve(); } // важно 3: контекст расширения закрыт — первый кадр из копии
    return got.then((r) => {
      if (k.gen !== g) return;
      // Важно 2: нет Web Locks или метка не легла — показываем прочитанное (chrome и копия), если событий не было.
      if (r?.[extMoved(key)] !== true) return extEdit(key, (v) => v).then((ok) => { if (!ok && k.gen === g) k.show(extMerge(key, r?.[key] ?? null, k.old)); });
      k.take(r?.[key]);
    }, () => {});
  };
  /* Правка ключа под его замком: fn(свежее значение, все прочитанные) → новое (null — удалить ключ; EXT_KEEP — ничего не
     писать: правку под замком отменили по свежему значению). also — ещё ключи прочитать тем же разом. Ключ ещё не
     перенесён — основа с копией старой версии (extMerge) и метка тем же разом.
     → Promise<boolean>: true — записано и в памяти (или EXT_KEEP); false — нет (правка не применена). */
  const EXT_KEEP = Symbol('keep');
  const extEdit = (key, fn, also = []) => extLock(key, async () => {
    const st = extArea();
    if (!st) return false;
    try {
      const ks = [key, ...also];
      const r = (await st.get([...ks, ...ks.map(extMoved)])) || {};
      const all = Object.fromEntries(ks.map((x) => [x, r[extMoved(x)] === true ? r[x] ?? null : extMerge(x, r[x] ?? null, extKeys.has(x) ? extKeys.get(x).old : extCached(x))]));
      const v = fn(all[key], all) ?? null;
      // Круг 9 (ревью Astra круга 8, важно 1): правку отменили по свежему значению — оно же в память окна (событие о нём
      // могло ещё не дойти, а меню строится из памяти); ключ без метки переноса — значение объединённое, его не берём.
      if (v === EXT_KEEP) { if (r[extMoved(key)] === true) extKeys.get(key)?.take(r[key]); return true; }
      const mark = r[extMoved(key)] === true ? {} : { [extMoved(key)]: true };
      if (v != null) await st.set({ [key]: v, ...mark });
      else { await st.remove(key); if (mark[extMoved(key)]) await st.set(mark); }
      extKeys.get(key)?.take(v, true);
      return true;
    } catch (e) { console.error(`Darhanio: не сохранилось — ${key}`, e); return false; }
  }).catch(() => false);
  /* своя
     тема чата — поверх темы вкладки (baseTheme). Карта darhanio.theme.chats (chrome.storage.local, правки — extEdit под
     замком ключа) — { <session_…>: { t, at, a?, c? } }: t — основа, a — тона областей (только если их выбрали для
     чата или надели «Мою тему» для чата), c — id «Моей темы» (галочка в «Мои темы»). Одна на все вкладки и окна; нет
     записи — чат в общей теме. Чатов не больше CHAT_MAX: при записи самые старые по at — вон, удалённые чаты не копятся.
     theme() зовут на каждом проходе кадра — карта разобрана в памяти (chatMapC), разбор — только при новом значении.
     Круг 2 (ревью Astra): запись с нестроковым t или at не числом — вон при разборе, иначе themeId и сортировка
     вытеснения падали на объекте и тема не применялась вовсе. */
  const CHAT_THEMES_KEY = 'darhanio.theme.chats';
  const CHAT_DROP = 'darhanio.theme.chats.drop'; // '1' — очистка id удалённых «Моих тем» не записалась, повторить
  const CHAT_MAX = 200;
  const chatClean = (e) => {
    if (!e || typeof e !== 'object' || typeof e.t !== 'string' || !Number.isFinite(e.at)) return null;
    const o = { t: e.t, at: e.at };
    if (e.a && typeof e.a === 'object') o.a = Object.fromEntries(AREAS.map(({ id }) => [id, AREA_COLORS.some((x) => x.id === e.a[id]) ? e.a[id] : 'default']));
    if (typeof e.c === 'string') o.c = e.c;
    return o;
  };
  const chatParse = (m) => {
    const o = Object.create(null);
    if (m && typeof m === 'object' && !Array.isArray(m)) for (const [k, e] of Object.entries(m)) { const x = chatClean(e); if (x) o[k] = x; }
    return o;
  };
  // Не больше CHAT_MAX чатов: самые старые по at — вон (при равном at — раньше по порядку). Правит m, → m.
  const chatCap = (m) => {
    const ks = Object.keys(m);
    if (ks.length > CHAT_MAX) ks.sort((a, b) => m[a].at - m[b].at).slice(0, ks.length - CHAT_MAX).forEach((k) => delete m[k]);
    return m;
  };
  // Первый кадр — копия; дальше — chrome.storage (chatLoad). Разбор копии — при первом чтении: AREAS объявлены ниже (TDZ).
  let chatMapC = null;
  const chatMap = () => (chatMapC ??= chatParse(extCached(CHAT_THEMES_KEY)));
  // Карту сменили (другое окно или своя запись) — тема страницы и галочки открытого меню заново.
  const chatLoad = extWatch(CHAT_THEMES_KEY, (v) => {
    chatMapC = chatParse(v);
    D.themes?.applyTheme?.(); D.svoy?.mainThemeMenu?.()?.eoRefresh?.(); D.loop?.schedule();
  });
  // Запись своей темы чата (известная основа) или null — чат в общей теме.
  const chatOwn = (sid = D.context.sessionId()) => { const e = sid ? chatMap()[sid] : null; return e && known(themeId(e.t)) ? e : null; };
  const chatTheme = (sid) => { const e = chatOwn(sid); return e ? themeId(e.t) : null; };
  const chatAny = () => Object.keys(chatMap()).length > 0;
  /* id — тема чата, null — «Как у всех» (запись чата убрать). more.a — тона областей чата (нет в more — прежние), more.c —
     «Моя тема» (нет — галочки в «Мои темы» у чата нет; c, которого уже нет в свежем списке «Моих тем», не пишем — его
     удалили в другом окне, ревью Astra круга 3, важно 1). more.area — { область: тон }: только эта область поверх свежей
     записи; основа и прочие тона — из карты, id и тона вкладки — только если в карте их нет (ревью Astra круга 4, блокер 5:
     правка левой панели в одном окне откатывала правую, сделанную в другом). → Promise<true>, если записалось; нет — тема
     прежняя и плашка.
     Круг 6 (ревью Astra круга 5, блокер 2): прочие тона при more.area — свежие тона записи чата, нет их — тона вкладки,
     снятые в момент вызова (under), а не под замком: пока ждали замка, вкладка могла уйти в другой чат.
     Блокер 3: more.mark — ct «Моей темы» (сохранение образца): только id образца (c) поверх свежей записи, если основа и
     тона записи те же, что в образце; иначе запись не трогаем → Promise<'list'> (образец только в «Мои темы»).
     Круг 7 (ревью Astra круга 6): тона вкладки (under) — только для сравнения, у записи меняется одно c (блокер 2: тона
     одной вкладки в общей карте отнимали у других окон чата наследование); не совпало — правка без записи (EXT_KEEP,
     важно 3); образца уже нет в свежем списке (удалили в другом окне) — Promise<'gone'>, а не 'list' (важно 4).
     Круг 10 (ревью Astra круга 9): поколение выбора чата — at записи: каждая правка выбора (тема, «Моя тема», тон) даёт at
     больше прежнего (atNext), и в одну миллисекунду тоже. more.was — { at, c } записи с нажатия (c — уже без того, что
     сняла сама операция): выбор с тех пор меняли в любом окне (встроенная, другая «Моя тема» тех же цветов) — 'list'.
     Круг 11:
     more.tones — тона вкладки с нажатия; новая запись чата (её не было) берёт их, а не наследует тона вкладки — иначе
     правка тонов «Для всех» в другом чате перекрашивала бы и этот. more.keep — запись уже есть: не трогать. */
  const atNext = (e) => Math.max(Date.now(), (e?.at ?? 0) + 1);
  const setChatTheme = (id, sid = D.context.sessionId(), more = {}) => {
    if (!sid) return Promise.resolve(false);
    const tone = (x) => (AREA_COLORS.some((y) => y.id === x) ? x : 'default');
    const under = more.area || more.mark ? Object.fromEntries(AREAS.map((x) => [x.id, areaBase(x.id)])) : null;
    let res = null; // 'list' | 'gone' — правку под замком отменили (more.mark)
    return extEdit(CHAT_THEMES_KEY, (raw, all) => {
      const m = chatParse(raw);
      const list = all[CUSTOM_KEY];
      const e = m[sid] && known(themeId(m[sid].t)) ? m[sid] : null;
      if (more.mark) {
        const ct = more.mark, a = e?.a || under;
        if (!Array.isArray(list) || !list.some((x) => x?.id === ct.id)) res = 'gone';
        else if (!e || themeId(e.t) !== themeId(ct.base) || AREAS.some(({ id: x }) => a[x] !== tone(ct.areas?.[x])) || (more.was && (e.at !== more.was.at || (e.c ?? null) !== more.was.c))) res = 'list';
        if (res) return EXT_KEEP;
        m[sid] = { ...e, c: ct.id };
      } else if (id) {
        if (more.keep && e) return EXT_KEEP; // «Для этого чата» без своей записи — а запись за это время уже завели
        const a = more.area ? { ...(e?.a || under), ...more.area } : 'a' in more ? more.a : m[sid] ? m[sid].a : more.tones;
        const c = more.c && (!Array.isArray(list) || list.some((x) => x?.id === more.c)) ? more.c : null;
        m[sid] = { t: more.area && e ? e.t : id, at: atNext(m[sid]), ...(a ? { a } : {}), ...(c ? { c } : {}) };
      } else delete m[sid];
      chatCap(m);
      return Object.keys(m).length ? { ...m } : null;
    }, [CUSTOM_KEY]).then((ok) => {
      if (!ok) D.ui?.toast?.(D.t('Тема чата не сохранилась', 'Chat theme not saved'), 3200);
      return ok && res ? res : ok;
    });
  };
  /* Круг 3 (ревью Astra, важно 2): «Мою тему» удалили или заменили тем же именем — её id (c) снимаем во всех записях
     чатов; основа, тона и at прежние, цвет чатов не меняется. ids = null — снять все c, которых нет в свежем списке.
     Круг 4 (важно 2): отказ не глотаем — пометка CHAT_DROP, при следующей загрузке (chatSweep) — ещё раз. → Promise<boolean>. */
  // seen — Set: сюда чаты, у которых эта очистка сняла id (круг 10, важно 2: «сняла сама операция» — только они).
  const chatDropCustom = (ids, seen = null) => {
    if (Array.isArray(ids) && !ids.length) return Promise.resolve(true);
    return extEdit(CHAT_THEMES_KEY, (raw, all) => {
      const list = all[CUSTOM_KEY];
      const gone = (c) => (ids ? ids.includes(c) : Array.isArray(list) && !list.some((x) => x?.id === c));
      const m = chatParse(raw);
      for (const [k, e] of Object.entries(m)) if (e.c && gone(e.c)) { const r = { ...e }; delete r.c; m[k] = r; seen?.add(k); }
      return Object.keys(m).length ? { ...m } : null;
    }, [CUSTOM_KEY]).then((ok) => {
      extLocal((ls) => (!ok ? ls.setItem(CHAT_DROP, '1') : ids ? null : ls.removeItem(CHAT_DROP)));
      return ok;
    });
  };
  // Прошлая очистка не записалась — снимаем в карте все id, которых нет в «Моих темах».
  const chatSweep = () => (extLocal((ls) => ls.getItem(CHAT_DROP)) ? chatDropCustom(null) : null);
  D.KEYS.add('temy', { [CHAT_THEMES_KEY]: { where: 'ext', copy: 'local' }, [CHAT_DROP]: { where: 'local' },
    [extMoved(CHAT_THEMES_KEY)]: { where: 'ext' }, [extMoved('darhanio.custom-themes')]: { where: 'ext' } }); // метки переноса
  /* Примерка в «Выберите тему» (0.8.444; feat/themes-first.js): видна и при следующем кадре applyTheme — поверх
     темы чата и вкладки, но в хранилище и снимок вкладки и чата не входит; пишется только «Готово». */
  let preview = null;
  const theme = () => (preview && known(themeId(preview)) ? themeId(preview) : null) || chatTheme() || baseTheme();
  /* 0.6.85: вместо переключателей «Тёмное слева / справа» и списка «Поле ввода» — четыре области
     (левая панель, чат, правая панель, поле ввода), у каждой один и тот же выбор: «По умолчанию» и четыре тона
     активной темы. В меню (0.6.86): «Панели» → «Левая / Чат / Правая / Ввод» → цвета. Ключи darhanio.color.<область>, на странице —
     html[data-eo-<область>="…"] (content.css раздел 34); нет ключа — «По умолчанию» (как было до 0.6.85). */
  const AREAS = [
    { id: 'left', get name() { return D.t('Левая панель', 'Left panel'); } },
    { id: 'chat', get name() { return D.t('Чат', 'Chat'); } },
    { id: 'right', get name() { return D.t('Правая панель', 'Right panel'); } },
    { id: 'input', get name() { return D.t('Поле ввода', 'Input box'); } },
  ];
  // Цвета — четыре тона, из которых состоит тема. id — как хранятся в localStorage.
  // 0.6.92: «По умолчанию» всегда первым, ниже — по убыванию темноты, и названы по темноте.
  const AREA_COLORS = [
    { id: 'default', get name() { return D.t('По умолчанию', 'Default'); } },
    { id: 'darkest', get name() { return D.t('Самый тёмный', 'Darkest'); } }, // --cds-surface-0, фон панели
    { id: 'dark', get name() { return D.t('Тёмный', 'Dark'); } }, // --cds-surface-1, фон чата
    { id: 'medium', get name() { return D.t('Средний', 'Medium'); } }, // тон пузыря сообщения
    { id: 'light', get name() { return D.t('Светлый', 'Light'); } }, // --cds-surface-popover, поле ввода
  ];
  const DEFAULT_AREAS = { left: 'darkest', chat: 'medium', right: 'darkest', input: 'darkest' };
  const areaKey = (a) => `darhanio.color.${a}`;
  const areaBase = (a) => { const c = D.store.lookGet(areaKey(a)); return AREA_COLORS.some((x) => x.id === c) ? c : 'default'; };
  // у чата свои тона областей (запись карты, a) — они, иначе тона вкладки (areaBase).
  const areaColor = (a) => { const own = chatOwn()?.a; return own ? own[a] : areaBase(a); };
  /* левая панель — всегда тон правой. Красит её тон «Правой» (areaSrc), «Левая» в меню показывает
     и пишет его же (areaPair — обе области, feat/themes-cveta.js). Старый свой тон «Левой» (выбор, своя тема, запись чата)
     в хранилище остаётся, но панель им больше не красится. */
  const areaSrc = (a) => (a === 'left' ? 'right' : a);
  const areaPair = (a) => (a === 'left' || a === 'right' ? ['left', 'right'] : [a]);
  // Какой тон области на самом деле на странице: «По умолчанию» — тон из DEFAULT_AREAS (у темы Claude — как у claude.ai).
  const areaShown = (a) => { a = areaSrc(a); const c = areaColor(a); return c !== 'default' || theme() === 'claude' ? c : DEFAULT_AREAS[a]; };
  /* у тем «туннель» свет в центре — одна картина, закреплённая за окном (CSS, раздел 34, background-attachment:
     fixed); ей нужны левый край и ширина колонки чата в координатах окна. Правая панель прижата к правому краю окна,
     её ширина — --eo-w (раздел 1). */
  let tunGeo = '';
  /* круг 2: между колонкой чата и правой панелью claude.ai рисует свою непрозрачную линию 1 px (x=840 при
     ширине 1440) поверх картины центра — правая кромка, положенная под неё, не видна. Ищем линию в стопке элементов у
     левого края панели: длинный узкий элемент или рамка широкого. Правая кромка — первый пиксель левее линии, зеркально
     левой (линия меню — в его рамке, кромка — сразу за ней). Элементом не нашли (тень, псевдоэлемент) — считаем линию
     в 1 px сразу левее панели, как на снимках 06.12 (r1-polnoch-1440: x=840 при панели с 841). */
  function tunLine(x, pr, pane) {
    /* WF1 09.12 (п. 7, «одна линия»): рамку слота правой колонки в Океане и Полночи прячем (css/31-themes.css) — тогда
       туннель заходит на её пиксель, и кромка ложится на место рамки. Иначе между кромкой и панелью оставался столбик
       тона основы (--eo-tun-c2) — вторая линия. Слот берём от самой панели, не из стопки ниже: точку x − 0,5 Chrome
       округляет до x, первой в стопке встаёт панель с фоном fixed, и цикл обрывается раньше слота (снимок linia-posle3).
       Видимую рамку (свой тон «Чата» — туннеля нет) не трогаем: кромка — левее, как раньше; — «Тёмный графит» как все. */
    // рамка теперь и у плитки в слоте (.tiles-shell, на 1 px левее слота) — смотрим обе.
    const slot = pane?.closest(D.SEL.tileSlot);
    for (const el of [slot, slot && pane.closest(D.SEL.tileShell)]) {
      const scs = el && getComputedStyle(el), sbl = scs ? parseFloat(scs.borderLeftWidth) || 0 : 0;
      if (!sbl || scs.borderLeftColor !== 'rgba(0, 0, 0, 0)') continue;
      const l = el.getBoundingClientRect().left;
      if (Math.abs(l + sbl - x) <= 1) return Math.round(l + sbl);
    }
    const y = (Math.max(pr.top, 0) + Math.min(pr.bottom, innerHeight)) / 2;
    for (const e of document.elementsFromPoint(x - 0.5, y)) {
      const cs = getComputedStyle(e);
      const r = e.getBoundingClientRect();
      if (r.width <= 4 && r.height >= pr.height / 2) return Math.floor(r.left);
      const br = parseFloat(cs.borderRightWidth) || 0, bl = parseFloat(cs.borderLeftWidth) || 0;
      if (br && Math.abs(r.right - x) <= 1) return Math.round(r.right - br);
      if (bl && r.left <= x - 0.5 && r.left + bl >= x - 0.5) return Math.floor(r.left);
      if (cs.backgroundAttachment.includes('fixed')) break;
    }
    return x - 1;
  }
  /* во вкладке Chrome левая панель была родного бледного фона
     claude.ai, а пункт «Левая» (CSS 28) её не менял. Цвет темы ложился только на открытый aside.dframe-sidebar, а панель
     бывает и другой: (1) меню свёрнуто (окно уже ~1044 css px или свернул человек) — видна выезжающая панель
     #frame-peek-popover внутри полосы 32 px (замер стенда: у неё свой фон claude.ai rgb(40, 52, 79) в Синей вместо самого
     тёмного; у открытой панели она прозрачная, фон — у aside);
     (2) сборка claude.ai без класса dframe-sidebar (перестройка). Метка data-eo-lp — на ту панель, что видна:
     открытый aside; при свёрнутом — его выезжающая панель (метим и спрятанную: выедет уже в цвете); нет класса — по роли и
     месту (D.SEL.leftPanelGeo: aside, nav, role=navigation, data-testid=sidebar): у левого края окна, во всю высоту,
     160–480 px при любой ширине окна, видимая (не inert, не visibility:hidden, не opacity 0 у неё и у предков до body —
     прозрачность не наследуется, не за левым краем), не внутри
     чужого диалога или меню (D.SEL.leftPanelSkip); на неё или её внешнюю обёртку той же ширины (фон может быть на обёртке),
     обёртка шире 480 px или ≥ 90 % окна — уже страница, не панель; от выезжающей панели (D.SEL.leftPanelOver) не
     поднимаемся: у неё свой фон, и наложение на чат видно по ней. Скрытую шторку без класса не метим (ревью Astra
     R-cl-levaya-cvet). Саму свёрнутую полосу не метим: она прозрачная (раздел 35). Поиск по месту — не чаще раза в 1 с,
     и пустой тоже, но скрытых кандидатов нужного размера (lpHid: закрытая шторка, inert) пересматриваем каждый проход —
     открыли через 300 мс, цвет сразу (ревью Astra R-cl-levaya-cvet2); найденную перепроверяем на видимость и обёртку
     каждый проход (обёртку заменили — метка на новую); класс есть — сразу он. Круг 3 (ревью Astra R-cl-levaya-cvet3):
     список кандидатов сменился (D.qsAll — новый список, когда такой узел пришёл или ушёл: панель свернули и развернули
     перерисовкой) — ищем сразу, не через секунду; бывшую найденную и бывших скрытых держим в lpHid и при 0×0
     (display:none — размер не измерить); выехал скрытый кандидат раньше найденной по порядку — тоже поиск сразу.
     Круг 4 (ревью Astra R-cl-levaya-cvet4): шторку (D.SEL.leftPanelPeek) держим в lpHid и впервые встреченную при 0×0
     (закрыта через display:none); за размером найденной и скрытых следит общий D.loop.ro (lpWatch): смена одного display
     в наблюдатель страницы не попадает (фильтр атрибутов без style и class), а размер меняется — будит проход.
     Круг 7 (стенд v7): шторка-лист телефона во всю ширину окна (560 × 800) — тоже панель: ширина шторки до max(480, окно);
     шторка открылась (снят inert), но ещё едет (закрытая — left −4, проход через 19 мс её не принял) — lpArm: проход в
     каждом кадре до 600 мс и после transitionend/animationend самой шторки; снова закрыли (inert) — следующее открытие так же.
     Круг 8 (ревью Astra R-cl-levaya-cvet7): ожидание снимаем и при принятии шторки, и при закрытии display:none (0×0) —
     повторное открытие без inert ждём заново; шторка шире 480 (лист телефона, и без id и aside) — поверх чата (lpOver). */
  let lpEl = null, lpHit = null, lpAt = 0, lpHid = [], lpList = null, lpRoEls = [];
  const LP_MIN = 160, LP_MAX = 480;
  const lpSize = (r, e) => r.width >= LP_MIN && r.height >= innerHeight * 0.6 &&
    r.width <= (e?.matches(D.SEL.leftPanelPeek) ? Math.max(LP_MAX, innerWidth) : LP_MAX);
  function lpOk(e, r = e.getBoundingClientRect()) {
    if (r.left > 12 || r.left < -2 || r.right <= 0 || r.top > 60 || !lpSize(r, e)) return false;
    if (e.closest(D.SEL.leftPanelInert) || e.parentElement?.closest(D.SEL.leftPanelSkip)) return false;
    if (getComputedStyle(e).visibility === 'hidden') return false; // наследуется — своего значения хватает
    for (let p = e; p && p !== document.body; p = p.parentElement) {
      const st = getComputedStyle(p);
      if (st.display === 'none' || parseFloat(st.opacity) === 0) return false;
    }
    return true;
  }
  // Скрытые до найденной (по порядку): нужного размера у левого края, шторка (и при 0×0) или уже известные (known).
  function lpFind(list, known) {
    lpHid = [];
    for (const e of list) {
      const r = e.getBoundingClientRect();
      if (lpOk(e, r)) return e;
      if (known.has(e) || ((r.left <= 12 && lpSize(r, e) || e.matches(D.SEL.leftPanelPeek)) && !e.parentElement?.closest(D.SEL.leftPanelSkip))) lpHid.push(e);
    }
    return null;
  }
  // Следить за размером этих узлов (общий ResizeObserver цикла зовёт проход); ушедшие из списка — снять.
  function lpWatch(els) {
    const ro = D.loop?.ro;
    if (!ro) return;
    for (const e of lpRoEls) if (!els.includes(e)) ro.unobserve(e);
    for (const e of els) if (!lpRoEls.includes(e)) ro.observe(e);
    lpRoEls = els;
  }
  function lpWrap(e) {
    if (e.matches(D.SEL.leftPanelOver)) return e;
    const r = e.getBoundingClientRect();
    for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
      const q = p.getBoundingClientRect();
      if (Math.abs(q.left - r.left) > 2 || Math.abs(q.width - r.width) > 2 || q.width > LP_MAX || q.width >= innerWidth * 0.9) break;
      e = p;
    }
    return e;
  }
  // Панель поверх чата, колонку не сдвигает: выезжающая панель (диалог) или панель внутри свёрнутой полосы (ширина — как nav.js).
  // Меряем по найденному кандидату, если метка на его обёртке: признак шторки — у кандидата.
  function lpOver(e) {
    const h = lpHit && lpHit !== e && e.contains(lpHit) ? lpHit : e;
    if (h.closest(D.SEL.leftPanelOver)) return true;
    // Шторка шире колонки (лист телефона, принят только по max(480, окно) в lpSize) — поверх чата и без id и aside (Astra r7).
    if (h.matches(D.SEL.leftPanelPeek) && h.getBoundingClientRect().width > LP_MAX) return true;
    const rail = h.parentElement?.closest(D.SEL.leftRail);
    return !!rail && D.uizoom.asideW(rail) < 80;
  }
  // Открывшаяся (не inert) шторка нужного размера, которую проход ещё не принял (едет на место, проявляется), — проходы
  // до 600 мс каждый кадр и по концу каждого её перехода; одна шторка — один раз на открытие (lpArmed: шторка → снятие
  // слушателей). Запись снимаем, когда шторку приняли, она ушла из кандидатов или закрылась (inert, display:none — 0×0):
  // следующее открытие ждём так же (Astra r7: принятая и скрытая display:none при показе на −4 оставалась без цвета).
  const lpArmed = new Map();
  const lpDisarm = (e) => { lpArmed.get(e)?.abort(); lpArmed.delete(e); };
  function lpPrune() {
    for (const e of lpArmed.keys()) if (e === lpHit || !e.isConnected || !lpHid.includes(e)) lpDisarm(e);
  }
  function lpArm() {
    lpPrune();
    for (const e of lpHid) {
      if (!e.isConnected || !e.matches(D.SEL.leftPanelPeek)) continue;
      if (e.closest(D.SEL.leftPanelInert) || !lpSize(e.getBoundingClientRect(), e)) { lpDisarm(e); continue; }
      if (lpArmed.has(e)) continue;
      const ac = new AbortController(), until = Date.now() + 600;
      lpArmed.set(e, ac);
      signal.addEventListener('abort', () => ac.abort(), { signal: ac.signal });
      const end = (ev) => { if (ev.target === e) D.loop?.schedule(); };
      for (const type of ['transitionend', 'animationend']) e.addEventListener(type, end, { signal: ac.signal });
      const frame = () => {
        if (ac.signal.aborted || lpHit === e || !lpArmed.has(e) || Date.now() > until) return;
        D.loop?.schedule();
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    }
  }
  function leftPanel() {
    let a = document.querySelector(D.SEL.leftPanel);
    if (a) {
      lpHit = null; lpHid = []; lpList = null; lpAt = 0; // класс вернулся — ссылки поиска по месту не держим
      if (lpRoEls.length) lpWatch([]);
      if (lpArmed.size) lpPrune();
      // Свёрнуто — по ширине, как sidebarRail (nav.js): класс df-hub-rail claude.ai ставит и открытой панели (замер стенда).
      if (a.hasAttribute('data-eo-rail') || D.uizoom.asideW(a) < 80) a = a.querySelector(D.SEL.leftPeek);
    } else {
      const list = D.qsAll(D.SEL.leftPanelGeo);
      const fresh = Date.now() - lpAt < 1000 && list === lpList && !lpHid.some((e) => e.isConnected && lpOk(e));
      if (fresh && lpHit?.isConnected && lpOk(lpHit)) a = lpWrap(lpHit);
      else if (fresh && !lpHit && !lpEl) a = null;
      else {
        lpAt = Date.now();
        lpList = list;
        lpHit = lpFind(list, new Set([lpHit, ...lpHid]));
        lpWatch(lpHit ? [...lpHid, lpHit] : lpHid);
        a = lpHit && lpWrap(lpHit);
      }
      lpArm();
    }
    if (a !== lpEl) { lpEl?.removeAttribute('data-eo-lp'); lpEl = a; a?.setAttribute('data-eo-lp', ''); }
    return a;
  }
  signal.addEventListener('abort', () => lpEl?.removeAttribute('data-eo-lp'));
  /* Выбранный чат слева (Полночь — как тема 6, Океан — как temy-2): фон выбранной строки claude.ai рисует переменной
     --df-selected, класс элемента не знаем — метим (data-eo-sel) элемент строки текущей сессии с этим фоном, CSS красит
     его и рисует полосу акцента. Проба в строке — тоже изменение страницы, поэтому не найдено — повтор не чаще раза в 1 с,
     и не больше TUN_SEL_TRIES раз на строку и тему (проба — пересчёт стилей всей страницы, на чате в 1000 ходов
     110–165 мс; строка без такого фона — тормоз раз в секунду, пока пишется ответ; Аврора — тема по умолчанию). */
  const TUN_SEL_TRIES = 3;
  let tunSelEl = null, tunSelRow = null, tunSelAt = 0, tunSelN = 0, tunSelT = '';
  function tunnelSel() {
    const t = html.dataset.eoTheme;
    const sid = isGrad(t) && t !== 't-graphite' ? D.context.sessionId() : ''; // новые градиентные — как Океан
    const row = sid ? document.querySelector(`${D.SEL.leftPanelAny} [data-row-key="code:${CSS.escape(sid)}"]`) : null;
    if (tunSelEl && (!row || !row.contains(tunSelEl))) { tunSelEl.removeAttribute('data-eo-sel'); tunSelEl = null; }
    if (!row) { tunSelRow = null; return; }
    if (tunSelEl || (tunSelRow === row && tunSelT === t && (Date.now() - tunSelAt < 1000 || tunSelN >= TUN_SEL_TRIES))) return;
    if (tunSelRow !== row || tunSelT !== t) tunSelN = 0;
    tunSelRow = row; tunSelAt = Date.now(); tunSelT = t; tunSelN += 1;
    const probe = document.createElement('div');
    probe.style.cssText = 'position:absolute;width:0;height:0;background:var(--df-selected)';
    row.append(probe);
    const want = getComputedStyle(probe).backgroundColor;
    probe.remove();
    if (!want || want === 'rgba(0, 0, 0, 0)' || want === 'transparent') return;
    const el = [row, ...row.querySelectorAll('*')].find((e) => getComputedStyle(e).backgroundColor === want);
    if (!el) return;
    tunSelEl = el;
    el.setAttribute('data-eo-sel', getComputedStyle(el).position === 'static' ? 's' : '');
  }
  signal.addEventListener('abort', () => tunSelEl?.removeAttribute('data-eo-sel'));
  function tunnelSync() {
    const lp = leftPanel();
    tunnelSel();
    if (!(html.dataset.eoTheme || '').startsWith('t-')) {
      if (tunGeo) { tunGeo = ''; html.style.removeProperty('--eo-tun-x'); html.style.removeProperty('--eo-tun-w'); }
      return;
    }
    const a = lp && !lpOver(lp) ? lp : null; // выезжающая панель свёрнутого меню колонку чата не сдвигает
    const x0 = a ? Math.max(0, Math.round(a.getBoundingClientRect().right)) : 0;
    const dock = html.classList.contains('eo-dock');
    const pane = dock ? sidePane() : null;
    const pr = pane ? D.dock.paneBox(pane) : null; // видимая часть панели: вылезшее под колонку чата не в счёт (dock.js)
    const x1 = pr && pr.width >= 240 ? tunLine(Math.round(pr.left), pr, pane)
      : Math.round(html.clientWidth - (dock ? parseFloat(html.style.getPropertyValue('--eo-w')) || 0 : 0));
    const w = Math.max(0, x1 - x0);
    const geo = `${x0}|${w}`;
    if (geo === tunGeo) return;
    tunGeo = geo;
    html.style.setProperty('--eo-tun-x', `${x0}px`);
    html.style.setProperty('--eo-tun-w', `${w}px`);
  }
  signal.addEventListener('abort', () => { html.style.removeProperty('--eo-tun-x'); html.style.removeProperty('--eo-tun-w'); });
  /* Свои темы: «Сохранить как тему» запоминает базовую тему и цвета всех областей. Список — в
     chrome.storage.local (darhanio.custom-themes, правки — extEdit под замком, feat/themes-2.js customEdit), копия в памяти.
     Выбранная своя тема — darhanio.custom-active; сбрасывается, когда меняют тему или цвет области. */
  const CUSTOM_KEY = 'darhanio.custom-themes';
  const CUSTOM_ACTIVE = 'darhanio.custom-active';
  /* вид вкладки — тема, цвета четырёх областей (правая панель, поле ввода…), выбранная своя тема.
     Общий слой (localStorage, ключи как раньше) — вид по умолчанию для новой вкладки; меняет его только «Применить →
     Ко всем вкладкам». Выбор в меню пишет снимок вкладки: sessionStorage (переживает перезагрузку, ⌘⇧T, дубль
     вкладки) и запись чата darhanio.look.chat.<session> («закрыл и открыл» тот же чат — тот же вид). chrome.storage
     не берём: в магазинной сборке его нет. (свои панели у окна) — добавить свои ключи в LOOK_KEYS.
     Шрифт и размер правой панели (раздел 43) — тоже вид вкладки: ключи строками (константы объявлены ниже — TDZ). */
  const VIEWER_LOOK_KEY = 'darhanio.viewer-look'; // вид просмотрщика скринов — настройка пользователя (LOOK_SHARED)
  const LOOK_THEME = [THEME_KEY, CUSTOM_ACTIVE, ...AREAS.map(({ id }) => areaKey(id)), D.limits.WM_TEXT_KEY, D.limits.WM_CUSTOM_KEY, D.limits.WM_FONT_KEY, D.limits.WM_SIZE_KEY, D.limits.WM_PCT_KEY]; // надпись —
  const LOOK_KEYS = [...LOOK_THEME, ...D.store.LOOK_PANELS];
  const lookDrop = () => { D.dock.drop = Math.max(0, parseFloat(D.store.lookGet(D.dock.DROP_KEY)) || 0); D.dock.lowH = Math.max(0, parseFloat(D.store.lookGet(D.dock.LOW_KEY)) || 0); }; // высота поля держится в памяти (раздел 1)
  D.themes = {
    THEME_KEY, THEMES, isGrad, themeSwatch, MATCH_KEY,
    DEFAULT_THEME, themeId, theme, get preview() { return preview; }, set preview(id) { preview = id; },
    AREAS, AREA_COLORS, DEFAULT_AREAS, areaKey, areaColor, areaShown, areaSrc, areaPair, tunnelSync, leftPanel,
    CUSTOM_KEY, CUSTOM_ACTIVE, VIEWER_LOOK_KEY, LOOK_THEME, LOOK_KEYS, lookDrop, baseTheme, areaBase, CHAT_THEMES_KEY, CHAT_MAX,
    chatOwn, chatTheme, setChatTheme, chatDropCustom, chatAny, extWatch, extEdit, EXT_KEEP, extCached,
  };
  chatSweep(); // после CUSTOM_KEY (TDZ): ключ читается тем же разом
})();
