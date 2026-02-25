/* ===================================================
   DO'KON BOSHQARUV TIZIMI — script.js
   =================================================== */

// ===== LOCALSTORAGE HELPERS =====
const LS = {
  get: (key) => JSON.parse(localStorage.getItem(key) || '[]'),
  set: (key, data) => localStorage.setItem(key, JSON.stringify(data)),
};

// ===== STATE =====
let sales     = LS.get('sales');
let expenses  = LS.get('expenses');
let debts     = LS.get('debts');
let customers = LS.get('customers');

// ===== UTILS =====
const genId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const today = () => new Date().toISOString().split('T')[0];

function fmt(n) {
  n = Number(n) || 0;
  return n.toLocaleString('uz-UZ') + ' so\'m';
}

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

function thisMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
}

function showToast(msg, type = '') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = 'toast show ' + type;
  clearTimeout(t._timer);
  t._timer = setTimeout(() => { t.className = 'toast'; }, 3000);
}

// ===== NAVIGATION =====
const sections = ['dashboard', 'sales', 'expenses', 'debts', 'customers', 'kassa'];
const sectionTitles = {
  dashboard: 'Boshqaruv Paneli',
  sales: 'Savdolar (Kirim)',
  expenses: 'Xarajatlar (Chiqim)',
  debts: 'Qarzlar',
  customers: 'Mijozlar',
  kassa: 'Kassa',
};

function showSection(name) {
  sections.forEach(s => {
    document.getElementById('section-' + s)?.classList.remove('active');
  });
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
  document.getElementById('section-' + name)?.classList.add('active');
  document.querySelector(`[data-section="${name}"]`)?.classList.add('active');
  document.getElementById('topbarTitle').textContent = sectionTitles[name] || name;

  // render on switch
  if (name === 'dashboard') renderDashboard();
  if (name === 'sales') renderSales();
  if (name === 'expenses') renderExpenses();
  if (name === 'debts') renderDebts();
  if (name === 'customers') renderCustomers();
  if (name === 'kassa') renderKassa();
}

document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', e => {
    e.preventDefault();
    showSection(item.dataset.section);
    closeSidebar();
  });
});

// ===== SIDEBAR MOBILE =====
const sidebar = document.getElementById('sidebar');
const overlay = document.getElementById('overlay');

document.getElementById('menuBtn').addEventListener('click', () => {
  sidebar.classList.add('open');
  overlay.classList.add('active');
});
document.getElementById('sidebarClose').addEventListener('click', closeSidebar);
overlay.addEventListener('click', closeSidebar);
function closeSidebar() {
  sidebar.classList.remove('open');
  overlay.classList.remove('active');
}

// ===== MODAL =====
function openModal(id) {
  document.getElementById(id).classList.add('open');
  // set today as default date
  const dateInputs = document.querySelectorAll(`#${id} input[type=date]`);
  dateInputs.forEach(inp => { if (!inp.value) inp.value = today(); });
}
function closeModal(id) {
  document.getElementById(id).classList.remove('open');
  // reset form
  document.querySelectorAll(`#${id} input, #${id} textarea`).forEach(el => {
    if (el.type !== 'hidden') el.value = '';
  });
  if (id === 'saleModal') document.getElementById('sale-total').value = '';
}
// close on backdrop click
document.querySelectorAll('.modal-backdrop').forEach(bd => {
  bd.addEventListener('click', e => {
    if (e.target === bd) closeModal(bd.id);
  });
});

// ===== CLOCK =====
function updateClock() {
  const now = new Date();
  const timeStr = now.toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const dateStr = now.toLocaleDateString('uz-UZ', { day: '2-digit', month: 'long', year: 'numeric' });
  document.getElementById('sidebarTime').textContent = `${dateStr} | ${timeStr}`;
}
setInterval(updateClock, 1000);
updateClock();

// ===== USD RATE =====
let usdRate = null;

