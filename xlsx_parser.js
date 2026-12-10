window.VX = window.VX || {};
VX.parser = (function() {
  function parseCSV(text, delimiter) {
    if (!text) return [];
    text = text.replace(/^\uFEFF/, '');
    if (!delimiter) {
      const firstLine = text.split(/\r?\n/)[0] || '';
      const tabCount = (firstLine.match(/\t/g) || []).length;
      const commaCount = (firstLine.match(/,/g) || []).length;
      delimiter = tabCount > commaCount ? '\t' : ',';
    }
    const rows = [];
    let row = [], cell = '', inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i], next = text[i + 1];
      if (inQuotes) {
        if (ch === '"' && next === '"') { cell += '"'; i++; }
        else if (ch === '"') { inQuotes = false; }
        else { cell += ch; }
      } else {
        if (ch === '"') { inQuotes = true; }
        else if (ch === delimiter) { row.push(cell.trim()); cell = ''; }
        else if (ch === '\r' && next === '\n') { row.push(cell.trim()); rows.push(row); row = []; cell = ''; i++; }
        else if (ch === '\n' || ch === '\r') { row.push(cell.trim()); rows.push(row); row = []; cell = ''; }
        else { cell += ch; }
      }
    }
    if (cell.length > 0 || row.length > 0) { row.push(cell.trim()); rows.push(row); }
    return rows.filter(r => r.some(c => c !== ''));
  }

  async function inflateRaw(uint8) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('यह ब्राउज़र ऑफलाइन XLSX डीकम्प्रेशन सपोर्ट नहीं करता। कृपया Excel से CSV सेव करके इम्पोर्ट करें।');
    }
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    writer.write(uint8);
    writer.close();
    const buf = await new Response(ds.readable).arrayBuffer();
    return new Uint8Array(buf);
  }

  async function unzipXLSX(arrayBuffer) {
    const view = new DataView(arrayBuffer);
    const bytes = new Uint8Array(arrayBuffer);
    let eocdOffset = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
      if (view.getUint32(i, true) === 0x06054b50) { eocdOffset = i; break; }
    }
    if (eocdOffset < 0) throw new Error('अमान्य Excel (.xlsx) फाइल।');
    const cdSize = view.getUint32(eocdOffset + 12, true);
    const cdOffset = view.getUint32(eocdOffset + 16, true);
    const files = {};
    const dec = new TextDecoder('utf-8');
    let ptr = cdOffset;
    while (ptr < cdOffset + cdSize) {
      if (view.getUint32(ptr, true) !== 0x02014b50) break;
      const method = view.getUint16(ptr + 10, true);
      const compSize = view.getUint32(ptr + 20, true);
      const nameLen = view.getUint16(ptr + 28, true);
      const extraLen = view.getUint16(ptr + 30, true);
      const commentLen = view.getUint16(ptr + 32, true);
      const localHeaderOffset = view.getUint32(ptr + 42, true);
      const name = dec.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
      ptr += 46 + nameLen + extraLen + commentLen;
      if (name.endsWith('.xml') || name.endsWith('.rels')) {
        const lNameLen = view.getUint16(localHeaderOffset + 26, true);
        const lExtraLen = view.getUint16(localHeaderOffset + 28, true);
        const dataStart = localHeaderOffset + 30 + lNameLen + lExtraLen;
        const compData = bytes.subarray(dataStart, dataStart + compSize);
        let raw;
        if (method === 0) raw = compData;
        else if (method === 8) raw = await inflateRaw(compData);
        else continue;
        files[name] = dec.decode(raw);
      }
    }
    return files;
  }

  function colLettersToIndex(ref) {
    const m = ref.match(/^([A-Z]+)/i);
    if (!m) return 0;
    let idx = 0;
    const s = m[1].toUpperCase();
    for (let i = 0; i < s.length; i++) idx = idx * 26 + (s.charCodeAt(i) - 64);
    return idx - 1;
  }

  async function parseXLSX(arrayBuffer) {
    const files = await unzipXLSX(arrayBuffer);
    const dp = new DOMParser();
    const shared = [];
    if (files['xl/sharedStrings.xml']) {
      const sDoc = dp.parseFromString(files['xl/sharedStrings.xml'], 'application/xml');
      const sis = sDoc.getElementsByTagName('si');
      for (let i = 0; i < sis.length; i++) {
        const ts = sis[i].getElementsByTagName('t');
        let txt = '';
        for (let j = 0; j < ts.length; j++) txt += ts[j].textContent || '';
        shared.push(txt);
      }
    }
    const sheetMeta = [];
    if (files['xl/workbook.xml']) {
      const wbDoc = dp.parseFromString(files['xl/workbook.xml'], 'application/xml');
      const shs = wbDoc.getElementsByTagName('sheet');
      for (let i = 0; i < shs.length; i++) {
        sheetMeta.push({ name: shs[i].getAttribute('name') || ('Sheet' + (i + 1)), idx: i + 1 });
      }
    }
    const sheets = {};
    const sheetFiles = Object.keys(files).filter(k => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k)).sort((a, b) => {
      return parseInt(a.match(/\d+/)[0], 10) - parseInt(b.match(/\d+/)[0], 10);
    });
    sheetFiles.forEach((sf, i) => {
      const name = (sheetMeta[i] && sheetMeta[i].name) || ('Sheet' + (i + 1));
      const doc = dp.parseFromString(files[sf], 'application/xml');
      const rowNodes = doc.getElementsByTagName('row');
      const rows = [];
      for (let r = 0; r < rowNodes.length; r++) {
        const cells = rowNodes[r].getElementsByTagName('c');
        const arr = [];
        for (let c = 0; c < cells.length; c++) {
          const cell = cells[c];
          const ref = cell.getAttribute('r') || '';
          const colIdx = ref ? colLettersToIndex(ref) : c;
          const type = cell.getAttribute('t');
          let val = '';
          if (type === 'inlineStr') {
            const ts = cell.getElementsByTagName('t');
            for (let j = 0; j < ts.length; j++) val += ts[j].textContent || '';
          } else {
            const vNode = cell.getElementsByTagName('v')[0];
            if (vNode) {
              if (type === 's') val = shared[parseInt(vNode.textContent, 10)] || '';
              else val = vNode.textContent || '';
            }
          }
          arr[colIdx] = String(val).trim();
        }
        for (let k = 0; k < arr.length; k++) if (arr[k] === undefined) arr[k] = '';
        if (arr.some(x => x !== '')) rows.push(arr);
      }
      sheets[name] = rows;
    });
    return sheets;
  }

  async function readFile(file) {
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (ext === 'xlsx') {
      const buf = await file.arrayBuffer();
      const sheets = await parseXLSX(buf);
      const names = Object.keys(sheets);
      return { format: 'xlsx', sheets, activeSheet: names[0] || '', rows: sheets[names[0]] || [] };
    }
    const text = await file.text();
    if (ext === 'json') {
      const data = JSON.parse(text);
      if (Array.isArray(data) && data.length > 0 && typeof data[0] === 'object') {
        const headers = Object.keys(data[0]);
        const rows = [headers].concat(data.map(obj => headers.map(h => obj[h] == null ? '' : String(obj[h]))));
        return { format: 'json', sheets: { JSON: rows }, activeSheet: 'JSON', rows, rawJson: data };
      }
      return { format: 'json', sheets: {}, activeSheet: '', rows: [], rawJson: data };
    }
    const rows = parseCSV(text);
    return { format: 'csv', sheets: { Sheet1: rows }, activeSheet: 'Sheet1', rows };
  }

  function exportCSV(filename, headers, rows) {
    const escCell = (v) => {
      const s = v == null ? '' : String(v);
      return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const lines = [headers.map(escCell).join(',')].concat(rows.map(r => r.map(escCell).join(',')));
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename.endsWith('.csv') ? filename : filename + '.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return { parseCSV, parseXLSX, readFile, exportCSV };
})();
