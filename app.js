{
const $ = s => document.querySelector(s), app = $('#app'), sheet = $('#sheet');
const esc = s => String(s ?? '').replace(/[&<>"']/g, m => `&#${m.charCodeAt(0)};`);
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
const nf = new Intl.NumberFormat('id-ID'), N = v => Number(v) || 0;
window.rp = v => (v < 0 ? '-' : '') + 'Rp ' + nf.format(Math.abs(Math.round(N(v))));
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => iso(new Date()), addDays = (s, n) => { const [y, m, d] = s.split('-').map(Number); return iso(new Date(y, m - 1, d + n)); };
const BL = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
window.tgl = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return m ? `${+m[3]} ${BL[m[2] - 1]} ${m[1]}` : ''; };
const BP = 'January February March April May June July August September October November December'.split(' ');
window.tglL = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return m ? `${+m[3]} ${BP[m[2] - 1]} ${m[1]}` : ''; };
window.nfID = v => nf.format(N(v));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const copy = o => JSON.parse(JSON.stringify(o));

/* ---------- Brand: nilai awal, ditimpa oleh pengaturan yang disimpan ---------- */
const IDS = ['wano', 'lov', 'hexa', 'halge'];
const img = (k, p = 'logo') => ({[p]: ASSET[k][0], [p + 'W']: ASSET[k][1], [p + 'H']: ASSET[k][2]});
const BASE = {website: '', phone: '', email: '', instagram: '', bankName: '', bankNo: '', bankHolder: '', footer: 'Thank you for trusting us!', terms: '', logo: '', logoW: 1, logoH: 1, sign: '', signW: 1, signH: 1, showSign: true, dpPct: 50, lastNo: 0};
// Isi tetap di bawah ini disalin dari contoh invoice asli
const DEF = {
  wano: {...BASE, ...img('wano'), short: 'WANO', name: 'Wano Entertainment', prefix: 'WAN-', lastNo: 1, instagram: '@wano.entertainment', terms: 'Sound system provide by venue / client\nAll payments are non-refundable in case of cancellation by the client.'},
  lov: {...BASE, ...img('lov'), short: 'LOV', name: 'Lens of Vows', prefix: 'LOV-', lastNo: 208, website: 'lensofvows.com', instagram: '@lens.ofvows', footer: 'Thank you for trusting us with your special day!', terms: 'Full payment must be received no later than 7 days before the event.\nAll payments are non-refundable in case of cancellation by the client.\nWe may use the content for portfolio and social media, unless the client requests otherwise before the event.'},
  hexa: {...BASE, ...img('hexa'), short: 'HEXA', name: 'HalloHexa', prefix: 'HEX-', lastNo: 18, instagram: '@hallohexa'},
  halge: {...BASE, ...img('halge'), short: 'HALGE', name: 'HALGE', prefix: 'HAL-'},
};
// Dokumen lama menyimpan acara terpisah; kini tanggal dan tempat ada di kolom Details tiap item
const norm = v => { if (!v?.items) return v; const {event: e, ...o} = v; if (!e) return v; const [f, ...rest] = o.items; return {...o, items: [f.info || f.date ? f : {...f, date: e.date || '', info: [e.venue, e.name, e.time].filter(Boolean).join('\n')}, ...rest]}; };
const newItem = (x = {}) => ({name: '', sub: '', detail: '', date: '', info: '', qty: 1, price: 0, ...x});
const brand = id => ({...(DEF[id] || DEF.wano), ...(S.brands[id] || {})});

/* ---------- Data ---------- */
const S = {brands: {}, clients: {}, packages: {}, invoices: {}, quotes: {}, receipts: {}};
const U = {brand: '', tab: 'all', q: '', period: 'm6', rm: '', draft: null, form: null, errs: {}, stale: false};
let db = null, dl = null, ready = false, fail = '', sheetFn = null;
const vals = k => Object.entries(S[k]).map(([id, v]) => ({...v, id}));
const mine = a => a.filter(x => !U.brand || x.brand === U.brand);

window.calc = inv => {
  const sub = (inv.items || []).reduce((s, i) => s + N(i.qty) * N(i.price), 0);
  const disc = Math.min(sub, inv.discType === 'pct' ? Math.round(sub * N(inv.disc) / 100) : N(inv.disc));
  const tax = Math.round((sub - disc) * N(inv.tax) / 100), total = sub - disc + tax;
  const dp = inv.dpOn ? Math.min(total, inv.dpType === 'pct' ? Math.round(total * N(inv.dpVal) / 100) : N(inv.dpVal)) : 0;
  const paid = dp && inv.dpStage === 'balance' && !inv.quote ? dp : 0, left = total - paid;
  const wantDp = dp > 0 && paid < dp, now = inv.quote ? total : Math.max(0, wantDp ? dp - paid : left), due = inv.due;
  return {sub, disc, tax, total, dp, paid, left, now, due, nowLabel: inv.quote ? 'Quoted total' : wantDp ? 'Deposit due' : paid > 0 ? 'Balance due' : 'Amount due'};
};
const invs = () => mine(vals('invoices')).sort((a, b) => (b.date + (b.created || '')).localeCompare(a.date + (a.created || '')));
const nextNo = (b, date, kind = 'invoice') => {
  const B = brand(b), max = vals(COL[kind]).filter(v => v.brand === b && !v.sample).reduce((m, v) => Math.max(m, +(/(\d+)\s*$/.exec(v.no) || [0, 0])[1]), kind === 'invoice' ? N(B.lastNo) : 0);
  return B.prefix + ({quote: 'Q', receipt: 'R'}[kind] || '') + String(max + 1).padStart(3, '0');
};

const put = (path, data) => wait(db.doc(path).set(data));
const del = path => wait(db.doc(path).delete());
window.words = n => {
  const A = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), T = '  twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
  const h = x => (x >= 100 ? A[Math.floor(x / 100)] + ' hundred' + (x % 100 ? ' ' : '') : '') + (x % 100 === 0 ? '' : x % 100 < 20 ? A[x % 100] : T[Math.floor(x % 100 / 10)] + (x % 10 ? '-' + A[x % 10] : ''));
  n = Math.round(N(n)); if (!n) return 'Zero rupiah'; const o = [];
  for (const [v, w] of [[1e12, ' trillion'], [1e9, ' billion'], [1e6, ' million'], [1e3, ' thousand'], [1, '']]) { const q = Math.floor(n / v); if (q) { o.push(h(q) + w); n %= v; } }
  const t = o.join(' ') + ' rupiah'; return t[0].toUpperCase() + t.slice(1);
};
const wait = p => Promise.race([p, new Promise((_, no) => setTimeout(() => no({code: 'timeout'}), 20000))]);
const why = e => e?.code === 'quota_exceeded' ? 'Storage is full. Delete some old data.' : e?.code === 'invalid_argument' ? 'Not saved. This account may be view-only, or the image is too large.' : 'Not saved yet. Check your internet and try again.';
let tt; const toast = m => { const t = $('#toast'); (sheet.open ? sheet : document.body).append(t); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3200); };
let busy = false;
const saving = async (el, fn) => { if (busy) return false; if (!db) { toast('Data is not connected yet.'); return false; } busy = true; if (el) el.disabled = true; try { await fn(); return true; } catch (e) { toast(why(e)); return false; } finally { busy = false; if (el?.isConnected) el.disabled = false; } };

/* ---------- Navigasi ---------- */
let depth = 0;
const route = () => location.hash.slice(1) || 'beranda';
const go = h => { depth++; location.hash = h; };
const swap = h => { location.replace('#' + h); };
const back = () => { if (depth > 0) { depth--; history.back(); } else swap('beranda'); };
const FORMS = {invoice: 'form-invoice', quote: 'form-quote', client: 'form-klien', package: 'form-paket', receipt: 'form-receipt', brand: 'form-brand'};
const COL = {client: 'clients', package: 'packages', receipt: 'receipts', brand: 'brands', invoice: 'invoices', quote: 'quotes'};
const isDoc = k => k === 'invoice' || k === 'quote', viewOf = {invoice: 'inv-', quote: 'quo-', receipt: 'rec-'}, hasNo = k => isDoc(k) || k === 'receipt';
const getDoc = id => S.invoices[id] || (S.quotes[id] && {...S.quotes[id], quote: true}) || (S.receipts[id] && {...S.receipts[id], receipt: true});
const newReceipt = (b, x = {}) => { const d = today(); return {brand: b, no: nextNo(b, d, 'receipt'), autoNo: true, date: d, client: {name: '', phone: ''}, amount: 0, purpose: '', method: 'Bank transfer', invoiceId: '', invoiceNo: '', created: new Date().toISOString(), ...x}; };
const fromInv = v => { const c = calc(v); return newReceipt(v.brand, {client: {name: v.client.name, phone: v.client.phone || ''}, amount: c.now, purpose: `${c.paid ? 'Balance' : c.dp ? 'Deposit' : 'Payment'} for ${v.items.map(i => i.name).filter(Boolean).join(', ')}`, invoiceId: v.id, invoiceNo: v.no}); };
const invoiced = q => !!(q.invoiceId && S.invoices[q.invoiceId]);
const openForm = (kind, data, id) => { U.form = {kind, id: id || uid(), isNew: !id, data: copy(data)}; U.errs = {}; keep(); go(FORMS[kind]); };
const keep = () => { try { U.form ? localStorage.setItem('inv-draf', JSON.stringify(U.form)) : localStorage.removeItem('inv-draf'); } catch {} };

