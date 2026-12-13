// feat/rec.js — запись экрана.
// Пила (tools/pila) из content.js: «47. Запись экрана — кнопка правее «⌄»».
//
// Разделы: 47. Запись экрана — кнопка правее «⌄».
// Стили: css/46-rec.css.
// Опоры: D.html, D.menu, D.ru, D.sidePane, D.signal, D.t, D.unit, kit/toast.js (D.ui.toast).
// Зовут: feat/viewer-8.js ×1.
// Отдаёт D.rec: fmtMB, recButton.
// (Разделы, Стили, Опоры, Зовут, Отдаёт — tools/karta-papok.js --shapki; ниже — руками.)
// Почему так:
//   - меню правой кнопки — движок D.menu (kit/menu.js, Р3.12б): настройки сжатия — строки с подменю и значением
//     справа, выбор закрывает меню (как у всех наших меню); во время записи — «Остановить и вставить», «Отменить запись».
//   - кнопка записи скрыта (REC_SHOWN = false): меню видно только во время записи.
// Камни:
//   - микрофон записи — свой getUserMedia (recMic): D.voice отдаёт текст, а не звуковую дорожку.
//   - класс .eo-rec-menu не ставим: max-height с overflow обрезал бы подменю.
// Проверка: tools/test/zones/zapis/.
(() => {
  const D = globalThis.Darhanio;
  const { html, sidePane, signal } = D;

  /* ───────────── 47. Запись экрана — кнопка правее «⌄» ─────────────
     05.12: «примерно как все остальные размером… типа запись видео… главное, не нарушай правила антропика и хрома».
     06.12 02:04: «из браузера надо вызывать… чтоб не нарушать правила Google магазина и чтобы это у людей
     работало… надо сжать этот файл… нейронки передать». Пишет само расширение: getDisplayMedia + MediaRecorder прямо
     здесь, по нажатию — новых прав не нужно, Chrome каждый раз сам спрашивает, что записывать. Сжатие — размер, кадры
     в секунду и потолок битрейта при записи (правая кнопка — меню, localStorage darhanio.rec). Стоп — та же кнопка или
     «Закрыть доступ» в полосе Chrome: ролик встаёт вложением в поле ввода (поля нет — в Загрузки); отправляет человек.
     старая кнопка вела в 🟢 Dictator, а он команды записи экрана не знает (dictator:// — только start|stop|
     pause|toggle) — открывался и молчал. Пути через Dictator нет, пока в нём нет такой команды; пишет само расширение.
     значок — глиф шрифта значков claude.ai (как у «⌄» и «Тем»), кнопка — копия «+» с её подложкой. */
  const REC_ICON = ''; // камера
  const REC_STOP_ICON = ''; // квадрат в кружке — идёт запись
  const REC_KEY = 'darhanio.rec';
  const REC_SETS = {
    get h() { return [D.t('Размер', 'Size'), [[540, '540p'], [720, '720p'], [1080, '1080p'], [0, D.t('Как есть', 'Original')]]]; },
    get fps() { return [D.t('Кадров в секунду', 'Frames per second'), [[5, '5'], [10, '10'], [15, '15'], [30, '30']]]; },
    get kbps() { return [D.t('Качество', 'Quality'), [[500, D.t('0,5 Мбит/с', '0.5 Mbps')], [1000, D.t('1 Мбит/с', '1 Mbps')], [2500, D.t('2,5 Мбит/с', '2.5 Mbps')], [5000, D.t('5 Мбит/с', '5 Mbps')]]]; },
    get mic() { return [D.t('Звук', 'Sound'), [[1, D.t('Микрофон + звук экрана', 'Mic + screen audio')], [0, D.t('Только звук экрана', 'Screen audio only')]]]; },
  };
  const REC_TITLE = () => D.t('Записать экран (правая кнопка — настройки)', 'Record screen (right-click for settings)');
  function recOpts() {
    const o = { h: 720, fps: 10, kbps: 1000, mic: 1 };
    let s = null;
    try { s = JSON.parse(localStorage.getItem(REC_KEY)); } catch {}
    for (const k of Object.keys(o)) if (REC_SETS[k][1].some(([v]) => v === s?.[k])) o[k] = s[k];
    return o;
  }
  const recLen = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  let rec = null;
  let recNow = null; // идёт запись: { stream, mr, chunks, t0, timer, ac, keep }
  let recAsking = false; // открыто окно выбора Chrome
  function recView() {
    if (!rec) return;
    const on = !!recNow;
    const icon = rec.querySelector('[data-cds="Icon"]');
    if (icon && icon.textContent !== (on ? REC_STOP_ICON : REC_ICON)) icon.textContent = on ? REC_STOP_ICON : REC_ICON;
    rec.toggleAttribute('data-rec', on);
    rec.setAttribute('aria-pressed', String(on));
    if (recAsking) rec.setAttribute('aria-busy', 'true'); else rec.removeAttribute('aria-busy');
    const t = on ? recLen(Date.now() - recNow.t0) : '';
    if (on) rec.dataset.t = t; else delete rec.dataset.t;
    rec.title = on ? D.t(`Остановить запись (${t}, ${recNow.sound[0]})`, `Stop recording (${t}, ${recNow.sound[1]})`) : REC_TITLE();
  }
  // Служебные имена ошибок — человеческими словами (Chrome отдаёт только имя). Причины (REC_ERR, recMicWhy) — парой
  // [ru, en]: их вставляют внутрь пары D.t, строка D.t дала бы обоим вариантам язык момента (r21-hvosty4).
  const REC_ERR = {
    NotReadableError: ['экран сейчас недоступен для записи', 'the screen can’t be recorded right now'],
    NotFoundError: ['нечего записывать — Chrome не нашёл экран или окно', 'nothing to record — Chrome found no screen or window'],
    NotSupportedError: ['Chrome не умеет записывать видео в этом окне', 'Chrome can’t record video in this window'],
    OverconstrainedError: ['не подошёл размер или частота кадров — выберите другие правой кнопкой', 'size or frame rate not supported — right-click to pick others'],
    InvalidStateError: ['нажмите кнопку записи ещё раз', 'press the record button again'],
  };
  const REC_ELSE = ['что-то пошло не так, попробуйте ещё раз', 'something went wrong, try again'];
  function recFail(err) {
    if (signal.aborted) return;
    const m = String(err?.message || '');
    if (/system/i.test(m)) recNote(D.t('Экран и окна программ Chrome записать не может: macOS не дала ему права. Системные настройки → Конфиденциальность и безопасность → Запись экрана и системного звука → включите Google Chrome и перезапустите его. Вкладку можно записать и без этого', 'Chrome can’t record the screen or app windows: macOS hasn’t given it permission. System Settings → Privacy & Security → Screen & System Audio Recording → turn on Google Chrome and restart it. A tab can be recorded without this'), 'err', 15000);
    else if (/permissions? policy/i.test(m)) D.ui.toast(D.t('claude.ai запретил запись экрана на этой странице', 'claude.ai blocks screen recording on this page'), 6000);
    else if (err?.name === 'NotAllowedError' || err?.name === 'AbortError') return; // «Отмена» в окне выбора Chrome — молча
    else { const w = REC_ERR[err?.name] || REC_ELSE; D.ui.toast(D.t(`Запись не началась: ${w[0]}`, `Recording didn’t start: ${w[1]}`), 6000); }
  }
  /* Плашка под кнопкой записи: 'err' — крупно красным
     (звука не будет и почему), 'info' — подсказка (Chrome сейчас спросит микрофон). ms = 0 — висит до ✕ или до конца записи. */
  function recNote(text, kind = 'err', ms = 0) {
    document.querySelector('.eo-rec-note')?.remove();
    if (signal.aborted) return null;
    const n = document.createElement('div');
    n.className = `eo-rec-note eo-rec-note-${kind}`;
    n.setAttribute('role', kind === 'err' ? 'alert' : 'status');
    const t = document.createElement('div');
    t.className = 'eo-rec-note-text';
    t.textContent = text;
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'eo-rec-note-x';
    x.setAttribute('aria-label', D.t('Закрыть', 'Close'));
    x.textContent = '✕';
    x.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); n.remove(); });
    n.append(t, x);
    document.body.append(n);
    const b = rec?.getBoundingClientRect();
    const r = n.getBoundingClientRect();
    if (b?.width) {
      n.style.left = `${Math.max(8, Math.min(b.left - 16, innerWidth - r.width - 8))}px`;
      n.style.top = `${b.bottom + 8}px`;
    } else n.style.translate = '-50% 0'; // кнопка скрыта — центр плашки на середине окна
    n.animate([{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 160, easing: 'ease-out' });
    if (ms) setTimeout(() => n.remove(), ms);
    return n;
  }
  // размер — всегда в МБ,
  // как в Finder (1 МБ = 10⁶ байт), десятые через запятую; меньше 0,1 — «0,1 МБ», от 100 — целыми.
  function fmtMB(bytes, ru = D.ru()) { // ru — язык варианта пары D.t, где размер стоит (r21-hvosty3)
    const mb = Math.max(0.1, (bytes || 0) / 1e6);
    const n = mb >= 100 ? String(Math.round(mb)) : (Math.round(mb * 10) / 10).toFixed(1);
    return D.unit(ru ? n.replace('.', ',') : n, ru ? 'МБ' : 'MB');
  }
  // Почему микрофона нет — словами (getUserMedia отдаёт только имя и короткое сообщение).
  function recMicWhy(err) {
    const m = String(err?.message || '');
    if (err?.name === 'NotAllowedError' && /system/i.test(m)) return ['macOS не даёт Chrome микрофон: Системные настройки → Конфиденциальность и безопасность → Микрофон → включите Google Chrome', 'macOS blocks the microphone for Chrome: System Settings → Privacy & Security → Microphone → turn on Google Chrome'];
    if (err?.name === 'NotAllowedError' && /dismiss/i.test(m)) return ['вопрос Chrome о микрофоне закрыт без ответа — в следующий раз нажмите «Разрешить»', 'Chrome’s microphone prompt was dismissed — next time click “Allow”'];
    if (/permissions? policy/i.test(m)) return ['claude.ai запретил микрофон на этой странице', 'claude.ai blocks the microphone on this page'];
    if (err?.name === 'NotAllowedError' || err?.name === 'SecurityError') return ['микрофон для claude.ai запрещён — значок слева от адреса → Микрофон → Разрешить, потом запишите снова', 'microphone is blocked for claude.ai — icon left of the address → Microphone → Allow, then record again'];
    if (err?.name === 'NotFoundError' || err?.name === 'OverconstrainedError') return ['микрофон не найден — подключите его (Системные настройки → Звук → Вход)', 'no microphone found — connect one (System Settings → Sound → Input)'];
    if (err?.name === 'NotReadableError' || err?.name === 'AbortError') return ['микрофон не отвечает — другая программа держит его только для себя', 'microphone not responding — another app is using it exclusively'];
    return ['микрофон не включился', 'microphone did not start'];
  }
  /* Микрофон — параллельно с другими программами (на macOS вход общий: 🟢 Dictator пишет через AVAudioEngine без
     монопольного захвата, Chrome берёт тот же микрофон рядом). autoGainControl выключен: иначе Chrome сам крутит
     громкость входа в системе — и диктовке тоже. Спросить разрешение — подсказка заранее, что и зачем. */
  async function recMic() {
    if (!navigator.mediaDevices?.getUserMedia) return { why: ['этот Chrome не даёт странице микрофон', 'this Chrome doesn’t give pages a microphone'] };
    let st = '';
    try { st = (await navigator.permissions.query({ name: 'microphone' })).state; } catch {}
    if (st === 'denied') return { why: recMicWhy({ name: 'NotAllowedError' }) };
    const hint = st === 'granted' ? null
      : recNote(D.t('Chrome спрашивает доступ к микрофону — нажмите «Разрешить», чтобы в ролике был ваш голос. Запись начнётся сразу после ответа', 'Chrome is asking for microphone access — click “Allow” to record your voice. Recording starts right after you answer'), 'info');
    try {
      return { s: await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false } }) };
    } catch (err) {
      return { why: recMicWhy(err) };
    } finally { hint?.remove(); }
  }
  // Звуки (микрофон, звук экрана или вкладки) — в одну дорожку через AudioContext: у MediaRecorder дорожка звука одна.
  async function recMix(tracks) {
    if (!tracks.length) return null;
    try {
      const ctx = new AudioContext();
      const dst = ctx.createMediaStreamDestination();
      for (const t of tracks) ctx.createMediaStreamSource(new MediaStream([t])).connect(dst);
      await Promise.race([ctx.resume(), new Promise((ok) => setTimeout(ok, 800))]).catch(() => {});
      if (ctx.state === 'running') return { ctx, track: dst.stream.getAudioTracks()[0] };
      ctx.close().catch(() => {});
    } catch {}
    return { ctx: null, track: tracks[0], lost: tracks.length > 1 }; // смешать не вышло — первая дорожка (микрофон) как есть
  }
  /* Размер ролика — наверняка: applyConstraints Chrome выполняет не всегда — getSettings уже показывает новый
     размер, а MediaRecorder пишет старый. Поэтому кадры идут через MediaStreamTrackProcessor и каждый кадр рисуется
     заново (OffscreenCanvas → VideoFrame) в один размер на всю запись: он ставится по первому кадру (выбранная высота,
     не выше источника, стороны чётные — для H.264). Окно поменяло размер посреди записи — кадр вписывается в тот же
     размер с полями: смена размера посреди mp4/H.264 даёт битый ролик («codec description… change in the encoding
     resolution»). Размер кадра — по точкам (visibleRect), не displayHeight: после «мягкого» applyConstraints
     displayHeight уже 540, а точек по-прежнему 1000. Частота — там же потолком: кадр раньше срока пропускаем
     (у «мягкого» источника frameRate тоже может не сработать). Сбой кадра — кадр пропускаем; цепочка оборвалась —
     onBreak (запись останавливаем, записанное вставляем, говорим словами). Нет этих API — остаётся applyConstraints. */
  function recScale(tr, o, onBreak) {
    if (typeof MediaStreamTrackProcessor !== 'function' || typeof MediaStreamTrackGenerator !== 'function') return null;
    const gen = new MediaStreamTrackGenerator({ kind: 'video' });
    const cv = new OffscreenCanvas(2, 2);
    const g = cv.getContext('2d', { alpha: false });
    const per = 1e6 / o.fps, tol = Math.min(per / 4, 8000); // мкс
    let W = 0, H = 0, next = null;
    const fit = new TransformStream({
      transform(f, out) {
        try {
          const ts = f.timestamp;
          if (next !== null && ts < next - tol) return;
          const v = f.visibleRect;
          const sw = v?.width || f.codedWidth, sh = v?.height || f.codedHeight;
          if (!sw || !sh) return;
          if (!W) {
            H = Math.max(2, Math.floor(Math.min(o.h || sh, sh) / 2) * 2);
            W = Math.max(2, Math.round(sw * H / sh / 2) * 2);
            cv.width = W; cv.height = H;
            g.imageSmoothingQuality = 'high';
            g.fillStyle = '#000';
          }
          const k = Math.min(W / sw, H / sh), dw = Math.round(sw * k), dh = Math.round(sh * k);
          if (dw !== W || dh !== H) g.fillRect(0, 0, W, H);
          g.drawImage(f, (W - dw) >> 1, (H - dh) >> 1, dw, dh);
          out.enqueue(new VideoFrame(cv, { timestamp: ts }));
          next = Math.max((next ?? ts) + per, ts + per / 2);
        } catch {} finally { f.close(); }
      },
    });
    new MediaStreamTrackProcessor({ track: tr }).readable.pipeThrough(fit).pipeTo(gen.writable).catch(onBreak);
    return gen;
  }
  async function recStart() {
    if (recNow || recAsking) return;
    const o = recOpts();
    let stream;
    document.querySelector('.eo-rec-note')?.remove();
    /* getDisplayMedia — первым делом: Chrome требует свежего нажатия.: окно выбора открывается на «Весь экран»
       (displaySurface: 'monitor'), в нём же — «Окно» (любая программа) и «Вкладка Chrome»; preferCurrentTab не ставим —
       он сводит выбор к одной этой вкладке. audio: true — галочка «Звук вкладки / системы» в том же окне. */
    const ask = navigator.mediaDevices.getDisplayMedia({
      video: { displaySurface: 'monitor', frameRate: { ideal: o.fps, max: o.fps } },
      audio: { suppressLocalAudioPlayback: false },
      selfBrowserSurface: 'include', surfaceSwitching: 'include', systemAudio: 'include', monitorTypeSurfaces: 'include',
    });
    recAsking = true;
    recView();
    try { stream = await ask; } catch (err) { recAsking = false; recView(); recFail(err); return; }
    // Голос — с микрофона, рядом с экраном; запись начинается после ответа о микрофоне — дорожку звука
    // MediaRecorder добавить потом не даёт.
    const mic = o.mic ? await recMic() : { why: null };
    recAsking = false;
    const stopAll = () => { stream.getTracks().forEach((t) => t.stop()); mic.s?.getTracks().forEach((t) => t.stop()); };
    if (signal.aborted) { stopAll(); return; }
    if (stream.getVideoTracks()[0]?.readyState !== 'live') { stopAll(); recView(); return; } // пока спрашивали микрофон — «Закрыть доступ»
    let mix = null;
    try {
      const tr = stream.getVideoTracks()[0];
      const n = tr.getSettings();
      // Размер — по родным пропорциям (с width.max + height.max Chrome отдаёт 16:9 вместо 16:10); стороны чётные — для H.264.
      // Размер у источника ставим, только когда перерисовки (recScale) нет: с width/height Chrome при смене размера
      // окна посреди записи обрезает кадр под старые пропорции (crop-and-scale) — края картинки пропадали
      // (r4-1c, 540p). С перерисовкой размер держит она, вписывая новый кадр с полями.
      const scales = typeof MediaStreamTrackProcessor === 'function' && typeof MediaStreamTrackGenerator === 'function';
      const k = o.h && n.height ? Math.min(1, o.h / n.height) : 1;
      if (scales) await tr.applyConstraints({ frameRate: o.fps }).catch(() => {});
      else if (n.width && n.height) await tr.applyConstraints({ width: Math.round(n.width * k / 2) * 2, height: Math.round(n.height * k / 2) * 2, frameRate: o.fps });
      // Звук: микрофон и звук экрана/вкладки (если в окне Chrome отмечен) — одной дорожкой.
      const sys = stream.getAudioTracks().filter((t) => t.readyState === 'live');
      const micTr = mic.s?.getAudioTracks().filter((t) => t.readyState === 'live') || [];
      mix = await recMix([...micTr, ...sys]);
      // Что пишется и почему без голоса — парой [ru, en], как причины выше: их вставляют внутрь пары D.t.
      const voice = micTr.length && mix ? (mix.lost ? ['микрофон', 'mic'] : sys.length ? ['микрофон + звук экрана', 'mic + screen audio'] : ['микрофон', 'mic']) : null;
      const sound = voice || (mix && sys.length ? ['звук экрана', 'screen audio'] : null);
      // Звука не будет или будет без голоса — крупно красным, почему; висит всю запись.
      const why = mix?.lost ? ['микрофон и звук экрана не смешались', 'mic and screen audio didn’t mix'] : mic.why;
      if (!sound) recNote(D.t(`Ролик пишется БЕЗ ЗВУКА: ${why?.[0] || 'микрофон выключен (правая кнопка по камере → Звук)'}${sys.length ? '' : '. Звук экрана или вкладки — галочкой «Звук» в окне выбора Chrome'}`, `Recording WITHOUT SOUND: ${why?.[1] || 'mic is off (right-click the camera → Sound)'}${sys.length ? '' : '. For screen or tab audio, check “Share audio” in Chrome’s picker'}`), 'err');
      else if (o.mic && !micTr.length || mix?.lost) recNote(D.t(`Голос не пишется: ${why?.[0]}. В ролике — только ${sound[0]}`, `Voice isn’t recorded: ${why?.[1]}. The video has only ${sound[1]}`), 'err');
      const au = mix ? [mix.track] : [];
      const mime = (au.length
        ? ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,opus', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus']
        : ['video/mp4;codecs=avc1.42E01E', 'video/webm;codecs=vp9', 'video/webm']).find((t) => MediaRecorder.isTypeSupported(t));
      if (!mime) throw new DOMException('нет формата видео', 'NotSupportedError');
      const gen = recScale(tr, o, (err) => {
        const r = recNow;
        if (!r || r.gen !== gen || r.stopping) return; // обычный стоп сам рвёт цепочку
        r.broke = REC_ERR[err?.name] || ['кадры перестали идти', 'frames stopped coming'];
        recStop(true);
      });
      const mr = new MediaRecorder(new MediaStream([gen || tr, ...au]), { mimeType: mime, videoBitsPerSecond: o.kbps * 1000, ...(au.length ? { audioBitsPerSecond: 96000 } : {}) });
      const r = { stream, mic: mic.s, mix, sound: sound || ['без звука', 'no sound'], silent: !sound, gen, mr, mime, chunks: [], t0: Date.now(), ac: new AbortController(), keep: true };
      mr.ondataavailable = (e) => { if (e.data.size) r.chunks.push(e.data); };
      mr.onstop = () => recDone(r);
      mr.onerror = (e) => { r.keep = false; const w = REC_ERR[e.error?.name] || REC_ELSE; D.ui.toast(D.t(`Запись оборвалась: ${w[0]}`, `Recording stopped: ${w[1]}`), 6000); };
      tr.addEventListener('ended', () => recStop(true)); // «Закрыть доступ» в полосе Chrome
      // Перезагрузка вкладки оборвёт запись — Chrome переспросит «Покинуть сайт?».
      addEventListener('beforeunload', (e) => { e.preventDefault(); e.returnValue = ''; }, { signal: r.ac.signal });
      mr.start(1000);
      r.timer = setInterval(recView, 1000);
      recNow = r;
      // Что пишется — для проверки и подсказки: экран/окно/вкладка и звук.
      rec.dataset.surface = n.displaySurface || '';
      rec.dataset.sound = D.t(...r.sound);
      /* Выбрана вкладка — подсказать, откуда берутся экран и окна (на Маке человека у Chrome нет права «Запись
         экрана» — тогда окно выбора Chrome даёт только вкладки). Красное «без звука» важнее — его не перекрываем. */
      if (n.displaySurface === 'browser' && !document.querySelector('.eo-rec-note')) {
        recNote(D.t('Пишется вкладка. Нужен весь экран или окно другой программы, а в окне выбора их не было? macOS не дала Chrome права: Системные настройки → Конфиденциальность и безопасность → Запись экрана и системного звука → включите Google Chrome и перезапустите его', 'Recording a tab. Need the whole screen or another app’s window, but the picker didn’t show them? macOS hasn’t given Chrome permission: System Settings → Privacy & Security → Screen & System Audio Recording → turn on Google Chrome and restart it'), 'info', 12000);
      }
    } catch (err) {
      stopAll();
      mix?.ctx?.close().catch(() => {});
      document.querySelector('.eo-rec-note')?.remove();
      recFail(err);
    }
    recView();
    recButton();
  }
  function recStop(keep) {
    const r = recNow;
    if (!r || r.stopping) return;
    r.stopping = true;
    if (!keep) r.keep = false;
    if (r.mr.state !== 'inactive') r.mr.stop(); else recDone(r);
  }
  function recDone(r) {
    if (r.done) return;
    r.done = true;
    clearInterval(r.timer);
    r.ac.abort();
    r.stream.getTracks().forEach((t) => t.stop());
    r.mic?.getTracks().forEach((t) => t.stop());
    r.mix?.ctx?.close().catch(() => {});
    r.gen?.stop();
    document.querySelector('.eo-rec-note')?.remove();
    const ms = Date.now() - r.t0;
    if (recNow === r) recNow = null;
    recView();
    if (!signal.aborted) recButton();
    // why и size — парой, каждый вариант на своём языке: внутри пары D.t строка D.t дала бы обоим язык момента (r21-hvosty3)
    const why = r.broke ? [`Запись оборвалась: ${r.broke[0]}. `, `Recording stopped: ${r.broke[1]}. `] : ['', ''];
    if (!r.keep || !r.chunks.length) { if (r.broke) D.ui.toast(D.t(why[0].trim(), why[1].trim()), 6000); return; }
    const mp4 = r.mime.startsWith('video/mp4');
    const type = mp4 ? 'video/mp4' : 'video/webm';
    const blob = new Blob(r.chunks, { type });
    const d = new Date(r.t0);
    const hms = [d.getHours(), d.getMinutes(), d.getSeconds()].map((x) => String(x).padStart(2, '0')).join('.');
    const file = new File([blob], D.t(`Запись экрана ${hms}.${mp4 ? 'mp4' : 'webm'}`, `Screen recording ${hms}.${mp4 ? 'mp4' : 'webm'}`), { type });
    const size = [`${fmtMB(blob.size, true)} · ${r.silent ? 'без звука' : 'со звуком'}`, `${fmtMB(blob.size, false)} · ${r.silent ? 'no sound' : 'with sound'}`];
    const input = document.querySelector('.epitaxy-prompt input[type="file"]');
    if (input) {
      const dt = new DataTransfer();
      dt.items.add(file);
      input.files = dt.files;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      D.ui.toast(D.t(`${why[0]}Ролик ${recLen(ms)} · ${size[0]} — в поле ввода`, `${why[1]}Video ${recLen(ms)} · ${size[1]} — added to the message`), r.broke ? 6000 : 3500);
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      D.ui.toast(D.t(`${why[0]}Поля ввода нет — ролик ${recLen(ms)} · ${size[0]} сохранён в Загрузки`, `${why[1]}No message box — video ${recLen(ms)} · ${size[1]} saved to Downloads`), r.broke ? 6000 : 5000);
    }
  }
  function recClick(e) {
    e.preventDefault();
    e.stopPropagation();
    // Щелчок мышью — фокус с кнопки снимаем (иначе классы «+» рисуют рамку всю запись); Tab + Enter — рамка остаётся.
    if (e.detail > 0) e.currentTarget.blur();
    if (recNow) recStop(true); else recStart();
  }
  // Меню по правой кнопке — общий движок D.menu (kit/menu.js: стрелки, Esc, щелчок мимо, посадка у края): в покое —
  // настройки сжатия, каждая — строка с подменю и выбранным значением справа; во время записи — стоп/отмена.
  function recMenu() {
    D.menu.shut(); // старые меню .eo-ctx — до открытия, как было
    const set = (k, v) => { const s = recOpts(); s[k] = v; try { localStorage.setItem(REC_KEY, JSON.stringify(s)); } catch {} };
    const items = recNow ? [
      { id: 'stop', label: D.t('Остановить и вставить', 'Stop and attach'), run: () => recStop(true) },
      { id: 'cancel', label: D.t('Отменить запись', 'Cancel recording'), run: () => recStop(false) },
    ] : Object.entries(REC_SETS).map(([k, [name, list]]) => ({
      id: k, label: name, value: () => list.find(([v]) => v === recOpts()[k])?.[1] ?? '',
      sub: () => list.map(([v, label]) => ({ id: `${k}-${v}`, label, check: () => recOpts()[k] === v, run: () => set(k, v) })),
    }));
    D.menu.open({ id: 'rec', anchor: rec, head: recNow ? D.t(`Идёт запись ${recLen(Date.now() - recNow.t0)}`, `Recording ${recLen(Date.now() - recNow.t0)}`) : D.t('Запись экрана', 'Screen recording'), items });
  }
  /* кнопку не показываем, код записи — на месте
     (вернуть — REC_SHOWN = true). Её место заняли кнопки виджетов (раздел 68б). Идёт запись — кнопку не прячем: ею стоп. */
  const REC_SHOWN = false;
  function recButton() {
    if (!REC_SHOWN && !recNow) { if (rec && !rec.hidden) rec.hidden = true; return; }
    const plus = (html.classList.contains('eo-dock') && sidePane()?.querySelector('button[aria-label="Новая вкладка"], button[aria-label="New tab"]')) || null;
    const chev = document.querySelector('[data-eo-tb-chev]');
    const p = plus?.getBoundingClientRect();
    const c = chev?.getBoundingClientRect();
    const g = document.querySelector('[data-eo-tb-end]');
    // r20-papka2: «⌄» — первой в правой группе (feat/header.js, раздел 11) — граница справа и она.
    const gl = Math.min(g ? Math.min(...[...g.children].map((x) => x.getBoundingClientRect()).filter((x) => x.width).map((x) => x.left)) : Infinity, c?.width ? c.left : Infinity);
    // «+» скрыта (её место правее «⌄», CSS 23) — запись встаёт на её место; места до кнопок справа нет — не показываем.
    // Идёт запись — кнопку не прячем: остаётся на прежнем месте, ею запись и останавливают.
    const x = p ? p.left : 0;
    if (!p?.width || x + p.width > gl - 4) { if (rec && !rec.hidden && !recNow) rec.hidden = true; return; }
    if (!rec) {
      // Копия «+», как «Темы» (раздел 17): её подложка под мышью и размер, значок — глиф того же шрифта.
      rec = plus.cloneNode(true);
      for (const a of [...rec.attributes]) if (!['type', 'class', 'data-cds', 'data-cds-icon-only', 'data-cds-ghost'].includes(a.name)) rec.removeAttribute(a.name);
      rec.type = 'button';
      rec.setAttribute('aria-label', D.t('Запись экрана', 'Screen recording'));
      const icon = rec.querySelector('[data-cds="Icon"]');
      if (icon) icon.textContent = REC_ICON; else rec.textContent = REC_ICON;
      rec.addEventListener('click', recClick);
      rec.addEventListener('contextmenu', (e) => { if (e.shiftKey || e.altKey) return; e.preventDefault(); e.stopPropagation(); recMenu(); }); // с Shift/Option — меню Chrome (правило 13 docs/STANDART.md)
      document.body.append(rec);
      recView();
      signal.addEventListener('abort', () => { recStop(true); rec?.remove(); rec = null; });
    }
    // Вид — как у «+»: её классы и размер.
    if (rec.dataset.cls !== plus.className) { rec.dataset.cls = plus.className; rec.className = `${plus.className} eo-rec`; }
    const st = rec.style;
    const v = { left: `${x}px`, top: `${p.top}px`, '--eo-rec-w': `${p.width}px`, '--eo-rec-h': `${p.height}px` };
    // Цвет — как у значка «+» («слишком яркая… по цвету отличается»): кнопка лежит в body, а у соседей цвет от шапки.
    v['--eo-rec-c'] = getComputedStyle(plus.querySelector('[data-cds="Icon"], svg') || plus).color;
    for (const [k, y] of Object.entries(v)) if (st.getPropertyValue(k) !== y) st.setProperty(k, y);
    // Время записи справа — только если влезает до кнопок шапки, иначе оно в подсказке.
    rec.toggleAttribute('data-tfit', x + p.width + 40 <= gl - 4);
    if (rec.hidden) rec.hidden = false;
  }
  D.rec = {
    fmtMB, recButton,
  };
})();
