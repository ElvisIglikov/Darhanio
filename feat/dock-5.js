// feat/dock-5.js — поле и раскладка: шапка и поле в правой панели, правая панель, «Панель активности», строка под полем, ⌘⏎.
// Пила (tools/pila) из content.js: «3. Cmd+Enter в поле ввода = новая строка», «71. Линия правой панели — как у левой». Часть 5 из 6: порядок действий при загрузке (п. 2.3).
//
// Разделы: 3. Cmd+Enter в поле ввода = новая строка; 71. Линия правой панели — как у левой.
// Стили: css/02-dock.css, css/04-dock.css, css/10-dock.css, css/12-dock.css, css/16-dock.css, css/29-dock.css,
//   css/32-dock.css, css/34-dock.css, css/48-dock.css, css/53-dock.css, css/68-dock.css.
// Опоры: D.SEL, D.html, D.shown, D.signal, kit/prompt.js (D.prompt.aimed).
// Зовут: feat/dock-6.js ×2.
// Отдаёт D.dock: redgeDown, redge.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - линия правой панели — как у левой: щелчок скрывает, у скрытой — линия у края, наведение и щелчок раскрывают.
//   - поле нужно человеку (печать, вставка, файлы) — режим не выключаем, поле раскрывает раздел 54.
// Камни:
//   - справа ручка claude.ai только тянет: наш — щелчок без сдвига, тянуть — родным; у левой панели линия — родная
//     ручка .dframe-resize-…
// Проверка: tools/test/zones/pole/; подробно — docs/resheniya/pole.md.
(() => {
  const D = globalThis.Darhanio;
  const { SEL, html, signal } = D;

  /* ───────────── 3. Cmd+Enter в поле ввода = новая строка ─────────────
     Обычно Cmd+Enter отправляет (или ставит в очередь), Option+Enter — новая строка.
     Перехватываем Cmd+Enter, который нажал сам человек, и отдаём полю Option+Enter. */
  addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || !e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.isComposing) return;
    const editor = e.target.closest?.('.epitaxy-prompt [contenteditable="true"]');
    if (!editor) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    editor.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, altKey: true, bubbles: true, cancelable: true }));
  }, { capture: true, signal });
  // Поле нужно человеку (печать, вставка, файлы) — раскрывает раздел 54, режим не выключаем.

  /* п.3 — файлы перетаскиванием: зона — всё окно, подсветка — на поле. – горит над лентой — «нелогично… там же поле ввода… или вообще всё окно … область драгдропа становится, когда ты
     файлы начинаешь перетаскивать». Бросок claude.ai ловит React-зона колонки чата (div role="none" вокруг ленты и поля,
     оверлей div.dframe-drop-overlay-badge[data-files] — над лентой); вне колонки (левое меню, правая панель) бросок
     пропадал. Своей загрузки нет: бросок, который никто не принял, бросаем заново в само поле (дальше разделы 69 и
     дубля, claude.ai). Решаем на всплытии у document — после цели и React-зон (корень приложения ниже document), но до
     window: у claude.ai там общий drop, отменяющий любой бросок, и после автообновления расширения (bg/life.js
     reviveTabs — скрипты встают в открытую вкладку) он стоял бы раньше нашего (ревью pole-fajly3, Б1). Чужая зона
     загрузки (принятый dragover или drop, input type=file, чужое поле — заметка) — её бросок, не перехватываем. В любом
     режиме, где есть поле (док, полный вид, без правой панели).
     Над окном — html.eo-dropfiles: рамка и надпись на поле, подсказка колонки чата скрыта (css/29-dock.css); над чужой
     зоной рамки нет. Просмотр HTML — рамка (iframe): её события до окна не доходят, бросок в неё — странице внутри
     (приёмника там нам не видно — рамке её события, ревью pole-fajly3 В2). Перетаскивания самой страницы (строки меню, закладки, картинка из ленты) — не наши: в dragstart
     им ставим метку INNER в DataTransfer, она живёт весь жест (ушла за окно и вернулась — та же), у файлов извне её нет. */
  let dropT = 0;
  let dropTo = null; // поле, куда ляжет бросок с места курсора: на нём рамка и надпись (data-eo-dropto, css/29-dock.css)
  const DRAG_IDLE = 300; // мс без dragover — файл ушёл за окно или Esc (как раздел 54, feat/dock-tablet.js)
  const INNER = 'application/x-darhanio-inner'; // метка переноса со страницы (тип DataTransfer виден и в dragover)
  const dropOff = () => {
    clearTimeout(dropT);
    html.classList.remove('eo-dropfiles');
    dropTo?.removeAttribute('data-eo-dropto');
    dropTo = null;
  };
  const dropOn = (p) => {
    if (dropTo !== p) { dropTo?.removeAttribute('data-eo-dropto'); dropTo = p; p.setAttribute('data-eo-dropto', ''); }
    html.classList.add('eo-dropfiles');
    clearTimeout(dropT);
    dropT = setTimeout(dropOff, DRAG_IDLE); // dragover идёт, пока файл над окном
  };
  // Поле, куда класть: видимое (рамка больше 0), в колонке цели — первым. «Expand» у файла прячет колонку чата, а её поле
  // остаётся в DOM: бросок ушёл бы в скрытый чат (ревью pole-fajly4, п.1). Нет видимого — бросок не наш, не трогаем.
  const seen = (p) => !!p && D.shown(p) && p.getBoundingClientRect().width > 0;
  const pole = (t) => {
    const near = t?.closest?.(SEL.chatPanelSel)?.querySelector(SEL.prompt);
    return seen(near) ? near : [...document.querySelectorAll(SEL.prompt)].find(seen) || null;
  };
  // подсветка — на том поле, куда ляжет бросок, не на основном всегда. Боковой чат claude.ai («Боковой чат», ⌘;,
  // в правой панели: .epitaxy-side-chat, поле вне колонки чата) — своя зона приёма: над ним файл уходит в его поле (живой
  // стенд 15.12: его зона отменяет dragover с copy и гасит всплытие — до filesOver и пересылки не доходит), а горело
  // основное поле. Над боковым чатом — его поле; остальное окно — поле пересылки (pole). Опора D.SEL.sideChat — kit/prompt.js.
  const dest = (t) => {
    const side = t?.closest?.(SEL.sideChat)?.querySelector(SEL.promptBox);
    return seen(side) ? side : pole(t);
  };
  const filesType = (e) => {
    const ty = e.dataTransfer?.types;
    return !!ty?.includes('Files') && !ty.includes(INNER);
  };
  const filesDrag = (e) => filesType(e) && !!pole(e.target);
  let over = null; // последний dragover жеста: { t — цель, took — место приняло бросок }; новая цель — новое решение
  // Поле выбора файла — своя зона приёма (бросок в него — его); раннее поле claude.ai — до загрузки приложения (ниже early).
  D.SEL.add('pole', { dropPick: 'input[type="file"]', earlyField: '#early-field, [data-box-to-come]' });
  // Чужое поле (заметка, наши окна — тот же признак, что у вложений чата, D.prompt.aimed): не наше, в чат не шлём (ревью
  // pole-fajly3, Б4) и не подсвечиваем — проверка и на захвате: панель заметки гасит всплытие (ревью pole-fajly4, п.2).
  const alien = (t) => !!t.closest?.(SEL.field) && !D.prompt.aimed(t, 'drop');
  // Где решает не пересылка: само поле — всегда родной зоне (иначе поле, не принявшее бросок, пересылалось бы само в себя —
  // ревью pole-fajly2); чужое поле — его; принявший бросок — его зона: колонка чата — родная, вне — чужая. Остальное
  // (шапка колонки, левое меню, правая панель) — свободное. Принял — dragover отменён не отказом (dropEffect none — полоса
  // заголовка: отказ, место свободное); на drop — отменён сам или та же цель приняла его dragover (взяла файл без отмены
  // drop — ревью pole-fajly3, В1).
  const zone = (e) => {
    const t = e.target;
    if (t.closest?.(SEL.dropPick)) return 'foreign';
    if (t.closest?.(SEL.prompt)) return 'own';
    if (alien(t)) return 'foreign';
    const took = e.type === 'drop' ? e.defaultPrevented || (over?.t === t && over.took)
      : e.defaultPrevented && e.dataTransfer.dropEffect !== 'none';
    return !took ? 'free' : t.closest?.(SEL.chatPanelSel) ? 'chat' : 'foreign';
  };
  function filesOver(e) {
    if (!filesDrag(e)) return;
    const z = zone(e);
    over = { t: e.target, took: z === 'chat' || z === 'foreign' };
    if (z === 'foreign') { dropOff(); return; } // чужая зона загрузки — её подсветка
    if (z !== 'free') return; // поле и колонка чата — родная зона сама
    e.preventDefault(); // свободное место: иначе бросок не случится
    e.dataTransfer.dropEffect = 'copy';
  }
  const fwd = new WeakSet(); // свои пересылки: их drop всплывает тем же document — не пересылать снова
  // Раннее поле claude.ai (до загрузки приложения: #early-field, [data-box-to-come]) принимает бросок своим обработчиком на
  // document — пока оно есть, бросок его (страховка от двойного вложения, ревью Claude круга 4).
  const early = () => !!document.querySelector(SEL.earlyField);
  function filesDrop(e) {
    const ours = filesDrag(e) && !fwd.has(e);
    const z = ours && zone(e);
    if (ours) over = null; // запомненная цель живёт один жест (В1); не в dropOff — его зовёт захват drop раньше решения
    if (z !== 'free' || early()) return; // принял кто-то другой (колонка чата, чужая зона, очередь 69, проверка дубля)
    const box = pole(e.target);
    e.preventDefault(); // иначе Chrome откроет файл вместо страницы
    // Пересылаем тот же DataTransfer, не копию: копия (new DataTransfer + items.add) теряет записи файловой
    // системы — у папки webkitGetAsEntry() пуст, и claude.ai брал её пустым файлом вместо «папки не поддерживаются».
    // Пересылка синхронная, внутри этого drop: данные переноса ещё читаются.
    const dt = e.dataTransfer;
    if (!dt?.files.length) return;
    const r = box.getBoundingClientRect();
    const ev = new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 });
    ev.eoHuman = e.isTrusted || !!e.eoHuman; // бросил человек: большие файлы — путём (раздел 69б, feat/ovf.js; проверка дубля переносит так же)
    // Метки, что бросок уже прошёл перехваты на захвате: повтор очереди сверх 20 (eoOvf, feat/ovf.js — иначе файл встал бы
    // в очередь за следующим, Б2) и учёт «Окон вместе» (eoSynced, feat/sync-prompt.js — иначе две записи на плитку, Б3).
    if (e.eoOvf) ev.eoOvf = true;
    if (e.eoSynced) ev.eoSynced = true;
    fwd.add(ev);
    box.dispatchEvent(ev);
  }
  // Решение — на всплытии у doc (после цели и React), подсветка и метка своего переноса — на захвате у win.
  function dropListen(win, doc) {
    win.addEventListener('dragstart', (e) => { e.dataTransfer?.setData(INNER, '1'); }, { capture: true, signal });
    win.addEventListener('dragend', dropOff, { capture: true, signal });
    win.addEventListener('dragover', (e) => {
      if (!filesType(e)) return;
      const to = alien(e.target) ? null : dest(e.target);
      if (to) dropOn(to); else dropOff();
    }, { capture: true, signal });
    doc.addEventListener('dragover', filesOver, { signal });
    win.addEventListener('drop', () => { dropOff(); }, { capture: true, signal });
    doc.addEventListener('drop', filesDrop, { signal });
  }
  dropListen(window, document);

  /* ───────────── 71. Линия правой панели — как у левой ─────────────
     У левой панели claude.ai линия — ручка .dframe-resize-
     handle: тянуть — ширина, щелчок без сдвига — скрыть; у скрытой у края полоса .df-sidebar-edge-strip — наведение
     зажигает линию (1px, --cds-fill-accent), щелчок раскрывает. Справа ручка claude.ai только тянет. Делаем так же:
     щелчок без сдвига по родной ручке у левого края правой панели — то же, что кнопка 2 «Боковая панель» (поле сбоку —
     вход в полный просмотр, раздел 53; иначе родное закрытие и «человек скрыл», раздел 5); тянуть — как было, родным.
     Панель скрыта — у правого края своя полоса .eo-redge (зеркало левой: 8px, линия по наведению), щелчок — вернуть. */
  let redgeDown = null;
  let redge = null;
  Object.defineProperties(D.dock, Object.getOwnPropertyDescriptors({
    get redgeDown() { return redgeDown; }, set redgeDown(v$) { redgeDown = v$; },
    get redge() { return redge; }, set redge(v$) { redge = v$; },
  }));
})();
