// feat/glass.js — помощники меню оформления: цвет полосы окна, закрытие меню, просьбы в поле ввода (бывш. тема «Стекло»).
// Пила (tools/pila) из content.js: «18б. Тема «Стекло»».
//
// Разделы: 18б. Помощники меню оформления.
// Стили: — (своих разделов CSS нет).
// Опоры: D.html, D.onStart, D.ru, D.signal, D.t, feat/themes.js (D.themes.THEMES, D.themes.theme, D.themes.AREAS +2),
//   feat/header.js (D.header.TITLE_POS, D.header.titlePos, D.header.FOLDER_POS +2),
//   kit/prompt.js (D.prompt.insert, D.prompt.field), feat/themes-2.js (D.themes.activeCustom, D.themes.customThemes),
//   feat/fonts.js (D.fonts.panelFontSaved, D.fonts.panelSize),
//   feat/improve.js (D.improve.improveOn, D.improve.improveMin), feat/bm-manager.js (D.bmMan.navBookmarks),
//   kit/toast.js (D.ui.toast), feat/feed-2.js (D.feed.wavesOn), feat/feed-align.js (D.align.justifyOn),
//   feat/uizoom-2.js (D.uizoom.feedGet).
// Зовут: feat/themes-svoy.js ×4, feat/mods-chat.js ×3, feat/themes-menu.js ×2, feat/ext-api.js ×2, feat/context.js ×1,
//   feat/themes-2.js ×1, feat/themes-cveta.js ×1, feat/ovf.js ×1, feat/nav-edit.js ×1.
// Отдаёт D.glass: barColor, closeThemeMenu, REPO, svoyText, promptInsert, promptFallback, nastrojPrompt.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - просьбы в поле ввода («Свой», «Настроить под себя», очередь вложений feat/ovf.js) кладёт общая вставка
//     D.prompt.insert (kit/prompt.js, Р3): в конец поля, через пустую строку; имя D.glass.promptInsert прежнее.
// Камни:
//   - пустой строки нет, если последний абзац поля пуст или кончается переводом строки (правило gap в kit/prompt.js);
//     раньше — при любом тексте в поле.
// Проверка: tools/test/kit/pole-api/ (вставка), tools/test/zones/temy/ (меню оформления).
(() => {
  const D = globalThis.Darhanio;
  const { html, signal } = D;

  /* ───────────── 18б. Помощники меню оформления ─────────────
     WF1 09.12 (п. 6 человека): тема «Стекло» (библиотека Glass SDK) убрана целиком — её стекло на панелях,
     загрузка библиотеки и правила CSS 34б. Файл и имя D.glass остались ради помощников, которых зовут ext.js, context.js,
     nav-order.js и меню оформления: полоса окна под цвет чата (barColor), закрыть меню (closeThemeMenu), просьбы в поле
     ввода (svoyText, promptInsert, nastrojPrompt). Переименование файла и D.glass — в Р2. Выбор «Стекло» в хранилище
     читает D.themes.themeId (тема по умолчанию). Вид просмотра «Стекло» — не эта тема. */
  /* полосу окна Chrome красит <meta name="theme-color">. claude.ai ставит её один раз — фон страницы при
     загрузке — и за темой Darhanio не следит (сменили тему — полоса прежняя). Ставим цвет колонки чата — того, что у окна
     сверху: фон main и его сплошные плёнки (тон «Средний» — фон + белая плёнка), прозрачное — сквозь к предкам. У тем-
     туннелей картина — берём верх её основы (нижний слой, градиент сверху вниз). claude.ai перепишет или пересоздаст
     meta — наблюдатель за head ставит наш цвет обратно; выключили расширение — возвращаем цвет claude.ai. */
  const rgbaOf = (v) => {
    let m = v.match(/^rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/);
    if (m) return [+m[1], +m[2], +m[3], +(m[4] ?? 1)];
    m = v.match(/^color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)(?: \/ ([\d.]+))?\)/);
    if (m) return [m[1] * 255, m[2] * 255, m[3] * 255, +(m[4] ?? 1)];
    return null;
  };
  const cssList = (v) => { // слои фона и цвета градиента: запятые верхнего уровня
    const out = []; let d = 0, s = 0;
    for (let i = 0; i < v.length; i++) {
      if (v[i] === '(') d++; else if (v[i] === ')') d--; else if (v[i] === ',' && !d) { out.push(v.slice(s, i).trim()); s = i + 1; }
    }
    out.push(v.slice(s).trim());
    return out;
  };
  function surfaceColor(el) {
    const layers = []; // сверху вниз
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      const img = cs.backgroundImage;
      if (img && img !== 'none') {
        const ls = cssList(img), sz = cssList(cs.backgroundSize);
        for (const [i, l] of ls.entries()) {
          const g = l.match(/^linear-gradient\((.*)\)$/);
          const stops = g ? cssList(g[1]).filter((x) => !/^(to |[\d.]+deg)/.test(x)).map((x) => rgbaOf(x)) : [];
          const full = /^auto( auto)?$|^100% 100%$/.test(sz[i % sz.length] || 'auto'); // полоса шириной 1 px — не плёнка
          if (full && stops.length && stops.every((c) => c && c.join() === stops[0].join())) layers.push(stops[0]); // сплошная плёнка
          else if (i === ls.length - 1 && stops[0]) { layers.push([...stops[0].slice(0, 3), 1]); break; } // картина: верх основы
        }
      }
      const bg = rgbaOf(cs.backgroundColor);
      if (bg && bg[3] > 0) layers.push(bg);
      if (layers.some((c) => c[3] >= 0.99)) break;
    }
    let i = layers.findIndex((c) => c[3] >= 0.99);
    if (i < 0) { layers.push(html.dataset.mode === 'light' ? [255, 255, 255, 1] : [0, 0, 0, 1]); i = layers.length - 1; }
    let [r, g, b] = layers[i];
    for (let k = i - 1; k >= 0; k--) { const [lr, lg, lb, a] = layers[k]; r = lr * a + r * (1 - a); g = lg * a + g * (1 - a); b = lb * a + b * (1 - a); }
    return '#' + [r, g, b].map((x) => Math.round(Math.min(255, Math.max(0, x))).toString(16).padStart(2, '0')).join('');
  }
  let barWant = '', barNative = null, barMo = null;
  const barMetas = () => document.head ? [...document.head.querySelectorAll('meta[name="theme-color"]')] : [];
  // data-eo-bar — что мы записали; другое значение в meta — от claude.ai (его и вернём при выключении).
  function barPut() {
    if (!barWant || !document.head) return;
    let ms = barMetas();
    if (!ms.length) { const m = document.createElement('meta'); m.name = 'theme-color'; m.dataset.eoBarOwn = ''; document.head.append(m); ms = [m]; }
    for (const m of ms) {
      if (m.content === barWant) continue;
      if (m.content !== m.getAttribute('data-eo-bar') && !m.hasAttribute('data-eo-bar-own')) barNative = m.content;
      m.setAttribute('data-eo-bar', barWant);
      m.content = barWant;
    }
  }
  function barColor() {
    const el = document.querySelector('main.dframe-content') || document.querySelector('main[data-page]') || document.body;
    if (!el) return;
    barWant = surfaceColor(el);
    barPut();
    if (!barMo && document.head) {
      barMo = new MutationObserver(barPut);
      barMo.observe(document.head, { childList: true, subtree: true, attributes: true, attributeFilter: ['content'] });
    }
  }
  // Режим claude.ai (светлый / тёмный, «как в системе») меняется без других правок страницы — общий цикл его не видит.
  const barModeMo = new MutationObserver(() => barColor());
  D.onStart(() => { barModeMo.observe(html, { attributes: true, attributeFilter: ['data-mode', 'data-theme'] }); });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => requestAnimationFrame(barColor), { signal });
  signal.addEventListener('abort', () => {
    barMo?.disconnect();
    barModeMo.disconnect();
    for (const m of barMetas()) {
      if (m.hasAttribute('data-eo-bar-own')) { m.remove(); continue; }
      if (!m.hasAttribute('data-eo-bar')) continue;
      m.removeAttribute('data-eo-bar');
      if (barNative != null) m.content = barNative;
    }
  });

  // 0.6.84: меню бывает из двух окон (основное и панель цветов области, .eo-input-fly) — убираем оба.
  // меню открывают и кнопка шапки (.eo-theme), и строка «Оформление» левой панели ([data-eo-looknav], раздел 70).
  function closeThemeMenu() {
    document.querySelectorAll('.eo-theme-menu').forEach((x) => x.remove());
    document.querySelectorAll('.eo-theme, [data-eo-looknav]').forEach((x) => x.removeAttribute('aria-expanded'));
    if (document.querySelector('[data-eo-looknav][data-eo-on]')) D.bmMan.navBookmarks(); // снять подсветку строки сразу
  }
  /* «Свой» — промт «сделай свою версию Darhanio» в поле ввода чата. Ничего не отправляем:
     отправляет человек. Текст поля не читаем — только длину и «есть ли в нём уже наша ссылка». */
  const REPO_URL = 'https://github.com/ElvisIglikov/Darhanio'; // репозиторий открытый; станет приватным — пункт «Свой» поправить или убрать (tools/push-github.sh)
  const REPO = REPO_URL.replace(/^https?:\/\//, ''); // в промте адрес без https:// — как в прототипе (svoy-4-varianty.png)
  // Прототип главного чата 07:22, вариант «Спроси меня»: один абзац до 400 знаков, отправляется как есть. Перед тире
  // неразрывный пробел (\u00a0), чтобы строка в поле не начиналась с тире.
  const svoyText = () => (D.ru()
    ? `Хочу переделать Darhanio под себя. Код открыт: помоги форкнуть ${REPO} и спроси, что поменять\u00a0— цвета, шрифты, раскладку, хоть всё сразу. Правь по моим словам и покажи, как поставить мою версию в Chrome. Получится классная фича\u00a0— напомни отправить её автору пул-реквестом: он просил присылать.`
    : `I want to make Darhanio my own. The code is open: help me fork ${REPO}, then ask what I'd like to change. Colors, fonts, layout, the whole thing if I feel like it. Make the edits as I describe them and show me how to load my version in Chrome. If we build a great feature, remind me to send it to the author as a pull request. He asked for those.`);
  // Текст — в конец поля ввода через пустую строку, черновик не трогаем: одна вставка для всех (kit/prompt.js —
  // обычный ввод, его снимает ⌘Z; не лёг — событием paste). → Promise<bool>, имя D.glass.promptInsert — прежнее.
  const promptInsert = (text, chat) => D.prompt.insert(text, { at: 'end', gap: '\n\n', chat }); // chat — 'side': боковой чат
  // У четырёх кнопок с готовой просьбой один запасной путь. Отказ вставки возможен и при живом поле.
  async function promptFallback(text, note = '') {
    if (signal.aborted) return;
    let msg;
    try {
      await navigator.clipboard.writeText(text);
      const key = /Mac/.test(navigator.platform) ? '⌘V' : 'Ctrl+V';
      msg = D.t(`Просьба скопирована. Вставьте её в поле ввода (${key}).`, `Request copied. Paste it into the message box (${key}).`);
    } catch {
      msg = D.t('Не удалось вставить или скопировать просьбу. Проверьте доступ к буферу обмена.',
        'Couldn’t insert or copy the request. Check clipboard access.');
    }
    if (!signal.aborted) D.ui.toast(note ? `${msg} ${note}` : msg, note ? 7000 : 4500);
  }
  /* пункт меню палитры под «По умолчанию» —
     в поле ввода ложится просьба к Claude настроить Darhanio под себя, с тем, что выбрано сейчас. Не отправляем. */
  const nastrojText = () => {
    const ru = D.ru();
    const ac = D.themes.activeCustom();
    const th = ac ? D.themes.customThemes.find((c) => c.id === ac)?.name : D.themes.THEMES.find((t) => t.id === D.themes.theme())?.name;
    const areas = D.themes.AREAS.map(({ id, name }) => `${name.toLowerCase()} — ${(D.themes.AREA_COLORS.find((c) => c.id === D.themes.areaColor(id))?.name || '').toLowerCase()}`).join(', ');
    const pf = D.fonts.panelFontSaved();
    const now = ru
      ? `Сейчас: тема «${th || 'Исходная'}»; цвета: ${areas}; название чата — шрифт «${pf?.name || 'Как в чате'}», ${D.fonts.panelSize()} px, ${D.header.TITLE_POS[D.header.titlePos()].toLowerCase()}; папка — ${D.header.FOLDER_POS[D.header.folderPos()].toLowerCase()}; линия со временем над ответами — ${D.feed.wavesOn() ? 'вкл' : 'выкл'}; разбор длинных сообщений по пунктам — ${D.improve.improveOn() ? `вкл, от ${D.improve.improveMin()} знаков` : 'выкл'}; текст ответов — ${D.align.justifyOn() ? 'по ширине' : 'слева'}; отступы ленты — слева ${D.uizoom.feedGet('left')}, справа ${D.uizoom.feedGet('right')} px.`
      : `My current theme is "${th || 'Original'}". Area colors are ${areas}. The chat name ${D.header.titleOff() ? 'is hidden' : `appears at the ${D.header.TITLE_POS[D.header.titlePos()].toLowerCase()}`}. Its font is "${pf?.name || 'As in chat'}", ${D.fonts.panelSize()} px. Folder — ${D.header.FOLDER_POS[D.header.folderPos()].toLowerCase()}. Timestamp above replies — ${D.feed.wavesOn() ? 'on' : 'off'}. Break long messages into points — ${D.improve.improveOn() ? `on for ${D.improve.improveMin()} characters or more` : 'off'}. Reply text — ${D.align.justifyOn() ? 'justified' : 'left-aligned'}. Feed margins — ${D.uizoom.feedGet('left')} px left, ${D.uizoom.feedGet('right')} px right.`;
    return ru
      ? `Настрой Darhanio под меня. ${now} Спроси, что мне не нравится и чего хочется — цвета, панели, шрифты, раскладка, — и сделай: что есть в меню палитры, скажи, куда нажать; чего нет — правь код Darhanio (${REPO}, форк) и покажи, как поставить мою версию в Chrome.`
      : `Set Darhanio up for me. ${now} Ask what I dislike and what I want (colors, panels, fonts, layout), then do it: if the palette menu has it, tell me what to click; if not, edit the Darhanio code (${REPO}, fork) and show me how to load my version in Chrome.`;
  };
  async function nastrojPrompt() {
    const ed = D.prompt.field();
    if (/Настрой Darhanio под меня|Set Darhanio up for me/.test(ed?.textContent || '')) { ed.focus(); return D.ui.toast(D.t('Просьба уже в поле ввода', 'Already in the message box')); }
    const text = nastrojText();
    if (await promptInsert(text)) {
      D.ui.toast(D.t('Просьба в поле ввода. Допишите, что хочется, и отправьте', 'Request added. Add what you want and send'), 4200);
      document.querySelector('.eo-toast')?.setAttribute('data-eo-toast-dot', '');
      return;
    }
    return promptFallback(text);
  }
  D.glass = {
    barColor, closeThemeMenu, REPO, svoyText, promptInsert, promptFallback, nastrojPrompt,
  };
})();
