/* screens/pos.js — الكاشير */
(function (global) {
  'use strict';
  var S = global.Screens = global.Screens || {};
  var cart = [];
  var state = { q: '', sel: -1, discount: 0, method: 'cash', customer: '' };

  function cartTotal() {
    return DB.round2(cart.reduce(function (s, l) { return s + DB.num(l.qty) * DB.num(l.price); }, 0));
  }

  function findSuggestions() {
    var q = state.q.trim();
    if (!q) return [];
    return DB.searchItems(q, 8);
  }

  function addToCart(item, qty) {
    var line = cart.find(function (l) { return l.itemId === item.id; });
    var want = DB.num(qty || 1);
    if (line) {
      if (line.qty + want > DB.num(item.qty)) { UI.toast('الكمية المتاحة ' + UI.qty(item.qty) + ' فقط', 'err'); return; }
      line.qty = DB.round2(line.qty + want);
    } else {
      if (want > DB.num(item.qty)) { UI.toast('الكمية المتاحة ' + UI.qty(item.qty) + ' فقط', 'err'); return; }
      cart.push({ itemId: item.id, name: item.name, unit: item.unit, price: DB.num(item.price), qty: want, stock: DB.num(item.qty) });
    }
    state.q = ''; state.sel = -1;
    paint();
  }

  function paint() {
    var view = document.getElementById('view');
    if (!view || !view.querySelector('#posRoot')) return;
    view.querySelector('#cartBody').innerHTML = cart.length ? cart.map(function (l, i) {
      return '<tr><td>' + UI.esc(l.name) +
        '<div style="font-size:.74rem;color:#5c7480">' + UI.esc(l.unit || '') + ' — متاح ' + UI.qty(l.stock) + '</div></td>' +
        '<td><div class="qty-box"><button data-step="-1" data-i="' + i + '">−</button>' +
        '<input data-qty="' + i + '" value="' + UI.qty(l.qty) + '">' +
        '<button data-step="1" data-i="' + i + '">+</button></div></td>' +
        '<td class="num">' + UI.money(l.price) + '</td>' +
        '<td class="num">' + UI.money(l.qty * l.price) + '</td>' +
        '<td><div class="row-actions"><button data-del="' + i + '" title="حذف">' + UI.icon('close') + '</button></div></td></tr>';
    }).join('') : '<tr><td colspan="5"><div class="empty">السلة فارغة. ابحث عن صنف أو امسح الباركود.</div></td></tr>';

    var sub = cartTotal();
    var disc = Math.min(DB.num(state.discount), sub);
    var total = DB.round2(sub - disc);
    view.querySelector('#sumSub').textContent = UI.cur(sub);
    view.querySelector('#sumDisc').textContent = '- ' + UI.cur(disc);
    view.querySelector('#sumTotal').textContent = UI.cur(total);
    view.querySelector('#sumCount').textContent = cart.reduce(function (s, l) { return s + DB.num(l.qty); }, 0) + ' وحدة';
    view.querySelector('#checkoutBtn').disabled = !cart.length;

    var box = view.querySelector('#suggest');
    var list = findSuggestions();
    if (!list.length) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    box.innerHTML = list.map(function (it, i) {
      return '<button data-add="' + it.id + '" class="' + (i === state.sel ? 'sel' : '') + '">' +
        '<span class="s-name">' + UI.esc(it.name) + (it.barcode ? ' <span class="mono" style="color:#5c7480">' + UI.esc(it.barcode) + '</span>' : '') + '</span>' +
        '<span class="s-meta">' + UI.money(it.price) + ' — متاح ' + UI.qty(it.qty) + '</span></button>';
    }).join('');
    box.querySelectorAll('[data-add]').forEach(function (b) {
      b.addEventListener('click', function () { addToCart(DB.getItem(b.getAttribute('data-add'))); });
    });
  }

  function invoiceHTML(sale) {
    var s = DB.settings();
    return '<div class="invoice">' +
      '<div class="invoice-head"><h3>' + UI.esc(s.pharmacyName) + '</h3>' +
      (s.phone ? '<div style="font-size:.82rem;color:#5c7480">' + UI.esc(s.phone) + '</div>' : '') +
      '<div style="font-size:.82rem;color:#5c7480">فاتورة ' + UI.esc(sale.no) + ' — ' + UI.dateFmt(sale.at) + '</div></div>' +
      '<div class="table-wrap"><table><thead><tr><th>الصنف</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr></thead><tbody>' +
      sale.lines.map(function (l) {
        return '<tr><td>' + UI.esc(l.name) + '</td><td class="num">' + UI.qty(l.qty) + '</td>' +
          '<td class="num">' + UI.money(l.price) + '</td><td class="num">' + UI.money(l.qty * l.price) + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<div class="totals"><table><tbody>' +
      '<tr><td>الإجمالي</td><td class="num">' + UI.cur(sale.subtotal) + '</td></tr>' +
      '<tr><td>الخصم</td><td class="num">' + UI.cur(sale.discount) + '</td></tr>' +
      '<tr><td><strong>المدفوع</strong></td><td class="num"><strong>' + UI.cur(sale.total) + '</strong></td></tr>' +
      '</tbody></table></div>' +
      (sale.customer ? '<p style="font-size:.82rem;color:#5c7480">العميل: ' + UI.esc(sale.customer) + '</p>' : '') +
      '<p style="font-size:.8rem;color:#5c7480;text-align:center;margin-top:10px">شكرًا لتعاملكم معنا</p></div>';
  }

  function printSale(sale) {
    var s = DB.settings();
    UI.printHTML(
      '<h2>' + UI.esc(s.pharmacyName) + '</h2>' +
      '<div class="p-meta"><span>فاتورة: ' + UI.esc(sale.no) + '</span><span>' + UI.dateFmt(sale.at) + '</span></div>' +
      '<table><thead><tr><th>الصنف</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr></thead><tbody>' +
      sale.lines.map(function (l) {
        return '<tr><td>' + UI.esc(l.name) + '</td><td>' + UI.qty(l.qty) + '</td><td>' + UI.money(l.price) + '</td><td>' + UI.money(l.qty * l.price) + '</td></tr>';
      }).join('') + '</tbody></table>' +
      '<div class="p-total">الإجمالي: ' + UI.cur(sale.subtotal) + ' | الخصم: ' + UI.cur(sale.discount) + ' | المدفوع: ' + UI.cur(sale.total) + '</div>'
    );
  }

  function exportSaleExcel(sale) {
    var rows = sale.lines.map(function (l) {
      return { 'الصنف': l.name, 'الباركود': l.barcode || '', 'الكمية': l.qty, 'السعر': l.price, 'الإجمالي': DB.round2(l.qty * l.price) };
    });
    rows.push({ 'الصنف': 'الإجمالي', 'الكمية': '', 'السعر': '', 'الإجمالي': sale.subtotal });
    rows.push({ 'الصنف': 'الخصم', 'الكمية': '', 'السعر': '', 'الإجمالي': sale.discount });
    rows.push({ 'الصنف': 'المدفوع', 'الكمية': '', 'السعر': '', 'الإجمالي': sale.total });
    var ws = XLSX.utils.json_to_sheet(rows);
    ws['!cols'] = [{ wch: 34 }, { wch: 16 }, { wch: 10 }, { wch: 10 }, { wch: 12 }];
    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'فاتورة');
    XLSX.writeFile(wb, sale.no + '.xlsx');
    UI.toast('تم تصدير الفاتورة إلى إكسل');
  }

  function showInvoice(sale) {
    var m = UI.openModal(
      '<div class="modal-head"><h2>تم إتمام البيع</h2>' +
      '<button class="icon-btn" data-close aria-label="إغلاق">' + UI.icon('close') + '</button></div>' +
      invoiceHTML(sale) +
      '<div class="modal-foot"><button class="btn primary" id="prBtn">' + UI.icon('print') + 'طباعة</button>' +
      '<button class="btn" id="xlBtn">' + UI.icon('download') + 'تصدير إكسل</button>' +
      '<button class="btn" data-close>إغلاق</button></div>'
    );
    m.querySelector('#prBtn').addEventListener('click', function () { printSale(sale); });
    m.querySelector('#xlBtn').addEventListener('click', function () { exportSaleExcel(sale); });
  }

  function checkout() {
    if (!cart.length) return;
    var res = DB.createSale(cart, { discount: state.discount, method: state.method, customer: state.customer });
    if (!res.ok) { UI.toast(res.errors[0], 'err'); return; }
    cart = []; state.discount = 0; state.customer = '';
    render(document.getElementById('view'));
    if (global.App) App.refreshBadges();
    showInvoice(res.sale);
  }

  function render(view) {
    view.innerHTML =
      '<div id="posRoot"><div class="page-head"><div class="grow"><h1>الكاشير</h1>' +
      '<p>ابحث بالاسم أو امسح الباركود ثم Enter. الخصم من المخزون يتم لحظة إتمام البيع.</p></div>' +
      '<div class="head-actions"><a class="btn" href="#/returns">' + UI.icon('undo') + 'مرتجع</a></div></div>' +
      '<div class="pos-grid">' +
      '<div class="card">' +
      '<div class="pos-search"><div class="search">' + UI.icon('search') +
      '<input id="posQ" placeholder="اسم الصنف أو الباركود" autocomplete="off" value="' + UI.esc(state.q) + '"></div>' +
      '<div class="suggest" id="suggest" hidden></div></div>' +
      '<div style="height:12px"></div>' +
      '<div class="table-wrap"><table><thead><tr><th>الصنف</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th><th></th></tr></thead>' +
      '<tbody id="cartBody"></tbody></table></div>' +
      '</div>' +
      '<div class="card summary sticky-side">' +
      '<h3>ملخص الفاتورة</h3>' +
      '<dl><dt>الأصناف</dt><dd id="sumCount">0 وحدة</dd></dl>' +
      '<dl><dt>الإجمالي</dt><dd id="sumSub">0</dd></dl>' +
      '<div class="field" style="margin:8px 0"><label>خصم</label><input id="disc" type="number" step="0.01" min="0" value="' + (state.discount || '') + '" placeholder="0"></div>' +
      '<dl><dt>الخصم</dt><dd id="sumDisc">0</dd></dl>' +
      '<dl class="total"><dt>المدفوع</dt><dd id="sumTotal">0</dd></dl>' +
      '<div class="form-row" style="margin-top:12px">' +
      '<div class="field"><label>طريقة الدفع</label><select id="method">' +
      '<option value="cash"' + (state.method === 'cash' ? ' selected' : '') + '>نقدي</option>' +
      '<option value="credit"' + (state.method === 'credit' ? ' selected' : '') + '>آجل</option></select></div>' +
      '<div class="field"><label>العميل</label><input id="customer" value="' + UI.esc(state.customer) + '" placeholder="اختياري"></div>' +
      '</div>' +
      '<button class="btn primary" id="checkoutBtn" style="width:100%;justify-content:center;margin-top:6px" disabled>' + UI.icon('check') + 'إتمام البيع</button>' +
      '<button class="btn ghost" id="clearBtn" style="width:100%;justify-content:center;margin-top:8px">تفريغ السلة</button>' +
      '</div></div></div>';

    var q = view.querySelector('#posQ');
    q.addEventListener('input', function () {
      state.q = q.value; state.sel = -1; paint();
    });
    q.addEventListener('keydown', function (e) {
      var list = findSuggestions();
      if (e.key === 'ArrowDown' && list.length) { e.preventDefault(); state.sel = Math.min(state.sel + 1, list.length - 1); paint(); }
      else if (e.key === 'ArrowUp' && list.length) { e.preventDefault(); state.sel = Math.max(state.sel - 1, 0); paint(); }
      else if (e.key === 'Enter') {
        e.preventDefault();
        var byCode = DB.findByBarcode(state.q.trim());
        if (byCode) { addToCart(byCode); return; }
        if (state.sel >= 0 && list[state.sel]) { addToCart(list[state.sel]); return; }
        if (list.length === 1) { addToCart(list[0]); return; }
        if (!list.length) UI.toast('لا يوجد صنف مطابق', 'err');
      } else if (e.key === 'Escape') { state.q = ''; q.value = ''; paint(); }
    });
    q.addEventListener('blur', function () { setTimeout(function () { var b = view.querySelector('#suggest'); if (b) b.hidden = true; }, 160); });
    q.addEventListener('focus', function () { paint(); });

    view.querySelector('#cartBody').addEventListener('click', function (e) {
      var stepBtn = e.target.closest('[data-step]');
      var delBtn = e.target.closest('[data-del]');
      if (stepBtn) {
        var i = +stepBtn.getAttribute('data-i');
        var d = +stepBtn.getAttribute('data-step');
        var l = cart[i];
        if (!l) return;
        var next = DB.round2(l.qty + d);
        if (next <= 0) { cart.splice(i, 1); }
        else if (next > l.stock) { UI.toast('الكمية المتاحة ' + UI.qty(l.stock) + ' فقط', 'err'); return; }
        else { l.qty = next; }
        paint();
      }
      if (delBtn) { cart.splice(+delBtn.getAttribute('data-del'), 1); paint(); }
    });
    view.querySelector('#cartBody').addEventListener('change', function (e) {
      var inp = e.target.closest('[data-qty]');
      if (!inp) return;
      var i = +inp.getAttribute('data-qty');
      var l = cart[i];
      if (!l) return;
      var v = DB.num(inp.value);
      if (v <= 0) cart.splice(i, 1);
      else if (v > l.stock) { UI.toast('الكمية المتاحة ' + UI.qty(l.stock) + ' فقط', 'err'); }
      else l.qty = v;
      paint();
    });
    view.querySelector('#disc').addEventListener('input', function (e) { state.discount = DB.num(e.target.value); paint(); });
    view.querySelector('#method').addEventListener('change', function (e) { state.method = e.target.value; });
    view.querySelector('#customer').addEventListener('input', function (e) { state.customer = e.target.value; });
    view.querySelector('#checkoutBtn').addEventListener('click', checkout);
    view.querySelector('#clearBtn').addEventListener('click', function () { cart = []; state.discount = 0; paint(); });
    paint();
  }

  S.pos = { render: render };
})(window);