const newInvoice = (dp, kind = 'invoice') => {
  const b = U.brand || U.form?.data?.brand || 'wano', d = today();
  return {brand: b, no: nextNo(b, d, kind), autoNo: true, date: d, due: addDays(d, 14), client: {name: '', phone: '', email: '', address: ''}, clientId: '',
    items: [newItem()], discType: 'rp', disc: 0, tax: 0, dpOn: !!dp, dpType: 'pct', dpVal: brand(b).dpPct, dpStage: 'deposit', notes: '', created: new Date().toISOString()};
};

/* ---------- Logo Kwarta: huruf K dari empat bagian, satu untuk tiap brand ---------- */
const LOGO = '<svg class="logo" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="16" fill="#017aff"/><path d="M15 14h12v16H15z" fill="#fff"/><path d="M15 34h12v16H15z" fill="#fff"/><path d="M36 14h14L38.500 30H27z" transform="translate(2)" fill="#fff"/><path d="M27 34h11.500L50 50H36z" transform="translate(2)" fill="#a9d8ff"/></svg>';
let hideTotal = false; try { hideTotal = localStorage.getItem('inv-hide') === '1'; } catch {}

/* ---------- Potongan tampilan ---------- */
const top = (title, right = '', bk = 'back') => `<header class="top"><button class="round" data-a="${bk}" aria-label="Back">${ic('chevron-left')}</button><h1 class="cut">${esc(title)}</h1>${right || '<span class="round off"></span>'}</header>`;
const topTab = (title, right = '') => `<header class="top"><span class="round off"></span><h1>${title}</h1>${right || '<span class="round off"></span>'}</header>`;
const empty = (i, t, s, b = '') => `<div class="empty">${ic(i)}<b>${t}</b>${s}${b}</div>`;
const invRow = v => { const c = calc(v); return `<div class="item"><button class="row" data-a="open" data-id="${esc(v.id)}"><b class="cut">${esc(v.client?.name || 'No name')}</b><span class="num r">${rp(c.total)}</span><small class="cut">${v.no.startsWith(brand(v.brand).short) ? '' : esc(brand(v.brand).short) + ' • '}${esc(v.no)} • ${tgl(v.date)}</small></button><button class="dots" data-a="invMenu" data-id="${esc(v.id)}" aria-label="Options for ${esc(v.no)}">${ic('ellipsis-vertical')}</button></div>`; };
const quoRow = v => `<div class="item"><button class="row" data-a="open" data-id="${esc(v.id)}"><b class="cut">${esc(v.client?.name)}</b><span class="num r">${rp(calc(v).total)}</span><small class="cut">${esc(v.no)} • ${tgl(v.date)}</small></button><button class="dots" data-a="invMenu" data-id="${esc(v.id)}" aria-label="Options for ${esc(v.no)}">${ic('ellipsis-vertical')}</button></div>`;
const recRow = v => `<div class="item"><button class="row" data-a="open" data-id="${esc(v.id)}"><b class="cut">${esc(v.client?.name)}</b><span class="num r">${rp(v.amount)}</span><small class="cut">${esc(v.no)} • ${tgl(v.date)}</small></button><button class="dots" data-a="invMenu" data-id="${esc(v.id)}" aria-label="Options for ${esc(v.no)}">${ic('ellipsis-vertical')}</button></div>`;
const newest = k => mine(vals(k)).sort((x, y) => (y.date + (y.created || '')).localeCompare(x.date + (x.created || '')));
const pill = (a, v, cur, t) => `<button class="pill" data-a="${a}" data-v="${v}" aria-pressed="${cur === v}">${t}</button>`;
const brandPills = (a, cur, all) => `<div class="pills" role="group" aria-label="Brand">${all ? pill(a, '', cur, 'All') : ''}${IDS.map(i => pill(a, i, cur, esc(brand(i).short))).join('')}</div>`;
const fld = (p, l, o = {}) => {
  const v = o.v ?? p.split('.').reduce((x, k) => x?.[k], U.form?.data) ?? '', id = 'f-' + p.replace(/\./g, '-'), e = U.errs[p];
  const at = `id="${id}" data-f="${p}"${o.ph ? ` placeholder="${esc(o.ph)}"` : ''}${e ? ` class="bad" aria-invalid="true" aria-describedby="${id}-e"` : ''}`;
  return `<div class="f"><label for="${id}">${l}</label>${o.area ? `<textarea ${at}>${esc(v)}</textarea>` : `<input ${at} type="${o.type || 'text'}" ${o.money ? 'data-money inputmode="numeric"' : o.num ? 'data-num inputmode="decimal"' : ''} value="${esc(o.money ? (N(v) ? nf.format(N(v)) : '') : v)}" autocomplete="off">`}${e ? `<p class="err" id="${id}-e">${e}</p>` : o.hint ? `<p class="hint">${o.hint}</p>` : ''}</div>`;
};
const sw = (p, l, h = '') => { const v = !!p.split('.').reduce((x, k) => x?.[k], U.form.data); return `<button class="sw" role="switch" aria-checked="${v}" data-a="toggle" data-p="${p}"><span class="grow">${l}${h ? `<br><span class="mut sm">${h}</span>` : ''}</span><i></i></button>`; };
/* Paket LOV: pilihan diambil dari menu Package, jadi mengubah paket di sana ikut mengubah pilihannya */
const lovPkgs = () => vals('packages').filter(p => p.brand === 'lov' && !p.sample).sort((x, y) => (x.sub ? 0 : 1) - (y.sub ? 0 : 1) || y.name.localeCompare(x.name) || N(x.price) - N(y.price));
const pkgOf = it => (S.packages[it.pkg] ? it.pkg : lovPkgs().find(p => p.name === it.name && (p.sub || '') === (it.sub || ''))?.id) || '';
const pkgField = (it, i) => {
  const g = {}, cur = pkgOf(it); lovPkgs().forEach(p => (g[p.sub ? p.name : 'Additional'] ??= []).push(p)); const o = (v, t) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(t)}</option>`;
  return `<div class="f"><label for="pkg-${i}">Package name</label><select id="pkg-${i}" data-pkg="${i}">${cur ? '' : `<option value="" selected disabled hidden>${esc(it.sub || it.name)}</option>`}${Object.entries(g).map(([k, a]) => `<optgroup label="${esc(k)}">${a.map(p => o(p.id, `${p.sub || p.name} (${rp(p.price)})`)).join('')}</optgroup>`).join('')}</select></div>`;
};
const linesOf = v => v ? String(v).split('\n') : [];
const detailRows = (p, v) => `<div class="f"><span class="lab">Package details</span>${linesOf(v).map((l, n) => `<div class="flex line"><input id="l-${p.replace(/\./g, '-')}-${n}" data-line="${n}" data-p="${p}" aria-label="Detail ${n + 1}" value="${esc(l.trim())}" autocomplete="off"><button class="round" data-a="rmLine" data-p="${p}" data-v="${n}" aria-label="Remove detail ${n + 1}">${ic('trash-2')}</button></div>`).join('')}<button class="btn alt" style="margin-top:8px" data-a="addLine" data-p="${p}">${ic('plus')}Add detail</button></div>`;
const applyPkg = (it, c, id) => Object.assign(it, {pkg: id, name: c.name, sub: c.sub || '', detail: c.detail || '', price: N(c.price)});
const seg = (p, opts) => { const v = U.form.data[p]; return `<div class="seg">${opts.map(([k, t]) => `<button data-a="seg" data-p="${p}" data-v="${k}" aria-pressed="${v === k}">${t}</button>`).join('')}</div>`; };
const bar = (label, a = 'save') => `<div class="bar"><div><button class="btn" data-a="${a}">${label}</button></div></div>`;

/* ---------- Analitik: hanya dari dokumen yang dibuat, contoh tidak dihitung ---------- */
const money = v => hideTotal ? '<span aria-label="Amount hidden">Rp ••••••</span>' : rp(v), plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const clean = s => { s = String(s || '').trim(); return s === '-' ? '' : s; }, low = s => clean(s).toLowerCase();
// Invoice pelunasan dari pekerjaan yang depositnya sudah ditagih di invoice lain tidak dihitung dua kali
const jobsOf = a => { const key = (v, c) => [v.brand, low(v.client?.name), c.total].join('|'), dep = new Set(), L = a.map(v => ({v, c: calc(v)})); L.forEach(({v, c}) => { if (c.dp && !c.paid) dep.add(key(v, c)); }); return L.filter(({v, c}) => !(c.paid && dep.has(key(v, c)))); };
const addM = (k, n) => { const [y, m] = k.split('-').map(Number), d = new Date(y, m - 1 + n, 1); return iso(d).slice(0, 7); };
const mon = k => ({k, t: BL[k.slice(5) - 1], long: `${BP[k.slice(5) - 1]} ${k.slice(0, 4)}`});
const report = () => {
  const real = mine(vals('invoices')).filter(v => !v.sample && v.date), J = jobsOf(real), now = today().slice(0, 7), len = {month: 1, m6: 6, m12: 12}[U.period];
  const inP = (d, back = 0) => { if (!len) return !back; const k = (d || '').slice(0, 7), to = addM(now, -back * len); return k <= to && k > addM(to, -len); };
  const sum = l => l.reduce((s, x) => s + x.c.total, 0), P = J.filter(x => inP(x.v.date));
  const group = (l, f) => { const g = new Map(); l.forEach(x => { const [k, t, val, n = 1] = f(x); if (!k) return; const o = g.get(k) || {t, sum: 0, n: 0}; o.sum += val; o.n += n; g.set(k, o); }); return [...g.values()].sort((a, b) => b.sum - a.sum || b.n - a.n); };
  const clients = group(P, ({v, c}) => [low(v.client?.name), clean(v.client?.name), c.total]).map(o => ({...o, s: plural(o.n, 'job')}));
  const packs = group(P.flatMap(({v}) => (v.items || []).map(i => ({i, v}))), ({i, v}) => [low(i.name) && [v.brand, low(i.name), low(i.sub)].join('|'), JSON.stringify([clean(i.name), U.brand ? '' : brand(v.brand).short, clean(i.sub)]), N(i.qty) * N(i.price), i.cont ? 0 : N(i.qty)]).slice(0, 5).map(o => { const [t, ...x] = JSON.parse(o.t); return {...o, t, s: [...x, `${nf.format(o.n)} sold`].filter(Boolean).join(' • ')}; });
  const total = sum(P), brands = P.length ? IDS.map(b => { const l = P.filter(x => x.v.brand === b), s = sum(l); return {t: brand(b).name, sum: s, s: `${plural(l.length, 'job')} • ${total ? Math.round(s / total * 100) : 0}%`}; }).sort((a, b) => b.sum - a.sum) : [];
  const months = Array.from({length: U.period === 'm12' || U.period === 'all' ? 12 : 6}, (_, i, n = U.period === 'm12' || U.period === 'all' ? 12 : 6) => { const k = addM(now, i - n + 1), l = J.filter(x => x.v.date.slice(0, 7) === k); return {...mon(k), sum: sum(l), n: l.length}; });
  const seen = new Set(), ev = [];
  J.forEach(({v}) => (v.items || []).forEach(i => { const k = [v.brand, low(v.client?.name), i.date].join('|'); if (!i.date || i.date < today() || seen.has(k)) return; seen.add(k); ev.push({id: v.id, date: i.date, name: clean(v.client?.name) || 'No name', t: [brand(v.brand).short, clean(i.name)].filter(Boolean).join(' • ')}); }));
  ev.sort((a, b) => a.date.localeCompare(b.date));
  const events = Array.from({length: 6}, (_, i) => { const k = addM(now, i); return {...mon(k), n: ev.filter(e => e.date.slice(0, 7) === k).length}; });
  const Q = mine(vals('quotes')).filter(q => !q.sample && inP(q.date));
  return {any: real.length + mine(vals('quotes')).filter(q => !q.sample).length, sum: total, prev: len ? sum(J.filter(x => inP(x.v.date, 1))) : 0, count: real.filter(v => inP(v.date)).length, jobs: P.length, clients, repeat: clients.filter(c => c.n > 1).length, packs, brands, months, events, next: ev.slice(0, 5), quotes: Q.length, won: Q.filter(invoiced).length};
};

/* ---------- Layar ---------- */
const V = {
  beranda() {
    const a = mine(vals('invoices')), jobs = jobsOf(a), sum = (l, k) => l.reduce((s, x) => s + x.c[k], 0);
    const rows = U.tab === 'quote' ? newest('quotes').slice(0, 8).map(quoRow) : U.tab === 'receipt' ? newest('receipts').slice(0, 8).map(recRow) : invs().slice(0, 8).map(invRow);
    return `<section class="hero"><div class="flex"><button class="pick" data-a="pickBrand" aria-label="Switch brand">${ic('building-2')}<span class="cut">${U.brand ? esc(brand(U.brand).name) : 'All'}</span>${ic('chevron-down')}</button><span class="brandmark"><span>Kwarta</span>${LOGO}</span></div>
    <div class="total"><button data-a="allInv"><span>Total invoices</span><b class="num">${a.length}</b><span class="num grow r">${hideTotal ? '<span aria-label="Amount hidden">Rp ••••••••</span>' : rp(sum(jobs, 'total'))}</span></button><button class="eye" data-a="eye" aria-label="${hideTotal ? 'Show' : 'Hide'} total amount">${ic(hideTotal ? 'eye-off' : 'eye')}</button></div></section>
    <div class="tiles">${[['newInv', 'file-plus-2', 'Create Invoice', ' main'], ['go', 'file-text', 'Quotation', '', 'quotation'], ['go', 'receipt', 'Receipt', '', 'kwitansi'], ['go', 'package', 'Package', '', 'paket'], ['go', 'users', 'Clients', '', 'klien']].map(([x, i, t, c = '', v = '']) => `<button class="tile${c}" data-a="${x}" data-v="${v}"><span>${ic(i)}</span>${t}</button>`).join('')}</div>
    ${window.KWARTA_LOCAL && !Object.keys(S.brands).length ? '<div class="note"><span class="grow">Bring in your bank details, clients and invoices from a Kwarta backup file.</span><button data-a="restore">Import</button></div>' : ''}
    <h2>Recent transactions</h2><div class="pills">${pill('tab', 'all', U.tab, 'All invoices')}${pill('tab', 'quote', U.tab, 'Quotation')}${pill('tab', 'receipt', U.tab, 'Receipt')}</div><div class="list">${rows.join('') || (U.tab === 'quote' ? empty('file-text', 'No quotations yet', 'Tap Quotation above to make one.') : U.tab === 'receipt' ? empty('receipt', 'No receipts yet', 'Tap Receipt above to make one.') : empty('file-text', 'No invoices yet', 'Tap Create Invoice to get started.'))}</div>`;
  },
  invoice() {
    return topTab('Invoices', `<button class="round" data-a="newInv" aria-label="Create invoice">${ic('plus')}</button>`) + `<div class="search">${ic('search')}<input id="q" type="search" placeholder="Search client or number" aria-label="Search client or number" value="${esc(U.q)}"></div>${brandPills('brand', U.brand, 1)}<div class="list" id="list">${invList()}</div>`;
  },
  report() {
    const R = report(), T = {month: 'This month', m6: 'Last 6 months', m12: 'Last 12 months', all: 'All time'}, P = {month: 'Last month', m6: 'Previous 6 months', m12: 'Previous 12 months'};
    const head = topTab('Report', `<button class="round" data-a="eye" aria-label="${hideTotal ? 'Show' : 'Hide'} amounts">${ic(hideTotal ? 'eye-off' : 'eye')}</button>`) + brandPills('brand', U.brand, 1) + `<div class="seg per" role="group" aria-label="Period">${[['month', 'Month'], ['m6', '6 months'], ['m12', '12 months'], ['all', 'All']].map(([k, t]) => `<button data-a="period" data-v="${k}" aria-pressed="${U.period === k}">${t}</button>`).join('')}</div>`;
    if (!R.any) return head + `<div style="padding-top:10vh">${empty('chart-column', 'No analytics yet', 'Create an invoice and the numbers will appear here.')}</div>`;
    const max = Math.max(1, ...R.months.map(m => m.sum)), cur = R.months.find(m => m.k === U.rm) || R.months.at(-1), emax = Math.max(1, ...R.events.map(m => m.n));
    const cols = (a, f, h, sel) => `<div class="cols">${a.map(m => f(m, h(m), sel === m.k)).join('')}</div>`;
    const hb = (a, none) => { const top = Math.max(1, ...a.map(x => x.sum)); return a.length ? a.map(x => `<div class="hb"><div><b>${esc(x.t)}</b><span class="num">${money(x.sum)}</span></div><i><u style="width:${x.sum ? Math.max(1.5, x.sum / top * 100) : 0}%"></u></i><small>${esc(x.s)}</small></div>`).join('') : `<p class="mut sm">${none}</p>`; };
    const stat = (t, v, h) => `<div class="card stat"><span>${t}</span><b class="num">${v}</b><small>${h}</small></div>`, noPeriod = 'No invoices in this period.';
    return head + `<div class="card" style="margin-top:14px"><span class="mut sm">Invoice value, ${T[U.period].toLowerCase()}</span><p class="big num">${money(R.sum)}</p>${R.prev > 0 ? `<p class="mut sm">${P[U.period]}: <span class="num">${money(R.prev)}</span></p>` : ''}</div>
    <div class="stats">${stat('Invoices', R.count, 'created')}${stat('Average', money(R.jobs ? R.sum / R.jobs : 0), 'per job')}${stat('Clients', R.clients.length, R.repeat ? `${plural(R.repeat, 'repeat client')}` : 'no repeat clients yet')}${stat('Quotations', R.quotes ? `${R.won} of ${R.quotes}` : '0', R.quotes ? 'became invoices' : 'none in this period')}</div>
    <h2>Invoice value by month</h2><div class="card"><div class="flex" aria-live="polite"><span class="grow mut sm">${cur.long}<br>${plural(cur.n, 'job')}</span><b class="num mid">${money(cur.sum)}</b></div>
    ${cols(R.months, (m, h, on) => `<button id="rm-${m.k}" data-a="rmonth" data-v="${m.k}" aria-pressed="${on}" aria-label="${m.long}: ${hideTotal ? 'amount hidden' : rp(m.sum)}, ${plural(m.n, 'job')}"><span class="plot"><i style="height:${h}%"></i></span><small>${m.t}</small></button>`, m => m.sum ? Math.max(2, m.sum / max * 100) : 0, cur.k)}
    <button class="more" data-a="months">See all months</button></div>
    ${U.brand ? '' : `<h2>By brand</h2><div class="card">${hb(R.brands, noPeriod)}</div>`}
    <h2>Top packages</h2><div class="card">${hb(R.packs, noPeriod)}${R.packs.length ? '<p class="hint">Before discount and tax.</p>' : ''}</div>
    <h2>Top clients</h2><div class="card">${hb(R.clients.slice(0, 5), noPeriod)}</div>
    <h2>Upcoming events</h2><div class="card"><span class="mut sm">Events per month, next 6 months</span>${cols(R.events, (m, h) => `<div role="img" aria-label="${m.long}: ${plural(m.n, 'event')}"><span class="plot low"><em>${m.n}</em><i style="height:${h}%"></i></span><small>${m.t}</small></div>`, m => m.n ? m.n / emax * 74 : 0)}
    ${R.next.length ? `<div class="list">${R.next.map(e => `<div class="item"><button class="row" data-a="open" data-id="${esc(e.id)}"><b class="cut">${esc(e.name)}</b><span class="num sm">${tgl(e.date)}</span><small class="cut">${esc(e.t)}</small></button></div>`).join('')}</div>` : '<p class="hint">Fill in the event date on an invoice to see it here.</p>'}</div>`;
  },
  menu() {
    const mi = (a, v, i, t, c = '', s = '') => `<button data-a="${a}" data-v="${v}" class="${c}"><span class="ic">${ic(i)}</span><span class="grow">${t}${s ? `<br><span class="mut sm">${s}</span>` : ''}</span>${ic('chevron-right')}</button>`;
    return topTab('Menu') + `<h2 style="margin-top:6px">Brand settings</h2><div class="card menu">${IDS.map(i => { const b = brand(i), miss = [!b.logo && 'logo', !b.bankNo && 'bank account'].filter(Boolean); return `<button data-a="editBrand" data-v="${i}"><span class="ic">${b.logo ? `<img src="${esc(b.logo)}" alt="">` : esc(b.short.slice(0, 2))}</span><span class="grow">${esc(b.name)}<br><span class="mut sm">${miss.length ? 'Missing: ' + miss.join(', ') : 'Ready to use'}</span></span>${ic('chevron-right')}</button>`; }).join('')}</div>
    <h2>Export</h2><div class="card menu">${mi('csv', '', 'file-spreadsheet', 'Download invoice list', '', 'CSV, opens in Excel')}${mi('backup', '', 'database', 'Download backup', '', 'All data in one file')}${window.KWARTA_LOCAL ? mi('restore', '', 'upload', 'Import data', '', 'From a Kwarta backup file') : ''}${hasSample() ? mi('wipe', '', 'trash-2', 'Delete sample data', 'red') : ''}</div>`;
  },
  quotation() {
    const a = newest('quotes');
    return top('Quotations', `<button class="round" data-a="newQuote" aria-label="New quotation">${ic('plus')}</button>`) + `<button class="btn" data-a="newQuote" style="margin-bottom:14px">${ic('plus')}New quotation</button>` + brandPills('brand', U.brand, 1) + `<div class="list">${a.map(quoRow).join('') || empty('file-text', 'No quotations yet', 'Send a price offer first, then turn it into an invoice.')}</div>`;
  },
  kwitansi() {
    const a = newest('receipts');
    return top('Receipts', `<button class="round" data-a="newRec" aria-label="New receipt">${ic('plus')}</button>`) + `<button class="btn" data-a="newRec" style="margin-bottom:14px">${ic('plus')}New receipt</button>` + brandPills('brand', U.brand, 1) + `<div class="list">${a.map(recRow).join('') || empty('receipt', 'No receipts yet', 'Give clients proof of payment, from an invoice or written from scratch.')}</div>`;
  },
  'form-receipt'() {
    const d = U.form.data;
    return top(U.form.isNew ? 'New receipt' : 'Edit receipt', `<button class="round" data-a="preview" aria-label="Preview">${ic('eye')}</button>`) + brandPills('formBrand', d.brand) + `<button class="btn alt" style="margin-top:14px" data-a="pickInv">${ic('file-text')}Fill from an invoice</button>
    <div class="card" style="margin-top:14px">${fld('no', 'Receipt number')}${fld('date', 'Date received', {type: 'date'})}${d.invoiceNo ? `<p class="hint">Linked to invoice ${esc(d.invoiceNo)}</p>` : ''}</div>
    <h2>Payment</h2><div class="card">${fld('client.name', 'Received from')}${fld('client.phone', 'WhatsApp number', {type: 'tel', ph: '0812…'})}${fld('amount', 'Amount (Rp)', {money: 1})}<p class="hint" id="words">${N(d.amount) ? esc(words(d.amount)) : ''}</p>${fld('purpose', 'For payment of', {area: 1})}<div class="f"><span class="lab">Payment method</span>${seg('method', [['Bank transfer', 'Transfer'], ['Cash', 'Cash']])}</div></div>` + bar('Save receipt');
  },
  klien() { const a = vals('clients').sort((x, y) => x.name.localeCompare(y.name)); return top('Clients', `<button class="round" data-a="newClient" aria-label="Add client">${ic('plus')}</button>`) + `<div class="list">${a.map(c => `<div class="item"><button class="row" data-a="editClient" data-id="${esc(c.id)}"><b class="cut">${esc(c.name)}</b><span class="mut sm">${vals('invoices').filter(v => v.clientId === c.id).length} ${vals('invoices').filter(v => v.clientId === c.id).length === 1 ? 'invoice' : 'invoices'}</span><small class="cut">${esc([c.phone, c.email].filter(x => x && x !== '-').join(' • ') || 'No contact details')}</small></button></div>`).join('') || empty('users', 'No clients yet', 'Clients are also saved automatically when you create an invoice.')}</div>`; },
  paket() { const a = mine(vals('packages')).sort((x, y) => (x.brand + x.name).localeCompare(y.brand + y.name)); return top('Package', `<button class="round" data-a="newPkg" aria-label="Add package">${ic('plus')}</button>`) + brandPills('brand', U.brand, 1) + `<div class="list">${a.map(c => `<div class="item"><button class="row" data-a="editPkg" data-id="${esc(c.id)}"><b class="cut">${esc(c.name)}</b><span class="num">${rp(c.price)}</span><small class="cut">${esc(brand(c.brand).short)}${c.sub ? ' • ' + esc(c.sub) : ''}${c.detail ? ' • ' + esc(c.detail.split('\n').filter(Boolean).length) + ' details' : ''}</small></button></div>`).join('') || empty('package', 'No packages yet', 'Save a package once, then reuse it on any invoice.')}</div>`; },
  'form-klien'() { return top(U.form.isNew ? 'New client' : 'Edit client', delBtn()) + `<div class="card">${fld('name', 'Name')}${fld('phone', 'WhatsApp number', {type: 'tel', ph: '0812…'})}${fld('email', 'Email', {type: 'email'})}${fld('address', 'Address', {area: 1})}</div>` + bar('Save client'); },
  'form-paket'() { return top(U.form.isNew ? 'New package' : 'Edit package', delBtn()) + brandPills('formBrand', U.form.data.brand) + `<div class="card" style="margin-top:14px">${fld('name', 'Service name', {ph: 'Example: Wedding Content Creator'})}${fld('sub', 'Package name', {ph: 'Example: Premium Package'})}${fld('price', 'Price (Rp)', {money: 1})}${U.form.data.brand === 'lov' ? detailRows('detail', U.form.data.detail) : fld('detail', 'Package details', {area: 1, ph: 'One detail per line'})}</div>` + bar('Save package'); },
  'form-quote'() { return V['form-invoice'](); },
  'form-invoice'() {
    U.form.data.dpStage ||= 'deposit'; const d = U.form.data, b = brand(d.brand), qu = U.form.kind === 'quote', T = qu ? 'quotation' : 'invoice';
    return top((U.form.isNew ? 'New ' : 'Edit ') + T, `<button class="round" data-a="preview" aria-label="Preview">${ic('eye')}</button>`) + brandPills('formBrand', d.brand) +
    `<div class="card" style="margin-top:14px">${fld('no', qu ? 'Quotation number' : 'Invoice number')}<div class="two">${fld('date', 'Date', {type: 'date'})}${fld('due', qu ? 'Valid until' : 'Due date', {type: 'date'})}</div></div>
    <div class="h"><h2>Client</h2><button data-a="pickClient">${ic('users')}Choose client</button></div><div class="card">${fld('client.name', 'Client name')}${fld('client.phone', 'WhatsApp number', {type: 'tel', ph: '0812…'})}${fld('client.email', 'Email', {type: 'email'})}${fld('client.address', 'Address', {area: 1})}</div>
    <div class="h"><h2>Items</h2>${d.brand === 'lov' ? '' : `<button data-a="pickPkg">${ic('package')}Use package</button>`}</div>${U.errs.items ? `<p class="err" style="margin:0 0 8px">${U.errs.items}</p>` : ''}
    ${d.items.map((it, i) => `<div class="card it"><div class="flex"><span class="mut sm grow">${it.cont ? 'Extra date, same item' : 'Item ' + d.items.slice(0, i + 1).filter(x => !x.cont).length}</span>${d.items.length > 1 ? `<button class="round" data-a="rmItem" data-v="${i}" aria-label="Remove ${it.cont ? 'extra date' : 'item'}">${ic('trash-2')}</button>` : ''}</div>${it.cont ? '' : (d.brand === 'lov' ? pkgField(it, i) : '') + fld(`items.${i}.name`, 'Service name', {ph: 'Example: Wedding Content Creator'}) + (d.brand === 'lov' ? detailRows(`items.${i}.detail`, it.detail) : fld(`items.${i}.sub`, 'Package name', {ph: 'Example: Premium Package'}) + fld(`items.${i}.detail`, 'Package details', {area: 1, ph: 'One detail per line'}))}${fld(`items.${i}.date`, 'Event date', {type: 'date'})}${d.brand === 'lov' ? '' : `<button class="btn alt" style="margin-top:10px" data-a="addDate" data-v="${i}">${ic('calendar-plus')}Add another date</button>`}${fld(`items.${i}.info`, 'Venue, event, and time', {area: 1, ph: 'One per line'})}${fld(`items.${i}.qty`, 'Quantity', {num: 1})}${fld(`items.${i}.price`, 'Price (Rp)', {money: 1})}</div>`).join('')}
    <button class="btn alt" style="margin-top:12px" data-a="addItem">${ic('plus')}Add item</button>
    <h2>Payment</h2><div class="card">${sw('dpOn', 'Require a deposit', 'Bill part now and the balance later')}${d.dpOn ? `<div class="two" style="align-items:end">${fld('dpVal', d.dpType === 'pct' ? 'Deposit (%)' : 'Deposit (Rp)', d.dpType === 'pct' ? {num: 1} : {money: 1})}${seg('dpType', [['pct', '%'], ['rp', 'Rp']])}</div>${qu ? '' : `<div class="f"><span class="lab">This invoice bills</span>${seg('dpStage', [['deposit', 'Deposit'], ['balance', 'Final payment']])}<p class="hint">${d.dpStage === 'balance' ? 'Total minus the deposit your client already paid.' : 'Only the deposit amount.'}</p></div>`}` : ''}
    <div class="two" style="align-items:end">${fld('disc', d.discType === 'pct' ? 'Discount (%)' : 'Discount (Rp)', d.discType === 'pct' ? {num: 1} : {money: 1})}${seg('discType', [['rp', 'Rp'], ['pct', '%']])}</div>${fld('tax', 'Tax (%)', {num: 1})}</div>
    ${qu ? `<h2>Notes</h2><div class="card">${fld('notes', 'Notes for the client', {area: 1})}</div>` : ''}<h2>Summary</h2><div class="card" id="sums">${sums()}</div>
    <div class="bar"><div><span><span class="mut sm">Total</span><br><b class="num" id="tot" style="font-weight:600;font-size:17px">${rp(calc(d).total)}</b></span><button class="btn" data-a="save">Save ${T}</button></div></div>`;
  },
  'form-brand'() {
    const d = U.form.data;
    const pic = (k, l, h) => `<div class="f"><span class="lab">${l}</span><div class="flex">${d[k] ? `<img src="${esc(d[k])}" alt="Current ${l}" style="height:56px;max-width:120px;object-fit:contain;background:#fff;border-radius:8px;padding:4px">` : ''}<button class="btn alt" data-a="pickImg" data-v="${k}">${ic('upload')}${d[k] ? 'Replace' : 'Upload'}</button>${d[k] ? `<button class="round" data-a="rmImg" data-v="${k}" aria-label="Remove ${l}">${ic('trash-2')}</button>` : ''}</div><p class="hint">${h}</p></div>`;
    return top(brand(U.form.id).short, `<button class="round" data-a="previewBrand" aria-label="Preview">${ic('eye')}</button>`) + `<div class="card">${pic('logo', 'Logo', 'A PNG with a transparent background looks best.')}${fld('name', 'Business name')}</div>
    <h2>Invoice number</h2><div class="card">${fld('prefix', 'Number prefix', {hint: 'Always 3 letters. Example: ' + esc(DEF[U.form.id].prefix) + '001'})}${fld('lastNo', 'Last number used', {num: 1, hint: 'The next invoice continues from here.'})}</div>
    <h2>Payment information</h2><div class="card">${fld('bankName', 'Bank name')}${fld('bankHolder', 'Account name')}${fld('bankNo', 'Account number')}${fld('dpPct', 'Default deposit (%)', {num: 1})}</div>
    <h2>Terms and conditions</h2><div class="card">${fld('terms', 'Terms', {area: 1, hint: 'One per line. Numbers are added automatically.'})}</div>
    <h2>Footer</h2><div class="card">${fld('footer', 'Thank you message')}${fld('website', 'Website')}${fld('instagram', 'Instagram', {ph: '@'})}${fld('email', 'Email', {type: 'email'})}${fld('phone', 'Phone', {type: 'tel'})}</div>
    <h2>Signature</h2><div class="card">${pic('sign', 'Signature image', 'Used on receipts only. A PNG with a transparent background looks best.')}${sw('showSign', 'Show signature on receipts')}</div>` + bar('Save settings');
  },
  pratinjau() {
    const f = U.form; let v, b, s = '';
    if (f?.kind === 'brand') { b = {...f.data}; v = {...newInvoice(1), brand: f.id, no: b.prefix + '001', client: {name: 'Client Name', address: 'Client address'}, dpOn: false, items: [newItem({name: 'Service name', sub: 'Package name', detail: 'First detail\nSecond detail\nThird detail', date: today(), info: 'Event venue', price: 10000000})]}; s = 'This invoice shows sample content only.'; }
    else if (hasNo(f?.kind)) { v = {...f.data, [f.kind]: true}; b = brand(v.brand); } else return V.beranda();
    return top('Preview') + (s ? `<p class="mut sm" style="text-align:center">${s}</p>` : '') + pagesHTML(v, b);
  },
};
const delBtn = () => U.form.isNew ? '' : `<button class="round" data-a="askDel" aria-label="Delete">${ic('trash-2')}</button>`;
const pagesHTML = (v, b) => { try { const L = layoutInvoice(v, b, calc(v)); return L.map((p, i) => `<div class="page" role="img" aria-label="Page ${i + 1} of ${esc(v.no)}">${pageSVG(p, L.h)}</div>`).join(''); } catch (e) { console.error(e); return empty('circle-alert', 'Preview failed', 'Replace the logo and try again.'); } };
const sums = () => { const c = calc(U.form.data), r = (k, v, b = '') => `<div class="sum ${b}"><span>${k}</span><span class="num">${v}</span></div>`; return (c.disc ? r('Discount', '- ' + rp(c.disc)) : '') + (c.tax ? r('Tax', rp(c.tax)) : '') + (c.dp ? r('Deposit', rp(c.dp)) + r('Balance', rp(c.total - c.dp)) : '') + r('Total', rp(c.total), 'big'); };
const hasSample = () => ['clients', 'packages', 'invoices', 'quotes', 'receipts'].some(k => Object.values(S[k]).some(v => v.sample));
const invList = () => {
  const q = U.q.trim().toLowerCase(), a = invs().filter(v => { return (!q || (v.client.name + ' ' + v.no + ' ' + v.items.map(i => i.info || '').join(' ')).toLowerCase().includes(q)); });
  return a.map(invRow).join('') || (q ? empty('search', 'Nothing found', 'Try another name or number.') : empty('file-text', 'No invoices yet', 'Tap the plus button at the top right.'));
};
const detail = id => {
  const v = S.invoices[id]; if (!v) return top('Invoice') + empty('circle-alert', 'Invoice not found', 'It may have been deleted.');
  const c = calc(v), b = brand(v.brand);
  return top('Invoice details', `<button class="round" data-a="invMenu" data-id="${esc(id)}" aria-label="More options">${ic('ellipsis-vertical')}</button>`) +
  `
  <h2>Preview</h2>${pagesHTML(v, b)}<div class="bar"><div class="duo"><button class="btn" data-a="pdf" data-id="${esc(id)}">${ic('download')}Download PDF</button><button class="btn white" data-a="editInv" data-id="${esc(id)}">${ic('pencil')}Edit</button></div></div>`;
};

const recDetail = id => {
  const v = getDoc(id); if (!v) return top('Receipt') + empty('circle-alert', 'Receipt not found', 'It may have been deleted.');
  return top('Receipt details', `<button class="round" data-a="invMenu" data-id="${esc(id)}" aria-label="More options">${ic('ellipsis-vertical')}</button>`) +
  `
  ${v.invoiceId && S.invoices[v.invoiceId] ? `<button class="btn alt" style="margin-top:14px" data-a="open" data-id="${esc(v.invoiceId)}">${ic('file-text')}View invoice</button>` : ''}
  <h2>Preview</h2>${pagesHTML(v, brand(v.brand))}<div class="bar"><div class="duo"><button class="btn" data-a="pdf" data-id="${esc(id)}">${ic('download')}Download PDF</button><button class="btn white" data-a="editInv" data-id="${esc(id)}">${ic('pencil')}Edit</button></div></div>`;
};
const quoteDetail = id => {
  const v = getDoc(id); if (!v) return top('Quotation') + empty('circle-alert', 'Quotation not found', 'It may have been deleted.');
  const c = calc(v), b = brand(v.brand);
  return top('Quotation details', `<button class="round" data-a="invMenu" data-id="${esc(id)}" aria-label="More options">${ic('ellipsis-vertical')}</button>`) +
  `
  <button class="btn alt" style="margin-top:14px" ${invoiced(v) ? `data-a="open" data-id="${esc(v.invoiceId)}">${ic('file-text')}View invoice` : `data-a="toInvoice" data-id="${esc(id)}">${ic('file-plus-2')}Create invoice from this`}</button>
  <h2>Preview</h2>${pagesHTML(v, b)}<div class="bar"><div class="duo"><button class="btn" data-a="pdf" data-id="${esc(id)}">${ic('download')}Download PDF</button><button class="btn white" data-a="editInv" data-id="${esc(id)}">${ic('pencil')}Edit</button></div></div>`;
};

/* ---------- Gambar layar ---------- */
let last = '';
const render = () => {
  const r = route(), y = scrollY;
  if (!ready) { app.innerHTML = `<p class="boot">${fail || 'Loading data…'}</p>`; $('#tabs').hidden = true; return; }
  const kind = Object.keys(FORMS).find(k => FORMS[k] === r);
  if (kind && U.form?.kind !== kind) { swap('beranda'); return; }
  const act = document.activeElement, fid = app.contains(act) ? act.id : '';
  app.innerHTML = (U.stale ? '<div class="note" style="margin-top:12px">Not connected to the internet. What you see may be out of date.</div>' : '') + (r.startsWith('inv-') ? detail(r.slice(4)) : r.startsWith('quo-') ? quoteDetail(r.slice(4)) : r.startsWith('rec-') ? recDetail(r.slice(4)) : (V[r] || V.beranda)());
  const tabs = {beranda: ['house', 'Home'], invoice: ['file-text', 'Invoices'], report: ['chart-column', 'Report'], menu: ['menu', 'Menu']}, on = r in tabs || !(r in V || /^(inv|quo|rec)-/.test(r));
  $('#tabs').hidden = !on && !['quotation', 'klien', 'paket', 'kwitansi'].includes(r);
  $('#tabs').innerHTML = Object.entries(tabs).map(([k, [i, t]]) => `<button data-a="tabgo" data-v="${k}"${k === r ? ' aria-current="page"' : ''}>${ic(i)}${t}</button>`).join('');
  if (last === r) { scrollTo(0, y); if (fid) document.getElementById(fid)?.focus({preventScroll: true}); } else scrollTo(0, 0);
  last = r;
};
let rq = 0; const dataChanged = () => { if (route().startsWith('form-') || route() === 'pratinjau') return; if (route() === 'invoice' && document.activeElement?.id === 'q') { $('#list').innerHTML = invList(); return; } cancelAnimationFrame(rq); rq = requestAnimationFrame(render); };

/* ---------- Lembar bawah ---------- */
const openSheet = (title, html) => { sheet.innerHTML = `<div class="sh"><header><h2 id="sheet-title">${esc(title)}</h2><button class="round" data-a="closeSheet" aria-label="Close">${ic('x')}</button></header>${html}</div>`; if (!sheet.open) sheet.showModal(); };
const closeSheet = () => { document.body.append($('#toast')); sheet.close(); };
const confirmSheet = (t, s, label, fn) => { sheetFn = fn; openSheet(t, `<p class="mut" style="margin:4px 0 18px">${s}</p><button class="btn del" data-a="doConfirm">${label}</button><button class="btn alt" data-a="closeSheet">Cancel</button>`); };
const menuSheet = (t, rows) => openSheet(t, `<div class="menu" style="padding:0">${rows.map(([a, v, i, l, c = '', id = '']) => `<button data-a="${a}" data-v="${esc(v)}" data-id="${esc(id)}" class="${c}"><span class="ic">${ic(i)}</span><span class="grow">${l}</span></button>`).join('')}</div>`);

/* ---------- Berkas ---------- */
const file = v => (`${v.receipt ? 'Receipt' : v.quote ? 'Quotation' : 'Invoice'} ${brand(v.brand).short} ${v.no} - ${v.client.name || ''}`).replace(/[\\/:*?"<>|]+/g, '-').trim();
const saveFile = async (filename, data) => {
  if (!dl) { toast('Downloads are not available in this view. Try opening it in Chrome.'); return; }
  try { await dl.save({filename, data}); toast('File saved.'); } catch (e) { toast(e?.code === 'declined' ? 'Download cancelled.' : e?.code === 'rate_limited' ? 'Wait a moment and try again.' : e?.code === 'host_unavailable' ? 'This app cannot save files yet. Open the link in Chrome.' : 'The file could not be saved. Try again.'); }
};
const waNum = p => { const d = String(p || '').replace(/\D/g, ''); return d.startsWith('0') ? '62' + d.slice(1) : d.startsWith('8') ? '62' + d : d; };
const loadImg = async (f, k) => {
  const url = URL.createObjectURL(f), im = new Image(); im.src = url;
  try { await im.decode(); } catch { toast('The image could not be read. Use PNG or JPG.'); return; } finally { URL.revokeObjectURL(url); }
  const W = im.naturalWidth || 400, H = im.naturalHeight || 400; let m = Math.min(1, 640 / Math.max(W, H)), out, w, h;
  do { const cv = document.createElement('canvas'); w = cv.width = Math.max(1, Math.round(W * m)); h = cv.height = Math.max(1, Math.round(H * m)); cv.getContext('2d').drawImage(im, 0, 0, w, h); out = cv.toDataURL('image/png'); m *= .8; } while (out.length > 95000 && w > 60);
  Object.assign(U.form.data, {[k]: out, [k + 'W']: w, [k + 'H']: h}); keep(); render();
};

/* ---------- Simpan formulir ---------- */
const check = () => {
  const {kind, data: d, id} = U.form, e = {};
  if (isDoc(kind)) {
    if (!d.no.trim()) e.no = 'Enter a number.'; else if (vals(COL[kind]).some(v => v.id !== id && v.no === d.no.trim())) e.no = 'This number is already in use.';
    if (!d.client.name.trim()) e['client.name'] = 'Enter the client name.'; if (!d.date) e.date = 'Enter a date.';
    if (d.due && d.date && d.due < d.date) e.due = 'This is earlier than the document date.';
    d.items.forEach((i, n) => { if (!i.cont && !i.name.trim()) e[`items.${n}.name`] = 'Enter a package or service name.'; if (!(N(i.qty) > 0)) e[`items.${n}.qty`] = 'Must be more than 0.'; });
    if (!calc(d).sub) e.items = 'The total is still Rp 0. Enter a price.';
    if (d.dpOn && d.dpType === 'pct' && N(d.dpVal) > 100) e.dpVal = 'Maximum 100%.'; if (d.discType === 'pct' && N(d.disc) > 100) e.disc = 'Maximum 100%.';
  } else if (kind === 'receipt') { if (!d.no.trim()) e.no = 'Enter a number.'; else if (vals('receipts').some(v => v.id !== id && v.no === d.no.trim())) e.no = 'This number is already in use.'; if (!d.client.name.trim()) e['client.name'] = 'Enter who paid.'; if (!N(d.amount)) e.amount = 'Enter the amount.'; if (!d.purpose.trim()) e.purpose = 'Enter what the payment is for.'; if (!d.date) e.date = 'Enter a date.'; }
  else { if (!d.name.trim()) e.name = 'Name is required.'; if (kind === 'brand') { const p = String(d.prefix || '').replace(/[^a-z]/gi, '').toUpperCase(); if (p.length === 3) d.prefix = p + '-'; else e.prefix = 'Use exactly 3 letters.'; } }
  U.errs = e; return !Object.keys(e).length;
};
const save = async el => {
  const f = U.form; if (!check()) { render(); const b = app.querySelector('.bad,.err'); b?.scrollIntoView({block: 'center'}); b?.focus?.({preventScroll: true}); toast('Some fields need your attention.'); return; }
  const d = copy(f.data);
  const tidy = v => linesOf(v).map(x => x.trim()).filter(Boolean).join('\n'); if (d.items) d.items.forEach(i => { i.detail = tidy(i.detail); }); if (f.kind === 'package') d.detail = tidy(d.detail);
  const ok = await saving(el, async () => {
    if (d.client || f.kind === 'client') { const o = d.client || d; for (const k of ['phone', 'email', 'address']) if (/^\s*-+\s*$/.test(o[k] || '')) o[k] = ''; }
    if (isDoc(f.kind)) {
      d.no = d.no.trim(); d.client.name = d.client.name.trim(); delete d.autoNo;
      const same = d.clientId && S.clients[d.clientId]?.name === d.client.name ? d.clientId : vals('clients').find(c => c.name.toLowerCase() === d.client.name.toLowerCase() && (!d.client.phone || !c.phone || waNum(c.phone) === waNum(d.client.phone)))?.id;
      d.clientId = same || f.cid || (f.cid = uid()); const old = S.clients[d.clientId] || {}, nc = {...old}; for (const k in d.client) if (d.client[k] || !(k in nc)) nc[k] = d.client[k];
      if (JSON.stringify(nc) !== JSON.stringify(old)) await put('clients/' + d.clientId, nc);
    }
    if (f.kind === 'receipt') { d.no = d.no.trim(); delete d.autoNo; }
    if (f.kind === 'brand') for (const k in d) if (d[k] === DEF[f.id][k]) delete d[k];
    await put(COL[f.kind] + '/' + f.id, d); S[COL[f.kind]][f.id] = d;
    const q = f.kind === 'invoice' && d.quoteId && S.quotes[d.quoteId];
    if (q && q.invoiceId !== f.id) { const n = {...q, invoiceId: f.id}; await put('quotes/' + d.quoteId, n); S.quotes[d.quoteId] = n; }
  });
  if (!ok) return; U.form = null; keep(); toast('Saved.');
  if (hasNo(f.kind) && f.isNew) swap(viewOf[f.kind] + f.id); else back();
};

/* ---------- Tindakan ---------- */
const setPath = (p, v) => { const k = p.split('.'), l = k.pop(); let o = U.form.data; for (const x of k) o = o[x] ??= {}; o[l] = v; };
const getPath = p => p.split('.').reduce((x, k) => x?.[k], U.form.data);
const startDoc = kind => { const f = U.form; if (f?.kind === kind && f.isNew && f.data.client.name) { openSheet('You have an unsaved draft', `<p class="mut" style="margin:4px 0 18px">Draft for ${esc(f.data.client.name)}.</p><button class="btn" data-a="resume">Continue draft</button><button class="btn alt" data-a="fresh" data-v="${kind}">Start new</button>`); } else openForm(kind, newInvoice(false, kind)); };
const A = {
  back, go: e => go(e.v), tabgo: e => { if (e.v !== route()) go(e.v); }, closeSheet,
  newInv: () => startDoc('invoice'), newQuote: () => startDoc('quote'), resume: () => { closeSheet(); go(FORMS[U.form.kind]); }, fresh: e => { closeSheet(); openForm(e.v, newInvoice(false, e.v)); },
  open: e => go((S.quotes[e.id] ? 'quo-' : S.receipts[e.id] ? 'rec-' : 'inv-') + e.id), tab: e => { U.tab = e.v; render(); }, brand: e => { U.brand = e.v; render(); }, allInv: () => { U.q = ''; go('invoice'); },
  period: e => { U.period = e.v; U.rm = ''; render(); $(`[data-a=period][data-v=${e.v}]`)?.focus({preventScroll: true}); },
  rmonth: e => { U.rm = e.v; render(); },
  months: () => openSheet('Invoice value by month', report().months.reverse().map(m => `<div class="sum"><span>${m.long}<br><span class="sm">${plural(m.n, 'job')}</span></span><b class="num">${money(m.sum)}</b></div>`).join('')),
  eye: () => { hideTotal = !hideTotal; try { localStorage.setItem('inv-hide', hideTotal ? '1' : '0'); } catch {} render(); $('.eye')?.focus({preventScroll: true}); },
  pickBrand: () => menuSheet('Show brand', [['setBrand', '', 'building-2', 'All'], ...IDS.map(i => ['setBrand', i, 'building-2', esc(brand(i).name)])]), setBrand: e => { U.brand = e.v; closeSheet(); render(); },
  formBrand: e => { const d = U.form.data, o = d.brand; d.brand = e.v; if (hasNo(U.form.kind) && o !== e.v) { if (d.autoNo) d.no = nextNo(e.v, d.date || today(), U.form.kind); if (d.dpType === 'pct' && N(d.dpVal) === N(brand(o).dpPct)) d.dpVal = brand(e.v).dpPct; } keep(); render(); },
  toggle: e => { setPath(e.p, !e.p.split('.').reduce((x, k) => x[k], U.form.data)); keep(); render(); }, seg: e => { const d = U.form.data; if (d[e.p] === e.v) return; d[e.p] = e.v; if (e.p === 'dpType') d.dpVal = e.v === 'pct' ? 50 : 0; if (e.p === 'discType') d.disc = 0; keep(); render(); },
  addLine: e => { const v = getPath(e.p) || ''; setPath(e.p, v ? v + '\n' : ' '); keep(); render(); document.getElementById(`l-${e.p.replace(/\./g, '-')}-${linesOf(getPath(e.p)).length - 1}`)?.focus(); },
  rmLine: e => { const a = linesOf(getPath(e.p)); a.splice(+e.v, 1); setPath(e.p, a.length ? a.join('\n') || ' ' : ''); keep(); render(); },
  addItem: () => { U.form.data.items.push(newItem()); keep(); render(); $(`#f-items-${U.form.data.items.length - 1}-name`)?.focus(); }, addDate: e => { const a = U.form.data.items, i = +e.v; a.splice(i + 1, 0, newItem({cont: true, qty: a[i].qty, price: a[i].price})); U.errs = {}; keep(); render(); $(`#f-items-${i + 1}-date`)?.focus(); }, rmItem: e => { const a = U.form.data.items, i = +e.v; let n = 1; if (!a[i].cont) while (a[i + n]?.cont) n++; a.splice(i, n); if (!a.length) a.push(newItem()); U.errs = {}; keep(); render(); },
  pickClient: () => { const a = vals('clients').sort((x, y) => x.name.localeCompare(y.name)); a.length ? menuSheet('Choose client', a.map(c => ['useClient', c.id, 'users', esc(c.name) + (c.phone ? `<br><span class="mut sm">${esc(c.phone)}</span>` : '')])) : toast('No saved clients yet. Fill in the details below.'); },
  useClient: e => { const c = S.clients[e.v]; if (c) { U.form.data.client = {name: c.name, phone: c.phone || '', email: c.email || '', address: c.address || ''}; U.form.data.clientId = e.v; delete U.errs['client.name']; keep(); } closeSheet(); render(); },
  pickPkg: () => { const a = vals('packages').filter(p => p.brand === U.form.data.brand); a.length ? menuSheet('Use package: ' + brand(U.form.data.brand).short, a.map(c => ['usePkg', c.id, 'package', esc(c.name) + `<br><span class="mut sm">${c.sub ? esc(c.sub) + ' • ' : ''}${rp(c.price)}</span>`])) : toast('No packages for this brand yet. Add one under Package.'); },
  usePkg: e => { const c = S.packages[e.v], it = U.form.data.items, l = it.findIndex(i => !i.cont && !i.name && !N(i.price)); l >= 0 ? applyPkg(it[l], c, e.v) : it.push(applyPkg(newItem(), c, e.v)); U.errs = {}; keep(); closeSheet(); render(); },
  preview: () => go('pratinjau'), previewBrand: () => go('pratinjau'), save: (e, el) => save(el),
  newClient: () => openForm('client', {name: '', phone: '', email: '', address: ''}), editClient: e => openForm('client', S.clients[e.id], e.id),
  newPkg: () => openForm('package', {brand: U.brand || 'wano', name: '', sub: '', price: 0, detail: ''}), editPkg: e => openForm('package', S.packages[e.id], e.id),
  editBrand: e => openForm('brand', brand(e.v), e.v), editInv: e => { closeSheet(); S.receipts[e.id] ? openForm('receipt', S.receipts[e.id], e.id) : S.quotes[e.id] ? openForm('quote', S.quotes[e.id], e.id) : openForm('invoice', S.invoices[e.id], e.id); },
  newRec: () => openForm('receipt', newReceipt(U.brand || 'wano')),
  pickInv: () => { const a = vals('invoices').sort((x, y) => (y.date + (y.created || '')).localeCompare(x.date + (x.created || ''))); a.length ? menuSheet('Choose invoice', a.map(v => ['useInv', '', 'file-text', `${esc(v.client.name)}, ${rp(calc(v).now)}<br><span class="mut sm">${esc(v.no)} • ${tgl(v.date)}</span>`, '', v.id])) : toast('No invoices yet.'); },
  useInv: e => { const d = U.form.data, n = fromInv({...S.invoices[e.id], id: e.id}); n.date = d.date; if (!U.form.isNew) { n.no = d.no; n.autoNo = false; } U.form.data = {...d, ...n, created: d.created}; U.errs = {}; keep(); closeSheet(); render(); },
  toRec: e => { closeSheet(); openForm('receipt', fromInv({...S.invoices[e.id], id: e.id})); },
  toInvoice: e => { closeSheet(); const {sample, invoiceId, ...o} = copy(S.quotes[e.id]), n = newInvoice(false); openForm('invoice', {...o, no: nextNo(o.brand, n.date), autoNo: true, date: n.date, due: n.due, dpStage: 'deposit', created: n.created, quoteId: e.id}); },
  dup: e => { closeSheet(); const kind = S.quotes[e.id] ? 'quote' : 'invoice', {sample, invoiceId, quoteId, ...o} = copy(S[COL[kind]][e.id]), n = newInvoice(false, kind); openForm(kind, {...o, no: nextNo(o.brand, n.date, kind), autoNo: true, date: n.date, due: n.due, dpStage: 'deposit', created: n.created}); },
  invMenu: e => { const v = getDoc(e.id); if (!v) return; menuSheet(v.no, [...(v.receipt ? [] : v.quote ? (invoiced(v) ? [['open', '', 'file-text', 'View invoice', '', v.invoiceId]] : [['toInvoice', '', 'file-plus-2', 'Create invoice', '', e.id]]) : [['toRec', '', 'receipt', 'Create receipt', '', e.id]]), ['pdf', '', 'download', 'Download PDF', '', e.id], ['jpg', '', 'image', 'Download image', '', e.id], ['editInv', '', 'pencil', 'Edit', '', e.id], ...(v.receipt ? [] : [['dup', '', 'copy', 'Duplicate', '', e.id]]), ['delInv', '', 'trash-2', v.receipt ? 'Delete receipt' : v.quote ? 'Delete quotation' : 'Delete invoice', 'red', e.id]]); },
  delInv: e => { const v = getDoc(e.id), T = v.receipt ? 'receipt' : v.quote ? 'quotation' : 'invoice', C = COL[v.receipt ? 'receipt' : v.quote ? 'quote' : 'invoice']; confirmSheet(`Delete ${T}?`, `${esc(v.no)} for ${esc(v.client.name)}${T === 'invoice' ? ' and its payment records' : ''} will be permanently deleted.`, `Delete ${T}`, async () => { await del(C + '/' + e.id); delete S[C][e.id]; if (route().slice(4) === e.id) back(); }); },
  askDel: () => { const f = U.form; confirmSheet('Delete this record?', 'This cannot be undone. Existing invoices will not change.', 'Delete', async () => { await del(COL[f.kind] + '/' + f.id); delete S[COL[f.kind]][f.id]; U.form = null; keep(); back(); }); },
  doConfirm: async (e, el) => { if (await saving(el, sheetFn)) { closeSheet(); render(); toast(e.v || 'Deleted.'); } },
  pdf: async e => { if (sheet.open) closeSheet(); const v = getDoc(e.id); let b; try { b = makePDF(layoutInvoice(v, brand(v.brand), calc(v)), v.no); } catch (x) { console.error(x); toast('The PDF could not be created. Try replacing the brand logo.'); return; } await saveFile(file(v) + '.pdf', b); },
  jpg: async e => { if (sheet.open) closeSheet(); const v = getDoc(e.id); let b; try { b = await makeJPG(layoutInvoice(v, brand(v.brand), calc(v))); } catch (x) { console.error(x); toast('The image could not be created.'); return; } await saveFile(file(v) + '.jpg', b); },
  csv: () => { const q = s => { s = String(s ?? ''); if (/^[=+\-@\t]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; }; saveFile(`invoice-list-${today()}.csv`, '\ufeff' + [['Brand', 'Number', 'Date', 'Due date', 'Client', 'Total'], ...invs().map(v => { const c = calc(v); return [brand(v.brand).short, v.no, v.date, v.due, v.client.name, c.total]; })].map(r => r.map(q).join(';')).join('\r\n')); },
  // Brand disimpan lengkap (rekening, kontak) supaya cadangan bisa dipulihkan di HP lain; logo bawaan tidak perlu ikut
  backup: () => saveFile(`invoice-backup-${today()}.json`, JSON.stringify({...S, brands: Object.fromEntries(IDS.map(i => { const b = {...brand(i)}; if (b.logo === DEF[i].logo) for (const k of ['logo', 'logoW', 'logoH']) delete b[k]; return [i, b]; }))}, null, 1)),
  restore: () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.id = 'filejson'; i.style.display = 'none'; i.onchange = async () => { const f = i.files[0]; i.remove(); if (!f) return; let j; try { j = JSON.parse(await f.text()); } catch {} const isO = o => o && typeof o === 'object' && !Array.isArray(o), K = Object.keys(S);
    if (!isO(j) || !K.some(k => isO(j[k]))) { toast('This is not a Kwarta backup file.'); return; }
    const L = K.flatMap(k => isO(j[k]) ? Object.entries(j[k]).filter(([id, v]) => /^[\w-]{1,80}$/.test(id) && isO(v) && !v.sample && (k !== 'brands' || DEF[id])).map(([id, v]) => [k, id, v]) : []), n = k => L.filter(x => x[0] === k).length;
    sheetFn = async () => { for (const [k, id, v] of L) { let d = norm(v); if (k === 'brands') { d = {...S.brands[id], ...v}; for (const x in d) if (d[x] === DEF[id][x]) delete d[x]; } await put(k + '/' + id, d); S[k][id] = d; } };
    openSheet('Import data?', `<p class="mut" style="margin:4px 0 18px">${plural(n('invoices'), 'invoice')}, ${plural(n('quotes'), 'quotation')}, ${plural(n('receipts'), 'receipt')}, ${plural(n('clients'), 'client')} and ${plural(n('packages'), 'package')}, plus your brand settings. Records already on this phone stay, unless the file holds a version of the same record.</p><button class="btn" data-a="doConfirm" data-v="Data imported.">Import</button><button class="btn alt" data-a="closeSheet">Cancel</button>`); }; document.body.append(i); i.click(); },
  wipe: () => confirmSheet('Delete sample data?', 'Only sample data is deleted. Records you created and your brand settings stay.', 'Delete sample data', async () => { for (const k of ['invoices', 'quotes', 'clients', 'packages', 'receipts']) for (const id of Object.keys(S[k])) if (S[k][id].sample) { if (k === 'clients' && [...Object.values(S.invoices), ...Object.values(S.quotes)].some(v => !v.sample && v.clientId === id)) { const {sample, ...c} = S.clients[id]; await put('clients/' + id, c); S.clients[id] = c; continue; } await del(k + '/' + id); delete S[k][id]; } }),
  pickImg: e => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/png,image/jpeg,image/webp,image/svg+xml'; i.id = 'filepick'; i.style.display = 'none'; i.onchange = () => { if (i.files[0]) loadImg(i.files[0], e.v); i.remove(); }; document.body.append(i); i.click(); }, rmImg: e => { U.form.data[e.v] = ''; keep(); render(); },
};
document.addEventListener('click', e => { const el = e.target.closest('[data-a]'); if (!el) { if (e.target === sheet) closeSheet(); return; } const f = A[el.dataset.a]; if (f) f({v: el.dataset.v || '', id: el.dataset.id, p: el.dataset.p}, el); });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.matches('[data-money]')) { const r = t.value.length - t.selectionEnd, n = t.value.replace(/\D/g, '').slice(0, 13); t.value = n ? nf.format(+n) : ''; const p = Math.max(0, t.value.length - r); t.setSelectionRange(p, p); }
  if (t.id === 'q') { U.q = t.value; $('#list').innerHTML = invList(); return; }
  if (t.dataset.line && U.form) { const a = linesOf(getPath(t.dataset.p)); a[+t.dataset.line] = t.value.replace(/\n/g, ' ') || (a.length === 1 ? ' ' : ''); setPath(t.dataset.p, a.join('\n')); keep(); return; }
  const p = t.dataset.f; if (!p || !U.form) return;
  setPath(p, 'money' in t.dataset ? +t.value.replace(/\D/g, '') : 'num' in t.dataset ? parseFloat(t.value.replace(',', '.')) || 0 : t.value);
  const d = U.form.data;
  if (hasNo(U.form.kind)) { if (p === 'no') d.autoNo = false; if (p === 'date' && d.autoNo && t.value) { d.no = nextNo(d.brand, t.value, U.form.kind); $('#f-no').value = d.no; } }
  if (p === 'amount' && $('#words')) $('#words').textContent = d.amount ? words(d.amount) : '';
  if (isDoc(U.form.kind)) { $('#sums').innerHTML = sums(); $('#tot').textContent = rp(calc(d).total); }
  if (U.errs[p]) { delete U.errs[p]; t.classList.remove('bad'); t.removeAttribute('aria-invalid'); document.getElementById(t.id + '-e')?.remove(); }
  keep();
});
document.addEventListener('change', e => {
  const i = e.target.dataset.pkg; if (i === undefined || !U.form) return; const it = U.form.data.items[+i], v = e.target.value, c = S.packages[v];
  if (!c) return; applyPkg(it, c, v);
  U.errs = {}; keep(); render();
});
sheet.addEventListener('close', () => document.body.append($('#toast')));
addEventListener('hashchange', () => { if (sheet.open) closeSheet(); render(); });

