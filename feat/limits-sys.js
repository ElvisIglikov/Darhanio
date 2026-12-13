// feat/limits-sys.js — шапка окошка лимитов (Clawd) и блоки системы под плитками: процессор, оперативка.
//
// Разделы: 53б. Шапка окошка и блоки системы.
// Стили: css/56-limits.css.
// Опоры: D.pct, D.ru, D.signal, D.t, D.unit,
//   feat/limits-pop.js (D.limits.lim, D.limits.LIM_RIGHT, D.limits.limTickT +3),
//   feat/context.js (D.context.ctxPop, D.context.ctxSync, D.context.ctxClose),
//   feat/clawd-art.js (D.clawd.art, D.clawd.work), feat/limits-days.js (D.limits.mascotCalm).
// Зовут: feat/limits-pop.js ×9, feat/context.js ×7, feat/clawd-work.js ×1.
// Отдаёт D.limits: CLAWD_SVG, clawdDraw, clawdNext, clawdStop, clawdWork, sys, sysT, limHead, popOpen, popIdle,
//   sysPoll, sysHtml.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - распил-2 (10.12): раздел 53б прежнего limits.js (строки 871–1203) без правок, кроме обращений к окошку
//     (lim, limSync, limClose, LIM_RIGHT, sysAskOpen, limTickT — через D.limits: окошко — feat/limits-pop.js, ниже по
//     манифесту). Своё у файла — то, что окошко берёт у Мака и: опрос chrome.system.* через background.js,
//     графики за 3 ч, приём итога «Разрешить» (sysperm.js), анимации Clawd; плитки лимитов здесь не рисуются.
//   - файл выше feat/limits-pop.js: плитки (раздел 53) при загрузке ничего не делают, и окошко целиком встало ниже, а
//     слушатель message и таймеры — в прежнем порядке.
//   - стили блоков и Clawd (.eo-sys*, .eo-clawd) — в css/56-limits.css вместе с окошком: генератор связей их здесь не
//     видит (раздел CSS один на 53 и 53б).
//   - popOpen / popIdle — общие таймеры окошка лимитов и виджета контекста (feat/context*.js, раздел 6б): тик, опрос,
//     Clawd живут, пока открыто хоть одно.
//   - блок «clawd-moves» сгенерирован tools/clawd_moves.py — после распила-2 его место здесь:
//     `python3 -I tools/clawd_moves.py --js <Darhanio>/extension/feat/limits-sys.js`; руками не править.
// Камни:
//   - скрипту страницы спрашивать chrome.system.* нельзя: «Разрешить» — страница расширения sysperm.html в рамке, итог
//     приходит сообщением { darhanioSys } (shared/consts.js, SYS); отказ помним (darhanio.sysDenied).
//   - расширение перезагружено — chrome.runtime.sendMessage бросает: опрос молча стоит (вкладка старая).
// Проверка: tools/test/zones/limity/ (окошко лимитов открытым), unit: node tools/test/unit/run.js consts.
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;
  const { mascotCalm } = D.limits; // feat/limits-days.js
  /* ───────────── 53б. Шапка окошка и блоки системы ─────────────
     Шапка: Clawd — анимации из Lottie Claude, 12 к/с, при каждом открытии и по нажатию — другая, таймер
     только пока окошко открыто, «уменьшить движение» — стоит; рядом на Маке. Под плитками — блоки, процессор и
     оперативка — chrome.system.* после «Разрешить» (кнопка — страница расширения sysperm.html в рамке: скрипту страницы
     спрашивать Chrome нельзя); температура, видеокарта, диск — только (127.0.0.1:47615, background.js), он
     есть — все пять блоков берём у него, те же числа, что в трее. Отказ помним (darhanio.sysDenied) — другая подпись. */
  const KLODTRAY_URL = 'https://github.com/ElvisIglikov/KlodTray/releases/latest/download/KlodTray.dmg'; // страница скачивания для людей; пусто — ссылки пока нет: предложение без неё
  const SYS_DENIED_KEY = 'darhanio.sysDenied';
  const SYS_POLL_MS = 2000;
  const SYS_SPAN = 3 * 36e5; // окно графиков — 3 ч
  const SYS_GAP = 150e3; // пропуск больше — разрыв линии
  const onMac = /Mac/i.test(navigator.userAgentData?.platform || navigator.platform || '');
  // Рисунок Clawd (кадры, размер, роли кадров) — только feat/clawd-art.js (и в пакете магазина). Пустой (кадров нет) —
  // Clawd нигде не ставится: шапка окошка без него, знаки работы claude.ai остаются родными.
  const { art: CLAWD_ART, work: CLAWD_WORK } = D.clawd;
  const CLAWD_HAVE = CLAWD_ART.sprites.length > 0;
  // Clawd в шапке — анимации из Lottie Claude, при
  // каждом открытии окошка — случайная, не та же, что в прошлый раз (darhanio.clawdMove), нажатие на Clawd — другая;
  // 12 к/с, таймер — только пока окошко открыто; «уменьшить движение» — неподвижный кадр анимации.
  const CLAWD_KEY = 'darhanio.clawdMove';
  const CLAWD_SVG = () => (!CLAWD_HAVE ? '' : `<svg class="eo-clawd" viewBox="0 0 ${CLAWD_ART.w} ${CLAWD_ART.h}" width="${CLAWD_ART.w}" height="${CLAWD_ART.h}"`
    + ` shape-rendering="crispEdges"><title>${D.t('Clawd — нажми, будет другая анимация', 'Clawd — click for another move')}</title><g></g></svg>`);
  const clawdRange = (spec) => spec.split(',').flatMap((part) => {
    const [a, b = a] = part.split('-').map(Number);
    return Array.from({ length: b - a + 1 }, (_, i) => a + i);
  });
  const clawdSprites = CLAWD_ART.sprites.map(([, groups]) => groups.map(([c, d, f]) => [CLAWD_ART.colors[c], d, new Set(clawdRange(f))]));
  const clawdHtml = new Map(); // «спрайт|кадр» → пути
  const clawdWorkParts = new Map(); // кадр (номер или поза взмаха 'up' / 'side') → [[цвет, путь], …]
  const clawdWork = !CLAWD_HAVE || !CLAWD_WORK ? null : {
    w: CLAWD_ART.w, h: CLAWD_ART.h, fps: CLAWD_ART.fps, mid: CLAWD_WORK.mid, still: CLAWD_WORK.still, look: CLAWD_WORK.look,
    in: clawdRange(CLAWD_WORK.in), back: clawdRange(CLAWD_WORK.back), type: clawdRange(CLAWD_WORK.type), out: clawdRange(CLAWD_WORK.out),
    wave: [
      ...Array.from({ length: CLAWD_WORK.wave.swings }, () => ['up', 'side']).flat().flatMap((pose) => Array(CLAWD_WORK.wave.beat).fill(pose)),
      ...Array(CLAWD_WORK.wave.hold).fill(CLAWD_WORK.look),
    ],
    parts(f) {
      if (!clawdWorkParts.has(f)) {
        const pose = typeof f === 'string' ? CLAWD_WORK.wave[f] : '';
        let list = clawdSprites[CLAWD_WORK.sprite].filter((g) => g[2].has(pose ? CLAWD_WORK.look : f)).map(([c, d]) => [c, d]);
        const body = pose && list.find(([, d]) => d.includes(CLAWD_WORK.wave.arm));
        if (body) list = [...list.map(([c, d]) => [c, d.replace(CLAWD_WORK.wave.arm, '')]), [body[0], pose]];
        clawdWorkParts.set(f, list);
      }
      return clawdWorkParts.get(f);
    },
  };
  let clawdMove = null;
  let clawdStart = 0;
  let clawdTimer = 0;
  function clawdFrame(sprite, f) {
    const key = `${sprite}|${f}`;
    if (!clawdHtml.has(key)) clawdHtml.set(key, clawdSprites[sprite].filter((g) => g[2].has(f)).map(([c, d]) => `<path fill="${c}" d="${d}"/>`).join(''));
    return key;
  }
  function clawdDraw() {
    if (!clawdMove) return;
    const frames = clawdMove.seq;
    const f = mascotCalm() ? clawdMove.still : frames[Math.floor((Date.now() - clawdStart) * CLAWD_ART.fps / 1000) % frames.length];
    const key = clawdFrame(clawdMove.sprite, f);
    // Окошко лимитов и виджет контекста (раздел 6б) могут быть открыты разом — кадр один на оба.
    for (const g of [D.limits.lim, D.context.ctxPop].map((el) => el?.querySelector('.eo-clawd > g'))) {
      if (g && g.dataset.f !== key) { g.innerHTML = clawdHtml.get(key); g.dataset.f = key; }
    }
  }
  function clawdStop() { clearInterval(clawdTimer); clawdTimer = 0; }
  function clawdNext() {
    if (!CLAWD_HAVE) return;
    let last = '';
    try { last = localStorage.getItem(CLAWD_KEY) || ''; } catch {}
    const others = CLAWD_ART.moves.filter((m) => m.id !== last);
    const m = others[Math.floor(Math.random() * others.length)] || CLAWD_ART.moves[0];
    try { localStorage.setItem(CLAWD_KEY, m.id); } catch {}
    clawdMove = { ...m, seq: m.seq || clawdRange(m.frames) };
    clawdStart = Date.now();
    clawdStop();
    if (!mascotCalm()) clawdTimer = setInterval(clawdDraw, 1000 / CLAWD_ART.fps);
    clawdDraw();
  }
  const sys = { granted: null, kt: null, cpu: [], mem: [], prev: null }; // cpu: [t, %], mem: [t, занято, всего] — из Chrome
  let sysT = 0;
  const extOrigin = () => { try { return new URL(chrome.runtime.getURL('')).origin; } catch { return ''; } };
  const ktOffer = (text) => ( KLODTRAY_URL ? D.t(`<a class="eo-lim-kt" href="${KLODTRAY_URL}" target="_blank" rel="noopener">${text} · поставить${D.limits.LIM_RIGHT}</a>`, `<a class="eo-lim-kt" href="${KLODTRAY_URL}" target="_blank" rel="noopener">${text} · install${D.limits.LIM_RIGHT}</a>`)
      : D.t(`<span class="eo-lim-kt" title="Ссылки на скачивание пока нет">${text}</span>`, `<span class="eo-lim-kt" title="No download link yet">${text}</span>`));
  function limHead() {
    const v = String(sys.kt?.version || '').replace(/[^\w.\- ]/g, '').slice(0, 20);
    // польза — первой, коротко.
    // надписи «Лимиты всегда на виду — » нет — предлагаем в блоке системы.
    return CLAWD_SVG() + (sys.kt ? `<span class="eo-lim-kt">KlodTray ${v}</span>` : '');
  }
  function sysKeep(list, item) {
    list.push(item);
    while (list.length && list[0][0] < item[0] - SYS_SPAN) list.shift();
  }
  // Таймеры общие у окошка лимитов и виджета контекста (раздел 6б): живут, пока открыто хоть одно.
  const popOpen = () => !!(D.limits.lim || D.context.ctxPop);
  function popIdle() {
    if (popOpen()) return;
    clearTimeout(D.limits.limTickT);
    clearTimeout(sysT);
    clawdStop();
  }
  function sysPoll() {
    clearTimeout(sysT);
    if (!popOpen()) return;
    let ask;
    try { ask = chrome.runtime.sendMessage({ type: 'darhanio:sys' }); } catch { return; } // расширение перезагружено — вкладка старая
    ask.then((r) => {
      if (!popOpen() || !r) return;
      sys.granted = !!r.granted;
      sys.kt = r.kt || null;
      const now = Date.now();
      if (r.cpu) {
        const p = sys.prev, dt = p ? r.cpu.total - p.total : 0;
        if (dt > 0) sysKeep(sys.cpu, [now, Math.max(0, Math.min(100, 100 * (1 - (r.cpu.idle - p.idle) / dt)))]);
        sys.prev = r.cpu;
      }
      if (r.mem?.capacity > 0) sysKeep(sys.mem, [now, Math.max(0, r.mem.capacity - r.mem.available), r.mem.capacity]);
      D.limits.limSync();
      D.context.ctxSync();
    }, () => {}).finally(() => { if (popOpen()) sysT = setTimeout(sysPoll, SYS_POLL_MS); });
  }
  // Итог кнопки «Разрешить» (sysperm.js) и Esc в её рамке.
  addEventListener('message', (e) => {
    const v = e.data?.darhanioSys;
    if (!e.isTrusted || !['granted', 'denied', 'esc'].includes(v) || !popOpen() || e.origin !== extOrigin()) return;
    if (!e.source || ![D.limits.lim, D.context.ctxPop].some((p) => p?.querySelector('.eo-sys-btn')?.contentWindow === e.source)) return;
    if (v === 'esc') { D.limits.limClose(); D.context.ctxClose(); return; }
    try { if (v === 'granted') localStorage.removeItem(SYS_DENIED_KEY); else localStorage.setItem(SYS_DENIED_KEY, '1'); } catch {}
    D.limits.limSync();
    D.context.ctxSync();
    sysPoll();
  }, { signal });
  const sysTone = (h) => (h >= 2 ? '#d9695f' : h === 1 ? '#efc65c' : 'var(--cds-text-accent, #a98bfa)'); // как полосы лимитов
  // Линия за окно: pts — [время, доля 0…1]; точек меньше двух — пустое место той же ширины.
  function sysSpark(pts, tone) {
    if (pts.length < 2) return '<span class="eo-sys-g"></span>';
    const t0 = pts[0][0], span = Math.max(1, pts[pts.length - 1][0] - t0);
    let d = '', prev = null;
    for (const [t, y] of pts) {
      d += `${prev != null && t - prev <= SYS_GAP ? 'L' : 'M'}${((t - t0) / span * 100).toFixed(2)} ${(15 - Math.max(0, Math.min(1, y)) * 14).toFixed(2)}`;
      prev = t;
    }
    return `<span class="eo-sys-g"><svg viewBox="0 0 100 16" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" stroke="${tone}"/></svg></span>`;
  }
  // Строка блока: подпись — в общей колонке (самое длинное имя), линия — от одной x до одной x, число — в колонке
  // «100 %»; длинное значение («занято 22.1 из 36 ГБ») — целиком, уступает линия.
  const sysRow = (name, value, spark, tip) => (value.length > 8
    ? `<div class="eo-sys-r" title="${tip}"><span class="eo-sys-l">${name}</span><span class="eo-sys-x">${spark}<span class="eo-sys-v">${value}</span></span></div>`
    : `<div class="eo-sys-r" title="${tip}"><span class="eo-sys-l">${name}</span>${spark}<span class="eo-sys-v">${value}</span></div>`);
  // Оперативка — десятые ГиБ через запятую (русский интерфейс): «22,1», «36».
  const sysGiB = (b, ru = D.ru()) => { const t = Math.round(b / 1073741824 * 10); return t % 10 ? `${Math.floor(t / 10)}${ru ? ',' : '.'}${t % 10}` : `${t / 10}`; }; // ru — язык варианта пары D.t (r21-hvosty3)
  // Диск — (DiskSpace.gb, 1 ГБ = 10⁹ байт): от 1000 ГБ — «1,5 ТБ», от 10 — целыми, меньше — «4,2 ГБ»; запятая — 
  function sysDisk(b, ru = D.ru()) {
    const v = Math.max(0, b) / 1e9;
    const tb = Math.round(v) >= 1000;
    if (!tb && v >= 10) return D.unit(Math.round(v), ru ? 'ГБ' : 'GB');
    const t = Math.round(tb ? v / 100 : v * 10);
    return D.unit(`${Math.floor(t / 10)}${ru ? ',' : '.'}${t % 10}`, tb ? (ru ? 'ТБ' : 'TB') : (ru ? 'ГБ' : 'GB'));
  }
  const ktTime = (at) => (Number(at) + 978307200) * 1000; // время в файлах — секунды от 01.01.2001
  const pctHealth = (p) => (p >= 90 ? 2 : p >= 70 ? 1 : 0); // MacLoad.health
  function sysHtml() {
    if (sys.granted === null) return ''; // первый ответ ещё не пришёл — без мигания
    if (!sys.granted) {
      let denied = false;
      try { denied = !!localStorage.getItem(SYS_DENIED_KEY); } catch {}
      const src = (() => { try { return chrome.runtime.getURL(`sysperm.html?lang=${D.ru() ? 'ru' : 'en'}`); } catch { return ''; } })();
      // сперва ссылка «Показать процессор и оперативку»; нажатие — (на Маке) и запасное «Разрешить»
      // (Chrome видит только процессор и оперативку). Отказ Chrome — сразу «Разрешить снова».
      if (!denied && !D.limits.sysAskOpen) return D.t('<button type="button" class="eo-sys-show">Показать процессор и оперативку</button>', '<button type="button" class="eo-sys-show">Show CPU and memory</button>');
      const text = denied ? D.t('Chrome не дал доступ. Можно разрешить снова.', 'Chrome denied access. You can allow it again.') : onMac ? D.t('Или только в Chrome', 'Or in Chrome only') : D.t('Процессор и оперативка', 'CPU and memory');
      return (!denied && onMac ? `<div class="eo-sys-note eo-sys-kt">${ktOffer(D.t('Температура, видеокарта, диск — в KlodTray', 'Temperature, GPU, disk — in KlodTray'))}</div>` : '')
        + `<div class="eo-sys-ask${denied ? ' eo-sys-denied' : ''}"><span>${text}</span>`
        + (src ? D.t(`<iframe class="eo-sys-btn" src="${src}" title="Разрешить"></iframe>`, `<iframe class="eo-sys-btn" src="${src}" title="Allow"></iframe>`) : '') + '</div>';
    }
    const rows = [];
    const kt = sys.kt;
    if (kt) {
      const pick = (list, f) => (Array.isArray(list) ? list : []).map((x) => [ktTime(x?.at), f(x)]).filter(([t, v]) => Number.isFinite(t) && v != null && Number.isFinite(v));
      const temp = (x) => x.chipMax ?? x.chipAverage ?? x.battery;
      const tl = pick(kt.temperature, temp), tLast = Array.isArray(kt.temperature) ? kt.temperature[kt.temperature.length - 1] : null;
      if (tl.length) rows.push(sysRow(D.t('Температура', 'Temperature'), `${Math.round(tl[tl.length - 1][1])}°`, sysSpark(tl.map(([t, v]) => [t, (v - 20) / 80]), sysTone(tLast?.state ?? 0)), D.t('Температура процессора', 'CPU temperature')));
      for (const [key, name] of [['cpu', D.t('Процессор', 'CPU')], ['gpu', D.t('Видеокарта', 'GPU')]]) {
        const l = pick(kt.load, (x) => x[key]);
        if (!l.length) continue;
        const v = l[l.length - 1][1];
        rows.push(sysRow(name, D.pct(Math.round(v)), sysSpark(l.map(([t, p]) => [t, p / 100]), sysTone(pctHealth(v))), name));
      }
      const ml = (Array.isArray(kt.memory) ? kt.memory : []).filter((x) => x?.used > 0 && x?.total > 0);
      const mLast = ml[ml.length - 1];
      if (mLast) rows.push(sysRow(D.t('Оперативка', 'Memory'), D.t(`занято ${sysGiB(mLast.used, true)} из ${D.unit(sysGiB(mLast.total, true), 'ГБ')}`, `${sysGiB(mLast.used, false)} of ${D.unit(sysGiB(mLast.total, false), 'GB')} used`), sysSpark(ml.map((x) => [ktTime(x.at), x.used / x.total]), sysTone(mLast.level >= 4 ? 2 : mLast.level === 2 ? 1 : 0)), D.t('Оперативная память', 'Memory')));
      if (kt.disk?.total > 0) rows.push(sysRow(D.t('Диск', 'Disk'), D.t(`свободно ${sysDisk(kt.disk.free, true)}`, `${sysDisk(kt.disk.free, false)} free`), '<span class="eo-sys-g"></span>', D.t('Свободно на диске', 'Free disk space')));
      return rows.join('');
    }
    const c = sys.cpu[sys.cpu.length - 1];
    rows.push(sysRow(D.t('Процессор', 'CPU'), c ? D.pct(Math.round(c[1])) : '—', sysSpark(sys.cpu.map(([t, p]) => [t, p / 100]), sysTone(c ? pctHealth(c[1]) : 0)), D.t('Загрузка процессора', 'CPU load')));
    const m = sys.mem[sys.mem.length - 1];
    rows.push(sysRow(D.t('Оперативка', 'Memory'), m ? D.t(`занято ${sysGiB(m[1], true)} из ${D.unit(sysGiB(m[2], true), 'ГБ')}`, `${sysGiB(m[1], false)} of ${D.unit(sysGiB(m[2], false), 'GB')} used`) : '—', sysSpark(sys.mem.map(([t, u, a]) => [t, u / a]), sysTone(m ? (m[1] / m[2] >= 0.9 ? 2 : m[1] / m[2] >= 0.8 ? 1 : 0) : 0)), D.t('Оперативная память', 'Memory')));
    rows.push(`<div class="eo-sys-note">${onMac ? ktOffer(D.t('Температура, видеокарта, диск — в KlodTray', 'Temperature, GPU, disk — in KlodTray')) : D.t('Температуру, видеокарту и диск браузер не видит.', 'The browser can’t see temperature, GPU or disk.')}</div>`);
    return rows.join('');
  }
  Object.defineProperties(D.limits, Object.getOwnPropertyDescriptors({
    get CLAWD_SVG() { return CLAWD_SVG(); }, clawdDraw, clawdNext, clawdStop, clawdWork, sys, get sysT() { return sysT; }, limHead, popOpen, popIdle, sysPoll,
    sysHtml,
  }));
})();
