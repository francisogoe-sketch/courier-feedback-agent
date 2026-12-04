
// ============ STATE ============
let D = null;
let currentPeriod = null;
let goldOnly = false;
let currentView = 'L1';
let periodMode = 'weekly';
let courierFilter = null;
let marketFilter = 'all';
  platformFilter = 'all';
  const pf = document.getElementById('platformFilter'); if (pf) pf.value = 'all';
let customStart = null;
let q1PeriodMode = 'all';
let q1PeriodValue = null;
let customEnd = null;

const MARKET_COLORS = { UK:'#2980b9', CA:'#e67e22', IE:'#27ae60', IL:'#8e44ad', AT:'#c0392b', DE:'#16a085', SK:'#f39c12' };
const MARKET_COLORS_POS = { UK:'#27ae60', CA:'#2ecc71', IE:'#1abc9c', IL:'#9b59b6', AT:'#e74c3c', DE:'#16a085', SK:'#f1c40f' };
const Q1_NEG = '1-2\u2605';
const Q1_POS = '3-5\u2605';

// ============ LOAD ============
async function loadData() {
  try {
    const resp = await fetch('data.json?v=' + Date.now());
    D = await resp.json();
    D.q1NoQ3 = D.q1NoQ3 || { all: [], gold: [] };
    function norm(r) {
      return {
        d: r.d || '', m: r.m || '', p: r.p || '',
        q1: r.q1 || r.q || '', s: Number(r.s) || ((r.q1===Q1_NEG||r.neg||r.n)?1.5:4.5),
        c: r.c || '', w: r.w || '',
        neg: r.neg !== undefined ? r.neg : (r.n !== undefined ? r.n : false),
        pos: r.pos !== undefined ? r.pos : (r.neg !== undefined ? !r.neg : (r.n !== undefined ? !r.n : false)),
        isGold: r.isGold !== undefined ? r.isGold : false
      };
    }
    D.q1NoQ3.all = (D.q1NoQ3.all || []).map(norm);
    D.q1NoQ3.gold = (D.q1NoQ3.gold || []).map(norm);
    init();
  } catch(e) {
    document.getElementById('loading').innerHTML = '<div style="color:var(--red);">Failed to load data. ' + e.message + '</div>';
  }
}

// ============ INIT ============
function init() {
  document.getElementById('dateRange').textContent = D.dateRange.start + ' \u2013 ' + D.dateRange.end;
  const savedTheme = localStorage.getItem('csatTheme') || 'light';
  document.documentElement.dataset.theme = savedTheme;
  document.getElementById('themeToggle').textContent = savedTheme === 'dark' ? '\u2600\ufe0f' : '\ud83c\udf19';

  document.getElementById('periodSelect').addEventListener('change', e => {
    periodMode = e.target.value;
    if (periodMode === 'custom') {
      document.getElementById('periodNavGroup').classList.add('hidden');
      document.getElementById('customRangeGroup').classList.remove('hidden');
      if (!customStart) customStart = D.dateRange.start;
      if (!customEnd) customEnd = D.dateRange.end;
      document.getElementById('customStart').value = customStart;
      document.getElementById('customEnd').value = customEnd;
    } else {
      document.getElementById('periodNavGroup').classList.remove('hidden');
      document.getElementById('customRangeGroup').classList.add('hidden');
      populatePeriodSelector();
    }
    render();
  });

  document.getElementById('periodValueSelect').addEventListener('change', e => {
    currentPeriod = e.target.value;
    render();
  });

  document.getElementById('prevBtn').addEventListener('click', () => navPeriod(-1));
  document.getElementById('nextBtn').addEventListener('click', () => navPeriod(1));

  document.getElementById('goldOnly').addEventListener('change', e => {
    goldOnly = e.target.checked;
    
    // Clear individual courier filter on toggle change
    courierFilter = null;
    document.getElementById('courierFilter').value = '';
    document.getElementById('courierClear').classList.add('hidden');

    const prevPeriod = currentPeriod;
    populateCourierList();
    populateMarketFilter();

    if (periodMode !== 'custom') {
      populatePeriodSelector();
      const sel = document.getElementById('periodValueSelect');
      const hasOption = Array.from(sel.options).some(o => o.value === prevPeriod);
      if (hasOption) {
        currentPeriod = prevPeriod;
        sel.value = currentPeriod;
      }
    }
    if (q1PeriodMode !== 'all') {
      populateQ1PeriodValue();
    }
    render();
  });

  document.getElementById('viewToggle').addEventListener('change', e => {
    currentView = e.target.value;
    render();
  });

  document.getElementById('themeToggle').addEventListener('click', toggleTheme);

  const cf = document.getElementById('courierFilter');
  cf.addEventListener('input', e => {
    const val = e.target.value.trim();
    if (val === '') {
      courierFilter = null;
      document.getElementById('courierClear').classList.add('hidden');
      cf.classList.remove('filter-active');
    } else {
      courierFilter = val;
      document.getElementById('courierClear').classList.remove('hidden');
      cf.classList.add('filter-active');
    }
    render();
  });

  document.getElementById('marketFilter').addEventListener('change', e => {
    marketFilter = e.target.value;
    if (periodMode !== 'custom') populatePeriodSelector();
    if (q1PeriodMode !== 'all') populateQ1PeriodValue();
    render();
  });

  populateCourierList();
  populateMarketFilter();
  populatePeriodSelector();

  document.getElementById('loading').classList.add('hidden');
  document.querySelectorAll('.hidden').forEach(el => {
    if (el.id !== 'loading' && el.id !== 'customRangeGroup' && el.id !== 'courierClear' && el.id !== 'q1PeriodNav') el.classList.remove('hidden');
  });
  render();
}

function getDataset() { 
  return goldOnly ? D.gold : D.all; 
}

function populateCourierList() {
  const ds = getDataset();
  const courierIds = [...new Set(ds.transcripts.map(t => t.c))].filter(Boolean).sort();
  const dl = document.getElementById('courierList');
  dl.innerHTML = '';
  courierIds.forEach(id => {
    const opt = document.createElement('option');
    opt.value = id;
    dl.appendChild(opt);
  });
}

function populateMarketFilter() {
  const ds = getDataset();
  const markets = [...new Set(ds.transcripts.map(t => t.m))].filter(Boolean).sort();
  const sel = document.getElementById('marketFilter');
  sel.innerHTML = '<option value="all">All Markets</option>';
  markets.forEach(m => {
    const opt = document.createElement('option');
    opt.value = m;
    opt.text = m;
    sel.appendChild(opt);
  });
  if (markets.includes(marketFilter) || marketFilter === 'all') {
    sel.value = marketFilter;
  } else {
    marketFilter = 'all';
    sel.value = 'all';
  }
}

function navPeriod(dir) {
  const sel = document.getElementById('periodValueSelect');
  const options = Array.from(sel.options);
  const idx = options.findIndex(o => o.value === currentPeriod);
  const newIdx = idx + dir;
  if (newIdx >= 0 && newIdx < options.length) {
    currentPeriod = options[newIdx].value;
    sel.value = currentPeriod;
    render();
  }
}

function toggleTheme() {
  const cur = document.documentElement.dataset.theme;
  const next = cur === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  localStorage.setItem('csatTheme', next);
  document.getElementById('themeToggle').textContent = next === 'dark' ? '\u2600\ufe0f' : '\ud83c\udf19';
}

function toggleGlossary() { document.getElementById('glossaryCard').classList.toggle('expanded'); }

function clearCourierFilter() {
  document.getElementById('courierFilter').value = '';
  courierFilter = null;
  document.getElementById('courierClear').classList.add('hidden');
  document.getElementById('courierFilter').classList.remove('filter-active');
  render();
}

function applyCustomRange() {
  customStart = document.getElementById('customStart').value;
  customEnd = document.getElementById('customEnd').value;
  if (!customStart || !customEnd) return;
  render();
}

