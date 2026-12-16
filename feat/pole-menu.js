// feat/pole-menu.js — правая кнопка в поле ввода: наше меню «Вырезать, Копировать, Вставить» и «Шрифт ›» (размер, отступ, яркость и шрифт поля); «Шрифт ›» в меню правой кнопки ленты.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.KEYS, D.SEL, D.T, D.el, D.html, D.icon, D.on, D.onStart, D.pct, D.signal, D.step, D.t,
//   feat/fonts.js (D.fonts.panelFontLoad, D.fonts.fontOf, D.fonts.setFont +3),
//   feat/uizoom-2.js (D.uizoom.padsVal, D.uizoom.padRows, D.uizoom.zoomMenuItems +1),
//   feat/html.js (D.hv.hvIcon, D.hv.HV_ICONS), core/store.js (D.store.get, D.store.set),
//   feat/feed-align.js (D.align.justifyOn, D.align.setJustify), feat/bookmarks.js (D.bm.bmFeed, D.bm.bmAt),
//   kit/toast.js (D.ui.toast), feat/tiles.js (D.tiles.domSid), core/loop.js (D.loop.schedule),
//   kit/menu-context.js (D.menu.context), kit/menu-inject.js (D.menu.inject), kit/menu.js (D.menu.open).
// Зовут: feat/themes-menu.js ×2, feat/uizoom.js ×1, core/loop.js ×1, feat/uizoom-2.js ×1, feat/fullview.js ×1,
//   feat/bookmarks-2.js ×1.
// Отдаёт D.pole: fit, pads, feedLook, feedFonts, stepRow, feedItems.
// Пишет в чужое: D.hv.HV_ICONS.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - родное меню Chrome в поле — полтора десятка строк, нужны из них три; наше — «Вырезать», «Копировать», «Вставить»,
//     под чертой «Шрифт ›». Shift или Alt — меню Chrome (эмодзи, правописание), правило 13 — в маршрутизаторе.
//   - «Вырезать» и «Копировать» — document.execCommand в том же нажатии: событие cut/copy получает ProseMirror поля,
//     как от ⌘X и ⌘C, — буфер пишет он (текст и разметка), при вырезании сам убирает выделенное.
//   - «Вставить» — navigator.clipboard.read() и событие paste в поле с тем же содержимым (текст, разметка, картинки):
//     поле и feat/ovf.js (больше 20 вложений, больше 30 МБ) разбирают его, как ⌘V. Разрешения сайта на буфер нет —
//     Chrome спросит один раз; запрещено — пункт серый, подсказка «⌘V». Разрешено и буфер пуст — пункт серый.
//   - «Шрифт ›»: «Размер − 100 % +» и список шрифтов. Размер — darhanio.fontsize.input (D.fonts.sizeOf /
//     sizeStep), тот же, что ползунок «Дополнительно → Шрифты → Размер шрифта → Поле ввода»: 70…150 %, шаг 5 %
//     (css/61-themes.css, 10-dock.css — × --eo-fs-k). Шрифт — darhanio.font.input, тот же, что «Оформление → Шрифты → Поле
//     ввода». Своих ключей нет.
//   - «Отступы ›» — свои у поля (r40-pole-otstupy): текст от рамки слева и справа, ключи darhanio.pole.text.left /
//     .right (старые darhanio.pole.left / .right — сдвиг рамки r28, другой смысл — стираем), строки — общие с полями ленты (D.uizoom.padRows со своим источником), ставит замер polePads.
// Камни:
//   - выделение помним при открытии и ставим обратно перед правкой: фокус уходит в меню, а поле могло его сменить.
//   - пункт «Вставить» серым становится уже после открытия (чтение буфера — обещание); был в фокусе — фокус на
//     следующий пункт.
// Проверка: живой claude.ai — правая кнопка в поле с выделением и без, вставка из буфера, Esc; RU и EN.
(() => {
  const D = globalThis.Darhanio;
  const { html, signal, SEL } = D;
  const ic = (name) => D.hv.hvIcon(name, 16);
  D.icon.add('pmCut', ['M3 6a3 3 0 1 0 6 0a3 3 0 1 0-6 0', 'M3 18a3 3 0 1 0 6 0a3 3 0 1 0-6 0', 'M8.12 8.12 12 12', 'M20 4 8.12 15.88', 'M14.8 14.8 20 20']);
  D.icon.add('pmPaste', ['M9 2h6a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z',
    'M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2']);
  const MAC = /Mac/.test(navigator.platform);
  const pasteKey = MAC ? '⌘V' : 'Ctrl+V';
  const clipboardTip = (key) => D.t(`Нет доступа к буферу — ${key}`, `No clipboard access — ${key}`);

  // Выделение внутри поля (не пустое) — копия диапазона; нет — null.
  function selIn(ed) {
    const s = getSelection();
    if (!s.rangeCount || s.isCollapsed || !ed.contains(s.anchorNode) || !ed.contains(s.focusNode)) return null;
    return s.getRangeAt(0).cloneRange();
  }
  // Фокус и выделение — как при открытии меню.
  function back(ctx) {
    if (!ctx.ed.isConnected || (ctx.range && !ctx.ed.contains(ctx.range.commonAncestorContainer))) return false;
    ctx.ed.focus({ preventScroll: true });
    if (ctx.range) { const s = getSelection(); s.removeAllRanges(); s.addRange(ctx.range); }
    return true;
  }
  const command = (kind) => { try { return document.execCommand(kind); } catch { return false; } };
  async function cutCopy(ctx, kind) {
    if (!ctx.range || ctx.range.collapsed || !back(ctx)) return D.ui.toast(D.t('Выделите текст заново', 'Select the text again'));
    const text = ctx.range.toString();
    if (command(kind)) return;
    if (!text) return D.ui.toast(D.t('Выделите текст заново', 'Select the text again'));
    // execCommand не вышел (редко: нет активации) — текстом через буфер; вырезать — ещё удалить выделенное
    try { await navigator.clipboard.writeText(text); }
    catch {
      if (signal.aborted) return;
      const key = (MAC ? '⌘' : 'Ctrl+') + (kind === 'cut' ? 'X' : 'C');
      return D.ui.toast(clipboardTip(key), 3000);
    }
    if (!signal.aborted && kind === 'cut' && (ctx.range.toString() !== text || !back(ctx) || !command('delete'))) {
      D.ui.toast(D.t('Текст скопирован, но удалить его не удалось', 'Text copied, but it couldn’t be deleted'), 3500);
    }
  }
  const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/svg+xml': 'svg' };
  async function paste(ctx) {
    const sid = D.tiles.domSid(); // r-d-input: пока читали буфер, могли уйти в другой чат
    let list;
    try { list = await navigator.clipboard.read(); }
    catch { if (!signal.aborted) D.ui.toast(clipboardTip(pasteKey), 3000); return; }
    const failed = () => D.ui.toast(D.t(`Не удалось вставить. Попробуйте ${pasteKey}`, `Couldn’t paste. Try ${pasteKey}`), 3500);
    let dt;
    try { dt = new DataTransfer(); } catch { return failed(); }
    for (const it of list) {
      // r-d-input: в одном ClipboardItem несколько форматов одного снимка. Вложение нужно одно.
      let image = false;
      for (const type of it.types) {
        if (image && type.startsWith('image/')) continue;
        try {
          const b = await it.getType(type);
          if (type === 'text/plain' || type === 'text/html') {
            const text = await b.text();
            if (text && !dt.getData(type)) dt.setData(type, text);
          } else if (type.startsWith('image/') && b.size) {
            dt.items.add(new File([b], `image.${EXT[type] || 'png'}`, { type }));
            image = true;
          }
        } catch (err) { reportError(err); } // один вид не прочёлся — остальные вставим
      }
    }
    if (signal.aborted || sid !== D.tiles.domSid()) return;
    if (!dt.types.length) return failed();
    if (!back(ctx)) return D.ui.toast(D.t('Поле ввода изменилось. Повторите вставку', 'The message box changed. Paste again'), 3500);
    try {
      const was = ctx.ed.textContent;
      const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
      ctx.ed.dispatchEvent(ev);
      // У синтетического paste нет штатной вставки Chrome. Текст не взяли ни редактор, ни обработчик страницы.
      if (!ev.defaultPrevented && !dt.files.length && dt.getData('text/plain') && ctx.ed.textContent === was) {
        await new Promise((done) => setTimeout(done, 80)); // редактор может отработать позже, как в D.prompt.insert
        if (!signal.aborted && ctx.ed.textContent === was) failed();
      }
    } catch { failed(); }
  }
  // Пункт «Вставить» серый: запрет сайта на буфер, а при разрешении — пустой буфер. «Спросить» — оставляем живым.
  async function pasteState(btn) {
    let st = 'prompt';
    try { st = (await navigator.permissions.query({ name: 'clipboard-read' })).state; } catch { st = 'prompt'; } // не узнать — пункт живой
    let off = st === 'denied', tip = off ? clipboardTip(pasteKey) : '';
    if (st === 'granted') {
      try { const l = await navigator.clipboard.read(); off = !l.some((x) => x.types.length); } catch { off = false; } // не прочёлся — пусть решит нажатие
      if (off) tip = D.t('Буфер обмена пуст', 'Clipboard is empty');
    }
    if (!off || !btn.isConnected) return;
    const had = document.activeElement === btn;
    btn.disabled = true;
    btn.setAttribute('aria-disabled', 'true');
    if (tip) btn.title = tip;
    if (had) [...btn.parentElement.children].find((x) => x.tagName === 'BUTTON' && x.classList.contains('eo-ctx-item') && !x.disabled)?.focus({ preventScroll: true });
  }

  // Шрифт поля: «По умолчанию» и шрифты, что есть на этом компьютере; имя — самим шрифтом.
  const fontName = (f) => (f ? f.name : D.t('По умолчанию', 'Default'));
  const face = (f) => { const s = D.el('span', null, fontName(f)); if (f) s.style.fontFamily = f.css; return s; };
  // area — 'input' (поле ввода) или 'chat' (лента, меню правой кнопки ленты ниже): те же строки у обеих областей.
  function fontItems(area = 'input') {
    D.fonts.panelFontLoad(); // «Source Serif 4» — из пакета
    const cur = D.fonts.fontOf(area)?.id || null;
    const l = [{ id: 'font-def', label: face(null), check: !cur, run: () => D.fonts.setFont(area, null) }];
    for (const f of D.fonts.UI_FONTS) {
      if (!D.fonts.fontHere(f)) continue;
      if (f.sep) l.push({ sep: true });
      l.push({ id: `font-${f.id}`, label: face(f), check: f.id === cur, run: () => D.fonts.setFont(area, f.id) });
    }
    return l;
  }
  // Строки «Размер − 100 % +», «Отступ − 0 пкс +», «Яркость − 100 % +» — вид и поведение, как «Размер заголовка» в меню
  // папки (feat/fonts.js); щелчки меню не закрывают. Отступ и яркость (r20-pole) — D.fonts.lookOf / lookStep, те же, что
  // ползунки «Дополнительно → Шрифты → Отступ / Яркость → Поле ввода».
  const mark = () => { const s = D.hv.hvIcon('check', 16); s.classList.add('eo-ctx-mark'); return s; };
  const val = (x) => (typeof x === 'function' ? x() : x); // край ступеней — число или функция (поля ленты: колонки, место тексту)
  // host — значок меню «Оформление» (feat/themes-menu.js icon): строка его вида (eo-theme-item eo-pad-row, как «Отступы ›»),
  // без host — строка D.menu (eo-ctx-item, место галочки).
  function stepRow({ label, icon, title, tips, get, step, min, max, def, fmt, host }) {
    const btns = {};
    const step1 = D.el('span', { class: 'eo-pf-step' });
    const refresh = () => {
      const s = get();
      btns.num.textContent = fmt(s);
      btns.num.title = `${D.t('Вернуть', 'Reset to')} ${fmt(def)}`;
      const lb = name.textContent; // подпись строки — уже на новом языке (relabel до события lang)
      btns.num.setAttribute('aria-label', D.t(`${lb} ${fmt(s)} — вернуть ${fmt(def)}`, `${lb} ${fmt(s)}: reset to ${fmt(def)}`));
      btns.minus.setAttribute('aria-disabled', String(s <= val(min)));
      btns.plus.setAttribute('aria-disabled', String(s >= val(max)));
    };
    for (const [id, tip, d] of [['minus', tips[0], -1], ['num', null, 0], ['plus', tips[1], 1]]) {
      const b = D.el('button', { type: 'button', role: 'menuitem', title: tip, 'aria-label': d ? tip : null, class: d ? null : 'eo-pf-num' },
        d ? D.hv.hvIcon(d < 0 ? 'minus' : 'plusS', 12) : null);
      b.addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        if (b.getAttribute('aria-disabled') === 'true') return;
        step(d);
        refresh();
      });
      btns[id] = b;
      step1.append(b);
    }
    const name = D.el('span', host ? { class: 'eo-theme-name' } : null, label);
    const row = host ? D.el('div', { class: 'eo-theme-item eo-pad-row eo-pf-look', role: 'group', 'aria-label': label, title }, host(icon), name, step1)
      : D.el('div', { class: 'eo-ctx-item eo-pf-size eo-pf-bezmetki', role: 'group', 'aria-label': label, title }, mark(),
        typeof icon === 'string' ? ic(icon) : icon, name, step1); // узел — значок из D.icon («Масштаб», feat/uizoom.js zoomRow)
    row.eoLang = refresh;
    refresh();
    return row;
  }
  // r21-yazyk4: число с единицей («100 %», «0 пкс») и «Вернуть …» собраны из слова и числа — у строки нет пары D.t,
  // relabel (kit/text.js) их не переводит; открытое меню пересобирает их по смене языка тем же refresh.
  D.on('lang', () => { for (const r of document.querySelectorAll('.eo-pf-size, .eo-pf-look')) r.eoLang?.(); });
  /* r21-lenta-menu: «Отступ»
     ленты — как у поля, от краёв в пкс: поля ленты слева и справа вместе, та же настройка, что «Оформление →
     Отступы» (feat/uizoom-2.js feedGet / feedSet, шаг — сетка feedNext; разные стороны — сдвигаются обе, разница остаётся).
     Не уже колонки луп (FEED_MIN.left); тексту некуда сужаться — «+» гаснет (feedRoom). Колонки скрыты (масштаб от 140 %
     или выбор человека) — ступени те же: поля от узкого COLS_PAD, добавка сверх обычных (r24-otstupy, feedSide).
     Межстрочный — своей строкой (D.fonts.LOOK.pad.chat). */
  // Значение строки «Отступы ›» открытого меню ленты (feat/feed-polya.js, пустое место и закладка) — свежее: движок
  // меню считает его при построении, а поля ленты меняют и «Отступы ›», и «Шрифт ленты › Отступ» (ревью).
  const padsFresh = () => { for (const v of document.querySelectorAll('.eo-ctx > [data-eo-sub="pads"] > .eo-ctx-val')) v.textContent = D.uizoom.padsVal(); };
  function feedPadRow(tips, host) {
    const U = D.uizoom;
    const both = (d) => { for (const s of ['left', 'right']) U.feedSet(s, d ? U.feedNext(s, U.feedGet(s), d) : U.FEED_DEF[s]); padsFresh(); };
    return stepRow({ label: D.t('Отступ', 'Padding'), icon: 'fontPad', title: D.t('Поля ленты слева и справа', 'Feed margins, left and right'),
      tips, get: () => U.feedGet('left'), step: both,
      // Край — по обеим сторонам (круг 4, ревью Astra 4): одна упёрлась — направление гаснет, иначе «−», «+» меняли разницу (68/26 → 54/26 → 68/40).
      min: () => (U.feedGet('right') <= U.FEED_MIN.right ? U.feedGet('left') : U.FEED_MIN.left),
      max: () => (U.feedRoom() && U.feedGet('right') < U.FEED_MAX ? U.FEED_MAX : U.feedGet('left')),
      def: U.FEED_DEF.left, fmt: (n) => `${n}${D.t(' пкс', ' px')}`, host });
  }
  // Строки «Размер», «Отступ» (у ленты — ещё «Межстрочный»), «Яркость» области; host — вид «Оформления» (stepRow).
  const lookList = (area, host) => {
    const F = D.fonts;
    const sizeTip = area === 'chat' ? D.t('Текст ленты', 'Feed text')
      : html.classList.contains('eo-dock') ? D.t('Текст поля и панели', 'Box and panel text') : D.t('Текст поля', 'Box text');
    const look = (kind, label, icon, tips) => {
      const s = F.LOOK[kind][area];
      return stepRow({ label, icon, title: s.hint, tips, get: () => F.lookOf(kind, area), step: (d) => F.lookStep(kind, area, d),
        min: s.min, max: s.max, def: s.def, fmt: (n) => F.lookText(kind, area, n), host });
    };
    const more = [D.t('Меньше', 'Less'), D.t('Больше', 'More')];
    return [
      // размер области — тот же, что ползунок «Дополнительно → Шрифты → Размер шрифта»; 70…150 %
      stepRow({ label: D.t('Размер', 'Size'), icon: 'sizeA', title: sizeTip,
        tips: [D.t('Мельче', 'Smaller'), D.t('Крупнее', 'Larger')], get: () => F.sizeOf(area), step: (d) => F.sizeStep(area, d),
        min: F.FS_MIN, max: F.FS_MAX, def: F.FS_DEFAULT, fmt: (n) => D.pct(n), host }),
      ...(area === 'chat' ? [feedPadRow(more, host), look('pad', D.t('Межстрочный', 'Line spacing'), 'fontLead', more)]
        : [look('pad', D.t('Отступ', 'Padding'), 'fontPad', more)]),
      look('bright', D.t('Яркость', 'Brightness'), 'fontBright', [D.t('Тусклее', 'Dimmer'), D.t('Ярче', 'Brighter')]),
    ];
  };
  const lookRows = (area) => (sub) => sub.prepend(...lookList(area), D.el('div', { class: 'eo-ctx-sep' }));
  // Значки строк «Отступ» (текст в рамке) и «Яркость» (солнце) — в общий набор, как у соседних зон (feat/feed-align.js).
  Object.assign(D.hv.HV_ICONS, {
    fontPad: ['M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z', 'M8.5 9.5h7', 'M8.5 12.5h7', 'M8.5 15.5h4'],
    fontLead: ['M4 7h10', 'M4 12h10', 'M4 17h10', 'M19 5v14', 'M17 7l2-2 2 2', 'M17 17l2 2 2-2'], // межстрочный: строки и ↕
    fontBright: ['M12 8.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7', 'M12 2.5v2', 'M12 19.5v2', 'M2.5 12h2', 'M19.5 12h2',
      'M5.3 5.3l1.4 1.4', 'M17.3 17.3l1.4 1.4', 'M5.3 18.7l1.4-1.4', 'M17.3 6.7l1.4-1.4'],
  });

  // Выравнивание текста поля — по ширине (по умолчанию, как ответы в ленте, feat/feed-align.js) или слева. Свой ключ:
  // поле и лента выбираются отдельно. Переносы по языку: lang — на обёртке поля (не на узлах ProseMirror, их он
  // перерисовывает), по буквам набранного текста.
  D.KEYS.add('pole', { 'darhanio.align.pole': { where: 'local' }, // нет — по ширине, 'left' — слева
    'darhanio.pole.text.left': { where: 'local' }, 'darhanio.pole.text.right': { where: 'local' }, // отступы текста поля, px (нет — по умолчанию)
    'darhanio.pole.left': { where: 'local' }, 'darhanio.pole.right': { where: 'local' } }); // старые (r28: сдвиг рамки, шаг 14) — стираем
  const ALIGN_KEY = 'darhanio.align.pole';
  const justifyOn = () => D.store.get(ALIGN_KEY) !== 'left';
  const setJustify = (on) => { D.store.set(ALIGN_KEY, on ? null : 'left'); D.loop.schedule(); };
  addEventListener('storage', (e) => { if (e.key === ALIGN_KEY || e.key === null) D.loop.schedule(); }, { signal }); // выбор в другой вкладке
  const alignName = (on) => (on ? D.t('По ширине', 'Justify') : D.t('Слева', 'Left'));
  function poleAlign() {
    const on = justifyOn();
    if (html.classList.contains('eo-pole-justify') !== on) html.classList.toggle('eo-pole-justify', on);
    for (const ed of document.querySelectorAll(SEL.promptEdAny)) {
      const w = ed.parentElement;
      if (!w) continue;
      const txt = on ? ed.textContent : '';
      const cyr = (txt.match(/[\u0400-\u04ff]/g) || []).length, lat = (txt.match(/[a-z]/gi) || []).length;
      const lang = cyr + lat ? (cyr * 3 >= lat ? 'ru' : 'en') : null;
      if (lang && w.getAttribute('lang') !== lang) { w.setAttribute('lang', lang); w.setAttribute('data-eo-lang', ''); }
      else if (!lang && w.hasAttribute('data-eo-lang')) { w.removeAttribute('lang'); w.removeAttribute('data-eo-lang'); }
    }
  }
  D.onStart(() => D.step('poleAlign', poleAlign, { after: 'applyFonts' }));

  /* r40-pole-otstupy: «Отступы ›» правой кнопки в поле — свои у поля: текст поля
     (ProseMirror) от краёв его рамки (composer-card), слева и справа, px. Строки — те же, что у полей ленты
     (D.uizoom.padRows с источником POLE_PADS), ключи свои. По умолчанию 20 и 20: слева — как у claude.ai (рамка 8,
     обёртка 4, ps-[8px] прокрутки поля), справа у него 12 — уже левого (снимок 262: «справа отступ меньше»). Ставим
     замером: где текст сейчас — отступы прокрутки поля (.epitaxy-prompt-input) правим на разницу (CSS 61,
     html[data-eo-pole-pad]); полоса прокрутки и растяжка прокрутки поля до края рамки (CSS 22, раздел 27) учтены замером. Подсказка-
     заглушка лежит от того же края, что прокрутка, — слева у неё тот же отступ. Не уже 12: столько текст стоит от рамки
     без отступов прокрутки (рамка 8, обёртка 4). Тексту не уже POLE_TEXT_MIN (с «Отступом» шрифта с обеих сторон):
     «+» гаснет, а поле, суженное после выбора, ставит отступы уже выбранных (poleFit) — выбор хранится, шире — вернётся.
     Раскрытое поле с этажом (feat/fullview.js pminView, data-eo-floor 2 и 3 — и вне полного просмотра, где claude.ai
     кладёт текст над рядом «+») бока текста ставит этаж — по тем же числам (D.pole.fit); свёрнутое (этаж 1) — своё.
     Там отступы прокрутки снимаем: два замера одного края спорили бы. Шаг — после fullView: этаж уже решён в этом кадре.
     В строке (eo-pline; полный просмотр без раскрытия) не ставим: текст там между кнопками, по нему меряют строку.
     Ключи — свои для отступа текста: прежние darhanio.pole.left / .right (r28, de5f15d5) хранили сдвиг рамки с шагом 14 —
     14/70 стали бы отступом текста; их стираем при первом чтении, выбор начинается с 20 и 20. */
  const POLE_KEYS = { left: 'darhanio.pole.text.left', right: 'darhanio.pole.text.right' };
  const POLE_OLD = { left: 'darhanio.pole.left', right: 'darhanio.pole.right' };
  const POLE_DEF = { left: 20, right: 20 }, POLE_MIN = { left: 12, right: 12 }, POLE_MAX = 64, POLE_STEP = 4, POLE_TEXT_MIN = 160;
  const poleM = { left: null, right: null }; // null — не читали
  const poleClamp = (side, n) => Math.max(POLE_MIN[side], Math.min(POLE_MAX, Math.round(n) || 0));
  const poleGet = (side) => {
    if (poleM[side] == null) {
      if (D.store.get(POLE_OLD[side]) != null) D.store.set(POLE_OLD[side], null);
      const n = parseInt(D.store.get(POLE_KEYS[side]), 10);
      poleM[side] = n > 0 ? poleClamp(side, n) : POLE_DEF[side];
    }
    return poleM[side];
  };
  function poleSet(side, n) {
    poleM[side] = poleClamp(side, n);
    D.store.set(POLE_KEYS[side], poleM[side] === POLE_DEF[side] ? null : String(poleM[side]));
    D.loop.schedule();
  }
  let poleW = 0; // ширина рамки поля при последнем замере, px (0 — не мерили)
  const poleFpad = () => D.fonts.lookOf('pad', 'input'); // «Шрифт → Отступ» поля — внутри редактора, с обеих сторон
  const poleRoom = () => !poleW || poleW - 2 * poleFpad() - poleGet('left') - poleGet('right') - POLE_STEP >= POLE_TEXT_MIN;
  // Отступы для рамки шириной w, px: выбранные; тексту тесно — сужаются поровну своей добавке над POLE_MIN, до POLE_MIN.
  function poleFit(w) {
    let l = poleGet('left'), r = poleGet('right');
    const over = l + r - (w - 2 * poleFpad() - POLE_TEXT_MIN), add = l - POLE_MIN.left + r - POLE_MIN.right;
    if (over > 0 && add > 0) { const q = Math.max(0, 1 - over / add); l = POLE_MIN.left + (l - POLE_MIN.left) * q; r = POLE_MIN.right + (r - POLE_MIN.right) * q; }
    return { left: Math.round(l * 10) / 10, right: Math.round(r * 10) / 10 };
  }
  const POLE_PADS = { get: poleGet, set: poleSet, def: POLE_DEF, min: POLE_MIN, max: POLE_MAX, step: POLE_STEP, room: poleRoom };
  addEventListener('storage', (e) => { if (e.key === null || e.key === POLE_KEYS.left || e.key === POLE_KEYS.right) { poleM.left = poleM.right = null; D.loop.schedule(); } }, { signal });
  // Отступ прокрутки: нынешний cur плюс разница между нужным местом текста want и нынешним now, px; не меньше 0.
  const polePadNext = (cur, now, want) => Math.max(0, Math.round((cur + want - now) * 10) / 10);
  function polePadOff() {
    if (!html.hasAttribute('data-eo-pole-pad')) return;
    html.removeAttribute('data-eo-pole-pad');
    html.style.removeProperty('--eo-pole-ps');
    html.style.removeProperty('--eo-pole-pe');
  }
  signal.addEventListener('abort', polePadOff);
  /* П-полосы-09: полоса прокрутки поля —
     у правого края рамки. Прокрутку текста (ближайшая к ProseMirror с overflow auto — у claude.ai и в макетах она на разной
     глубине) CSS 22 растягивает вправо на --eo-sb-out: замер от края содержимого её родителя до края рамки изнутри — все
     отступы между ними (рамки claude.ai, обёртки, боков этажа), какие есть. Растяжка родителя не двигает — замер без петли.
     Не в строке (eo-pline, этаж 1): там текст между кнопками, прокрутки нет. */
  let sbEl = null;
  function poleSbOff() {
    if (!sbEl) return;
    sbEl.removeAttribute('data-eo-sb-edge');
    sbEl.style.removeProperty('--eo-sb-out');
    sbEl.style.removeProperty('--eo-sb-t');
    sbEl.style.removeProperty('--eo-sb-b');
    sbEl = null;
  }
  signal.addEventListener('abort', poleSbOff);
  function poleSbEdge(card, pm, row) {
    let sc = null;
    if (!row) for (let e = pm; e && e !== card && !sc; e = e.parentElement) if (/auto|scroll/.test(getComputedStyle(e).overflowY)) sc = e;
    if (sc && sc.closest('[data-eo-floor="1"]')) sc = null;
    if (sbEl !== sc) poleSbOff();
    if (!sc) return;
    const c = card.getBoundingClientRect();
    if (!(c.width > 100)) return; // поле скрыто — держим поставленное
    // Сперва все чтения, потом записи (ревью Astra, круг 2): чтение после записи --eo-sb-out заставляло браузер заново
    // раскладывать поле в каждом кадре сужения.
    const par = sc.parentElement, pcs = getComputedStyle(par), ccs = getComputedStyle(card), scs = getComputedStyle(sc);
    const pr = par.getBoundingClientRect(), s = sc.getBoundingClientRect();
    // Свой правый край прокрутки без растяжки: край содержимого родителя плюс её левое поле — у claude.ai в боковом чате
    // прокрутка сдвинута влево (margin-left −8 px), и полоса вставала в 8 px от рамки (живой замер 15.12: правый край
    // прокрутки 1492 при рамке 1500). Левое поле CSS 22 не трогает (ставит только правое) — замер без петли.
    const edge = pr.right - (parseFloat(pcs.borderRightWidth) || 0) - (parseFloat(pcs.paddingRight) || 0) + (parseFloat(scs.marginLeft) || 0);
    const v = `${Math.max(0, Math.round((c.right - (parseFloat(ccs.borderRightWidth) || 0) - edge) * 10) / 10)}px`;
    // Полоса у края — и у скругления рамки: прокрутка начинается у верха рамки («Весь экран», 14.12) — бегунок вылезал за
    // угол. Жёлоб (CSS 22) отступает сверху и снизу на радиус угла минус то, что уже есть между прокруткой и краем рамки.
    // Верх прокрутки растяжка вбок не двигает; низ — разве что у короткого поля, где полосы нет: замер до записи верен.
    const t = `${Math.max(0, Math.ceil((parseFloat(ccs.borderTopRightRadius) || 0) - (s.top - c.top)))}px`;
    const b = `${Math.max(0, Math.ceil((parseFloat(ccs.borderBottomRightRadius) || 0) - (c.bottom - s.bottom)))}px`;
    if (sc.style.getPropertyValue('--eo-sb-out') !== v) sc.style.setProperty('--eo-sb-out', v);
    if (sc.style.getPropertyValue('--eo-sb-t') !== t) sc.style.setProperty('--eo-sb-t', t);
    if (sc.style.getPropertyValue('--eo-sb-b') !== b) sc.style.setProperty('--eo-sb-b', b);
    if (!sc.hasAttribute('data-eo-sb-edge')) sc.setAttribute('data-eo-sb-edge', '');
    sbEl = sc;
  }
  function polePads() {
    const card = document.querySelector(SEL.prompt)?.querySelector(SEL.composerCard);
    const pm = card?.querySelector(SEL.pm);
    const cl = html.classList, row = cl.contains('eo-pline') || (cl.contains('eo-full') && !cl.contains('eo-open'));
    if (pm) poleSbEdge(card, pm, row); else poleSbOff();
    const sc = pm?.closest(SEL.promptInput);
    // Поле без .epitaxy-prompt-input (новая сессия /code) — отступы, оставшиеся от чата, снимаем: CSS 22 ставит их и на
    // прокрутку с полосой, а здесь их никто не меряет.
    if (!sc || !card.contains(sc)) { if (pm) polePadOff(); return; }
    if (row || card.querySelector('[data-eo-floor]')) { polePadOff(); return; }
    const c = card.getBoundingClientRect(), p = pm.getBoundingClientRect();
    if (!(c.width > 100) || !p.width) return; // поле скрыто — держим поставленное
    poleW = c.width;
    const cs = getComputedStyle(sc), f = poleFit(c.width);
    const ps = `${polePadNext(parseFloat(cs.paddingInlineStart) || 0, p.left - c.left, f.left)}px`;
    const pe = `${polePadNext(parseFloat(cs.paddingInlineEnd) || 0, c.right - p.right, f.right)}px`;
    if (html.style.getPropertyValue('--eo-pole-ps') !== ps) html.style.setProperty('--eo-pole-ps', ps);
    if (html.style.getPropertyValue('--eo-pole-pe') !== pe) html.style.setProperty('--eo-pole-pe', pe);
    if (!html.hasAttribute('data-eo-pole-pad')) html.setAttribute('data-eo-pole-pad', '');
  }
  D.onStart(() => D.step('polePads', polePads, { after: 'fullView' }));
  // Этаж раскрытого поля (feat/fullview.js pminView) — те же отступы: fit(ширина рамки) — { left, right, pad }, px (pad —
  // «Отступ» шрифта внутри редактора: начало текста — left + pad). pads — короткий проход поля (core/loop.js polePass).
  // feedLook(icon) и feedFonts() — строки «Шрифт ленты ›» меню «Оформление» (feat/themes-menu.js): ступени ленты
  // его вида (icon — его значки) и пункты шрифтов ленты — те же, что у меню «Шрифт ленты» из меню сообщения ниже.
  D.pole = { fit: (w) => { poleW = w; return { ...poleFit(w), pad: poleFpad() }; }, pads: polePads,
    feedLook: (icon) => lookList('chat', icon), feedFonts: () => fontItems('chat'), stepRow }; // stepRow — и «Скрины» (feat/uizoom-2.js)

  // «Отступы» ставит polePads полю открытого чата (первое .epitaxy-chat-panel .epitaxy-prompt) — у других полей пункта нет.
  const poleOwn = (ed) => !!document.querySelector(SEL.prompt)?.querySelector(SEL.composerCard)?.contains(ed);

  // Поле ввода — зона 8 pole: 4000 + 10 × 8 + 0.
  signal.addEventListener('abort', D.menu.context.add({
    id: 'pole-edit', prio: 4080,
    match: (e) => {
      const ed = e.target.closest(SEL.promptEdAny);
      return ed && { ed, anchor: ed, range: selIn(ed) };
    },
    items: (ctx) => {
      const has = !!ctx.range;
      return [
        { id: 'cut', icon: 'pmCut', label: D.t('Вырезать', 'Cut'), disabled: !has, run: () => cutCopy(ctx, 'cut') },
        { id: 'copy', icon: ic('copy'), label: D.T.copy, disabled: !has, run: () => cutCopy(ctx, 'copy') },
        { id: 'paste', icon: 'pmPaste', label: D.t('Вставить', 'Paste'), run: () => paste(ctx) },
        { sep: true },
        { id: 'align', icon: ic(justifyOn() ? 'alignJustify' : 'alignLeft'), label: D.t('Выравнивание', 'Align'), value: () => alignName(justifyOn()),
          sub: () => [true, false].map((on) => ({ id: on ? 'align-justify' : 'align-left', icon: ic(on ? 'alignJustify' : 'alignLeft'),
            label: alignName(on), check: justifyOn() === on, run: () => setJustify(on) })) },
        // r26-pole-otstupy: та же вылетка, что «Оформление → Отступы ›»
        // (D.uizoom.padRows), но отступы — самого поля (r40-pole-otstupy: POLE_PADS выше), не полей ленты.
        // Значение у строки — оба числа, после нажатия свежее.
        poleOwn(ctx.ed) && { id: 'pads', icon: ic('margins'), label: D.t('Отступы', 'Margins'), value: () => D.uizoom.padsVal(POLE_PADS),
          build: (sub) => sub.append(...D.uizoom.padRows(ic, () => {
            const v = sub.parentElement?.querySelector(':scope > [data-eo-sub="pads"] > .eo-ctx-val');
            if (v) v.textContent = D.uizoom.padsVal(POLE_PADS);
          }, POLE_PADS)) },
        { id: 'font', icon: ic('fontA'), label: D.t('Шрифт', 'Font'), value: () => face(D.fonts.fontOf('input')), sub: () => fontItems('input'), build: lookRows('input') },
      ].filter(Boolean);
    },
    build: (m) => { const b = m.querySelector('[data-eo-item="paste"]'); if (b) pasteState(b); },
  }));

  /* Лента (r20-pole, ~): правая кнопка
     по сообщению — родное меню claude.ai, сверху наш пункт «Шрифт ленты ›» (kit/menu-inject.js: сверху, со значком, под
     ним полоса, стрелка «›» — more). Подменю — наше меню сбоку от строки (r25-shrift): те же
     строки, что «Шрифт ›» поля, для области «Лента чата» (Размер, Отступ — поля ленты, Межстрочный, Яркость, шрифт
     darhanio.font.chat; r21-lenta-menu). */
  signal.addEventListener('abort', D.menu.inject.add({
    id: 'feed-font', menu: 'any', prio: 5,
    // цель правой кнопки у родного меню сообщения — не сам текст, а служебный узел claude.ai в теле колонки чата (рядом с
    // лентой, не в ней): поэтому колонка чата, а не лента; кнопки «⋯» (trig), карточки файлов и поле — мимо
    match: (c) => !c.trig && !!c.src?.closest?.(SEL.chatPanelSel) && !c.src.closest(SEL.fileCard) && !c.src.closest(SEL.promptEdAny),
    // r25-shrift: подменю — сбоку от строки, родное
    // меню остаётся (kit/menu-inject.js, more). Имя — «Шрифт ленты», как в «Оформлении» и меню пустого места ленты
    // Якорь — строка: прокрутка ленты меню не закрывает (feat/viewer-8.js — закрывает то, что двигает якорь).
    items: () => [{ id: 'feed-font', icon: ic('fontA'), label: D.t('Шрифт ленты', 'Feed font'), tip: D.t('Размер, отступ, яркость', 'Size, padding, brightness'), more: true,
      run: (e, c, o) => D.menu.open({ id: 'feed-font', anchor: o.anchor, place: 'side', focus: o.kb, onClose: o.onClose,
        label: D.t('Шрифт ленты', 'Feed font'), items: fontItems('chat'), build: lookRows('chat') }) }],
  }));

  /* пустое место ленты (между строками, ниже последней — там, где нет ни строки под закладку, ни текста) — наше
     меню ленты вместо меню Chrome: «Выравнивание ›», «Отступы ›», «Шрифт ленты ›» (те же вылетки, что у поля ввода, но
     для ленты), «Масштаб ›». Слушатель — всплытие на окне, как C13 (feat/bookmarks-2.js): срабатывает после claude.ai и
     всех ранних (capture); событие уже погашено — меню открыл кто-то из них (claude.ai у сообщения, боковые поля, волны,
     вложения) — не трогаем. Строка ленты под
     точкой — меню закладки (bmAt), текст, ссылка, картинка, код, свёртка, кнопка и выделение — меню Chrome, как было. */
  const onText = (x, y) => {
    const c = document.caretRangeFromPoint?.(x, y), n = c?.startContainer;
    if (n?.nodeType !== 3) return false;
    const r = document.createRange();
    for (const o of [c.startOffset - 1, c.startOffset]) {
      if (o < 0 || o >= n.length) continue;
      r.setStart(n, o); r.setEnd(n, o + 1);
      for (const q of r.getClientRects()) if (x >= q.left - 2 && x <= q.right + 2 && y >= q.top - 2 && y <= q.bottom + 2) return true;
    }
    return false;
  };
  // Пункты меню ленты — одни на пустое место и меню закладки на строке ленты (feat/bookmarks-2.js, D.pole.feedItems).
  const feedItems = () => [
    { id: 'align', icon: ic(D.align.justifyOn() ? 'alignJustify' : 'alignLeft'), label: D.t('Выравнивание', 'Align'), value: () => alignName(D.align.justifyOn()),
      sub: () => [true, false].map((on) => ({ id: on ? 'align-justify' : 'align-left', icon: ic(on ? 'alignJustify' : 'alignLeft'),
        label: alignName(on), check: D.align.justifyOn() === on, run: () => D.align.setJustify(on) })) },
    { id: 'pads', icon: ic('margins'), label: D.t('Отступы', 'Margins'), value: () => D.uizoom.padsVal(), build: (sub) => sub.append(...D.uizoom.padRows(ic, padsFresh)) },
    // «Шрифт ленты» — как пункт в родном меню сообщения (выше): одно название в ленте
    { id: 'font', icon: ic('fontA'), label: D.t('Шрифт ленты', 'Feed font'), value: () => face(D.fonts.fontOf('chat')), sub: () => fontItems('chat'), build: lookRows('chat') },
    { id: 'zoom', icon: 'uz-in', label: D.t('Масштаб', 'Zoom'), sub: () => D.uizoom.zoomMenuItems(), build: D.uizoom.zoomBuild },
  ];
  D.pole.feedItems = feedItems;
  const FEED_OWN = 'a[href], img, video, canvas, svg, button, input, textarea, select, [contenteditable="true"], [role="button"], [role="menu"], [role="dialog"], pre, code, .epitaxy-codeblock, details, summary';
  addEventListener('contextmenu', (e) => {
    const t = e.target;
    if (e.defaultPrevented || e.shiftKey || e.altKey || !(t instanceof Element) || t.closest(FEED_OWN)) return; // правило 13: с Shift/Option — меню Chrome
    const x = e.clientX, y = e.clientY, s = D.bm.bmFeed(x, y, t), col = s?.closest(SEL.chatPanelSel);
    if (!col || D.bm.bmAt(x, y, t) || onText(x, y) || String(getSelection() || '').trim()) return;
    e.preventDefault();
    D.menu.open({
      id: 'feed-empty', at: { x, y }, anchor: col, // якорь — колонка чата: подкрутка ленты меню не закрывает
      items: feedItems(),
      build: (m) => m.append(D.el('div', { class: 'eo-ctx-hint' }, D.t('⇧ + правая кнопка — меню Chrome', '⇧ + right-click for Chrome’s menu'))), // как у меню закладки
    });
  }, { signal });
})();
