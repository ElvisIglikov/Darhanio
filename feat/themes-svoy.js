// feat/themes-svoy.js — своя тема: обмен темами (JSON «darhanio-theme»), «Добавить тему» под блоком кода, промт «Мой цвет».
// Распил-2 r5-temy из feat/themes-svoy.js (бывш. content.js «18б. Тема «Стекло»»).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/31-themes.css, css/61-themes.css.
// Опоры: D.SEL, D.feedN, D.feedRows, D.feedTouched, D.html, D.signal, D.t,
//   feat/themes.js (D.themes.themeId, D.themes.THEMES, D.themes.DEFAULT_THEME +6),
//   feat/themes-2.js (D.themes.lookClean, D.themes.setViewerLook, D.themes.applyTheme +2),
//   feat/limits.js (D.limits.WM_TEXT_KEY, D.limits.WM_CUSTOM_KEY, D.limits.WM_FONT_KEY +2),
//   feat/glass.js (D.glass.REPO, D.glass.svoyText, D.glass.promptInsert +1),
//   core/store-2.js (D.store.lookPut, D.store.lookFresh), core/loop.js (D.loop.schedule, D.loop.guard),
//   feat/context.js (D.context.sessionId), kit/toast.js (D.ui.toast).
// Зовут: feat/themes-menu.js ×2, feat/themes-cveta.js ×1.
// Отдаёт D.svoy: temaCards, temaApply, temaShare, svoyPrompt.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - отдельно от меню «Оформление»: кнопка «Добавить тему» живёт в ленте и без меню (шаг цикла temaCards — по
//     имени в core/loop.js, «svoy: 'temaCards'»); формат темы и «почему кнопка не появилась под блоком» ищут здесь.
//     Меню (feat/themes-menu.js) берёт отсюда temaApply (нажатие на «Мои темы»), temaShare («Поделиться»),
//     svoyPrompt («Мой цвет», «Моя тема»).
//   - «Свой» — последним во всех выборах цветов, вставляет в поле промт: Darhanio открытый, свою версию человек делает своим агентом.
//   - «Создать свою тему» промтом из меню убрано: два похожих пункта рядом путают; «Вставить тему» не
//     возвращать (тема от друга — карточка «Добавить тему» под блоком в чате).
//   - тема — только значения из списков D.themes (THEMES, AREA_COLORS, lookClean): ни кода, ни ссылок, ни CSS.
// Камни:
//   - блок кода с темой claude.ai рисует в тени (diffs-container) позже строки — наблюдатель ленты тень не видит:
//     досмотр строк последних перемен 3 с.
//   - тема несёт и надпись «% week» (ключи D.limits.WM_*): переименование их в feat/limits.js ломает обмен темами.
// Проверка: tools/test/zones/temy/ (kod.js — тема из блока кода); подробно — docs/resheniya/temy.md.
// Образец вызова:
//   D.svoy.temaApply(ct);              // надеть свою тему ({ id, name, base, areas, viewer?, wm? })
//   D.svoy.svoyPrompt();               // промт «своя версия Darhanio» в поле ввода (меню перед этим закрыть)
(() => {
  const D = globalThis.Darhanio;
  const { SEL, html, signal } = D;
  /* ── Своя тема промтом и обмен темами ──
     Тема — JSON с ключом "darhanio-theme": база из THEMES, тона областей из AREA_COLORS, вид просмотра (lookClean);
     поле fon (живой фон) с r6-fony 10.12 не читается — живые фоны выпилены. Только значения из этих списков: ни кода,
     ни ссылок, ни CSS — чужая тема меняет одно оформление.
     Claude пишет такой JSON блоком кода — под блоком кнопка «Добавить тему» (temaCards); своя тема в «Мои темы» —
     «Поделиться» (JSON в буфер), «Вставить тему» — из буфера. Каталога тем на сервере пока нет. */
  const TEMA_FMT = 'darhanio-theme';
  function temaClean(o) {
    if (!o || typeof o !== 'object' || !(TEMA_FMT in o)) return null;
    const name = String(o.name || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!name) return null;
    // WF1 09.12: база — через замену убранных id (coffee, glass — D.themes.themeId): тема, сохранённая другом до WF1 09.12.
    const base = D.themes.themeId(o.base);
    const ct = { id: `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, name, base: D.themes.THEMES.some((t) => t.id === base) ? base : D.themes.DEFAULT_THEME, areas: {} };
    for (const { id } of D.themes.AREAS) { const c = o.areas?.[id]; ct.areas[id] = D.themes.AREA_COLORS.some((x) => x.id === c) ? c : 'default'; }
    if (o.viewer && typeof o.viewer === 'object') ct.viewer = D.themes.lookClean(o.viewer);
    return ct;
  }
  const temaJson = (ct) => JSON.stringify({ [TEMA_FMT]: 1, name: ct.name, base: ct.base, areas: ct.areas, ...(ct.viewer ? { viewer: ct.viewer } : {}) }, null, 2);
  // Текст → тема: JSON целиком или первый {…} с ключом формата (Claude обычно пишет блок кода, но бывает и с подписью).
  function temaParse(text) {
    if (!text || !text.includes(TEMA_FMT)) return null;
    const a = text.indexOf('{'), z = text.lastIndexOf('}');
    if (a < 0 || z <= a) return null;
    try { return temaClean(JSON.parse(text.slice(a, z + 1))); } catch { return null; }
  }
  // Применить свою тему — как нажатие на неё в «Мои темы».
  function temaApply(ct) {
    const vals = { [D.themes.CUSTOM_ACTIVE]: ct.id };
    // WF1 09.12: «Мои темы» с базой «Кофейная» или «Стекло» хранятся как есть — id меняем при чтении (D.themes.themeId).
    const base = D.themes.themeId(ct.base);
    if (D.themes.THEMES.some((t) => t.id === base)) vals[D.themes.THEME_KEY] = base;
    for (const { id } of D.themes.AREAS) {
      const c = ct.areas?.[id];
      vals[D.themes.areaKey(id)] = c && c !== 'default' && D.themes.AREA_COLORS.some((x) => x.id === c) ? c : null;
    }
    if (ct.viewer) D.themes.setViewerLook(ct.viewer); // старые темы без вида просмотра его не трогают
    if (ct.wm) Object.assign(vals, { [D.limits.WM_TEXT_KEY]: ct.wm.text ?? null, [D.limits.WM_CUSTOM_KEY]: ct.wm.custom ?? null, [D.limits.WM_FONT_KEY]: ct.wm.font ?? null,
      [D.limits.WM_SIZE_KEY]: ct.wm.size ?? null, [D.limits.WM_PCT_KEY]: ct.wm.pct ?? null }); // надпись; старые темы её не трогают
    D.store.lookPut(vals);
    D.themes.applyTheme();
    D.loop.schedule();
  }
  // Добавить и надеть: то же название — заменяет прежнюю (как «Сохранить тему»).
  async function temaAdd(ct) {
    // круг 3 (ревью Astra): список — от хранилища (другое окно), id заменённой — вон из записей чатов. Круг 4: не
    // записалось — тему не надеваем, плашку «Не сохранено» дал customEdit.
    const at = D.context.sessionId();
    let gone = [];
    if (!await D.themes.customEdit((l) => { gone = l.filter((c) => c.name === ct.name).map((c) => c.id); return [...l.filter((c) => c.name !== ct.name), ct]; })) return;
    await D.themes.chatDropCustom(gone);
    // Круг 5 (ревью Astra круга 4, блокер 4): пока ждали записи, вкладка ушла в другой чат (или снимок ещё прошлого чата) —
    // тема остаётся в «Мои темы» никому не назначенной, как в ctx.saveCustom ('list'): вид чужого чата не трогаем.
    if (D.context.sessionId() === at && D.store.lookFresh()) temaApply(ct);
    D.ui.toast(D.t(`Тема «${ct.name}» добавлена — она в «Мои темы»`, `Theme “${ct.name}” added to “My themes”`), 3200);
  }
  async function temaShare(ct) {
    try { await navigator.clipboard.writeText(temaJson(ct)); D.ui.toast(D.t(`Тема «${ct.name}» скопирована. Отправьте её другу: он вставит её в чат — под ней будет «Добавить тему»`, `Theme “${ct.name}” copied. Send it to a friend: they paste it into a chat and get “Add theme” below it`), 4200); }
    catch { D.ui.toast(D.t('Не получилось скопировать тему', 'Couldn’t copy theme'), 3000); }
  }
  // Блок кода с темой в ленте — кнопка «Добавить тему «…»» под ним. Код claude.ai рисует в тени (diffs-container).
  const temaSeen = new WeakMap(); // блок → длина разобранного текста
  /* WF1 09.12 (скорость, 0,31 мс на кадр): textContent каждого блока кода читался каждый кадр. Теперь проход — только
     когда лента менялась: строка ленты тронута после прошлого прохода (D.feedTouched) или новый список строк
     D.feedRows() (строки пришли или ушли). Ловушка: голый D.feedN растёт и от НАШИХ меток data-eo-* в строках (D.feedEo,
     core/ns.js) — по нему любой кадр, где шаг пометил строку, давал полный проход и новый досмотр, а шаг, метящий
     строку каждый кадр, — вечный будильник раз в 0,5 с (ревью WF1 09.12). Поэтому смотрим только чужие перемены строк.
     Ловушка вторая: код claude.ai рисует в тени (diffs-container) позже строки — наблюдатель ленты тень не видит, а
     кадров в покое нет. Поэтому после перемены ленты свой досмотр: через 0,5, 1,5 и 3 с — проход temaCards без пропуска,
     сам, без полного кадра update() (прежде будил D.loop.schedule: три кадра всей ленты после каждой перемены, на lenta-4000
     после загрузки — тишина позже на 3 с). Новая перемена снимает прежний таймер и ставит заново; выключили копию — снимаем. */
  /* WF2 09.12 (Г5б, поток): блоки ищем только в строках, тронутых после их прошлого прохода, и в новых строках (temaRowN),
     а досмотр по таймеру — только в строках последних перемен (temaPend). Раньше любая перемена ленты давала поиск блоков
     и чтение их текста по всей ленте: на lenta-4000 в потоке — 305 мс на 180 дописок при одной тронутой строке. Вне строк
     блоков кода в ленте нет (лента — строки transcript-row, plans/inv-sync3.md, 2.3). */
  let temaN = -1, temaRows = null, temaLook = false, temaLast = false, temaT = 0;
  const temaRowN = new WeakMap(); // строка → D.feedN её последнего прохода
  const temaPend = new Set(); // строки перемен, которые ещё досматривает temaLater (код в тени рисуется позже)
  const TEMA_LATER = [500, 1000, 1500]; // промежутки: 0,5 → 1,5 → 3 с от перемены
  function temaLater(i = 0) {
    clearTimeout(temaT);
    // Следующий досмотр — до прохода: свежая перемена в нём (fresh) ставит досмотр заново, с 0,5 с, как прежде на кадре.
    temaT = setTimeout(() => { temaT = 0; temaLook = true; temaLast = i + 1 >= TEMA_LATER.length; if (!temaLast) temaLater(i + 1); D.loop.guard('temaCards', temaCards); }, TEMA_LATER[i]);
  }
  signal.addEventListener('abort', () => { clearTimeout(temaT); temaPend.clear(); });
  const temaWaits = (r) => r.isConnected && [...r.querySelectorAll('diffs-container')].some((d) => d.shadowRoot && !d.shadowRoot.childElementCount);
  function temaCards() {
    const rows = D.feedRows();
    // Строки, тронутые чужой переменой после их прохода, и новые; с конца — при потоке ответа это последняя.
    const fresh = [];
    if (rows !== temaRows || D.feedN !== temaN) {
      for (let i = rows.length - 1; i >= 0; i--) {
        const r = rows[i], s = temaRowN.get(r);
        if (s === undefined || (D.feedTouched.get(r) || 0) > s) fresh.push(r);
      }
    }
    temaN = D.feedN; // номер снимаем всегда: наши метки data-eo-* до него — уже не перемена
    temaRows = rows;
    const look = temaLook;
    temaLook = false;
    if (!fresh.length && !look) return;
    for (const r of fresh) { temaRowN.set(r, temaN); temaPend.add(r); }
    // Досмотр — все строки последних перемен (их код мог дорисоваться в тени), иначе — только свежие.
    const scan = look ? [...temaPend] : fresh;
    if (fresh.length) { temaLast = false; temaLater(); } // новая перемена — досмотр заново, строки остаются в temaPend
    // последний досмотр (3 с) — строки отпускаем, кроме тех, где код в тени ещё не нарисован (claude.ai может рисовать
    // тень лениво, позже 3 с): они ждут следующей перемены ленты — её досмотр пройдёт и их (ревью 10.12)
    else if (temaLast) for (const r of temaPend) if (!temaWaits(r)) temaPend.delete(r);
    // Ушедшую строку (виртуальная лента, смена чата) из досмотра выкидываем сразу, не держим ссылку до тишины 3 с.
    for (const b of scan.flatMap((r) => (r.isConnected ? [...r.querySelectorAll('.epitaxy-codeblock, [data-cds="Prose"] pre')] : (temaPend.delete(r), [])))) {
      if (b.matches('pre') && b.closest('.epitaxy-codeblock')) continue;
      const root = b.querySelector('diffs-container')?.shadowRoot || b;
      const own = b.querySelector(':scope > .eo-tema-add');
      const text = root.textContent || '';
      const len = text.length - (root === b && own ? own.textContent.length : 0); // своя кнопка — не текст блока
      if (temaSeen.get(b) === len) continue;
      temaSeen.set(b, len);
      own?.remove();
      const ct = temaParse(own && root === b ? text.slice(0, len) : text);
      if (!ct) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'eo-tema-add';
      btn.textContent = D.t(`Добавить тему «${ct.name}»`, `Add theme “${ct.name}”`);
      btn.title = D.t('Тема Darhanio: добавить в «Мои темы» и надеть. Меняет только оформление', 'Darhanio theme: add to “My themes” and apply. Changes only the look');
      btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); temaAdd({ ...ct, id: D.themes.customId() }); });
      for (const t of ['pointerdown', 'mousedown']) btn.addEventListener(t, (e) => e.stopPropagation());
      b.append(btn);
    }
  }
  async function svoyPrompt() {
    const ed = document.querySelector(`${SEL.prompt} [contenteditable="true"]`);
    if (ed?.textContent.includes(D.glass.REPO)) { ed.focus(); return D.ui.toast(D.t('Промт уже в поле ввода', 'Prompt is already in the message box')); }
    const text = D.glass.svoyText();
    if (await D.glass.promptInsert(text)) {
      // Прототип svoy-5/svoy-6: плашка с терракотовой точкой 4,2 с и подсветка рамки поля 1,6 с — «допиши и отправь».
      D.ui.toast(D.t('Промт в поле ввода. Допишите своё и отправьте', 'Prompt is in the message box. Add your text and send'), 4200);
      document.querySelector('.eo-toast')?.setAttribute('data-eo-toast-dot', '');
      const S = 'inset 0 0 0 1px rgba(217,119,87,.55), 0 0 0 4px rgba(217,119,87,.10)';
      document.querySelector('.epitaxy-prompt .bg-surface-popover')?.animate([{ boxShadow: S }, { boxShadow: S, offset: 0.7 }, { boxShadow: '0 0 0 0 transparent' }], { duration: 1600, easing: 'ease-out' });
      return;
    }
    return D.glass.promptFallback(text);
  }
  // Зона D.svoy — на четыре файла (themes-svoy, themes-cveta, themes-more, themes-menu): каждый дописывает свои имена,
  // целиком её не задаёт никто (check.js, п. 1).
  D.svoy ??= {};
  Object.defineProperties(D.svoy, Object.getOwnPropertyDescriptors({
    temaCards, temaApply, temaShare, svoyPrompt,
  }));
})();
