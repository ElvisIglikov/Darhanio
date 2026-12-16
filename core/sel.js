// core/sel.js — опоры claude.ai (D.SEL.add, D.aria) и опись ключей настроек D.KEYS (add, find).
// Зона объявляет свои селекторы и свои ключи darhanio.* (Р2.2).
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.SEL.
// Зовут: kit/win.js ×1, feat/uizoom.js ×1, feat/file-nums.js ×1, feat/viewer-2.js ×1, core/store.js ×1,
//   feat/themes.js ×1, feat/nav-pryzhok.js ×1, feat/html-tiles.js ×1, feat/html-tiles-view.js ×1, feat/html-2.js ×1,
//   feat/fonts.js ×1, feat/uizoom-2.js ×1, feat/mic.js ×1, feat/fullview.js ×1, feat/pole-menu.js ×1,
//   feat/feed-align.js ×1, feat/feed-polya.js ×1, feat/ext-2.js ×1, feat/mods.js ×1, feat/nav-notes.js ×1,
//   feat/nav-vidzhet.js ×1.
// Отдаёт D: KEYS, aria.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - сам D.SEL с общими опорами (лента, поле, шапка, панели) остаётся в core/ns.js: его берут строкой сверху
//     (`const { SEL } = D`) все файлы ниже. Здесь — только точка, через которую зона кладёт свои опоры из своего файла
//     (план распила, п. 2.5), а не правкой общего файла.
//   - занятое имя не перезаписывается — ошибка в консоль: две зоны с одним именем ломали бы друг друга молча.
//   - D.KEYS — здесь, а не в core/store.js: файлы выше store.js по манифесту (kit/*, feat/dock.js, feat/limits.js …)
//     объявляют свои ключи при загрузке. Затравку описи вливает core/store.js; поля описания — там же (шапка).
//     Чужой ключ или расхождение с описью — ошибка в консоль, прежнее описание остаётся (как D.SEL.add).
// Камни:
//   - add не перечисляется (Object.keys(D.SEL) — только опоры): по списку опор потом пойдут пробы сторожа.
//   - D.aria — точное совпадение подписи; claude.ai меняет подписи без предупреждения, язык — по странице.
// Проверка: tools/test/kit/yadro/.
// Образец вызова:
//   D.SEL.add('zakladki', { bmBtn: '[data-testid="bookmark"]' });  // дальше — D.SEL.bmBtn
//   D.q(D.aria('Закрыть', 'Close'))                               // '[aria-label="Закрыть"],[aria-label="Close"]'
(() => {
  const D = globalThis.Darhanio;
  const { SEL } = D;
  const zoneOf = new Map(); // имя опоры → зона, которая её положила
  Object.defineProperty(SEL, 'add', {
    value: (zone, map) => {
      for (const [name, sel] of Object.entries(map || {})) {
        if (name in SEL) { console.error(`Darhanio: D.SEL.add('${zone}') — имя «${name}» уже занято${zoneOf.has(name) ? ` (${zoneOf.get(name)})` : ''}`); continue; }
        SEL[name] = sel;
        zoneOf.set(name, zone);
      }
    },
  });
  const KEYS = {};
  const keyZone = new Map(); // ключ → зона, объявившая его через D.KEYS.add
  const keyDesc = (d) => `${d.where}${d.look ? '/' + d.look : ''}`;
  Object.defineProperties(KEYS, {
    add: {
      value: (zone, map) => {
        for (const [k, d] of Object.entries(map || {})) {
          const old = Object.hasOwn(KEYS, k) ? KEYS[k] : null;
          if (keyZone.has(k) && keyZone.get(k) !== zone) console.error(`Darhanio: D.KEYS.add('${zone}') — ключ ${k} уже объявила зона ${keyZone.get(k)}`);
          else if (old && (old.where !== d.where || old.look !== d.look)) console.error(`Darhanio: D.KEYS.add('${zone}') — ${k} в описи: ${keyDesc(old)}, объявлен ${keyDesc(d)}`);
          else { KEYS[k] = { ...old, ...d, zone }; keyZone.set(k, zone); }
        }
      },
    },
    // Описание ключа: сам ключ или самая длинная приставка (на точку), под которую он подходит; нет — null.
    find: {
      value: (k) => {
        if (Object.hasOwn(KEYS, k)) return KEYS[k];
        let best = null;
        for (const p of Object.keys(KEYS)) if (p.endsWith('.') && k.startsWith(p) && (!best || p.length > best.length)) best = p;
        return best ? KEYS[best] : null;
      },
    },
  });
  D.KEYS = KEYS;
  const attr = (s) => `[aria-label="${String(s).replace(/["\\]/g, '\\$&')}"]`;
  D.aria = (ru, en) => (en == null || en === ru ? attr(ru) : `${attr(ru)},${attr(en)}`);
})();