async function fetchUSD() {
  try {
    const res = await fetch('https://cbu.uz/uz/arkhiv-kursov-valyut/json/USD/');
    if (!res.ok) throw new Error('Network error');
    const data = await res.json();
    if (data && data[0] && data[0].Rate) {
      usdRate = parseFloat(data[0].Rate);
      const rateText = usdRate.toLocaleString('uz-UZ') + ' so\'m';
      document.getElementById('usdRate').textContent = '1 USD = ' + rateText;
      document.getElementById('dash-usd').textContent = rateText;
    }
  } catch {
    document.getElementById('usdRate').textContent = 'Kurs yuklanmadi';
    document.getElementById('dash-usd').textContent = 'Yuklanmadi';
    // try fallback
    try {
      const r2 = await fetch('https://open.er-api.com/v6/latest/USD');
      const d2 = await r2.json();
      if (d2.rates && d2.rates.UZS) {
        usdRate = d2.rates.UZS;
        const t = usdRate.toLocaleString('uz-UZ') + ' so\'m';
        document.getElementById('usdRate').textContent = '1 USD = ' + t;
        document.getElementById('dash-usd').textContent = t;
      }
    } catch {}
  }
}

// ===== CALC TOTALS =====
function totalSales(filter = 'all') {
  return sales.filter(s => {
    if (filter === 'today') return s.date === todayStr();
    if (filter === 'month') return s.date.startsWith(thisMonth());
    return true;
  }).reduce((a, s) => a + (s.total || 0), 0);
}

function totalExpenses(filter = 'all') {
  return expenses.filter(e => {
    if (filter === 'today') return e.date === todayStr();
    if (filter === 'month') return e.date.startsWith(thisMonth());
    return true;
  }).reduce((a, e) => a + (e.amount || 0), 0);
}

function totalDebt() {
  return debts.filter(d => d.status !== 'paid').reduce((a, d) => a + (d.amount || 0), 0);
}

// ===== DASHBOARD =====
let salesChartInst = null, pieChartInst = null;

function renderDashboard() {
  const balance = totalSales() - totalExpenses();
  const todayIn = totalSales('today');
  const todayOut = totalExpenses('today');
  const profit = totalSales('month') - totalExpenses('month');
  const debt = totalDebt();

  document.getElementById('dash-balance').textContent = fmt(balance);
  document.getElementById('dash-today-income').textContent = fmt(todayIn);
  document.getElementById('dash-today-expense').textContent = fmt(todayOut);
  document.getElementById('dash-profit').textContent = fmt(profit);
  document.getElementById('dash-total-debt').textContent = fmt(debt);

  renderSalesChart();
  renderPieChart();
}

function getLast7Days() {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(d.toISOString().split('T')[0]);
  }
  return days;
}

function renderSalesChart() {
  const days = getLast7Days();
  const labels = days.map(d => {
    const [,m,day] = d.split('-');
    return `${day}/${m}`;
  });
  const data = days.map(day =>
    sales.filter(s => s.date === day).reduce((a, s) => a + s.total, 0)
  );
  const ctx = document.getElementById('salesChart').getContext('2d');
  if (salesChartInst) salesChartInst.destroy();
  salesChartInst = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Savdo (so\'m)',
        data,
        backgroundColor: 'rgba(37,99,235,0.15)',
        borderColor: '#2563eb',
        borderWidth: 2,
        borderRadius: 8,
        borderSkipped: false,
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: {
        y: { beginAtZero: true, ticks: { font: { size: 11 } } },
        x: { ticks: { font: { size: 11 } } }
      }
    }
  });
}

function renderPieChart() {
  const totalIn = totalSales();
  const totalOut = totalExpenses();
  const ctx = document.getElementById('pieChart').getContext('2d');
  if (pieChartInst) pieChartInst.destroy();
  pieChartInst = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: ['Kirim', 'Chiqim'],
      datasets: [{
        data: [totalIn || 0.01, totalOut || 0.01],
        backgroundColor: ['rgba(16,185,129,0.8)', 'rgba(239,68,68,0.8)'],
        borderWidth: 0,
        hoverOffset: 6,
      }]
    },
    options: {
      responsive: true,
      cutout: '65%',
      plugins: {
        legend: { position: 'bottom', labels: { font: { size: 11 }, padding: 12 } }
      }
    }
  });
}

