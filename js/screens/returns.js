/* screens/returns.js — المرتجعات */
(function (global) {
  'use strict';
  var S = global.Screens = global.Screens || {};
  var chosen = '';

  function openReturn(sale) {
    var lines = sale.lines.map(function (l, i) {
      var already = DB.returnedQty(sale, l.itemId);
      var left = DB.round2(l.qty - already);
      return '<tr><td>' + UI.esc(l.name) + '</td><td class="num">' + UI.qty(l.qty) + '</td>' +
        '<td class="num">' + UI.qty(already) + '</td>' +
        '<td><input data-ret="' + i + '" type="number" min="0" max="' + left + '" step="1" value="0" style="width:80px;padding:6px;border:1px solid #dbe4e7;border-radius:8px"' + (left <= 0 ? ' disabled' : '') + '></td></tr>';
    }).join('');
    var m = UI.openModal(
      '<div class="modal-head"><h2>مرتجع على الفاتورة ' + UI.esc(sale.no) + '</h2>' +
      '<button class="icon-btn" data-close aria-label="إغلاق">' + UI.icon('close') + '</button></div>' +
      '<p style="color:#5c7480;margin-top:0">' + UI.dateFmt(sale.at) + ' — إجمالي ' + UI.cur(sale.total) + '</p>' +
      '<div class="table-wrap"><table><thead><tr><th>الصنف</th><th>مباع</th><th>مُرجع سابقًا</th><th>كمية الإرجاع</th></tr></thead><tbody>' + lines + '</tbody></table></div>' +
      '<div class="field" style="margin-top:12px"><label>سبب الإرجاع</label><input id="retReason" placeholder="مثال: صنف تالف / خطأ في الطلب"></div>' +
      '<div class="modal-foot"><button class="btn primary" id="retOk">' + UI.icon('check') + 'تأكيد الإرجاع</button>' +
      '<button class="btn" data-close>إلغاء</button></div>', { wide: true }
    );
    m.querySelector('#retOk').addEventListener('click', function () {
      var picks = [];
      m.querySelectorAll('[data-ret]').forEach(function (inp) {
        var i = +inp.getAttribute('data-ret');
        var q = DB.num(inp.value);
        if (q > 0) picks.push({ itemId: sale.lines[i].itemId, qty: q });
      });
      if (!picks.length) { UI.toast('أدخل كمية إرجاع واحدة على الأقل', 'err'); return; }
      var res = DB.createReturn(sale.id, picks, m.querySelector('#retReason').value);
      if (!res.ok) { UI.toast(res.errors[0], 'err'); return; }
      UI.closeModal();
      UI.toast('تم تسجيل المرتجع ' + res.ret.no);
      render(document.getElementById('view'));
      if (global.App) App.refreshBadges();
    });
  }

  function render(view) {
    var sales = DB.sales();
    var rets = DB.returns();
    var opts = sales.slice(0, 200).map(function (s) {
      return '<option value="' + s.id + '"' + (chosen === s.id ? ' selected' : '') + '>' + s.no + ' — ' + UI.dateFmt(s.at) + ' — ' + UI.money(s.total) + '</option>';
    }).join('');

    var body = rets.length ? rets.map(function (r) {
      return '<tr><td class="mono">' + UI.esc(r.no) + '</td><td>' + UI.dateFmt(r.at) + '</td>' +
        '<td class="mono">' + UI.esc(r.saleNo) + '</td>' +
        '<td>' + r.lines.map(function (l) { return UI.esc(l.name) + ' × ' + UI.qty(l.qty); }).join('<br>') + '</td>' +
        '<td class="num">' + UI.cur(r.total) + '</td><td>' + UI.esc(r.reason || '—') + '</td></tr>';
    }).join('') : UI.emptyRow(6, 'لا توجد مرتجعات بعد');

    view.innerHTML =
      '<div class="page-head"><div class="grow"><h1>المرتجعات</h1>' +
      '<p>اختر الفاتورة، حدّد الكميات المرتجعة، وسيُعاد الصنف إلى المخزون ويُخصم من صافي المبيعات.</p></div></div>' +
      '<div class="card" style="margin-bottom:16px"><div class="split">' +
      '<div style="flex:1 1 320px"><div class="field" style="margin:0"><label>الفاتورة</label>' +
      '<select id="saleSel"><option value="">— اختر فاتورة —</option>' + opts + '</select></div></div>' +
      '<button class="btn primary" id="startRet" style="align-self:flex-end">' + UI.icon('undo') + 'بدء إرجاع</button>' +
      '</div>' +
      (sales.length ? '' : '<div class="note warn" style="margin-top:12px;margin-bottom:0">لا توجد فواتير بعد. أنشئ بيعًا من شاشة الكاشير أولًا.</div>') +
      '</div>' +
      '<h2 style="margin-bottom:10px">سجل المرتجعات</h2>' +
      '<div class="table-wrap"><table><thead><tr><th>رقم المرتجع</th><th>التاريخ</th><th>الفاتورة</th><th>الأصناف</th><th>القيمة</th><th>السبب</th></tr></thead>' +
      '<tbody>' + body + '</tbody></table></div>';

    var sel = view.querySelector('#saleSel');
    sel.addEventListener('change', function () { chosen = sel.value; });
    view.querySelector('#startRet').addEventListener('click', function () {
      var id = sel.value || chosen;
      var sale = DB.getSale(id);
      if (!sale) { UI.toast('اختر فاتورة أولًا', 'err'); return; }
      openReturn(sale);
    });
  }

  S.returns = { render: render };
})(window);
