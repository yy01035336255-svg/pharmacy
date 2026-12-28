/* screens/suppliers.js — الموردون */
(function (global) {
  'use strict';
  var S = global.Screens = global.Screens || {};

  function openForm(sup) {
    sup = sup || {};
    var m = UI.openModal(
      '<div class="modal-head"><h2>' + (sup.id ? 'تعديل مورد' : 'إضافة مورد') + '</h2>' +
      '<button class="icon-btn" data-close aria-label="إغلاق">' + UI.icon('close') + '</button></div>' +
      '<form id="supForm">' +
      '<div class="field"><label>اسم المورد *</label><input name="name" required value="' + UI.esc(sup.name || '') + '"></div>' +
      '<div class="form-row"><div class="field"><label>الهاتف</label><input name="phone" value="' + UI.esc(sup.phone || '') + '"></div>' +
      '<div class="field"><label>العنوان</label><input name="address" value="' + UI.esc(sup.address || '') + '"></div></div>' +
      '<div class="field"><label>ملاحظات</label><input name="notes" value="' + UI.esc(sup.notes || '') + '"></div>' +
      '<div class="modal-foot"><button class="btn primary" type="submit">' + UI.icon('check') + 'حفظ</button>' +
      '<button class="btn" type="button" data-close>إلغاء</button></div></form>'
    );
    m.querySelector('#supForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target;
      var d = { name: f.elements.name.value, phone: f.elements.phone.value, address: f.elements.address.value, notes: f.elements.notes.value };
      if (!d.name.trim()) { UI.toast('اسم المورد مطلوب', 'err'); return; }
      if (sup.id) DB.updateSupplier(sup.id, d); else DB.addSupplier(d);
      UI.toast('تم الحفظ'); UI.closeModal(); render(document.getElementById('view'));
    });
  }

  function render(view) {
    var list = DB.suppliers();
    var body = list.length ? list.map(function (s) {
      var count = DB.items().filter(function (i) { return i.supplierId === s.id; }).length;
      var value = DB.items().filter(function (i) { return i.supplierId === s.id; })
        .reduce(function (a, i) { return a + DB.num(i.qty) * DB.num(i.cost); }, 0);
      return '<tr data-id="' + s.id + '"><td><strong>' + UI.esc(s.name) + '</strong>' +
        (s.notes ? '<div style="font-size:.76rem;color:#5c7480">' + UI.esc(s.notes) + '</div>' : '') + '</td>' +
        '<td class="mono">' + (s.phone ? UI.esc(s.phone) : '—') + '</td>' +
        '<td>' + (s.address ? UI.esc(s.address) : '—') + '</td>' +
        '<td class="num">' + count + '</td><td class="num">' + UI.cur(value) + '</td>' +
        '<td><div class="row-actions"><button data-edit title="تعديل">' + UI.icon('pencil') + '</button>' +
        '<button data-del title="حذف">' + UI.icon('trash') + '</button></div></td></tr>';
    }).join('') : UI.emptyRow(6, 'لا يوجد موردون بعد');

    view.innerHTML =
      '<div class="page-head"><div class="grow"><h1>الموردون</h1><p>بيانات الموردين وعدد الأصناف المرتبطة بكل مورد وقيمة مخزونها.</p></div>' +
      '<div class="head-actions"><button class="btn primary" id="addSup">' + UI.icon('plus') + 'إضافة مورد</button></div></div>' +
      '<div class="table-wrap"><table><thead><tr><th>المورد</th><th>الهاتف</th><th>العنوان</th><th>عدد الأصناف</th><th>قيمة المخزون</th><th></th></tr></thead>' +
      '<tbody>' + body + '</tbody></table></div>';

    view.querySelector('#addSup').addEventListener('click', function () { openForm(null); });
    view.querySelectorAll('tbody tr[data-id]').forEach(function (tr) {
      var sup = DB.suppliers().find(function (s) { return s.id === tr.getAttribute('data-id'); });
      if (!sup) return;
      tr.querySelector('[data-edit]').addEventListener('click', function () { openForm(sup); });
      tr.querySelector('[data-del]').addEventListener('click', function () {
        UI.confirm('حذف مورد', 'سيتم حذف «' + sup.name + '» وفك ارتباط أصنافه به (الأصناف لن تُحذف).', 'حذف')
          .then(function (ok) {
            if (!ok) return;
            DB.deleteSupplier(sup.id); UI.toast('تم حذف المورد'); render(view);
          });
      });
    });
  }

  S.suppliers = { render: render, openForm: openForm };
})(window);
