/* store.js — طبقة البيانات: كل شيء محفوظ محليًا في هذا المتصفح (localStorage).
   لا يتصل بأي جدول أو مشروع خارجي. */
(function (global) {
  'use strict';

  var KEY = 'pharmacy.v1';

  var defaults = {
    items: [],
    suppliers: [],
    sales: [],
    returns: [],
    movements: [],
    cameraEvents: [],
    seq: { sale: 0, ret: 0 },
    settings: {
      pharmacyName: 'صيدلية مستر يوسف',
      phone: '',
      address: '',
      currency: 'ج.م',
      expiryWarnDays: 90,
      lowStockOnly: true
    }
  };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  var state = load();

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return clone(defaults);
      var parsed = JSON.parse(raw);
      var s = clone(defaults);
      Object.keys(parsed || {}).forEach(function (k) {
        if (k === 'settings') { s.settings = Object.assign(s.settings, parsed.settings || {}); }
        else if (k === 'seq') { s.seq = Object.assign(s.seq, parsed.seq || {}); }
        else if (Array.isArray(parsed[k])) { s[k] = parsed[k]; }
      });
      return s;
    } catch (e) {
      console.error('تعذر قراءة البيانات المحفوظة', e);
      return clone(defaults);
    }
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      console.error('تعذر الحفظ', e);
      if (global.UI) UI.toast('تعذر الحفظ: مساحة التخزين ممتلئة', 'err');
    }
  }

  function uid(prefix) {
    return (prefix || 'id') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }

  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
  function round2(v) { return Math.round((num(v) + Number.EPSILON) * 100) / 100; }

  function todayISO() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function dayKey(iso) { return (iso || '').slice(0, 10); }

  function daysUntil(dateStr) {
    if (!dateStr) return null;
    var d = new Date(dateStr + 'T00:00:00');
    if (isNaN(d)) return null;
    var t = new Date(todayISO() + 'T00:00:00');
    return Math.round((d - t) / 86400000);
  }

  /* ---------- الأصناف ---------- */
  function items() { return state.items; }

  function getItem(id) { return state.items.find(function (i) { return i.id === id; }) || null; }

  function findByBarcode(code) {
    var c = String(code || '').trim();
    if (!c) return null;
    return state.items.find(function (i) { return String(i.barcode || '').trim() === c; }) || null;
  }

  function searchItems(q, limit) {
    var s = String(q || '').trim().toLowerCase();
    var list = state.items.slice();
    if (s) {
      list = list.filter(function (i) {
        return (i.name || '').toLowerCase().indexOf(s) > -1 ||
          String(i.barcode || '').toLowerCase().indexOf(s) > -1 ||
          (i.category || '').toLowerCase().indexOf(s) > -1 ||
          (i.activeIngredient || '').toLowerCase().indexOf(s) > -1;
      });
    }
    list.sort(function (a, b) { return (a.name || '').localeCompare(b.name || '', 'ar'); });
    return limit ? list.slice(0, limit) : list;
  }

  function addItem(data) {
    var it = normalizeItem(data);
    it.id = uid('it');
    it.createdAt = new Date().toISOString();
    it.updatedAt = it.createdAt;
    state.items.push(it);
    if (it.qty > 0) {
      state.movements.push({
        id: uid('mv'), at: it.createdAt, itemId: it.id, type: 'in',
        qty: it.qty, note: 'رصيد افتتاحي', ref: ''
      });
    }
    save();
    return it;
  }

  function updateItem(id, data) {
    var it = getItem(id);
    if (!it) return null;
    var before = it.qty;
    var next = normalizeItem(Object.assign({}, it, data));
    next.id = it.id;
    next.createdAt = it.createdAt;
    next.updatedAt = new Date().toISOString();
    Object.keys(next).forEach(function (k) { it[k] = next[k]; });
    if (num(before) !== num(it.qty)) {
      state.movements.push({
        id: uid('mv'), at: it.updatedAt, itemId: it.id, type: 'adjust',
        qty: round2(num(it.qty) - num(before)), note: 'تعديل يدوي من شاشة الأصناف', ref: ''
      });
    }
    save();
    return it;
  }

  function normalizeItem(d) {
    return {
      id: d.id || '',
      name: String(d.name || '').trim(),
      barcode: String(d.barcode || '').trim(),
      category: String(d.category || '').trim(),
      activeIngredient: String(d.activeIngredient || '').trim(),
      unit: String(d.unit || 'علبة').trim(),
      cost: round2(d.cost),
      price: round2(d.price),
      qty: round2(d.qty),
      minQty: round2(d.minQty),
      expiry: String(d.expiry || '').slice(0, 10),
      supplierId: d.supplierId || '',
      notes: String(d.notes || '').trim(),
      createdAt: d.createdAt || '',
      updatedAt: d.updatedAt || ''
    };
  }

  function deleteItem(id) {
    var idx = state.items.findIndex(function (i) { return i.id === id; });
    if (idx < 0) return false;
    state.items.splice(idx, 1);
    save();
    return true;
  }

  /* ---------- الموردون ---------- */
  function suppliers() { return state.suppliers; }

  function addSupplier(d) {
    var s = {
      id: uid('sup'), name: String(d.name || '').trim(), phone: String(d.phone || '').trim(),
      address: String(d.address || '').trim(), notes: String(d.notes || '').trim(),
      createdAt: new Date().toISOString()
    };
    state.suppliers.push(s);
    save();
    return s;
  }

  function updateSupplier(id, d) {
    var s = state.suppliers.find(function (x) { return x.id === id; });
    if (!s) return null;
    Object.assign(s, {
      name: String(d.name || s.name).trim(), phone: String(d.phone || '').trim(),
      address: String(d.address || '').trim(), notes: String(d.notes || '').trim()
    });
    save();
    return s;
  }

  function deleteSupplier(id) {
    state.suppliers = state.suppliers.filter(function (s) { return s.id !== id; });
    state.items.forEach(function (i) { if (i.supplierId === id) i.supplierId = ''; });
    save();
  }

  /* ---------- المخزون ---------- */
  function stockIn(itemId, qty, note, unitCost) {
    var it = getItem(itemId);
    if (!it) return null;
    var q = num(qty);
    if (q <= 0) return null;
    it.qty = round2(num(it.qty) + q);
    if (unitCost != null && num(unitCost) > 0) it.cost = round2(unitCost);
    it.updatedAt = new Date().toISOString();
    state.movements.push({
      id: uid('mv'), at: it.updatedAt, itemId: it.id, type: 'in', qty: q,
      note: note || 'توريد', ref: ''
    });
    save();
    return it;
  }

  function movementsFor(itemId) {
    return state.movements.filter(function (m) { return m.itemId === itemId; })
      .sort(function (a, b) { return (b.at || '').localeCompare(a.at || ''); });
  }

  function alerts() {
    var warnDays = num(state.settings.expiryWarnDays) || 90;
    var low = [], expiring = [], expired = [];
    state.items.forEach(function (i) {
      if (num(i.minQty) > 0 && num(i.qty) <= num(i.minQty)) low.push(i);
      var d = daysUntil(i.expiry);
      if (d !== null) {
        if (d < 0) expired.push(i);
        else if (d <= warnDays) expiring.push(i);
      }
    });
    low.sort(function (a, b) { return num(a.qty) - num(b.qty); });
    expiring.sort(function (a, b) { return daysUntil(a.expiry) - daysUntil(b.expiry); });
    expired.sort(function (a, b) { return daysUntil(a.expiry) - daysUntil(b.expiry); });
    return { low: low, expiring: expiring, expired: expired, total: low.length + expiring.length + expired.length };
  }

  /* ---------- البيع ---------- */
  function createSale(lines, opts) {
    opts = opts || {};
    var clean = [];
    var problems = [];
    (lines || []).forEach(function (l) {
      var it = getItem(l.itemId);
      if (!it) { problems.push('صنف غير موجود'); return; }
      var q = num(l.qty);
      if (q <= 0) return;
      if (q > num(it.qty)) {
        problems.push('الكمية المطلوبة من «' + it.name + '» أكبر من المتاح (' + num(it.qty) + ')');
        return;
      }
      clean.push({
        itemId: it.id, name: it.name, barcode: it.barcode, unit: it.unit,
        qty: round2(q), price: round2(l.price != null ? l.price : it.price), cost: round2(it.cost)
      });
    });
    if (problems.length) return { ok: false, errors: problems };
    if (!clean.length) return { ok: false, errors: ['السلة فارغة'] };

    var subtotal = clean.reduce(function (s, l) { return s + l.qty * l.price; }, 0);
    var discount = Math.min(round2(opts.discount), round2(subtotal));
    var total = round2(subtotal - discount);
    var at = new Date().toISOString();
    state.seq.sale = num(state.seq.sale) + 1;
    var sale = {
      id: uid('sale'),
      no: 'INV-' + String(state.seq.sale).padStart(4, '0'),
      at: at,
      lines: clean,
      subtotal: round2(subtotal),
      discount: round2(discount),
      total: total,
      cost: round2(clean.reduce(function (s, l) { return s + l.qty * l.cost; }, 0)),
      method: opts.method === 'credit' ? 'credit' : 'cash',
      customer: String(opts.customer || '').trim(),
      returned: 0
    };
    clean.forEach(function (l) {
      var it = getItem(l.itemId);
      it.qty = round2(num(it.qty) - l.qty);
      it.updatedAt = at;
      state.movements.push({
        id: uid('mv'), at: at, itemId: l.itemId, type: 'out', qty: -l.qty,
        note: 'بيع', ref: sale.no
      });
    });
    state.sales.push(sale);
    save();
    return { ok: true, sale: sale };
  }

  function sales() { return state.sales.slice().sort(function (a, b) { return (b.at || '').localeCompare(a.at || ''); }); }

  function getSale(id) { return state.sales.find(function (s) { return s.id === id; }) || null; }

  /* ---------- المرتجعات ---------- */
  function createReturn(saleId, lines, reason) {
    var sale = getSale(saleId);
    if (!sale) return { ok: false, errors: ['الفاتورة غير موجودة'] };
    var clean = [];
    (lines || []).forEach(function (l) {
      var sl = sale.lines.find(function (x) { return x.itemId === l.itemId; });
      var q = num(l.qty);
      if (!sl || q <= 0) return;
      var already = returnedQty(sale, sl.itemId);
      if (already + q > sl.qty) { q = sl.qty - already; }
      if (q <= 0) return;
      clean.push({ itemId: sl.itemId, name: sl.name, qty: round2(q), price: sl.price });
    });
    if (!clean.length) return { ok: false, errors: ['لا توجد كميات صالحة للإرجاع'] };

    var at = new Date().toISOString();
    state.seq.ret = num(state.seq.ret) + 1;
    var ret = {
      id: uid('ret'), no: 'RET-' + String(state.seq.ret).padStart(4, '0'),
      at: at, saleId: sale.id, saleNo: sale.no, lines: clean,
      total: round2(clean.reduce(function (s, l) { return s + l.qty * l.price; }, 0)),
      reason: String(reason || '').trim()
    };
    clean.forEach(function (l) {
      var it = getItem(l.itemId);
      if (!it) return;
      it.qty = round2(num(it.qty) + l.qty);
      it.updatedAt = at;
      state.movements.push({
        id: uid('mv'), at: at, itemId: l.itemId, type: 'return', qty: l.qty,
        note: 'مرتجع', ref: ret.no
      });
    });
    sale.returned = round2(num(sale.returned) + ret.total);
    state.returns.push(ret);
    save();
    return { ok: true, ret: ret };
  }

  function returnedQty(sale, itemId) {
    return state.returns.filter(function (r) { return r.saleId === sale.id; })
      .reduce(function (s, r) {
        return s + r.lines.filter(function (l) { return l.itemId === itemId; })
          .reduce(function (a, l) { return a + num(l.qty); }, 0);
      }, 0);
  }

  function returns() { return state.returns.slice().sort(function (a, b) { return (b.at || '').localeCompare(a.at || ''); }); }

  /* ---------- التقارير ---------- */
  function rangeSales(fromISO, toISO) {
    return state.sales.filter(function (s) {
      var d = dayKey(s.at);
      return (!fromISO || d >= fromISO) && (!toISO || d <= toISO);
    });
  }

  function summary(fromISO, toISO) {
    var list = rangeSales(fromISO, toISO);
    var rets = state.returns.filter(function (r) {
      var d = dayKey(r.at);
      return (!fromISO || d >= fromISO) && (!toISO || d <= toISO);
    });
    var gross = list.reduce(function (s, x) { return s + num(x.total); }, 0);
    var cost = list.reduce(function (s, x) { return s + num(x.cost); }, 0);
    var returned = rets.reduce(function (s, x) { return s + num(x.total); }, 0);
    return {
      count: list.length,
      gross: round2(gross),
      cost: round2(cost),
      returned: round2(returned),
      profit: round2(gross - cost - returned),
      avg: list.length ? round2(gross / list.length) : 0,
      items: list.reduce(function (s, x) {
        return s + x.lines.reduce(function (a, l) { return a + num(l.qty); }, 0);
      }, 0)
    };
  }

  function topItems(fromISO, toISO, limit) {
    var map = {};
    rangeSales(fromISO, toISO).forEach(function (s) {
      s.lines.forEach(function (l) {
        var k = l.itemId;
        if (!map[k]) map[k] = { itemId: k, name: l.name, qty: 0, revenue: 0, profit: 0 };
        map[k].qty += num(l.qty);
        map[k].revenue += num(l.qty) * num(l.price);
        map[k].profit += num(l.qty) * (num(l.price) - num(l.cost));
      });
    });
    return Object.keys(map).map(function (k) { return map[k]; })
      .sort(function (a, b) { return b.qty - a.qty; })
      .slice(0, limit || 10);
  }

  function dailySeries(days) {
    var out = [];
    for (var i = days - 1; i >= 0; i--) {
      var d = new Date();
      d.setDate(d.getDate() - i);
      var key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      var total = state.sales.filter(function (s) { return dayKey(s.at) === key; })
        .reduce(function (s, x) { return s + num(x.total); }, 0);
      out.push({ day: key, total: round2(total) });
    }
    return out;
  }

  /* ---------- كاميرات ---------- */
  function addCameraEvent(ev) {
    state.cameraEvents.push({
      id: uid('cam'), at: new Date().toISOString(),
      level: num(ev.level), note: String(ev.note || 'حركة'), source: ev.source || 'webcam'
    });
    if (state.cameraEvents.length > 500) state.cameraEvents = state.cameraEvents.slice(-500);
    save();
  }

  function cameraEvents() { return state.cameraEvents.slice().reverse(); }

  /* ---------- نسخة احتياطية ---------- */
  function exportJSON() { return JSON.stringify(state, null, 2); }

  function importJSON(text) {
    var parsed = JSON.parse(text);
    if (!parsed || !Array.isArray(parsed.items)) throw new Error('ملف النسخة غير صالح');
    state = Object.assign(clone(defaults), parsed);
    save();
  }

  global.DB = {
    get state() { return state; },
    save: save, uid: uid, num: num, round2: round2,
    todayISO: todayISO, dayKey: dayKey, daysUntil: daysUntil,
    items: items, getItem: getItem, findByBarcode: findByBarcode, searchItems: searchItems,
    addItem: addItem, updateItem: updateItem, deleteItem: deleteItem,
    suppliers: suppliers, addSupplier: addSupplier, updateSupplier: updateSupplier, deleteSupplier: deleteSupplier,
    stockIn: stockIn, movementsFor: movementsFor, alerts: alerts,
    createSale: createSale, sales: sales, getSale: getSale,
    createReturn: createReturn, returns: returns, returnedQty: returnedQty,
    summary: summary, topItems: topItems, dailySeries: dailySeries, rangeSales: rangeSales,
    addCameraEvent: addCameraEvent, cameraEvents: cameraEvents,
    exportJSON: exportJSON, importJSON: importJSON,
    settings: function () { return state.settings; }
  };
})(window);