/* ---------- Mulai ---------- */
const start = async st => {
  try { U.form = st?.form || JSON.parse(localStorage.getItem('inv-draf') || 'null'); if (U.form?.kind === 'brand') U.form = null; if (U.form) U.form.data = norm(U.form.data); } catch {}
  if (st?.brand) U.brand = st.brand;
  render();
  const use = async n => { try { return await window.claude?.use(n) || null; } catch { return null; } };
  use('downloads').then(x => { dl = x; });
  const slow = setTimeout(() => { if (!ready) { fail = 'Your data cannot be reached yet. Check your internet; the app will keep trying.'; render(); } }, 10000);
  db = await use('db');
  if (!db) { clearTimeout(slow); fail = 'Your data could not be opened. Private browsing may be on; open Kwarta in a normal Chrome tab.'; render(); return; }
  const got = new Set(), sure = new Set(), stale = setTimeout(() => { if (ready && sure.size < 6) { U.stale = true; dataChanged(); } }, 10000);
  for (const k of Object.keys(S)) db.collection(k).onSnapshot(s => {
    S[k] = Object.fromEntries(s.docs.map(d => [d.id, norm(d.data())])); got.add(k); if (!s.metadata.fromCache) sure.add(k);
    if (sure.size === 6) { clearTimeout(stale); U.stale = false; }
    if (got.size < 6) return; clearTimeout(slow); if (!ready) { ready = true; render(); } else dataChanged();
  }, () => { clearTimeout(slow); fail = 'The data connection was lost. Close the app and open it again.'; if (!ready) render(); else toast(fail); });
};
window.claude?.hot?.snapshot?.(() => ({form: U.form, brand: U.brand}));
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);
}