// ===== SALES =====
function calcSaleTotal() {
  const qty = parseFloat(document.getElementById('sale-qty').value) || 0;
  const price = parseFloat(document.getElementById('sale-price').value) || 0;
  document.getElementById('sale-total').value = fmt(qty * price);
}

function addSale() {
  const name = document.getElementById('sale-name').value.trim();
  const qty = parseFloat(document.getElementById('sale-qty').value);
  const price = parseFloat(document.getElementById('sale-price').value);
  const date = document.getElementById('sale-date').value || today();

  if (!name) { showToast('Mahsulot nomini kiriting!', 'error'); return; }
  if (!qty || qty <= 0) { showToast('Sonini kiriting!', 'error'); return; }
  if (!price || price < 0) { showToast('Narxini kiriting!', 'error'); return; }

  const sale = { id: genId(), name, qty, price, total: qty * price, date };
  sales.push(sale);
  LS.set('sales', sales);
  closeModal('saleModal');
  renderSales();
  showToast('✅ Savdo qo\'shildi!', 'success');
}

function deleteSale(id) {
  if (!confirm('Bu savdoni o\'chirishni tasdiqlaysizmi?')) return;
  sales = sales.filter(s => s.id !== id);
  LS.set('sales', sales);
  renderSales();
  showToast('🗑️ Savdo o\'chirildi');
}

