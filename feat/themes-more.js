// feat/themes-more.js — меню «Оформление»: «Дополнительно ›» (шрифты, поля ленты, разбор сообщений, стоп двойным Esc, линия со временем, проявление кнопок, карточка «Продолжить», значок расширения) и «Лаборатория ›» (два окна, имя по дате).
// Распил-2 r5-temy из feat/themes-svoy.js (бывш. content.js «18б. Тема «Стекло»»).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/31-themes.css, css/41-themes.css, css/61-themes.css.
// Опоры: D.on, D.onStart, D.pct, D.relabel, D.t, feat/fonts.js (D.fonts.setFont, D.fonts.fontOf, D.fonts.UI_FONTS +3),
//   feat/feed-2.js (D.feed.wavesOn, D.feed.setWaves, D.feed.WAVE_COLORS +3),
//   feat/improve.js (D.improve.improveOn, D.improve.setImproveOn, D.improve.IMPROVE_MINS +2),
//   feat/chatday.js (D.chatday.dayName, D.chatday.chatDayOn, D.chatday.CHATDAY_KEY +2),
//   feat/file-nums.js (D.cn.FEED_IMG, D.cn.feedImg), feat/feed-align.js (D.align.justifyOn, D.align.setJustify),
//   feat/fullview.js (D.fullview.escGuardOn, D.fullview.setEscGuard), feat/sync.js (D.sync.syncOn, D.sync.setSync),
//   feat/ext-2.js (D.ext.labOn, D.ext.labSet), core/store-2.js (D.store.lookGet, D.store.lookPut),
//   feat/limits.js (D.limits.WM_TEXT_KEY, D.limits.weekUsage), feat/viewer-8.js (D.viewer.numSet),
//   feat/uizoom.js (D.uizoom.nearR), core/loop.js (D.loop.schedule).
// Зовут: feat/themes-menu.js ×1.
// Отдаёт D.svoy: moreRows.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - отдельно от каркаса меню (feat/themes-menu.js): тут строки чужих зон (D.fonts, D.improve, D.sync, D.feed,
//     D.chatday, D.limits) — их владельцы правят свою строку здесь, не задевая каркас и «Цвета».
//   - помощники каркаса (subRow, newFly, layout, checkEl, icon) приходят объектом ctx: они живут в замыкании одного
//     открытия меню (цепочка панелей). Свои помощники строк — withSub, withVal, switchRow, flyHead, hrEl — здесь.
//   - у каждой строки серой строкой — польза, не поведение; «Перенести оформление» убран. Скрытые линии и надпись — первой строкой «Показать …».
// Камни:
//   - новый пункт — помощниками switchRow, subRow, withVal; ключ — D.KEYS.add и D.store в своём файле. Строки,
//     что пишут localStorage напрямую (improve, chatday), — старое, не образец. Рецепт — docs/OFORMLENIE.md.
//   - строки собираются при каждом открытии меню, подменю их только показывает; eoVal() — обновить «Вкл / Выкл».
// Проверка: tools/test/zones/temy/ (шрифты от левой панели и от шапки), tools/test/zones/teksty/chatday.js.
// Образец вызова (только из каркаса меню, feat/themes-menu.js):
//   m.append(...D.svoy.moreRows(ctx)); // строки «Дополнительно ›» и «Лаборатория ›»
(() => {
  const D = globalThis.Darhanio;
  // r21-yazyk4: ползунки «Шрифты» открытой панели — число с единицей по смене языка заново (sliders, l.eoLang)
  D.onStart(() => D.on('lang', () => { for (const l of document.querySelectorAll('.eo-fs-sl > .eo-wave-sl-row')) l.eoLang?.(); }));
  // ctx — помощники одного открытия меню из feat/themes-menu.js (toggleThemeMenu).
  function moreRows(ctx) {
    const { subRow, newFly, layout, checkEl, icon } = ctx;
    /* «Шрифты ›»: четыре области, справа у каждой — выбранный шрифт им самим; область → список: «По умолчанию»
       и шрифты UI_FONTS (раздел 43), каждое имя — своим шрифтом. Выбор сразу на странице, меню не закрывается. */
    const { t } = D;
    const fontName = (f) => (f ? f.name : t('По умолчанию', 'Default'));
    const openFonts = (row, area) => {
      const fly = newFly(2, row);
      fly.dataset.eoFonts = area.id;
      const mk = (f) => {
        const it = document.createElement('button');
        it.type = 'button';
        it.className = 'eo-theme-item eo-input-item eo-font-item';
        it.setAttribute('role', 'menuitemradio');
        it.dataset.eoFont = f ? f.id : '';
        const nm = document.createElement('span'); nm.className = 'eo-theme-name'; nm.textContent = fontName(f);
        if (f) nm.style.fontFamily = f.css;
        const ck = checkEl();
        it.append(nm, ck);
        it.addEventListener('click', (e) => {
          e.preventDefault(); e.stopPropagation();
          D.fonts.setFont(area.id, f?.id || null);
          for (const x of fly.querySelectorAll('[data-eo-font]')) x.setAttribute('aria-checked', String(x.dataset.eoFont === (D.fonts.fontOf(area.id)?.id || '')));
          row.eoVal();
        });
        it.setAttribute('aria-checked', String((D.fonts.fontOf(area.id)?.id || '') === it.dataset.eoFont));
        return it;
      };
      fly.append(flyHead(area.name), mk(null));
      for (const f of D.fonts.UI_FONTS) {
        if (!D.fonts.fontHere(f)) continue;
        if (f.sep) fly.append(hrEl());
        fly.append(mk(f));
      }
      document.body.append(fly);
      layout('');
    };
    /* «Размер шрифта»: под областями — ползунок у каждой, 70…150 %, шаг 5 (D.fonts.sizeOf / setSize).
       Вид — как ползунки «Линии со временем»; двойной щелчок — по умолчанию. Ниже — «Отступ» и «Яркость» ленты и поля
       ввода (r20-pole, D.fonts.lookOf / lookSet): те же ползунки, у обеих областей одна раскладка. */
    // r24-ugol: из «Шрифтов» выше — ими же «Проявление кнопок ›»; fly — панель подменю, черта — только под строками.
    const sliders = (fly, head, areas, sc, get, set, fmt) => {
      const box = document.createElement('div'); box.className = 'eo-fs-sl'; // не eo-wave-sl: feat/feed-2.js перезаписывает его ползунки
      const hn = flyHead(head);
      for (const a of areas) {
        const s = sc(a.id);
        const l = document.createElement('label'); l.className = 'eo-wave-sl-row';
        const nm = document.createElement('span'); nm.textContent = a.name;
        if (s.hint) l.title = s.hint;
        const out = document.createElement('output');
        const inp = document.createElement('input');
        inp.type = 'range'; inp.min = String(s.min); inp.max = String(s.max); inp.step = String(s.step);
        inp.dataset.eoFs = a.id;
        const aria = () => inp.setAttribute('aria-label', `${hn.textContent}: ${a.name}`); // заголовок — с узла: relabel его уже перевёл
        aria();
        const tip = () => { inp.title = t(`Двойной щелчок — ${fmt(a.id, s.def)}`, `Double-click: ${fmt(a.id, s.def)}`); };
        tip();
        const sync = () => { const n = get(a.id); if (document.activeElement !== inp) inp.value = String(n); out.textContent = fmt(a.id, n); };
        l.eoLang = () => { tip(); sync(); aria(); }; // «100 %», «0 пкс», «Отступ: Поле ввода» собраны — по смене языка заново (r21-yazyk4, r21-yazyk5)
        inp.addEventListener('input', () => { set(a.id, +inp.value); sync(); });
        inp.addEventListener('dblclick', (e) => { e.preventDefault(); set(a.id, s.def); inp.value = String(s.def); sync(); });
        for (const ty of ['click', 'pointerdown']) inp.addEventListener(ty, (e) => e.stopPropagation());
        l.append(nm, out, inp);
        box.append(l);
        sync();
      }
      box.addEventListener('keydown', (e) => { if (e.key !== 'Escape' && e.key !== 'Tab') e.stopPropagation(); });
      fly.append(...(fly.childElementCount ? [hrEl()] : []), hn, box);
    };
    const fontRow = subRow(t('Шрифты', 'Fonts'), (row) => {
      D.fonts.panelFontLoad(); // «Source Serif 4» в списке — самим шрифтом
      const fly = newFly(1, row); // уровень = уровню строки «Шрифты ›» (1): по нему hoverLevel панели — иначе наведение на область закрывало саму панель (r17-temy-menu)
      fly.dataset.eoFontAreas = '1';
      for (const a of D.fonts.FONT_AREAS) {
        const r = subRow(a.name, (r2) => openFonts(r2, a), 2, a.id === 'ui' ? 'panels' : a.id);
        const v = document.createElement('span'); v.className = 'eo-theme-ver eo-more-val eo-font-val';
        r.querySelector('.eo-input-arrow').before(v);
        r.eoVal = () => { const f = D.fonts.fontOf(a.id); v.textContent = fontName(f); v.style.fontFamily = f ? f.css : ''; };
        r.eoVal();
        fly.append(r);
      }
      const F = D.fonts;
      sliders(fly, t('Размер шрифта', 'Font size'), F.FONT_AREAS, () => ({ min: F.FS_MIN, max: F.FS_MAX, step: F.FS_STEP, def: F.FS_DEFAULT }),
        F.sizeOf, F.setSize, (id, n) => D.pct(n));
      const look = F.FONT_AREAS.filter((a) => F.LOOK_AREAS.includes(a.id));
      // r21-lenta-menu: «Отступ» ленты — её поля («Оформление → Отступы», меню «Шрифт ленты»); межстрочный ленты — своим заголовком
      for (const [kind, head, ids] of [['pad', t('Отступ', 'Padding'), ['input']], ['pad', t('Межстрочный', 'Line spacing'), ['chat']], ['bright', t('Яркость', 'Brightness')]]) {
        sliders(fly, head, ids ? look.filter((a) => ids.includes(a.id)) : look, (id) => F.LOOK[kind][id], (id) => F.lookOf(kind, id), (id, n) => F.lookSet(kind, id, n), (id, n) => F.lookText(kind, id, n));
      }
      document.body.append(fly);
      layout('');
    }, 1, 'font');
    /* в «Дополнительно» четыре пункта, у каждого серой строкой — что он делает:
       «Улучшение текста ›» (вкл/выкл и с какой длины — одно подменю, раздел 55), «Связать окна чата» (бывш. «Окна
       вместе», раздел 57), «Разделители ›» (показ, цвет, прозрачность, оттенок — одно подменю, раздел 59) и под чертой
       «Перенести оформление ›» (бывш. «Применить»). Строки строим здесь, подменю их только показывает; Esc и
       щелчок мимо закрывают всё меню, как остальные подменю; щелчок по пункту меню не закрывает.
       имена и
       пояснения — польза; «Перенести оформление» убран. */
    const onOff = (on) => (on ? t('Вкл', 'On') : t('Выкл', 'Off'));
    // Пояснение серой строкой под именем (как у «Мой цвет»).
    const withSub = (row, text) => {
      const nm = row.querySelector('.eo-theme-name');
      const txt = document.createElement('span'); txt.className = 'eo-svoy-txt';
      const sub = document.createElement('small'); sub.className = 'eo-svoy-sub eo-more-sub'; sub.textContent = text;
      nm.replaceWith(txt); txt.append(nm, sub);
      row.classList.add('eo-more-row');
      return row;
    };
    // Значение справа у строки с подменю («Вкл» / «Выкл») — перед шевроном; row.eoVal() — обновить.
    const withVal = (row, get) => {
      const v = document.createElement('span'); v.className = 'eo-theme-ver eo-more-val'; v.textContent = get();
      row.querySelector('.eo-input-arrow').before(v);
      row.eoVal = () => { v.textContent = get(); };
      return row;
    };
    // Переключатель: значок, имя, пояснение, тумблер справа.
    const switchRow = (cls, ic, name, sub, isOn, flip) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `eo-theme-item ${cls}`;
      b.setAttribute('role', 'menuitemcheckbox');
      b.setAttribute('aria-checked', String(isOn()));
      const nm = document.createElement('span'); nm.className = 'eo-theme-name'; nm.textContent = name;
      const sw = document.createElement('span'); sw.className = 'eo-switch'; sw.append(document.createElement('span'));
      b.append(icon(ic), nm, sw);
      if (sub) withSub(b, sub);
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); flip(b); });
      return b;
    };
    const flyHead = (text) => { const d = document.createElement('div'); d.className = 'eo-more-head'; d.textContent = text; return d; };
    const hrEl = () => { const d = document.createElement('div'); d.className = 'eo-theme-sep'; return d; };
    // «Разбирать мои сообщения ›» (бывш. «Разбор по пунктам», «Улучшение текста»): переключатель и порог длины
    // человеческими словами (число знаков — серой строкой). Имя и подписи без «не»; по умолчанию вкл (feat/improve.js).
    withSub(fontRow, t('Шрифт и размер по областям', 'Font and size per area'));
    const improveRow = withVal(withSub(subRow(t('Разбирать мои сообщения', 'Organize my messages'), (row) => {
      const fly = newFly(1, row);
      fly.dataset.eoImprove = '1';
      const sw = switchRow('eo-improve-sw', 'improve', t('Разбирать мои сообщения', 'Organize my messages'), t('Отдельный запрос к Claude расходует лимит подписки', 'A separate Claude request counts toward your plan limit'),
        D.improve.improveOn, (b) => {
          D.improve.setImproveOn(!D.improve.improveOn());
          b.setAttribute('aria-checked', String(D.improve.improveOn()));
          improveRow.eoVal();
        });
      sw.title = t('Claude получает ваш текст целиком', 'Claude gets your full text');
      fly.append(sw, hrEl(), flyHead(t('Минимальная длина сообщения', 'Minimum message length')));
      const IMPROVE_WORDS = {
        200: t('Пара предложений', 'Two sentences'), 300: t('Короткий абзац', 'Short paragraph'), 500: t('Абзац', 'Paragraph'),
        800: t('Пара абзацев', 'Two paragraphs'), 1000: t('Полстраницы', 'Half a page'), 1500: t('Почти страница', 'Almost a page'),
      };
      for (const n of D.improve.IMPROVE_MINS) {
        const it = document.createElement('button');
        it.type = 'button';
        it.className = 'eo-theme-item eo-input-item';
        it.setAttribute('role', 'menuitemradio');
        it.setAttribute('aria-checked', String(D.improve.improveMin() === n));
        it.dataset.eoMin = String(n);
        const nm = document.createElement('span'); nm.className = 'eo-theme-name'; nm.textContent = IMPROVE_WORDS[n] || t(`${n} знаков`, `${n} characters`);
        const ck = checkEl();
        it.append(icon('ruler'), nm, ck);
        withSub(it, t(`от ${n} знаков${n === 300 ? ' · обычно' : ''}`, `${n}+ characters${n === 300 ? ' · default' : ''}`));
        it.addEventListener('click', (e) => {
          e.preventDefault(); e.stopPropagation();
          try { if (n === 300) localStorage.removeItem(D.improve.IMPROVE_MIN_KEY); else localStorage.setItem(D.improve.IMPROVE_MIN_KEY, String(n)); } catch {}
          for (const x of fly.querySelectorAll('[data-eo-min]')) x.setAttribute('aria-checked', String(D.improve.improveMin() === Number(x.dataset.eoMin)));
        });
        fly.append(it);
      }
      document.body.append(fly);
      layout('');
    }, 1, 'improve'), t('Длинные раскладывать по пунктам', 'Long ones become a short list')), () => onOff(D.improve.improveOn()));
    /* «Размер скриншотов ›» (r25-skriny): ползунок картинок и роликов в сообщениях ленты, 50…200 %, шаг 10, двойной щелчок —
       100 % (D.cn.numCfg.feed, feat/file-nums.js); то же — правой кнопкой по скрину ленты (feat/attach-menu.js). Вид —
       как ползунки «Шрифты → Размер шрифта», значение справа у строки — как у «Выравнивание». */
    const shotsRow = withVal(withSub(subRow(t('Размер скриншотов', 'Screenshot size'), (row) => {
      const fly = newFly(1, row);
      fly.dataset.eoShots = '1';
      const F = D.cn.FEED_IMG;
      const box = document.createElement('div'); box.className = 'eo-fs-sl';
      const l = document.createElement('label'); l.className = 'eo-wave-sl-row';
      const nm = document.createElement('span'); nm.textContent = t('В ленте', 'In the feed');
      const out = document.createElement('output');
      const inp = document.createElement('input');
      inp.type = 'range'; inp.min = String(F.min); inp.max = String(F.max); inp.step = String(F.step);
      inp.dataset.eoShots = '1';
      const set = (n) => { D.viewer.numSet({ feed: n }); shotsRow.eoVal(); };
      const sync = () => { const n = D.cn.feedImg(); if (document.activeElement !== inp) inp.value = String(n); out.textContent = D.pct(n); };
      // число с единицей и «Двойной щелчок — 100 %» собраны — по смене языка заново (l.eoLang, как у ползунков «Шрифты»)
      l.eoLang = () => {
        inp.setAttribute('aria-label', t('Размер скриншотов в ленте', 'Screenshot size in the feed'));
        inp.title = t(`Двойной щелчок — ${D.pct(F.def)}`, `Double-click: ${D.pct(F.def)}`);
        sync();
      };
      inp.addEventListener('input', () => { set(+inp.value); sync(); });
      inp.addEventListener('dblclick', (e) => { e.preventDefault(); set(F.def); inp.value = String(F.def); sync(); });
      for (const ty of ['click', 'pointerdown']) inp.addEventListener(ty, (e) => e.stopPropagation());
      l.append(nm, out, inp);
      box.append(l);
      box.addEventListener('keydown', (e) => { if (e.key !== 'Escape' && e.key !== 'Tab') e.stopPropagation(); });
      l.eoLang();
      fly.append(box);
      document.body.append(fly);
      layout('');
    }, 1, 'image'), t('Картинки в ленте чата', 'Images in the chat feed')), () => D.pct(D.cn.feedImg()));
    // «Выравнивание ›» — текст ответов по ширине (по умолчанию) или слева (feat/feed-align.js): подменю с галочкой,
    // как порог у «Разбирать мои сообщения», значение справа — выбранное.
    const alignName = (on) => (on ? t('По ширине', 'Justify') : t('Слева', 'Left'));
    const alignRow = withVal(withSub(subRow(t('Выравнивание', 'Align'), (row) => {
      const fly = newFly(1, row);
      fly.dataset.eoAlign = '1';
      fly.append(flyHead(t('Текст ответов', 'Answer text')));
      for (const on of [true, false]) {
        const it = document.createElement('button');
        it.type = 'button';
        it.className = 'eo-theme-item eo-input-item';
        it.setAttribute('role', 'menuitemradio');
        it.setAttribute('aria-checked', String(D.align.justifyOn() === on));
        it.dataset.eoAlignJustify = on ? '1' : '0';
        const nm = document.createElement('span'); nm.className = 'eo-theme-name'; nm.textContent = alignName(on);
        it.append(icon(on ? 'alignJustify' : 'alignLeft'), nm, checkEl());
        withSub(it, on ? t('Ровный край справа · обычно', 'Even right edge · default') : t('Неровный край справа', 'Ragged right edge'));
        it.addEventListener('click', (e) => {
          e.preventDefault(); e.stopPropagation();
          D.align.setJustify(on);
          for (const x of fly.querySelectorAll('[data-eo-align-justify]')) x.setAttribute('aria-checked', String(D.align.justifyOn() === (x.dataset.eoAlignJustify === '1')));
          alignRow.eoVal();
        });
        fly.append(it);
      }
      document.body.append(fly);
      layout('');
    }, 1, 'alignJustify'), t('Текст ответов', 'Answer text')), () => alignName(D.align.justifyOn()));
    // «Стоп двойным Esc» (feat/fullview.js): пока в поле есть текст, Esc не обрывает идущий ответ; по умолчанию вкл.
    const escRow = switchRow('eo-escguard-sw', 'input', t('Стоп двойным Esc', 'Double Esc to stop'), t('Ответ не оборвётся случайно', 'No accidental reply stop'),
      D.fullview.escGuardOn, (b) => { D.fullview.setEscGuard(!D.fullview.escGuardOn()); b.setAttribute('aria-checked', String(D.fullview.escGuardOn())); });
    // «Один чат в двух окнах» (бывш. «Чат на двух экранах», «Связать окна чата», раздел 57) — в «Лаборатории»: на все
    // окна, у новых вкл (NEW_LOOK в core/store.js)..
    const syncRow = switchRow('eo-sync', 'windows', t('Один чат в двух окнах', 'One chat in two windows'), t('Прокрутка и текст общие', 'Shared scroll and draft'),
      D.sync.syncOn, () => D.sync.setSync(!D.sync.syncOn()));
    // «Линия со временем ›» (бывш. «Разделители»): показ, цвета, прозрачность и оттенок — в одном подменю (раздел 59).
    const wavesRow = withVal(withSub(subRow(t('Линия со временем', 'Time line'), (row) => {
      const fly = newFly(1, row);
      fly.dataset.eoWaveColors = '1';
      const sw = switchRow('eo-waves-sw', 'wave', t('Показывать', 'Show'), t('Скрыть (правая кнопка)', 'Hide (right-click)'), D.feed.wavesOn, () => { D.feed.setWaves(!D.feed.wavesOn()); wavesRow.eoVal(); });
      fly.append(sw, hrEl(), flyHead(t('Цвет линии', 'Line color')));
      for (const c of D.feed.WAVE_COLORS) {
        const ck = checkEl();
        fly.append(D.feed.waveColorItem('eo-theme-item eo-input-item', c, ck));
      }
      fly.append(hrEl(), D.feed.waveSliders());
      document.body.append(fly);
      D.feed.wavesSync();
      layout('');
    }, 1, 'wave'), t('Время над ответами', 'Time above replies')), () => onOff(D.feed.wavesOn()));
    /* r24-ugol: «Проявление кнопок ›» — с какого
       расстояния мыши проявляются кнопки у ленты (лупы, «Файлы чата»; feat/uizoom.js nearR): ползунок, как
       у «Шрифтов», 40…400 px, двойной щелчок — 120. Справа у строки — расстояние. */
    const pxText = (n) => `${n}${t(' пкс', ' px')}`;
    const nearRow = withVal(withSub(subRow(t('Проявление кнопок', 'Button reveal'), (row) => {
      const fly = newFly(1, row);
      fly.dataset.eoNear = '1';
      const U = D.uizoom;
      sliders(fly, t('Проявление кнопок', 'Button reveal'), [{ id: 'near', name: t('Расстояние', 'Distance') }],
        () => ({ min: U.NEAR_MIN, max: U.NEAR_MAX, step: U.NEAR_STEP, def: U.NEAR_DEF }), () => U.nearR(), (id, n) => { U.setNearR(n); nearRow.eoVal(); }, (id, n) => pxText(n));
      document.body.append(fly);
      layout('');
    }, 1, 'eye'), t('Не отвлекают, пока мышь далеко', 'Out of the way until you’re near')), () => pxText(D.uizoom.nearR()));
    /* «Значок расширения ›»: вариант «D» в панели Chrome (bg/icon.js) — тот же выбор, что правой кнопкой по значку →
       «Значок ›». Список с миниатюрами даёт фон; выбор сразу виден в панели, меню не закрывается. */
    let iconName = null; // [ru, en] — пара: значение строки по смене языка переводит relabel (r21-yazyk5)
    const iconList = () => chrome.runtime.sendMessage({ type: 'darhanio:icon-list', lang: t('ru', 'en') }).catch(() => null);
    const iconRow = withVal(withSub(subRow(t('Значок расширения', 'Extension icon'), (row) => {
      const fly = newFly(1, row);
      fly.dataset.eoIcons = '1';
      document.body.append(fly);
      layout('');
      iconList().then((r) => {
        if (!r?.ok || !fly.isConnected) return;
        let group = null;
        for (const v of r.list) {
          if (v.group !== group) { if (group !== null) fly.append(hrEl()); if (v.group) fly.append(flyHead(t(...v.groups))); group = v.group; }
          const it = document.createElement('button');
          it.type = 'button';
          it.className = 'eo-theme-item eo-input-item';
          it.setAttribute('role', 'menuitemradio');
          it.setAttribute('aria-checked', String(v.id === r.cur));
          it.dataset.eoIcon = v.id;
          const img = document.createElement('img'); img.className = 'eo-theme-icon eo-icon-var'; img.src = v.src; img.alt = '';
          const nm = document.createElement('span'); nm.className = 'eo-theme-name'; nm.textContent = t(...v.names);
          it.append(img, nm, checkEl());
          it.addEventListener('click', (e) => {
            e.preventDefault(); e.stopPropagation();
            chrome.runtime.sendMessage({ type: 'darhanio:icon-set', id: v.id }).catch(() => {});
            for (const x of fly.querySelectorAll('[data-eo-icon]')) x.setAttribute('aria-checked', String(x === it));
            iconName = v.names;
            iconRow.eoVal();
          });
          fly.append(it);
        }
        layout('');
      });
    }, 1, 'brush'), t('«D» в панели Chrome', '“D” in the Chrome toolbar')), () => (iconName ? t(...iconName) : ''));
    iconList().then((r) => { if (r?.ok) { iconName = r.list.find((v) => v.id === r.cur)?.names || null; iconRow.eoVal(); } });
    // «Называть новый чат датой» (бывш. «Чат дня ›», раздел 67) — в «Лаборатории», по умолчанию выкл; карточка
    // «Продолжить» — своей строкой в «Дополнительно» (она не пробная: по умолчанию вкл, как была).
    const dayRow = switchRow('eo-chatday-sw', 'chat', t('Называть новый чат датой', 'Name new chats by date'), t(`Например, «${D.chatday.dayName(new Date(), true)}»`, `For example, “${D.chatday.dayName(new Date(), false)}”`),
      D.chatday.chatDayOn, (b) => {
        try { if (D.chatday.chatDayOn()) localStorage.removeItem(D.chatday.CHATDAY_KEY); else localStorage.setItem(D.chatday.CHATDAY_KEY, '1'); } catch {}
        b.setAttribute('aria-checked', String(D.chatday.chatDayOn()));
      });
    // «Калькулятор», «Календарь» — в «Лаборатории», у новых вкл (NEW_LOOK в core/store.js).
    const labExtRow = (id, name, sub) => switchRow(`eo-lab-${id}`, id, name, sub, () => D.ext.labOn(id), (b) => {
      D.ext.labSet(id, !D.ext.labOn(id));
      b.setAttribute('aria-checked', String(D.ext.labOn(id)));
    });
    const calcRow = labExtRow('calc', t('Калькулятор', 'Calculator'), t('Окно из меню «…»', 'Window from the “…” menu'));
    const calRow = labExtRow('calendar', t('Календарь', 'Calendar'), t('Панель над полем ввода', 'Panel above the message box'));
    const contRow = switchRow('eo-cont-sw', 'cont', t('Карточка «Продолжить»', 'Continue card'), t('Последний чат крупно', 'Your last chat, up front'),
      D.chatday.contOn, (b) => {
        try { if (D.chatday.contOn()) localStorage.setItem(D.chatday.CONT_OFF, '1'); else localStorage.removeItem(D.chatday.CONT_OFF); } catch {}
        b.setAttribute('aria-checked', String(D.chatday.contOn()));
      });
    /* «Лаборатория ›» (r7-laba: «чат на двух экранах… слишком специфическая штука… Можно
       сделать лабораторию… туда скидывать… фишки, которые… тестовые мои»): пробные функции; строка —
       под «Дополнительно», над служебными «Обновление» и «Бесплатный софт»; панель — как у «Дополнительно». */
    const labRow = subRow(t('Лаборатория', 'Labs'), (row) => {
      const fly = newFly(0, row);
      fly.dataset.eoLab = '1';
      syncRow.setAttribute('aria-checked', String(D.sync.syncOn()));
      dayRow.setAttribute('aria-checked', String(D.chatday.chatDayOn()));
      calcRow.setAttribute('aria-checked', String(D.ext.labOn('calc')));
      calRow.setAttribute('aria-checked', String(D.ext.labOn('calendar')));
      fly.append(flyHead(t('Пробные функции', 'Experimental features')), syncRow, dayRow, calcRow, calRow);
      D.relabel([fly]);
      document.body.append(fly);
      layout('');
    }, 0, 'lab');
    labRow.title = t('Пробные функции', 'Experimental features');
    const moreRow = subRow(t('Дополнительно', 'Advanced'), (row) => {
      const fly = newFly(0, row);
      fly.dataset.eoMore = '1';
      improveRow.eoVal();
      wavesRow.eoVal();
      nearRow.eoVal();
      contRow.setAttribute('aria-checked', String(D.chatday.contOn()));
      alignRow.eoVal();
      shotsRow.eoVal();
      iconRow.eoVal(); // значение — заново при открытии: строку D.t, поставленную вне документа, смена языка не переведёт (r21-yazyk5)
      escRow.setAttribute('aria-checked', String(D.fullview.escGuardOn()));
      fly.append(fontRow, alignRow, shotsRow, improveRow, escRow, wavesRow, nearRow, contRow, iconRow);
      D.relabel([fly]);
      // Линии скрыты —
      // первой строкой «Показать линии», одним нажатием (подменю «Линия со временем» — то же, но глубже).
      if (!D.feed.wavesOn()) {
        const back = withSub(switchRow('eo-waves-back', 'wave', t('Показать линии', 'Show lines'), '', () => false, () => {
          D.feed.setWaves(true);
          back.remove();
          wavesRow.eoVal();
          layout('');
        }), t('Скрыты · время над ответами', 'Hidden · time above replies'));
        back.setAttribute('role', 'menuitem');
        back.removeAttribute('aria-checked');
        back.querySelector('.eo-switch')?.remove();
        fly.prepend(back);
      }
      // Надпись скрыта (limits.js, wmHide) — так же первой строкой «Показать надпись»: вернёт «N% week».
      if (D.store.lookGet(D.limits.WM_TEXT_KEY) === 'off') {
        const wmBack = withSub(switchRow('eo-wm-back', 'font', t('Показать надпись', 'Show label'), '', () => false, () => {
          D.store.lookPut({ [D.limits.WM_TEXT_KEY]: null });
          D.limits.weekUsage();
          D.loop.schedule();
          wmBack.remove();
          layout('');
        }), t('Скрыта · «N% week» вверху', 'Hidden · “N% week” at the top'));
        wmBack.setAttribute('role', 'menuitem');
        wmBack.removeAttribute('aria-checked');
        wmBack.querySelector('.eo-switch')?.remove();
        fly.prepend(wmBack);
      }
      document.body.append(fly);
      D.feed.wavesSync();
      layout('');
    }, 0, 'more');
    return [moreRow, labRow];
  }
  Object.defineProperties(D.svoy, Object.getOwnPropertyDescriptors({
    moreRows,
  }));
})();
