// kit/voice.js — один голосовой ввод для всех: диктовка в 🟢 Dictator или распознавание Chrome, выбор микрофона.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.ru, D.signal, D.t.
// Зовут: feat/mic.js ×3.
// Отдаёт D.voice: start, sources, busy.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Образец вызова:
//   const list = await D.voice.sources();
//   // → [{ id: 'dictator', source: 'dictator', label: 'Dictator', mic: null },
//   //    { id: 'builtin:<deviceId>', source: 'builtin', label: 'MacBook Pro Microphone', mic: '<deviceId>', default: false }, …]
//   const v = D.voice.start({
//     ...list[1],                                   // или source: 'builtin' | 'dictator', mic: '<deviceId>' | null
//     lang: 'ru-RU',                                // по умолчанию — язык интерфейса (D.ru)
//     continuous: false,                            // true — слушать до stop(), false — одна фраза (как калькулятор)
//     onText: (text, final) => { inp.value = text; },   // весь текст сеанса; final — фраза закончена
//     onEnd: (reason, info) => {},                  // 'stop' | 'end' | 'denied' | 'nomic' | 'nospeech' | 'unsupported'
//   });                                             //   | 'replaced' | 'dictator' | 'error'; info — { error, why }
//   v.stop();                                       // дослушать последнее слово и закончить (onEnd 'stop')
//   D.voice.busy                                    // идёт ли сеанс распознавания
// Почему так:
//   - один голос вместо трёх (план распила Р2.12): микрофон поля (feat/mic.js, раздел 47б: Dictator или встроенная
//     диктовка), голос калькулятора (ext/calc.js, voice: распознавание Chrome) и микрофон записи (feat/rec.js, recMic).
//     Написан рядом по их образцу и пока без потребителей: поле и запись переводит Р3.12б, калькулятор — Р3.10.
//   - Dictator — по ссылке dictator://toggle, как feat/mic.js: Chrome спросит «Открыть Dictator?», Dictator сам начнёт или остановит диктовку и сам вставит текст.
//     При вставке action: 'start' только запускает запись. Сеанса у нас нет, onEnd('dictator') сразу, busy не меняется.
//   - распознавание Chrome (SpeechRecognition): звук уходит на серверы Google — так уже у калькулятора. Текст отдаём
//     целиком за сеанс, не кусками: потребитель просто ставит его в поле.
//   - отказ в доступе — словами (info.why), как recMicWhy в feat/rec.js: человек видит, где разрешить микрофон.
//   - один сеанс за раз: новый start() заканчивает прежний (onEnd 'replaced') — два распознавания делят один микрофон.
// Камни:
//   - микрофон по выбору (mic): getUserMedia с deviceId и start(дорожка) — дорожку в start() Chrome принимает с
//     версии 2025 года; старый Chrome её молча не замечает и слушает системный микрофон по умолчанию.
//   - без разрешения enumerateDevices отдаёт микрофоны без имён и номеров: такой пункт — mic null (по умолчанию),
//     имя — «Микрофон N».
//   - stop() ждёт от Chrome последний результат и конец (onend); не пришёл за STOP_MS — заканчиваем сами.
//   - две копии после автообновления: по D.signal сеанс прерывается (abort), onEnd('stop') старой копии.
//   - SpeechRecognition берём при каждом start(), не при загрузке: полигон подменяет его на время проверки.
// Проверка: tools/test/kit/golos/ (подменённый источник: старт, текст, стоп, отказ в доступе, смена источника,
//   Dictator, нет распознавания).
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;
  const STOP_MS = 1500; // ждать последний результат после stop()
  let cur = null; // идущий сеанс
  const Rec = () => globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition || null;
  const call = (fn, ...a) => {
    try { fn?.(...a); } catch (err) { console.error('Darhanio: D.voice', err); }
  };
  // Почему микрофона нет — словами (по образцу recMicWhy, feat/rec.js).
  function why(name, msg = '') {
    if (name === 'NotAllowedError' && /system/i.test(msg)) return D.t('macOS не даёт Chrome микрофон: Системные настройки → Конфиденциальность и безопасность → Микрофон', 'macOS blocks the microphone for Chrome: System Settings → Privacy & Security → Microphone');
    if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'not-allowed' || name === 'service-not-allowed') return D.t('микрофон для claude.ai запрещён — значок слева от адреса → Микрофон → Разрешить', 'microphone is blocked for claude.ai — icon left of the address → Microphone → Allow');
    if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'audio-capture') return D.t('микрофон не найден — подключите его', 'microphone not found — connect it');
    if (name === 'NotReadableError') return D.t('микрофон не отвечает — его держит другая программа', 'microphone is busy in another app');
    if (name === 'no-speech') return D.t('не расслышал', 'didn’t catch that');
    if (name === 'unsupported') return D.t('этот Chrome не распознаёт речь', 'speech recognition is not available');
    return D.t('микрофон не включился', 'microphone did not start');
  }
  const REASON = { 'not-allowed': 'denied', 'service-not-allowed': 'denied', 'audio-capture': 'nomic', 'no-speech': 'nospeech' };
  const GUM = { NotAllowedError: 'denied', SecurityError: 'denied', NotFoundError: 'nomic', OverconstrainedError: 'nomic' };

  async function sources() {
    const out = [{ id: 'dictator', source: 'dictator', label: 'Dictator', mic: null }];
    if (!Rec()) return out;
    let devs = [];
    try { devs = (await navigator.mediaDevices?.enumerateDevices?.()) || []; } catch (err) { console.warn('Darhanio: D.voice.sources', err); }
    const mics = devs.filter((d) => d.kind === 'audioinput');
    if (!mics.length) out.push({ id: 'builtin', source: 'builtin', label: D.t('Встроенная диктовка', 'Built-in dictation'), mic: null, default: true });
    mics.forEach((d, i) => {
      const mic = d.deviceId && d.deviceId !== 'default' ? d.deviceId : null;
      out.push({ id: mic ? `builtin:${mic}` : 'builtin', source: 'builtin', label: d.label || D.t(`Микрофон ${i + 1}`, `Microphone ${i + 1}`), mic, default: !mic });
    });
    return out;
  }
  function dictator(action) {
    const a = document.createElement('a');
    //
    // start не остановит идущую запись. Ручное нажатие по-прежнему переключает её.
    a.href = action === 'start' ? 'dictator://start' : 'dictator://toggle';
    a.click();
  }
  function start(o = {}) {
    cur?.end('replaced');
    if (o.source === 'dictator') {
      dictator(o.action);
      queueMicrotask(() => call(o.onEnd, 'dictator'));
      return { stop() {}, source: 'dictator' };
    }
    const s = { o, r: null, track: null, done: false, over: false, stopping: false, err: null, text: '', ac: new AbortController() };
    s.end = (reason, info) => {
      if (s.done) return;
      s.done = true;
      if (cur === s) cur = null;
      s.ac.abort();
      if (s.r) { s.r.onresult = s.r.onerror = s.r.onend = null; if (!s.over) try { s.r.abort(); } catch (err) { console.warn('Darhanio: D.voice abort', err); } }
      s.track?.stop();
      call(o.onEnd, reason, info);
    };
    const handle = {
      source: 'builtin',
      stop() {
        if (s.done || s.stopping) return;
        s.stopping = true;
        if (!s.r) return s.end('stop');
        try { s.r.stop(); } catch (err) { return s.end('stop'); }
        setTimeout(() => s.end('stop'), STOP_MS);
      },
    };
    const R = Rec();
    if (!R) {
      queueMicrotask(() => s.end('unsupported', { error: 'unsupported', why: why('unsupported') }));
      return handle;
    }
    cur = s;
    signal.addEventListener('abort', () => s.end('stop'), { signal: s.ac.signal });
    (async () => {
      if (o.mic) {
        try {
          const st = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: o.mic } } });
          s.track = st.getAudioTracks()[0] || null;
        } catch (err) {
          return s.end(GUM[err?.name] || 'error', { error: err?.name || 'error', why: why(err?.name, err?.message) });
        }
        if (s.done || s.stopping) { s.track?.stop(); return s.end('stop'); }
      }
      const r = new R();
      s.r = r;
      r.lang = o.lang || (D.ru() ? 'ru-RU' : 'en-US');
      r.interimResults = true;
      r.continuous = !!o.continuous;
      r.maxAlternatives = 1;
      r.onresult = (e) => {
        let fin = '', mid = '';
        for (const x of e.results) if (x.isFinal) fin += x[0].transcript; else mid += x[0].transcript;
        const text = (fin + mid).replace(/\s+/g, ' ').trim();
        if (text === s.text && mid) return;
        s.text = text;
        call(o.onText, text, !mid);
      };
      r.onerror = (e) => { if (e.error !== 'aborted') s.err = e.error; };
      r.onend = () => {
        s.over = true; // распознавание кончилось само — abort не нужен
        if (s.err) s.end(REASON[s.err] || 'error', { error: s.err, why: why(s.err) });
        else s.end(s.stopping ? 'stop' : 'end');
      };
      try { if (s.track) r.start(s.track); else r.start(); } catch (err) {
        s.end('error', { error: err?.name || 'error', why: why(err?.name, err?.message) });
      }
    })();
    return handle;
  }
  D.voice = {
    start, sources,
    get busy() { return !!cur; },
  };
})();
