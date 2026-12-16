// feat/improve-2.js — «Улучшать мои тексты»: вид в ленте — улучшенный текст на сообщении, значок, подсказка, нажатия.
// Пила (tools/pila) из content.js: «55. «Улучшать мои тексты» — длинное соо…». Часть 2 из 2 (распил-2, 10.12): данные
// и запрос — feat/improve.js сразу выше по манифесту.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/51-improve.css.
// Опоры: D.SEL, D.ru, D.signal, D.t, feat/improve.js (D.improve.IMP_MSG, D.improve.impProg, D.improve.impDur +11),
//   kit/overlay.js (D.overlay.add, D.overlay.NATIVE_MENU), core/ns.js (D.input.kbFocus).
// Зовут: feat/improve.js ×1, feat/select.js ×1.
// Отдаёт D.improve: improveFeed, impTipEsc.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - отдельно от данных (распил-2, 10.12): жалоба «значок не тот», «подсказка не там», «текст не переключается»,
//     «сырые ** в улучшенном» ищется тут; «не улучшает», «не тот промпт», «пропало» — в feat/improve.js. Записи
//     (D.improve.impList) и действия (improveRun, improveCancel, impFlip, impSave) берём оттуда, назад ничего не зовут.
//   - шаг цикла improveFeed (core/loop.js берёт D.improve.improveFeed в момент кадра): лента виртуальная, значок и
//     блок текста ставим на каждом проходе; текст сообщения claude.ai не трогаем — прячем атрибутом data-eo-imp-tg.
//   - имя -2, а не «improve-feed»: дописывать зону D.improve (improveFeed — шаг цикла, его ищет core/loop.js в
//     D.improve) может только часть <файл>-N.js ниже по манифесту (tools/check/imena.js, п. 1, договор с пилой).
//   - файл — сразу за feat/improve.js (до feat/dock-4.js): слушатели при загрузке (уборка по abort, подсказка, щелчок)
//     ставятся в том же порядке, что и до распила.
//   - подсказка у значка (~95 строк) не вынесена — мельче 150 строк и сцеплена с impPaint (impTipFor, impTipHide).
// Камни:
//   - сообщение узнаём по буквам и цифрам без начального номера списка (impSig). Подпись блока кешируется
//     в impSigOf — сообщение после отправки не меняется.
//   - подсказка — одна на страницу, в body с position: fixed (предки ленты с transform её сдвинули бы).
//   - Esc подсказки — на захвате с stopPropagation: Esc страницы (остановить ответ) при открытой подсказке не срабатывает.
// Проверка: tools/test/zones/teksty/uluchshat.js; вид и нажатия — живой plans/tests/texts.js.
(() => {
  const D = globalThis.Darhanio;
  const { SEL, signal } = D;

  // Значок и текст на сообщении. Текст сообщения (блок абзацев claude.ai) не трогаем — только прячем атрибутом и
  // ставим рядом свой блок с улучшенным; картинки, свёртка «Показать ещё» и кнопки сообщения остаются страницы.
  // Блок текста — общий предок всех абзацев (длинное может лечь пачками в обёртки, как в поле ввода).
  const impTg = (um) => {
    const ps = um.querySelectorAll('[data-testid="user-message"] :is(p, ol, ul)');
    let tg = ps[0]?.parentElement || null;
    while (tg && !tg.contains(ps[ps.length - 1])) tg = tg.parentElement;
    return tg;
  };
  const impSigOf = new WeakMap(); // блок текста → подпись (сообщение после отправки не меняется)
  function impUnpaint(um) {
    um.removeAttribute('data-eo-imp'); um.removeAttribute('data-eo-imp-id');
    um.querySelectorAll('[data-eo-imp-tg]').forEach((x) => x.removeAttribute('data-eo-imp-tg'));
    um.querySelectorAll('.eo-imp-text, .eo-imp-badge').forEach((x) => x.remove());
  }
  signal.addEventListener('abort', () => document.querySelectorAll(`${D.improve.IMP_MSG}[data-eo-imp]`).forEach(impUnpaint));
  // Улучшенный текст — своими элементами, только textContent (разметку ответа как HTML не берём). Как карточка
  // «ЗАДАЧИ:» —
  // мелкий заголовок и пункты «1. 2. 3.» с висячим номером; «ГОЛОСОВОЕ:» — свёрнутым разделом (нажать — раскрыть),
  // абзацы как есть. Старые записи — как раньше: «**Тема**» — заголовок, «- » — пункт, «  - » — подпункт.
  const impInline = (el, s) => s.split(/\*\*(.+?)\*\*/g).forEach((x, i) => {
    if (!x) return;
    if (i % 2) { const b = document.createElement('strong'); b.textContent = x; el.append(b); } else el.append(x);
  });
  function impRender(tx, text) {
    tx.replaceChildren();
    let box = tx;
    for (let line of text.split('\n')) {
      if (!line.trim()) continue;
      const sec = line.match(/^[ \t]*(?:#{1,4}[ \t]*)?\*{0,2}[ \t]*(ЗАДАЧ[АИ]|ГОЛОСОВОЕ)[ \t]*:?[ \t]*\*{0,2}[ \t]*:?[ \t]*(.*)$/);
      if (sec) {
        const voice = sec[1] === 'ГОЛОСОВОЕ';
        const hd = document.createElement(voice ? 'summary' : 'div');
        hd.className = 'eo-imp-sec';
        hd.textContent = voice ? D.t('Голосовое', 'Voice') : D.t('Задачи', 'Tasks');
        if (voice) { box = document.createElement('details'); box.className = 'eo-imp-voice'; box.append(hd); tx.append(box); } else { box = tx; tx.append(hd); }
        if (!sec[2].trim()) continue;
        line = sec[2]; // «ЗАДАЧИ: одно дело» — дело той же строкой
      }
      const h = line.match(/^\s*(?:#{1,4}\s+)?\*\*([^*]+)\*\*:?\s*$/) || line.match(/^\s*#{1,4}\s+(.+)$/);
      const num = !h && line.match(/^[ \t]*(\d+)[.)][ \t]+(.*)$/);
      const li = !h && !num && line.match(/^([ \t]*)[-•*]\s+(.*)$/);
      const el = document.createElement('div');
      if (h) { el.className = 'eo-imp-h'; el.textContent = h[1].replace(/\*\*/g, '').trim(); }
      else if (num) { el.className = 'eo-imp-num'; el.dataset.n = `${num[1]}.`; impInline(el, num[2]); }
      else if (li) { el.className = li[1].replace(/\t/g, '  ').length >= 2 ? 'eo-imp-li eo-imp-sub' : 'eo-imp-li'; impInline(el, li[2]); }
      else { el.className = 'eo-imp-p'; impInline(el, line.trim()); }
      box.append(el);
    }
  }
  // «Улучшаю…» с ходом (только во вкладке, где идёт запрос): первые 3 с — без цифр, пока модель думает — секунды,
  // пишет — номер пункта блока ЗАДАЧИ.
  function impLoadLabel(it) {
    const p = D.improve.impProg.get(it.id);
    const s = p ? Math.floor((Date.now() - p.t0) / 1e3) : 0;
    if (s < 3) return D.t('Улучшаю…', 'Improving…');
    return p.n ? D.t(`Улучшаю… пункт ${p.n}`, `Improving… item ${p.n}`) : `${D.t('Улучшаю…', 'Improving…')} ${s < 60 ? `${s} ${D.t('с', 's')}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`}`;
  }
  function impPaint(um, tg, it) {
    const show = it.st === 'ready' ? it.show : 'orig';
    if (um.getAttribute('data-eo-imp') !== it.st) um.setAttribute('data-eo-imp', it.st);
    if (um.getAttribute('data-eo-imp-id') !== it.id) um.setAttribute('data-eo-imp-id', it.id);
    let tx = tg.nextElementSibling?.classList.contains('eo-imp-text') ? tg.nextElementSibling : null;
    if (it.st === 'ready') {
      if (!tx) { tx = document.createElement('div'); tx.className = 'eo-imp-text'; tg.after(tx); }
      if (tx.eoSrc !== it.better) { tx.eoSrc = it.better; impRender(tx, it.better); }
    } else tx?.remove();
    const was = tg.getAttribute('data-eo-imp-tg');
    if (was !== show) {
      tg.setAttribute('data-eo-imp-tg', show);
      // Мягкая смена: исходный → улучшенный (ответ пришёл) и нажатие — проявлением; первая отрисовка — без.
      if (was && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        (show === 'better' ? tx : tg)?.animate([{ opacity: 0, filter: 'blur(2px)' }, { opacity: 1, filter: 'none' }], { duration: 320, easing: 'ease-out' });
      }
    }
    const bubble = [...um.children].find((c) => c.contains(tg));
    if (!bubble) return;
    let b = um.querySelector(':scope > .eo-imp-badge');
    if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'eo-imp-badge'; }
    if (b.previousElementSibling !== bubble) bubble.after(b);
    const load = it.st === 'load' ? impLoadLabel(it) : '';
    const k = `${D.ru()}|${it.st}|${show}|${it.partial}|${it.why}|${load}`; // язык — в ключе: сменился — подписи заново (r21-yazyk4)
    if (b.dataset.k === k) return;
    b.dataset.k = k;
    b.dataset.st = it.st === 'ready' ? show : it.st;
    b.textContent = it.st === 'load' ? load : it.st === 'err' ? D.t('Не улучшилось', 'Not improved')
      : show === 'orig' ? D.t('Исходный', 'Original') : it.partial ? D.t('Часть ответа', 'Partial answer') : D.t('Улучшено', 'Improved');
    const t = it.st === 'load' ? `${D.t('Отменить улучшение', 'Cancel improving')}${it.orig.length > 8000
      ? ` (${D.t('до', 'up to')} ${D.improve.impDur(D.improve.impTotal(it.orig.length))})` : ''}`
      : it.st === 'err' ? `${D.t('Повторить', 'Retry')} (${D.improve.impWhy(it.why)})`
      : show === 'better' ? D.t('Показать исходный текст', 'Show original text')
      : it.partial ? D.t('Показать часть ответа', 'Show partial answer')
      : D.t('Показать улучшенный текст', 'Show improved text');
    // Готовое — своя подсказка (impTip) вместо title: две сразу не показываем; что делает нажатие — в aria-label.
    if (it.st === 'ready') { b.removeAttribute('title'); b.setAttribute('aria-label', `${b.textContent}: ${t.toLowerCase()}`); b.setAttribute('aria-describedby', 'eo-imp-tip'); }
    else { b.title = t; b.removeAttribute('aria-label'); b.removeAttribute('aria-describedby'); if (impTipFor === b) impTipHide(0); }
  }
  // что модель получила исходный и что улучшение можно выключить тут же (та же настройка IMPROVE_KEY, что
  // «Улучшать мои тексты» в меню). Выключил — «Улучшение выключено… включить»: уже улучшенные сообщения остаются, новые
  // уходят и остаются как есть. 08.12: не строкой под текстом, а подсказкой у значка готового. Одна на страницу, в body (position: fixed — предки ленты с
  // transform её бы сдвинули). Наведение — через 300 мс; ушёл со значка — гаснет через 200 мс, если не на подсказку;
  // фокус с клавиатуры — сразу, Tab — на «выключить», Shift+Tab — назад, Esc — закрыть (фокус — на значок).
  let impTip = null, impTipFor = null, impTipT = 0;
  function impTipFill() {
    if (!impTip) return;
    const on = D.improve.improveOn();
    let b = impTip.querySelector('.eo-imp-off');
    // Кнопку не пересоздаём: фокус (Enter с клавиатуры) остаётся на ней, текст меняется на месте.
    if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'eo-imp-off'; impTip.replaceChildren('', b); }
    impTip.firstChild.data = on ? D.t('В нейросеть уходит ваш исходный текст — это для удобства · ', 'Your original text goes to the AI, for convenience · ') : D.t('Улучшение выключено — новые сообщения останутся как есть · ', 'Improving is off: new messages stay as typed · ');
    b.textContent = on ? D.t('выключить', 'turn off') : D.t('включить', 'turn on');
  }
  // Под значком, правым краем по значку; снизу не входит (поле ввода, край окна) — над ним; в 8 px от краёв окна.
  function impTipPlace() {
    if (!impTip || impTip.hidden || !impTipFor) return;
    if (!impTipFor.isConnected) { impTipHide(0); return; }
    const r = impTipFor.getBoundingClientRect(), w = impTip.offsetWidth, h = impTip.offsetHeight;
    if (!r.width || r.bottom < 0 || r.top > innerHeight) { impTipHide(0); return; }
    const low = document.querySelector(SEL.prompt)?.getBoundingClientRect().top || innerHeight;
    const y = r.bottom + 6 + h <= Math.min(low, innerHeight) - 8 ? r.bottom + 6 : r.top - 6 - h;
    impTip.style.left = `${Math.round(Math.max(8, Math.min(r.right - w, innerWidth - 8 - w)))}px`;
    impTip.style.top = `${Math.round(Math.max(8, y))}px`;
  }
  function impTipShow(badge, ms = 0) {
    clearTimeout(impTipT);
    if (impTipFor === badge && impTip && !impTip.hidden) return;
    impTipT = setTimeout(() => {
      if (!badge.isConnected || !badge.closest(`${D.improve.IMP_MSG}[data-eo-imp="ready"]`)) return;
      if (!impTip) {
        impTip = document.createElement('div');
        impTip.className = 'eo-imp-tip'; impTip.id = 'eo-imp-tip'; impTip.setAttribute('role', 'tooltip');
        impTip.addEventListener('mouseenter', () => clearTimeout(impTipT));
        impTip.addEventListener('mouseleave', (e) => { if (e.relatedTarget !== impTipFor && !impTipFor?.contains(e.relatedTarget)) impTipHide(200); });
        impTip.addEventListener('click', (e) => {
          if (!e.target.closest('.eo-imp-off')) return;
          e.preventDefault(); e.stopPropagation();
          impSetOn(!D.improve.improveOn());
        });
        impTip.addEventListener('keydown', (e) => {
          if (e.key !== 'Tab' || !impTipFor) return;
          // Shift+Tab — на значок; Tab — дальше по странице от значка (фокус ставим на значок, шаг Tab делает браузер).
          if (e.shiftKey) e.preventDefault();
          const b = impTipFor; b.focus({ preventScroll: true }); if (!e.shiftKey) impTipHide(0);
        });
        impTip.addEventListener('focusout', (e) => { if (!impTip.contains(e.relatedTarget) && e.relatedTarget !== impTipFor) impTipHide(0); });
      }
      if (!impTip.isConnected) document.body.append(impTip);
      impTipFor = badge; impTip.hidden = false; impTipFill(); impTipPlace();
      // Слой D.overlay с номером открытия на этот миг: с «Файлами чата» Esc закрывает открытый позже (общий top();
      // ревью Astra круга 8). Открыт, пока подсказка видна (impTipEsc).
      D.overlay.add({ id: 'imp-tip', prio: 2141, el: () => impTip, isOpen: impTipEsc, close: impTipEscClose });
    }, ms);
  }
  function impTipHide(ms) {
    clearTimeout(impTipT);
    const go = () => { if (impTip) impTip.hidden = true; impTipFor = null; };
    if (ms) impTipT = setTimeout(go, ms); else go();
  }
  signal.addEventListener('abort', () => { clearTimeout(impTipT); impTip?.remove(); });
  const IMP_BADGE_READY = `${D.improve.IMP_MSG}[data-eo-imp="ready"] > .eo-imp-badge`;
  document.addEventListener('mouseover', (e) => {
    const b = e.target.closest?.(IMP_BADGE_READY);
    if (b) impTipShow(b, impTipFor === b ? 0 : 300);
  }, { signal });
  document.addEventListener('mouseout', (e) => {
    const b = e.target.closest?.('.eo-imp-badge');
    if (!b || b.contains(e.relatedTarget) || impTip?.contains(e.relatedTarget)) return;
    if (impTipFor === b && (impTip?.contains(document.activeElement) || b === document.activeElement && D.input.kbFocus(b))) return;
    impTipHide(impTipFor === b ? 200 : 0);
  }, { signal });
  document.addEventListener('focusin', (e) => {
    const b = e.target.closest?.(IMP_BADGE_READY);
    if (b && D.input.kbFocus(b)) impTipShow(b); // с клавиатуры (core/ns.js), не возврат фокуса меню после Esc
  }, { signal });
  document.addEventListener('focusout', (e) => {
    if (impTipFor && e.target === impTipFor && !impTip?.contains(e.relatedTarget) && !impTipFor.matches(':hover')) impTipHide(0);
  }, { signal });
  // Подсказка на экране (и от наведения, фокус где угодно) — её Esc и Tab ниже. Тем же уступает выделение (feat/select.js,
  // selKey: ZIP не отменяет; ревью Astra круга 6).
  const impTipEsc = () => !!impTipFor && !!impTip && !impTip.hidden;
  // Esc обычно берёт общий разбор D.overlay (слой 'imp-tip' в impTipShow); здесь — запас: Esc в поле ввода (его общий
  // разбор не берёт; закрыть подсказку, текст цел — tools/test/unit/esc.test.js). Открыто родное меню — Esc ему
  // (правило 12, ревью Astra круга 9); Tab — как был.
  function impTipEscClose() { const b = impTipFor; if (impTip.contains(document.activeElement)) b.focus({ preventScroll: true }); impTipHide(0); }
  addEventListener('keydown', (e) => {
    if (!impTipEsc()) return;
    if (e.key === 'Escape') {
      if (document.querySelector(D.overlay.NATIVE_MENU)) return;
      // Esc страницы (остановить ответ) и других слоёв на window (список «Файлы чата») — не трогаем: один Esc — один слой
      e.preventDefault(); e.stopImmediatePropagation();
      impTipEscClose();
    } else if (e.key === 'Tab' && !e.shiftKey && document.activeElement === impTipFor) {
      e.preventDefault(); impTip.querySelector('.eo-imp-off')?.focus({ preventScroll: true });
    }
  }, { capture: true, signal });
  addEventListener('scroll', () => impTipPlace(), { capture: true, passive: true, signal });
  addEventListener('resize', () => impTipPlace(), { signal });
  function impSetOn(on) {
    D.improve.setImproveOn(on);
    document.querySelectorAll('.eo-improve-sw').forEach((x) => x.setAttribute('aria-checked', String(D.improve.improveOn()))); // меню открыто
    impTipFill(); impTipPlace();
  }
  // Из update(): записи → сообщения ленты (лента виртуальная — ставим на каждом проходе).
  function improveFeed() {
    const painted = document.querySelectorAll(`${D.improve.IMP_MSG}[data-eo-imp]`);
    if (!D.improve.impList.length && !painted.length) return;
    const by = new Map();
    for (const x of D.improve.impList) {
      if (x.st === 'off') continue;
      // «Улучшаю…» без живого запроса (вкладку закрыли посреди запроса) — после потолка сроков это ошибка, не вечное ожидание.
      if (x.st === 'load' && !D.improve.impRun.has(x.id) && Date.now() - (x.up || 0) > D.improve.impTotal(x.orig.length) + 15e3) {
        Object.assign(x, { st: 'err', why: ['запрос прервался — вкладку закрыли или Darhanio обновился', 'request interrupted: tab closed or Darhanio updated'], up: Date.now() });
        D.improve.impSave();
      }
      by.set(x.sig, x);
    }
    const seen = new Set();
    for (const um of document.querySelectorAll(D.improve.IMP_MSG)) {
      const tg = impTg(um);
      if (!tg) continue;
      let s = impSigOf.get(tg);
      if (s === undefined) { s = D.improve.impSig(tg.textContent); impSigOf.set(tg, s); }
      const it = s.length >= 20 ? by.get(s) : null;
      if (!it) continue;
      seen.add(um);
      impPaint(um, tg, it);
    }
    for (const um of painted) if (!seen.has(um)) impUnpaint(um);
  }
  // Нажатие на значок: «Улучшаю…» — отменить, «Не улучшилось» — повторить, иначе — исходный ⇄ улучшенный. Нажатие на
  // сам текст готового — то же переключение (не при выделении текста и не по ссылке, коду, кнопке внутри).
  document.addEventListener('click', (e) => {
    const um = e.target.closest?.(`${D.improve.IMP_MSG}[data-eo-imp-id]`);
    if (!um) return;
    const it = D.improve.impList.find((x) => x.id === um.getAttribute('data-eo-imp-id'));
    if (!it) return;
    if (e.target.closest('.eo-imp-badge')) {
      e.preventDefault(); e.stopPropagation(); impTipHide(0);
      if (it.st === 'load') D.improve.improveCancel(it); else if (it.st === 'err') D.improve.improveRun(it); else D.improve.impFlip(it);
      return;
    }
    if (it.st !== 'ready' || !e.target.closest('.eo-imp-text, [data-eo-imp-tg]')) return;
    if (!getSelection().isCollapsed || e.target.closest('a, button, pre, code, summary, input, .epitaxy-diff')) return;
    D.improve.impFlip(it);
  }, { signal });
  Object.defineProperties(D.improve, Object.getOwnPropertyDescriptors({
    improveFeed, impTipEsc,
  }));
})();
