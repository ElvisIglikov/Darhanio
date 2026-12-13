// ext/calc-schet.js — счётчик калькулятора: разбор выражения без eval и русские слова → выражение, без окна и DOM.
//
// Опоры: — (D.* и DarhanioExt не берёт: только свой код, чистые функции).
// Зовут: ext/calc.js — через globalThis.DarhanioCalcSchet (evaluate, words); юнит-тест kalkulyator.test.js.
// Отдаёт: globalThis.DarhanioCalcSchet = { evaluate, words } — в мире скриптов Darhanio (ISOLATED), странице не виден.
// Почему так:
//   - распил-2: ext/calc.js был 752 строки — счёт и окно в одном файле. Счётчик сам по себе (ни окна, ни
//     настроек, ни состояния): ищешь «неверно считает», «не понял выражение», «не понял слова», «процент как на
//     iPhone» — сюда; окно, история, меню, голос и модель — ext/calc.js.
//   - большое своё расширение — частями (образец): строка EXT_LIST (feat/ext.js) с полем files —
//     ['ext/calc-schet.js', 'ext/calc.js']; фон (bg/tabs.js, darhanio:ext) выполняет их по порядку в одном мире, часть
//     отдаёт своё глобальным именем, главный файл берёт его первой строкой.
//   - calc, carry, pretty и вывод fmt остались в ext/calc.js: читают прошлый ответ, «=» в строке и настройки окна.
//   - блоки 2–3 перенесены из ext/calc.js дословно (номера блоков прежние — на них ссылаются комментарии окна).
// Камни:
//   - без eval и new Function: их запрещает CSP расширения — разбор свой (tokenize → рекурсивный спуск).
//   - words зовёт себя (повелительные «умножь 5 на 3» — стороны разбираются заново) и берёт OPS из блока 2.
//   - имя DarhanioCalcSchet — общее для всех копий: новая копия скрипта (автообновление) грузит обе части заново и
//     пишет его поверх; ext/calc.js без него не регистрируется (не загрузилось — тост extLoad).
// Проверка: node tools/test/unit/run.js kalkulyator; прогон зоны rasshireniya (r3-calc-*) под замком.
// Образец вызова (из ext/calc.js или node):
//   const { evaluate, words } = globalThis.DarhanioCalcSchet; evaluate(words('пятьсот на четыре'), 0); // 2000
(() => {
  /* ── 2. Разбор выражения — свой, без eval. Числа: 1 000 000, 2,5 и 2.5; знаки + − × ÷ * / ^, скобки (незакрытые
     закрываются сами), унарный минус, 2(3) — умножение, √, π, ans — прошлый ответ. Процент — как на iPhone и в Куб Калк:
     200 + 10% = 220, 200 − 10% = 180, 200 × 10% = 20, 50% = 0,5. Считаем в числах JS, округляем только при выводе. ── */
  const OPS = { '+': '+', '-': '-', '−': '-', '–': '-', '×': '*', '*': '*', '·': '*', 'x': '*', 'х': '*', '÷': '/', '/': '/', ':': '/', '^': '^', '(': '(', ')': ')', '%': '%', '√': '√' };
  function tokenize(src) {
    const s = String(src).toLowerCase().replace(/[   ]/g, ' ').replace(/sqrt/g, '√').replace(/\*\*/g, '^');
    const out = [];
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (c === ' ') { i += 1; continue; }
      const m = /^(?:(?:\d{1,3}(?: \d{3})+(?!\d)|\d+)(?:[.,]\d+)?|[.,]\d+)(?:e[+\-−]?\d+)?/.exec(s.slice(i));
      if (m) { out.push({ n: parseFloat(m[0].replace(/ /g, '').replace(',', '.').replace('−', '-')) }); i += m[0].length; continue; }
      if (s.startsWith('ans', i)) { out.push({ ans: true }); i += 3; continue; }
      if (c === 'π' || s.startsWith('pi', i)) { out.push({ n: Math.PI, pi: true }); i += c === 'π' ? 1 : 2; continue; }
      // x и х — знак умножения только между числами (буквы в выражении — это слова, их разбирает блок 3)
      if ((c === 'x' || c === 'х') && !(out.length && (out.at(-1).n !== undefined || out.at(-1).o === ')'))) return null;
      if (OPS[c]) { out.push({ o: OPS[c] }); i += 1; continue; }
      return null;
    }
    return out;
  }
  function evaluate(src, ans = 0) {
    const tk = tokenize(src);
    if (!tk || !tk.length) throw new Error('bad');
    let p = 0;
    const peek = () => tk[p];
    const isO = (o) => peek()?.o === o;
    const fail = () => { throw new Error('bad'); };
    const primary = () => {
      const t = tk[p++];
      if (!t) fail();
      if (t.n !== undefined) return { v: t.n };
      if (t.ans) return { v: ans };
      // «Прибавь 10 процентов к 200» → (200) + (10 %): у одного процента в скобках сохраняем признак pct.
      if (t.o === '(') { const a = expr(); if (isO(')')) p += 1; return a; } // нет «)» — закрыта сама
      if (t.o === '√') { const v = postfix().v; if (v < 0) fail(); return { v: Math.sqrt(v) }; }
      return fail();
    };
    const postfix = () => { const a = primary(); if (isO('%')) { p += 1; return { v: a.v / 100, pct: true, raw: a.v }; } return a; };
    const power = () => { const a = postfix(); if (isO('^')) { p += 1; const e = unary().v; if (a.v === 0 && e < 0) throw new Error('zero'); return { v: a.v ** e }; } return a; };
    const unary = () => {
      if (isO('-')) { p += 1; const u = unary(); return u.pct ? { v: -u.v, pct: true, raw: -u.raw } : { v: -u.v }; } // 200 + −10% = 180
      if (isO('+')) { p += 1; return unary(); }
      return power();
    };
    // Без знака умножаем только перед скобкой, корнем, π и ans: «2(3)», «(1+2)(3+4)», «2√9», «2π»; «5 5» — ошибка, а не 25.
    const startsValue = (t) => t && (t.o === '(' || t.o === '√' || t.pi || t.ans);
    const term = () => {
      let a = unary();
      for (;;) {
        if (isO('*') || isO('/')) {
          const op = tk[p++].o;
          const b = unary();
          if (op === '/' && b.v === 0) throw new Error('zero');
          a = { v: op === '*' ? a.v * b.v : a.v / b.v };
        } else if (startsValue(peek())) a = { v: a.v * unary().v };
        else return a;
      }
    };
    function expr() {
      let a = term();
      while (isO('+') || isO('-')) {
        const op = tk[p++].o;
        const b = term();
        if (b.pct) a = { v: a.v * (1 + (op === '+' ? b.raw : -b.raw) / 100) };
        else a = { v: op === '+' ? a.v + b.v : a.v - b.v };
      }
      return a;
    }
    const v = expr().v;
    while (isO(')')) p += 1; // лишние «)» в конце не мешают
    if (p < tk.length || Number.isNaN(v)) fail();
    if (!Number.isFinite(v)) throw new Error('big'); // 2^1024, 1e400
    return v;
  }

  /* ── 3. Русские слова → выражение: «пятьсот девяносто восемь на четыре» → 598×4, «598 на 4», «посчитай 15 процентов от
     2400», «две целых пять десятых умножить на три», «корень из 144», «два в квадрате», «полтора миллиона минус 300 тысяч».
     Не разобралось (есть незнакомые слова) — null: тогда спрашиваем модель (блок 7). ── */
  const W_NUM = {};
  const addNums = (list) => { for (const [v, ...ws] of list) for (const w of ws) W_NUM[w] = v; };
  addNums([[0, 'ноль', 'нуль', 'нуля'], [1, 'один', 'одна', 'одно', 'одного', 'одной', 'одну'], [2, 'два', 'две', 'двух'], [3, 'три', 'трех'],
    [4, 'четыре', 'четырех'], [5, 'пять', 'пяти'], [6, 'шесть', 'шести'], [7, 'семь', 'семи'], [8, 'восемь', 'восьми'], [9, 'девять', 'девяти'],
    [10, 'десять', 'десяти'], [11, 'одиннадцать', 'одиннадцати'], [12, 'двенадцать', 'двенадцати'], [13, 'тринадцать', 'тринадцати'],
    [14, 'четырнадцать', 'четырнадцати'], [15, 'пятнадцать', 'пятнадцати'], [16, 'шестнадцать', 'шестнадцати'], [17, 'семнадцать', 'семнадцати'],
    [18, 'восемнадцать', 'восемнадцати'], [19, 'девятнадцать', 'девятнадцати'], [20, 'двадцать', 'двадцати'], [30, 'тридцать', 'тридцати'],
    [40, 'сорок', 'сорока'], [50, 'пятьдесят', 'пятидесяти'], [60, 'шестьдесят', 'шестидесяти'], [70, 'семьдесят', 'семидесяти'],
    [80, 'восемьдесят', 'восьмидесяти'], [90, 'девяносто', 'девяноста'], [100, 'сто', 'ста'], [200, 'двести', 'двухсот'], [300, 'триста', 'трехсот'],
    [400, 'четыреста', 'четырехсот'], [500, 'пятьсот', 'пятисот'], [600, 'шестьсот', 'шестисот'], [700, 'семьсот', 'семисот'],
    [800, 'восемьсот', 'восьмисот'], [900, 'девятьсот', 'девятисот'], [1.5, 'полтора', 'полторы', 'полутора'], [0.5, 'половина', 'половину', 'пол'],
    [0.25, 'четверть']]);
  const W_SCALE = {};
  for (const w of ['тысяча', 'тысячи', 'тысяч', 'тысячу', 'тыс', 'тысячах']) W_SCALE[w] = 1e3;
  for (const w of ['миллион', 'миллиона', 'миллионов', 'млн']) W_SCALE[w] = 1e6;
  for (const w of ['миллиард', 'миллиарда', 'миллиардов', 'млрд']) W_SCALE[w] = 1e9;
  const W_DEN = { десятая: 10, десятых: 10, сотая: 100, сотых: 100, тысячная: 1000, тысячных: 1000 };
  const W_OP = { плюс: '+', прибавить: '+', прибавь: '+', сложить: '+', добавить: '+', добавь: '+', plus: '+',
    минус: '-', отнять: '-', отними: '-', вычесть: '-', вычти: '-', minus: '-',
    умножить: '×', умножь: '×', помножить: '×', умноженное: '×', умножено: '×', times: '×', на: '×',
    разделить: '÷', раздели: '÷', делить: '÷', поделить: '÷', подели: '÷', деленное: '÷', делённое: '÷', поделенное: '÷', делим: '÷',
    процент: '%', процента: '%', процентов: '%', от: '×' };
  const W_SKIP = new Set(['посчитай', 'посчитать', 'подсчитай', 'сосчитай', 'вычисли', 'вычислить', 'сколько', 'будет', 'равно', 'равняется',
    'получится', 'это', 'пожалуйста', 'а', 'ну', 'скажи', 'calculate', 'what', 'is', 'к', 'из', 'квадратный', 'calc']);
  // «Умножь 5 на 3», «раздели сто на четыре», «прибавь 5 к 10», «вычти 20 из 100», «сложи 2 и 3», «от ста отнять двадцать».
  const W_IMP = { умножь: ['на', '×'], помножь: ['на', '×'], раздели: ['на', '÷'], подели: ['на', '÷'], прибавь: ['к', '+', true],
    добавь: ['к', '+', true], сложи: ['и', '+'], вычти: ['из', '-', true], отними: ['от', '-', true] };
  const W_LEAD = new Set(['посчитай', 'посчитать', 'подсчитай', 'сосчитай', 'вычисли', 'вычислить', 'сколько', 'будет', 'пожалуйста', 'а', 'ну', 'скажи']);
  function imperative(ws) {
    while (ws.length && W_LEAD.has(ws[0])) ws = ws.slice(1);
    const side = (l) => { const t = l.join(' '); return /[a-zа-я]/.test(t) ? words(t) : /\d/.test(t) ? t : null; };
    if (Object.hasOwn(W_IMP, ws[0])) {
      const [link, op, swap] = W_IMP[ws[0]];
      const k = ws.indexOf(ws[0] === 'отними' && !ws.includes('от') ? 'из' : link, 2); // «вычти из ста двадцать» — k=1: кому что, неясно — к модели
      if (k < 2) return null;
      const A = side(ws.slice(1, k));
      const B = side(ws.slice(k + 1));
      if (!A || !B) return null;
      return swap ? `(${B}) ${op} (${A})` : `(${A}) ${op} (${B})`;
    }
    if (ws[0] === 'от') { // «от ста отнять двадцать»
      const k = ws.findIndex((w) => /^(отнять|отними|вычесть|вычти)$/.test(w));
      if (k < 2) return undefined;
      const A = side(ws.slice(1, k));
      const B = side(ws.slice(k + 1));
      return A && B ? `(${A}) - (${B})` : null;
    }
    return undefined; // не повелительная фраза — разбираем как обычно
  }
  function words(src) {
    // знаки препинания в конце слов («…на четыре.», «шесть, деленное на три») — не мешают; «2,5» не трогаем
    let s = String(src).toLowerCase().replace(/ё/g, 'е').replace(/[?!=;«»"]+/g, ' ').replace(/[.,]+(?=\s|$)/g, ' ').trim();
    if (!/[a-zа-я]/.test(s)) return null;
    // знаки и скобки — отдельными словами; «598на4» не бывает, а «10%» и «(2+3)» — бывают
    s = s.replace(/([+\-−–×*·÷/^()%√])/g, ' $1 ').replace(/(\d)\s+(?=\d{3}(?!\d))/g, '$1');
    const ws = s.split(/\s+/).filter(Boolean);
    const imp = imperative(ws);
    if (imp !== undefined) return imp;
    const out = [];
    // tot — тысячи и миллионы, cur — текущая сотня; после «запятая/целых» — intPart и дробь: нули — строкой frac
    // («два запятая ноль пять» = 2,05), остальное — числом cur («две целых двадцать пять» = 2,25)
    let tot = 0, cur = 0, has = false, intPart = null, frac = '';
    const digits = () => frac + (cur ? String(cur) : '');
    const decimal = () => intPart + Number(`0.${digits()}`);
    const flush = () => {
      if (!has) return;
      const v = intPart === null ? tot + cur : decimal();
      out.push(String(+v.toPrecision(15)));
      tot = 0; cur = 0; has = false; intPart = null; frac = '';
    };
    for (let i = 0; i < ws.length; i++) {
      const w = ws[i];
      const nx = ws[i + 1];
      if (/^\d+(?:[.,]\d+)?$/.test(w)) {
        if (intPart !== null && /^\d+$/.test(w) && !tot && !cur) { frac += w; has = true; continue; } // «2 запятая 05»
        if (has && cur) flush();
        cur += parseFloat(w.replace(',', '.')); has = true; continue;
      }
      if (Object.hasOwn(W_NUM, w)) {
        const v = W_NUM[w];
        if (intPart !== null && v === 0 && !tot && !cur) { frac += '0'; continue; }
        // «двадцать пять» — складываем; «пять пять» или «сто двести» — уже два числа: такого не бывает, считаем ошибкой
        if (has && cur && !((cur % 100 === 0 && v < 100 && v >= 1) || (cur % 10 === 0 && cur % 100 >= 20 && v < 10 && v >= 1))) return null;
        cur += v; has = true; continue;
      }
      if (Object.hasOwn(W_SCALE, w)) {
        // «Тысяча» без числа — одна, «ноль тысяч» — ноль. В «2 запятая 05 тысячи» множим целиком 2,05.
        const factor = intPart !== null ? decimal() : !has || Object.hasOwn(W_SCALE, ws[i - 1]) ? 1 : cur;
        tot += factor * W_SCALE[w];
        cur = 0; has = true; intPart = null; frac = ''; continue;
      }
      if (w === 'целых' || w === 'целая' || w === 'целое' || w === 'запятая' || w === 'точка') {
        if (!has || intPart !== null) return null;
        intPart = tot + cur; tot = 0; cur = 0; frac = ''; continue;
      }
      if (Object.hasOwn(W_DEN, w)) {
        if (!has) return null;
        const num = intPart === null ? tot + cur : Number(digits()); // «25 сотых» цифрами и «двадцать пять сотых»
        cur = (intPart ?? 0) + num / W_DEN[w];
        tot = 0; intPart = null; frac = ''; continue;
      }
      if (w === 'в' && /^(степени|степень)$/.test(nx || '')) { flush(); out.push('^'); i += 1; continue; }
      if (w === 'в' && /^квадрат/.test(nx || '')) { flush(); out.push('^2'); i += 1; continue; }
      if (w === 'в' && /^куб/.test(nx || '')) { flush(); out.push('^3'); i += 1; continue; }
      if (w === 'корень') { flush(); out.push('√'); continue; }
      if (w === 'скобка' || w === 'скобку') {
        const prev = ws[i - 1];
        if (/^откр/.test(nx || '') || /^откр/.test(prev || '')) { flush(); out.push('('); if (/^откр/.test(nx || '')) i += 1; continue; }
        if (/^закр/.test(nx || '') || /^закр/.test(prev || '')) { flush(); out.push(')'); if (/^закр/.test(nx || '')) i += 1; continue; }
        return null;
      }
      if (/^(открыть|открой|закрыть|закрой)$/.test(w) && /^скобк/.test(nx || '')) continue; // знак поставит «скобка»
      if (Object.hasOwn(W_OP, w)) {
        flush();
        out.push(W_OP[w]);
        if (/^(умнож|помнож|раздел|дел|подел|делен|делён)/.test(w) && nx === 'на') i += 1;
        continue;
      }
      if (Object.hasOwn(OPS, w)) { flush(); out.push(w); continue; }
      if (W_SKIP.has(w)) continue;
      return null; // незнакомое слово — это к модели
    }
    flush();
    const e = out.join(' ').replace(/\s+/g, ' ').trim();
    return /\d/.test(e) ? e : null;
  }

  globalThis.DarhanioCalcSchet = { evaluate, words };
})();
