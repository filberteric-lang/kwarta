// Tata letak dokumen invoice. Satu susunan dipakai untuk pratinjau, PDF, dan gambar,
// supaya yang terlihat di layar sama dengan yang dikirim ke klien.
const PW = 595.28, PH = 841.89;
let _m;
const meas = () => _m || (_m = new jspdf.jsPDF({unit: 'pt', format: 'a4'}));
const clean = s => String(s ?? '')
  .replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, '-')
  .replace(/\u2026/g, '...').replace(/\u00a0/g, ' ').replace(/[^\n\x20-\x7e\xa1-\xff\u2022]/g, '');
// Ukuran dan jarak di bawah ini diambil langsung dari PDF contoh LOV, HEXA, dan WANO.
function layoutInvoice(inv, b, c) {
  const H = inv.receipt ? 419.53 : PH, L = 55.8, R = 539.48, XD = 290, XP = 460, ink = '#000000', gray = '#808080', F = 'helvetica';
  const pages = [[]]; let ops = pages[0], y = 0;
  const width = (s, size, st = 'normal', f = F) => { const d = meas(); d.setFont(f, st); d.setFontSize(size); return d.getTextWidth(s); };
  const text = (s, x, yy, size = 10, o = {}) => {
    s = clean(s).replace(/\n/g, ' '); if (!s) return;
    const st = o.st || 'normal', f = o.f || F; let w = width(s, size, st, f);
    while (o.fit && w > o.fit && size > 5) { size -= .5; w = width(s, size, st, f); }
    ops.push({t: 'text', s, x: o.a === 'r' ? x - w : o.a === 'c' ? x - w / 2 : x, y: yy, size, st, f, c: o.c || ink, w});
  };
  const bold = (s, x, yy, size = 10, o = {}) => text(s, x, yy, size, {...o, st: 'bold'});
  const wrap = (s, w, size = 10, st = 'normal') => { const d = meas(); d.setFont(F, st); d.setFontSize(size); return clean(s).split('\n').flatMap(l => l.trim() ? d.splitTextToSize(l.trim(), w) : []); };
  const rule = (yy, w = .6) => ops.push({t: 'rect', x: L, y: yy - w / 2, w: R - L, h: w, fill: ink, r: 0});
  const fitImg = (src, iw, ih, x, yy, w, h) => { const k = Math.min(w / iw, h / ih); ops.push({t: 'img', src, x: x + (w - iw * k) / 2, y: yy + (h - ih * k) / 2, w: iw * k, h: ih * k}); };
  const logo = (x, yy, size) => {
    const k = size / 110;
    if (b.logo) { fitImg(b.logo, b.logoW, b.logoH, x, yy, size, size); return; }
    const ls = clean(b.name).toUpperCase().split(' ').slice(0, 3), s = Math.min(30, ...ls.map(l => 30 * 130 / width(l, 30, 'bold'))) * k, gap = s * 1.2;
    ls.forEach((l, i) => bold(l, x + 55 * k, yy + 55 * k + s * .36 + (i - (ls.length - 1) / 2) * gap, s, {a: 'c'}));
  };
  const foot = () => {
    text(b.footer, PW / 2, H - 62, 10, {a: 'c', f: 'times', st: 'italic', fit: R - L}); rule(H - 52, .4);
    const a = [b.website, b.instagram, b.email, b.phone].filter(Boolean);
    a.forEach((s, i) => text(s, i === 0 ? L : i === a.length - 1 ? R : L + (R - L) * i / (a.length - 1), H - 36, 8, {c: gray, a: i === 0 ? 'l' : i === a.length - 1 ? 'r' : 'c'}));
  };
  const bottom = H - 82, need = h => { if (y + h <= bottom) return false; ops = []; pages.push(ops); foot(); y = 60; return true; };
  const pair = (k, v, x = 137.8, o = {}) => { text(k, L, y); text(':', x, y); text(v, x + 10, y, 10, {fit: R - x - 10, ...o}); };
  foot();

  // Kwitansi: setengah A4 mendatar, gaya sama dengan invoice
  if (inv.receipt) {
    logo(60, 18, 88); text('RECEIPT', R, 76, 36, {f: 'times', a: 'r'}); rule(118); y = 140;
    const X = 157.8, W = R - X - 10, many = (k, s, st, max) => { const ls = wrap(s, W, 10, st).slice(0, max); pair(k, ls[0] || '-', X, {st}); ls.slice(1).forEach(l => { y += 13; text(l, X + 10, y, 10, {st}); }); y += 16; };
    pair('Receipt No', inv.no, X); y += 16; pair('Date', tglL(inv.date), X); y += 16; pair('Received From', inv.client.name, X, {st: 'bold'}); y += 16;
    many('Amount in Words', words(inv.amount), 'italic', 2); many('For Payment Of', inv.purpose, 'normal', 2); pair('Payment Method', inv.method + (inv.invoiceNo ? ` (Invoice ${inv.invoiceNo})` : ''), X);
    y += 16; rule(y); y += 22; bold('AMOUNT RECEIVED', L, y); bold(rp(inv.amount), X + 10, y, 12);
    if (b.showSign && b.sign) fitImg(b.sign, b.signW, b.signH, 430.8, y - 14, 91.5, H - 72 - (y - 14));
    pages.h = H; return pages;
  }

  // Kepala: logo, judul, klien, nomor, tanggal. WANO 10 pt lebih ke atas.
  const up = b.short === 'WANO' ? 10.4 : 0, xn = up && !inv.quote ? 451.8 : 400, T = inv.quote ? 'QUOTATION' : 'INVOICE';
  logo(60, 40 - up * .57, 110); text(T, R, 105 - up * .57, 42, {f: 'times', a: 'r'}); rule(162 - up); y = 185 - up;
  bold(inv.quote ? 'PREPARED FOR:' : 'BILLED TO:', L, y); text(inv.no, xn, y, 10, {fit: R - xn}); y += 18;
  const cl = inv.client || {}; text(tglL(inv.date), xn, y); if (inv.quote && inv.due) text('Valid until ' + tglL(inv.due), xn, y + 15, 10, {fit: R - xn});
  const full = s => { s = String(s || '').trim(); return /^[-\u2013\u2014]+$/.test(s) ? '' : s; };
  const names = wrap(cl.name, xn - L - 20, 10, 'bold'), y0 = y; names.forEach((l, i) => { if (i) y += 15; bold(l, L, y); });
  [cl.phone, cl.email, cl.address].map(full).filter(Boolean).flatMap(s => wrap(s, xn - L - 20)).forEach(l => { y += 15; text(l, L, y); });
  y = Math.max(y, y0 + 30) + 22; rule(y);

  // Rincian
  const head = () => { y += 20; bold('Item', L, y); bold('Details', XD, y); bold('Price', XP, y); y += 8; rule(y, .4); y += 18; };
  head();
  const many = inv.items.some(i => i.cont), pitch = many ? 20 : 15; let end = y, yr = y; // end: garis berikutnya bila isi berhenti di sini
  inv.items.forEach((it, n) => {
    const q = Number(it.qty) || 0, name = it.cont ? [] : wrap(it.name || '-', 216, 10, 'bold'), sub = it.cont || !full(it.sub) ? [] : wrap(/^\(.*\)$/.test(it.sub.trim()) ? it.sub : `(${it.sub.trim()})`, 216);
    const bl = it.cont ? [] : String(it.detail || '').split('\n').map(s => s.replace(/^\s*[-\u2022*]\s*/, '').trim()).filter(Boolean).map(s => wrap(s, 212, 9));
    const info = [tglL(it.date), ...wrap(full(it.info), 160), q !== 1 ? `${nfID(q)} x ${rp(it.price)}` : ''].filter(Boolean);
    if (n) y = it.cont ? yr : end - 5;
    if (need(Math.max(30, info.length * pitch, (name.length + sub.length) * 14 + 13))) { y -= 20; rule(y); head(); }
    let ly = y, ry = y; end = y + 29;
    text(rp(q * it.price), XP, y, 10, {fit: R - XP});
    info.forEach(l => { text(l, XD, ry, 10, {fit: XP - XD - 6}); ry += pitch; }); if (!info.length) ry += pitch;
    if (info.length) end = Math.max(end, ry - pitch + (many ? 27 : 29));
    name.forEach(l => { bold(l, L, ly); ly += 14; }); sub.forEach(l => { text(l, L, ly); ly += 14; }); end = Math.max(end, ly + 14);
    ly += 4; const start = pages.length;
    bl.forEach(ls => { y = ly; if (need(ls.length * 13)) { y -= 20; rule(y); head(); ly = y; end = 0; } ls.forEach((l, i) => { text(i ? l : '\u2022 ' + l, L + (i ? 9.7 : 4), ly, 9); end = Math.max(end, ly + 27); ly += 13; }); });
    yr = pages.length > start ? ly : Math.max(ry, bl.length || sub.length ? ly : 0); y = yr;
  });

  // Potongan, pajak, DP, dan pembayaran hanya muncul bila ada
  const paidOff = !inv.quote && c.total > 0 && c.left <= 0, dep = c.dp > 0 && c.paid < c.dp, rows = [];
  if (c.disc) rows.push(['Discount' + (inv.discType === 'pct' ? ` ${nfID(inv.disc)}%` : ''), '- ' + rp(c.disc)]);
  if (c.tax) rows.push([`Tax ${nfID(inv.tax)}%`, rp(c.tax)]);
  if ((dep && !inv.quote) || c.paid) rows.push(['Total', rp(c.total)]);
  if (dep) rows.push([(inv.quote ? 'Deposit required' : 'Deposit') + (inv.dpType === 'pct' ? ` ${nfID(inv.dpVal)}%` : ''), rp(c.dp)]);
  if (c.paid) rows.push(['Deposit paid' + (inv.dpType === 'pct' ? ` ${nfID(inv.dpVal)}%` : ''), '- ' + rp(c.paid)]);
  y = end; if (rows.length) { need(rows.length * 15 + 60); rows.forEach(([k, v]) => { text(k, L, y); text(v, XP, y, 10, {fit: R - XP}); y += 15; }); y += 9; } else need(40);
  rule(y); y += 22;
  bold(inv.quote ? 'TOTAL' : paidOff ? 'PAID IN FULL' : dep ? 'DEPOSIT DUE' : 'BALANCE DUE', L, y);
  const amt = rp(paidOff ? c.total : c.now); if (up) bold(amt, Math.min(456.6, R - width(amt, 12, 'bold')), y, 12); else bold(amt, R, y, 12, {a: 'r'});
  y += 50;

  // Syarat dan catatan
  const block = (title, ls, num) => {
    if (!ls.length) return; if (need(28)) y += 10; bold(title, L, y, 9); y += up ? 17 : 14;
    ls.forEach((s, i) => wrap((num ? `${i + 1}. ` : '') + s, 290, 8.5).forEach((l, j) => { need(13); text(l, L + (j && num ? 7.1 : 0), y, 8.5); y += 13; })); };
  const lines = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);
  const terms = lines(b.terms).map(s => s.replace(/^\d+[.)]\s*/, '')), notes = inv.quote ? lines(inv.notes) : [];
  block('NOTES', notes); if (notes.length && terms.length) y += 14; block('TERMS & CONDITIONS', terms, true);

  // Rekening
  if (!inv.quote) {
    y += 16; if (!need(92)) { rule(y, .4); y += 30; }
    bold('PAYMENT INFORMATION', L, y); y += 16;
    [['Bank Name', b.bankName], ['Account Name', b.bankHolder], ['Account No', b.bankNo], ['Due Date', tglL(paidOff ? inv.due : c.due)]].filter(r => r[1]).forEach(([k, v]) => { pair(k, v); y += 15; });
  }
  if (pages.length > 1) pages.forEach((pg, i) => { ops = pg; text(`Page ${i + 1} of ${pages.length}`, R, H - 20, 8, {a: 'r', c: gray}); });
  return pages;
}

