// feat/modes.js — режимы: Manual → Auto, Bypass, «Не засыпать».
// Пила (tools/pila) из content.js: «48. Режим Manual — предложить Auto», «50. Bypass в меню режима», «48. «Не засыпать» — чашка кофе». Часть 1 из 2: порядок действий при загрузке (п. 2.3).
//
// Разделы: 48. Режим Manual — предложить Auto; 50. Bypass в меню режима; 48. «Не засыпать» — чашка кофе.
// Стили: css/47-modes.css, css/49-feed.css.
// Опоры: D.SEL, D.ru, D.signal, D.t, feat/dock-2.js (D.dock.ownText), feat/context.js (D.context.sessionId),
//   kit/toast.js (D.ui.toast), feat/dock.js (D.dock.enabled), core/loop.js (D.loop.schedule).
// Зовут: feat/theme-menu.js ×3, feat/modes-2.js ×3, feat/themes-menu.js ×2, core/loop-2.js ×1, feat/fullview.js ×1,
//   feat/dock-tablet.js ×1.
// Отдаёт D.modes: mh, manualHint, bypassMenuItem, AWAKE_KEY, CUP_ICON, awakeOn, awakeSync, awakeSend, setAwake.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - Bypass — коротким английским словом, как Auto:
//     длинное русское не влезает и не читается.
//   - «Не засыпать» — тусклая рисованная чашка, не отдельная кнопка.
// Камни:
//   - режим — span «Manual / Вручную» в строке модели, группа меню «Mode / Режим», пункт ^(Auto|Авто).
//   - отказ Bypass — тост Base UI (BYPASS_REFUSED, 822a4eb): старый селектор его не ловил; ожидание Bypass само
//     снимается через 15 с.
// Проверка: tools/test/zones/rezhimy/; подробно — docs/resheniya/rezhimy.md.
(() => {
  const D = globalThis.Darhanio;
  const { SEL, signal } = D;

  /* ───────────── 48. Режим Manual — предложить Auto ─────────────
     Под полем
     режим «Manual» и пришла карточка «Разрешить…» — над словом «Manual» подсказка: зачем Auto и кнопка «Переключить»
     (открывает родное меню режима, пункт Auto подсвечен). «Не сейчас» и Esc — до конца этого чата, «Не показывать» —
     насовсем (darhanio.manualHint = 'off'). Режим сменился или карточки нет — подсказка уходит. */
  const MANUAL_KEY = 'darhanio.manualHint';
  const manualLater = new Set();
  let mh = null;
  const modeSpan = () => [...document.querySelectorAll(`${SEL.prompt} [data-size][data-touch-size] span`)].find((e) => /^(Manual|Вручную)$/.test(D.dock.ownText(e)));
  function manualHintClose(why) {
    if (!mh) return;
    if (why === 'later') manualLater.add(D.context.sessionId() || location.pathname);
    if (why === 'never') try { localStorage.setItem(MANUAL_KEY, 'off'); } catch {}
    mh.remove(); mh = null;
    removeEventListener('keydown', manualHintKey, true);
  }
  function manualHintKey(e) { if (e.key === 'Escape' && mh) { e.stopPropagation(); manualHintClose('later'); } }
  function manualSwitch() {
    const btn = modeSpan()?.closest('button, [role="button"], [aria-haspopup]');
    manualHintClose('later');
    if (!btn) { D.ui.toast(D.t('Нажмите «Manual» под полем ввода и выберите Auto', 'Click “Manual” below the input and choose Auto'), 4000); return; }
    const menuOpen = () => document.querySelector('[role="menu"], [role="listbox"]');
    btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, pointerType: 'mouse', isPrimary: true }));
    setTimeout(() => {
      if (!menuOpen()) btn.click();
      setTimeout(() => {
        const item = [...document.querySelectorAll('[role="menuitem"], [role="menuitemradio"], [role="option"]')].find((e) => /^(Auto|Авто)(?!\p{L})/u.test(e.textContent.trim()));
        if (item) { item.setAttribute('data-eo-pick', ''); item.focus?.(); }
        else if (!menuOpen()) D.ui.toast(D.t('Нажмите «Manual» под полем ввода и выберите Auto', 'Click “Manual” below the input and choose Auto'), 4000);
      }, 150);
    }, 120);
  }
  function manualHint() {
    const span = D.dock.enabled() && localStorage.getItem(MANUAL_KEY) !== 'off' && !manualLater.has(D.context.sessionId() || location.pathname) ? modeSpan() : null;
    const card = span && document.querySelector('[data-approval-card-root]:not([data-approval-leaving]), .epitaxy-approval-card');
    const r = card && span.getBoundingClientRect();
    if (!r?.width) { manualHintClose(); return; }
    if (!mh) {
      mh = document.createElement('div');
      mh.className = 'eo-manual-hint';
      mh.setAttribute('role', 'dialog');
      mh.setAttribute('aria-label', D.t('Режим Auto', 'Auto mode'));
      mh.innerHTML = D.t('<b>Одобрять каждую команду вручную?</b><span>Сейчас режим Manual: Claude спрашивает разрешение на каждое действие. '
        + 'В режиме Auto обычные действия он делает сам и спрашивает только о рискованных.</span>'
        + '<div><button type="button" data-a="go">Переключить на Auto</button><button type="button" data-a="later">Не сейчас</button>'
        + '<button type="button" data-a="never">Не показывать</button></div>',
      '<b>Approve every command by hand?</b><span>Manual mode is on: Claude asks before every action. '
        + 'In Auto mode it does routine actions itself and asks only about risky ones.</span>'
        + '<div><button type="button" data-a="go">Switch to Auto</button><button type="button" data-a="later">Later</button>'
        + '<button type="button" data-a="never">Don’t show again</button></div>');
      mh.addEventListener('click', (e) => {
        const a = e.target.closest('button')?.dataset.a;
        if (a === 'go') manualSwitch(); else if (a) manualHintClose(a);
      });
      document.body.append(mh);
      addEventListener('keydown', manualHintKey, true);
    }
    const w = mh.offsetWidth;
    mh.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`;
    mh.style.bottom = `${innerHeight - r.top + 8}px`;
  }
  signal.addEventListener('abort', () => { manualHintClose(); document.querySelectorAll('[data-eo-pick]').forEach((e) => e.removeAttribute('data-eo-pick')); });

  /* ───────────── 50. Bypass в меню режима ─────────────
     Меню режима claude.ai для сессий Remote Control
     Bypass не показывает (зашито по виду сессии): переключился на Auto — вернуться было нечем. Добавляем пункт
     «⚠ Bypass permissions» в группу «Mode» в сессиях Remote Control (вид сессии kind === 'bridge'; не там, где он уже
     есть); выбор — тот же вызов, что у родного пункта (fiber.js, «darhanio:fiber-mode»), клавиша — номер пункта.
     Claude Code (2.1.337) отказывает (bypass_not_launched) по двум причинам: сессия запущена без Bypass или Claude Code
     сам перевёл её в Auto и держит Bypass («on hold», вернуть — только из терминала этой сессии); claude.ai пишет лишь
     «Не удалось переключиться… По-прежнему используется: Авто». Заранее этого не узнать — следим после выбора:
     плашка claude.ai — отказ: сразу своя подсказка вместо неё (обе причины, Shift+Tab в терминале или перезапуск с
     --dangerously-skip-permissions), пункт для сессии в этой вкладке приглушён (sessionStorage eo-bypass:<sid>), но
     жмётся — повторная попытка. 15 с без плашки и без bypass — сессия не ответила (офлайн, медленно): не отказ.
     «его надо как-то позаметнее сделать… значок какой-то там добавим и напишем там ByPass Premission» — как у
     самого Claude: треугольник-предупреждение и тон warning. */
  const bypassMem = new Map();
  const bypassState = (sid, v) => {
    if (!sid) return '';
    const k = `eo-bypass:${sid}`;
    if (v === undefined) { try { return sessionStorage.getItem(k) || bypassMem.get(k) || ''; } catch { return bypassMem.get(k) || ''; } }
    bypassMem.set(k, v);
    try { sessionStorage.setItem(k, v); } catch {}
    return v;
  };
  const bypassRu = () => D.ru();
  // Флаг не рвём на дефисах: «--» и «dangerously-skip-permissions» уходили на разные строки (пров. 3).
  const BYPASS_FLAG = '--dangerously-skip-permissions';
  const bypassFlagParts = (s) => {
    const i = s.indexOf(BYPASS_FLAG);
    if (i < 0) return [s];
    const f = Object.assign(document.createElement('span'), { className: 'eo-bypass-flag', textContent: BYPASS_FLAG });
    return [s.slice(0, i), f, s.slice(i + BYPASS_FLAG.length)];
  };
  // silent — сессия не ответила за 15 с: это не отказ (офлайн, медленно), пункт не выключаем.
  const bypassHint = (silent) => {
    const ru = bypassRu();
    const t = D.ui.toast(silent
      ? (ru ? 'Сессия не ответила — Bypass не включился. Проверьте, что Claude Code в терминале на связи, и попробуйте ещё раз'
        : 'The session did not respond — Bypass is not on. Check that Claude Code is running in the terminal and try again')
      : (ru ? 'Claude Code не даёт включить Bypass из браузера: сессия запущена без него или Claude Code перевёл её в Auto. Включите Bypass в терминале этой сессии (Shift+Tab) или перезапустите с --dangerously-skip-permissions'
        : 'Claude Code does not allow turning Bypass on from the browser: the session was started without it, or Claude Code switched it to Auto. Turn Bypass on in this session\'s terminal (Shift+Tab) or restart with --dangerously-skip-permissions'), 10000);
    t.replaceChildren(...bypassFlagParts(t.textContent));
    t.setAttribute('data-eo-bypass-hint', ''); // открыли меню снова — убираем (не закрывать пункты)
  };
  function modeInfo(node, set) {
    if (set) node.setAttribute('data-eo-mode-set', set);
    node.dispatchEvent(new CustomEvent('darhanio:fiber-mode', { bubbles: true }));
    const raw = node.getAttribute('data-eo-fiber-mode');
    node.removeAttribute('data-eo-fiber-mode');
    node.removeAttribute('data-eo-mode-set');
    try { return JSON.parse(raw || '{}'); } catch { return {}; }
  }
  const menuClose = (menu) => menu?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
  function bypassPick(item) {
    const menu = item.closest('[role="menu"]');
    const group = item.closest('[role="group"]');
    // Пункт после отказа (data-eo-bypass-off) тоже шлёт выбор: Bypass могли с тех пор вернуть в терминале.
    // Узел группы после Esc отцеплен — следим за режимом по кнопке режима (у меню aria-labelledby = её id).
    const btn = document.getElementById(menu?.getAttribute('aria-labelledby') || '');
    const sid = item.getAttribute('data-eo-sid') || '';
    const prev = modeInfo(group).mode;
    const r = modeInfo(group, 'bypassPermissions');
    menuClose(menu);
    if (r.done !== 'sent') { D.ui.toast(bypassRu() ? 'Bypass не включился — обновите страницу' : 'Bypass did not switch on — reload the page', 4000); return; }
    if (prev === 'bypassPermissions') return;
    const t0 = Date.now();
    let over = false;
    // Отказ — только плашка claude.ai «Не удалось переключиться на… По-прежнему используется: …» (ответ сессии
    // bypass_not_launched): сразу своя подсказка, пункт помечен. И у сессии, что раньше была в Bypass, — Claude Code
    // мог перевести её в Auto и держать Bypass (из браузера его не вернуть).
    const refused = () => {
      if (over) return;
      over = true;
      mo.disconnect();
      bypassState(sid, 'no');
      bypassRefusedHide(t0);
      bypassHint();
    };
    const old = new Set(bypassRefusedToast()); // плашка прошлой попытки — не в счёт
    const mo = new MutationObserver(() => { if (!over && !signal.aborted && bypassRefusedToast().some((n) => !old.has(n))) refused(); });
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    // 15 с без плашки: режим bypass — принят; нет — сессия не ответила (офлайн, медленно): не отказ, пункт не трогаем.
    const tick = () => {
      if (signal.aborted || over) { mo.disconnect(); return; }
      if (Date.now() - t0 < 15000) { setTimeout(tick, 300); return; }
      over = true;
      mo.disconnect();
      const mode = btn?.isConnected ? modeInfo(btn).mode : '';
      if (mode === 'bypassPermissions') bypassState(sid, 'ok');
      else if (mode) bypassHint(true);
    };
    setTimeout(tick, 300);
  }
  // Только отказ на Bypass («Couldn’t switch to Bypass permissions. Still using …»): плашки отказа на другой режим,
  // выбранный за эти 17 с, — родные claude.ai, их не прячем.
  const BYPASS_REFUSED = /(Couldn.t switch to|Не удалось переключиться)[^.]{0,40}(Bypass|Обход)/i;
  // Тост claude.ai — Base UI (замер 06.12.2026): region «Notifications» › div[aria-live] › div[role=dialog][data-type],
  // текст — в его h2/p, одна кнопка — «Dismiss». Прочие — на случай старой разметки (sonner).
  const bypassRefusedToast = () => [...document.querySelectorAll('[role="region"] [aria-live] > [role="dialog"], [role="dialog"][data-type], [data-sonner-toast], [role="status"], [role="alert"], li[data-type]')]
    .filter((n) => BYPASS_REFUSED.test(n.textContent || ''));
  // Плашку отказа claude.ai прячем и закрываем её кнопкой (иначе пустое место региона тостов держит клики) — вместо неё
  // своя подсказка; следим ещё 17 с от выбора (плашка может прийти снова).
  function bypassRefusedHide(t0) {
    const hide = () => {
      for (const n of bypassRefusedToast()) {
        if (n.style.display === 'none') continue;
        n.style.setProperty('display', 'none', 'important');
        const b = n.querySelectorAll('button');
        if (b.length === 1) b[0].click();
      }
    };
    hide();
    const mo = new MutationObserver(hide);
    mo.observe(document.body, { childList: true, subtree: true });
    setTimeout(() => mo.disconnect(), Math.max(0, 15000 - (Date.now() - t0)) + 2000);
  }
  function bypassMenuItem() {
    const menu = document.querySelector('[role="menu"]');
    if (!menu || menu.querySelector('[data-eo-bypass]')) return;
    const group = [...menu.querySelectorAll('[role="group"]')]
      .find((g) => /^(Mode|Режим)$/.test(g.querySelector('[data-cds-part="menu-group-label"]')?.textContent.trim() || ''));
    const radios = group ? [...group.querySelectorAll('[role="menuitemradio"]')] : [];
    if (!radios.length) return;
    const info = modeInfo(group);
    if (info.kind !== 'bridge' || info.modes?.includes('bypassPermissions')) return;
    const on = info.mode === 'bypassPermissions';
    if (on) bypassState(info.sid, 'ok');
    const off = !on && bypassState(info.sid) === 'no';
    const key = String(radios.length + 1);
    const item = (radios.find((r) => r.getAttribute('aria-checked') !== 'true') || radios[radios.length - 1]).cloneNode(true);
    for (const a of ['id', 'data-highlighted', 'data-checked', 'data-unchecked', 'aria-disabled', 'data-disabled']) item.removeAttribute(a);
    item.setAttribute('data-eo-bypass', '');
    if (info.sid) item.setAttribute('data-eo-sid', info.sid);
    item.setAttribute('aria-checked', String(on));
    item.setAttribute('aria-keyshortcuts', key);
    if (off) item.setAttribute('data-eo-bypass-off', ''); // был отказ: приглушён, но жмётся (повторная попытка)
    item.tabIndex = -1;
    const texts = [];
    const tw = document.createTreeWalker(item, NodeFilter.SHOW_TEXT);
    while (tw.nextNode()) if (tw.currentNode.nodeValue.trim() && !tw.currentNode.parentElement.closest('kbd')) texts.push(tw.currentNode);
    const ru = bypassRu();
    if (texts[0]) {
      texts[0].nodeValue = 'Bypass permissions';
      const title = texts[0].parentElement;
      title.classList.add('eo-bypass-title');
      // Phosphor «Warning» — значок Bypass у самого Claude.
      const NS = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', '0 0 256 256');
      svg.setAttribute('width', '1em');
      svg.setAttribute('height', '1em');
      svg.setAttribute('fill', 'currentColor');
      svg.setAttribute('aria-hidden', 'true');
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('d', 'M236.8,188.09,149.35,36.22h0a24.76,24.76,0,0,0-42.7,0L19.2,188.09a23.51,23.51,0,0,0,0,23.72A24.35,24.35,0,0,0,40.55,224h174.9a24.35,24.35,0,0,0,21.33-12.19A23.51,23.51,0,0,0,236.8,188.09ZM222.93,203.8a8.5,8.5,0,0,1-7.48,4.2H40.55a8.5,8.5,0,0,1-7.48-4.2,7.59,7.59,0,0,1,0-7.72L120.52,44.21a8.75,8.75,0,0,1,15,0l87.45,151.87A7.59,7.59,0,0,1,222.93,203.8ZM120,144V104a8,8,0,0,1,16,0v40a8,8,0,0,1-16,0Zm20,36a12,12,0,1,1-12-12A12,12,0,0,1,140,180Z');
      svg.append(path);
      title.prepend(svg);
    }
    // После отказа: Shift+Tab вернёт только удержанный Bypass, сессии без него — перезапуск с флагом (как в подсказке).
    if (texts[1]) texts[1].replaceWith(...bypassFlagParts(off
      ? (ru ? `Не включился из браузера — включите в терминале или перезапустите с ${BYPASS_FLAG}` : `Refused from the browser — turn it on in the terminal or restart with ${BYPASS_FLAG}`)
      : (ru ? 'Без запросов разрешений' : 'Skip all approvals')));
    const kbd = item.querySelector('kbd');
    if (kbd) kbd.textContent = key;
    if (on) kbd?.parentElement?.replaceChildren(Object.assign(document.createElement('span'), { className: 'eo-bypass-check', textContent: '✓' }));
    item.addEventListener('pointerenter', () => item.setAttribute('data-highlighted', ''));
    item.addEventListener('pointerleave', () => item.removeAttribute('data-highlighted'));
    for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) item.addEventListener(t, (e) => e.stopPropagation());
    item.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); bypassPick(item); });
    group.append(item);
    document.querySelector('.eo-toast[data-eo-bypass-hint]')?.remove();
  }
  addEventListener('keydown', (e) => {
    const item = !e.metaKey && !e.ctrlKey && !e.altKey && document.querySelector('[role="menu"] [data-eo-bypass]');
    if (!item || e.key !== item.getAttribute('aria-keyshortcuts')) return;
    e.preventDefault();
    e.stopPropagation();
    bypassPick(item);
  }, { capture: true, signal });

  /* ───────────── 48. «Не засыпать» — чашка кофе ─────────────
     Пункт с переключателем в меню 🎨; включено — background.js держит
     chrome.power.requestKeepAwake('display'): Мак и экран не засыпают, пока открыт Chrome. Чашка правее кнопки записи
     (раздел 47) — только пока включено; нажатие — выключить. Состояние — один флаг фона в chrome.storage.local
     (bg/life.js; право storage есть и в сборке для магазина — tools/build-store.sh его оставляет): вкладка при загрузке
     спрашивает фон и показывает его ответ, переключатель пишет в фон, фон рассылает всем вкладкам claude.ai
     (darhanio:awake-state, feat/modes-2.js). r20-son2: раньше флаг был ещё и в localStorage вкладки — очистили данные
     сайта, и пункт показывал «выкл», пока фон держал Мак; AWAKE_KEY теперь читается один раз — перенос в фон.
     → 09.12: включено — рядом с палитрой «Оформления» своя кружка (раздел 17, themeCup), палитра остаётся. */
  const AWAKE_KEY = 'darhanio.awake';
  const CUP_ICON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    + '<path d="M10 2v2"/><path d="M14 2v2"/><path d="M6 2v2"/><path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/></svg>';
  let awake = false; // ответ фона; своего флага у вкладки нет
  function awakeOn() { return awake; }
  function awakeSync(on) {
    if (typeof on === 'boolean') awake = on;
    for (const x of document.querySelectorAll('.eo-awake')) x.setAttribute('aria-checked', String(awake));
    D.loop.schedule();
  }
  function awakeSend(m) {
    let p;
    try { p = chrome.runtime.sendMessage({ type: 'darhanio:awake', ...m }); } catch { p = Promise.reject(); }
    return Promise.resolve(p).then((r) => (r?.ok ? r : null), () => null);
  }
  function setAwake(on) {
    const was = awake;
    awakeSync(on);
    awakeSend({ on }).then((r) => {
      if (r || signal.aborted) return;
      awakeSync(was);
      D.ui.toast(on ? D.t('Не засыпать: не вышло — расширение обновилось, обновите страницу и включите ещё раз.', 'Stay awake failed: the extension updated. Reload the page and turn it on again.')
        : D.t('Не засыпать: не вышло — расширение обновилось, обновите страницу и выключите ещё раз.', 'Stay awake failed: the extension updated. Reload the page and turn it off again.'), 5000);
    });
  }
  D.modes = {
    get mh() { return mh; }, manualHint, bypassMenuItem, AWAKE_KEY, CUP_ICON, awakeOn, awakeSync, awakeSend, setAwake,
  };
})();