function renderSales() {
  const search = (document.getElementById('salesSearch')?.value || '').toLowerCase();
  const filter = document.getElementById('salesFilter')?.value || 'all';

  let filtered = sales.filter(s => {
    const matchSearch = s.name.toLowerCase().includes(search);
    const matchFilter = filter === 'all' ? true :
      filter === 'today' ? s.date === todayStr() :
      s.date.startsWith(thisMonth());
    return matchSearch && matchFilter;
  });

  // Summary chips
  const totalAll = filtered.reduce((a, s) => a + s.total, 0);
  const todayTotal = sales.filter(s => s.date === todayStr()).reduce((a, s) => a + s.total, 0);
  const monthTotal = sales.filter(s => s.date.startsWith(thisMonth())).reduce((a, s) => a + s.total, 0);
  document.getElementById('salesSummary').innerHTML = `
    <span class="chip blue">📊 Umumiy: ${fmt(totalSales())}</span>
    <span class="chip green">📅 Bugun: ${fmt(todayTotal)}</span>
    <span class="chip blue">📆 Bu oy: ${fmt(monthTotal)}</span>
  `;

  const tbody = document.getElementById('salesTableBody');
  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state"><div class="empty-state-icon">🛒</div><p>Savdolar topilmadi</p></div></td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.slice().reverse().map((s, i) => `
    <tr>
      <td>${i + 1}</td>
      <td><strong>${s.name}</strong></td>
      <td>${s.qty}</td>
      <td>${fmt(s.price)}</td>
      <td><strong style="color:var(--success)">${fmt(s.total)}</strong></td>
      <td>${s.date}</td>
      <td>
        <div class="action-btns">
          <button class="btn-icon btn-danger" onclick="deleteSale('${s.id}')" title="O'chirish">🗑️</button>
        </div>
      </td>
    </tr>
  `).join('');
}

// ===== EXPENSES =====
function addExpense() {
  const name = document.getElementById('exp-name').value.trim();
  const amount = parseFloat(document.getElementById('exp-amount').value);
  const date = document.getElementById('exp-date').value || today();

  if (!name) { showToast('Xarajat nomini kiriting!', 'error'); return; }
  if (!amount || amount < 0) { showToast('Summani kiriting!', 'error'); return; }

  const exp = { id: genId(), name, amount, date };
  expenses.push(exp);
  LS.set('expenses', expenses);
  closeModal('expenseModal');
  renderExpenses();
  showToast('✅ Xarajat qo\'shildi!', 'success');
}

function deleteExpense(id) {
  if (!confirm('Bu xarajatni o\'chirishni tasdiqlaysizmi?')) return;
  expenses = expenses.filter(e => e.id !== id);
  LS.set('expenses', expenses);
  renderExpenses();
  showToast('🗑️ Xarajat o\'chirildi');
}

function renderExpenses() {
  const search = (document.getElementById('expensesSearch')?.value || '').toLowerCase();
  const filter = document.getElementById('expensesFilter')?.value || 'all';

  let filtered = expenses.filter(e => {
    const matchSearch = e.name.toLowerCase().includes(search);
    const matchFilter = filter === 'all' ? true :
      filter === 'today' ? e.date === todayStr() :
      e.date.startsWith(thisMonth());
    return matchSearch && matchFilter;
  });

  const todayExp = expenses.filter(e => e.date === todayStr()).reduce((a, e) => a + e.amount, 0);
  const monthExp = expenses.filter(e => e.date.startsWith(thisMonth())).reduce((a, e) => a + e.amount, 0);
  document.getElementById('expensesSummary').innerHTML = `
    <span class="chip blue">📊 Umumiy: ${fmt(totalExpenses())}</span>
    <span class="chip red">📅 Bugun: ${fmt(todayExp)}</span>
    <span class="chip red">📆 Bu oy: ${fmt(monthExp)}</span>
  `;

  const tbody = document.getElementById('expensesTableBody');
  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state"><div class="empty-state-icon">💸</div><p>Xarajatlar topilmadi</p></div></td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.slice().reverse().map((e, i) => `
    <tr>
      <td>${i + 1}</td>
      <td><strong>${e.name}</strong></td>
      <td><strong style="color:var(--danger)">${fmt(e.amount)}</strong></td>
      <td>${e.date}</td>
      <td>
        <div class="action-btns">
          <button class="btn-icon btn-danger" onclick="deleteExpense('${e.id}')" title="O'chirish">🗑️</button>
        </div>
      </td>
    </tr>
  `).join('');
}

// ===== DEBTS =====
function addDebt() {
  const fname = document.getElementById('debt-fname').value.trim();
  const lname = document.getElementById('debt-lname').value.trim();
  const phone = document.getElementById('debt-phone').value.trim();
  const amount = parseFloat(document.getElementById('debt-amount').value);
  const date = document.getElementById('debt-date').value || today();
  const due = document.getElementById('debt-due').value;
  const note = document.getElementById('debt-note').value.trim();

  if (!fname) { showToast('Ismni kiriting!', 'error'); return; }
  if (!phone) { showToast('Telefon raqamini kiriting!', 'error'); return; }
  if (!amount || amount < 0) { showToast('Qarz summasini kiriting!', 'error'); return; }

  const debt = { id: genId(), fname, lname, phone, amount, date, due, note, status: 'unpaid' };
  debts.push(debt);
  LS.set('debts', debts);
  closeModal('debtModal');
  renderDebts();
  showToast('✅ Qarz qo\'shildi!', 'success');
}

function deleteDebt(id) {
  if (!confirm('Bu qarzni o\'chirishni tasdiqlaysizmi?')) return;
  debts = debts.filter(d => d.id !== id);
  LS.set('debts', debts);
  renderDebts();
  showToast('🗑️ Qarz o\'chirildi');
}

function markDebtPaid(id) {
  const debt = debts.find(d => d.id === id);
  if (!debt) return;
  if (debt.status === 'paid') {
    debt.status = 'unpaid';
    showToast('🔄 To\'lanmagan deb belgilandi');
  } else {
    if (!confirm('Bu qarzni to\'langan deb belgilaysizmi?')) return;
    debt.status = 'paid';
    showToast('✅ To\'langan deb belgilandi!', 'success');
  }
  LS.set('debts', debts);
  renderDebts();
}

function renderDebts() {
  const search = (document.getElementById('debtsSearch')?.value || '').toLowerCase();
  const filter = document.getElementById('debtsFilter')?.value || 'all';

  let filtered = debts.filter(d => {
    const matchSearch = (d.fname + ' ' + d.lname + ' ' + d.phone).toLowerCase().includes(search);
    const matchFilter = filter === 'all' ? true :
      filter === 'unpaid' ? d.status !== 'paid' :
      d.status === 'paid';
    return matchSearch && matchFilter;
  });

  const unpaidTotal = totalDebt();
  const paidTotal = debts.filter(d => d.status === 'paid').reduce((a, d) => a + d.amount, 0);
  document.getElementById('debtsSummary').innerHTML = `
    <span class="chip red">💰 To'lanmagan: ${fmt(unpaidTotal)}</span>
    <span class="chip green">✅ To'langan: ${fmt(paidTotal)}</span>
    <span class="chip blue">📋 Jami qarzlar: ${debts.length} ta</span>
  `;

  const tbody = document.getElementById('debtsTableBody');
  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state"><div class="empty-state-icon">📋</div><p>Qarzlar topilmadi</p></div></td></tr>`;
    return;
  }

  const now = todayStr();
  tbody.innerHTML = filtered.slice().reverse().map((d, i) => {
    const isOverdue = d.status !== 'paid' && d.due && d.due < now;
    return `
      <tr class="${isOverdue ? 'overdue' : ''}">
        <td>${i + 1}</td>
        <td>
          <strong>${d.fname} ${d.lname}</strong>
          ${isOverdue ? ' <span class="badge badge-danger">Muddati o\'tgan!</span>' : ''}
        </td>
        <td>${d.phone}</td>
        <td><strong style="color:${d.status==='paid'?'var(--success)':'var(--danger)'}">${fmt(d.amount)}</strong></td>
        <td>${d.due || '—'}</td>
        <td>
          <span class="badge ${d.status === 'paid' ? 'badge-success' : 'badge-danger'}">
            ${d.status === 'paid' ? '✅ To\'langan' : '❌ To\'lanmagan'}
          </span>
        </td>
        <td><span style="font-size:0.8rem;color:var(--text-secondary)">${d.note || '—'}</span></td>
        <td>
          <div class="action-btns">
            <button class="btn-icon btn-success" onclick="markDebtPaid('${d.id}')" title="${d.status==='paid'?'To\'lanmagan qilish':'To\'langan deb belgilash'}">
              ${d.status === 'paid' ? '↩️' : '✅'}
            </button>
            <button class="btn-icon btn-danger" onclick="deleteDebt('${d.id}')" title="O'chirish">🗑️</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

// ===== CUSTOMERS =====
let editingCustomerId = null;

function openModal_customer_edit(id) {
  const c = customers.find(c => c.id === id);
  if (!c) return;
  editingCustomerId = id;
  document.getElementById('cust-fname').value = c.fname;
  document.getElementById('cust-lname').value = c.lname;
  document.getElementById('cust-phone').value = c.phone;
  document.getElementById('cust-address').value = c.address || '';
  document.getElementById('cust-edit-id').value = id;
  document.getElementById('customerModalTitle').textContent = 'Mijozni tahrirlash';
  openModal('customerModal');
}

function saveCustomer() {
  const fname = document.getElementById('cust-fname').value.trim();
  const lname = document.getElementById('cust-lname').value.trim();
  const phone = document.getElementById('cust-phone').value.trim();
  const address = document.getElementById('cust-address').value.trim();
  const editId = document.getElementById('cust-edit-id').value;

  if (!fname) { showToast('Ismni kiriting!', 'error'); return; }
  if (!phone) { showToast('Telefon raqamini kiriting!', 'error'); return; }

  if (editId) {
    const c = customers.find(c => c.id === editId);
    if (c) { c.fname = fname; c.lname = lname; c.phone = phone; c.address = address; }
    showToast('✅ Mijoz yangilandi!', 'success');
  } else {
    customers.push({ id: genId(), fname, lname, phone, address });
    showToast('✅ Mijoz qo\'shildi!', 'success');
  }

  LS.set('customers', customers);
  editingCustomerId = null;
  document.getElementById('cust-edit-id').value = '';
  document.getElementById('customerModalTitle').textContent = 'Mijoz qo\'shish';
  closeModal('customerModal');
  renderCustomers();
}

function deleteCustomer(id) {
  if (!confirm('Bu mijozni o\'chirishni tasdiqlaysizmi?')) return;
  customers = customers.filter(c => c.id !== id);
  LS.set('customers', customers);
  renderCustomers();
  showToast('🗑️ Mijoz o\'chirildi');
}

function renderCustomers() {
  const search = (document.getElementById('customersSearch')?.value || '').toLowerCase();
  const filtered = customers.filter(c =>
    (c.fname + ' ' + c.lname + ' ' + c.phone + ' ' + (c.address||'')).toLowerCase().includes(search)
  );

  const grid = document.getElementById('customersGrid');
  if (filtered.length === 0) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><div class="empty-state-icon">👥</div><p>Mijozlar topilmadi</p></div>`;
    return;
  }

  grid.innerHTML = filtered.map(c => {
    const initials = (c.fname[0] || '') + (c.lname?.[0] || '');
    return `
      <div class="customer-card">
        <div class="customer-avatar">${initials.toUpperCase()}</div>
        <div class="customer-name">${c.fname} ${c.lname}</div>
        <div class="customer-phone">📱 ${c.phone}</div>
        ${c.address ? `<div class="customer-address">📍 ${c.address}</div>` : ''}
        <div class="customer-actions">
          <button class="btn-icon btn-edit" onclick="openModal_customer_edit('${c.id}')" title="Tahrirlash">✏️</button>
          <button class="btn-icon btn-danger" onclick="deleteCustomer('${c.id}')" title="O'chirish">🗑️</button>
        </div>
      </div>
    `;
  }).join('');
}

