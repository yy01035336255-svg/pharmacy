/* screens/excel.js — استيراد وتصدير إكسل (xlsx) */
(function (global) {
  'use strict';
  var S = global.Screens = global.Screens || {};

  var MAP = {
    name: ['الصنف', 'اسم الصنف', 'الاسم', 'name', 'item', 'item name'],
    barcode: ['الباركود', 'باركود', 'الكود', 'barcode', 'code'],
    category: ['التصنيف', 'القسم', 'category', 'group'],
    activeIngredient: ['المادة الفعالة', 'المادة', 'active', 'active ingredient'],
    unit: ['الوحدة', 'unit'],
    cost: ['سعر الشراء', 'الشراء', 'التكلفة', 'cost', 'purchase price'],
    price: ['سعر البيع', 'البيع', 'السعر', 'price', 'sale price'],
    qty: ['الكمية', 'الكمية الحالية', 'الرصيد', 'qty', 'quantity', 'stock'],
    minQty: ['الحد الأدنى', 'حد الطلب', 'min', 'min qty', 'minimum'],
    expiry: ['تاريخ الانتهاء', 'الانتهاء', 'expiry', 'exp', 'expiry date'],
    supplier: ['المورد', 'supplier', 'vendor']
  };

  function norm(s) { return String(s == null ? '' : s).trim().toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/\s+/g, ' '); }

  function mapHeaders(headers) {
    var out = {};
    headers.forEach(function (h, idx) {
      var n = norm(h);
      Object.keys(MAP).forEach(function (key) {
        if (out[key] != null) return;
        if (MAP[key].some(function (alias) { return norm(alias) === n; })) out[key] = idx;
      });
    });
    return out;
  }

  function toDate(v) {
    if (v == null || v === '') return '';
    if (v instanceof Date && !isNaN(v)) {
      return v.getFullYear() + '-' + String(v.getMonth() + 1).padStart(2, '0') + '-' + String(v.getDate()).padStart(2, '0');
    }
    if (typeof v === 'number' && XLSX.SSF && XLSX.SSF.parse_date_code) {
      var d = XLSX.SSF.parse_date_code(v);
      if (d) return d.y + '-' + String(d.m).padStart(2, '0') + '-' + String(d.d).padStart(2, '0');
    }
    var s = String(v).trim();
    var m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
    if (m) {
      var y = +m[3] < 100 ? 2000 + +m[3] : +m[3];
      return y + '-' + String(+m[2]).padStart(2, '0') + '-' + String(+m[1]).padStart(2, '0');
    }
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    return '';
  }

  function itemsToRows() {
    return DB.items().map(function (i) {
      var sup = DB.suppliers().find(function (s) { return s.id === i.supplierId; });
      return {
        'الصنف': i.name, 'الباركود': i.barcode, 'التصنيف': i.category, 'المادة الفعالة': i.activeIngredient,
        'الوحدة': i.unit, 'سعر الشراء': i.cost, 'سعر البيع': i.price, 'الكمية': i.qty,
        'الحد الأدنى': i.minQty, 'تاريخ الانتهاء': i.expiry, 'المورد': sup ? sup.name : ''
      };
    });
  }

  function sheet(rows, name) {
    var ws = XLSX.utils.json_to_sheet(rows);
    ws['!cols'] = [{ wch: 32 }, { wch: 16 }, { wch: 16 }, { wch: 18 }, { wch: 8 }, { wch: 12 }, { wch: 12 }, { wch: 10 }, { wch: 12 }, { wch: 14 }, { wch: 18 }];
    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, name || 'Sheet1');
    return wb;
  }

  function exportItems() {
    var rows = itemsToRows();
    if (!rows.length) { UI.toast('لا توجد أصناف لتصديرها', 'err'); return; }
    XLSX.writeFile(sheet(rows, 'الأصناف'), 'pharmacy-items-' + DB.todayISO() + '.xlsx');
    UI.toast('تم تصدير عدد ' + rows.length + ' من الأصناف إلى إكسل');
  }

  function exportSales() {
    var rows = [];
    DB.sales().forEach(function (x) {
      x.lines.forEach(function (l) {
        rows.push({
          'الفاتورة': x.no, 'التاريخ': UI.dateFmt(x.at), 'الصنف': l.name, 'الباركود': l.barcode || '',
          'الكمية': l.qty, 'سعر البيع': l.price, 'الإجمالي': DB.round2(l.qty * l.price),
          'التكلفة': DB.round2(l.qty * l.cost), 'طريقة الدفع': x.method === 'credit' ? 'آجل' : 'نقدي', 'العميل': x.customer || ''
        });
      });
    });
    if (!rows.length) { UI.toast('لا توجد مبيعات لتصديرها', 'err'); return; }
    XLSX.writeFile(sheet(rows, 'المبيعات'), 'pharmacy-sales-' + DB.todayISO() + '.xlsx');
    UI.toast('تم تصدير ' + rows.length + ' سطر مبيعات');
  }

  function exportMovements() {
    var rows = DB.state.movements.map(function (m) {
      var it = DB.getItem(m.itemId);
      return {
        'التاريخ': UI.dateFmt(m.at), 'الصنف': it ? it.name : '—', 'النوع': ({ in: 'إضافة', out: 'بيع', return: 'مرتجع', adjust: 'تعديل' })[m.type] || m.type,
        'الكمية': m.qty, 'ملاحظة': m.note || '', 'مرجع': m.ref || ''
      };
    });
    if (!rows.length) { UI.toast('لا توجد حركات مخزون', 'err'); return; }
    XLSX.writeFile(sheet(rows, 'حركة المخزون'), 'pharmacy-stock-' + DB.todayISO() + '.xlsx');
    UI.toast('تم تصدير حركة المخزون');
  }

  function template() {
    var rows = [{
      'الصنف': 'باراسيتامول ٥٠٠ مجم', 'الباركود': '6221001001001', 'التصنيف': 'مسكن',
      'المادة الفعالة': 'Paracetamol', 'الوحدة': 'شريط', 'سعر الشراء': 8, 'سعر البيع': 12,
      'الكمية': 40, 'الحد الأدنى': 10, 'تاريخ الانتهاء': '2027-06-30', 'المورد': 'شركة النيل'
    }];
    XLSX.writeFile(sheet(rows, 'قالب'), 'pharmacy-template.xlsx');
    UI.toast('تم تنزيل القالب');
  }

  function parseFile(file, cb) {
    var reader = new FileReader();
    reader.onload = function (e) {
      try {
        var wb = XLSX.read(e.target.result, { type: 'array', cellDates: true });
        var ws = wb.Sheets[wb.SheetNames[0]];
        var json = XLSX.utils.sheet_to_json(ws, { defval: '', raw: true });
        cb(null, json);
      } catch (err) { cb(err); }
    };
    reader.onerror = function () { cb(new Error('تعذر قراءة الملف')); };
    reader.readAsArrayBuffer(file);
  }

  function importRows(json, mode) {
    if (!json.length) return { added: 0, updated: 0, skipped: 0 };
    var headers = Object.keys(json[0]);
    var map = mapHeaders(headers);
    if (map.name == null) throw new Error('لم أجد عمود «الصنف» أو «الاسم» في الملف');
    var added = 0, updated = 0, skipped = 0;
    json.forEach(function (row) {
      function val(key) { return map[key] == null ? '' : row[headers[map[key]]]; }
      var name = String(val('name') || '').trim();
      if (!name) { skipped++; return; }
      var data = {
        name: name,
        barcode: String(val('barcode') || '').trim(),
        category: String(val('category') || '').trim(),
        activeIngredient: String(val('activeIngredient') || '').trim(),
        unit: String(val('unit') || 'علبة').trim(),
        cost: DB.num(val('cost')),
        price: DB.num(val('price')),
        qty: DB.num(val('qty')),
        minQty: DB.num(val('minQty')),
        expiry: toDate(val('expiry'))
      };
      var supName = String(val('supplier') || '').trim();
      if (supName) {
        var sup = DB.suppliers().find(function (s) { return norm(s.name) === norm(supName); });
        data.supplierId = sup ? sup.id : DB.addSupplier({ name: supName }).id;
      }
      var existing = null;
      if (data.barcode) existing = DB.findByBarcode(data.barcode);
      if (!existing) {
        existing = DB.items().find(function (i) { return norm(i.name) === norm(name); });
      }
      if (existing && mode === 'update') {
        DB.updateItem(existing.id, data);
        updated++;
      } else if (existing) {
        skipped++;
      } else {
        DB.addItem(data);
        added++;
      }
    });
    return { added: added, updated: updated, skipped: skipped };
  }

  function render(view) {
    view.innerHTML =
      '<div class="page-head"><div class="grow"><h1>إكسل</h1>' +
      '<p>الصيدليات بتشتغل بملفات إكسل: استورد قائمة الأصناف من ملف، أو صدّر كل البيانات بصيغة xlsx.</p></div>' +
      '<div class="head-actions"><button class="btn" id="tpl">' + UI.icon('file') + 'تحميل قالب فارغ</button></div></div>' +
      '<div class="grid k2">' +
      '<div class="card"><h3>تصدير</h3>' +
      '<p style="color:#5c7480;font-size:.87rem;margin-top:0">ملفات xlsx تُفتح في Excel وGoogle Sheets وWPS.</p>' +
      '<div class="split"><button class="btn primary" id="exItems">' + UI.icon('download') + 'الأصناف (' + DB.items().length + ')</button>' +
      '<button class="btn" id="exSales">' + UI.icon('download') + 'المبيعات (' + DB.sales().length + ')</button>' +
      '<button class="btn" id="exMoves">' + UI.icon('download') + 'حركة المخزون (' + DB.state.movements.length + ')</button></div>' +
      '<div class="note" style="margin-top:14px;margin-bottom:0">الأعمدة: الصنف، الباركود، التصنيف، المادة الفعالة، الوحدة، سعر الشراء، سعر البيع، الكمية، الحد الأدنى، تاريخ الانتهاء، المورد.</div>' +
      '</div>' +
      '<div class="card"><h3>استيراد أصناف</h3>' +
      '<div class="field"><label>ملف إكسل أو CSV</label>' + '<input type="file" id="file" class="file-input" accept=".xlsx,.xls,.csv">' + '<span class="hint" id="fileName">لم يتم اختيار ملف بعد</span></div>' +
      '<div class="field"><label>عند وجود صنف بنفس الباركود أو الاسم</label>' +
      '<select id="mode"><option value="update">تحديث بياناته بالملف</option><option value="skip">تجاهله وإضافة الجديد فقط</option></select></div>' +
      '<div class="note warn" style="margin-bottom:0">الاستيراد لا يحذف أي صنف موجود. الصفوف بدون اسم صنف يتم تجاهلها.</div>' +
      '<div id="impResult" style="margin-top:12px"></div>' +
      '</div></div>' +
      '<div class="card" style="margin-top:16px"><h3>نسخة احتياطية كاملة (JSON)</h3>' +
      '<div class="split"><button class="btn" id="bkExport">' + UI.icon('download') + 'تنزيل نسخة</button>' +
      '<label class="btn" style="cursor:pointer">' + UI.icon('upload') + 'استعادة نسخة<input type="file" id="bkFile" accept=".json" hidden></label>' +
      '<span style="font-size:.82rem;color:#5c7480">تشمل الأصناف والمبيعات والمرتجعات والحركات وإعدادات التنبيه.</span></div></div>';

    view.querySelector('#tpl').addEventListener('click', template);
    view.querySelector('#exItems').addEventListener('click', exportItems);
    view.querySelector('#exSales').addEventListener('click', exportSales);
    view.querySelector('#exMoves').addEventListener('click', exportMovements);

    view.querySelector('#file').addEventListener('change', function (e) {
      var f = e.target.files[0];
      if (!f) return;
      var fnEl = view.querySelector('#fileName');
      if (fnEl) fnEl.textContent = 'الملف: ' + f.name;
      parseFile(f, function (err, json) {
        var box = view.querySelector('#impResult');
        if (err) { box.innerHTML = '<div class="note danger">' + UI.esc(err.message) + '</div>'; return; }
        if (!json.length) { box.innerHTML = '<div class="note danger">الملف لا يحتوي صفوفًا</div>'; return; }
        var map = mapHeaders(Object.keys(json[0]));
        if (map.name == null) {
          box.innerHTML = '<div class="note danger">لم أجد عمود «الصنف» أو «الاسم». الأعمدة الموجودة: ' +
            UI.esc(Object.keys(json[0]).join(' | ')) + '</div>';
          return;
        }
        var mode = view.querySelector('#mode').value;
        var res = importRows(json, mode);
        box.innerHTML = '<div class="note">تمت القراءة: ' + json.length + ' صف — جديد: ' + res.added +
          '، محدَّث: ' + res.updated + '، متجاهَل: ' + res.skipped + '</div>';
        UI.toast('تم استيراد عدد ' + (res.added + res.updated) + ' من الأصناف');
        if (global.App) App.refreshBadges();
      });
    });

    view.querySelector('#bkExport').addEventListener('click', function () {
      UI.downloadBlob(new Blob([DB.exportJSON()], { type: 'application/json' }), 'pharmacy-backup-' + DB.todayISO() + '.json');
      UI.toast('تم تنزيل النسخة');
    });
    view.querySelector('#bkFile').addEventListener('change', function (e) {
      var f = e.target.files[0];
      if (!f) return;
      var r = new FileReader();
      r.onload = function (ev) {
        try {
          DB.importJSON(ev.target.result);
          UI.toast('تمت استعادة النسخة');
          render(view);
          if (global.App) App.refreshBadges();
        } catch (err) { UI.toast('ملف غير صالح: ' + err.message, 'err'); }
      };
      r.readAsText(f);
    });
  }

  S.excel = { render: render, exportItems: exportItems, exportSales: exportSales, importRows: importRows, itemsToRows: itemsToRows };
})(window);
