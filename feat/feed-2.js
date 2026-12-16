// feat/feed-2.js — лента: фейд, полосы прокрутки, пути в ответах, разделители, плавное появление.
// Пила (tools/pila) из content.js: «51. Полные пути в ответах — кликабельные», «59. Волнистые разделители — скрыть и ве…». Часть 2 из 3: порядок действий при загрузке (п. 2.3).
//
// Разделы: 59. Волнистые разделители — скрыть и вернуть.
// Стили: css/01-feed.css, css/20-feed.css, css/22-feed.css, css/24-tiles.css, css/49-feed.css, css/70-feed.css,
//   folds.css.
// Опоры: D.html, D.pct, D.signal, D.t, feat/feed.js (D.feed.pathCode), feat/html-menu.js (D.hv.hvNewTab),
//   feat/html.js (D.hv.hvFileUrl).
// Зовут: feat/feed-3.js ×12, feat/themes-more.js ×6, feat/feed-polya.js ×3, feat/glass.js ×1.
// Отдаёт D.feed: WAVES_OFF_KEY, wavesOn, wavesSync, setWaves, WAVES_COLOR_KEY, WAVES_ALPHA_KEY, WAVES_HUE_KEY,
//   WAVE_COLORS, waveSliders, waveColorItem, waveAt, waveRawAt.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - волнистые разделители можно скрыть правой кнопкой и в «Дополнительно», по умолчанию видны.
//   - цвет и прозрачность линии — по слову: есть золотая, белая, серо-голубая, серая; по умолчанию
//     серо-голубая (золотая слишком яркая), выбранный руками цвет не меняется.
//   - правая кнопка по линии: «Добавить закладку» сверху, ниже — оформление линии.
// Камни:
//   - здесь только метка html[data-eo-waves-off] и переменные на <html>; прячет и красит folds.css.
//   - всё в localStorage claude.ai — общее для всех вкладок и чатов.
// Проверка: tools/test/zones/lenta/; подробно — docs/resheniya/lenta.md.
(() => {
  const D = globalThis.Darhanio;
  const { html, signal } = D;
  document.addEventListener('pointerover', (e) => { const p = D.feed.pathCode(e.target); if (p) p.c.classList.add('eo-path'); }, { passive: true, signal });
  document.addEventListener('click', (e) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || getSelection()?.toString()) return;
    const p = D.feed.pathCode(e.target);
    if (!p) return;
    e.preventDefault();
    e.stopPropagation();
    const name = p.path.split('/').pop();
    D.hv.hvNewTab({ url: D.hv.hvFileUrl(p.path), path: p.path, name, raw: p.path, kind: 'file' });
  }, { capture: true, signal });

  /* ───────────── 59. Волнистые разделители — скрыть и вернуть ─────────────
     Линии рисует folds.js
     здесь только метка html[data-eo-waves-off] — CSS folds.css их прячет. Правая кнопка по линии — меню
     «Скрыть разделители»; вернуть — меню тем → «Дополнительно» → «Разделители» → «Показывать». Состояние — localStorage
     (общее для вкладок, другие узнают через storage). Линия не ловит мышь (pointer-events: none) — попадание по рамке. */
  const WAVES_OFF_KEY = 'darhanio.waves.off';
  function wavesOn() { try { return localStorage.getItem(WAVES_OFF_KEY) !== '1'; } catch { return true; } }
  function wavesSync() {
    const on = wavesOn();
    if (html.hasAttribute('data-eo-waves-off') === on) html.toggleAttribute('data-eo-waves-off', !on);
    for (const x of document.querySelectorAll('.eo-waves-sw')) x.setAttribute('aria-checked', String(on));
    const hue = wavesHue();
    const c = hue === null ? wavesColor() : 'hue';
    if (html.getAttribute('data-eo-waves-color') !== (c === 'yellow' ? null : c)) {
      if (c === 'yellow') html.removeAttribute('data-eo-waves-color'); else html.setAttribute('data-eo-waves-color', c);
    }
    for (const x of document.querySelectorAll('.eo-wave-color')) x.setAttribute('aria-checked', String(x.dataset.eoWaveColor === c));
    // прозрачность и оттенок — переменные на <html> (folds.css); ползунки в меню — по хранилищу.
    const a = wavesAlpha();
    const av = a === 100 ? '' : String(a / 100);
    if (html.style.getPropertyValue('--eo-wave-a') !== av) { if (av) html.style.setProperty('--eo-wave-a', av); else html.style.removeProperty('--eo-wave-a'); }
    const hv = hue === null ? '' : String(hue);
    if (html.style.getPropertyValue('--eo-wave-h') !== hv) { if (hv) html.style.setProperty('--eo-wave-h', hv); else html.style.removeProperty('--eo-wave-h'); }
    // бегунок — по хранилищу и в фокусе (после двойного щелчка он в фокусе, а значение уже сброшено); пишем
    // только другое значение — пока тянут, оно равно хранилищу, бегунок не дёргается.
    for (const box of document.querySelectorAll('.eo-wave-sl')) {
      const [ia, ih] = box.querySelectorAll('input');
      const [oa, oh] = box.querySelectorAll('output');
      if (ia.value !== String(a)) ia.value = String(a);
      oa.textContent = D.pct(a);
      const hs = String(hue ?? WAVE_HUE[wavesColor()] ?? 0);
      if (ih.value !== hs) ih.value = hs;
      oh.textContent = hue === null ? D.t('как у цвета', 'as color') : `${hue}°`;
    }
  }
  function setWaves(on) {
    try { if (on) localStorage.removeItem(WAVES_OFF_KEY); else localStorage.setItem(WAVES_OFF_KEY, '1'); } catch {}
    wavesSync();
  }
  /* цвет линии — жёлтый (тогда по умолчанию; теперь — WAVE_DEF ниже), белый, серо-голубой. Метка html[data-eo-waves-color],
     цвета — folds.css; выбор — меню тем → «Дополнительно» → «Разделители» и правая кнопка по линии.

     жёлтый зовётся «Золотой», добавлен «Серый, едва заметный»; под цветами два ползунка — «Прозрачность» (10–100 %,
     darhanio.waves.alpha) и «Оттенок» (0–360°, darhanio.waves.hue: свой цвет вместо выбранного, выбор цвета его снимает).
     Всё в localStorage claude.ai — общее для всех вкладок и чатов. Двойной щелчок по ползунку — как было. */
  const WAVES_COLOR_KEY = 'darhanio.waves.color';
  const WAVES_ALPHA_KEY = 'darhanio.waves.alpha';
  const WAVES_HUE_KEY = 'darhanio.waves.hue';
  const WAVE_COLORS = [['yellow', 'Золотой', '#fbb315'], ['white', 'Белый', '#f2f2f2'], ['blue', 'Серо-голубой', '#8fa3c2'], ['gray', 'Серый, едва заметный', '#8a8a8a']];
  const WAVE_HUE = { yellow: 41, blue: 216 }; // где стоит ползунок оттенка, пока свой не выбран
  /* без ключа линия серо-голубая (была золотая — слишком яркая). Выбор руками пишем всегда, и золотой тоже:
     раньше золотой стирал ключ, и выбранный руками золотой не отличить от «не выбирал» — у таких линия стала
     серо-голубой. Золотой — основной стиль folds.css без метки, остальные — по метке html[data-eo-waves-color]. */
  /* без ключа — белая
     линия, прозрачность 70 %. */
  const WAVE_DEF = 'white';
  const WAVE_ALPHA_DEF = 70;
  function wavesColor() {
    let c = null;
    try { c = localStorage.getItem(WAVES_COLOR_KEY); } catch {}
    return WAVE_COLORS.some(([id]) => id === c) ? c : WAVE_DEF;
  }
  function wavesAlpha() { let n = NaN; try { n = parseInt(localStorage.getItem(WAVES_ALPHA_KEY), 10); } catch {} return n >= 10 && n <= 100 ? n : WAVE_ALPHA_DEF; }
  function wavesHue() { let n = NaN; try { n = parseInt(localStorage.getItem(WAVES_HUE_KEY), 10); } catch {} return n >= 0 && n <= 360 ? n : null; }
  function setWavesColor(id) {
    try {
      localStorage.setItem(WAVES_COLOR_KEY, id);
      localStorage.removeItem(WAVES_HUE_KEY);
    } catch {}
    wavesSync();
  }
  function setWavesNum(key, n, def) {
    try { if (n === def) localStorage.removeItem(key); else localStorage.setItem(key, String(n)); } catch {}
    wavesSync();
  }
  // Ползунки «Прозрачность» и «Оттенок» (меню тем и меню по линии). Клавиши и щелчки внутри меню не закрывают.
  function waveSliders() {
    const box = document.createElement('div');
    box.className = 'eo-wave-sl';
    const row = (name, min, max, onSet, onReset) => {
      const l = document.createElement('label');
      l.className = 'eo-wave-sl-row';
      const nm = document.createElement('span'); nm.textContent = name;
      const out = document.createElement('output');
      const inp = document.createElement('input');
      inp.type = 'range'; inp.min = String(min); inp.max = String(max); inp.step = '1';
      inp.setAttribute('aria-label', name);
      inp.addEventListener('input', () => onSet(+inp.value));
      inp.addEventListener('dblclick', (e) => { e.preventDefault(); onReset(); });
      for (const t of ['click', 'pointerdown']) inp.addEventListener(t, (e) => e.stopPropagation());
      l.append(nm, out, inp);
      return l;
    };
    const hue = row(D.t('Оттенок', 'Hue'), 0, 360, (n) => setWavesNum(WAVES_HUE_KEY, n, null), () => setWavesNum(WAVES_HUE_KEY, null, null));
    hue.querySelector('input').classList.add('eo-wave-hue');
    box.append(row(D.t('Прозрачность', 'Opacity'), 10, 100, (n) => setWavesNum(WAVES_ALPHA_KEY, n, WAVE_ALPHA_DEF), () => setWavesNum(WAVES_ALPHA_KEY, WAVE_ALPHA_DEF, WAVE_ALPHA_DEF)), hue);
    box.addEventListener('keydown', (e) => { if (e.key !== 'Escape' && e.key !== 'Tab') e.stopPropagation(); });
    return box;
  }
  // Пункт цвета (меню тем и меню по линии): кружок цвета, имя, галочка у выбранного; меню не закрывает.
  function waveColorItem(cls, [id, ru, color], checkEl) {
    const name = D.t(ru, { yellow: 'Gold', white: 'White', blue: 'Blue-gray', gray: 'Gray, barely visible' }[id]);
    const it = document.createElement('button');
    it.type = 'button';
    it.className = `${cls} eo-wave-color`;
    it.setAttribute('role', 'menuitemradio');
    it.dataset.eoWaveColor = id;
    it.setAttribute('aria-checked', String(wavesColor() === id));
    const sw = document.createElement('span'); sw.className = 'eo-theme-swatch eo-wave-swatch'; sw.style.background = color;
    const nm = document.createElement('span'); nm.className = 'eo-theme-name'; nm.textContent = name;
    it.append(sw, nm, checkEl);
    it.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); setWavesColor(id); });
    return it;
  }
  const waveAt = (x, y) => [...document.querySelectorAll('[data-eo-wave]')].find((n) => {
    const r = n.getBoundingClientRect();
    return r.width && x >= r.left && x <= r.right && y >= r.top - 3 && y <= r.bottom + 3;
  });
  /* строка-заготовка «〰〰〰 ЧЧ:ММ 〰〰〰», которую лента не превратила в линию (короткая, текстом), — то же
     меню линии, не меню закладок. */
  const waveRawAt = (t) => {
    const p = t?.closest?.('[data-perf-region="transcript"] p');
    const tx = p?.textContent || '';
    return !!p && !p.closest('.epitaxy-user-turn') && (tx.match(/〰/g) || []).length >= 6 && !tx.replace(/[〰\ufe0f\s\d:]/g, '');
  };
  Object.defineProperties(D.feed, Object.getOwnPropertyDescriptors({
    WAVES_OFF_KEY, wavesOn, wavesSync, setWaves, WAVES_COLOR_KEY, WAVES_ALPHA_KEY, WAVES_HUE_KEY, WAVE_COLORS,
    waveSliders, waveColorItem, waveAt, waveRawAt,
  }));
})();
