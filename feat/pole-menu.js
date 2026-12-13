// feat/pole-menu.js — правая кнопка в поле ввода: наше меню «Вырезать, Копировать, Вставить» и «Шрифт ›» (размер, отступ, яркость и шрифт поля); «Шрифт ›» в меню правой кнопки ленты.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.KEYS, D.SEL, D.T, D.el, D.html, D.icon, D.menu, D.on, D.onStart, D.pct, D.signal, D.step, D.t,
//   feat/fonts.js (D.fonts.panelFontLoad, D.fonts.fontOf, D.fonts.setFont +2),
//   feat/html.js (D.hv.hvIcon, D.hv.HV_ICONS), core/store.js (D.store.get, D.store.set),
//   feat/uizoom-2.js (D.uizoom.padsVal, D.uizoom.padRows), kit/toast.js (D.ui.toast), feat/tiles.js (D.tiles.domSid),
//   core/loop.js (D.loop.schedule), kit/cols.js (D.cols.pads).
// Зовут: feat/uizoom.js ×1, feat/attach-menu.js ×1.
// Отдаёт D.pole: stepRow.
// Отдаёт D.pole: stepRow.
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
    const sid = D.tiles.domSid();
    let list;
    try { list = await navigator.clipboard.read(); }
    catch { if (!signal.aborted) D.ui.toast(clipboardTip(pasteKey), 3000); return; }
    const failed = () => D.ui.toast(D.t(`Не удалось вставить. Попробуйте ${pasteKey}`, `Couldn’t paste. Try ${pasteKey}`), 3500);
    let dt;
    try { dt = new DataTransfer(); } catch { return failed(); }
    for (const it of list) {
      // В одном ClipboardItem несколько форматов одного снимка. Вложение нужно одно.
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
  function stepRow({ label, icon, title, tips, get, step, min, max, def, fmt }) {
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
    const name = D.el('span', null, label);
    const row = D.el('div', { class: 'eo-ctx-item eo-pf-size', role: 'group', 'aria-label': label, title },
      mark(), icon instanceof Node ? icon : ic(icon), name, step1); // узел — значок из D.icon («Масштаб», feat/uizoom.js)
    row.eoLang = refresh;
    refresh();
    return row;
  }
  // r21-yazyk4: число с единицей («100 %», «0 пкс») и «Вернуть …» собраны из слова и числа — у строки нет пары D.t,
  // relabel (kit/text.js) их не переводит; открытое меню пересобирает их по смене языка тем же refresh.
  D.on('lang', () => { for (const r of document.querySelectorAll('.eo-pf-size')) r.eoLang?.(); });
  D.pole = { stepRow }; // та же строка «Масштаб − 100 % +» в меню масштаба (feat/uizoom.js zoomBuild, r25-shrift)
  /* r21-lenta-menu: «Отступ»
     ленты — как у поля, от краёв в пкс: поля ленты слева и справа вместе, та же настройка, что «Оформление →
     Отступы» (feat/uizoom-2.js feedGet / feedSet, шаг FEED_STEP; разные стороны — сдвигаются обе, разница остаётся).
     Не уже колонки луп (FEED_MIN.left); тексту некуда сужаться — «+» гаснет (feedRoom). Колонки скрыты (масштаб от 140 %
     или выбор человека) — ступени те же: поля от узкого COLS_PAD, добавка сверх обычных (r24-otstupy, feedSide).
     Межстрочный — своей строкой (D.fonts.LOOK.pad.chat). */
  function feedPadRow(tips) {
    const U = D.uizoom;
    const both = (d) => { for (const s of ['left', 'right']) U.feedSet(s, d ? U.feedGet(s) + d * U.FEED_STEP : U.FEED_DEF[s]); };
    return stepRow({ label: D.t('Отступ', 'Padding'), icon: 'fontPad', title: D.t('Поля ленты слева и справа', 'Feed margins, left and right'),
      tips, get: () => U.feedGet('left'), step: both,
      min: () => U.FEED_MIN.left, max: () => (U.feedRoom() ? U.FEED_MAX : U.feedGet('left')),
      def: U.FEED_DEF.left, fmt: (n) => `${n}${D.t(' пкс', ' px')}` });
  }
  const lookRows = (area) => (sub) => {
    const F = D.fonts;
    const sizeTip = area === 'chat' ? D.t('Текст ленты', 'Feed text')
      : html.classList.contains('eo-dock') ? D.t('Текст поля и панели', 'Box and panel text') : D.t('Текст поля', 'Box text');
    const look = (kind, label, icon, tips) => {
      const s = F.LOOK[kind][area];
      return stepRow({ label, icon, title: s.hint, tips, get: () => F.lookOf(kind, area), step: (d) => F.lookStep(kind, area, d),
        min: s.min, max: s.max, def: s.def, fmt: (n) => F.lookText(kind, area, n) });
    };
    const more = [D.t('Меньше', 'Less'), D.t('Больше', 'More')];
    sub.prepend(
      // размер области — тот же, что ползунок «Дополнительно → Шрифты → Размер шрифта»; 70…150 %
      stepRow({ label: D.t('Размер', 'Size'), icon: 'sizeA', title: sizeTip,
        tips: [D.t('Мельче', 'Smaller'), D.t('Крупнее', 'Larger')], get: () => F.sizeOf(area), step: (d) => F.sizeStep(area, d),
        min: F.FS_MIN, max: F.FS_MAX, def: F.FS_DEFAULT, fmt: (n) => D.pct(n) }),
      ...(area === 'chat' ? [feedPadRow(more), look('pad', D.t('Межстрочный', 'Line spacing'), 'fontLead', more)]
        : [look('pad', D.t('Отступ', 'Padding'), 'fontPad', more)]),
      look('bright', D.t('Яркость', 'Brightness'), 'fontBright', [D.t('Тусклее', 'Dimmer'), D.t('Ярче', 'Brighter')]),
      D.el('div', { class: 'eo-ctx-sep' }));
  };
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
  D.KEYS.add('pole', { 'darhanio.align.pole': { where: 'local' } }); // нет — по ширине, 'left' — слева
  const ALIGN_KEY = 'darhanio.align.pole';
  const justifyOn = () => D.store.get(ALIGN_KEY) !== 'left';
  const setJustify = (on) => { D.store.set(ALIGN_KEY, on ? null : 'left'); D.loop.schedule(); };
  addEventListener('storage', (e) => { if (e.key === ALIGN_KEY || e.key === null) D.loop.schedule(); }, { signal });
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
        // r26-pole-otstupy: вид — как «Оформление → Отступы ›» (D.uizoom.padRows).
        // r28-pole-otstupy: двигает само поле (D.cols.pads, kit/cols.js), не поля ленты. Значение у строки — оба числа, после нажатия свежее.
        { id: 'pads', icon: ic('margins'), label: D.t('Отступы', 'Margins'), value: () => D.uizoom.padsVal(D.cols.pads),
          build: (sub) => sub.append(...D.uizoom.padRows(ic, () => {
            const v = sub.parentElement?.querySelector(':scope > [data-eo-sub="pads"] > .eo-ctx-val');
            if (v) v.textContent = D.uizoom.padsVal(D.cols.pads);
          }, D.cols.pads)) },
        { id: 'font', icon: ic('fontA'), label: D.t('Шрифт', 'Font'), value: () => face(D.fonts.fontOf('input')), sub: () => fontItems('input'), build: lookRows('input') },
      ];
    },
    build: (m) => { const b = m.querySelector('[data-eo-item="paste"]'); if (b) pasteState(b); },
  }));

  /* Лента (r20-pole, ~): правая кнопка
     по сообщению — родное меню claude.ai, сверху наш пункт «Шрифт ›» (до r25-shrift — «Шрифт ленты»; kit/menu-inject.js:
     сверху, со значком, под ним полоса, стрелка «›» — more). Подменю — наше меню сбоку от строки (r25-shrift): те же
     строки, что «Шрифт ›» поля, для области «Лента чата» (Размер, Отступ — поля ленты, Межстрочный, Яркость, шрифт
     darhanio.font.chat; r21-lenta-menu). */
  signal.addEventListener('abort', D.menu.inject.add({
    id: 'feed-font', menu: 'any', prio: 5,
    // цель правой кнопки у родного меню сообщения — не сам текст, а служебный узел claude.ai в теле колонки чата (рядом с
    // лентой, не в ней): поэтому колонка чата, а не лента; кнопки «⋯» (trig), карточки файлов и поле — мимо
    match: (c) => !c.trig && !!c.src?.closest?.(SEL.chatPanelSel) && !c.src.closest(SEL.fileCard) && !c.src.closest(SEL.promptEdAny),
    // r25-shrift: «Шрифт ленты» → «Шрифт» (рядом «Масштаб» — лупа, тут — «Aa»: крупнее и мельче
    // буквы ленты, отдельно от масштаба страницы); подменю — сбоку от строки, родное меню остаётся (kit/menu-inject.js,
    // more). Якорь — строка: прокрутка ленты меню не закрывает (feat/viewer-8.js — закрывает только то, что двигает якорь).
    items: () => [{ id: 'feed-font', icon: ic('fontA'), label: D.t('Шрифт', 'Font'), tip: D.t('Размер, отступ, яркость', 'Size, padding, brightness'), more: true,
      run: (e, c, o) => D.menu.open({ id: 'feed-font', anchor: o.anchor, place: 'side', focus: o.kb, onClose: o.onClose,
        label: D.t('Шрифт', 'Font'), items: fontItems('chat'), build: lookRows('chat') }) }],
  }));
  // Строка «− N +» — и у «Размер скриншотов ›» правой кнопкой по скрину ленты (feat/attach-menu.js, r25-skriny): тот же вид.
  D.pole = { stepRow };
})();
