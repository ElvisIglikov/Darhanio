// feat/limits-pop.js — окошко лимитов: плитки «Неделя», «Сброс», «Fable», «5 часов», открыть, закрыть, место, клавиши.
//
// Разделы: 53. Окошко лимитов по наведению на «N% week».
// Стили: css/09-limits.css, css/52-fullview.css, css/56-limits.css.
// Опоры: D.SEL, D.on, D.onStart, D.ru, D.signal, D.t,
//   feat/limits-sys.js (D.limits.limHead, D.limits.clawdDraw, D.limits.clawdNext +6),
//   feat/limits.js (D.limits.weekFetch, D.limits.openUsage, D.limits.weekApi +1), feat/limits-days.js (D.limits.DAY),
//   feat/context.js (D.context.ctxSync), kit/overlay.js (D.overlay.add).
// Зовут: feat/context.js ×6, feat/limits-sys.js ×6, feat/limits.js ×1.
// Отдаёт D.limits: lim, limTickT, sysAskOpen, LIM_RIGHT, limHtml, limTick, limPut, limSync, limClose.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - распил-2 (10.12): раздел 53 прежнего limits.js — плитки (строки 721–870) и открыть / закрыть / слушатели
//     (1204–1334) — плюс нажатия, что открывают окошко (564–579 по надписи, 589–602 правой кнопкой по значку панели):
//     они пишут limPinned / limAnchor. Шапка окошка и блоки системы — feat/limits-sys.js (выше по манифесту), число
//     недели — feat/limits.js. Жалоба «окошко не открывается / не закрывается / не там / цифры» — сюда.
//   - порядок регистраций прежний: click и contextmenu значка раньше pointerover…visibilitychange, contextmenu надписи
//     (feat/limits.js) — раньше contextmenu значка; других таких слушателей между частями нет.
//   - Fable слева, 5 часов справа — как в
//     трей-приложении лимитов на Маке: один вид лимитов везде.
//   - окошко — по нажатию, не по наведению; закреплённое закрывают повторное нажатие, Esc, щелчок мимо.
// Камни:
//   - разметку пишем, только когда она сменилась (limPut, data-sig): наблюдатель раздела 19 на любую запись в body
//     снова зовёт update — безусловная запись дала бы цикл.
//   - по abort таймеры гасим безусловно (WF1 09.12, Г2 2.1): части лимитов убираются раньше context-2.js, popIdle
//     видел бы открытый виджет контекста и ничего не снимал.
//   - limPlural — копия правила склонений feat/select.js (selRu); равенство держит tools/test/unit/sklonenija.test.js.
// Проверка: tools/test/zones/limity/ (окошко, наложение поверх полей); unit — node tools/test/unit/run.js sklonenija.
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;
  const { weekFetch, openUsage } = D.limits; // feat/limits.js
  const { DAY } = D.limits; // feat/limits-days.js
  const { limHead, clawdDraw, clawdNext, clawdStop, sysHtml, sysPoll, popOpen, popIdle } = D.limits; // feat/limits-sys.js
  /* ───────────── 53. Окошко лимитов по наведению на «N% week» ─────────────
     Перенос панели лимитов
     четыре плитки — «Неделя», «Сброс»,
     «Fable», «5 часов» (Fable слева); тексты, пороги цвета и счёт сроков — как там. Нажатие на плитку сворачивает её ряд
     состояние — darhanio.limFold.: наведением не открывается, только нажатием на надпись; Esc, уход со
     вкладки — закрывают сразу. Нажатие на надпись
     закрепляет окошко: уход мыши его не закрывает — только повторное нажатие, Esc, щелчок мимо;
     внизу отметка «Закреплено» и ссылка «Использование ›» (страница claude.ai, куда раньше вело нажатие). */
  const LIM_FOLD_KEY = 'darhanio.limFold';
  const LIM_CLOSE_MS = 260;
  let lim = null; // открытое окошко
  let limPinned = false; // закреплено нажатием на надпись
  let limAnchor = null; // надпись, над которой открыли
  let limCloseT = 0;
  let limTickT = 0;
  let sysAskOpen = false; // нажата «Показать процессор и оперативку» (до закрытия окошка)
  const limWordmark = (t) => {
    const wm = t instanceof Element && t.closest('[data-app-wordmark]');
    return wm && wm.querySelector('span[data-eo-week]') ? wm : null; // обычная «Code» — окна нет: и вложенный span
  };
  const limVisible = (wm) => wm?.isConnected && wm.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const limFold = () => {
    let f = null;
    try { f = JSON.parse(localStorage.getItem(LIM_FOLD_KEY) || 'null'); } catch {}
    // По умолчанию всё развёрнуто — четыре крупные плитки, (до того низ был свёрнут).
    return { top: f?.top === true, bottom: f?.bottom === true };
  };
  const LIM_DOWN = '<svg viewBox="0 0 9 9" aria-hidden="true"><path d="M1.5 3 4.5 6 7.5 3"/></svg>';
  const LIM_RIGHT = '<svg viewBox="0 0 9 9" aria-hidden="true"><path d="M3 1.5 6 4.5 3 7.5"/></svg>';
  const limPlural = (n, one, few, many) => {
    const tens = n % 100, ones = n % 10;
    if (tens >= 11 && tens <= 14) return many;
    return ones === 1 ? one : ones >= 2 && ones <= 4 ? few : many;
  };
  const LIM_WD = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
  const pad2 = (n) => String(n).padStart(2, '0');
  // StatusIcon.resetClock: «сб 06:00».
  const limClock = (t, ru = D.ru()) => { const d = new Date(Math.round(t / 60e3) * 60e3); return `${(ru ? LIM_WD : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'])[d.getDay()]} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
  // PanelShort.heroParts / left: минуты до сброса, при днях минут нет.
  const limSplit = (t, now) => { const m = Math.max(0, Math.round((t - now) / 60e3)); return [Math.floor(m / 1440), Math.floor((m % 1440) / 60), m % 60]; };
  const limHero = (t, now) => {
    const [d, h, m] = limSplit(t, now);
    const p = [];
    if (d) p.push([d, D.ru() ? limPlural(d, 'день', 'дня', 'дней') : (d === 1 ? 'day' : 'days')]);
    if (h) p.push([h, D.t('ч', 'h')]);
    if (!d && m) p.push([m, D.t('мин', 'min')]);
    return p.length ? p : [['<1', D.t('мин', 'min')]];
  };
  const limShort = (t, now) => {
    const [d, h, m] = limSplit(t, now);
    const p = [];
    if (d) p.push(D.t(`${d} дн`, `${d} d`));
    if (h) p.push(D.t(`${h} ч`, `${h} h`));
    if (!d && m) p.push(D.t(`${m} мин`, `${m} min`));
    return p.length ? p.join(' ') : D.t('< 1 мин', '< 1 min');
  };
  // StatusIcon.resetText: «сброс через 58 мин» / «сброс через 3 ч 12 мин» / «сброс пт 08:00».
  const limResetText = (t, now) => {
    if (!t || t <= now) return '';
    const s = (t - now) / 1e3;
    if (s >= 86400) return D.t(`сброс ${limClock(t, true)}`, `resets ${limClock(t, false)}`);
    const min = Math.max(1, Math.ceil(s / 60));
    // Срок не рвётся посередине — перенос только после «через».
    if (min < 60) return D.t(`сброс через ${min}\u00a0мин`, `resets in ${min}\u00a0min`);
    return D.t(`сброс через ${Math.floor(min / 60)}\u00a0ч${min % 60 ? `\u00a0${min % 60}\u00a0мин` : ''}`, `resets in ${Math.floor(min / 60)}\u00a0h${min % 60 ? `\u00a0${min % 60}\u00a0min` : ''}`);
  };
  // StatusIcon.staleText: «25 мин назад», «3 ч назад», «вчера в 21:40», «11.10 в 21:40».
  const limStale = (at, now) => {
    const min = Math.max(1, Math.floor((now - at) / 60e3));
    if (min < 60) return D.t(`${min} мин назад`, `${min} min ago`);
    const d = new Date(at), today = new Date(now);
    if (min < 12 * 60 || d.toDateString() === today.toDateString()) return D.t(`${Math.floor(min / 60)} ч назад`, `${Math.floor(min / 60)} h ago`);
    const time = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
    today.setDate(today.getDate() - 1); // предыдущая местная дата, даже если в сутках 23 или 25 часов
    if (d.toDateString() === today.toDateString()) return D.t(`вчера в ${time}`, `yesterday at ${time}`);
    return `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)} ${D.t('в', 'at')} ${time}`;
  };
  // Цвет полосы по остатку: ≤ 10 % — красный, ≤ 20 % — жёлтый, иначе акцент темы; несвежее — серое.
  const limBar = (pct, stale) => {
    if (pct == null || !(pct > 0)) return '<div class="eo-lim-bar"></div>';
    const left = 100 - pct;
    const c = stale ? '#9b9ba1' : left <= 10 ? '#d9695f' : left <= 20 ? '#efc65c' : 'var(--cds-text-accent, #a98bfa)';
    return `<div class="eo-lim-bar"><i style="width:${Math.min(100, pct)}%;background:${c}"></i></div>`;
  };
  const limPct = (x) => String(Math.round(x));
  // Состояние окошка — одна строка разметки: пишем в DOM, только когда она сменилась (наблюдатель раздела 19 на любую
  // запись в body снова зовёт update — безусловная запись дала бы цикл).
  // compact — свёрнутые строки всегда (виджет контекста, раздел 6б).
  function limHtml(compact) {
    const now = Date.now();
    const fold = compact ? { top: true, bottom: true } : limFold();
    const api = D.limits.weekApi && now - D.limits.weekApi.at < 10 * 60e3 ? D.limits.weekApi : null; // свежий ответ /usage — знаем, каких лимитов нет
    const stale = !D.limits.week.live;
    const wPct = parseFloat(String(D.limits.week.pct).replace(',', '.'));
    const reset = D.limits.week.resetAt > now ? D.limits.week.resetAt : null;
    // 5 часов: число (подпись кольца или API) / «нет» (свежий ответ без него) / неизвестно.
    const five = D.limits.week.five != null ? { pct: D.limits.week.five, at: api?.fiveAt ?? null } : api ? 'none' : null;
    const fable = api ? (api.fable || 'none') : null;
    const label = (name, open) => `<div class="eo-lim-l"><span>${name}</span>${open ? LIM_DOWN : LIM_RIGHT}`;
    const row = (r, extra, name, value) => `<div class="eo-lim-c eo-lim-r eo-lim-${r}${extra}" data-row="${r}">${label(name, false)}</div><span class="eo-lim-v">${value}</span></div>`;
    const v = (x) => (x === 'none' ? D.t('нет', 'none') : x ? `${limPct(x.pct)}%` : ''); // проценты подписки — слитно на обоих языках
    const parts = [];
    const wide = reset ? '' : ' eo-lim-wide';
    if (fold.top) {
      parts.push(row('top', wide, D.t('Неделя', 'Week'), Number.isFinite(wPct) ? `${limPct(wPct)}%` : ''));
      if (reset) parts.push(row('top', '', D.t('Сброс', 'Reset'), limShort(reset, now)));
    } else {
      parts.push(`<div class="eo-lim-c eo-lim-top${wide}" data-row="top">${label(D.t('Неделя', 'Week'), true)}</div>`
        + `<div class="eo-lim-h${stale ? ' eo-lim-sub' : ''}"><b>${Number.isFinite(wPct) ? limPct(wPct) : '—'}</b><i>%</i></div>`
        + limBar(wPct, stale)
        + (stale && D.limits.week.at ? `<div class="eo-lim-n">${D.t('было', 'as of')} ${limStale(D.limits.week.at, now)}</div>` : '') + '</div>');
      if (reset) {
        const start = new Date(reset);
        start.setDate(start.getDate() - 7);
        // Буквы дней сняты
        let segs = '';
        for (let i = 0; i < 7; i++) {
          const from = +start + i * DAY;
          const f = Math.max(0, Math.min(1, (now - from) / DAY)); // та же доля суток, что у чёрточек под надписью (раздел 13)
          segs += f > 0 ? `<i><u style="width:max(5px, ${Math.round(f * 1000) / 10}%)"></u></i>` : '<i></i>';
        }
        const hero = limHero(reset, now).map(([n, u], i) => `${i ? '<i> </i>' : ''}<b>${n}</b><i> ${u}</i>`).join('');
        parts.push(`<div class="eo-lim-c eo-lim-top" data-row="top">${label(D.t('Сброс', 'Reset'), true)}<span class="eo-lim-clock">${limClock(reset)}</span></div>`
          + `<div class="eo-lim-h"><b class="eo-lim-strut">0</b><span class="eo-lim-fit">${hero}</span></div>`
          + `<div class="eo-lim-s">${segs}</div></div>`);
      }
    }
    if (fold.bottom) {

      parts.push(row('bottom', '', 'Fable', v(fable)), row('bottom', '', D.t('5 часов', '5 hours'), v(five)));
    } else {
      const tile = (name, x, note) => {
        const absent = x === 'none';
        const num = absent ? D.t('нет', 'none') : x ? limPct(x.pct) : '—';
        return `<div class="eo-lim-c eo-lim-bottom" data-row="bottom">${label(name, true)}</div>`
          + `<div class="eo-lim-h${!x || absent || stale ? ' eo-lim-sub' : ''}"><b>${num}</b>${absent ? '' : '<i>%</i>'}</div>`
          + limBar(absent || !x ? null : x.pct, stale)
          + (absent ? '' : `<div class="eo-lim-n">${note || ' '}</div>`) + '</div>';
      };
      // подпись — одна короткая строка,
      // при «нет» её нет вовсе (крупное «нет» под именем плитки уже всё сказало).
      // Fable слева, 5 часов справа.
      parts.push(tile('Fable', fable, D.t('Входит в неделю', 'Counts toward week')),
        tile(D.t('5 часов', '5 hours'), five, five && five !== 'none' ? limResetText(five.at, now) : ''));
    }
    return parts.join('');
  }
  // «Закреплено» снято: закреплённое окошко
  // видно по рамке посветлее, закрывают его повторное нажатие, Esc, щелчок мимо.
  const limFoot = () => `<a class="eo-lim-use" href="#settings/usage">${D.t('Использование', 'Usage')}${LIM_RIGHT}</a>`;
  // Срок «Сброса» шире плитки — ужать кегли одной долей; стоит на базовой линии числа «Недели» (невидимая «0» той же
  // строки, .eo-lim-strut), от цифр до полосы — то же расстояние, что у соседей.
  function limFit() {
    const fit = lim?.querySelector('.eo-lim-fit');
    if (!fit) return;
    fit.style.removeProperty('--k');
    const w = fit.parentElement.clientWidth;
    const natural = fit.getBoundingClientRect().width;
    const k = natural > 0 && w > 0 ? Math.min(1, (w * 0.94) / natural) : 1;
    if (k < 1) fit.style.setProperty('--k', String(Math.round(k * 1000) / 1000));
  }
  function limPlace() {
    if (!lim || !limVisible(limAnchor)) return; // якорь пропал («подглядывание» спряталось) — место прежнее
    const r = limAnchor.getBoundingClientRect();
    const sb = limAnchor.tagName === 'BUTTON'; // значок панели: под ним, от его левого края
    const bar = !sb && limAnchor.closest(D.SEL.sideTop);
    const top = `${Math.round((bar ? bar.getBoundingClientRect().bottom : r.bottom + 12) + 2)}px`;
    const w = lim.offsetWidth;
    const left = `${Math.round(Math.max(8, Math.min(sb ? r.left : (r.left + r.right) / 2 - w / 2, innerWidth - w - 8)))}px`;
    if (lim.style.top !== top) lim.style.top = top;
    if (lim.style.left !== left) lim.style.left = left;
  }
  function limTick() {
    clearTimeout(limTickT);
    if (popOpen()) limTickT = setTimeout(() => { limSync(); D.context.ctxSync(); limTick(); }, 60e3 - (Date.now() % 60e3) + 50); // срок меняется раз в минуту
  }
  const limPut = (el, h) => { if (!el || el.dataset.sig === h) return false; el.innerHTML = h; el.dataset.sig = h; return true; };
  function limSync() {
    if (!lim) return;
    const sb = limAnchor?.tagName === 'BUTTON'; // открыто с значка панели, не с надписи (ссылка)
    if (!D.limits.week || (!sb && !document.querySelector('[data-app-wordmark] span[data-eo-week]'))) { limClose(); return; }
    if (sb && !limVisible(limAnchor)) {
      // Значок панели сменился (показали или скрыли меню) — держимся за видимый новый, нет его — закрываем.
      const next = [...document.querySelectorAll('button[data-eo-wpct]')].find((x) => limVisible(x));
      if (next) limAnchor = next; else { limClose(); return; }
    } else if (!limVisible(limAnchor)) {
      // Надпись создана заново (показали панель) — держимся за новую. Нет видимой, а мышь в окошке («подглядывание»
      // спряталось, когда мышь ушла с него) — окно живёт, пока мышь в нём.
      const next = [...document.querySelectorAll('[data-app-wordmark]')].find((x) => limWordmark(x) && limVisible(x));
      if (next) limAnchor = next;
      else if (!limPinned && !lim.matches(':hover')) { limClose(); return; }
    }
    if (lim.hasAttribute('data-pinned') !== limPinned) lim.toggleAttribute('data-pinned', limPinned);
    // Четыре части — каждая со своей подписью: блоки системы меняются раз в 2 с, рамка «Разрешить» и Clawd не
    // пересоздаются, пока их разметка та же.
    const [hd, grid, box, foot] = lim.children;
    if (limPut(hd, limHead())) clawdDraw(); // шапку пересоздали — кадр сразу, не через такт
    if (limPut(grid, limHtml())) limFit();
    limPut(box, sysHtml());
    limPut(foot, limFoot());
    limPlace();
  }
  function limOpen(wm) {
    if (lim || !D.limits.week) return;
    limAnchor = wm;
    // при открытии всё развёрнуто — свёрнутый нажатием ряд живёт до закрытия окошка.
    try { localStorage.removeItem(LIM_FOLD_KEY); } catch {}
    sysAskOpen = false;
    lim = document.createElement('div');
    lim.className = 'eo-lim';
    lim.setAttribute('role', 'dialog');
    lim.setAttribute('aria-label', D.t('Лимиты', 'Limits'));
    // Нажатие внутри — свернуть/развернуть ряд; до страницы не доходит, окно не закрывается.
    lim.addEventListener('pointerdown', (e) => e.stopPropagation());
    lim.addEventListener('click', (e) => {
      e.stopPropagation();
      if (e.target.closest?.('.eo-clawd')) { clawdNext(); return; } // только анимация: ряд не сворачивается
      if (e.target.closest?.('.eo-sys-show')) { sysAskOpen = true; limSync(); return; }
      if (e.target.closest?.('.eo-lim-use')) {
        if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // новая вкладка — как у обычной ссылки
        e.preventDefault();
        limClose();
        openUsage();
        return;
      }
      const card = e.target.closest?.('.eo-lim-c');
      if (!card) return;
      const f = limFold();
      f[card.dataset.row] = !f[card.dataset.row];
      try { localStorage.setItem(LIM_FOLD_KEY, JSON.stringify(f)); } catch {}
      limSync();
    });
    lim.innerHTML = '<div class="eo-lim-hd"></div><div class="eo-lim-g"></div><div class="eo-sys"></div><div class="eo-lim-f"></div>';
    document.body.append(lim);
    limSync();
    if (!lim) return; // limSync закрыл окошко (нет видимой опоры) — Clawd и опросы без окна не запускаем
    clawdNext();
    limTick();
    sysPoll();
    weekFetch(); // цифры свежие; пришёл ответ — schedule() → update() → limSync()
  }
  function limClose() {
    clearTimeout(limCloseT);
    lim?.remove();
    lim = null;
    limAnchor = null;
    limPinned = false;
    clawdStop(); // Clawd живёт только в окошке лимитов — открытый виджет контекста его не держит
    popIdle();
  }
  // Смена языка (r21-hvosty4): окошко и виджет контекста — заново, как «Мои модули» (feat/mods-okno.js): день сброса
  // (limClock) и сроки (limShort, limHero) собраны вне пары D.t — relabel их не переводит, до перерисовки стоял старый язык.
  D.onStart(() => D.on('lang', () => { limSync(); D.context.ctxSync(); }));
  addEventListener('click', (e) => {
    const wm = e.target.closest?.('[data-app-wordmark]');
    if (!wm || !e.isTrusted || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (!wm.querySelector('span[data-eo-week]')) return; // обычная надпись «Code» — обычная ссылка
    e.preventDefault();
    e.stopImmediatePropagation();
    // нажатие закрепляет окошко лимитов (раздел 53), повторное — закрывает. «Использование» — ссылкой внутри окошка.
    if (lim && limPinned) { limClose(); return; }
    if (!lim) { if (!limVisible(wm)) return; limOpen(wm); }
    if (!lim) return;
    limAnchor = wm;
    limPinned = true;
    clearTimeout(limCloseT);
    limSync();
  }, { capture: true, signal });
  // правая кнопка по значку панели с числом недели — окошко лимитов (закреплено), повторная — закрывает.
  const limSbBtn = (t) => (t instanceof Element ? t.closest('button[data-eo-wpct]') : null);
  addEventListener('contextmenu', (e) => {
    const b = limSbBtn(e.target);
    if (!b || e.shiftKey || e.altKey) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (lim && limAnchor === b) { limClose(); return; }
    limClose();
    limOpen(b);
    if (!lim) return;
    limPinned = true;
    limSync();
  }, { capture: true, signal });
  document.addEventListener('pointerover', (e) => {
    if (lim?.contains(e.target)) { clearTimeout(limCloseT); return; }
    const wm = limWordmark(e.target);
    if (!wm) return;
    clearTimeout(limCloseT);
    if (lim && limVisible(wm)) limAnchor = wm; // наведение окошко не открывает — только нажатие
  }, { passive: true, signal });
  document.addEventListener('pointerout', (e) => {
    if (!(lim?.contains(e.target) || limWordmark(e.target))) return;
    const to = e.relatedTarget;
    if (to && (lim?.contains(to) || limWordmark(to))) return; // внутри надписи или окошка, или между ними напрямую
    if (lim && !limPinned) { clearTimeout(limCloseT); limCloseT = setTimeout(limClose, LIM_CLOSE_MS); }
  }, { passive: true, signal });
  // Щелчок мимо закреплённого окошка — закрыть (по надписи — обработчик нажатия выше).
  document.addEventListener('pointerdown', (e) => {
    if (lim && limPinned && !lim.contains(e.target) && !limWordmark(e.target) && !(e.button === 2 && limSbBtn(e.target))) limClose();
  }, { capture: true, passive: true, signal });
  // Esc — общий разбор D.overlay (kit/overlay.js; шаг 8д: был свой слушатель keydown). Из поля ввода тоже (field):
  // окошко у надписи, а Esc в поле claude.ai остановил бы ответ. K2: первый Esc закрывает только окошко — разбор его гасит,
  // режим чтения (feat/fullview.js) его не видит. D.onStart — kit/overlay.js ниже по манифесту.
  D.onStart(() => signal.addEventListener('abort', D.overlay.add({ id: 'limity', prio: 2060, el: () => lim, isOpen: () => !!lim, field: () => true, close: () => limClose() })));
  // Ушли в другое окно — открытое наведением закрываем, закреплённое живёт; щелчок в рамку страницы — это «мимо».
  // Фокус ушёл в рамку «Разрешить» самого окошка — это не уход.
  addEventListener('blur', () => {
    setTimeout(() => {
      const a = document.activeElement;
      if (lim?.contains(a)) return;
      if (!limPinned || a?.tagName === 'IFRAME') limClose();
    }, 0);
  }, { signal });
  addEventListener('resize', () => { limFit(); limPlace(); }, { signal });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') limClose(); }, { signal });
  /* WF1 09.12 (Г2 2.1): по abort таймеры гасим безусловно, а не через popIdle() внутри limClose(). Причина: limits.js
     убирается раньше context-2.js (порядок манифеста) — в этот миг ctxPop ещё не обнулён, popOpen() видит открытый виджет
     контекста, popIdle() ничего не снимает, и Clawd (12 кадров в секунду) с минутным тиком старой копии жили вечно. */
  signal.addEventListener('abort', () => { limClose(); clawdStop(); clearTimeout(limTickT); clearTimeout(D.limits.sysT); });
  Object.defineProperties(D.limits, Object.getOwnPropertyDescriptors({
    get lim() { return lim; }, get limTickT() { return limTickT; }, get sysAskOpen() { return sysAskOpen; }, LIM_RIGHT,
    limHtml, limTick, limPut, limSync, limClose,
  }));
})();
