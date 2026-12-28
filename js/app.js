/* app.js — التوجيه، اللوحة الرئيسية، التهيئة */
(function (global) {
  'use strict';

  var ROUTES = {
    dashboard: function (v) { dashboard(v); },
    pos: function (v) { Screens.pos.render(v); },
    items: function (v) { Screens.items.render(v); },
    inventory: function (v) { Screens.inventory.render(v); },
    returns: function (v) { Screens.returns.render(v); },
    suppliers: function (v) { Screens.suppliers.render(v); },
    reports: function (v) { Screens.reports.render(v); },
    excel: function (v) { Screens.excel.render(v); },
    cameras: function (v) { Screens.cameras.render(v); }
  };

  function currentRoute() {
    var h = (location.hash || '').replace(/^#\/?/, '');
    return ROUTES[h] ? h : 'dashboard';
  }

  function navigate() {
    var route = currentRoute();
    var view = document.getElementById('view');
    if (Screens.cameras && Screens.cameras.stop && route !== 'cameras') Screens.cameras.stop();
    ROUTES[route](view);
    document.querySelectorAll('.sidebar a').forEach(function (a) {
      a.classList.toggle('active', a.getAttribute('data-nav') === route);
    });
    document.getElementById('sidebar').classList.remove('open');
    view.scrollTop = 0;
    window.scrollTo(0, 0);
    refreshBadges();
  }

  function refreshBadges() {
    var a = DB.alerts();
    var b = document.getElementById('navAlerts');
    if (!b) return;
    if (a.total > 0) { b.hidden = false; b.textContent = a.total; }
    else { b.hidden = true; }
    var sub = document.getElementById('brandSub');
    if (sub) sub.textContent = 'الأصناف: ' + DB.items().length + ' · الفواتير: ' + DB.sales().length;
  }

  function quick(icon, label, href, note) {
    return '<a class="card" href="' + href + '" style="display:flex;gap:12px;align-items:center;padding:14px">' +
      '<span style="width:38px;height:38px;border-radius:11px;background:#e6f4f1;color:#0b5f59;display:flex;align-items:center;justify-content:center">' +
      UI.icon(icon) + '</span><span><strong style="display:block;font-size:.92rem">' + label + '</strong>' +
      '<span style="font-size:.76rem;color:#5c7480">' + note + '</span></span></a>';
  }

  function dashboard(view) {
    var t = DB.todayISO();
    var today = DB.summary(t, t);
    var a = DB.alerts();
    var sales = DB.sales().slice(0, 8);
    var top = DB.topItems(t.slice(0, 8) + '01', t, 5);

    var salesRows = sales.length ? sales.map(function (s) {
      return '<tr><td class="mono">' + UI.esc(s.no) + '</td><td>' + UI.dateFmt(s.at) + '</td>' +
        '<td class="num">' + UI.money(s.total) + '</td><td>' + (s.method === 'credit' ? 'آجل' : 'نقدي') + '</td></tr>';
    }).join('') : UI.emptyRow(4, 'لا فواتير بعد — ابدأ من الكاشير');

    var topRows = top.length ? top.map(function (x) {
      return '<tr><td>' + UI.esc(x.name) + '</td><td class="num">' + UI.qty(x.qty) + '</td><td class="num">' + UI.money(x.revenue) + '</td></tr>';
    }).join('') : UI.emptyRow(3, 'لا مبيعات هذا الشهر');

    view.innerHTML =
      '<div class="page-head"><div class="grow"><h1>الرئيسية</h1>' +
      '<p>ملخص اليوم وحالة المخزون. كل البيانات محفوظة على هذا الجهاز.</p></div>' +
      '<div class="head-actions"><a class="btn primary" href="#/pos">' + UI.icon('cart') + 'فتح الكاشير</a>' +
      '<a class="btn" href="#/items">' + UI.icon('plus') + 'إضافة صنف</a></div></div>' +
      '<div class="grid k4" style="margin-bottom:16px">' +
      '<div class="card kpi"><div class="label">' + UI.icon('cart') + 'مبيعات اليوم</div><div class="value">' + UI.cur(today.gross) + '</div><div class="sub">' + today.count + ' فاتورة</div></div>' +
      '<div class="card kpi ok"><div class="label">' + UI.icon('chart') + 'ربح اليوم</div><div class="value">' + UI.cur(today.profit) + '</div><div class="sub">بعد التكلفة والمرتجعات</div></div>' +
      '<div class="card kpi warn"><div class="label">' + UI.icon('alert') + 'تحت الحد الأدنى</div><div class="value">' + a.low.length + '</div><div class="sub"><a href="#/inventory">مراجعة</a></div></div>' +
      '<div class="card kpi alert"><div class="label">' + UI.icon('alert') + 'قرب الانتهاء</div><div class="value">' + (a.expiring.length + a.expired.length) + '</div><div class="sub"><a href="#/inventory">مراجعة</a></div></div>' +
      '</div>' +
      '<div class="grid k4" style="margin-bottom:16px">' +
      quick('cart', 'كاشير جديد', '#/pos', 'بحث بالباركود والاسم') +
      quick('box', 'الأصناف', '#/items', 'عدد الأصناف: ' + DB.items().length) +
      quick('file', 'استيراد إكسل', '#/excel', 'من ملف الصيدلية القديم') +
      quick('camera', 'الكاميرات', '#/cameras', 'كشف الحركة من المتصفح') +
      '</div>' +
      '<div class="grid k2">' +
      '<div class="card"><h3>آخر الفواتير</h3><div class="table-wrap" style="border:none"><table><thead><tr><th>الفاتورة</th><th>التاريخ</th><th>الإجمالي</th><th>الدفع</th></tr></thead><tbody>' + salesRows + '</tbody></table></div></div>' +
      '<div class="card"><h3>الأكثر مبيعًا هذا الشهر</h3><div class="table-wrap" style="border:none"><table><thead><tr><th>الصنف</th><th>الكمية</th><th>الإيراد</th></tr></thead><tbody>' + topRows + '</tbody></table></div></div>' +
      '</div>' +
      (DB.items().length === 0 ? '<div class="note" style="margin-top:16px">النظام فارغ. ابدأ بـ «إضافة صنف» أو استورد ملف إكسل من شاشة إكسل، ثم جرّب بيعًا من الكاشير.</div>' : '');

    refreshBadges();
  }

  function tick() {
    var el = document.getElementById('clock');
    if (!el) return;
    var d = new Date();
    el.textContent = d.toLocaleDateString('ar-EG', { weekday: 'long', day: '2-digit', month: '2-digit' }) + ' — ' +
      String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function init() {
    document.getElementById('menuBtn').addEventListener('click', function () {
      document.getElementById('sidebar').classList.toggle('open');
    });
    document.getElementById('lockBtn').addEventListener('click', function () {
      UI.downloadBlob(new Blob([DB.exportJSON()], { type: 'application/json' }), 'pharmacy-backup-' + DB.todayISO() + '.json');
      UI.toast('تم تنزيل نسخة احتياطية');
    });
    document.getElementById('modalWrap').addEventListener('click', function (e) {
      if (e.target.id === 'modalWrap') UI.closeModal();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') UI.closeModal();
    });
    window.addEventListener('hashchange', navigate);
    tick();
    setInterval(tick, 30000);
    navigate();
  }

  global.App = { refreshBadges: refreshBadges, navigate: navigate };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