const xml = s => String(s).replace(/[&<>"']/g, m => `&#${m.charCodeAt(0)};`);
function pageSVG(ops, H = PH) {
  const f = {helvetica: 'Helvetica, Arial, sans-serif', times: "'Times New Roman', Times, serif"};
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PW} ${H}" width="${PW}" height="${H}"><rect width="${PW}" height="${H}" fill="#fff"/>` + ops.map(o =>
    o.t === 'text' ? `<text x="${o.x.toFixed(2)}" y="${o.y.toFixed(2)}" font-family="${f[o.f]}" font-size="${o.size}"${o.st === 'bold' ? ' font-weight="700"' : o.st === 'italic' ? ' font-style="italic"' : ''} fill="${xml(o.c)}" textLength="${o.w.toFixed(2)}" lengthAdjust="spacingAndGlyphs">${xml(o.s)}</text>`
      : o.t === 'rect' ? `<rect x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" rx="${o.r}" fill="${xml(o.fill)}"/>`
        : `<image href="${xml(o.src)}" x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}"/>`).join('') + '</svg>';
}
function makePDF(pages, title) {
  const d = new jspdf.jsPDF({unit: 'pt', format: pages.h ? [PW, pages.h] : 'a4', orientation: pages.h ? 'l' : 'p', compress: true}); d.setProperties({title: clean(title)});
  pages.forEach((ops, i) => { if (i) d.addPage(); ops.forEach(o => {
    if (o.t === 'text') { d.setFont(o.f, o.st); d.setFontSize(o.size); d.setTextColor(o.c); d.text(o.s, o.x, o.y); }
    else if (o.t === 'rect') { d.setFillColor(o.fill); o.r ? d.roundedRect(o.x, o.y, o.w, o.h, o.r, o.r, 'F') : d.rect(o.x, o.y, o.w, o.h, 'F'); }
    else d.addImage(o.src, o.src.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG', o.x, o.y, o.w, o.h, undefined, 'FAST');
  }); });
  return d.output('blob');
}
async function makeJPG(pages) {
  const k = 2, H = pages.h || PH, cv = document.createElement('canvas'); cv.width = PW * k; cv.height = H * k * pages.length; const g = cv.getContext('2d');
  for (let i = 0; i < pages.length; i++) {
    const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(pageSVG(pages[i], H)); await im.decode(); g.drawImage(im, 0, H * k * i, PW * k, H * k);
  }
  return new Promise((ok, no) => cv.toBlob(x => x ? ok(x) : no(new Error('gambar')), 'image/jpeg', .92));
}
