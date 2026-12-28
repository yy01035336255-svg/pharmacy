/* ui.js — أدوات واجهة مشتركة */
(function (global) {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function money(v) {
    var n = DB.num(v);
    return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function cur(v) { return money(v) + ' ' + (DB.settings().currency || 'ج.م'); }

  function qty(v) {
    var n = DB.num(v);
    return (Math.round(n * 100) / 100).toLocaleString('en-US');
  }

  function dateFmt(iso) {
    if (!iso) return '—';
    var d = new Date(iso.length <= 10 ? iso + 'T00:00:00' : iso);
    if (isNaN(d)) return '—';
    var dd = String(d.getDate()).padStart(2, '0');
    var mm = String(d.getMonth() + 1).padStart(2, '0');
    var hh = String(d.getHours()).padStart(2, '0');
    var mi = String(d.getMinutes()).padStart(2, '0');
    return dd + '/' + mm + '/' + d.getFullYear() + (iso.length > 10 ? ' - ' + hh + ':' + mi : '');
  }

  function icon(name, cls) {
    return '<svg class="' + (cls || '') + '"><use href="#i-' + name + '"/></svg>';
  }

  function toast(msg, kind) {
    var box = document.getElementById('toasts');
    var el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    el.innerHTML = icon(kind === 'err' ? 'alert' : 'check') + '<span>' + esc(msg) + '</span>';
    box.appendChild(el);
    setTimeout(function () { el.remove(); }, 3800);
  }

  function openModal(html, opts) {
    opts = opts || {};
    var wrap = document.getElementById('modalWrap');
    var modal = document.getElementById('modal');
    modal.className = 'modal' + (opts.wide ? ' wide' : '');
    modal.innerHTML = html;
    wrap.hidden = false;
    var first = modal.querySelector('input,select,textarea');
    if (first) setTimeout(function () { first.focus(); }, 40);
    modal.querySelectorAll('[data-close]').forEach(function (b) {
      b.addEventListener('click', closeModal);
    });
    return modal;
  }

  function closeModal() {
    document.getElementById('modalWrap').hidden = true;
    document.getElementById('modal').innerHTML = '';
  }

  function confirmBox(title, text, okLabel) {
    return new Promise(function (resolve) {
      var m = openModal(
        '<div class="modal-head"><h2>' + esc(title) + '</h2>' +
        '<button class="icon-btn" data-close aria-label="إغلاق">' + icon('close') + '</button></div>' +
        '<p style="margin:0;color:#5c7480">' + esc(text) + '</p>' +
        '<div class="modal-foot"><button class="btn primary" id="cfmOk">' + esc(okLabel || 'تأكيد') + '</button>' +
        '<button class="btn" data-close>إلغاء</button></div>'
      );
      m.querySelector('#cfmOk').addEventListener('click', function () { closeModal(); resolve(true); });
      m.querySelectorAll('[data-close]').forEach(function (b) {
        b.addEventListener('click', function () { resolve(false); });
      });
    });
  }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
  }

  function printHTML(html) {
    var area = document.getElementById('printArea');
    area.innerHTML = html;
    window.print();
  }

  function emptyRow(cols, text) {
    return '<tr><td colspan="' + cols + '"><div class="empty">' + esc(text || 'لا توجد بيانات بعد') + '</div></td></tr>';
  }

  global.UI = {
    esc: esc, money: money, cur: cur, qty: qty, dateFmt: dateFmt, icon: icon,
    toast: toast, openModal: openModal, closeModal: closeModal, confirm: confirmBox,
    downloadBlob: downloadBlob, printHTML: printHTML, emptyRow: emptyRow
  };
})(window);