function formatDate(d) { return d.toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' }); }
function getPillarField() { return currentView === 'L2' ? 'pl12' : 'pl'; }
function getPillarOrder() { return currentView === 'L2' ? (D.l2 ? D.l2.pillarOrder : D.pillarOrder) : D.pillarOrder; }
function getPillarColors() { return currentView === 'L2' ? (D.l2 ? D.l2.pillarColors : D.pillarColors) : D.pillarColors; }

function getQuarter(dateStr) {
  const y = dateStr.substring(0, 4);
  const m = parseInt(dateStr.substring(5, 7));
  const q = Math.ceil(m / 3);
  return y + 'Q' + q;
}

function getFilteredTranscripts() {
  let transcripts = getDataset().transcripts || [];
  if (courierFilter) transcripts = transcripts.filter(t => t.c === courierFilter);
  if (marketFilter !== 'all') transcripts = transcripts.filter(t => t.m === marketFilter);
  return transcripts;
}

function getPeriodTranscripts() {
  let transcripts = getFilteredTranscripts();
  if (periodMode === 'weekly') {
    return transcripts.filter(t => t.w === currentPeriod);
  } else if (periodMode === 'monthly') {
    return transcripts.filter(t => t.d.substring(0, 7) === currentPeriod);
  } else if (periodMode === 'quarterly') {
    return transcripts.filter(t => getQuarter(t.d) === currentPeriod);
  } else if (periodMode === 'yearly') {
    return transcripts.filter(t => t.d.substring(0, 4) === currentPeriod);
  } else if (periodMode === 'custom') {
    return transcripts.filter(t => {
      const d = t.d.substring(0, 10);
      return d >= customStart && d <= customEnd;
    });
  }
  return transcripts;
}

function populatePeriodSelector() {
  const sel = document.getElementById('periodValueSelect');
  sel.innerHTML = '';
  const transcripts = getFilteredTranscripts();

  if (periodMode === 'weekly') {
    const allAvailableWeeks = (D && D.weeks && D.weeks.length) ? D.weeks : [];
        const weeks = [...new Set([...allAvailableWeeks, ...transcripts.map(t => t.w)])].filter(Boolean).sort();
    weeks.forEach(w => {
      const opt = document.createElement('option');
      opt.value = w;
      const s = new Date(w + "T00:00:00"); const e = new Date(s.getTime()); e.setDate(e.getDate() + 6);
      opt.text = formatDate(s) + ' \u2013 ' + formatDate(e);
      sel.appendChild(opt);
    });
    currentPeriod = weeks[weeks.length - 1] || D.weeks[D.weeks.length - 1];
  } else if (periodMode === 'monthly') {
    const months = [...new Set(transcripts.map(t => t.d.substring(0, 7)))].filter(Boolean).sort();
    months.forEach(m => {
      const opt = document.createElement('option');
      opt.value = m;
      const dt = new Date(m + '-01T00:00:00');
      opt.text = dt.toLocaleDateString('en-GB', { month:'long', year:'numeric' });
      sel.appendChild(opt);
    });
    currentPeriod = months[months.length - 1];
  } else if (periodMode === 'quarterly') {
    const quarters = [...new Set(transcripts.map(t => getQuarter(t.d)))].filter(Boolean).sort();
    quarters.forEach(q => {
      const opt = document.createElement('option');
      opt.value = q;
      const y = q.substring(0, 4); const qn = q.substring(5);
      opt.text = y + ' Q' + qn;
      sel.appendChild(opt);
    });
    currentPeriod = quarters[quarters.length - 1];
  } else if (periodMode === 'yearly') {
    const years = [...new Set(transcripts.map(t => t.d.substring(0, 4)))].filter(Boolean).sort();
    years.forEach(y => {
      const opt = document.createElement('option');
      opt.value = y; opt.text = y;
      sel.appendChild(opt);
    });
    currentPeriod = years[years.length - 1];
  }
  sel.value = currentPeriod;
  updateNavButtons();
}

function updateNavButtons() {
  const sel = document.getElementById('periodValueSelect');
  const options = Array.from(sel.options);
  const idx = options.findIndex(o => o.value === currentPeriod);
  document.getElementById('prevBtn').disabled = idx <= 0;
  document.getElementById('nextBtn').disabled = idx < 0 || idx >= options.length - 1;
}

function computeMetrics(dataRows) {
  const total = dataRows.length;
  if (total === 0) return { total:0, negQ1:0, posQ1:0, resCount:0, negQ1Pct:0, posQ1Pct:0, resPct:0, marketNeg:{}, marketPos:{}, pillars:{} };
  const negCount = dataRows.filter(r => r.q1 === Q1_NEG).length;
  const posCount = dataRows.filter(r => r.q1 === Q1_POS).length;
  const resCount = dataRows.filter(r => r.q2 === 'Yes').length; const scoreSum = dataRows.reduce((a,r)=>a+(Number(r.s)||(r.q1===Q1_NEG?1.5:4.5)),0); const avgCsat = total>0 ? Math.round((scoreSum/total)*100)/100 : 0;
  const marketNeg = {}, marketPos = {}, marketTotal = {};
  dataRows.forEach(r => {
    marketTotal[r.m] = (marketTotal[r.m] || 0) + 1;
    if (r.q1 === Q1_NEG) marketNeg[r.m] = (marketNeg[r.m] || 0) + 1;
    if (r.q1 === Q1_POS) marketPos[r.m] = (marketPos[r.m] || 0) + 1;
  });
  const totalNeg = Object.values(marketNeg).reduce((a,b)=>a+b, 0) || 1;
  const totalPos = Object.values(marketPos).reduce((a,b)=>a+b, 0) || 1;
  const marketData = {};
  Object.keys(marketTotal).sort((a,b) => (marketNeg[b]||0) - (marketNeg[a]||0)).forEach(m => {
    marketData[m] = { neg: marketNeg[m]||0, pos: marketPos[m]||0, total: marketTotal[m], pct: Math.round((marketNeg[m]||0)/totalNeg*1000)/10 };
  });
  const marketPosData = {};
  Object.keys(marketTotal).sort((a,b) => (marketPos[b]||0) - (marketPos[a]||0)).forEach(m => {
    marketPosData[m] = { neg: marketNeg[m]||0, pos: marketPos[m]||0, total: marketTotal[m], pct: Math.round((marketPos[m]||0)/totalPos*1000)/10 };
  });
  const pillarData = {};
  getPillarOrder().forEach(pl => {
    const plRows = dataRows.filter(r => r[getPillarField()] === pl);
    const plTotal = plRows.length;
    pillarData[pl] = {
      total: plTotal,
      share: plTotal > 0 ? Math.round(plTotal/total*1000)/10 : 0,
      neg: plRows.filter(r => r.q1 === Q1_NEG).length,
      pos: plRows.filter(r => r.q1 === Q1_POS).length,
      res: plRows.filter(r => r.q2 === 'Yes').length,
      negPct: plTotal > 0 ? Math.round(plRows.filter(r => r.q1 === Q1_NEG).length/plTotal*1000)/10 : 0,
      posPct: plTotal > 0 ? Math.round(plRows.filter(r => r.q1 === Q1_POS).length/plTotal*1000)/10 : 0,
      resPct: plTotal > 0 ? Math.round(plRows.filter(r => r.q2 === 'Yes').length/plTotal*1000)/10 : 0, avgCsat: plTotal > 0 ? Math.round((plRows.reduce((a,r)=>a+(Number(r.s)||(r.q1===Q1_NEG?1.5:4.5)),0)/plTotal)*100)/100 : 0,
    };
  });
  return {
    total, negQ1:negCount, posQ1:posCount, resCount,
    negQ1Pct: Math.round(negCount/total*1000)/10,
    posQ1Pct: Math.round(posCount/total*1000)/10,
    resPct: Math.round(resCount/total*1000)/10,
    marketNeg: marketData, marketPos: marketPosData, pillars: pillarData, avgCsat,
  };
}

function getAllQ1Responses() {
  const periodTranscripts = getPeriodTranscripts();
  const ds = D.q1NoQ3 || { all: [], gold: [] };
  let q1only = goldOnly ? (ds.gold || []) : (ds.all || []);

  if (courierFilter) q1only = q1only.filter(r => r.c === courierFilter);
  if (marketFilter !== 'all') q1only = q1only.filter(r => r.m === marketFilter);

  if (periodMode === 'weekly') {
    q1only = q1only.filter(r => r.w === currentPeriod);
  } else if (periodMode === 'monthly') {
    q1only = q1only.filter(r => r.d.substring(0, 7) === currentPeriod);
  } else if (periodMode === 'quarterly') {
    q1only = q1only.filter(r => getQuarter(r.d) === currentPeriod);
  } else if (periodMode === 'yearly') {
    q1only = q1only.filter(r => r.d.substring(0, 4) === currentPeriod);
  } else if (periodMode === 'custom') {
    q1only = q1only.filter(r => { const d = r.d.substring(0, 10); return d >= customStart && d <= customEnd; });
  }

  const norm = q1only.map(r => ({
    d: r.d, m: r.m, p: r.p,
    q1: r.q1 || r.q || '', s: Number(r.s) || ((r.q1===Q1_NEG||r.neg||r.n)?1.5:4.5),
    q2: 'No', c: r.c, t: '', pl: '', w: r.w,
    neg: r.neg !== undefined ? r.neg : (r.n !== undefined ? r.n : false),
    pos: r.pos !== undefined ? r.pos : !(r.neg !== undefined ? r.neg : (r.n !== undefined ? r.n : false))
  }));
  return periodTranscripts.concat(norm);
}

function computeQ1Metrics(data_rows) {
  const total = data_rows.length;
  if (total === 0) return { avgCsat: 0, total:0, negQ1:0, posQ1:0, resCount:0, negQ1Pct:0, posQ1Pct:0, resPct:0, marketNeg:{}, marketPos:{} };
  const negCount = data_rows.filter(r => r.q1 === Q1_NEG || r.neg).length;
  const posCount = data_rows.filter(r => r.q1 === Q1_POS || r.pos).length;
  const resCount = data_rows.filter(r => r.q2 === 'Yes').length; const scoreSum = data_rows.reduce((a,r)=>a+(Number(r.s)||((r.q1===Q1_NEG||r.neg)?1.5:4.5)),0); const avgCsat = total>0 ? Math.round((scoreSum/total)*100)/100 : 0;
  const marketNeg = {}, marketPos = {}, marketTotal = {};
  data_rows.forEach(r => {
    const m = r.m || '';
    marketTotal[m] = (marketTotal[m] || 0) + 1;
    if (r.q1 === Q1_NEG || r.neg) marketNeg[m] = (marketNeg[m] || 0) + 1;
    if (r.q1 === Q1_POS || r.pos) marketPos[m] = (marketPos[m] || 0) + 1;
  });
  const totalNeg = Object.values(marketNeg).reduce((a,b)=>a+b, 0) || 1;
  const totalPos = Object.values(marketPos).reduce((a,b)=>a+b, 0) || 1;
  const marketData = {};
  Object.keys(marketTotal).sort((a,b) => (marketNeg[b]||0) - (marketNeg[a]||0)).forEach(m => {
    marketData[m] = { neg: marketNeg[m]||0, pos: marketPos[m]||0, total: marketTotal[m], pct: Math.round((marketNeg[m]||0)/totalNeg*1000)/10 };
  });
  const marketPosData = {};
  Object.keys(marketTotal).sort((a,b) => (marketPos[b]||0) - (marketPos[a]||0)).forEach(m => {
    marketPosData[m] = { neg: marketNeg[m]||0, pos: marketPos[m]||0, total: marketTotal[m], pct: Math.round((marketPos[m]||0)/totalPos*1000)/10 };
  });
  return {
    total, negQ1: negCount, posQ1: posCount, resCount,
    negQ1Pct: Math.round(negCount/total*1000)/10,
    posQ1Pct: Math.round(posCount/total*1000)/10,
    resPct: Math.round(resCount/total*1000)/10,
    marketNeg: marketData, marketPos: marketPosData, avgCsat,
  };
}

function updateExecutiveSummary(period, allTime) {
  const b = document.getElementById('execSummaryBanner');
  const t = document.getElementById('execSummaryText');
  const g = document.getElementById('execInsightsGrid');
  if (!b || !t || !g) return;
  if (!period || period.total === 0) { b.classList.add('hidden'); return; }
  b.classList.remove('hidden');
  const s = document.getElementById('periodValueSelect');
  const pn = periodMode === 'custom' ? customStart + ' to ' + customEnd : (s && s.options[s.selectedIndex] ? s.options[s.selectedIndex].text : 'Selected Period');
  const sp = [];
  if (goldOnly) sp.push('Gold Couriers');
  sp.push(marketFilter === 'all' ? 'All Markets' : marketFilter);
  if (courierFilter) sp.push('Courier: ' + courierFilter);
  document.getElementById('execSummaryScope').textContent = pn + ' | ' + sp.join(' | ');
  const q1 = computeQ1Metrics(getAllQ1Responses());
  const tq = q1.total || period.total;
  const op = q1.total > 0 ? q1.posQ1Pct : period.posQ1Pct;
  const on = q1.total > 0 ? q1.negQ1Pct : period.negQ1Pct;
  const nd = Math.round((period.negQ1Pct - allTime.negQ1Pct) * 10) / 10;
  const dw = nd > 0 ? '<span style="color:var(--red,#e74c3c);font-weight:700;">▲ ' + nd + ' pp higher</span> than' : (nd < 0 ? '<span style="color:var(--green,#27ae60);font-weight:700;">▼ ' + Math.abs(nd) + ' pp lower</span> than' : 'in line with');
  let tp = 'None', tc = 0, tn = 0;
  Object.entries(period.pillars || {}).forEach(([p, x]) => { if (p !== 'General / Minimal' && x.neg > tc) { tp = p; tc = x.neg; tn = x.negPct; } });
  if (tp === 'None' && period.pillars) { Object.entries(period.pillars).forEach(([p, x]) => { if (x.total > tc) { tp = p; tc = x.total; tn = x.negPct; } }); }
  const me = Object.entries(period.marketNeg || {});
  const tm = me.length ? me[0][0] : 'N/A';
  const ts = me.length ? me[0][1].pct : 0;
  const tmn = me.length ? me[0][1].neg : 0;
  const rd = Math.round((period.resPct - allTime.resPct) * 10) / 10;
  const rt = (rd >= 0 ? '+' : '') + rd + ' pp vs avg';
  t.innerHTML = 'During <strong>' + pn + '</strong>, <strong>' + tq.toLocaleString() + ' couriers</strong> submitted Q1 ratings (<strong>' + op + '% positive</strong> / <strong>' + on + '% negative</strong>), alongside <strong>' + period.total.toLocaleString() + ' qualitative Q3 transcripts</strong>. Transcript negative sentiment (' + period.negQ1Pct + '%) is ' + dw + ' the all-time baseline (' + allTime.negQ1Pct + '%).';
  g.innerHTML = '<div class="exec-insight-item"><span class="exec-insight-label">Primary Pain Point</span><strong>' + tp + '</strong> (' + tc.toLocaleString() + ' negative mentions, ' + tn + '% negative rate)</div><div class="exec-insight-item"><span class="exec-insight-label">Top Negative Market</span><strong>' + tm + '</strong> accounts for <strong>' + ts + '%</strong> of negative Q3 feedback (' + tmn.toLocaleString() + ' transcripts)</div><div class="exec-insight-item"><span class="exec-insight-label">Support Resolution</span><strong>' + period.resPct + '%</strong> resolved (' + period.resCount.toLocaleString() + ' of ' + period.total.toLocaleString() + ' transcripts, ' + rt + ')</div>';
}

let activeDashTab = 'overview';
function switchDashTab(tab) {
  activeDashTab = tab;
  document.querySelectorAll('#sectionTabs .nav-tab').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
  const map = {
    execBriefBanner: ['overview', 'all'],
    trendSection: ['overview', 'all'],
    heatmapSection: ['overview', 'all'],
    dualRow: ['overview', 'all'],
    pillarsSection: ['overview', 'all'],
    txToolbar: ['transcripts', 'all'],
    transcriptsSection: ['transcripts', 'all'],
    compareSection: ['compare', 'all'],
    q1OnlySection: ['q1only', 'all']
  };
  Object.entries(map).forEach(([fid, allowed]) => {
    const el = document.getElementById(fid);
    if (el) el.classList.toggle('hidden', !allowed.includes(tab));
  });
}


let latestPeriodTranscripts = [];

function openPillarTranscripts(pillarName) {
  switchDashTab('transcripts');
  setTimeout(() => {
    document.querySelectorAll('#transcriptsSection .transcript-section').forEach(sec => {
      const titleEl = sec.querySelector('.transcript-name');
      if (titleEl && titleEl.textContent.trim() === pillarName) {
        sec.classList.add('expanded');
        sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }, 40);
}

function toggleAllTxAccordions(expand) {
  document.querySelectorAll('#transcriptsSection .transcript-section').forEach(sec => {
    sec.classList.toggle('expanded', expand);
  });
}

function applyTxFilters() {
  const q = (document.getElementById('txSearchInput')?.value || '').trim().toLowerCase();
  const sVal = document.getElementById('txSentFilter')?.value || 'all';
  const rVal = document.getElementById('txResFilter')?.value || 'all';
  let filtered = latestPeriodTranscripts;
  if (sVal === 'neg') filtered = filtered.filter(t => t.q1 === Q1_NEG);
  else if (sVal === 'pos') filtered = filtered.filter(t => t.q1 === Q1_POS);
  if (rVal === 'yes') filtered = filtered.filter(t => t.q2 === 'Yes');
  else if (rVal === 'no') filtered = filtered.filter(t => t.q2 === 'No');
  if (q) filtered = filtered.filter(t => (t.t && t.t.toLowerCase().includes(q)) || (t.c && t.c.toLowerCase().includes(q)));
  renderTranscriptsDynamic(filtered, true);
  if (q || sVal !== 'all' || rVal !== 'all') toggleAllTxAccordions(true);
}

function renderActiveFilterChips() {
  const bar = document.getElementById('activeFilterChips');
  if (!bar) return;
  let chips = [];
  if (platformFilter && platformFilter !== 'all') {
    periodTranscripts = periodTranscripts.filter(t => t.p === platformFilter);
    allTimeTranscripts = allTimeTranscripts.filter(t => t.p === platformFilter);
  }
  if (marketFilter && marketFilter !== 'all') {
    chips.push('<span class="filter-chip" onclick="document.getElementById(\'marketFilter\').value=\'all\';marketFilter=\'all\';render();">Market: ' + marketFilter + ' &#10005;</span>');
  }
  if (platformFilter && platformFilter !== 'all') {
    chips.push('<span class="filter-chip" onclick="document.getElementById(\'platformFilter\').value=\'all\';platformFilter=\'all\';render();">Platform: ' + platformFilter + ' &#10005;</span>');
  }
  if (goldOnly) {
    chips.push('<span class="filter-chip" onclick="document.getElementById(\'goldOnly\').checked=false;goldOnly=false;render();">Gold Only &#10005;</span>');
  }
  if (courierFilter) {
    chips.push('<span class="filter-chip" onclick="clearCourierFilter()">Courier: ' + courierFilter + ' &#10005;</span>');
  }
  if (chips.length > 0) {
    chips.push('<span class="filter-reset" onclick="resetAllFilters()">Reset All</span>');
  }
  bar.innerHTML = chips.join('');
}

function resetAllFilters() {
  marketFilter = 'all';
  const mf = document.getElementById('marketFilter'); if (mf) mf.value = 'all';
  goldOnly = false;
  const go = document.getElementById('goldOnly'); if (go) go.checked = false;
  courierFilter = '';
  const cf = document.getElementById('courierFilter'); if (cf) cf.value = '';
  const cc = document.getElementById('courierClear'); if (cc) cc.classList.add('hidden');
  render();
}

function renderTrendAndStars(q1PeriodMetrics, q1AllTimeMetrics) {
  const container = document.getElementById('trendChartContainer');
  const starBox = document.getElementById('starDistContainer');
  const baseLbl = document.getElementById('trendBaselineLabel');
  if (!container) return;

  // 1. 1-5 Star Distribution for active period
  const rows = q1PeriodMetrics.rows || [];
  if (starBox && rows.length > 0) {
    const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    rows.forEach(r => {
      const s = Math.round(Number(r.s) || (r.neg ? 1 : 5));
      if (counts[s] !== undefined) counts[s]++;
    });
    const tot = rows.length;
    const colors = { 1: '#c0392b', 2: '#e74c3c', 3: '#f39c12', 4: '#2ecc71', 5: '#27ae60' };
    let barHtml = '<div class="star-dist-bar">';
    let lblHtml = '<div class="star-dist-labels">';
    [1, 2, 3, 4, 5].forEach(st => {
      const pct = (counts[st] / tot) * 100;
      barHtml += '<div style="width:' + pct.toFixed(2) + '%;background:' + colors[st] + ';" title="' + st + '\u2605: ' + counts[st].toLocaleString() + ' (' + pct.toFixed(1) + '%)"></div>';
      lblHtml += '<span style="color:' + colors[st] + '">' + st + '\u2605: ' + pct.toFixed(1) + '%</span>';
    });
    barHtml += '</div>';
    lblHtml += '</div>';
    starBox.innerHTML = '<strong style="color:var(--navy);">Rating Breakdown (' + tot.toLocaleString() + ' Q1):</strong>' + barHtml + lblHtml;
  }

  // 2. Build full historical Q1 pool across all periods (respecting Market, Gold, Courier filters)
  const ds = getDataset();
  const q1No = D.q1NoQ3 || { all: [], gold: [] };
  let q1OnlyPool = goldOnly ? (q1No.gold || []) : (q1No.all || []);
  let q3Pool = ds.transcripts || [];
  if (marketFilter && marketFilter !== 'all') {
    q1OnlyPool = q1OnlyPool.filter(r => r.m === marketFilter);
    q3Pool = q3Pool.filter(t => t.m === marketFilter);
  }
  if (courierFilter) {
    q1OnlyPool = q1OnlyPool.filter(r => r.c === courierFilter);
    q3Pool = q3Pool.filter(t => t.c === courierFilter);
  }

  const mode = periodMode === 'custom' ? 'weekly' : periodMode;
  const sel = document.getElementById('periodValueSelect');
  const keys = sel ? Array.from(sel.options).map(o => o.value).slice(-10) : [];
  if (keys.length < 2) {
    container.innerHTML = '<div style="font-size:12px;color:var(--text-secondary);">Switch Period to Weekly, Monthly, or Quarterly to view multi-period trend trajectory.</div>';
    return;
  }

  const matchKey = (r) => mode === 'weekly' ? r.w : mode === 'monthly' ? r.d.substring(0, 7) : mode === 'quarterly' ? getQuarter(r.d) : r.d.substring(0, 4);
  const byKey = {};
  keys.forEach(k => { byKey[k] = { sumS: 0, neg: 0, tot: 0 }; });

  q1OnlyPool.forEach(r => {
    const k = matchKey(r);
    if (byKey[k]) {
      byKey[k].tot++;
      if (r.neg) byKey[k].neg++;
      byKey[k].sumS += (Number(r.s) || (r.neg ? 1.5 : 4.5));
    }
  });
  q3Pool.forEach(t => {
    const k = matchKey(t);
    if (byKey[k]) {
      const isNeg = t.q1 === Q1_NEG;
      byKey[k].tot++;
      if (isNeg) byKey[k].neg++;
      byKey[k].sumS += (Number(t.s) || (isNeg ? 1.5 : 4.5));
    }
  });

  const pts = keys.map(k => {
    const b = byKey[k];
    return {
      key: k,
      csat: b.tot ? (b.sumS / b.tot) : 0,
      neg: b.tot ? (b.neg / b.tot) * 100 : 0,
      total: b.tot
    };
  });

  const baseCsat = q1AllTimeMetrics.avgCsat || 2.97;
  const baseNeg = q1AllTimeMetrics.negQ1Pct || 48.7;
  if (baseLbl) {
    baseLbl.innerHTML = 'All-time baselines: <strong style="color:var(--blue);">' + baseCsat.toFixed(2) + '&#9733; CSAT</strong> &nbsp;|&nbsp; <strong style="color:var(--red);">' + baseNeg.toFixed(1) + '% Neg Q1</strong> &nbsp;(click any point to inspect period)';
  }

  function buildPanel(title, color, minV, maxV, baseV, fmtFn, getVal) {
    const W = 460, H = 155, padL = 38, padR = 20, padT = 22, padB = 26;
    const innerW = W - padL - padR, innerH = H - padT - padB;
    const xStep = innerW / Math.max(1, pts.length - 1);
    const toY = v => padT + innerH - ((Math.min(maxV, Math.max(minV, v)) - minV) / (maxV - minV)) * innerH;

    let svg = '<div style="flex:1;min-width:300px;background:var(--bg);border:1px solid var(--border);border-radius:10px;padding:10px 12px;">';
    svg += '<div style="font-size:11.5px;font-weight:700;color:' + color + ';margin-bottom:4px;">' + title + '</div>';
    svg += '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:150px;display:block;overflow:visible;">';

    // Horizontal gridlines + Y-axis labels
    [minV, (minV + maxV) / 2, maxV].forEach(gv => {
      const gy = toY(gv);
      svg += '<line x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + gy.toFixed(1) + '" stroke="var(--border)" stroke-width="1"/>';
      svg += '<text x="' + (padL - 6) + '" y="' + (gy + 3).toFixed(1) + '" text-anchor="end" font-size="9.5" fill="#64748b">' + fmtFn(gv) + '</text>';
    });

    // Dashed all-time baseline
    const by = toY(baseV);
    svg += '<line x1="' + padL + '" y1="' + by.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + by.toFixed(1) + '" stroke="' + color + '" stroke-opacity="0.45" stroke-dasharray="4,4" stroke-width="1.2"/>';

    const coords = pts.map((p, i) => ({ x: padL + i * xStep, y: toY(getVal(p)), val: getVal(p), key: p.key, total: p.total }));
    const pathD = coords.map((c, i) => (i === 0 ? 'M' : 'L') + c.x.toFixed(1) + ',' + c.y.toFixed(1)).join(' ');
    svg += '<path d="' + pathD + '" fill="none" stroke="' + color + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>';

    coords.forEach(c => {
      const isCur = c.key === currentPeriod;
      const shortLbl = c.key.length > 7 ? c.key.slice(5) : c.key;
      svg += '<g style="cursor:pointer;" onclick="currentPeriod=\'' + c.key + '\';const s=document.getElementById(\'periodValueSelect\');if(s)s.value=\'' + c.key + '\';render();">';
      svg += '<circle cx="' + c.x.toFixed(1) + '" cy="' + c.y.toFixed(1) + '" r="' + (isCur ? 5.5 : 3.5) + '" fill="' + (isCur ? '#0f172a' : color) + '" stroke="#fff" stroke-width="1.2"><title>' + c.key + ': ' + fmtFn(c.val) + ' (' + c.total.toLocaleString() + ' responses)</title></circle>';
      svg += '<text x="' + c.x.toFixed(1) + '" y="' + (c.y - 8).toFixed(1) + '" text-anchor="middle" font-size="9.5" font-weight="700" fill="' + color + '">' + fmtFn(c.val) + '</text>';
      svg += '<text x="' + c.x.toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="9.5" font-weight="' + (isCur ? '700' : '400') + '" fill="' + (isCur ? 'var(--navy)' : '#64748b') + '">' + shortLbl + '</text>';
      svg += '</g>';
    });
    svg += '</svg></div>';
    return svg;
  }

  const leftPanel = buildPanel('Combined CSAT Score (1.00\u2605 – 5.00\u2605)', '#2980b9', 1, 5, baseCsat, v => v.toFixed(2) + '\u2605', p => p.csat);
  const rightPanel = buildPanel('Negative Q1 Sentiment % (1–2\u2605 Share)', '#e74c3c', 0, 100, baseNeg, v => v.toFixed(0) + '%', p => p.neg);
  container.innerHTML = '<div style="display:flex;gap:14px;flex-wrap:wrap;">' + leftPanel + rightPanel + '</div>';
}


let latestDisplayedTranscripts = [];
let latestAllQ1Period = [];

function toggleDarkMode() {
  const isDark = document.body.classList.toggle('dark-mode');
  const btn = document.getElementById('darkModeBtn');
  if (btn) btn.innerHTML = isDark ? '&#9728; Light' : '&#9790; Dark';
  try { localStorage.setItem('courierDashDark', isDark ? '1' : '0'); } catch (e) {}
}

function togglePresentationMode() {
  const isPres = document.body.classList.toggle('presentation-mode');
  const btn = document.getElementById('presModeBtn');
  if (btn) btn.innerHTML = isPres ? '&#10005; Exit Present' : '&#9974; Present';
}

(function initSavedTheme() {
  try {
    if (localStorage.getItem('courierDashDark') === '1') {
      document.body.classList.add('dark-mode');
      window.addEventListener('DOMContentLoaded', () => {
        const btn = document.getElementById('darkModeBtn');
        if (btn) btn.innerHTML = '&#9728; Light';
      });
    }
  } catch (e) {}
})();

function renderExecutiveBrief(period, allTime, q1PeriodMetrics, q1AllTimeMetrics) {
  const el = document.getElementById('execBriefBanner');
  if (!el) return;
  const csat = q1PeriodMetrics.avgCsat || 0;
  const baseCsat = q1AllTimeMetrics.avgCsat || 0;
  const csatDiff = csat - baseCsat;
  const csatDir = csatDiff >= 0 ? ('+' + csatDiff.toFixed(2) + '\u2605 above') : (csatDiff.toFixed(2) + '\u2605 below');

  // Top negative pillar
  const pillars = period.pillars || {};
  let topPillar = 'None', topPillarNeg = 0, topPillarShare = 0;
  Object.entries(pillars).forEach(([name, p]) => {
    if ((p.neg || 0) > topPillarNeg) {
      topPillarNeg = p.neg;
      topPillar = name;
      topPillarShare = period.neg > 0 ? (p.neg / period.neg) * 100 : 0;
    }
  });

  // Top negative market
  const mNeg = q1PeriodMetrics.marketNeg || {};
  let topMarket = 'All Markets', topMarketPct = 0;
  Object.entries(mNeg).forEach(([m, d]) => {
    if ((d.pct || 0) > topMarketPct) {
      topMarketPct = d.pct;
      topMarket = m;
    }
  });

  el.innerHTML = '<div><strong>Executive Brief:</strong> Combined CSAT is <strong>' + csat.toFixed(2) + '\u2605</strong> (' + csatDir + ' all-time baseline of ' + baseCsat.toFixed(2) + '\u2605) across <strong>' + (q1PeriodMetrics.total || 0).toLocaleString() + '</strong> responses. <strong>' + topPillar + '</strong> drives <strong>' + topPillarShare.toFixed(0) + '%</strong> of negative Q3 transcripts (' + topPillarNeg.toLocaleString() + '), while <strong>' + topMarket + '</strong> leads negative Q1 share at <strong>' + topMarketPct.toFixed(1) + '%</strong>.</div>';
}

function renderMarketPillarHeatmap(periodTranscripts) {
  const container = document.getElementById('heatmapContainer');
  if (!container) return;
  if (!periodTranscripts || periodTranscripts.length === 0) {
    container.innerHTML = '<div style="font-size:12px;color:var(--text-secondary);">No Q3 transcripts in this period to build heatmap.</div>';
    return;
  }

  const pField = getPillarField();
  const pillars = getPillarOrder();
  const markets = [...new Set(periodTranscripts.map(t => t.m).filter(Boolean))].sort();

  const grid = {};
  markets.forEach(m => {
    grid[m] = {};
    pillars.forEach(pl => { grid[m][pl] = { tot: 0, neg: 0 }; });
  });

  periodTranscripts.forEach(t => {
    if (grid[t.m] && grid[t.m][t[pField]]) {
      grid[t.m][t[pField]].tot++;
      if (t.q1 === Q1_NEG) grid[t.m][t[pField]].neg++;
    }
  });

  let html = '<table class="heatmap-table"><thead><tr><th>Market</th>';
  pillars.forEach(pl => {
    const shortName = pl.length > 18 ? pl.slice(0, 17) + '\u2026' : pl;
    html += '<th title="' + pl + '">' + shortName + '</th>';
  });
  html += '</tr></thead><tbody>';

  markets.forEach(m => {
    html += '<tr><td class="hm-market">' + m + '</td>';
    pillars.forEach(pl => {
      const cell = grid[m][pl];
      if (!cell.tot) {
        html += '<td><span style="color:var(--text-secondary);font-size:11px;">—</span></td>';
      } else {
        const negPct = (cell.neg / cell.tot) * 100;
        const bg = negPct >= 75 ? 'rgba(231,76,60,0.28)' : negPct >= 55 ? 'rgba(243,156,18,0.24)' : 'rgba(39,174,96,0.22)';
        const fg = negPct >= 75 ? '#c0392b' : negPct >= 55 ? '#d35400' : '#1e8449';
        const safePl = pl.replace(/'/g, "\\'");
        html += '<td><span class="hm-cell" style="background:' + bg + ';color:' + fg + ';" title="' + m + ' \u2022 ' + pl + ': ' + negPct.toFixed(1) + '% Neg (' + cell.neg + '/' + cell.tot + ') — Click to inspect" onclick="drillMarketPillar(\'' + m + '\', \'' + safePl + '\')">' + negPct.toFixed(0) + '% <span style="font-weight:400;font-size:10.5px;">(' + cell.tot + ')</span></span></td>';
      }
    });
    html += '</tr>';
  });
  html += '</tbody></table>';
  container.innerHTML = html;
}

function drillMarketPillar(market, pillarName) {
  const mf = document.getElementById('marketFilter');
  if (mf) mf.value = market;
  marketFilter = market;
  render();
  openPillarTranscripts(pillarName);
}

function renderKeywordPills(transcripts) {
  const box = document.getElementById('txKeywordPills');
  if (!box) return;
  const stop = new Set(['the','and','for','that','this','with','you','are','not','have','but','from','they','was','were','when','what','your','can','all','there','their','been','has','had','very','just','more','some','into','out','only','get','got','about','also','even','still','much','too','our','its','how','why','who','which','will','would','could','should','order','orders','delivery','deliveries','courier','couriers','uber','stuart','justeat']);
  const counts = {};
  (transcripts || []).forEach(t => {
    if (t.q1 !== Q1_NEG || !t.t) return;
    const words = t.t.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/);
    const seen = new Set();
    words.forEach(w => {
      if (w.length >= 4 && !stop.has(w) && !seen.has(w)) {
        seen.add(w);
        counts[w] = (counts[w] || 0) + 1;
      }
    });
  });
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 8);
  if (top.length === 0) {
    box.innerHTML = '';
    return;
  }
  const curQ = (document.getElementById('txSearchInput')?.value || '').trim().toLowerCase();
  let html = '<span style="font-size:11.5px;font-weight:700;color:var(--text-secondary);">Top Pain Topics:</span>';
  top.forEach(([word, cnt]) => {
    const active = curQ === word ? ' active' : '';
    html += '<span class="kw-pill' + active + '" onclick="toggleKeywordPill(\'' + word + '\')">' + word + ' (' + cnt + ')</span>';
  });
  box.innerHTML = html;
}

function toggleKeywordPill(word) {
  const inp = document.getElementById('txSearchInput');
  if (!inp) return;
  inp.value = (inp.value.trim().toLowerCase() === word) ? '' : word;
  applyTxFilters();
  renderKeywordPills(latestPeriodTranscripts);
}

function downloadSelectedData() {
  // Determine active tab to export the most relevant filtered slice
  const activeTab = document.querySelector('.nav-tab.active')?.dataset?.tab || 'overview';
  let rowsToExport = [];
  let filename = 'courier_feedback_' + (currentPeriod || 'selected');
  if (marketFilter && marketFilter !== 'all') filename += '_' + marketFilter;
  if (goldOnly) filename += '_gold';

  if (activeTab === 'q1only') {
    const ds = D.q1NoQ3 || { all: [], gold: [] };
    let q1Rows = goldOnly ? (ds.gold || []) : (ds.all || []);
    if (marketFilter && marketFilter !== 'all') q1Rows = q1Rows.filter(r => r.m === marketFilter);
    if (courierFilter) q1Rows = q1Rows.filter(r => r.c === courierFilter);
    const sentVal = document.getElementById('q1SentimentSelect')?.value || 'all';
    if (sentVal === 'neg') q1Rows = q1Rows.filter(r => r.neg);
    else if (sentVal === 'pos') q1Rows = q1Rows.filter(r => r.pos);
    rowsToExport = q1Rows.map(r => ({
      Date: r.d,
      Market: r.m,
      Platform: r.p,
      Q1_Rating: r.q1,
      Star_Score: r.s || (r.neg ? 1 : 5),
      Sentiment: r.neg ? 'Negative' : 'Positive',
      Courier_ID: r.c
    }));
    filename += '_q1_only.csv';
  } else {
    const tx = latestDisplayedTranscripts.length ? latestDisplayedTranscripts : latestPeriodTranscripts;
    rowsToExport = tx.map(t => ({
      Date: t.d,
      Market: t.m,
      Platform: t.p,
      Q1_Rating: t.q1,
      Star_Score: t.s || '',
      Resolved_Q2: t.q2,
      L1_Pillar: t.l1,
      L2_Pillar: t.l2,
      Courier_ID: t.c,
      Transcript: (t.t || '').replace(/[\r\n]+/g, ' ')
    }));
    filename += '_selected_transcripts.csv';
  }

  if (!rowsToExport.length) {
    alert('No rows match the current filter selection to download.');
    return;
  }

  const headers = Object.keys(rowsToExport[0]);
  const csvLines = [headers.join(',')];
  rowsToExport.forEach(obj => {
    csvLines.push(headers.map(k => '"' + String(obj[k] ?? '').replace(/"/g, '""') + '"').join(','));
  });
  const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}


let platformFilter = 'all';
let showPrevDeltas = false;
let prevPeriodPillarNeg = {};

function toggleShowDeltas() {
  showPrevDeltas = !showPrevDeltas;
  const btn = document.getElementById('toggleDeltaBtn');
  if (btn) btn.classList.toggle('active', showPrevDeltas);
  render();
}

function populatePlatformFilter() {
  const sel = document.getElementById('platformFilter');
  if (!sel || sel.options.length > 1) return;
  const ds = getDataset();
  const q1No = D.q1NoQ3 || { all: [] };
  const platforms = new Set();
  (ds.transcripts || []).forEach(t => { if (t.p) platforms.add(t.p); });
  (q1No.all || []).forEach(r => { if (r.p) platforms.add(r.p); });
  [...platforms].sort().forEach(p => {
    const opt = document.createElement('option');
    opt.value = p;
    opt.textContent = p;
    sel.appendChild(opt);
  });
}

function getPreviousPeriodKey() {
  const sel = document.getElementById('periodValueSelect');
  if (!sel || sel.selectedIndex <= 0) return null;
  return sel.options[sel.selectedIndex - 1].value;
}

function computePrevPeriodBaselines() {
  prevPeriodPillarNeg = {};
  const prevKey = getPreviousPeriodKey();
  if (!prevKey || periodMode === 'custom') return;
  const ds = getDataset();
  const pField = getPillarField();
  let rows = ds.transcripts || [];
  rows = rows.filter(t => {
    if (periodMode === 'weekly') return t.w === prevKey;
    if (periodMode === 'monthly') return t.d.startsWith(prevKey);
    if (periodMode === 'quarterly') return getQuarter(t.d) === prevKey;
    return t.d.startsWith(prevKey);
  });
  if (marketFilter && marketFilter !== 'all') rows = rows.filter(t => t.m === marketFilter);
  if (platformFilter && platformFilter !== 'all') rows = rows.filter(t => t.p === platformFilter);
  if (courierFilter) rows = rows.filter(t => t.c === courierFilter);

  const counts = {};
  rows.forEach(t => {
    const pl = t[pField];
    if (!pl) return;
    if (!counts[pl]) counts[pl] = { tot: 0, neg: 0 };
    counts[pl].tot++;
    if (t.q1 === Q1_NEG) counts[pl].neg++;
  });
  Object.entries(counts).forEach(([pl, c]) => {
    prevPeriodPillarNeg[pl] = c.tot ? (c.neg / c.tot) * 100 : 0;
  });
}

function renderRepeatFrictionCouriers(transcripts) {
  const box = document.getElementById('txRepeatCouriers');
  if (!box) return;
  const counts = {};
  (transcripts || []).forEach(t => {
    if (t.q1 === Q1_NEG && t.c) {
      counts[t.c] = (counts[t.c] || 0) + 1;
    }
  });
  const repeats = Object.entries(counts).filter(([, cnt]) => cnt >= 2).sort((a, b) => b[1] - a[1]).slice(0, 8);
  if (repeats.length === 0) {
    box.innerHTML = '';
    return;
  }
  let html = '<span style="font-size:11.5px;font-weight:700;color:var(--text-secondary);">Repeat-Friction Couriers (2+ Neg):</span>';
  repeats.forEach(([cid, cnt]) => {
    html += '<span class="courier-badge" title="Click to filter entire dashboard to courier ' + cid + '" onclick="filterByCourierId(\'' + cid + '\')">' + cid + ' (' + cnt + 'x)</span>';
  });
  box.innerHTML = html;
}

function filterByCourierId(cid) {
  courierFilter = cid;
  const cf = document.getElementById('courierFilter');
  if (cf) cf.value = cid;
  const cc = document.getElementById('courierClear');
  if (cc) cc.classList.remove('hidden');
  render();
}

function syncStateToUrl() {
  try {
    const params = new URLSearchParams();
    if (periodMode) params.set('mode', periodMode);
    if (currentPeriod) params.set('period', currentPeriod);
    if (marketFilter && marketFilter !== 'all') params.set('market', marketFilter);
    if (platformFilter && platformFilter !== 'all') params.set('platform', platformFilter);
    if (goldOnly) params.set('gold', '1');
    if (courierFilter) params.set('courier', courierFilter);
    if (currentView) params.set('view', currentView);
    const activeTab = document.querySelector('.nav-tab.active')?.dataset?.tab;
    if (activeTab && activeTab !== 'overview') params.set('tab', activeTab);
    const qs = params.toString();
    history.replaceState(null, '', qs ? ('?' + qs) : location.pathname);
  } catch (e) {}
}

function restoreStateFromUrl() {
  try {
    const params = new URLSearchParams(location.search);
    if (params.has('mode')) {
      periodMode = params.get('mode');
      const pm = document.getElementById('periodModeSelect');
      if (pm) pm.value = periodMode;
      if (typeof updatePeriodDropdown === 'function') updatePeriodDropdown();
    }
    if (params.has('period')) {
      currentPeriod = params.get('period');
      const pv = document.getElementById('periodValueSelect');
      if (pv) pv.value = currentPeriod;
    }
    if (params.has('market')) {
      marketFilter = params.get('market');
      const mf = document.getElementById('marketFilter');
      if (mf) mf.value = marketFilter;
    }
    if (params.has('platform')) {
      platformFilter = params.get('platform');
      const pf = document.getElementById('platformFilter');
      if (pf) pf.value = platformFilter;
    }
    if (params.get('gold') === '1') {
      goldOnly = true;
      const go = document.getElementById('goldOnly');
      if (go) go.checked = true;
    }
    if (params.has('courier')) {
      courierFilter = params.get('courier');
      const cf = document.getElementById('courierFilter');
      if (cf) cf.value = courierFilter;
      const cc = document.getElementById('courierClear');
      if (cc) cc.classList.remove('hidden');
    }
    if (params.has('view')) {
      currentView = params.get('view');
      const vs = document.getElementById('viewSelect');
      if (vs) vs.value = currentView;
    }
    if (params.has('tab') && typeof switchDashTab === 'function') {
      switchDashTab(params.get('tab'));
    }
  } catch (e) {}
}

function render() {
  const periodTranscripts = getPeriodTranscripts();
  const allTranscripts = getFilteredTranscripts();
  const period = computeMetrics(periodTranscripts);
  const allTime = computeMetrics(allTranscripts); updateExecutiveSummary(period, allTime);

  // Renamed Dashboard Header Title
  const baseTitle = goldOnly
    ? 'Courier CSAT Analysis — Gold Couriers (CA & UK)'
    : 'Courier CSAT Analysis';
  document.getElementById('dashTitle').textContent = currentView === 'L2'
    ? (goldOnly ? 'Courier CSAT Analysis — Gold Couriers (L2: 12 Pillars)' : 'Courier CSAT Analysis (L2: 12 Pillars)')
    : baseTitle;

  const label = goldOnly ? 'Gold Couriers' : 'All Couriers';
  const filterLabel = courierFilter ? ' (filtered)' : '';
  document.getElementById('transcriptLabel').innerHTML = '<strong>' + label + filterLabel + ': ' + allTime.total.toLocaleString() + ' Q3 transcripts</strong>';
  document.getElementById('periodLabel').textContent = period.total.toLocaleString() + ' Q3 transcripts this period';

  // Total Q1 respondents = Q3 transcripts + Q1-only ratings
  const allQ1Period = getAllQ1Responses();
  const allQ1AllTime = allTranscripts.concat(
    (goldOnly ? (D.q1NoQ3.gold || []) : (D.q1NoQ3.all || []))
      .filter(r => !courierFilter || r.c === courierFilter)
      .filter(r => marketFilter === 'all' || r.m === marketFilter)
      .map(r => ({
        q1: r.q1 || r.q || '',
        neg: r.neg !== undefined ? r.neg : (r.n || false),
        pos: r.pos !== undefined ? r.pos : !(r.neg !== undefined ? r.neg : (r.n || false)),
        m: r.m, q2: 'No'
      }))
  );

  const q1PeriodMetrics = computeQ1Metrics(allQ1Period);
  const q1AllTimeMetrics = computeQ1Metrics(allQ1AllTime);

  renderCard('negQ1', q1PeriodMetrics.negQ1Pct, q1AllTimeMetrics.negQ1Pct, 'pp', false);
  renderCard('posQ1', q1PeriodMetrics.posQ1Pct, q1AllTimeMetrics.posQ1Pct, 'pp', true);
  renderCard('res', period.resPct, allTime.resPct, 'pp', true);
  const q1OnlyRowsPeriod = allQ1Period.slice(period.total);
  const q1OnlyAvgPeriod = q1OnlyRowsPeriod.length ? (q1OnlyRowsPeriod.reduce((a,r)=>a+(Number(r.s)||(r.neg?1.5:4.5)),0)/q1OnlyRowsPeriod.length) : 0;
  const _csatVal = q1PeriodMetrics.avgCsat||0; document.getElementById('avgCsatVal').textContent = _csatVal.toFixed(2) + '\u2605'; const _bar = document.getElementById('avgCsatBar'); if (_bar) _bar.style.width = Math.min(100, Math.max(0, (_csatVal / 5) * 100)).toFixed(1) + '%';
  document.getElementById('avgCsatSub').innerHTML = 'Q1-only: <strong>' + q1OnlyAvgPeriod.toFixed(2) + '\u2605</strong> \u2022 Q3: <strong>' + (period.avgCsat||0).toFixed(2) + '\u2605</strong> (all-time ' + (q1AllTimeMetrics.avgCsat||0).toFixed(2) + '\u2605)';

  // Q3 Transcripts Card (Only couriers who submitted written feedback)
  document.getElementById('countVal').textContent = period.total.toLocaleString();
  document.getElementById('countSub').textContent = 'of ' + allTime.total.toLocaleString() + ' all-time';

  // Q1 Respondents Card (Total volume who rated Q1, with or without feedback)
  document.getElementById('q1CountVal').textContent = q1PeriodMetrics.total.toLocaleString();
  document.getElementById('q1CountSub').textContent = 'of ' + q1AllTimeMetrics.total.toLocaleString() + ' all-time';

  populatePlatformFilter();
  if (showPrevDeltas) computePrevPeriodBaselines();
  renderActiveFilterChips();
  syncStateToUrl();
  renderExecutiveBrief(period, allTime, q1PeriodMetrics, q1AllTimeMetrics);
  renderTrendAndStars(Object.assign({}, q1PeriodMetrics, {rows: allQ1Period}), q1AllTimeMetrics);
  renderMarketPillarHeatmap(periodTranscripts);
  renderMarketChart(q1PeriodMetrics.marketNeg || {}, 'neg');
  renderMarketChart(q1PeriodMetrics.marketPos || {}, 'pos');
  renderPillars(period.pillars || {}, period.total);
  renderTranscriptsDynamic(periodTranscripts);
  try { renderComparison(period, allTime, q1PeriodMetrics, q1AllTimeMetrics); } catch (e) { console.error('renderComparison:', e); }
  try { renderQ1Only(); } catch (e) { console.error('renderQ1Only:', e); }
  if (periodMode !== 'custom') updateNavButtons();
}

function renderCard(prefix, periodVal, allTimeVal, unit, higherIsBetter) {
  document.getElementById(prefix + 'Val').textContent = periodVal.toFixed(1) + '%';
  const diff = periodVal - allTimeVal;
  const diffStr = (diff > 0 ? 'up ' : diff < 0 ? 'down ' : '') + Math.abs(diff).toFixed(1) + ' ' + unit;
  const isGood = higherIsBetter ? diff >= 0 : diff <= 0;
  const cls = diff === 0 ? 'neutral' : (isGood ? 'good' : 'bad');
  document.getElementById(prefix + 'Sub').innerHTML = 'vs. all-time ' + allTimeVal.toFixed(1) + '%, <span class="kpi-change ' + cls + '">' + diffStr + '</span>';
}

function renderMarketChart(marketData, type) {
  const isNeg = type === 'neg';
  const container = document.getElementById(isNeg ? 'marketChart' : 'marketChartPos');
  container.innerHTML = '';
  const countKey = isNeg ? 'neg' : 'pos';
  const label = isNeg ? 'neg' : 'pos';
  const entries = Object.entries(marketData).sort((a,b) => b[1][countKey] - a[1][countKey]);
  if (entries.length === 0 || entries.every(([,v]) => v[countKey] === 0)) {
    container.innerHTML = '<div style="padding:20px;color:var(--text-secondary);">No ' + (isNeg ? 'negative' : 'positive') + ' Q1 transcripts in this period.</div>';
    return;
  }
  entries.forEach(([market, data]) => {
    const row = document.createElement('div');
    row.className = 'bar-row clickable'; row.title = 'Click to filter dashboard to ' + market; row.onclick = () => { const mf = document.getElementById('marketFilter'); if (mf) { mf.value = (marketFilter === market) ? 'all' : market; marketFilter = mf.value; render(); } };
    const color = isNeg ? (MARKET_COLORS[market] || '#7f8c8d') : (MARKET_COLORS_POS[market] || '#27ae60');
    row.innerHTML = '<div class="bar-label">' + market + '</div><div class="bar-track"><div class="bar-fill" style="width:' + Math.max(data.pct, 1) + '%;background:' + color + ';"></div></div><div class="bar-value">' + data.pct.toFixed(1) + '% \u2022 ' + data[countKey] + ' ' + label + '</div>';
    container.appendChild(row);
  });
}

function renderPillars(pillars, totalTranscripts) {
  const container = document.getElementById('pillarsRow'); container.classList.toggle('l2-grid', currentView === 'L2');
  container.innerHTML = '';
  getPillarOrder().forEach(pl => {
    const p = pillars[pl] || { total:0, share:0, neg:0, pos:0, res:0, negPct:0, posPct:0, resPct:0, avgCsat:0 };
    let deltaHtml = '';
    if (showPrevDeltas && prevPeriodPillarNeg[pl] !== undefined) {
      const d = p.negPct - prevPeriodPillarNeg[pl];
      const cls = d > 0.5 ? 'delta-worse' : d < -0.5 ? 'delta-better' : 'delta-flat';
      const sign = d > 0 ? '+' : '';
      deltaHtml = '<span class="delta-pill ' + cls + '" title="vs. previous period">' + sign + d.toFixed(1) + 'pp</span>';
    }
    const color = getPillarColors()[pl];
    const card = document.createElement('div');
    card.className = 'pillar-card'; card.title = 'Click to inspect Q3 transcripts for ' + pl; card.onclick = () => openPillarTranscripts(pl);
    card.style.borderBottomColor = color;
    card.innerHTML = '<div class="pillar-header"><div class="pillar-dot" style="background:' + color + ';"></div><div class="pillar-name">' + pl + '</div></div><div class="pillar-share" style="color:' + color + ';">' + p.share.toFixed(1) + '%</div><div class="pillar-count">' + p.total + ' of ' + totalTranscripts + ' Q3 \u2022 ' + p.total + ' in pillar</div><div class="pillar-badges"><span class="badge neg">Neg ' + p.negPct.toFixed(1) + '%</span><span class="badge pos">Pos ' + p.posPct.toFixed(1) + '%</span><span class="badge res">Resolved ' + p.resPct.toFixed(1) + '%</span><span class="badge" style="background:rgba(41,128,185,.12);color:var(--blue,#2980b9);">Avg ' + (p.avgCsat||0).toFixed(2) + '\u2605</span></div>';
    container.appendChild(card);
  });
}

function renderTranscriptsDynamic(periodTranscripts, fromFilter) {
  if (!fromFilter) { latestPeriodTranscripts = periodTranscripts; renderKeywordPills(periodTranscripts); renderRepeatFrictionCouriers(periodTranscripts); }
  latestDisplayedTranscripts = periodTranscripts;
  const container = document.getElementById('transcriptsSection');
  container.innerHTML = '';
  getPillarOrder().forEach(pl => {
    const plRows = periodTranscripts.filter(t => t[getPillarField()] === pl);
    if (plRows.length === 0) return;
    const negCount = plRows.filter(t => t.q1 === Q1_NEG).length;
    const negPct = (negCount / plRows.length * 100).toFixed(1);
    const color = getPillarColors()[pl];
    const section = document.createElement('div');
    section.className = 'transcript-section';
    let tableHTML = '<div class="transcript-body"><div style="padding:0 4px 4px 18px;font-size:11px;color:var(--text-secondary);">' + plRows.length + ' Q3 transcript' + (plRows.length > 1 ? 's' : '') + ' \u2014 click any row.</div>';
    tableHTML += '<table class="transcript-table"><thead><tr><th>Date</th><th>Mkt</th><th>Plat</th><th>Q1</th><th>Q2</th><th>Courier ID</th><th>Q3 Text</th></tr></thead><tbody>';
    plRows.slice(0, 150).forEach(t => {
      const q1Class = t.q1 === Q1_NEG ? 'neg' : 'pos';
      const q2Class = t.q2 === 'Yes' ? 'yes' : 'no';
      tableHTML += '<tr><td style="white-space:nowrap;">' + t.d + '</td><td><strong>' + t.m + '</strong></td><td>' + t.p + '</td><td><span class="q1-badge ' + q1Class + '">' + t.q1 + '</span></td><td><span class="q2-badge ' + q2Class + '">' + t.q2 + '</span></td><td><div class="courier-id" title="' + t.c + '">' + t.c + '</div></td><td class="q3-text">' + escapeHTML(t.t) + '</td></tr>';
    });
    if (plRows.length > 150) tableHTML += '<tr><td colspan=7 style=text-align:center;padding:8px;color:var(--text-secondary);font-size:12px>Showing first 150 of ' + plRows.length.toLocaleString() + ' transcripts (download CSV for full list)</td></tr>'; tableHTML += '</tbody></table></div>';
    section.innerHTML = '<div class="transcript-header" onclick="this.parentElement.classList.toggle(\'expanded\')"><div class="transcript-dot" style="background:' + color + ';"></div><div class="transcript-name">' + pl + '</div><span class="transcript-badge" style="background:' + color + '22;color:' + color + ';">' + negPct + '% neg</span><span class="transcript-count">' + plRows.length + ' transcript' + (plRows.length > 1 ? 's' : '') + '</span><span class="transcript-chevron">\u25BC</span></div>' + tableHTML;
    container.appendChild(section);
  });
  if (container.innerHTML === '') {
    container.innerHTML = '<div class="chart-card" style="padding:20px;color:var(--text-secondary);">No Q3 transcripts in this period.</div>';
  }
}

function renderComparison(period, allTime, q1PeriodMetrics, q1AllTimeMetrics) {
  const table = document.getElementById('compareTable');
  let periodLabel;
  if (periodMode === 'weekly') {
    const ws = new Date(currentPeriod + "T00:00:00"); const we = new Date(ws.getTime()); we.setDate(we.getDate() + 6);
    periodLabel = formatDate(ws) + ' \u2013 ' + formatDate(we);
  } else if (periodMode === 'monthly') {
    const dt = new Date(currentPeriod + '-01T00:00:00');
    periodLabel = dt.toLocaleDateString('en-GB', { month:'long', year:'numeric' });
  } else if (periodMode === 'quarterly') {
    periodLabel = currentPeriod.substring(0, 4) + ' Q' + currentPeriod.substring(5);
  } else if (periodMode === 'yearly') {
    periodLabel = currentPeriod;
  } else {
    periodLabel = formatDate(new Date(customStart + "T00:00:00")) + ' \u2013 ' + formatDate(new Date(customEnd + "T00:00:00"));
  }

  function arrow(val, allVal, higherIsBetter) {
    const diff = val - allVal;
    if (isNaN(diff) || allVal === 0) return '<span class="compare-arrow neutral">\u2014</span>';
    const sign = diff > 0 ? '\u25b2 +' : diff < 0 ? '\u25bc \u2212' : '\u2014 0';
    const isGood = higherIsBetter ? diff > 0 : diff < 0;
    const cls = diff === 0 ? 'neutral' : (isGood ? 'good' : 'bad');
    return '<span class="compare-arrow ' + cls + '">' + sign + Math.abs(diff).toFixed(1) + 'pp</span>';
  }
  function row(name, pv, av, fmt, hib) {
    return '<tr><td class="metric-name">' + name + '</td><td>' + fmt(pv) + '</td><td>' + fmt(av) + '</td><td>' + (typeof pv === 'number' && typeof av === 'number' ? arrow(pv, av, hib) : '<span class="compare-arrow neutral">\u2014</span>') + '</td></tr>';
  }
  const pct = v => v.toFixed(1) + '%';
  const num = v => v.toLocaleString();
  let html = '<thead><tr><th>Metric</th><th>' + periodLabel + '</th><th>All-time</th><th>vs All-time</th></tr></thead><tbody>';
  html += row('Classified Q3 Transcripts', period.total, allTime.total, num, true);
  html += row('Negative Q1 %', period.negQ1Pct, allTime.negQ1Pct, pct, false);
  html += row('Positive Q1 %', period.posQ1Pct, allTime.posQ1Pct, pct, true);
  html += row('Resolution Rate', period.resPct, allTime.resPct, pct, true); const _cf2 = v => v.toFixed(2) + '\u2605'; html += row('Combined CSAT Score (Q1+Q3)', q1PeriodMetrics.avgCsat || 0, q1AllTimeMetrics.avgCsat || 0, _cf2, true); const _cf = v => v.toFixed(2) + '\u2605'; const _cfQ3 = v => v.toFixed(2) + '★'; html += row('Avg CSAT Score (Q3)', period.avgCsat || 0, allTime.avgCsat || 0, _cfQ3, true);
  getPillarOrder().forEach(pl => {
    const pP = (period.pillars[pl] || {}).negPct || 0;
    const aP = (allTime.pillars[pl] || {}).negPct || 0;
    html += row(pl + ' Neg%', pP, aP, pct, false);
  });
  html += '</tbody>';
  table.innerHTML = html;
}

function onQ1PeriodModeChange() {
  q1PeriodMode = document.getElementById('q1PeriodMode').value;
  const nav = document.getElementById('q1PeriodNav');
  if (q1PeriodMode === 'all') {
    nav.classList.add('hidden');
  } else {
    nav.classList.remove('hidden');
    populateQ1PeriodValue();
  }
  renderQ1Only();
}

function populateQ1PeriodValue() {
  const ds = D.q1NoQ3 || { all: [], gold: [] };
  let rows = goldOnly ? (ds.gold || []) : (ds.all || []);
  if (courierFilter) rows = rows.filter(r => r.c === courierFilter);
  const sel = document.getElementById('q1PeriodValue');
  sel.innerHTML = '';
  if (q1PeriodMode === 'weekly') {
    const weeks = [...new Set(rows.map(r => r.w))].filter(Boolean).sort();
    weeks.forEach(w => {
      const opt = document.createElement('option');
      opt.value = w;
      const s = new Date(w + "T00:00:00"); const e = new Date(s.getTime()); e.setDate(e.getDate() + 6);
      opt.text = formatDate(s) + ' \u2013 ' + formatDate(e);
      sel.appendChild(opt);
    });
    q1PeriodValue = weeks[weeks.length - 1] || '';
  } else if (q1PeriodMode === 'monthly') {
    const months = [...new Set(rows.map(r => r.d.substring(0, 7)))].filter(Boolean).sort();
    months.forEach(m => {
      const opt = document.createElement('option');
      opt.value = m;
      const dt = new Date(m + '-01T00:00:00');
      opt.text = dt.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
      sel.appendChild(opt);
    });
    q1PeriodValue = months[months.length - 1] || '';
  } else if (q1PeriodMode === 'quarterly') {
    const quarters = [...new Set(rows.map(r => getQuarter(r.d)))].filter(Boolean).sort();
    quarters.forEach(q => {
      const opt = document.createElement('option');
      opt.value = q;
      opt.text = q.substring(0, 4) + ' Q' + q.substring(5);
      sel.appendChild(opt);
    });
    q1PeriodValue = quarters[quarters.length - 1] || '';
  } else if (q1PeriodMode === 'yearly') {
    const years = [...new Set(rows.map(r => r.d.substring(0, 4)))].filter(Boolean).sort();
    years.forEach(y => {
      const opt = document.createElement('option');
      opt.value = y; opt.text = y;
      sel.appendChild(opt);
    });
    q1PeriodValue = years[years.length - 1] || '';
  }
  sel.value = q1PeriodValue;
}

function navQ1Period(dir) {
  const sel = document.getElementById('q1PeriodValue');
  const options = Array.from(sel.options);
  const idx = options.findIndex(o => o.value === q1PeriodValue);
  const newIdx = idx + dir;
  if (newIdx >= 0 && newIdx < options.length) {
    q1PeriodValue = options[newIdx].value;
    sel.value = q1PeriodValue;
    renderQ1Only();
  }
}

function renderQ1Only() {
  const ds = D.q1NoQ3 || { all: [], gold: [] };
  let rows = goldOnly ? (ds.gold || []) : (ds.all || []);
  if (courierFilter) rows = rows.filter(r => r.c === courierFilter);

  if (q1PeriodMode === 'weekly') {
    rows = rows.filter(r => r.w === q1PeriodValue);
  } else if (q1PeriodMode === 'monthly') {
    rows = rows.filter(r => r.d.substring(0, 7) === q1PeriodValue);
  } else if (q1PeriodMode === 'quarterly') {
    rows = rows.filter(r => getQuarter(r.d) === q1PeriodValue);
  } else if (q1PeriodMode === 'yearly') {
    rows = rows.filter(r => r.d.substring(0, 4) === q1PeriodValue);
  }

  const sentSel = document.getElementById('q1SentimentSelect');
  const sentFilter = sentSel ? sentSel.value : 'all';
  if (sentFilter === 'neg') {
    rows = rows.filter(r => r.neg);
  } else if (sentFilter === 'pos') {
    rows = rows.filter(r => r.pos);
  }

  rows = rows.slice().sort((a, b) => (b.d > a.d ? 1 : b.d < a.d ? -1 : 0));

  const negCount = rows.filter(r => r.neg).length;
  const posCount = rows.filter(r => r.pos).length; const q1Avg = rows.length ? (rows.reduce((a,r)=>a+(Number(r.s)||(r.neg?1.5:4.5)),0)/rows.length).toFixed(2) : "0.00";

  renderQ1Compare(rows);

  const summary = document.getElementById('q1OnlySummary');
  summary.innerHTML = '<div class="sum-item"><span class="sum-num">' + rows.length + '</span> total</div>'
    + '<div class="sum-item"><span class="sum-num neg">' + negCount + '</span> negative (1-2\u2605)</div>'
    + '<div class="sum-item"><span class="sum-num pos">' + posCount + '</span> positive (3-5\u2605)</div>' + '<div class="sum-item"><span class="sum-num" style="color:var(--blue,#2980b9);">' + q1Avg + '\u2605</span> avg CSAT</div>';

  const table = document.getElementById('q1OnlyTable');
  if (rows.length === 0) {
    table.innerHTML = '<tbody><tr><td style="padding:20px;color:var(--text-secondary);">' + (goldOnly ? 'No gold couriers in this category.' : 'No couriers in this category for the selected filters.') + '</td></tr></tbody>';
    return;
  }

  let html = '<thead><tr><th>Date</th><th>Market</th><th>Platform</th><th>Q1 Rating</th><th>Sentiment</th><th>Courier ID</th></tr></thead><tbody>';
  rows.slice(0, 200).forEach(r => {
    const q1Class = r.neg ? 'neg' : 'pos';
    const sentLabel = r.neg ? 'Negative' : 'Positive';
    const sentColor = r.neg ? 'var(--red)' : 'var(--green)';
    html += '<tr><td style="white-space:nowrap;">' + r.d + '</td><td><strong>' + r.m + '</strong></td><td>' + r.p + '</td><td><span class="q1-badge ' + q1Class + '">' + r.q1 + '</span></td><td style="color:' + sentColor + ';font-weight:600;">' + sentLabel + '</td><td><div class="courier-id" title="' + r.c + '">' + r.c + '</div></td></tr>';
  });
  html += '</tbody>';
  table.innerHTML = html;
}

function renderQ1Compare(q1OnlyRows) {
  const container = document.getElementById('q1CompareContainer');
  if (!container) return;
  const ds = getDataset();
  let bothRows = ds.transcripts.filter(t => {
    if (q1PeriodMode === 'weekly') return t.w === q1PeriodValue;
    if (q1PeriodMode === 'monthly') return t.d.substring(0, 7) === q1PeriodValue;
    if (q1PeriodMode === 'quarterly') return getQuarter(t.d) === q1PeriodValue;
    if (q1PeriodMode === 'yearly') return t.d.substring(0, 4) === q1PeriodValue;
    return true;
  });
  if (courierFilter) bothRows = bothRows.filter(t => t.c === courierFilter);
  const Q1N = '1-2\u2605';
  const Q1P = '3-5\u2605';
  const onlyTotal = q1OnlyRows.length;
  const onlyNeg = q1OnlyRows.filter(r => r.neg).length;
  const onlyPos = q1OnlyRows.filter(r => r.pos).length;
  const bothTotal = bothRows.length;
  const bothNeg = bothRows.filter(r => r.q1 === Q1N).length;
  const bothPos = bothRows.filter(r => r.q1 === Q1P).length;
  const onlyNegPct = onlyTotal > 0 ? (onlyNeg / onlyTotal * 100) : 0;
  const onlyPosPct = onlyTotal > 0 ? (onlyPos / onlyTotal * 100) : 0;
  const bothNegPct = bothTotal > 0 ? (bothNeg / bothTotal * 100) : 0;
  const bothPosPct = bothTotal > 0 ? (bothPos / bothTotal * 100) : 0;
  let html = '<div class="q1-compare-grid">';
  html += '<div class="q1-compare-card"><div class="q1-compare-title">Negative vs Positive: Q1-Only vs Q1+Q3</div>';
  html += '<div class="q1-compare-bar-row"><div class="q1-compare-bar-label" style="color:var(--red);">Q1-Only Neg</div><div class="q1-compare-bar-track"><div class="q1-compare-bar-fill" style="width:' + Math.max(onlyNegPct, 1) + '%;background:var(--red);"></div></div><div class="q1-compare-bar-val">' + onlyNegPct.toFixed(1) + '% (' + onlyNeg + ')</div></div>';
  html += '<div class="q1-compare-bar-row"><div class="q1-compare-bar-label" style="color:var(--green);">Q1-Only Pos</div><div class="q1-compare-bar-track"><div class="q1-compare-bar-fill" style="width:' + Math.max(onlyPosPct, 1) + '%;background:var(--green);"></div></div><div class="q1-compare-bar-val">' + onlyPosPct.toFixed(1) + '% (' + onlyPos + ')</div></div>';
  html += '<div style="height:6px;"></div>';
  html += '<div class="q1-compare-bar-row"><div class="q1-compare-bar-label" style="color:var(--red);">Q1+Q3 Neg</div><div class="q1-compare-bar-track"><div class="q1-compare-bar-fill" style="width:' + Math.max(bothNegPct, 1) + '%;background:var(--red);opacity:.7;"></div></div><div class="q1-compare-bar-val">' + bothNegPct.toFixed(1) + '% (' + bothNeg + ')</div></div>';
  html += '<div class="q1-compare-bar-row"><div class="q1-compare-bar-label" style="color:var(--green);">Q1+Q3 Pos</div><div class="q1-compare-bar-track"><div class="q1-compare-bar-fill" style="width:' + Math.max(bothPosPct, 1) + '%;background:var(--green);opacity:.7;"></div></div><div class="q1-compare-bar-val">' + bothPosPct.toFixed(1) + '% (' + bothPos + ')</div></div>';
  html += '</div>';
  html += '<div class="q1-compare-card"><div class="q1-compare-title">Group Comparison Stats</div>';
  html += '<div class="q1-compare-stat"><span class="q1-compare-stat-label">Total Responses</span><span><b>' + onlyTotal + '</b> (Q1-only) vs <b>' + bothTotal + '</b> (Q1+Q3)</span></div>';
  html += '<div class="q1-compare-stat"><span class="q1-compare-stat-label">Negative Rate</span><span><span class="q1-compare-stat-val neg">' + onlyNegPct.toFixed(1) + '%</span> vs <span class="q1-compare-stat-val neg">' + bothNegPct.toFixed(1) + '%</span></span></div>';
  html += '<div class="q1-compare-stat"><span class="q1-compare-stat-label">Positive Rate</span><span><span class="q1-compare-stat-val pos">' + onlyPosPct.toFixed(1) + '%</span> vs <span class="q1-compare-stat-val pos">' + bothPosPct.toFixed(1) + '%</span></span></div>';
  var moreNeg = onlyNegPct > bothNegPct ? 'Q1-Only couriers are more negative' : bothNegPct > onlyNegPct ? 'Q1+Q3 couriers are more negative' : 'Both groups have similar negativity';
  html += '<div class="q1-compare-stat" style="margin-top:6px;"><span class="q1-compare-stat-label">Key Insight</span><span style="font-size:11px;font-weight:600;color:var(--red);">' + moreNeg + '</span></div>';
  var q3Rate = (onlyTotal + bothTotal) > 0 ? (bothTotal / (onlyTotal + bothTotal) * 100).toFixed(1) : 0;
  html += '<div class="q1-compare-stat"><span class="q1-compare-stat-label">Q3 Response Rate</span><span style="font-size:11px;font-weight:600;color:var(--blue);">' + q3Rate + '% provided Q3 text</span></div>';
  html += '</div>';
  var onlyNegDeg = onlyNegPct * 3.6;
  html += '<div class="q1-compare-card"><div class="q1-compare-title">Sentiment Split: Q1-Only</div>';
  html += '<div class="q1-donut-wrap"><div class="q1-donut" style="background:conic-gradient(var(--red) 0deg ' + onlyNegDeg + 'deg, var(--green) ' + onlyNegDeg + 'deg 360deg);"><span class="q1-donut-label">' + onlyTotal + '</span></div>';
  html += '<div class="q1-donut-legend"><div class="leg-neg">' + onlyNegPct.toFixed(1) + '% Neg (' + onlyNeg + ')</div><div class="leg-pos">' + onlyPosPct.toFixed(1) + '% Pos (' + onlyPos + ')</div><div style="color:var(--text-secondary);margin-top:2px;">No Q3 text</div></div></div>';
  html += '</div>';
  var bothNegDeg = bothNegPct * 3.6;
  html += '<div class="q1-compare-card"><div class="q1-compare-title">Sentiment Split: Q1+Q3</div>';
  html += '<div class="q1-donut-wrap"><div class="q1-donut" style="background:conic-gradient(var(--red) 0deg ' + bothNegDeg + 'deg, var(--green) ' + bothNegDeg + 'deg 360deg);"><span class="q1-donut-label">' + bothTotal + '</span></div>';
  html += '<div class="q1-donut-legend"><div class="leg-neg">' + bothNegPct.toFixed(1) + '% Neg (' + bothNeg + ')</div><div class="leg-pos">' + bothPosPct.toFixed(1) + '% Pos (' + bothPos + ')</div><div style="color:var(--text-secondary);margin-top:2px;">With Q3 text</div></div></div>';
  html += '</div>';
  html += '</div>';
  container.innerHTML = html;
}

function downloadPeriodCSV() {
  const rows = getPeriodTranscripts();
  downloadCSV(rows, 'csat_period_' + (periodMode === 'custom' ? customStart + '_to_' + customEnd : currentPeriod) + (goldOnly ? '_gold' : '_all') + (courierFilter ? '_' + courierFilter.substring(0, 8) : '') + '.csv');
}

function downloadAllCSV() {
  const rows = getFilteredTranscripts();
  downloadCSV(rows, 'csat_all_transcripts' + (goldOnly ? '_gold' : '_all') + (courierFilter ? '_' + courierFilter.substring(0, 8) : '') + '.csv');
}

function downloadCSV(rows, filename) {
  const headers = ['Pillar', 'Date', 'Market', 'Platform', 'Q1', 'Q2', 'Courier ID', 'Q3 Text'];
  let csv = headers.join(',') + '\n';
  rows.forEach(r => {
    const vals = [r.pl, r.d, r.m, r.p, r.q1, r.q2, r.c, '"' + (r.t || '').replace(/"/g, '""') + '"'];
    csv += vals.join(',') + '\n';
  });
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

function escapeHTML(s) { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

loadData();
