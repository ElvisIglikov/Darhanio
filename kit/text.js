// kit/text.js — язык интерфейса: D.ru() — страница по-русски, D.t(ru, en) — строка на её языке, D.T — частые слова, D.pct(n) — проценты (Р2.2), D.unit(n, u) — число с единицей.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.SEL, D.emit, D.onStart, D.signal, core/store.js (D.store.get, D.store.set).
// Зовут: 94 файла (feat/ 88, kit/ 5, корень 1); главные: feat/context.js ×4, feat/limits-sys.js ×4,
//   feat/viewer-5.js ×3, feat/themes-more.js ×3, feat/themes-menu.js ×3, feat/html-panel.js ×3, feat/rec.js ×3,
//   feat/ovf.js ×3, feat/pole-menu.js ×3, feat/ext.js ×3.
// Отдаёт D: ru, t, T, pct, unit, relabel.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - язык — как у claude.ai: lang страницы, нет его — язык браузера; языков два — русский и английский (всё, что
//     не ru, — английский). Это единственное место, где решается язык: фичи зовут D.ru()/D.t, своих проверок lang
//     нет; страницы расширения получают ?lang= от вкладки, фон — chrome.storage.local['darhanio.lang'] (пишет эта вкладка).
//   - claude.ai меняет язык без перезагрузки (lang у <html>): спрашиваем при каждом вызове, а уже стоящие подписи
//     (строки «Закладки», «Оформление» слева, кнопки, подсказки) переводит relabel: D.t запоминает пары строк, при
//     смене lang в наших узлах (класс eo-*, атрибут data-eo-*) строки прежнего языка меняются на пару; D.emit('lang').
//     Пару узел помнит сам (r21-yazyk3): у слова бывает несколько переводов («Свернуть» — Minimize у окна, Collapse у
//     поля), обратный поиск по строке их путал. D.t на время хода (до setTimeout 0) слушает документ и запоминает, какой
//     текст и какой атрибут получили его строку, — узел → пара (KEY); relabel берёт слово по паре узла. Узел без пары
//     (строку поставили позже хода, текст не из D.t) — по строке и только при одной паре: слово с несколькими — не трогаем.
//     Данные человека (имя заметки, закладки, файла, чата) relabel не трогает: узел данных метят translate="no", текст
//     в contenteditable и в строках ленты (D.SEL.feedRow) не переводится — иначе заметка «Поиск» стала бы «Search» (r21-yazyk).
//   - D.T — слова, которые повторяются по зонам (кнопки и пункты меню, docs/TEKSTY.md из `node tools/check.js --docs`):
//     один перевод на всё расширение, «Закрыть» не станет где-то «Close», а где-то «Dismiss». Английский — тот, что уже
//     стоит в коде. Имена отсюда (D.t, D.T, D.ru …) зовут 94 модуля — почти все (поимённо — «Зовут» выше).
// Камни: D.T.<слово> — геттер: брать в момент показа, а не сохранять строку при загрузке файла.
//   Данные человека в нашем узле (имя, заголовок, текст) — узлу translate="no" (el.translate = false), иначе смена
//   языка переведёт имя, совпавшее со словом из D.t.
//   Пару узлу relabel знает, только если строку D.t поставили в тот же ход (сразу или собранным узлом, вставленным в
//   документ до setTimeout 0): строку, сохранённую на потом, слово с несколькими парами relabel не переведёт — такую
//   подпись хозяин ставит заново сам по D.on('lang') (идёт после relabel; кружки окна, ручка поля — r21-yazyk2).
// Проверка: tools/test/kit/yadro/; смена языка подписей — tools/test/unit/yazyk-podpisi.test.js.
// Образец вызова:
//   btn.title = D.t('Скачать все', 'Download all');
//   D.undo(D.T.deleted, restore);   // «Удалено» / «Deleted»
//   pctEl.textContent = D.pct(38);   // «38 %» / «38%»
//   el.textContent = D.unit(16, D.t('ГБ', 'GB'));   // «16 ГБ» / «16 GB», пробел неразрывный
(() => {
  const D = globalThis.Darhanio;
  const ru = () => /^ru(?:[-_]|$)/i.test(document.documentElement.lang || navigator.language);
  // Пары строк для перевода уже стоящих подписей: TO.ru — английская → русская, TO.en — русская → английская.
  // AMB — строки с несколькими парами («Свернуть»: Minimize и Collapse): узлу без своей пары их не переводим.
  const TO = { ru: new Map(), en: new Map() };
  const AMB = { ru: new Set(), en: new Set() };
  const pair = (r, en) => {
    if (typeof r !== 'string' || typeof en !== 'string' || r === en) return false;
    if (r.length > 300 || en.length > 300) return true; // длинная плашка с именем файла — только у узла (KEY), без записи в TO
    if (TO.en.size > 4000) { TO.en.clear(); TO.ru.clear(); AMB.en.clear(); AMB.ru.clear(); } // строки с числами копятся — память не растёт
    if (TO.en.has(r) && TO.en.get(r) !== en) AMB.en.add(r);
    if (TO.ru.has(en) && TO.ru.get(en) !== r) AMB.ru.add(en);
    TO.en.set(r, en); TO.ru.set(en, r);
    return true;
  };
  const t = (r, en) => {
    if (en == null) return r;
    const s = ru() ? r : en;
    if (pair(r, en)) note(s, [r, en]);
    return s;
  };
  const WORDS = {
    cancel: ['Отмена', 'Cancel'],
    undo: ['Отменить', 'Undo'],
    del: ['Удалить', 'Delete'],
    deleted: ['Удалено', 'Deleted'],
    download: ['Скачать', 'Download'],
    close: ['Закрыть', 'Close'],
    open: ['Открыть', 'Open'],
    copy: ['Копировать', 'Copy'],
    save: ['Сохранить', 'Save'],
    hide: ['Скрыть', 'Hide'],
    show: ['Показать', 'Show'],
    more: ['Ещё', 'More'],
    done: ['Готово', 'Done'],
    minimize: ['Свернуть', 'Minimize'],
    settings: ['Настройки', 'Settings'],
  };
  const T = {};
  for (const [k, [r, en]] of Object.entries(WORDS)) Object.defineProperty(T, k, { get: () => t(r, en), enumerable: true });
  // Проценты по языку (r7-melochi2): по-русски «38 %» (неразрывный пробел — число не уходит от знака), по-английски
  // «38%», как у claude.ai. Через t (r21-yazyk4): у строки «38 %» — пара «38%», смена языка переводит и число
  // в отдельном узле (пункт «100 %» в меню «Масштаб»); строку «слово + число» пересобирает хозяин по D.on('lang').
  // Внутри пары D.t D.pct не зовут (r21-yazyk5): он даёт обоим вариантам форму текущего языка, и после смены языка
  // слово переведётся, а число нет («Zoom in (+5 %)») — каждый вариант пишет свою: D.t('Увеличить (+5\u00a0%)', 'Zoom in (+5%)').
  const pct = (n) => t(`${n}\u00a0%`, `${n}%`);
  // Число с единицей (r20-stroka, 12.12): «16 ГБ», «460 MB», «152 тыс.» — через неразрывный пробел, как «38 %»; слитно
  // только множители claude.ai по-английски — «152K», «1.2M» (как D.pct по-английски «38%»). D.unit('', u) — единица
  // с её разделителем, для подписи, где число и единица в разных узлах.
  const unit = (n, u) => (/^[KM]$/.test(u) ? `${n}${u}` : `${n}\u00a0${u}`);
  // Смена языка claude.ai без перезагрузки: подписи наших узлов — на новый язык (пары из D.t), фону — darhanio.lang.
  const ATTRS = ['aria-label', 'title', 'data-eo-tip', 'placeholder'];
  const own = (el) => (typeof el.className === 'string' && /(^|\s)eo-/.test(el.className)) || [...el.attributes].some((a) => a.name.startsWith('data-eo-'));
  // Данные человека не переводятся (r21-yazyk, 12.12): заметка с именем «Поиск» — не слово «Поиск». Узел с
  // translate="no" (атрибут HTML, его же слушает переводчик Chrome; claude.ai так метит имена файлов) — данные: ни
  // текст, ни атрибуты внутри не трогаем. Ставит его модуль там, где выводит имя заметки, закладки, файла, чата. Текст
  // правки человека (contenteditable) — тоже данные; подписи на самом поле (placeholder, aria-label) — наши. Строки
  // ленты claude.ai (D.SEL.feedRow: сообщения, ответы, вызовы) — данные, хотя мы метим их узлы (data-eo-lang у абзацев
  // ответа): текст в них не трогаем, атрибуты — только у наших узлов (title, aria-label наших кнопок).
  const DATA = '[translate="no"]';
  const EDIT = '[contenteditable]:not([contenteditable="false"])';
  const inFeed = (el) => !!D.SEL?.feedRow && !!el.closest(D.SEL.feedRow);
  const inOwn = (el) => { for (let e = el; e && e !== document.body; e = e.parentElement) if (own(e)) return true; return false; };
  // Пара узла (r21-yazyk3): KEY — текстовый узел → [ru, en], элемент → { атрибут: [ru, en] }. Ставит take: D.t на ход
  // включает слежку за документом (cap, до setTimeout 0), fresh — строки этого хода → пара; запись о тексте или атрибуте
  // с такой строкой в нашем узле (те же границы, что у relabel) — узлу его пара. Записи до очередного D.t разбираются в
  // нём (takeRecords), строке — пара последнего D.t с ней до записи: el.title = D.t(…) и узел, собранный и вставленный
  // сразу (D.el, append), получают пару своего вызова, даже если в ходу то же слово было с другой парой.
  const KEY = new WeakMap();
  let fresh = null;
  const cap = new MutationObserver((recs) => take(recs));
  function note(s, k) {
    if (D.signal.aborted) return;
    if (!fresh) {
      fresh = new Map();
      cap.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
      setTimeout(flush);
    } else take(cap.takeRecords());
    fresh.set(s, k);
  }
  function flush() {
    if (!fresh) return;
    take(cap.takeRecords());
    cap.disconnect();
    fresh = null;
  }
  function keyText(n) {
    const v = n.nodeValue.trim(), k = v && fresh.get(v), el = n.parentElement;
    if (!k || !el || el.closest(DATA) || el.closest(EDIT) || inFeed(el) || !inOwn(el)) return;
    KEY.set(n, k);
  }
  function keyAttr(el, a) {
    const v = el.getAttribute(a), k = v && fresh.get(v);
    if (!k || el.closest(DATA) || !inOwn(el) || (inFeed(el) && !own(el))) return;
    if (!KEY.has(el)) KEY.set(el, {});
    KEY.get(el)[a] = k;
  }
  function take(recs) {
    if (!fresh) return;
    for (const r of recs) {
      if (r.type === 'attributes') keyAttr(r.target, r.attributeName);
      else if (r.type === 'characterData') keyText(r.target);
      else for (const n of r.addedNodes) {
        if (n.nodeType === 3) { keyText(n); continue; }
        if (n.nodeType !== 1) continue;
        const w = document.createTreeWalker(n, 5); // SHOW_ELEMENT | SHOW_TEXT
        for (let x = n; x; x = w.nextNode()) {
          if (x.nodeType === 3) keyText(x);
          else for (const a of ATTRS) if (x.hasAttribute(a)) keyAttr(x, a);
        }
      }
    }
  }
  // D.relabel([панель]) — для своих строк, которые ждали открытия вне документа и пропустили смену языка.
  function relabel(roots, now = ru()) {
    const map = now ? TO.ru : TO.en, amb = now ? AMB.ru : AMB.en;
    // Слово на новом языке: по паре узла, если строка — её слово прежнего языка; иначе по строке, если пара одна.
    const to = (k, v) => (k && k[+now] === v ? k[+!now] : amb.has(v) ? undefined : map.get(v));
    for (const root of roots) {
      for (const el of [root, ...root.querySelectorAll('*')]) {
        if (el.closest(DATA)) continue;
        const feed = inFeed(el);
        if (!feed || own(el)) for (const a of ATTRS) { const v = el.getAttribute(a), x = v && to(KEY.get(el)?.[a], v); if (x) el.setAttribute(a, x); }
        if (feed || el.closest(EDIT)) continue;
        for (const n of el.childNodes) {
          if (n.nodeType !== 3) continue;
          const v = n.nodeValue.trim(), x = v && to(KEY.get(n), v);
          if (x) n.nodeValue = n.nodeValue.replace(v, () => x); // $& и $$ в имени файла — буквально
        }
      }
    }
  }
  const langSave = () => {
    if (D.store) Promise.resolve(D.store.get('darhanio.lang')).then((old) => {
      const v = ru() ? 'ru' : 'en'; // за время чтения claude.ai мог сменить язык
      if (old !== v && !D.signal.aborted) D.store.set('darhanio.lang', v);
    }, () => {});
  };
  let was = ru();
  const mo = new MutationObserver(() => {
    const now = ru();
    if (now === was) return;
    was = now;
    try { relabel([...document.body?.querySelectorAll('*') || []].filter(own), now); } catch (e) { console.error('Darhanio: перевод подписей', e); }
    langSave();
    D.emit?.('lang', now);
  });
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  D.signal.addEventListener('abort', () => { mo.disconnect(); cap.disconnect(); fresh = null; });
  D.onStart(langSave);
  Object.assign(D, { ru, t, T, pct, unit, relabel });
})();
