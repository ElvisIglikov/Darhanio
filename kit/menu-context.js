// kit/menu-context.js — один маршрутизатор правой кнопки: зона регистрирует место и пункты, наше меню открывает движок D.menu; с Shift или Alt — меню Chrome (Р2.3в).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: css/25-menu.css.
// Опоры: D.early, kit/menu.js (D.menu.open).
// Зовут: feat/nav-2.js ×1, feat/pole-menu.js ×1, feat/video-feed.js ×1, feat/feed-polya.js ×1, feat/nav-own.js ×1.
// Отдаёт D.menu.context: add.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - 30 обработчиков правой кнопки в 21 файле (docs/STANDART.md, п. 4), решает тот, кто раньше в манифесте, у семи нет
//     правила «Shift или Alt — меню Chrome». Здесь один
//     слушатель, порядок — числом prio (полоса 4000 + 10 × номер зоны + k, docs/STANDART.md, п. 2), правило Shift и
//     Alt — одно на всех, кто зарегистрирован, первой строкой разбора. Перешли 5 файлов (feat/nav-2.js, feat/nav-own.js,
//     feat/pole-menu.js, feat/video-feed.js, feat/feed-polya.js); прочие обработчики свои — строки C1–C33 в
//     docs/STANDART.md, п. 4 (файл и функция; перешла зона — строку вычёркивает).
//   - слушатель — D.early('contextmenu', …, 1001): сразу после 1000 ядра (core/ns.js запоминает место закладки и
//     меню до нажатия), раньше всех старых обработчиков C2–C30. Место взяли — preventDefault и
//     stopImmediatePropagation, как C2–C11: старый обработчик того же места не откроет второе меню, пока зона
//     переходит. 1000 при этом уже отработал — «Добавить закладку» встаёт и в наше меню (D.bm.bmCtxOn).
//   - слушателя нет, пока нет ни одной регистрации, и он снят, когда сняли последнюю: без потребителей журнал шпиона и
//     снимки те же, что у main.
//   - место — первое по prio, у которого match дал ctx и items дал хоть один пункт; пустой список — не наше место,
//     событие идёт дальше (к следующему по prio, к старым обработчикам, к меню claude.ai или Chrome).
//     У места с build пустой список — не помеха: строки строит build, решает match (null — нет меню).
//   - меню — у точки нажатия (D.menu.open, at); с клавиатуры (клавиша меню, координаты 0, 0) — под элементом.
//     Якорь — ctx.anchor или цель нажатия: прокрутка чужого контейнера (лента подкручивается при ответе) меню не
//     закрывает, прокрутка его места — закрывает (kit/menu.js).
// Камни:
//   - нажатие внутри нашего открытого меню (.eo-ctx) маршрутизатор пропускает: правая кнопка по пункту не открывает
//     второе меню поверх (как раньше: старые обработчики тоже смотрели .eo-ctx).
//   - ошибка в match или items одной зоны — в консоль (reportError), разбор идёт к следующей: чужая ошибка не отнимает
//     правую кнопку у остальных.
//   - уже погашенное событие (defaultPrevented) — не наше: кто-то раньше открыл своё меню.
//   - один id — одна регистрация: повтор заменяет прежнюю (как D.overlay.add). Одно число у двух мест — ошибка
//     check.js, п. 6; при равных — порядок регистрации.
// Проверка: tools/test/kit/menu-pravaya/ (два места на одном элементе — меньшее число; Shift и Alt — меню Chrome;
//   пустой список — дальше; снятие регистрации), зоны shapka и rezhimy — разница со снимками main 0.
// Образец вызова:
//   const off = D.menu.context.add({
//     id: 'lim-week', prio: 4060,                                   // лимиты — зона 6: 4000 + 10 × 6 + 0
//     match: (e) => { const el = e.target.closest('.eo-lim-week'); return el && { el, anchor: el }; },
//     items: (ctx) => [
//       { id: 'copy', icon: D.hv.hvIcon('copy', 16), label: D.T.copy, run: () => copyWeek(ctx.el) },
//       { sep: true },
//       { id: 'hide', icon: 'eo-hide', label: D.T.hide, run: () => hideWeek() },
//     ],
//     head: (ctx) => ctx.el.textContent,                             // по желанию: заголовок меню, строкой или функцией
//     onClose: (why, ctx) => {},                                     // по желанию: why — как у D.menu.open
//     cls: 'eo-cols-ctx eo-xw-ctx',                                  // по желанию: класс зоны у меню (строкой или (ctx) => …)
//     checkSpace: true,                                              // по желанию: место под галочку у всех пунктов
//     build: (m, ctx) => {},                                         // по желанию: свои строки — как build(el) у D.menu.open
//   });
//   off();                                                           // снять
// match(e) → ctx (объект, true) | null; items(ctx, e) → пункты D.menu (kit/menu.js); ctx.anchor — якорь меню.
(() => {
  const D = globalThis.Darhanio;
  const routes = []; // { id, prio, match, items, head, onClose, cls, checkSpace, build } по возрастанию prio
  let off = null; // снять слушатель D.early

  const val = (x, ctx) => (typeof x === 'function' ? x(ctx) : x);
  function route(e) {
    if (e.shiftKey || e.altKey) return; // правило 13 docs/STANDART.md: меню Chrome, мы молчим
    if (e.defaultPrevented || !(e.target instanceof Element) || e.target.closest('.eo-ctx')) return;
    for (const r of routes.slice()) {
      let ctx = null, items = null;
      try {
        ctx = r.match(e);
        if (!ctx) continue;
        if (typeof ctx !== 'object') ctx = {};
        items = (r.items(ctx, e) || []).filter(Boolean);
      } catch (err) { reportError(err); continue; }
      if (!items.some((x) => !x.sep) && !r.build) continue; // с build место решает match: строки строит он
      e.preventDefault();
      e.stopImmediatePropagation();
      const anchor = ctx.anchor instanceof Element ? ctx.anchor : e.target;
      const kb = !e.clientX && !e.clientY; // клавиша меню: у события нет точки
      D.menu.open({
        id: r.id, items, head: val(r.head, ctx), anchor, at: kb ? undefined : { x: e.clientX, y: e.clientY },
        onClose: r.onClose ? (why) => r.onClose(why, ctx) : undefined,
        cls: val(r.cls, ctx), checkSpace: val(r.checkSpace, ctx), build: r.build && ((m) => r.build(m, ctx)),
      });
      return;
    }
  }
  function add(o) {
    if (typeof o?.id !== 'string' || !Number.isFinite(o.prio) || typeof o.match !== 'function' || typeof o.items !== 'function') {
      throw new TypeError('D.menu.context.add({ id, prio, match, items })');
    }
    const old = routes.findIndex((x) => x.id === o.id);
    if (old >= 0) routes.splice(old, 1); // тот же id — заменяет прежнюю регистрацию
    if (routes.some((x) => x.prio === o.prio)) console.error(`Darhanio: D.menu.context.add('${o.id}') — число ${o.prio} уже занято`);
    const r = { id: o.id, prio: o.prio, match: o.match, items: o.items, head: o.head, onClose: o.onClose, cls: o.cls, checkSpace: o.checkSpace, build: o.build };
    let i = routes.length;
    while (i > 0 && routes[i - 1].prio > r.prio) i--;
    routes.splice(i, 0, r);
    off ||= D.early('contextmenu', route, 1001); // после 1000 ядра (core/ns.js), раньше старых обработчиков
    return () => {
      const j = routes.indexOf(r);
      if (j < 0) return;
      routes.splice(j, 1);
      if (!routes.length && off) { off(); off = null; }
    };
  }
  D.menu.context = { add };
})();
