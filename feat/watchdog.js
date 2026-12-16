// feat/watchdog.js — сторож: claude.ai что-то поменял.
// Пила (tools/pila) из content.js: «19. Самопроверка: claude.ai что-то поме…».
//
// Разделы: 19. Самопроверка: claude.ai что-то поменял.
// Стили: css/36-watchdog.css.
// Опоры: D.SEL, D.feedN, D.feedRows, D.feedTouched, D.html, D.qsAll, D.sidePane, D.signal, D.t,
//   feat/viewer-2.js (D.viewer.sess, D.viewer.editorEl, D.viewer.orphanPending +5),
//   feat/dock.js (D.dock.titleTextEl, D.dock.sideButton, D.dock.enabled +2),
//   feat/limits.js (D.limits.wmAll, D.limits.wmSpan, D.limits.week +2),
//   feat/viewer-6.js (D.viewer.isLightbox, D.viewer.lbIndex),
//   feat/context.js (D.context.activityButton, D.context.ringButton),
//   feat/limits-days.js (D.limits.wmCentr, D.limits.WM_CENTR_DOPUSK), feat/html-panel.js (D.hv.HIDE_SB),
//   feat/uizoom-2.js (D.uizoom.FEED_COL), feat/viewer.js (D.viewer.TILE), feat/viewer-5.js (D.viewer.saveBtn),
//   feat/context-2.js (D.context.peeking), core/store.js (D.store.failedKeys), core/loop.js (D.loop.schedule).
// Зовут: feat/viewer-2.js ×3, core/loop.js ×3.
// Отдаёт D.wd: wdErr, health, frameError, wdReady, wdRetried, wdRender, chatBgSync, hideChangeCards.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - сторож: красная точка при поломке, при наведении — «Обновить расширение» одним нажатием; разметка
//     claude.ai меняется без предупреждения — человек должен сам вернуть работу.
// Камни:
//   - пропажа опоры — запись в darhanio.health; health() зовётся всегда, даже если шаг цикла упал (cb6b98d).
//   - в норме сторож молчит — сценарий storozh проверяет, что ложной точки нет.
//   - бесхозная плитка data-eo-pending и поле для файлов `${SEL.prompt} input[type="file"]` — тоже его опоры.
// Проверка: tools/test/zones/zapis/ (storozh.js); подробно — docs/resheniya/zapis.md.
(() => {
  const D = globalThis.Darhanio;
  const { SEL, html, sidePane, signal } = D;

  /* ───────────── 19. Самопроверка: claude.ai что-то поменял ─────────────
     Всё расширение держится за несколько опор в странице claude.ai (подписи кнопок, data-атрибуты). Если после их
     обновления опора пропала дольше 4 с — внизу слева маленькая красная точка (наведи — список), то же в консоли и в
     localStorage darhanio.health. Так поломка видна сразу, а не «что-то мелко и кнопки уехали». Проверка раз в 2 с.
     Сторож: точка — кнопка,
     при наведении или нажатии — окошко со списком и одной кнопкой «Обновить расширение» (перезапуск расширения, вкладки
     остаются живыми — background.js reviveTabs). Ловит и ошибку самого Darhanio в общем цикле (update), и отключённую
     от расширения копию скрипта. Само окошко открывается только в двух достоверных случаях: вышла версия (синяя точка)
     и страница осталась от старой версии; при пропаже опор — только точка (пробы бывают ложными на секунды). */
  const PENDING_PROBE = () => D.t('картинка «из чата» осталась в поле невидимой (data-eo-pending) — показана', 'image “from chat” stayed hidden in the box (data-eo-pending) — shown');
  // Список окон — D.qsAll (role в QS_ATTR, core/ns.js): сторож раз в 2 с не обходит всю ленту (круг 2).
  const openLightbox = () => D.qsAll('[role="dialog"]').find((d) => d.isConnected && D.viewer.isLightbox(d));
  /* Чат без поля ввода по замыслу claude.ai (архив и т.п.): на месте поля — баннер-заглушка [data-composer-stand-in].
     Тогда нет и того, что держится на поле: строки «Opus», кольца, поля для файлов и переноса в правую панель (feat/dock.js
     без поля его не включает — нет и кнопок шапки во второй строке). Это не поломка.
     r-oflajn (живой стенд 15.12, сессии Remote Control не в сети): поле claude.ai убирает совсем, на его месте карточка
     «Ваш компьютер больше не подключен к этой сессии» (SEL.promptOffline) — тоже не поломка; была ложная красная точка. */
  const noBox = () => !document.querySelector(SEL.prompt) && !!document.querySelector(`${SEL.promptStandIn}, ${SEL.promptOffline}`);
  const PROBES = (expectPane) => [
    [D.t('правая панель', 'right panel'), () => sidePane(), expectPane],
    [D.t('шапка чата', 'chat header'), () => document.querySelector(SEL.title)],
    [D.t('поле ввода', 'message box'), () => noBox() || document.querySelector(SEL.prompt)],
    [D.t('название сессии', 'session title'), () => D.dock.titleTextEl(document.querySelector(SEL.title)) || document.querySelector(`${SEL.title} input`)],
    // В режиме чтения (раздел 53) кнопки шапки — столбиком справа, метку titleButtons() снимает: это не поломка.
    [D.t('кнопки шапки на 2-й строке', 'header buttons on 2nd row'), () => html.classList.contains('eo-full') || noBox() || document.querySelector('[data-eo-tb-end]')],
    [D.t('«Панель активности»', '“Activity panel”'), D.context.activityButton],
    [D.t('«Боковая панель»', '“Sidebar”'), D.dock.sideButton],
    [D.t('«+» Новая вкладка', '“+” New tab'), () => sidePane()?.querySelector('button[aria-label="Новая вкладка"], button[aria-label="New tab"]')],
    [D.t('строка «Opus · Высокий»', '“Opus · High” row'), () => noBox() || document.querySelector(`${SEL.prompt} [data-size][data-touch-size]`)],
    [D.t('кольцо контекста', 'context ring'), () => noBox() || D.context.ringButton()],
    // Кольцо может показывать 5-часовой лимит (04.12.2026), а недельного ещё ни разу не видели — это не поломка.
    // Левое меню свёрнуто (HTML сбоку в окне уже 1500 px сворачивает его сам) — надписи «Code» нет, число недели — в
    // значке меню (limits.js weekCorner, data-eo-wpct); это не поломка (стенд 10.12: html/sboku w1440).
    // но меню открыто и окно шире 700 px (уже — своя заготовка, ownWordmark) — надпись должна быть: нет — поломка,
    // хоть число в значке и есть (шапка navHeader без span: «Code» стояла, а сторож молчал).
    [D.t('надпись «week»', '“week” label'), () => ((wm) => (wm ? wm.hasAttribute('data-eo-week') : !(innerWidth > 700 && document.querySelector(D.hv.HIDE_SB)) && document.querySelector('[data-eo-wpct]')))(D.limits.wmAll().map(D.limits.wmSpan).find(Boolean)) /* те же опоры, что у надписи — иначе другая вёрстка шапки казалась «надписи нет» */ || (!D.limits.week && !D.limits.WEEKLY.test(D.context.ringButton()?.getAttribute('aria-label') || '') && /%/.test(D.context.ringButton()?.getAttribute('aria-label') || ''))],
    // надпись есть, но не по центру между
    // кнопкой панели и переключателем — зазоры разошлись больше допуска (D.limits.wmCentr: новая шапка claude.ai без
    // классов, сдвиг не встал). Мерится то, что видно, а не сдвиг weekDaysFor.
    [D.t('надпись «week» по центру', '“week” label centered'), () => D.limits.wmCentr().every((z) => Math.abs(z.l - z.r) <= D.limits.WM_CENTR_DOPUSK)],
    [D.t('недельный лимит в окне лимитов (role=meter)', 'weekly limit in limits window (role=meter)'), () => !document.querySelector('[data-usage-bars] [role="meter"]') || D.limits.weekFromMeters()],
    // (claude.ai 15.12 переименовал колонку ленты): поля «Отступы» (CSS 39, feat/uizoom-2.js feedFit) стоят на колонке
    // claude.ai — FEED_COL, прежнее и новое имя. Строки ленты есть, а ни одна не в такой колонке — полей нет, лента по мере
    // claude.ai: поломка, хоть весь остальной вид цел. querySelector — до первой строки, ленту целиком не обходит.
    [D.t('колонка ленты (поля «Отступы»)', 'feed column (“Margins”)'), () => !document.querySelector(`.epitaxy-chat-panel ${SEL.feed} ${SEL.msgRow}`) || document.querySelector(`.epitaxy-chat-panel ${SEL.feed} :is(${D.uizoom.FEED_COL}) ${SEL.msgRow}`)],
    /* Опоры, которые нужны не всегда (0.6.65). Проверяем, только когда на странице есть то, к чему они относятся;
       иначе «в порядке». Каждая — метка data-eo-*, на которой держится CSS: не поставилась — вид сломан. */
    [D.t('«+» правее «⌄» (data-eo-tb-plus)', '“+” right of “⌄” (data-eo-tb-plus)'), () => !document.querySelector('[data-eo-tb-chev]') || document.querySelector('[data-eo-tb-plus]')],
    [D.t('поле для файлов (рисовать на картинке из чата)', 'file input (draw on chat image)'), () => noBox() || document.querySelector(`${SEL.prompt} input[type="file"]`)],
    [D.t('плитки картинок в поле', 'image tiles in the box'), () => !document.querySelector('.epitaxy-attachment-row img') || (document.querySelector(D.viewer.TILE) && document.querySelector('.epitaxy-prompt [data-cds-composer-attachments-row] > [data-cds-attachment]'))],
    [D.t('редактор: панель, фигуры, «Сохранить»', 'editor: toolbar, shapes, “Save”'), () => {
      const ed = D.viewer.sess?.overlay && !D.viewer.sess.switching && D.viewer.editorEl();
      return !ed || (ed.querySelector('[data-cds="EditorToolbar"]') && ed.querySelector('.eo-shape') && D.viewer.saveBtn(ed));
    }],
    [D.t('просмотрщик чата: картинка (data-eo-lb-img)', 'chat viewer: image (data-eo-lb-img)'), () => { const d = openLightbox(); return !d || d.querySelector('[data-eo-lb-img]'); }],
    [D.t('просмотрщик чата: лента и стрелки (data-eo-lb-track/slide/nav)', 'chat viewer: strip and arrows (data-eo-lb-track/slide/nav)'), () => {
      const d = openLightbox();
      return !d || D.viewer.lbIndex(d) === null || (d.querySelector('[data-eo-lb-track]') && d.querySelector('[data-eo-lb-slide]') && d.querySelector('[data-eo-lb-nav]'));
    }],
    [D.t('завеса перехода не убралась (.eo-chat-veil)', 'transition veil didn’t clear (.eo-chat-veil)'), () => !document.querySelector('.eo-chat-veil, .eo-switch-veil')],
    [PENDING_PROBE(), () => !D.viewer.orphanPending()],
    // 0.6.69: режим «слева» сужает только подложки-ловушки по нашей метке (markCatchers) — нет метки, поле справа
    // под невидимой подложкой не нажимается.
    [D.t('просмотр «слева»: подложка-ловушка (data-eo-vw-catch)', '“left” viewer: catch layer (data-eo-vw-catch)'), () => !(D.viewer.sess?.ed?.isConnected && html.classList.contains('eo-vw-left') && !D.viewer.sess.switching) || document.querySelector('[data-eo-vw-catch]')],
  ];
  const HEALTH_EVERY = 2000;
  let healthAt = 0, healthTimer = 0;
  const missingSince = new Map();
  let healthBad = []; // пропавшие опоры (дольше 4 с)
  let healthText = null; // что записано в консоль и darhanio.health — пишем только при смене
  let wdErr = null; // { label, full } — исключение в кадре update(); снимается первым чистым кадром
  function health() {
    const now = performance.now();
    const wait = healthAt + HEALTH_EVERY - now;
    let pendingPane = false;
    if (wait <= 0) {
      clearTimeout(healthTimer);
      healthTimer = 0;
      healthAt = now;
      // sideOpen() сам ищет side_pane. Если панель пропала, её открытие подтверждает кнопка. Остальные пробы — как раньше.
      const active = /^\/code\/session_/.test(location.pathname) && document.visibilityState === 'visible' && D.dock.enabled() && !D.dock.chatHidden() && !D.context.peeking;
      const on = active && D.dock.sideOpen();
      const expectPane = on || (active && !html.classList.contains('eo-full') && D.dock.sideButton()?.getAttribute('aria-expanded') === 'true');
      const bad = [];
      for (const [name, find, enabled = on] of PROBES(expectPane)) {
        let ok = true;
        try { ok = !enabled || !!find(); } catch { ok = false; }
        if (ok) { missingSince.delete(name); continue; }
        if (!missingSince.has(name)) missingSince.set(name, now);
        if (now - missingSince.get(name) >= 4000) bad.push(name);
        else if (!on) pendingPane = true;
      }
      if (bad.includes(PENDING_PROBE())) D.viewer.showPending(); // не только сообщаем, но и чиним: человек должен видеть, что в поле
      healthBad = bad;
    }
    // После последней перемены новых кадров может не быть. Завершаем отложенную проверку без полного update().
    if (wait > 0 || pendingPane) healthTimer ||= setTimeout(() => {
      healthTimer = 0;
      if (!signal.aborted) health();
    }, wait > 0 ? Math.ceil(wait) : HEALTH_EVERY);
    const text = [healthBad.length && D.t(`claude.ai изменился, не найдено — ${healthBad.join(', ')}`, `claude.ai changed, not found — ${healthBad.join(', ')}`), wdErr?.label, storeLabel()].filter(Boolean).join('; ');
    if (text !== healthText) {
      healthText = text;
      if (text) {
        console.warn(`Darhanio: ${text}`);
        try { localStorage.setItem('darhanio.health', JSON.stringify({ at: new Date().toISOString(), missing: healthBad, ...(wdErr && { error: wdErr.full }) })); healthStored = true; } catch {}
      } else if (healthStored) {
        // Всё снова на месте — старую запись о поломке стираем, иначе она висела бы как текущая.
        healthStored = false; try { localStorage.removeItem('darhanio.health'); } catch {}
      }
    }
    wdRender();
  }
  // r17-hranenie: запись в хранилище расширения не прошла по квоте (core/store.js D.store.fail) — строкой в список.
  const storeLabel = () => (D.store.failedKeys().size ? D.t('не сохраняется: хранилище Chrome переполнено', 'not saving: Chrome storage is full') : '');
  let healthStored = (() => { try { return localStorage.getItem('darhanio.health') !== null; } catch { return false; } })();
  // Ошибка в шаге общего цикла: имя шага — человеку в окошко, полный текст со стеком — в консоль (один раз) и в
  // darhanio.health. Голое «Cannot read properties of null» никому ничего не говорит.
  function frameError(step, err) {
    const full = String(err?.stack || err);
    const label = step ? D.t(`ошибка Darhanio в шаге ${step}`, `Darhanio error in step ${step}`) : D.t('ошибка Darhanio', 'Darhanio error');
    if (wdErr?.full !== full) console.error(label, err);
    wdErr = { label, full };
  }

  let wdReady = ''; // версия, которую Chrome уже скачал (background.js → darhanio:update-ready)
  let wdBusy = ''; // 'reloading' — просим фоновую часть перезапустить расширение; 'downloading' — версия ещё качается; 'failed'
  let wdDl = ''; // какая версия качается
  let wdRetried = false; // эта копия пришла после нажатия «Обновить расширение» (той же версии) — второй раз не предлагаем
  let wdSeen = ''; // окошко какого события уже открывалось само — повторно само не лезет до нового события
  let wd = null; // { dot, pop, sig }
  let wdOpen = false, wdPinned = false, wdHideT = 0, wdBusyT = 0;
  function wdState() {
    const ver = `Darhanio ${D.viewer.VERSION}`;
    const page = { go: D.t('Обновить страницу', 'Reload page'), act: 'page' };
    if (D.viewer.updPending) return { kind: 'bad', auto: 'orphan', title: D.t('Darhanio обновился, а страница осталась от старой версии', 'Darhanio updated, but the page is from the old version'), note: D.t('Кнопки Darhanio на этой странице больше не отвечают.', 'Darhanio buttons on this page no longer respond.'), ...page, ver };
    if (wdBusy === 'failed') return { kind: 'bad', title: D.t('Не вышло перезапустить — обновите страницу', 'Couldn’t restart — reload the page'), ...page, ver };
    if (wdBusy === 'downloading') return { kind: 'ready', title: D.t(`Скачиваю версию ${wdDl || 'новее'}…`, `Downloading version ${wdDl || 'update'}…`), note: D.t('Как скачается — Darhanio перезапустится сам, страница не перезагрузится.', 'Once downloaded, Darhanio restarts itself; the page won’t reload.'), go: D.t('Скачиваю…', 'Downloading…'), busy: true, ver };
    const list = [...healthBad, ...(wdErr ? [wdErr.label] : []), ...(storeLabel() ? [storeLabel()] : [])];
    if (wdBusy === 'reloading') return { kind: wdReady && !list.length ? 'ready' : 'bad', title: D.t('Обновляю Darhanio…', 'Updating Darhanio…'), go: D.t('Обновляю…', 'Updating…'), busy: true, ver };
    if (wdReady) return { kind: 'ready', auto: `ready:${wdReady}`, title: D.t(`Вышла версия ${wdReady} Darhanio`, `Darhanio ${wdReady} is available`), note: D.t('Обновление займёт секунду, страница не перезагрузится.', 'Updating takes a second; the page won’t reload.'), list, go: D.t('Обновить', 'Update'), act: 'ext', later: true, ver };
    if (!list.length) return null;
    if (wdRetried) return { kind: 'bad', title: D.t(`Перезапуск не помог${D.viewer.STORE ? `, версия ${D.viewer.VERSION} последняя` : ''}`, `Restart didn’t help${D.viewer.STORE ? `, version ${D.viewer.VERSION} is the latest` : ''}`), list, ...page, ver };
    return { kind: 'bad', title: D.t('Darhanio: что-то слетело', 'Darhanio: something broke'), list, go: D.t('Обновить расширение', 'Update extension'), act: 'ext', ver };
  }
  function wdRender() {
    if (signal.aborted) return;
    const st = wdState();
    if (!st) { wdHide(); wd?.dot.remove(); wd?.pop.remove(); wd = null; return; }
    if (!wd) {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'eo-health';
      const pop = document.createElement('div');
      pop.className = 'eo-health-pop';
      pop.setAttribute('role', 'dialog');
      pop.hidden = true;
      dot.addEventListener('pointerenter', () => wdShow(false));
      pop.addEventListener('pointerenter', () => clearTimeout(wdHideT));
      for (const el of [dot, pop]) el.addEventListener('pointerleave', () => { if (!wdPinned) { clearTimeout(wdHideT); wdHideT = setTimeout(wdHide, 300); } });
      dot.addEventListener('click', () => { if (wdOpen && wdPinned) wdHide(); else wdShow(true); });
      pop.addEventListener('click', (e) => {
        const a = e.target.closest('button')?.dataset.a;
        if (a === 'page') location.reload();
        else if (a === 'ext') wdReload();
        else if (a === 'later') wdHide();
      });
      document.body.append(dot, pop);
      wd = { dot, pop, sig: '' };
    }
    const sig = JSON.stringify(st);
    if (wd.sig !== sig) {
      wd.sig = sig;
      wd.dot.dataset.eoKind = st.kind;
      wd.dot.setAttribute('aria-label', st.title);
      wd.pop.setAttribute('aria-label', st.title);
      const el = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };
      const row = el('div', '');
      const go = el('button', st.go);
      go.type = 'button';
      go.dataset.a = st.act || '';
      go.disabled = !!st.busy;
      row.append(go);
      if (st.later) { const l = el('button', D.t('Позже', 'Later')); l.type = 'button'; l.dataset.a = 'later'; row.append(l); }
      wd.pop.replaceChildren(el('b', st.title), ...(st.note ? [el('span', st.note)] : []),
        ...(st.list?.length ? [el('ul', '')] : []), row, el('small', st.ver));
      const ul = wd.pop.querySelector('ul');
      for (const x of st.list || []) ul.append(el('li', x));
    }
    if (st.auto && st.auto !== wdSeen) { wdSeen = st.auto; wdShow(true); }
  }
  function wdShow(pin) {
    if (!wd) return;
    clearTimeout(wdHideT);
    if (pin) wdPinned = true;
    if (wdOpen) return;
    wdOpen = true;
    wd.pop.hidden = false;
    addEventListener('keydown', wdKey, true);
    addEventListener('pointerdown', wdOutside, true);
  }
  function wdHide() {
    clearTimeout(wdHideT);
    wdPinned = false;
    if (!wdOpen) return;
    wdOpen = false;
    if (wd) wd.pop.hidden = true;
    removeEventListener('keydown', wdKey, true);
    removeEventListener('pointerdown', wdOutside, true);
  }
  // Esc закрывает окошко. Открытое само или нажатием — Esc только наш (как у подсказки Manual); открытое наведением
  // мыши — Esc идёт дальше в claude.ai (например, «остановить ответ»): окошко могло открыться случайно.
  function wdKey(e) {
    if (e.key !== 'Escape' || !wdOpen) return;
    if (wdPinned) { e.stopPropagation(); e.preventDefault(); }
    const inside = wd?.pop.contains(document.activeElement);
    wdHide();
    if (inside) wd?.dot.focus();
  }
  function wdOutside(e) { if (wd && !wd.dot.contains(e.target) && !wd.pop.contains(e.target)) wdHide(); }
  // «Обновить расширение» / «Обновить»: фоновая часть перезапускает расширение (из магазина — сперва спрашивает, нет ли
  // новой версии), открытые вкладки оживляет сама; новая копия скрипта выключит эту (darhanio:stop). Не пришла за 4 с
  // (или версия качается дольше минуты) — значит, не вышло: предлагаем обновить страницу.
  function wdReload() {
    if (wdBusy === 'reloading' || wdBusy === 'downloading') return;
    const fail = () => { if (signal.aborted) return; wdBusy = 'failed'; wdRender(); wdShow(true); };
    wdBusy = 'reloading';
    wdRender();
    D.viewer.markReload();
    clearTimeout(wdBusyT);
    wdBusyT = setTimeout(fail, 4000);
    try {
      chrome.runtime.sendMessage({ type: 'darhanio:reload' }, (r) => {
        if (chrome.runtime.lastError || !r) { clearTimeout(wdBusyT); fail(); return; }
        if (r.status === 'update_available') {
          clearTimeout(wdBusyT);
          wdBusy = 'downloading'; wdDl = r.version || '';
          wdRender();
          wdBusyT = setTimeout(fail, 60000);
        }
      });
    } catch { clearTimeout(wdBusyT); fail(); }
  }
  signal.addEventListener('abort', () => { clearTimeout(healthTimer); clearTimeout(wdBusyT); wdHide(); wd?.dot.remove(); wd?.pop.remove(); wd = null; });

  /* 0.6.95: обёртки claude.ai в колонке чата (под плашкой лимита, по бокам колонки) залиты фоном страницы
     (--cds-surface-1). Пока «Чат» того же тона — их не видно; при другом цвете «Чата» (по умолчанию — «Средний», Синяя)
     они проступают прямоугольниками. Класс, а не одна плашка: широкие (≥ 120px) непрозрачные элементы колонки цвета
     фона страницы помечаем data-eo-chatbg, CSS (раздел 34) красит их цветом «Чата». Не трогаем: ленту сообщений
     внутри, поле ввода (.bg-surface-popover), окна и меню, правую панель; в режиме «панель справа» — ещё шапку и поле,
     они там цвета правой панели. Метка держится, пока цвет «Чата» тот же (иначе покрашенный элемент сам бы её снимал). */
  let chatBgFor = '', chatBgAt = 0, chatBgTimer = 0, chatBgVars = '', chatBgPage = null, chatBgTick = 0, chatBgKey = '', chatBgFeed = 0, chatBgAgain = false;
  const CHATBG_EVERY = 800; // дорисовка меток chatBgSync своим таймером, мс
  const chatBgDark = matchMedia('(prefers-color-scheme: dark)');
  const chatBgSheets = new WeakMap(); // лист стилей → номер: ключ видит новый лист (замена <style> или его текста)
  let chatBgSheetN = 0;
  const chatBgSheetId = (sh) => {
    let id = chatBgSheets.get(sh);
    if (!id) chatBgSheets.set(sh, (id = ++chatBgSheetN));
    return id;
  };
  function chatBgSync() {
    const c = html.getAttribute('data-eo-chat') || '';
    if (c !== chatBgFor) {
      chatBgFor = c;
      chatBgKey = '';
      for (const e of document.querySelectorAll('[data-eo-chatbg]')) e.removeAttribute('data-eo-chatbg');
    } else if (Date.now() - chatBgAt < 700) { // ленту при ответе перерисовывает часто — сканируем не чаще 0,7 с
      /* WF1 09.12 (Г2 2.3): отсюда полный кадр (D.loop.schedule) не будим. Раньше таймер 750 мс звал update(), а свой
         тик (800 мс) освежал chatBgAt — следующий кадр снова попадал в это окно, и один посторонний кадр тянул за собой
         ещё 11 за 8,4 с (idle-probe на lenta-300). Дорисовать метки — дело только этого прохода: тик взведён — он
         досканирует сам не позже 0,8 с; не взведён — разовый таймер зовёт только chatBgSync(). */
      if (!chatBgTick && !chatBgTimer) chatBgTimer = setTimeout(() => { chatBgTimer = 0; if (!signal.aborted) chatBgSync(); }, 750);
      return;
    }
    chatBgAt = Date.now();
    // метки догоняют перемены, которых наблюдатель не видит (классы раскладки, eo-dock и др.), — своим
    // таймером раз в 0,8 с, только этот проход: раньше их догонял пробник, будивший весь update() (см. ниже).
    // WF1 09.12: chatBgTick обнуляем, когда он сработал или снят, — по нему ветка выше узнаёт, взведён ли тик.
    clearTimeout(chatBgTick);
    chatBgTick = 0;
    if (c) chatBgTick = setTimeout(() => { chatBgTick = 0; if (!signal.aborted) chatBgSync(); }, CHATBG_EVERY);
    const main = document.querySelector('main.dframe-content');
    if (!c || !main) return;
    const dock = html.classList.contains('eo-dock');
    // .eo-wdock (WF1 09.12, п. 5.3): панель виджетов над полем красится тоном «Ввода», как поле (css/67-ext.css). При
    // тоне «Тёмный» её фон равен фону страницы — без пропуска метка цепляла панель, и CSS красил её цветом «Чата»
    // (в темах t-* — туннелем); метка держится, пока «Чат» тот же, — и после смены тона панель оставалась чужого цвета.
    const skip = `[data-perf-region="transcript"] *, ${SEL.panel}, .bg-surface-popover, .eo-wdock, [role="dialog"], [role="menu"], [role="listbox"], [data-radix-popper-content-wrapper], pre, .eo-theme-menu${dock ? `, ${SEL.title}, ${SEL.prompt}` : ''}`;
    /* WF3 13.12 (тик при наборе на lenta-4000 — 41 мс): проход с чтением стилей — только при перемене
       цвета или раскладки. Ключ без чтения стилей и геометрии: размер окна, схема, листы стилей, атрибуты <html>
       (кроме style: переменные пишутся на каждом кадре), у каждого узла обхода — тег, class, style, hidden, data-state.
       Ключ тот же — стили не читаем: раньше тик каждые 0,8 с звал getComputedStyle при наборе, и браузер пересчитывал
       стили всего документа вне кадра. Карточки разрешения лежат в ленте (её обход пропускает) — их предков смотрим,
       только когда лента менялась (D.feedN). Без наблюдателя на весь body (откат 996356d3): тик остаётся, но дешёвый.
       Ревью WF3 13.12, п. 3: после смены ключа — ещё один проход следующим тиком (chatBgAgain): узел в середине перехода
       фона или доросший раскладкой до 120 px без смены атрибутов получает метку там. Листы стилей — не числом, а каждый
       своим номером (chatBgSheetId): новый лист при том же их числе (замена <style> в core/css.js, feat/ext-api.js, его
       текста) — тоже смена ключа. */
    let key = `${innerWidth}x${innerHeight}|${chatBgDark.matches}|`;
    for (const s of document.styleSheets) key += `${chatBgSheetId(s)},`;
    for (const a of html.attributes) if (a.name !== 'style') key += `${a.name}=${a.value};`;
    const els = [];
    const add = (e) => {
      els.push(e);
      key += `|${e.tagName}.${e.getAttribute('class') ?? ''}.${e.getAttribute('style') ?? ''}.${e.hidden}.${e.getAttribute('data-state') ?? ''}`;
    };
    // Сама лента — в обходе, её дети — нет (skip): ленту берём и сразу отказываем — обход не перебирает тысячи её рядов.
    const walk = document.createTreeWalker(main, NodeFilter.SHOW_ELEMENT, {
      acceptNode: (e) => (e.matches(skip) ? NodeFilter.FILTER_REJECT
        : e.getAttribute('data-perf-region') === 'transcript' ? (add(e), NodeFilter.FILTER_REJECT) : NodeFilter.FILTER_ACCEPT),
    });
    for (let e = walk.nextNode(); e; e = walk.nextNode()) add(e);
    const changed = key !== chatBgKey, fresh = changed || chatBgAgain, feedN = D.feedN;
    chatBgAgain = changed;
    if (!fresh && feedN === chatBgFeed) return;
    chatBgKey = key;
    chatBgFeed = feedN;
    const cards = main.querySelectorAll('[data-approval-card-root], .epitaxy-approval-card');
    if (!fresh && !cards.length) return;
    // пробник в main — перемена страницы: на длинном чате с нашим CSS (правила с :has) вставка и снятие — по
    // полному пересчёту стилей (~30 мс каждое на 1000 ходах), а наш же наблюдатель от неё будил update() снова — проход
    // шёл раз в 0,75 с всегда, даже без дела (фризы на вводе, прокрутке, наведении). Цвета страницы — из пробника,
    // только когда сменились её переменные (и схема цвета — для light-dark() в них).
    const mcs = getComputedStyle(main);
    const vars = `${mcs.getPropertyValue('--cds-surface-1')}|${mcs.getPropertyValue('--cds-page-bg')}|${mcs.colorScheme}`;
    // подложка шапки — фон страницы с прозрачностью
    // 0.85 («color(srgb … / 0.85)», строкой не совпадала), полоса над полем — 2 px (отсекал фильтр высоты). Сравниваем
    // цвет без прозрачности (почти прозрачные не берём), по высоте — от 1 px.
    const rgbKey = (v) => {
      let m = v.match(/^rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/);
      if (m) return +(m[4] ?? 1) >= 0.5 ? [m[1], m[2], m[3]].map((x) => Math.round(+x)).join() : '';
      m = v.match(/^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?/);
      if (m) return +(m[4] ?? 1) >= 0.5 ? [m[1], m[2], m[3]].map((x) => Math.round(x * 255)).join() : '';
      return '';
    };
    if (vars !== chatBgVars || !chatBgPage) {
      const probe = document.createElement('div');
      probe.style.cssText = 'position:absolute;width:0;height:0;background:var(--cds-surface-1);color:var(--cds-page-bg, var(--cds-surface-1))';
      main.append(probe);
      const cs = getComputedStyle(probe);
      chatBgPage = new Set([rgbKey(cs.backgroundColor), rgbKey(cs.color)]);
      chatBgPage.delete('');
      probe.remove();
      chatBgVars = vars;
    }
    const page = chatBgPage;
    const isPage = (e) => page.has(rgbKey(getComputedStyle(e).backgroundColor));
    if (fresh) for (const e of els) {
      if (e.hasAttribute('data-eo-chatbg') || !isPage(e)) continue;
      const r = e.getBoundingClientRect();
      if (r.width >= 120 && r.height >= 1) e.setAttribute('data-eo-chatbg', '');
    }
    // обёртка карточки «Разрешить команду?»
    // залита фоном страницы, но лежит в пропускаемой части (лента) — её предков до колонки чата красим отдельно.
    for (const card of cards) {
      for (let e = card.parentElement; e && e !== main && !e.matches('.epitaxy-chat-panel'); e = e.parentElement) {
        if (e.hasAttribute('data-eo-chatbg') || !isPage(e)) continue;
        if (e.getBoundingClientRect().width >= 120) e.setAttribute('data-eo-chatbg', '');
      }
    }
  }
  signal.addEventListener('abort', () => { clearTimeout(chatBgTimer); clearTimeout(chatBgTick); document.querySelectorAll('[data-eo-chatbg]').forEach((e) => e.removeAttribute('data-eo-chatbg')); });
  /* WF1 09.12 (доводка Г2, опись 2.0): системная смена светлой/тёмной темы при «как в системе» — claude.ai может сменить
     только CSS (медиазапрос, light-dark()), не трогая data-mode: её не видит ни mo, ни наблюдатель data-mode (Г4 4.6).
     До 2.3 её догонял какой-нибудь посторонний кадр с эхом chatBgSync; теперь кадров в покое нет, и цвета значков
     (recButton, wbarPlace) и метки этого прохода ждали бы чужого кадра. Будим один полный кадр на событие смены схемы —
     событие редкое (раз на переключение), страховочный таймер в core/loop.js ради него не нужен. */
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (!signal.aborted) D.loop.schedule(); }, { signal });

  /* 0.6.95: карточку
     «Создано N файлов / Посмотреть изменения» в ленте прячем целиком. Опора — родная кнопка «Посмотреть изменения»;
     карточка — самый внешний её предок в ленте, где ещё есть строка «Создано/Изменено/Удалено N файл…» и нет
     текста сообщения (абзацев, кода). Метка data-eo-nochanges, CSS раздел 44 — display: none. */
  const CHANGES_BTN = /^(Посмотреть изменения|View changes|Review changes)$/i;
  const CHANGES_TXT = /(Создан|Изменен|Удален|Created|Edited|Modified|Deleted|Changed)\S*\s+\d+\s+(файл|file)/i;
  /* WF1 09.12 (Г2 2.10): лента не менялась — прохода нет (на lenta-1000 он стоил 0,36 мс каждый кадр). Признак — тот же
     массив строк D.feedRows() (строки не приходили и не уходили) и тот же D.feedN (ни узлы, ни текст, ни атрибуты в
     строках не менялись, core/ns.js). Наши же метки data-eo-nc поднимут feedN — следующий кадр пройдёт ещё раз вхолостую
     и встанет. Кнопка без текста («проверим в следующий раз») дождётся: дорисовка текста — перемена строки. */
  /* WF2 09.12 (Г5б, поток): кнопки ищем только в строках, тронутых после их прошлого просмотра (D.feedTouched — чужие
     перемены строки, не наши метки) и в новых строках. Раньше на каждую перемену ленты шёл поиск по всей ленте: на
     lenta-4000 в потоке это 351 мс на 180 дописок, хотя менялась одна последняя строка. Вне строк в ленте кнопок нет
     (лента — строки transcript-row и распорки, plans/inv-sync3.md, 2.3). */
  let hccRows = null, hccN = 0;
  const hccSeen = new WeakMap(); // строка → D.feedN её последнего просмотра
  function hideChangeCards() {
    const rows = D.feedRows();
    if (rows === hccRows && D.feedN === hccN) return;
    hccRows = rows; hccN = D.feedN;
    const todo = [];
    for (let i = rows.length - 1; i >= 0; i--) {
      const r = rows[i], s = hccSeen.get(r);
      if (s === undefined || (D.feedTouched.get(r) || 0) > s) { hccSeen.set(r, hccN); todo.push(r); }
    }
    for (const b of todo.flatMap((r) => [...r.querySelectorAll(':is(button, a):not([data-eo-nc])')])) {
      const t = (b.textContent || b.getAttribute('aria-label') || '').trim();
      if (!t) continue; // текст ещё не отрисован — проверим в следующий раз
      b.setAttribute('data-eo-nc', '');
      if (!CHANGES_BTN.test(t)) continue;
      let card = null;
      for (let n = b.parentElement; n && !n.matches('[data-perf-region="transcript"]'); n = n.parentElement) {
        if (n.querySelector('p, pre, li, h1, h2, h3, img') || (n.textContent || '').length > 300) break;
        if (CHANGES_TXT.test(n.textContent || '')) card = n;
      }
      if (card) card.setAttribute('data-eo-nochanges', '');
    }
  }
  signal.addEventListener('abort', () => document.querySelectorAll('[data-eo-nochanges], [data-eo-nc]').forEach((e) => { e.removeAttribute('data-eo-nochanges'); e.removeAttribute('data-eo-nc'); }));
  D.wd = {
    get wdErr() { return wdErr; }, set wdErr(v$) { wdErr = v$; }, health, frameError,
    get wdReady() { return wdReady; }, set wdReady(v$) { wdReady = v$; },
    get wdRetried() { return wdRetried; }, set wdRetried(v$) { wdRetried = v$; }, wdRender, chatBgSync,
    hideChangeCards,
  };
})();
