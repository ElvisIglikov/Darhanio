// Darhanio: ZIP без сжатия (STORE) — пакетное сохранение файлов чата (content.js раздел 63, share.js).
// Картинки и так сжаты: STORE быстрый и не тратит процессор. CRC32, имена в UTF-8 (флаг 0x0800 — русские имена
// читаются и Finder, и unzip). Без ZIP64: до 4 ГБ и 65535 файлов — для пачки из чата с запасом.
// globalThis.DarhanioZip.make([{ name, data: Uint8Array, date? }]) → Blob application/zip.
(() => {
  if (globalThis.DarhanioZip) return;
  let table = null;
  function crc32(u8) {
    if (!table) {
      table = new Uint32Array(256);
      for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        table[n] = c >>> 0;
      }
    }
    let c = 0xffffffff;
    for (let i = 0; i < u8.length; i++) c = table[(c ^ u8[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  // Время и дата MS-DOS (местное время, шаг 2 с).
  function dos(d) {
    const t = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    const y = Math.max(0, d.getFullYear() - 1980);
    return { t, d: (y << 9) | ((d.getMonth() + 1) << 5) | d.getDate() };
  }
  // Повтор имени в архиве — «имя (2).png»; имена без «/» в начале и без «..».
  function uniq(names) {
    const seen = new Set();
    const key = (s) => s.toLowerCase().normalize('NFC'); // на Маке «й» и «и» с отдельной краткой — одно имя
    return names.map((raw) => {
      let n = String(raw || 'file').replace(/\\/g, '/').split('/').filter((p) => p && p !== '..' && p !== '.').join('/') || 'file';
      if (seen.has(key(n))) {
        const m = n.match(/^(.*?)(\.[^./]{1,8})?$/s); // в имени бывает перевод строки
        for (let k = 2; ; k++) { const c = `${m[1]} (${k})${m[2] || ''}`; if (!seen.has(key(c))) { n = c; break; } }
      }
      seen.add(key(n));
      return n;
    });
  }
  function make(files) {
    const enc = new TextEncoder();
    const names = uniq(files.map((f) => f.name));
    const parts = [], central = [];
    let off = 0;
    files.forEach((f, i) => {
      const nm = enc.encode(names[i]);
      const data = f.data instanceof Uint8Array ? f.data : new Uint8Array(f.data);
      const crc = crc32(data);
      const { t, d } = dos(f.date || new Date());
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true);
      lh.setUint16(4, 20, true);
      lh.setUint16(6, 0x0800, true); // имя в UTF-8
      lh.setUint16(8, 0, true); // STORE
      lh.setUint16(10, t, true);
      lh.setUint16(12, d, true);
      lh.setUint32(14, crc, true);
      lh.setUint32(18, data.length, true);
      lh.setUint32(22, data.length, true);
      lh.setUint16(26, nm.length, true);
      lh.setUint16(28, 0, true);
      parts.push(lh, nm, data);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true);
      ch.setUint16(4, 0x0314, true); // создан на Unix, версия 2.0
      ch.setUint16(6, 20, true);
      ch.setUint16(8, 0x0800, true);
      ch.setUint16(10, 0, true);
      ch.setUint16(12, t, true);
      ch.setUint16(14, d, true);
      ch.setUint32(16, crc, true);
      ch.setUint32(20, data.length, true);
      ch.setUint32(24, data.length, true);
      ch.setUint16(28, nm.length, true);
      ch.setUint32(38, (0o100644 << 16) >>> 0, true); // rw-r--r--
      ch.setUint32(42, off, true);
      central.push(ch, nm);
      off += 30 + nm.length + data.length;
    });
    const csize = central.reduce((s, p) => s + p.byteLength, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, csize, true);
    end.setUint32(16, off, true);
    return new Blob([...parts, ...central, end], { type: 'application/zip' });
  }
  globalThis.DarhanioZip = { make, uniq, crc32 };
})();