// ===== KASSA =====
let kassaChartInst = null;

function renderKassa() {
  const totalIn = totalSales();
  const totalOut = totalExpenses();
  const balance = totalIn - totalOut;
  const profit = totalSales('month') - totalExpenses('month');

  document.getElementById('kassaBalance').textContent = fmt(balance);
  document.getElementById('kassaTotalIncome').textContent = fmt(totalIn);
  document.getElementById('kassaTotalExpense').textContent = fmt(totalOut);
  document.getElementById('kassaProfit').textContent = fmt(profit);

  renderKassaMonthChart();
}

function renderKassaMonthChart() {
  // Last 6 months
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    months.push(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`);
  }
  const labels = months.map(m => {
    const [y, mo] = m.split('-');
    const names = ['Yan','Feb','Mar','Apr','May','Iyn','Iyl','Avg','Sen','Okt','Noy','Dek'];
    return names[parseInt(mo)-1] + ' ' + y.slice(2);
  });
  const incomeData = months.map(m => sales.filter(s => s.date.startsWith(m)).reduce((a,s) => a+s.total, 0));
  const expenseData = months.map(m => expenses.filter(e => e.date.startsWith(m)).reduce((a,e) => a+e.amount, 0));

  const ctx = document.getElementById('kassaMonthChart').getContext('2d');
  if (kassaChartInst) kassaChartInst.destroy();
  kassaChartInst = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Kirim',
          data: incomeData,
          backgroundColor: 'rgba(16,185,129,0.7)',
          borderColor: '#10b981',
          borderWidth: 2,
          borderRadius: 6,
        },
        {
          label: 'Chiqim',
          data: expenseData,
          backgroundColor: 'rgba(239,68,68,0.7)',
          borderColor: '#ef4444',
          borderWidth: 2,
          borderRadius: 6,
        }
      ]
    },
    options: {
      responsive: true,
      plugins: { legend: { position: 'top' } },
      scales: {
        y: { beginAtZero: true, ticks: { font: { size: 11 } } },
        x: { ticks: { font: { size: 11 } } }
      }
    }
  });
}

// ===== INIT =====
async function init() {
  // Set today's date in all date inputs
  document.querySelectorAll('input[type=date]').forEach(el => {
    if (!el.value) el.value = today();
  });

  renderDashboard();
  await fetchUSD();
}

init();
