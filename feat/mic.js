// feat/mic.js — микрофон поля ввода.
// Пила (tools/pila) из content.js: «47б. Микрофон поля ввода — 🟢 Dictator …».
//
// Разделы: 47б. Микрофон поля ввода — 🟢 Dictator или встроенная диктовка.
// Стили: — (своих разделов CSS нет).
// Опоры: D.KEYS, D.SEL, D.early, D.qsAll, D.signal, D.t, D.wait, core/store.js (D.store.get, D.store.set),
//   kit/voice.js (D.voice.start, D.voice.busy), feat/sync.js (D.sync.syncSt), kit/menu.js (D.menu.open),
//   kit/toast.js (D.ui.toast).
// Зовут: feat/annot-mark.js ×2, feat/ochered.js ×2.
// Отдаёт D.mic: micView, micMode, dictHave.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - Dictator — через общий голос D.voice.start({ source: 'dictator' }) (kit/voice.js, Р3.12б).
// Камни:
//   - D.voice.start заканчивает идущий сеанс распознавания Chrome (onEnd 'replaced'): один микрофон на всех.
// Проверка: tools/test/kit/golos/ (Dictator), tools/test/zones/pole/.
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;

  /* ───────────── 47б. Микрофон поля ввода — 🟢 Dictator или встроенная диктовка ─────
     Выбор — localStorage darhanio.mic ('dictator' | 'claude'), по умолчанию Dictator (магазин — встроенная). В режиме Dictator
     нажатие на родной микрофон claude.ai гасим (его запись идёт с нажатия и удержания) и зовём dictator://toggle — Chrome
     спросит «Открыть Dictator?», Dictator начнёт или остановит диктовку и сам вставит текст. Правая кнопка — наше меню
     выбора. Встроенная — микрофон claude.ai как был. */
  const MIC_KEY = 'darhanio.mic';
  const AUTO_KEY = 'darhanio.dictAuto';
  D.KEYS.add('zapis', { [AUTO_KEY]: { where: 'local' } });
  // Кнопка — по data-action="dictate" у claude.ai (подпись меняется с языком и состоянием: «Press and hold…», «Stop
  // dictation»…); соседняя [data-action="microphone"] — меню устройства и языка claude.ai, её не трогаем. Новая разметка
  // claude.ai: data-action нет, кнопка одна — нажатие пишет, правая кнопка (Shift+F10) — её настройки (язык, удержание).
  const MIC_SEL = 'button[data-action="dictate"], button[aria-pressed][aria-keyshortcuts="Shift+F10"]';
  const MIC_ANY = 'button[data-action="dictate"], button[aria-keyshortcuts="Shift+F10"]'; // data-action, aria-keyshortcuts — в QS_ATTR
  let micPass = false; // «Настройки микрофона…» нашего меню — правую кнопку отдаём claude.ai
  // По умолчанию: своя сборка — Dictator; пакет магазина — встроенная диктовка (r7-store): у людей Dictator нет, а режим
  // Dictator гасит родной микрофон claude.ai и зовёт dictator:// — кнопка ничего бы не делала. Выбор в меню — запомнен.
  // Установлен ли Dictator, со страницы не узнать (dictator:// — внешняя схема, без ответа): в пакете магазина его считаем
  // не установленным — пункт меню серый «не установлен», режим всегда встроенный, dictator:// не зовём.
  // ── dev:start
  const MIC_DEF = 'dictator', DICT_HAVE = true;
  // ── dev:end
  // ── store: const MIC_DEF = 'claude', DICT_HAVE = false;
  const autoOn = () => DICT_HAVE && D.store.get(AUTO_KEY) !== '0'; // по умолчанию включено
  const micMode = () => { const v = DICT_HAVE ? localStorage.getItem(MIC_KEY) : 'claude'; return v === 'claude' || v === 'dictator' ? v : MIC_DEF; };
  const micBtn = (t) => t?.closest?.(MIC_SEL) || null;
  // Dictator — через общий голос (kit/voice.js: ссылка dictator://toggle, сеанса у нас нет).
  const micDictator = () => {
    cancelPaste(); // ручную остановку нельзя отменить поздним появлением плитки
    D.voice.start({ source: 'dictator' });
  };

  // Только первая картинка
  // в поле. Ждём плитку лишь после вставки, иначе открытие черновика или синхронизация включили бы запись.
  D.SEL.add('zapis', {
    micPrompt: '.epitaxy-prompt', micShot: '[data-cds="MessageAttachmentsImage"], [data-eo-sync]',
    micRestored: '[data-cds-attachment-restored], [data-eo-sync]',
  });
  const canStart = () => autoOn() && micMode() === 'dictator' && !D.voice.busy && !document.hidden && document.hasFocus();
  // Чужая плитка видна раньше метки data-eo-sync (syncTiles в следующем кадре).
  const incomingShot = () => D.sync?.syncSt?.expect.some((x) => x.mine === false);
  let menuPaste = null, pending = null;
  // «Вставить» (feat/pole-menu.js) после чтения буфера шлёт синтетический paste. Жест — нажатие
  // на этот пункт именно у этого редактора. Посторонний dispatchEvent сам по себе запись не включает.
  D.early('click', (e) => {
    if (!e.isTrusted) return;
    const ed = e.target.closest?.('[data-eo-item="paste"]')?.parentElement?.eoAnchor;
    menuPaste = ed && canStart() ? { ed, url: location.href, at: performance.now() } : null;
  }, 1150);
  const cancelPaste = () => { menuPaste = null; pending = null; };
  addEventListener('blur', cancelPaste, { signal });
  document.addEventListener('visibilitychange', cancelPaste, { signal });
  D.early('drop', (e) => {
    const panel = e.target.closest?.(D.SEL.chatPanelSel) || e.target.closest?.(D.SEL.micPrompt);
    if (panel && (panel.contains(pending?.ed) || panel.contains(menuPaste?.ed))) cancelPaste();
  }, 1150);
  // Вложение другого окна приходит через input[type=file] и change (feat/sync-prompt.js).
  D.early('change', (e) => { if (e.target.matches?.(D.SEL.promptFileAny)) cancelPaste(); }, 1150);
  D.early('paste', (e) => {
    const menu = menuPaste;
    menuPaste = null;
    if (e.defaultPrevented || !canStart()) return;
    const ed = e.target.closest?.(D.SEL.promptEdAny);
    if (!ed || ed !== document.activeElement) return;
    if (![...(e.clipboardData?.files || [])].some((f) => f.type.startsWith('image/'))) return;
    const root = ed.closest(D.SEL.micPrompt);
    if (root.querySelector(D.SEL.micShot)) return;
    // Вторая картинка может дать ту же первую плитку. Текст и PDF ожиданию не мешают.
    pending = null;
    if (incomingShot()) return;
    // При переполнении исходный paste погашен раньше нас (1003). eoOvf не доказывает жест.
    const url = location.href;
    if (!e.isTrusted && (e.eoOvf || menu?.ed !== ed || menu.url !== url || performance.now() - menu.at > 1500 || !navigator.userActivation?.isActive)) return;
    const request = { ed };
    pending = request;
    D.wait(D.SEL.micShot, { root, timeout: 1000 }).then((shot) => {
      if (pending !== request) return;
      pending = null;
      if (!shot || signal.aborted || incomingShot() || location.href !== url || !root.contains(shot)
        || !root.contains(ed) || document.activeElement !== ed || !canStart()) return;
      if (shot.closest(D.SEL.micRestored)) return;
      if ([...root.querySelectorAll(MIC_SEL)].some((b) => b.getAttribute('aria-pressed') === 'true')) return;
      D.voice.start({ source: 'dictator', action: 'start' });
    }).catch((err) => console.warn('Darhanio: Dictator', err));
  }, 1150);
  // Значок пункта — как D.menu.svg (kit/menu.js): 16 px, линия 1,5, viewBox 20.
  function micIcon(parts) {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    for (const [k, v] of Object.entries({ viewBox: '0 0 20 20', width: 16, height: 16, fill: 'none', stroke: 'currentColor', 'stroke-width': '1.5',
      'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) svg.setAttribute(k, v);
    for (const [tag, at] of parts) { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(at)) e.setAttribute(k, v); svg.append(e); }
    return svg;
  }
  // Меню — движком (kit/menu.js, Р4.1): стрелки, Esc, щелчок мимо — как у всех меню; галочка выбранного слева (check).
  function micMenu(btn) {
    /* стандарт: пункты — со значком, как в других наших меню; подсказки — 1–3 слова. */
    const { el: m } = D.menu.open({ id: 'mic', anchor: btn, head: D.t('Микрофон', 'Microphone'), cls: 'eo-mic-menu', items: [
      ['dictator', 'Dictator', D.t('Диктовка в Dictator', 'Dictate with Dictator'), [['path', { d: 'M4 9v2M7 6.5v7M10 4v12M13 6.5v7M16 9v2' }]]],
      ['claude', D.t('Встроенная диктовка', 'Built-in dictation'), D.t('Микрофон claude.ai', 'claude.ai microphone'), [['path', { d: 'M10 2.5A2.5 2.5 0 0 1 12.5 5v4.5a2.5 2.5 0 0 1-5 0V5A2.5 2.5 0 0 1 10 2.5z M4.5 9.5a5.5 5.5 0 0 0 11 0M10 15v2.5' }]]],
    ].map(([v, label, tip, icon]) => ({ id: v, icon: micIcon(icon), label, tip, check: micMode() === v,
      ...(v === 'dictator' && !DICT_HAVE ? { disabled: true, value: D.t('не установлен', 'not installed'), tip: D.t('Нужно приложение Dictator', 'Needs Dictator app') } : {}), run: () => {
      try { localStorage.setItem(MIC_KEY, v); } catch {}
      micView();
      D.ui.toast(v === 'dictator' ? D.t('Микрофон — Dictator', 'Microphone — Dictator') : D.t('Микрофон — встроенная диктовка', 'Microphone — built-in dictation'), 1600);
    } })).concat([{ sep: true },
      //
      // Отдельная галочка не меняет выбранный микрофон. В магазине доступна только ссылка.
      { id: 'dict-auto', icon: micIcon([['path', { d: 'M11.5 2 4 11h5l-.5 7L16 9h-5z' }]]),
        label: D.t('Включать Dictator автоматически', 'Start Dictator automatically'), check: autoOn(), disabled: micMode() !== 'dictator',
        tip: D.t('При первом скриншоте', 'On first screenshot'),
        run: (e) => { if (e.isTrusted) D.store.set(AUTO_KEY, autoOn() ? '0' : null); } },
      { id: 'dict-download', icon: micIcon([['path', { d: 'M10 3v10M6.5 9.5 10 13l3.5-3.5M4 15.5V16a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-.5' }]]),
        label: D.t('Скачать Dictator', 'Download Dictator'),
        run: (e) => { if (e.isTrusted) window.open('https://dictator.asia', '_blank', 'noopener'); } },
      { sep: true }, { id: 'native', icon: micIcon([['path', { d: 'M7.5 10a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0z M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4' }]]),
      label: D.t('Настройки микрофона…', 'Microphone settings…'), run: () => {
        // Новая разметка: язык и запись удержанием — в меню claude.ai по правой кнопке; открываем его, мимо нашего.
        const r = btn.getBoundingClientRect();
        micPass = true;
        try { btn.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 })); } finally { micPass = false; }
      } }]) });
    if (!m) return;
    m.querySelector('[data-eo-item="dict-auto"]').setAttribute('role', 'menuitemcheckbox');
    // место — как было до движка: над кнопкой, по её правому краю; размер — offset*, не rect: появление движка уже
    // идёт (scale 0.97), rect меньше на 3 %
    const r = btn.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight;
    m.style.left = `${Math.max(8, Math.min(r.right - w, innerWidth - w - 8))}px`;
    m.style.top = `${Math.max(8, r.top - 4 - h)}px`;
  }
  // Подсказка у кнопки — в ней и режим (постоянной зелёной точки «режим Dictator» больше нет).
  function micView() {
    const on = micMode() === 'dictator';
    // кнопки — из памяти узлов вне ленты (D.qsAll, core/ns.js), не поиск по всему документу на каждый кадр
    // (1,4 мс, lenta-4000); aria-pressed память не видит — отбор тем же MIC_SEL.
    for (const b of D.qsAll(MIC_ANY).filter((e) => e.isConnected && e.matches(MIC_SEL))) {
      const tip = on ? D.t('Диктовка (Dictator)', 'Dictation (Dictator)') : D.t('Диктовка', 'Dictation'); // подсказка 1–3 слова; выбор микрофона — правой кнопкой
      // вид — как у родных (kit/toast.js); родная подсказка claude.ai в две строки над нашей прячется (css/38-toast.css)
      if (b.dataset.eoTip !== tip) b.dataset.eoTip = tip;
    }
  }
  // Ловим раньше claude.ai (capture на window): запись у него — с нажатия, поэтому гасим и pointerdown, и click.
  for (const t of ['pointerdown', 'mousedown', 'touchstart', 'pointerup', 'mouseup', 'click']) {
    addEventListener(t, (e) => {
      if (micMode() !== 'dictator' || ('button' in e && e.button !== 0)) return;
      const b = micBtn(e.target);
      if (!b) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (t === 'click' && e.isTrusted) micDictator();
    }, { capture: true, passive: false, signal });
  }
  addEventListener('keydown', (e) => {
    if (micMode() !== 'dictator' || (e.key !== 'Enter' && e.key !== ' ')) return;
    const b = micBtn(e.target);
    if (!b) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!e.repeat) micDictator();
  }, { capture: true, signal });
  addEventListener('contextmenu', (e) => {
    if (e.shiftKey || e.altKey || micPass) return; // с Shift/Option — меню Chrome (правило 13 docs/STANDART.md)
    const b = micBtn(e.target);
    if (!b) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    micMenu(b);
  }, { capture: true, signal });
  D.mic = {
    micView,
    micMode,
    dictHave: DICT_HAVE, // метка редактора в диктовку (feat/annot-mark.js) — только при Dictator
  };
})();
