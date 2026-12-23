// Sample data, figures and chart drawing shared by the three mockups.
// Every figure is worked out from the deals below, using the rules in docs/spec.md.
const TODAY = '2026-12-23';
const STAGES = ['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'];
const PROB = { New: 10, Qualified: 25, Proposal: 50, Negotiation: 75, Won: 100, Lost: 0 };
const COLOR = { New: '#06D6A0', Qualified: '#FFC145', Proposal: '#F78C6B', Negotiation: '#118AB2', Won: '#073B4C', Lost: '#CDD8DB' };

// name, organization, stage, value, close date, last open stage (lost deals only)
const deals = [
  ['Warehouse scanners', 'Northwind Foods', 'New', 18500, '2027-02-26'],
  ['Clinic booking setup', 'Alder Health', 'New', 32000, '2027-03-12'],
  ['Fleet tracking pilot', 'Redline Freight', 'New', 12400, '2026-12-18'],
  ['Studio lighting', 'Paper Lantern', 'New', 9800, '2027-02-05'],
  ['Site safety training', 'Corbel Construction', 'New', 21000, '2027-03-19'],
  ['Cold storage monitoring', 'Northwind Foods', 'Qualified', 46000, '2027-02-12'],
  ['Branch network upgrade', 'Tidewater Credit Union', 'Qualified', 58500, '2027-03-05'],
  ['Solar roof survey', 'Brightfield Energy', 'Qualified', 27500, '2027-01-29'],
  ['Learning portal', 'Kestrel Academy', 'Qualified', 34000, '2026-12-11'],
  ['Route planning', 'Redline Freight', 'Qualified', 22000, '2027-02-19'],
  ['Patient records move', 'Alder Health', 'Proposal', 72000, '2027-01-22'],
  ['Office fit-out', 'Corbel Construction', 'Proposal', 64500, '2027-02-02'],
  ['Turbine maintenance', 'Brightfield Energy', 'Proposal', 41000, '2026-12-16'],
  ['Spring catalogue', 'Paper Lantern', 'Proposal', 15800, '2027-01-15'],
  ['Payments gateway', 'Tidewater Credit Union', 'Negotiation', 86000, '2027-01-08'],
  ['Annual support plan', 'Northwind Foods', 'Negotiation', 38500, '2026-12-30'],
  ['Campus Wi-Fi', 'Kestrel Academy', 'Negotiation', 49000, '2026-12-21'],
  ['Packing line controls', 'Osprey Manufacturing', 'Negotiation', 67500, '2027-01-14'],
  ['Tooling refresh', 'Osprey Manufacturing', 'Won', 52000, '2026-12-17'],
  ['Teller tablets', 'Tidewater Credit Union', 'Won', 34500, '2026-12-08'],
  ['Night shift cover', 'Alder Health', 'Won', 19000, '2026-12-03'],
  ['Depot cameras', 'Redline Freight', 'Won', 43000, '2026-11-24'],
  ['Battery storage study', 'Brightfield Energy', 'Won', 37500, '2026-11-10'],
  ['Autumn enrollment', 'Kestrel Academy', 'Won', 28000, '2026-10-22'],
  ['Crane hire tracking', 'Corbel Construction', 'Won', 46500, '2026-10-06'],
  ['Shelf labels', 'Northwind Foods', 'Won', 14000, '2026-10-02'],
  ['Meter rollout', 'Brightfield Energy', 'Won', 61000, '2026-09-17'],
  ['Brand refresh', 'Paper Lantern', 'Won', 22500, '2026-09-03'],
  ['Lab equipment', 'Kestrel Academy', 'Won', 31000, '2026-08-19'],
  ['Trailer sensors', 'Redline Freight', 'Won', 48500, '2026-07-28'],
  ['Ward displays', 'Alder Health', 'Won', 26000, '2026-07-09'],
  ['Loan portal', 'Tidewater Credit Union', 'Won', 57000, '2026-06-18'],
  ['Press repairs', 'Osprey Manufacturing', 'Won', 18000, '2026-06-04'],
  ['Site offices', 'Corbel Construction', 'Won', 39000, '2026-05-21'],
  ['Freezer alarms', 'Northwind Foods', 'Won', 24500, '2026-04-23'],
  ['Exhibition stand', 'Paper Lantern', 'Won', 16500, '2026-04-08'],
  ['Staff training days', 'Kestrel Academy', 'Won', 29000, '2026-03-12'],
  ['Inspection drones', 'Brightfield Energy', 'Won', 33500, '2026-02-17'],
  ['Conveyor belts', 'Osprey Manufacturing', 'Won', 21000, '2026-01-20'],
  ['Mobile app', 'Tidewater Credit Union', 'Lost', 74000, '2026-12-10', 'Negotiation'],
  ['Pharmacy lockers', 'Alder Health', 'Lost', 36000, '2026-11-05', 'Proposal'],
  ['Fuel cards', 'Redline Freight', 'Lost', 17500, '2026-09-24', 'Qualified'],
  ['Window displays', 'Paper Lantern', 'Lost', 11000, '2026-07-15', 'New'],
  ['Robot welding cell', 'Osprey Manufacturing', 'Lost', 92000, '2026-05-13', 'Proposal'],
].map(([name, org, stage, value, close, last], id) => ({ id, name, org, stage, value, close, last }));

