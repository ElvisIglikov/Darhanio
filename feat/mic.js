// feat/mic.js — микрофон поля ввода.
// Пила (tools/pila) из content.js: «47б. Микрофон поля ввода — 🟢 Dictator …».
//
// Разделы: 47б. Микрофон поля ввода — 🟢 Dictator или встроенная диктовка.
// Стили: — (своих разделов CSS нет).
// Опоры: D.menu, D.signal, D.t, kit/voice.js (D.voice.start), kit/toast.js (D.ui.toast).
// Зовут: feat/annot-mark.js ×2.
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
  // Кнопка — по data-action="dictate" у claude.ai (подпись меняется с языком и состоянием: «Press and hold…», «Stop
  // dictation»…); соседняя [data-action="microphone"] — меню устройства и языка claude.ai, её не трогаем. Новая разметка
  // claude.ai: data-action нет, кнопка одна — нажатие пишет, правая кнопка (Shift+F10) — её настройки (язык, удержание).
  const MIC_SEL = 'button[data-action="dictate"], button[aria-pressed][aria-keyshortcuts="Shift+F10"]';
  let micPass = false; // «Настройки микрофона…» нашего меню — правую кнопку отдаём claude.ai
  // По умолчанию: своя сборка — Dictator; пакет магазина — встроенная диктовка (r7-store): у людей Dictator нет, а режим
  // Dictator гасит родной микрофон claude.ai и зовёт dictator:// — кнопка ничего бы не делала. Выбор в меню — запомнен.
  // Установлен ли Dictator, со страницы не узнать (dictator:// — внешняя схема, без ответа): в пакете магазина его считаем
  // не установленным — пункт меню серый «не установлен», режим всегда встроенный, dictator:// не зовём.
  // ── dev:start
  const MIC_DEF = 'dictator', DICT_HAVE = true;
  // ── dev:end
  // ── store: const MIC_DEF = 'claude', DICT_HAVE = false;
  const micMode = () => { const v = DICT_HAVE ? localStorage.getItem(MIC_KEY) : 'claude'; return v === 'claude' || v === 'dictator' ? v : MIC_DEF; };
  const micBtn = (t) => t?.closest?.(MIC_SEL) || null;
  // Dictator — через общий голос (kit/voice.js: ссылка dictator://toggle, сеанса у нас нет).
  const micDictator = () => D.voice.start({ source: 'dictator' });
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
    } })).concat([{ sep: true }, { id: 'native', icon: micIcon([['path', { d: 'M7.5 10a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0z M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4' }]]),
      label: D.t('Настройки микрофона…', 'Microphone settings…'), run: () => {
        // Новая разметка: язык и запись удержанием — в меню claude.ai по правой кнопке; открываем его, мимо нашего.
        const r = btn.getBoundingClientRect();
        micPass = true;
        try { btn.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 })); } finally { micPass = false; }
      } }]) });
    if (!m) return;
    // место — как было до движка: над кнопкой, по её правому краю; размер — offset*, не rect: появление движка уже
    // идёт (scale 0.97), rect меньше на 3 %
    const r = btn.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight;
    m.style.left = `${Math.max(8, Math.min(r.right - w, innerWidth - w - 8))}px`;
    m.style.top = `${Math.max(8, r.top - 4 - h)}px`;
  }
  // Подсказка и метка режима у кнопки (CSS: зелёная точка в режиме Dictator).
  function micView() {
    const on = micMode() === 'dictator';
    for (const b of document.querySelectorAll(MIC_SEL)) {
      if (b.hasAttribute('data-eo-mic-dict') !== on) b.toggleAttribute('data-eo-mic-dict', on);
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
