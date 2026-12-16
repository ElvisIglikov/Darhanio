// kit/voice.js — один голосовой ввод для всех: диктовка в 🟢 Dictator или распознавание Chrome, выбор микрофона.
//
// Разделы: — (часть раздела выше по манифесту).
// Стили: — (своих разделов CSS нет).
// Опоры: D.ru, D.signal, D.t.
// Зовут: feat/mic.js ×2.
// Отдаёт D.voice: start, sources, busy, seq, builtin.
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
//   });                                             //   | 'replaced' | 'dictator' | 'track-error' | 'aborted' | 'timeout' | 'error';
//                                                   //   info — { error, why }
//   v.stop();                                       // дослушать последнее слово и закончить (onEnd 'stop')
//   D.voice.busy                                    // идёт ли сеанс распознавания
//   D.voice.seq                                     // номер: растёт при каждом start() и stop() — кто угодно
//                                                   //   трогал общий голос (калькулятор гасит свой ждущий повтор)
//   D.voice.builtin                                 // есть ли распознавание Chrome (источник 'builtin'), читается
//                                                   //   при каждом обращении: нет — калькулятор не ставит кнопку голоса
// Почему так:
//   - один голос вместо трёх (план распила Р2.12): микрофон поля (feat/mic.js, раздел 47б: Dictator или встроенная
//     диктовка), голос калькулятора (ext/calc.js, voice: распознавание Chrome) и микрофон записи (feat/rec.js, recMic).
//     Написан рядом по их образцу. Перешли поле (feat/mic.js) и калькулятор (ext/calc.js, Р3.10; кнопку голоса он
//     ставит по D.voice.builtin — шаг 7). Запись (feat/rec.js) держит свой getUserMedia: ей нужна звуковая
//     дорожка, а D.voice отдаёт текст.
//   - Dictator — по ссылке dictator://toggle, как feat/mic.js: Chrome спросит «Открыть Dictator?», Dictator сам начнёт или остановит диктовку и сам вставит текст.
//     При вставке action: 'start' только запускает запись. Сеанса у нас нет, onEnd('dictator') сразу, busy не меняется.
//   - распознавание Chrome (SpeechRecognition): звук уходит на серверы Google — так уже у калькулятора. Текст отдаём
//     целиком за сеанс, не кусками: потребитель просто ставит его в поле.
//   - отказ в доступе — словами (info.why), как recMicWhy в feat/rec.js: человек видит, где разрешить микрофон.
//   - один сеанс за раз: новый start() заканчивает прежний (onEnd 'replaced') — два распознавания делят один микрофон.
// Камни:
//   - mic — точный deviceId или функция его выбора. Пустой ответ функции завершает сеанс без системного старта,
//     'default' — системный вход без дорожки. Список сменился, пока ждём выбор или дорожку, — функция выбирает заново.
//     signal окна прерывает сеанс без дослушивания. Функция не нашла входа, а у микрофонов нет имён (доступ ещё не
//     выдан) — сначала getUserMedia({audio:true}): клик по микрофону — жест человека, Chrome спросит доступ; затем
//     выбор заново по именам, лишняя дорожка гасится. Отказ — 'denied' с подсказкой, где разрешить. Цена: при первом
//     разрешении запрос доступа на миг открывает системный вход — на Mac это может быть iPhone (Continuity); имён без
//     доступа нет, так что выбрать Mac до запроса нельзя.
//   - без разрешения enumerateDevices отдаёт микрофоны без имён и номеров: такой пункт — mic null (по умолчанию),
//     имя — «Микрофон N».
//   - stop() ждёт от Chrome последний результат и конец (onend); не пришёл за STOP_MS — 'timeout', не 'stop':
//     последний текст мог быть черновиком (final нет). abort от Chrome (не наш) — 'aborted' сразу, без ожидания onend.
//   - дорожку в start(track) проверили на Chrome 151 (TRACK_FROM): старше — дорожку не просим, 'track-error' с
//     error 'old-chrome' (старый распознаватель мог молча слушать системный вход; длина start у 151 тоже 0).
//   - две копии после автообновления: по D.signal сеанс прерывается (abort), onEnd('stop') старой копии.
//   - SpeechRecognition берём при каждом start(), не при загрузке: полигон подменяет его на время проверки.
// Проверка: tools/test/kit/golos/ (подменённый источник: старт, текст, стоп, отказ в доступе, смена источника,
//   Dictator, нет распознавания).
(() => {
  const D = globalThis.Darhanio;
  const { signal } = D;
  const STOP_MS = 1500; // ждать последний результат после stop()
  const TRACK_FROM = 151; // с какой версии Chrome дорожка в start(track) проверена (ревью)
  let cur = null; // идущий сеанс
  let seq = 0; // каждый start() и stop(), включая Dictator: отложенное у потребителя сверяет его (ревью круг 5)
  const Rec = () => globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition || null;
  const call = (fn, ...a) => {
    try { fn?.(...a); } catch (err) { console.error('Darhanio: D.voice', err); }
  };
  // Почему микрофона нет — словами (по образцу recMicWhy, feat/rec.js). Показ — строка подсказки калькулятора: одна
  // строка 11 px, в окне S 176 px на экране — каждая фраза короче её с запасом (ревью).
  function why(name, msg = '') {
    if (name === 'NotAllowedError' && /system/i.test(msg)) return D.t('Разрешите Chrome микрофон в macOS', 'Allow Chrome the mic in macOS');
    if (name === 'NotAllowedError' && /dismiss/i.test(msg)) return D.t('Запрос закрыт: нажмите ещё раз', 'Prompt closed: click again');
    if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'not-allowed' || name === 'service-not-allowed') return D.t('Запрещён: значок адреса → Разрешить', 'Blocked: icon by the address → Allow');
    if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'audio-capture') return D.t('Подключите микрофон', 'Connect a microphone');
    if (name === 'NotReadableError') return D.t('Микрофон занят другой программой', 'Microphone is busy in another app');
    if (name === 'no-speech') return D.t('Не расслышал', 'Didn’t catch that');
    if (name === 'unsupported') return D.t('Этот Chrome не распознаёт речь', 'Speech recognition unavailable');
    return D.t('Микрофон не включился', 'Microphone did not start');
  }
  const REASON = { 'not-allowed': 'denied', 'service-not-allowed': 'denied', 'audio-capture': 'nomic', 'no-speech': 'nospeech' };
  const GUM = { NotAllowedError: 'denied', SecurityError: 'denied', NotFoundError: 'nomic', OverconstrainedError: 'nomic' };

  // Доступ к микрофону ещё не выдан: устройства есть, но без имён.
  async function unnamed(md) {
    const ins = ((await md.enumerateDevices?.().catch(() => [])) || []).filter((d) => d.kind === 'audioinput');
    return ins.length > 0 && ins.every((d) => !d.label);
  }
  // Версия Chrome — по userAgentData (бренд Chromium есть у всех сборок на нём), без него — по строке агента.
  function trackOk() {
    const n = globalThis.navigator, b = n?.userAgentData?.brands?.find((x) => x.brand === 'Chromium');
    return +(b ? b.version : (n?.userAgent || '').match(/Chrome\/(\d+)/)?.[1] || 0) >= TRACK_FROM;
  }
  const kill = (st) => { for (const t of st?.getTracks?.() || st?.getAudioTracks?.() || []) t.stop(); };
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
    seq++;
    cur?.end('replaced');
    if (o.source === 'dictator') {
      dictator(o.action);
      queueMicrotask(() => call(o.onEnd, 'dictator'));
      return { stop() {}, source: 'dictator' };
    }
    const s = { o, r: null, track: null, probe: null, done: false, over: false, stopping: false, text: '', ac: new AbortController() };
    s.end = (reason, info) => {
      if (s.done) return;
      s.done = true;
      if (cur === s) cur = null;
      if (s.timer) clearTimeout(s.timer);
      s.ac.abort();
      if (s.r) { s.r.onresult = s.r.onerror = s.r.onend = null; if (!s.over) try { s.r.abort(); } catch (err) { console.warn('Darhanio: D.voice abort', err); } }
      s.track?.stop();
      kill(s.probe);
      call(o.onEnd, reason, info);
    };
    const handle = {
      source: 'builtin',
      stop() {
        if (s.done || s.stopping) return;
        seq++;
        s.stopping = true;
        if (!s.r) return s.end('stop');
        try { s.r.stop(); } catch (err) { return s.end('error', { error: err.name, why: why(err.name) }); }
        if (!s.done) s.timer = setTimeout(() => s.end('timeout'), STOP_MS);
      },
    };
    const R = Rec();
    if (!R) {
      queueMicrotask(() => s.end('unsupported', { error: 'unsupported', why: why('unsupported') }));
      return handle;
    }
    cur = s;
    const cancel = () => s.end('stop');
    signal.addEventListener('abort', cancel, { signal: s.ac.signal });
    o.signal?.addEventListener('abort', cancel, { signal: s.ac.signal });
    (async () => {
      if (signal.aborted || o.signal?.aborted) return cancel();
      const r = new R();
      let plain = !o.mic, mic = null, st = null; // plain — без дорожки, системный вход
      if (o.mic) {
        //
        // Список сменился, пока ждём выбор или дорожку (iPhone по Continuity сам появляется и пропадает), — выбираем
        // вход заново, а не обрываем; три смены подряд — 'nomic'. Точный deviceId от смены не зависит.
        const md = navigator.mediaDevices, choose = typeof o.mic === 'function';
        const moved = () => { s.moved = true; };
        md?.addEventListener?.('devicechange', moved, { signal: s.ac.signal });
        // Дорожка до передачи распознавателю — у сеанса (s.probe): любой выход, s.end или old-chrome, гасит её (ревью).
        const drop = () => { kill(st); st = s.probe = null; };
        for (let n = 0; ; n++) {
          s.moved = false;
          mic = choose ? await o.mic() : o.mic;
          if (s.done) return;
          // Список сменился, пока выбирали, — ответ мог прийти по старому списку (системный был USB, стал iPhone):
          // выбираем заново до любого старта, и до системного тоже (ревью).
          if (choose && s.moved) { if (n >= 2) return s.end('nomic'); continue; }
          if (!mic && choose && await unnamed(md)) {
            if (s.done) return; // отменили, пока читали список, — доступ не спрашиваем
            // Выдача доступа сама меняет список (появляются имена) — это не смена устройств.
            md.removeEventListener?.('devicechange', moved);
            st = await md.getUserMedia({ audio: true });
            if (s.done) return kill(st);
            s.probe = st; // закрыли, пока ждём список, — проба гаснет вместе с сеансом (s.end)
            mic = await o.mic();
            if (s.done) return;
            s.moved = false; // имена получены — дальше снова следим за сменой устройств
            md.addEventListener?.('devicechange', moved, { signal: s.ac.signal });
            if (!mic || mic === 'default' || st.getAudioTracks()[0]?.getSettings?.().deviceId !== mic) drop();
          }
          if (!mic) return s.end('nomic');
          if (mic === 'default') { plain = true; break; }
          if (!trackOk()) return s.end('track-error', { error: 'old-chrome' });
          st ||= await md.getUserMedia({ audio: { deviceId: { exact: mic } } }).catch((err) => { if (choose && s.moved && !s.done) return null; throw err; });
          if (s.done) return kill(st);
          s.probe = st;
          if (st && !(choose && s.moved)) break;
          drop();
          if (n >= 2) return s.end('nomic');
        }
        md?.removeEventListener?.('devicechange', moved);
      }
      if (!plain) {
        const audio = st.getAudioTracks(), track = audio[0];
        for (const t of st.getTracks?.() || audio) if (t !== track) t.stop();
        s.track = track;
        s.probe = null; // дорожка передана сеансу, гасит её s.track
        const id = track?.getSettings?.().deviceId;
        const lost = () => s.end('nomic', { error: 'audio-capture', why: why('audio-capture') });
        if (!track || (track.kind && track.kind !== 'audio') || (track.readyState && track.readyState !== 'live') || (id != null && id !== mic)) return lost();
        track.addEventListener?.('ended', lost, { signal: s.ac.signal });
      }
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
      r.onerror = (e) => {
        // Свой abort сперва снимает обработчики (s.end) — сюда приходит только abort Chrome: кончаем сразу, onend может
        // не прийти, а сеанс держал бы дорожку. Услышанное без final — черновик (ревью).
        if (e.error === 'aborted') return s.end('aborted', { error: 'aborted' });
        const rejected = s.track && !s.stopping && s.track.readyState !== 'ended' && e.error === 'audio-capture';
        s.end(rejected ? 'track-error' : REASON[e.error] || 'error', { error: e.error, why: why(e.error) });
      };
      r.onend = () => {
        s.over = true; // распознавание кончилось само — abort не нужен
        s.end(s.stopping ? 'stop' : 'end');
      };
      if (plain) return r.start();
      // у start в Chrome 151 длина 0. Отказ от дорожки определяем по самому вызову.
      try { r.start(s.track); } catch (err) {
        if (GUM[err?.name] === 'denied' || err?.name === 'AbortError' || s.stopping || s.track.readyState === 'ended') throw err;
        s.end('track-error', { error: err?.name, why: why(err?.name) });
      }
    })().catch((err) => s.end(GUM[err?.name] || 'error', { error: err?.name || 'error', why: why(err?.name, err?.message) }));
    return handle;
  }
  D.voice = {
    start, sources,
    get busy() { return !!cur; },
    get seq() { return seq; },
    get builtin() { return !!Rec(); }, // есть ли распознавание Chrome — кнопка голоса калькулятора (шаг 7)
  };
})();