// what to do, who with, due date, type
let followUps = [
  ['Chase signed contract', 'Priya Raman, Kestrel Academy', '2026-12-17', 'call'],
  ['Send revised quote', 'Tom Okafor, Brightfield Energy', '2026-12-18', 'email'],
  ['Confirm pilot vehicles', 'Lena Fischer, Redline Freight', '2026-12-21', 'call'],
  ['Go through support terms', 'Marcus Bell, Northwind Foods', '2026-12-23', 'call'],
  ['Share security answers', 'Ana Duarte, Tidewater Credit Union', '2026-12-28', 'email'],
  ['Book site visit', 'Joe Whitlock, Osprey Manufacturing', '2026-12-30', 'call'],
  ['Send migration outline', 'Dr Helen Cho, Alder Health', '2027-01-04', 'email'],
  ['Check floor plans arrived', 'Sam Ortega, Corbel Construction', '2027-01-06', 'note'],
].map(([what, who, due, type], id) => ({ id, what, who, due, type }));

const recent = [
  ['call', 'Talked through payment terms with Ana Duarte', 'Payments gateway', 'Today, 10:42'],
  ['stage', 'Moved from Proposal to Negotiation', 'Packing line controls', 'Yesterday, 16:05'],
  ['email', 'Sent support plan options to Marcus Bell', 'Annual support plan', 'Yesterday, 11:30'],
  ['note', 'Budget is approved for the new year', 'Patient records move', 'Dec 21, 15:12'],
  ['stage', 'Moved from Negotiation to Won', 'Tooling refresh', 'Dec 17, 17:20'],
  ['call', 'Joe Whitlock wants delivery in February', 'Packing line controls', 'Dec 17, 14:02'],
  ['email', 'Sent the first draft of the quote', 'Turbine maintenance', 'Dec 15, 09:48'],
  ['stage', 'Moved from Negotiation to Lost', 'Mobile app', 'Dec 10, 12:15'],
  ['note', 'Prefers to meet on site', 'Office fit-out', 'Dec 9, 16:40'],
  ['stage', 'Moved from Negotiation to Won', 'Teller tablets', 'Dec 8, 11:05'],
].map(([type, text, deal, when]) => ({ type, text, deal, when }));

