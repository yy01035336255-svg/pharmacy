/* screens/inventory.js — المخزون والتنبيهات */
(function (global) {
  'use strict';
  var S = global.Screens = global.Screens || {};

  function rowsHTML(list, cols, kind) {
    if (!list.length) return UI.emptyRow(cols, 'لا شيء هنا الآن');
    return list.map(function (it) {
      var extra = '';
      if (kind === 'low') {
        extra = '<span class="pill ' + (DB.num(it.qty) <= 0 ? 'danger' : 'warn') + '">' + UI.qty(it.qty) + '</span>' +
          ' <span style="font-size:.76rem;color:#5c7480">الحد ' + UI.qty(it.minQty) + '</span>';
      } else {
        var d = DB.daysUntil(it.expiry);
        extra = '<span class="pill ' + (d < 0 ? 'danger' : 'warn') + '">' + (d < 0 ? 'منتهي' : d + ' يوم') + '</span>' +
          ' <span style="font-size:.76rem;color:#5c7480">' + UI.dateFmt(it.expiry) + '</span>';
      }
      return '<tr><td><strong>' + UI.esc(it.name) + '</strong>' +
        (it.barcode ? '<div class="mono" style="font-size:.74rem;color:#5c7480">' + UI.esc(it.barcode) + '</div>' : '') + '</td>' +
        '<td>' + (it.category ? UI.esc(it.category) : '—') + '</td>' +
        '<td>' + extra + '</td>' +
        '<td class="num">' + UI.money(it.cost) + '</td>' +
        '<td><div class="row-actions"><button data-in="' + it.id + '" title="إضافة كمية">' + UI.icon('plus') + '</button>' +
        '<button data-edit="' + it.id + '" title="تعديل">' + UI.icon('pencil') + '</button></div></td></tr>';
    }).join('');
  }

  function render(view) {
    var a = DB.alerts();
    var totalValue = DB.items().reduce(function (s, i) { return s + DB.num(i.qty) * DB.num(i.cost); }, 0);
    var totalUnits = DB.items().reduce(function (s, i) { return s + DB.num(i.qty); }, 0);

    view.innerHTML =
      '<div class="page-head"><div class="grow"><h1>المخزون</h1>' +
      '<p>تنبيهات الأصناف التي تحت الحد الأدنى، والقريبة من الانتهاء، والمنتهية فعلًا.</p></div>' +
      '<div class="head-actions"><button class="btn" id="warnDays">' + UI.icon('layers') + 'تنبيه الانتهاء: ' + DB.num(DB.settings().expiryWarnDays) + ' يوم</button></div></div>' +
      '<div class="grid k4" style="margin-bottom:16px">' +
      '<div class="card kpi"><div class="label">' + UI.icon('box') + 'قيمة المخزون (بسعر الشراء)</div><div class="value">' + UI.cur(totalValue) + '</div><div class="sub">' + DB.items().length + ' صنف</div></div>' +
      '<div class="card kpi"><div class="label">' + UI.icon('layers') + 'إجمالي الوحدات</div><div class="value">' + UI.qty(totalUnits) + '</div></div>' +
      '<div class="card kpi warn"><div class="label">' + UI.icon('alert') + 'تحت الحد الأدنى</div><div class="value">' + a.low.length + '</div></div>' +
      '<div class="card kpi alert"><div class="label">' + UI.icon('alert') + 'قرب الانتهاء / منتهي</div><div class="value">' + (a.expiring.length + a.expired.length) + '</div></div>' +
      '</div>' +
      '<div class="sub-tabs"><button data-tab="low" class="active">تحت الحد (' + a.low.length + ')</button>' +
      '<button data-tab="exp">قرب الانتهاء (' + a.expiring.length + ')</button>' +
      '<button data-tab="expired">منتهي (' + a.expired.length + ')</button></div>' +
      '<div class="table-wrap"><table><thead><tr><th>الصنف</th><th>التصنيف</th><th>الحالة</th><th>سعر الشراء</th><th></th></tr></thead>' +
      '<tbody id="invBody">' + rowsHTML(a.low, 5, 'low') + '</tbody></table></div>';

    var tabs = view.querySelectorAll('[data-tab]');
    tabs.forEach(function (t) {
      t.addEventListener('click', function () {
        tabs.forEach(function (x) { x.classList.remove('active'); });
        t.classList.add('active');
        var k = t.getAttribute('data-tab');
        var list = k === 'low' ? a.low : k === 'exp' ? a.expiring : a.expired;
        view.querySelector('#invBody').innerHTML = rowsHTML(list, 5, k === 'low' ? 'low' : 'exp');
        bind(view);
      });
    });

    view.querySelector('#warnDays').addEventListener('click', function () {
      var m = UI.openModal(
        '<div class="modal-head"><h2>مدة تنبيه الانتهاء</h2><button class="icon-btn" data-close aria-label="إغلاق">' + UI.icon('close') + '</button></div>' +
        '<div class="field"><label>نبّهني قبل الانتهاء بـ (أيام)</label><input id="wd" type="number" min="1" max="720" value="' + DB.num(DB.settings().expiryWarnDays) + '"></div>' +
        '<div class="modal-foot"><button class="btn primary" id="wdOk">حفظ</button><button class="btn" data-close>إلغاء</button></div>'
      );
      m.querySelector('#wdOk').addEventListener('click', function () {
        DB.settings().expiryWarnDays = DB.num(m.querySelector('#wd').value) || 90;
        DB.save(); UI.closeModal(); render(view); if (global.App) App.refreshBadges();
      });
    });

    bind(view);
  }

  function bind(view) {
    view.querySelectorAll('[data-in]').forEach(function (b) {
      b.addEventListener('click', function () {
        var it = DB.getItem(b.getAttribute('data-in'));
        if (it && S.items) S.items.openForm ? (function () {
          var m = UI.openModal(
            '<div class="modal-head"><h2>إضافة كمية — ' + UI.esc(it.name) + '</h2>' +
            '<button class="icon-btn" data-close aria-label="إغلاق">' + UI.icon('close') + '</button></div>' +
            '<div class="field"><label>الكمية المضافة</label><input id="qAdd" type="number" min="1" step="1" value="1"></div>' +
            '<div class="modal-foot"><button class="btn primary" id="qOk">إضافة</button><button class="btn" data-close>إلغاء</button></div>');
          m.querySelector('#qOk').addEventListener('click', function () {
            var q = DB.num(m.querySelector('#qAdd').value);
            if (q > 0) { DB.stockIn(it.id, q, 'توريد سريع'); UI.toast('تمت إضافة ' + UI.qty(q)); UI.closeModal(); render(view); if (global.App) App.refreshBadges(); }
          });
        })() : null;
      });
    });
    view.querySelectorAll('[data-edit]').forEach(function (b) {
      b.addEventListener('click', function () {
        var it = DB.getItem(b.getAttribute('data-edit'));
        if (it && S.items) S.items.openForm(it);
      });
    });
  }

  S.inventory = { render: render };
})(window);
