/* screens/items.js — الأصناف */
(function (global) {
  'use strict';
  var S = global.Screens = global.Screens || {};
  var filter = { q: '', cat: '', lowOnly: false };

  function supplierName(id) {
    var s = DB.suppliers().find(function (x) { return x.id === id; });
    return s ? s.name : '—';
  }

  function expiryPill(it) {
    var d = DB.daysUntil(it.expiry);
    if (d === null) return '<span class="pill muted">—</span>';
    if (d < 0) return '<span class="pill danger">منتهي</span>';
    if (d <= 30) return '<span class="pill danger">' + d + ' يوم</span>';
    if (d <= DB.num(DB.settings().expiryWarnDays)) return '<span class="pill warn">' + d + ' يوم</span>';
    return '<span class="pill ok">' + UI.dateFmt(it.expiry).replace(' - ', ' ') + '</span>';
  }

  function qtyPill(it) {
    var low = DB.num(it.minQty) > 0 && DB.num(it.qty) <= DB.num(it.minQty);
    var zero = DB.num(it.qty) <= 0;
    return '<span class="pill ' + (zero ? 'danger' : low ? 'warn' : 'ok') + '">' + UI.qty(it.qty) + '</span>';
  }

  function rows() {
    var list = DB.searchItems(filter.q);
    if (filter.cat) list = list.filter(function (i) { return i.category === filter.cat; });
    if (filter.lowOnly) {
      list = list.filter(function (i) { return DB.num(i.minQty) > 0 && DB.num(i.qty) <= DB.num(i.minQty); });
    }
    return list;
  }

  function tableHTML() {
    var list = rows();
    if (!list.length) {
      return '<div class="table-wrap"><table><tbody>' +
        UI.emptyRow(9, filter.q || filter.cat || filter.lowOnly ? 'لا يوجد صنف مطابق للبحث' : 'لا توجد أصناف بعد. اضغط «إضافة صنف».') +
        '</tbody></table></div>';
    }
    var body = list.map(function (it) {
      return '<tr data-id="' + it.id + '">' +
        '<td><strong>' + UI.esc(it.name) + '</strong>' +
        (it.activeIngredient ? '<div style="font-size:.76rem;color:#5c7480">' + UI.esc(it.activeIngredient) + '</div>' : '') +
        (it.barcode ? '<div class="mono" style="color:#5c7480;font-size:.74rem">' + UI.esc(it.barcode) + '</div>' : '') + '</td>' +
        '<td>' + (it.category ? UI.esc(it.category) : '—') + '</td>' +
        '<td class="num">' + UI.money(it.cost) + '</td>' +
        '<td class="num"><strong>' + UI.money(it.price) + '</strong></td>' +
        '<td>' + qtyPill(it) + '</td>' +
        '<td class="num">' + UI.qty(it.minQty) + '</td>' +
        '<td>' + expiryPill(it) + '</td>' +
        '<td>' + UI.esc(supplierName(it.supplierId)) + '</td>' +
        '<td><div class="row-actions">' +
        '<button data-act="edit" title="تعديل">' + UI.icon('pencil') + '</button>' +
        '<button data-act="in" title="إضافة كمية">' + UI.icon('plus') + '</button>' +
        '<button data-act="log" title="حركة الصنف">' + UI.icon('layers') + '</button>' +
        '<button data-act="del" title="حذف">' + UI.icon('trash') + '</button>' +
        '</div></td></tr>';
    }).join('');
    return '<div class="table-wrap"><table><thead><tr>' +
      '<th>الصنف</th><th>التصنيف</th><th>سعر الشراء</th><th>سعر البيع</th><th>الكمية</th>' +
      '<th>الحد الأدنى</th><th>الانتهاء</th><th>المورد</th><th></th>' +
      '</tr></thead><tbody>' + body + '</tbody></table></div>';
  }

  function formHTML(it) {
    it = it || {};
    var sups = DB.suppliers().map(function (s) {
      return '<option value="' + s.id + '"' + (it.supplierId === s.id ? ' selected' : '') + '>' + UI.esc(s.name) + '</option>';
    }).join('');
    return '<div class="modal-head"><h2>' + (it.id ? 'تعديل صنف' : 'إضافة صنف') + '</h2>' +
      '<button class="icon-btn" data-close aria-label="إغلاق">' + UI.icon('close') + '</button></div>' +
      '<form id="itemForm">' +
      '<div class="field"><label>اسم الصنف *</label><input name="name" required value="' + UI.esc(it.name || '') + '" placeholder="مثال: باراسيتامول ٥٠٠ مجم"></div>' +
      '<div class="form-row">' +
      '<div class="field"><label>الباركود</label><input name="barcode" value="' + UI.esc(it.barcode || '') + '" placeholder="امسح أو اكتب">' +
      '<span class="hint">يُستخدم في البحث السريع بالكاشير</span></div>' +
      '<div class="field"><label>التصنيف</label><input name="category" list="catList" value="' + UI.esc(it.category || '') + '" placeholder="مضاد حيوي / مسكن ..."></div>' +
      '</div>' +
      '<div class="form-row">' +
      '<div class="field"><label>المادة الفعالة</label><input name="activeIngredient" value="' + UI.esc(it.activeIngredient || '') + '"></div>' +
      '<div class="field"><label>الوحدة</label><input name="unit" value="' + UI.esc(it.unit || 'علبة') + '"></div>' +
      '</div>' +
      '<div class="form-row">' +
      '<div class="field"><label>سعر الشراء</label><input name="cost" type="number" step="0.01" min="0" value="' + (it.cost != null ? it.cost : '') + '"></div>' +
      '<div class="field"><label>سعر البيع *</label><input name="price" type="number" step="0.01" min="0" required value="' + (it.price != null ? it.price : '') + '"></div>' +
      '</div>' +
      '<div class="form-row">' +
      '<div class="field"><label>الكمية الحالية</label><input name="qty" type="number" step="1" min="0" value="' + (it.qty != null ? it.qty : 0) + '"></div>' +
      '<div class="field"><label>الحد الأدنى للتنبيه</label><input name="minQty" type="number" step="1" min="0" value="' + (it.minQty != null ? it.minQty : 5) + '"></div>' +
      '</div>' +
      '<div class="form-row">' +
      '<div class="field"><label>تاريخ الانتهاء</label><input name="expiry" type="date" value="' + UI.esc(it.expiry || '') + '"></div>' +
      '<div class="field"><label>المورد</label><select name="supplierId"><option value="">— بدون —</option>' + sups + '</select></div>' +
      '</div>' +
      '<div class="field"><label>ملاحظات</label><input name="notes" value="' + UI.esc(it.notes || '') + '"></div>' +
      '<datalist id="catList">' + Array.from(new Set(DB.items().map(function (i) { return i.category; }).filter(Boolean)))
        .map(function (c) { return '<option value="' + UI.esc(c) + '">'; }).join('') + '</datalist>' +
      '<div class="modal-foot"><button type="submit" class="btn primary">' + UI.icon('check') + 'حفظ</button>' +
      '<button type="button" class="btn" data-close>إلغاء</button></div>' +
      '</form>';
  }

  function openForm(it) {
    var m = UI.openModal(formHTML(it));
    m.querySelector('#itemForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target;
      var data = {};
      ['name', 'barcode', 'category', 'activeIngredient', 'unit', 'notes', 'expiry', 'supplierId'].forEach(function (k) {
        data[k] = f.elements[k].value;
      });
      ['cost', 'price', 'qty', 'minQty'].forEach(function (k) { data[k] = DB.num(f.elements[k].value); });
      if (!data.name) { UI.toast('اسم الصنف مطلوب', 'err'); return; }
      if (data.barcode) {
        var dup = DB.findByBarcode(data.barcode);
        if (dup && dup.id !== (it && it.id)) { UI.toast('الباركود مستخدم في صنف آخر: ' + dup.name, 'err'); return; }
      }
      if (it && it.id) {
        DB.updateItem(it.id, data);
        UI.toast('تم تعديل الصنف');
      } else {
        DB.addItem(data);
        UI.toast('تمت إضافة الصنف');
      }
      UI.closeModal();
      render(document.getElementById('view'));
      if (global.App) App.refreshBadges();
    });
  }

  function openStockIn(it) {
    var m = UI.openModal(
      '<div class="modal-head"><h2>إضافة كمية — ' + UI.esc(it.name) + '</h2>' +
      '<button class="icon-btn" data-close aria-label="إغلاق">' + UI.icon('close') + '</button></div>' +
      '<p style="color:#5c7480;margin-top:0">الكمية الحالية: <strong>' + UI.qty(it.qty) + '</strong></p>' +
      '<form id="inForm"><div class="form-row">' +
      '<div class="field"><label>الكمية المضافة</label><input name="qty" type="number" step="1" min="1" value="1" required></div>' +
      '<div class="field"><label>سعر الشراء للوحدة</label><input name="cost" type="number" step="0.01" min="0" value="' + DB.num(it.cost) + '"></div>' +
      '</div><div class="field"><label>ملاحظة</label><input name="note" value="توريد"></div>' +
      '<div class="modal-foot"><button class="btn primary" type="submit">' + UI.icon('check') + 'إضافة</button>' +
      '<button class="btn" type="button" data-close>إلغاء</button></div></form>'
    );
    m.querySelector('#inForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target;
      var q = DB.num(f.elements.qty.value);
      if (q <= 0) { UI.toast('أدخل كمية صحيحة', 'err'); return; }
      DB.stockIn(it.id, q, f.elements.note.value, f.elements.cost.value);
      UI.closeModal();
      UI.toast('تمت إضافة ' + UI.qty(q) + ' إلى المخزون');
      render(document.getElementById('view'));
      if (global.App) App.refreshBadges();
    });
  }

  function openLog(it) {
    var mv = DB.movementsFor(it.id);
    var rowsHtml = mv.length ? mv.map(function (m) {
      var label = { in: 'إضافة', out: 'بيع', return: 'مرتجع', adjust: 'تعديل' }[m.type] || m.type;
      var cls = m.type === 'out' ? 'danger' : m.type === 'in' ? 'ok' : 'warn';
      return '<tr><td>' + UI.dateFmt(m.at) + '</td><td><span class="pill ' + cls + '">' + label + '</span></td>' +
        '<td class="num">' + (m.qty > 0 ? '+' : '') + UI.qty(m.qty) + '</td>' +
        '<td>' + UI.esc(m.note || '') + '</td><td class="mono">' + UI.esc(m.ref || '') + '</td></tr>';
    }).join('') : UI.emptyRow(5, 'لا توجد حركات');
    UI.openModal(
      '<div class="modal-head"><h2>حركة الصنف — ' + UI.esc(it.name) + '</h2>' +
      '<button class="icon-btn" data-close aria-label="إغلاق">' + UI.icon('close') + '</button></div>' +
      '<div class="table-wrap"><table><thead><tr><th>التاريخ</th><th>النوع</th><th>الكمية</th><th>ملاحظة</th><th>مرجع</th></tr></thead>' +
      '<tbody>' + rowsHtml + '</tbody></table></div>', { wide: true });
  }

  function render(view) {
    var cats = Array.from(new Set(DB.items().map(function (i) { return i.category; }).filter(Boolean))).sort();
    view.innerHTML =
      '<div class="page-head"><div class="grow"><h1>الأصناف</h1>' +
      '<p>عدد الأصناف المسجّلة: ' + DB.items().length + '. الباركود وسعر الشراء والبيع وتاريخ الانتهاء والحد الأدنى لكل صنف.</p></div>' +
      '<div class="head-actions"><button class="btn primary" id="addItem">' + UI.icon('plus') + 'إضافة صنف</button>' +
      '<a class="btn" href="#/excel">' + UI.icon('file') + 'استيراد / تصدير</a></div></div>' +
      '<div class="toolbar"><div class="search">' + UI.icon('search') +
      '<input id="q" placeholder="ابحث بالاسم أو الباركود أو المادة الفعالة" value="' + UI.esc(filter.q) + '"></div>' +
      '<select id="catFilter" class="btn" style="padding:9px 12px">' +
      '<option value="">كل التصنيفات</option>' +
      cats.map(function (c) { return '<option' + (filter.cat === c ? ' selected' : '') + '>' + UI.esc(c) + '</option>'; }).join('') +
      '</select>' +
      '<label class="btn" style="gap:7px"><input type="checkbox" id="lowOnly"' + (filter.lowOnly ? ' checked' : '') + '> تحت الحد فقط</label>' +
      '</div><div id="itemsTable">' + tableHTML() + '</div>';

    view.querySelector('#addItem').addEventListener('click', function () { openForm(null); });
    var q = view.querySelector('#q');
    q.addEventListener('input', function () {
      filter.q = q.value;
      view.querySelector('#itemsTable').innerHTML = tableHTML();
      bindTable(view);
    });
    view.querySelector('#catFilter').addEventListener('change', function (e) {
      filter.cat = e.target.value;
      view.querySelector('#itemsTable').innerHTML = tableHTML();
      bindTable(view);
    });
    view.querySelector('#lowOnly').addEventListener('change', function (e) {
      filter.lowOnly = e.target.checked;
      view.querySelector('#itemsTable').innerHTML = tableHTML();
      bindTable(view);
    });
    bindTable(view);
  }

  function bindTable(view) {
    view.querySelectorAll('#itemsTable tbody tr[data-id]').forEach(function (tr) {
      var it = DB.getItem(tr.getAttribute('data-id'));
      if (!it) return;
      tr.querySelectorAll('[data-act]').forEach(function (b) {
        b.addEventListener('click', function () {
          var act = b.getAttribute('data-act');
          if (act === 'edit') openForm(it);
          if (act === 'in') openStockIn(it);
          if (act === 'log') openLog(it);
          if (act === 'del') {
            UI.confirm('حذف صنف', 'سيتم حذف «' + it.name + '» من قائمة الأصناف. الفواتير القديمة لا تتأثر.', 'حذف')
              .then(function (ok) {
                if (!ok) return;
                DB.deleteItem(it.id);
                UI.toast('تم حذف الصنف');
                render(view);
                if (global.App) App.refreshBadges();
              });
          }
        });
      });
    });
  }

  S.items = { render: render, openForm: openForm };
})(window);