// Formatting
const money = n => 'US$' + Math.round(n).toLocaleString('en-US');
const short = n => n >= 1e6 ? 'US$' + (n / 1e6).toFixed(2) + 'M' : n >= 1000 ? 'US$' + +(n / 1000).toFixed(1) + 'K' : money(n);
const day = iso => new Date(iso + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const daysTo = iso => Math.round((new Date(iso + 'T12:00') - new Date(TODAY + 'T12:00')) / 864e5);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const dueText = iso => { const n = daysTo(iso); return n < 0 ? plural(-n, 'day') + ' overdue' : n === 0 ? 'Today' : day(iso); };

// Figures
const sum = (list, f) => list.reduce((t, x) => t + f(x), 0);
const isOpen = d => STAGES.indexOf(d.stage) < 4;
const isLate = d => isOpen(d) && d.close < TODAY;
const inStage = s => deals.filter(d => d.stage === s);
const totals = list => ({ n: list.length, value: sum(list, d => d.value), expected: sum(list, d => d.value * PROB[d.stage]) / 100 });
function figures() {
  const months = Array.from({ length: 12 }, (_, i) => {
    const key = `2026-${String(i + 1).padStart(2, '0')}`;
    const won = deals.filter(d => d.stage === 'Won' && d.close.startsWith(key));
    return { label: new Date(key + '-15T12:00').toLocaleDateString('en-US', { month: 'short' }), revenue: sum(won, d => d.value), n: won.length };
  });
  const reached = d => STAGES.indexOf(d.stage === 'Lost' ? d.last || 'New' : d.stage);
  return {
    months, now: months[11], prev: months[10],
    year: { revenue: sum(months, m => m.revenue), n: sum(months, m => m.n) },
    open: totals(deals.filter(isOpen)),
    late: deals.filter(isLate).length,
    byStage: STAGES.slice(0, 4).map(s => ({ stage: s, ...totals(inStage(s)) })),
    funnel: STAGES.slice(0, 5).map((s, i) => ({ stage: s, value: sum(deals.filter(d => reached(d) >= i), d => d.value) })),
    overdue: followUps.filter(f => f.due < TODAY).length,
  };
}

// Icons
const PATHS = {
  Dashboard: '<path d="M4 13h6V4H4zM14 20h6V11h-6zM4 20h6v-3H4zM14 7h6V4h-6z"/>',
  Organizations: '<path d="M4 20V5h9v15M13 10h7v10M3 20h18M7.5 9h2M7.5 13h2M16 14h1.5"/>',
  Contacts: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20c1-4 4-6 7.500-6s6.500 2 7.500 6"/>',
  Deals: '<path d="M4 8h16v11H4zM9 8V5h6v3M4 13h16"/>',
  Pipeline: '<path d="M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z"/>',
  call: '<path d="M6 4h3l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v3a2 2 0 0 1-2 2A14 14 0 0 1 4 6a2 2 0 0 1 2-2z"/>',
  email: '<path d="M3 6h18v12H3zM3 7l9 7 9-7"/>',
  note: '<path d="M5 4h14v11l-5 5H5zM8.500 9h7M8.500 13h4"/>',
  stage: '<path d="M4 12h15M13 6l6 6-6 6"/>',
  late: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3 2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
};
const icon = (name, size = 18) => `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name]}</svg>`;
const logo = (box, tick) => `<svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><rect width="30" height="30" rx="9" fill="${box}"/><path d="M8 15.500l4.800 5L22 10" fill="none" stroke="${tick}" stroke-width="3.400" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const lateTag = () => `<span class="late">${icon('late', 13)}Late</span>`;

// Pieces every mockup uses, styled by each one
const navLinks = () => ['Dashboard', 'Organizations', 'Contacts', 'Deals', 'Pipeline'].map(n => {
  const live = n === 'Dashboard' || n === 'Pipeline';
  const here = n.toLowerCase() === screen_();
  return live ? `<a href="#${n.toLowerCase()}" ${here ? 'aria-current="page"' : ''}>${icon(n)}<span>${n}</span></a>`
    : `<a aria-disabled="true" title="Not part of this mockup">${icon(n)}<span>${n}</span></a>`;
}).join('');
const followList = () => followUps.map(f => `<li class="${f.due < TODAY ? 'is-overdue' : ''}">
  <input type="checkbox" data-done="${f.id}" aria-label="Mark done: ${f.what}">
  <div><b>${f.what}</b><small>${f.who}</small></div>
  <span class="due">${f.due < TODAY ? icon('late', 13) : ''}${dueText(f.due)}</span></li>`).join('') || '<li>No follow-ups left.</li>';
const recentList = n => recent.slice(0, n).map(r => `<li><span class="kind kind-${r.type}">${icon(r.type, 15)}</span>
  <div><b>${r.text}</b><small>${r.deal}</small></div><time>${r.when}</time></li>`).join('');
const card = d => `<article class="card" draggable="true" tabindex="0" data-deal="${d.id}">
  <h3>${d.name}</h3><p>${d.org}</p>
  <div class="card-foot"><span class="num value">${money(d.value)}</span><span class="num when">${isLate(d) ? lateTag() : ''}${day(d.close)}</span></div></article>`;

// Charts: drawn at the real width of their container
const tip = text => `data-tip="${text}"`;
function lineChart(el, o) {
  const m = figures().months, W = el.clientWidth, H = o.height, L = 62, R = 22, T = 26, B = 28;
  const step = 40000, top = Math.ceil(Math.max(...m.map(d => d.revenue), 1) / step) * step;
  const x = i => L + i * (W - L - R) / 11, y = v => T + (1 - v / top) * (H - T - B);
  const line = m.map((d, i) => `${i ? 'L' : 'M'}${x(i)} ${y(d.revenue)}`).join('');
  let s = '';
  for (let v = 0; v <= top; v += step) s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="${o.grid}"/><text x="${L - 10}" y="${y(v) + 4}" text-anchor="end">${v ? short(v) : 'US$0'}</text>`;
  if (o.area) s += `<path d="${line}L${x(11)} ${y(0)}L${x(0)} ${y(0)}Z" fill="${o.area}"/>`;
  s += `<path d="${line}" fill="none" stroke="${o.stroke}" stroke-width="${o.width || 3}" stroke-linejoin="round" stroke-linecap="round"/>`;
  m.forEach((d, i) => {
    s += `<circle cx="${x(i)}" cy="${y(d.revenue)}" r="${i === 11 ? 6 : 4}" fill="${o.dot || o.stroke}" stroke="${o.surface}" stroke-width="2"/>
      <text x="${x(i)}" y="${H - 6}" text-anchor="middle">${d.label}</text>
      <rect x="${x(i) - 24}" y="${T}" width="48" height="${H - T - B}" fill="transparent" ${tip(`${d.label} 2026: ${money(d.revenue)}`)}/>`;
  });
  s += `<text class="strong" x="${x(11) + 8}" y="${y(m[11].revenue) - 13}" text-anchor="end">${short(m[11].revenue)}</text>`;
  el.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="Revenue won by month">${s}</svg>`;
}
function barChart(el, o) {
  const m = figures().months, W = el.clientWidth, H = o.height, T = 24, B = 28;
  const top = Math.max(...m.map(d => d.n), 1), slot = W / 12, w = Math.min(o.barWidth || 24, slot - 6);
  let s = `<line x1="0" x2="${W}" y1="${H - B}" y2="${H - B}" stroke="${o.grid}"/>`;
  m.forEach((d, i) => {
    const h = d.n / top * (H - T - B), X = slot * i + (slot - w) / 2, Y = H - B - h, r = Math.min(4, h);
    s += `<path d="M${X} ${H - B}V${Y + r}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}V${H - B}Z" fill="${o.fill}" ${tip(`${d.label} 2026: ${plural(d.n, 'deal')} won`)}/>
      <text class="strong" x="${X + w / 2}" y="${Y - 7}" text-anchor="middle">${d.n}</text>
      <text x="${X + w / 2}" y="${H - 6}" text-anchor="middle">${slot < 32 ? d.label[0] : d.label}</text>`;
  });
  el.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="Deals won by month">${s}</svg>`;
}

