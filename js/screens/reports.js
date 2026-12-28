/* screens/reports.js — التقارير */
(function (global) {
  'use strict';
  var S = global.Screens = global.Screens || {};
  var range = 'today';
  var custom = { from: '', to: '' };

  function bounds() {
    var t = DB.todayISO();
    if (range === 'today') return { from: t, to: t };
    if (range === 'week') {
      var d = new Date(); d.setDate(d.getDate() - 6);
      return { from: d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'), to: t };
    }
    if (range === 'month') return { from: t.slice(0, 8) + '01', to: t };
    if (range === 'custom') return { from: custom.from || '2000-01-01', to: custom.to || t };
    return { from: '', to: '' };
  }

  function render(view) {
    var b = bounds();
    var s = DB.summary(b.from, b.to);
    var top = DB.topItems(b.from, b.to, 10);
    var series = DB.dailySeries(14);
    var max = Math.max.apply(null, series.map(function (x) { return x.total; }).concat([1]));
    var sales = DB.rangeSales(b.from, b.to).sort(function (x, y) { return (y.at || '').localeCompare(x.at || ''); }).slice(0, 30);

    var bars = series.map(function (x) {
      var w = Math.round((x.total / max) * 100);
      return '<div class="bar-row"><span>' + UI.dateFmt(x.day) + '</span>' +
        '<span class="bar-track"><span class="bar-fill" style="width:' + w + '%"></span></span>' +
        '<span class="num" style="text-align:left">' + UI.money(x.total) + '</span></div>';
    }).join('');

    var topRows = top.length ? top.map(function (t, i) {
      return '<tr><td>' + (i + 1) + '</td><td>' + UI.esc(t.name) + '</td>' +
        '<td class="num">' + UI.qty(t.qty) + '</td><td class="num">' + UI.money(t.revenue) + '</td>' +
        '<td class="num">' + UI.money(t.profit) + '</td></tr>';
    }).join('') : UI.emptyRow(5, 'لا مبيعات في هذه الفترة');

    var salesRows = sales.length ? sales.map(function (x) {
      return '<tr><td class="mono">' + UI.esc(x.no) + '</td><td>' + UI.dateFmt(x.at) + '</td>' +
        '<td>' + x.lines.length + ' صنف</td><td class="num">' + UI.money(x.total) + '</td>' +
        '<td>' + (x.method === 'credit' ? '<span class="pill warn">آجل</span>' : '<span class="pill ok">نقدي</span>') + '</td>' +
        '<td>' + UI.esc(x.customer || '—') + '</td></tr>';
    }).join('') : UI.emptyRow(6, 'لا فواتير في هذه الفترة');

    view.innerHTML =
      '<div class="page-head"><div class="grow"><h1>التقارير</h1><p>المبيعات والأرباح والأكثر مبيعًا خلال الفترة المختارة.</p></div>' +
      '<div class="head-actions"><button class="btn" id="expSales">' + UI.icon('download') + 'تصدير الفواتير</button></div></div>' +
      '<div class="sub-tabs" id="rTabs">' +
      ['today:اليوم', 'week:آخر ٧ أيام', 'month:هذا الشهر', 'all:كل الفترات', 'custom:مخصص'].map(function (p) {
        var k = p.split(':')[0];
        return '<button data-r="' + k + '"' + (range === k ? ' class="active"' : '') + '>' + p.split(':')[1] + '</button>';
      }).join('') + '</div>' +
      (range === 'custom' ? '<div class="card" style="margin-bottom:14px"><div class="split">' +
        '<div class="field" style="margin:0"><label>من</label><input id="cFrom" type="date" value="' + custom.from + '"></div>' +
        '<div class="field" style="margin:0"><label>إلى</label><input id="cTo" type="date" value="' + custom.to + '"></div>' +
        '<button class="btn primary" id="cGo" style="align-self:flex-end">تطبيق</button></div></div>' : '') +
      '<div class="grid k4" style="margin-bottom:16px">' +
      '<div class="card kpi"><div class="label">إجمالي المبيعات</div><div class="value">' + UI.cur(s.gross) + '</div><div class="sub">' + s.count + ' فاتورة</div></div>' +
      '<div class="card kpi ok"><div class="label">صافي الربح</div><div class="value">' + UI.cur(s.profit) + '</div><div class="sub">بعد التكلفة والمرتجعات</div></div>' +
      '<div class="card kpi"><div class="label">متوسط الفاتورة</div><div class="value">' + UI.cur(s.avg) + '</div></div>' +
      '<div class="card kpi warn"><div class="label">المرتجعات</div><div class="value">' + UI.cur(s.returned) + '</div><div class="sub">' + UI.qty(s.items) + ' وحدة مبيعة</div></div>' +
      '</div>' +
      '<div class="grid k2">' +
      '<div class="card"><h3>مبيعات آخر ١٤ يومًا</h3>' + bars + '</div>' +
      '<div class="card"><h3>الأكثر مبيعًا</h3><div class="table-wrap" style="border:none"><table><thead><tr><th>#</th><th>الصنف</th><th>الكمية</th><th>الإيراد</th><th>الربح</th></tr></thead><tbody>' + topRows + '</tbody></table></div></div>' +
      '</div>' +
      '<h2 style="margin:18px 0 10px">فواتير الفترة</h2>' +
      '<div class="table-wrap"><table><thead><tr><th>الفاتورة</th><th>التاريخ</th><th>الأصناف</th><th>الإجمالي</th><th>الدفع</th><th>العميل</th></tr></thead><tbody>' + salesRows + '</tbody></table></div>';

    view.querySelectorAll('[data-r]').forEach(function (btn) {
      btn.addEventListener('click', function () { range = btn.getAttribute('data-r'); render(view); });
    });
    var go = view.querySelector('#cGo');
    if (go) {
      go.addEventListener('click', function () {
        custom.from = view.querySelector('#cFrom').value;
        custom.to = view.querySelector('#cTo').value;
        render(view);
      });
    }
    view.querySelector('#expSales').addEventListener('click', function () {
      var list = DB.rangeSales(b.from, b.to);
      if (!list.length) { UI.toast('لا فواتير لتصديرها', 'err'); return; }
      var rows = [];
      list.forEach(function (x) {
        x.lines.forEach(function (l) {
          rows.push({
            'الفاتورة': x.no, 'التاريخ': UI.dateFmt(x.at), 'الصنف': l.name, 'الباركود': l.barcode || '',
            'الكمية': l.qty, 'سعر البيع': l.price, 'الإجمالي': DB.round2(l.qty * l.price),
            'التكلفة': DB.round2(l.qty * l.cost), 'طريقة الدفع': x.method === 'credit' ? 'آجل' : 'نقدي'
          });
        });
      });
      var ws = XLSX.utils.json_to_sheet(rows);
      var wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'المبيعات');
      XLSX.writeFile(wb, 'sales-' + DB.todayISO() + '.xlsx');
      UI.toast('تم تصدير ' + rows.length + ' سطر');
    });
  }

  S.reports = { render: render };
})(window);
