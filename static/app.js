const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const OPT = {category:['Password Reset','Network','Hardware','Software'], priority:['Low','Medium','High'],
  status:['Open','In Progress','Resolved'], condition:['Good','Needs Repair','Retired']};
const FORM = {
  tickets:[['employee','Employee name'],['department','Department'],['category','Category'],['priority','Priority'],['status','Status'],['description','Description','area']],
  assets:[['tag','Asset tag (e.g. AST-011)'],['device_type','Device type'],['model','Brand / model'],['serial','Serial number'],['assigned_to','Assigned to (leave empty if unassigned)'],['condition','Condition']]};
let editing = null;

async function api(url, method = 'GET', body) {
  const r = await fetch(url, {method, headers:{'Content-Type':'application/json'}, body: body ? JSON.stringify(body) : undefined});
  const d = await r.json();
  if (!r.ok) throw new Error(d.error || 'Something went wrong');
  return d;
}
const sel = (field, val) => `<select data-field="${field}">${OPT[field].map(o => `<option${o === val ? ' selected' : ''}>${o}</option>`).join('')}</select>`;
const acts = '<td class="act"><button data-act="edit">Edit</button><button data-act="del" class="del">Delete</button></td>';

async function loadSummary() {
  const s = await api('/api/summary');
  const c = [['Open tickets', s.open_tickets, 'big'], ['High priority tickets', s.high_priority, 'hot'], ['Resolved tickets', s.resolved_tickets, ''],
    ['Total IT assets', s.total_assets, 'big'], ['Assets in use', s.assets_in_use, ''], ['Assets in repair', s.assets_in_repair, 'hot']];
  $('#cards').innerHTML = c.map(([l, v, k]) => `<div class="card ${k}"><span>${l}</span><strong>${v}</strong></div>`).join('');
}
async function loadTickets() {
  const p = new URLSearchParams({q: $('#tq').value, status: $('#ts').value, priority: $('#tp').value});
  const rows = await api('/api/tickets?' + p);
  $('#tb-tickets').innerHTML = rows.map(t => `<tr data-id="${t.id}"><td>${t.id}</td><td>${esc(t.employee)}</td><td>${esc(t.department)}</td><td>${esc(t.category)}</td>
    <td><span class="pill ${esc(t.priority)}">${esc(t.priority)}</span></td><td>${sel('status', t.status)}</td><td class="d">${esc(t.description)}</td><td>${esc(t.created_at)}</td>${acts}</tr>`).join('')
    || '<tr><td colspan="9" class="empty">No tickets match. Try clearing the filters or create a new ticket.</td></tr>';
}
async function loadAssets() {
  const p = new URLSearchParams({q: $('#aq').value, condition: $('#ac').value});
  const rows = await api('/api/assets?' + p);
  $('#tb-assets').innerHTML = rows.map(a => `<tr data-id="${a.id}"><td><b>${esc(a.tag)}</b></td><td>${esc(a.device_type)}</td><td>${esc(a.model)}</td><td>${esc(a.serial)}</td>
    <td>${esc(a.assigned_to) || '<i>Unassigned</i>'}</td><td>${sel('condition', a.condition)}</td>${acts}</tr>`).join('')
    || '<tr><td colspan="7" class="empty">No assets match. Try a different search or add a new asset.</td></tr>';
}
const LOAD = {tickets: loadTickets, assets: loadAssets};
const refresh = kind => Promise.all([LOAD[kind](), loadSummary()]).catch(e => alert(e.message));

function openForm(kind, row) {
  editing = {kind, id: row ? row.id : null};
  $('#dt').textContent = (row ? 'Edit ' : 'New ') + (kind === 'tickets' ? 'ticket' : 'asset');
  $('#err').textContent = '';
  $('#fields').innerHTML = FORM[kind].map(([n, label, type]) => {
    const v = row ? row[n] : (n === 'status' ? 'Open' : n === 'priority' ? 'Medium' : n === 'condition' ? 'Good' : '');
    const input = OPT[n] ? `<select name="${n}">${OPT[n].map(o => `<option${o === v ? ' selected' : ''}>${o}</option>`).join('')}</select>`
      : type === 'area' ? `<textarea name="${n}" rows="4" required>${esc(v)}</textarea>`
      : `<input name="${n}" value="${esc(v)}"${n === 'assigned_to' ? '' : ' required'}>`;
    return `<label>${label}${input}</label>`;
  }).join('');
  $('#dlg').showModal();
}
$('#f').addEventListener('submit', async e => {
  e.preventDefault();
  const {kind, id} = editing, data = Object.fromEntries(new FormData(e.target));
  try {
    await api(`/api/${kind}` + (id ? '/' + id : ''), id ? 'PUT' : 'POST', data);
    $('#dlg').close(); refresh(kind);
  } catch (err) { $('#err').textContent = err.message; }
});
$('#cancel').onclick = () => $('#dlg').close();
document.querySelectorAll('[data-new]').forEach(b => b.onclick = () => openForm(b.dataset.new));

for (const kind of ['tickets', 'assets']) {
  const tb = $('#tb-' + kind);
  tb.addEventListener('click', async e => {
    const act = e.target.dataset.act, id = e.target.closest('tr')?.dataset.id;
    if (!act) return;
    try {
      if (act === 'edit') openForm(kind, (await api(`/api/${kind}?`)).find(r => r.id == id));
      if (act === 'del' && confirm('Delete this record? This cannot be undone.')) { await api(`/api/${kind}/${id}`, 'DELETE'); refresh(kind); }
    } catch (err) { alert(err.message); }
  });
  tb.addEventListener('change', async e => {
    if (!e.target.dataset.field) return;
    try { await api(`/api/${kind}/${e.target.closest('tr').dataset.id}`, 'PUT', {[e.target.dataset.field]: e.target.value}); await refresh(kind); }
    catch (err) { alert(err.message); refresh(kind); }
  });
}
['tq', 'ts', 'tp'].forEach(i => $('#' + i).addEventListener('input', loadTickets));
['aq', 'ac'].forEach(i => $('#' + i).addEventListener('input', loadAssets));

$('#nav').addEventListener('click', e => {
  const t = e.target.dataset.tab; if (!t) return;
  document.querySelectorAll('main section').forEach(s => s.hidden = s.id !== t);
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b === e.target));
  t === 'dash' ? loadSummary() : LOAD[t]();
});
$('#theme').onclick = () => {
  const d = document.documentElement, dark = getComputedStyle(d).colorScheme === 'dark';
  d.dataset.theme = dark ? 'light' : 'dark';
  try { localStorage.setItem('theme', d.dataset.theme); } catch (e) {}
};
try { const t = localStorage.getItem('theme'); if (t) document.documentElement.dataset.theme = t; } catch (e) {}
loadSummary().catch(e => alert(e.message));
