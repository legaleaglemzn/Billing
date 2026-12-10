window.VX = window.VX || {};

VX.staff = (function() {
  let tab = 'directory', activeMonth = VX.utils.monthISO();
  function daysInMonth(ym) { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); }
  function getAttMap(ym, staffId) {
    const f = VX.db.firm();
    if (!f.attendance) f.attendance = {};
    if (!f.attendance[ym]) f.attendance[ym] = {};
    if (!f.attendance[ym][staffId]) f.attendance[ym][staffId] = {};
    return f.attendance[ym][staffId];
  }
  function computePayrollForStaff(st, ym) {
    const f = VX.db.firm(), days = daysInMonth(ym), att = getAttMap(ym, st.id);
    let P = 0, A = 0, HD = 0, L = 0, otHours = 0, fines = 0;
    for (let d = 1; d <= days; d++) {
      const rec = att[d]; if (!rec) continue;
      if (rec.status === 'P') P++; else if (rec.status === 'A') A++; else if (rec.status === 'HD') HD++; else if (rec.status === 'L') L++;
      otHours += VX.utils.num(rec.ot); fines += VX.utils.num(rec.fine);
    }
    const payableDays = P + L + (HD * 0.5);
    let earnedBasic = st.salaryType === 'Daily' ? (payableDays * VX.utils.num(st.baseSalary)) : ((VX.utils.num(st.baseSalary) / days) * payableDays);
    let hourlyRate = st.salaryType === 'Daily' ? (VX.utils.num(st.baseSalary) / 8) : ((VX.utils.num(st.baseSalary) / days) / 8);
    const otPay = otHours * hourlyRate;
    const monthSales = f.invoices.filter(i => i.type === 'Sale' && i.salesmanId === st.id && (i.date || '').startsWith(ym)).reduce((s, i) => s + VX.utils.num(i.grandTotal), 0);
    const commission = monthSales * VX.utils.num(st.commissionPct) / 100;
    const gross = Math.round(earnedBasic + otPay + commission);
    const advBal = VX.utils.num(st.advanceBal), netPayable = Math.round(gross - fines - advBal);
    const paidRec = (f.payrollHistory || []).find(p => p.staffId === st.id && p.month === ym);
    return { days, P, A, HD, L, payableDays, otHours, fines, earnedBasic: Math.round(earnedBasic), otPay: Math.round(otPay), monthSales, commission: Math.round(commission), gross, advBal, netPayable, paidRec };
  }
  function render(container) {
    const f = VX.db.firm(), list = f.staff || [];
    const totMonthlyEst = list.reduce((s, st) => s + computePayrollForStaff(st, activeMonth).gross, 0);
    const totAdv = list.reduce((s, st) => s + VX.utils.num(st.advanceBal), 0);
    const totCashHand = list.reduce((s, st) => s + VX.utils.num(st.cashInHand), 0);
    let bodyHTML = '';
    if (tab === 'directory') {
      bodyHTML = '<div class="card"><div class="card-header"><h3 class="card-title">👥 स्टाफ डायरेक्टरी, एडवांस व फील्ड कैश</h3><button class="btn btn-primary btn-sm" onclick="VX.staff.openStaffModal()">+ नया स्टाफ जोड़ें</button></div><div class="table-wrap"><table class="data-table"><thead><tr><th>नाम / पद</th><th>मोबाइल / जॉइनिंग</th><th>वेतन प्रकार</th><th class="text-right">बेस सैलरी / कमीशन</th><th class="text-right">एडवांस बकाया</th><th class="text-right">हाथ में उगाही कैश</th><th>एक्शन</th></tr></thead><tbody>' +
        (list.length ? list.map(st => '<tr><td><strong>' + VX.utils.esc(st.name) + '</strong><div class="text-muted" style="font-size:0.75rem;">' + VX.utils.esc(st.role || 'Staff') + '</div></td><td>' + VX.utils.esc(st.phone || '-') + '<div class="text-muted" style="font-size:0.75rem;">जॉइनिंग: ' + VX.utils.fmtDate(st.joinDate) + '</div></td><td><span class="badge badge-primary">' + (st.salaryType === 'Daily' ? 'दैनिक (Daily)' : 'मासिक (Monthly)') + '</span></td><td class="text-right"><strong>' + VX.utils.fmtINR(st.baseSalary) + '</strong>' + (st.commissionPct ? '<div class="text-success" style="font-size:0.74rem;">+' + st.commissionPct + '% सेल कमीशन</div>' : '') + '</td><td class="text-right ' + (st.advanceBal > 0 ? 'text-danger' : 'text-muted') + '">' + VX.utils.fmtINR(st.advanceBal || 0) + '</td><td class="text-right ' + (st.cashInHand > 0 ? 'text-warning' : 'text-muted') + '">' + VX.utils.fmtINR(st.cashInHand || 0) + '</td><td style="white-space:nowrap;"><button class="btn btn-xs btn-warning" onclick="VX.staff.openAdvanceModal(\'' + st.id + '\')">💸 एडवांस</button> ' + (st.cashInHand > 0 ? '<button class="btn btn-xs btn-success" onclick="VX.staff.settleCashHand(\'' + st.id + '\')">💵 कैश जमा</button> ' : '') + '<button class="btn btn-xs btn-secondary" onclick="VX.staff.openStaffModal(\'' + st.id + '\')">✏️</button> <button class="btn btn-xs btn-danger" onclick="VX.staff.deleteStaff(\'' + st.id + '\')">🗑️</button></td></tr>').join('') : '<tr><td colspan="7" class="text-center text-muted" style="padding:28px;">अभी कोई स्टाफ नहीं जोड़ा गया।</td></tr>') + '</tbody></table></div></div>';
    } else if (tab === 'attendance') {
      const days = daysInMonth(activeMonth), todayDay = activeMonth === VX.utils.monthISO() ? new Date().getDate() : 1;
      let dayCols = ''; for (let d = 1; d <= days; d++) dayCols += '<th class="text-center" style="padding:6px 3px;min-width:36px;">' + d + '</th>';
      const rowsHTML = list.map(st => {
        const att = getAttMap(activeMonth, st.id), calc = computePayrollForStaff(st, activeMonth);
        let cells = '';
        for (let d = 1; d <= days; d++) {
          const rec = att[d] || { status: '', ot: 0, fine: 0 };
          cells += '<td class="text-center" style="padding:4px 2px;"><button class="att-btn ' + (rec.status ? ('att-' + rec.status) : '') + '" onclick="VX.staff.cycleAtt(\'' + st.id + '\',' + d + ')" oncontextmenu="event.preventDefault();VX.staff.openDayDetail(\'' + st.id + '\',' + d + ')" title="क्लिक: P/HD/A/L | राइट-क्लिक: OT/Fine">' + (rec.status || '-') + ((rec.ot > 0 || rec.fine > 0) ? '*' : '') + '</button></td>';
        }
        return '<tr><td style="position:sticky;left:0;background:var(--surface);z-index:2;min-width:140px;"><strong>' + VX.utils.esc(st.name) + '</strong><div style="font-size:0.72rem;" class="text-muted">P:' + calc.P + ' HD:' + calc.HD + ' A:' + calc.A + ' OT:' + calc.otHours + 'h</div></td>' + cells + '</tr>';
      }).join('');
      bodyHTML = '<div class="card"><div class="card-header"><div><h3 class="card-title">📅 दैनिक अटेंडेंस रजिस्टर (PagarBook स्टाइल)</h3><div class="text-muted" style="font-size:0.78rem;">क्लिक करें: P → HD → A → L | राइट-क्लिक से Overtime / Fine जोड़ें</div></div><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;"><input type="month" class="input input-sm" style="width:165px;" value="' + activeMonth + '" onchange="VX.staff.setMonth(this.value)"><button class="btn btn-success btn-sm" onclick="VX.staff.markAllPresent(' + todayDay + ')">✅ दिन ' + todayDay + ' सभी Present</button></div></div><div class="table-wrap"><table class="data-table"><thead><tr><th style="position:sticky;left:0;background:var(--surface-2);z-index:3;">स्टाफ / सारांश</th>' + dayCols + '</tr></thead><tbody>' + (rowsHTML || '<tr><td colspan="32" class="text-center text-muted">पहले स्टाफ जोड़ें।</td></tr>') + '</tbody></table></div></div>';
    } else if (tab === 'payroll') {
      const rowsHTML = list.map(st => {
        const c = computePayrollForStaff(st, activeMonth);
        return '<tr><td><strong>' + VX.utils.esc(st.name) + '</strong><div class="text-muted" style="font-size:0.74rem;">' + VX.utils.esc(st.role) + '</div></td><td>' + c.payableDays + ' / ' + c.days + ' दिन<div class="text-muted" style="font-size:0.74rem;">OT: ' + c.otHours + ' घंटे</div></td><td class="text-right">' + VX.utils.fmtINR(c.earnedBasic) + '</td><td class="text-right text-success">+' + VX.utils.fmtINR(c.otPay + c.commission) + (c.commission > 0 ? '<div style="font-size:0.7rem;">सेल: ' + VX.utils.fmtINR(c.monthSales) + '</div>' : '') + '</td><td class="text-right text-danger">-' + VX.utils.fmtINR(c.advBal + c.fines) + '</td><td class="text-right"><strong style="font-size:1rem;color:var(--primary);">' + VX.utils.fmtINR(Math.max(0, c.netPayable)) + '</strong></td><td style="white-space:nowrap;">' + (c.paidRec ? '<span class="badge badge-success">भुगतान हो चुका ✓</span> ' : '<button class="btn btn-xs btn-success" onclick="VX.staff.paySalary(\'' + st.id + '\')">💵 सैलरी दें</button> ') + '<button class="btn btn-xs btn-primary" onclick="VX.staff.printSlip(\'' + st.id + '\')">🖨️ स्लिप</button> <button class="btn btn-xs btn-whatsapp" onclick="VX.staff.whatsappSlip(\'' + st.id + '\')">💬</button></td></tr>';
      }).join('');
      bodyHTML = '<div class="card"><div class="card-header"><h3 class="card-title">💵 ऑटोमैटिक मासिक पेरोल व सैलरी स्लिप (' + activeMonth + ')</h3><div style="display:flex;gap:8px;align-items:center;"><input type="month" class="input input-sm" style="width:165px;" value="' + activeMonth + '" onchange="VX.staff.setMonth(this.value)"><button class="btn btn-secondary btn-sm" onclick="VX.staff.exportPayroll()">📥 पेरोल Excel/CSV</button></div></div><div class="table-wrap"><table class="data-table"><thead><tr><th>स्टाफ</th><th>उपस्थिति / OT</th><th class="text-right">अर्जित वेतन</th><th class="text-right">OT + कमीशन</th><th class="text-right">एडवांस / फाइन</th><th class="text-right">नेट देय वेतन</th><th>एक्शन</th></tr></thead><tbody>' + (rowsHTML || '<tr><td colspan="7" class="text-center text-muted">कोई स्टाफ नहीं।</td></tr>') + '</tbody></table></div></div>';
    }
    container.innerHTML = '<div class="grid grid-4" style="margin-bottom:16px;"><div class="kpi-card kpi-accent-teal"><div class="kpi-label">कुल सक्रिय स्टाफ</div><div class="kpi-value">' + list.length + '</div></div><div class="kpi-card kpi-accent-blue"><div class="kpi-label">माह ' + activeMonth + ' वेतन (Gross)</div><div class="kpi-value">' + VX.utils.fmtINR(totMonthlyEst) + '</div></div><div class="kpi-card kpi-accent-red"><div class="kpi-label">कुल स्टाफ एडवांस</div><div class="kpi-value">' + VX.utils.fmtINR(totAdv) + '</div></div><div class="kpi-card kpi-accent-amber"><div class="kpi-label">सेल्समैन के पास उगाही कैश</div><div class="kpi-value">' + VX.utils.fmtINR(totCashHand) + '</div></div></div><div class="tabs"><button class="tab-btn ' + (tab === 'directory' ? 'active' : '') + '" onclick="VX.staff.setTab(\'directory\')">👥 स्टाफ व एडवांस</button><button class="tab-btn ' + (tab === 'attendance' ? 'active' : '') + '" onclick="VX.staff.setTab(\'attendance\')">📅 दैनिक अटेंडेंस</button><button class="tab-btn ' + (tab === 'payroll' ? 'active' : '') + '" onclick="VX.staff.setTab(\'payroll\')">💵 ऑटो पेरोल व सैलरी स्लिप</button></div>' + bodyHTML;
  }
  function setTab(t) { tab = t; render(document.getElementById('page-content')); }
  function setMonth(m) { activeMonth = m || VX.utils.monthISO(); render(document.getElementById('page-content')); }
  function openStaffModal(sid) {
    const f = VX.db.firm(), st = sid ? f.staff.find(x => x.id === sid) : { name: '', role: 'फील्ड सेल्समैन', phone: '', salaryType: 'Monthly', baseSalary: 12000, commissionPct: 0, joinDate: VX.utils.todayISO(), advanceBal: 0, cashInHand: 0, upi: '' };
    VX.utils.openModal(sid ? 'स्टाफ एडिट करें' : 'नया स्टाफ जोड़ें', '<div class="grid grid-2"><div class="form-group"><label class="form-label">स्टाफ का नाम *</label><input id="st-name" class="input" value="' + VX.utils.esc(st.name) + '"></div><div class="form-group"><label class="form-label">पद / भूमिका (Role)</label><input id="st-role" class="input" value="' + VX.utils.esc(st.role) + '"></div><div class="form-group"><label class="form-label">मोबाइल नंबर</label><input id="st-phone" class="input" value="' + VX.utils.esc(st.phone) + '"></div><div class="form-group"><label class="form-label">वेतन प्रकार</label><select id="st-type" class="input"><option value="Monthly" ' + (st.salaryType === 'Monthly' ? 'selected' : '') + '>मासिक (Monthly)</option><option value="Daily" ' + (st.salaryType === 'Daily' ? 'selected' : '') + '>दैनिक (Daily Wage)</option></select></div><div class="form-group"><label class="form-label">बेस सैलरी (₹)</label><input id="st-sal" type="number" class="input" value="' + st.baseSalary + '"></div><div class="form-group"><label class="form-label">सेल कमीशन (%)</label><input id="st-com" type="number" step="0.1" class="input" value="' + (st.commissionPct || 0) + '"></div><div class="form-group"><label class="form-label">जॉइनिंग तारीख</label><input id="st-join" type="date" class="input" value="' + (st.joinDate || VX.utils.todayISO()) + '"></div><div class="form-group"><label class="form-label">UPI / बैंक खाता</label><input id="st-upi" class="input" value="' + VX.utils.esc(st.upi || '') + '"></div></div>', '<button class="btn btn-secondary" onclick="VX.utils.closeModal()">रद्द</button><button class="btn btn-primary" onclick="VX.staff.saveStaff(\'' + (sid || '') + '\')">💾 सेव करें</button>');
  }
  function saveStaff(sid) {
    const name = document.getElementById('st-name').value.trim(); if (!name) { VX.utils.toast('स्टाफ का नाम आवश्यक है!', 'error'); return; }
    const f = VX.db.firm(); f.staff = f.staff || [];
    const existing = sid ? f.staff.find(x => x.id === sid) : null;
    const obj = { id: sid || VX.utils.uid('st'), name, role: document.getElementById('st-role').value.trim() || 'Staff', phone: document.getElementById('st-phone').value.trim(), salaryType: document.getElementById('st-type').value, baseSalary: VX.utils.num(document.getElementById('st-sal').value), commissionPct: VX.utils.num(document.getElementById('st-com').value), joinDate: document.getElementById('st-join').value || VX.utils.todayISO(), upi: document.getElementById('st-upi').value.trim(), advanceBal: existing ? existing.advanceBal : 0, cashInHand: existing ? existing.cashInHand : 0, active: true };
    if (sid) { const idx = f.staff.findIndex(x => x.id === sid); if (idx >= 0) f.staff[idx] = obj; } else f.staff.push(obj);
    VX.db.logAudit('Staff', sid ? 'Edit' : 'Create', 'स्टाफ: ' + name); VX.db.save(); VX.utils.closeModal(); VX.utils.toast('स्टाफ विवरण सेव हो गया!', 'success'); render(document.getElementById('page-content'));
  }
  function deleteStaff(sid) { if (!confirm('क्या आप इस स्टाफ को हटाना चाहते हैं?')) return; const f = VX.db.firm(), idx = f.staff.findIndex(x => x.id === sid); if (idx >= 0) { f.staff.splice(idx, 1); VX.db.save(); render(document.getElementById('page-content')); } }
  function openAdvanceModal(sid) {
    const st = VX.db.firm().staff.find(x => x.id === sid); if (!st) return;
    VX.utils.openModal('स्टाफ एडवांस खाता — ' + st.name, '<div style="margin-bottom:12px;">मौजूदा बकाया एडवांस: <strong class="text-danger">' + VX.utils.fmtINR(st.advanceBal || 0) + '</strong></div><div class="form-group"><label class="form-label">प्रकार</label><select id="adv-type" class="input"><option value="give">+ नया एडवांस दिया (Give)</option><option value="return">- एडवांस वापस लिया / समायोजित किया</option></select></div><div class="form-group"><label class="form-label">राशि (₹)</label><input id="adv-amt" type="number" class="input" value="500"></div>', '<button class="btn btn-secondary" onclick="VX.utils.closeModal()">रद्द</button><button class="btn btn-primary" onclick="VX.staff.applyAdvance(\'' + sid + '\')">अपडेट करें</button>');
  }
  function applyAdvance(sid) {
    const st = VX.db.firm().staff.find(x => x.id === sid), amt = VX.utils.num(document.getElementById('adv-amt').value), type = document.getElementById('adv-type').value;
    if (!st || amt <= 0) return;
    st.advanceBal = Math.max(0, Math.round((VX.utils.num(st.advanceBal) + (type === 'give' ? amt : -amt)) * 100) / 100);
    VX.db.logAudit('Staff', 'Advance', st.name + ': ' + (type === 'give' ? '+' : '-') + VX.utils.fmtINR(amt)); VX.db.save(); VX.utils.closeModal(); VX.utils.toast('एडवांस अपडेट हो गया!', 'success'); render(document.getElementById('page-content'));
  }
  function settleCashHand(sid) {
    const st = VX.db.firm().staff.find(x => x.id === sid); if (!st) return;
    const amt = prompt(st.name + ' के पास उगाही कैश ' + VX.utils.fmtINR(st.cashInHand) + ' है। गल्ले में कितना जमा किया?', st.cashInHand);
    if (amt === null) return;
    const v = VX.utils.num(amt);
    st.cashInHand = Math.max(0, Math.round((VX.utils.num(st.cashInHand) - v) * 100) / 100);
    VX.db.logAudit('Staff', 'CashHandover', st.name + ' ने उगाही कैश जमा किया: ' + VX.utils.fmtINR(v)); VX.db.save(); VX.utils.toast('उगाही कैश जमा दर्ज हो गया!', 'success'); render(document.getElementById('page-content'));
  }
  function cycleAtt(sid, day) {
    const att = getAttMap(activeMonth, sid), order = ['', 'P', 'HD', 'A', 'L'], cur = (att[day] && att[day].status) || '';
    att[day] = Object.assign({ status: '', ot: 0, fine: 0 }, att[day] || {}, { status: order[(order.indexOf(cur) + 1) % order.length] });
    VX.db.save(); render(document.getElementById('page-content'));
  }
  function openDayDetail(sid, day) {
    const st = VX.db.firm().staff.find(x => x.id === sid), att = getAttMap(activeMonth, sid), rec = att[day] || { status: 'P', ot: 0, fine: 0 };
    VX.utils.openModal(st.name + ' — ' + activeMonth + '-' + String(day).padStart(2, '0'), '<div class="grid grid-3"><div class="form-group"><label class="form-label">स्थिति</label><select id="ad-st" class="input"><option value="P" ' + (rec.status === 'P' ? 'selected' : '') + '>P (Present)</option><option value="HD" ' + (rec.status === 'HD' ? 'selected' : '') + '>HD (Half Day)</option><option value="A" ' + (rec.status === 'A' ? 'selected' : '') + '>A (Absent)</option><option value="L" ' + (rec.status === 'L' ? 'selected' : '') + '>L (Paid Leave)</option></select></div><div class="form-group"><label class="form-label">ओवरटाइम (घंटे)</label><input id="ad-ot" type="number" step="0.5" class="input" value="' + (rec.ot || 0) + '"></div><div class="form-group"><label class="form-label">लेट फाइन / कटौती (₹)</label><input id="ad-fn" type="number" class="input" value="' + (rec.fine || 0) + '"></div></div>', '<button class="btn btn-secondary" onclick="VX.utils.closeModal()">रद्द</button><button class="btn btn-primary" onclick="VX.staff.saveDayDetail(\'' + sid + '\',' + day + ')">सेव करें</button>');
  }
  function saveDayDetail(sid, day) {
    const att = getAttMap(activeMonth, sid);
    att[day] = { status: document.getElementById('ad-st').value, ot: VX.utils.num(document.getElementById('ad-ot').value), fine: VX.utils.num(document.getElementById('ad-fn').value) };
    VX.db.save(); VX.utils.closeModal(); render(document.getElementById('page-content'));
  }
  function markAllPresent(day) {
    (VX.db.firm().staff || []).forEach(st => { const att = getAttMap(activeMonth, st.id); att[day] = Object.assign({ ot: 0, fine: 0 }, att[day] || {}, { status: 'P' }); });
    VX.db.save(); VX.utils.toast('सभी स्टाफ की उपस्थिति (P) दर्ज हो गई!', 'success'); render(document.getElementById('page-content'));
  }
  function paySalary(sid) {
    const f = VX.db.firm(), st = f.staff.find(x => x.id === sid); if (!st) return;
    const c = computePayrollForStaff(st, activeMonth), payAmt = Math.max(0, c.netPayable);
    if (!confirm(st.name + ' को माह ' + activeMonth + ' का नेट वेतन ' + VX.utils.fmtINR(payAmt) + ' भुगतान करना है?')) return;
    f.payrollHistory = f.payrollHistory || [];
    f.payrollHistory.push({ id: VX.utils.uid('pr'), staffId: sid, staffName: st.name, month: activeMonth, date: VX.utils.todayISO(), gross: c.gross, advanceDeducted: c.advBal, netPaid: payAmt });
    st.advanceBal = 0;
    f.expenses.push({ id: VX.utils.uid('exp'), date: VX.utils.todayISO(), category: 'स्टाफ वेतन / बोनस', amount: payAmt, mode: 'Cash', notes: st.name + ' — सैलरी (' + activeMonth + ')' });
    VX.db.logAudit('Payroll', 'Pay', st.name + ' को सैलरी भुगतान: ' + VX.utils.fmtINR(payAmt)); VX.db.save(); VX.utils.toast('वेतन भुगतान व खर्च एंट्री पूरी हुई!', 'success'); render(document.getElementById('page-content'));
  }
  function printSlip(sid) {
    const f = VX.db.firm(), st = f.staff.find(x => x.id === sid); if (!st) return;
    const c = computePayrollForStaff(st, activeMonth);
    VX.utils.printHTML('<div style="border:2px solid #0f172a;padding:16px;"><div style="text-align:center;border-bottom:2px solid #0f172a;padding-bottom:8px;"><div style="font-size:18px;font-weight:900;">' + VX.utils.esc(f.name) + '</div><div>SALARY SLIP (वेतन पर्ची) — माह: <b>' + activeMonth + '</b></div></div><div style="display:flex;justify-content:space-between;margin:10px 0;"><div><b>कर्मचारी का नाम:</b> ' + VX.utils.esc(st.name) + '<br><b>पद:</b> ' + VX.utils.esc(st.role) + '<br><b>मोबाइल:</b> ' + VX.utils.esc(st.phone || '-') + '</div><div style="text-align:right;"><b>उपस्थिति:</b> P:' + c.P + ', HD:' + c.HD + ', L:' + c.L + ', A:' + c.A + '<br><b>देय दिन:</b> ' + c.payableDays + ' / ' + c.days + '<br><b>ओवरटाइम:</b> ' + c.otHours + ' घंटे</div></div><table class="p-table"><thead><tr><th>आय (Earnings)</th><th style="text-align:right;">राशि (₹)</th><th>कटौती (Deductions)</th><th style="text-align:right;">राशि (₹)</th></tr></thead><tbody><tr><td>अर्जित मूल वेतन (Basic)</td><td style="text-align:right;">' + VX.utils.fmtINR(c.earnedBasic) + '</td><td>एडवांस कटौती</td><td style="text-align:right;">' + VX.utils.fmtINR(c.advBal) + '</td></tr><tr><td>ओवरटाइम भुगतान</td><td style="text-align:right;">' + VX.utils.fmtINR(c.otPay) + '</td><td>लेट फाइन / अन्य</td><td style="text-align:right;">' + VX.utils.fmtINR(c.fines) + '</td></tr><tr><td>सेल कमीशन (' + (st.commissionPct || 0) + '%)</td><td style="text-align:right;">' + VX.utils.fmtINR(c.commission) + '</td><td></td><td></td></tr><tr style="font-weight:bold;background:#f1f5f9;"><td>कुल आय (Gross)</td><td style="text-align:right;">' + VX.utils.fmtINR(c.gross) + '</td><td>कुल कटौती</td><td style="text-align:right;">' + VX.utils.fmtINR(c.advBal + c.fines) + '</td></tr></tbody></table><div style="margin-top:12px;font-size:15px;font-weight:900;text-align:right;">नेट देय वेतन (Net Payable): ' + VX.utils.fmtINR(Math.max(0, c.netPayable)) + '</div><div style="font-size:11px;text-align:right;">' + VX.utils.amountInWords(Math.max(0, c.netPayable)) + '</div><div style="display:flex;justify-content:space-between;margin-top:34px;"><span>कर्मचारी हस्ताक्षर</span><span>अधिकृत हस्ताक्षर (' + VX.utils.esc(f.name) + ')</span></div></div>', 'print-a5');
  }
  function whatsappSlip(sid) {
    const f = VX.db.firm(), st = f.staff.find(x => x.id === sid); if (!st) return;
    const c = computePayrollForStaff(st, activeMonth);
    VX.utils.openWhatsApp(st.phone, '*' + f.name + '* — वेतन विवरण (' + activeMonth + ')\n\n👤 नाम: ' + st.name + '\n📅 देय दिन: ' + c.payableDays + '/' + c.days + '\n💰 अर्जित वेतन: ' + VX.utils.fmtINR(c.earnedBasic) + '\n⭐ OT + कमीशन: ' + VX.utils.fmtINR(c.otPay + c.commission) + '\n➖ एडवांस/फाइन: ' + VX.utils.fmtINR(c.advBal + c.fines) + '\n\n✅ *कुल देय वेतन:* ' + VX.utils.fmtINR(Math.max(0, c.netPayable)));
  }
  function exportPayroll() {
    VX.parser.exportCSV('VyaparX_Payroll_' + activeMonth + '.csv', ['Staff Name','Role','Month','Present','HalfDay','Absent','OT Hours','Earned Basic','OT Pay','Commission','Advance Deduct','Fines','Net Payable'], (VX.db.firm().staff || []).map(st => { const c = computePayrollForStaff(st, activeMonth); return [st.name, st.role, activeMonth, c.P, c.HD, c.A, c.otHours, c.earnedBasic, c.otPay, c.commission, c.advBal, c.fines, Math.max(0, c.netPayable)]; }));
    VX.utils.toast('पेरोल शीट डाउनलोड हो गई!', 'success');
  }
  return { render, setTab, setMonth, openStaffModal, saveStaff, deleteStaff, openAdvanceModal, applyAdvance, settleCashHand, cycleAtt, openDayDetail, saveDayDetail, markAllPresent, paySalary, printSlip, whatsappSlip, exportPayroll, computePayrollForStaff };
})();