// Screen switching, dragging, tooltips
const screen_ = () => location.hash === '#pipeline' ? 'pipeline' : 'dashboard';
function start(design) {
  const app = document.getElementById('app');
  const render = () => {
    const at = {}; app.querySelectorAll('[data-stage]').forEach(c => at[c.dataset.stage] = c.scrollTop);
    app.innerHTML = design.shell(screen_() === 'pipeline' ? design.board() : design.dashboard());
    app.dataset.screen = screen_();
    app.querySelectorAll('[data-stage]').forEach(c => c.scrollTop = at[c.dataset.stage] || 0);
    if (screen_() === 'dashboard') design.charts();
  };
  let held = null;
  app.addEventListener('dragstart', e => { const c = e.target.closest?.('[data-deal]'); if (c) { held = +c.dataset.deal; e.dataTransfer.setData('text', c.dataset.deal); e.dataTransfer.effectAllowed = 'move'; } });
  app.addEventListener('dragover', e => { if (held !== null && e.target.closest('[data-stage]')) e.preventDefault(); });
  app.addEventListener('drop', e => {
    const col = e.target.closest('[data-stage]'); if (!col || held === null) return;
    e.preventDefault();
    const below = [...col.querySelectorAll('[data-deal]')].find(c => { const b = c.getBoundingClientRect(); return +c.dataset.deal !== held && e.clientY < b.top + b.height / 2; });
    const deal = deals.splice(deals.findIndex(d => d.id === held), 1)[0], to = col.dataset.stage;
    if (deal.stage !== to) {
      if (to === 'Lost' && isOpen(deal)) deal.last = deal.stage;
      if (to === 'Won' || to === 'Lost') deal.close = TODAY;
      deal.stage = to;
    }
    deals.splice(below ? deals.findIndex(d => d.id === +below.dataset.deal) : deals.length, 0, deal);
    held = null; render();
  });
  app.addEventListener('dragend', () => { held = null; });
  app.addEventListener('change', e => { if (e.target.dataset.done) { followUps = followUps.filter(f => f.id !== +e.target.dataset.done); render(); } });
  const bubble = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'tip' }));
  document.addEventListener('mousemove', e => {
    const t = e.target.closest?.('[data-tip]');
    bubble.style.display = t ? 'block' : 'none';
    if (t) { bubble.textContent = t.dataset.tip; bubble.style.left = Math.min(e.clientX + 14, innerWidth - bubble.offsetWidth - 8) + 'px'; bubble.style.top = e.clientY - 38 + 'px'; }
  });
  addEventListener('hashchange', () => { render(); scrollTo(0, 0); }); addEventListener('resize', render);
  render();
}
