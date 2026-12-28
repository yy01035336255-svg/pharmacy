/* screens/cameras.js — كشف الحركة من كاميرا الويب + حالة الحلول المجانية */
(function (global) {
  'use strict';
  var S = global.Screens = global.Screens || {};
  var session = null;

  var TECH = [
    {
      name: 'كشف الحركة بالمتصفح (Canvas frame-diff)',
      status: 'ok',
      label: 'مجاني ومفتوح — يعمل الآن',
      text: 'مقارنة إطارات الفيديو في المتصفح نفسه. لا سيرفر ولا مفتاح ولا إنترنت. يكتشف الحركة والحركة البشرية عمليًا، لكنه لا يميّز الإنسان عن أي جسم متحرك.',
      ref: 'الكود مكتوب هنا في المشروع (JS خام، بدون مكتبات)'
    },
    {
      name: 'كشف الأشخاص — MediaPipe Tasks Vision',
      status: 'ok',
      label: 'مجاني ومفتوح (Apache-2.0)',
      text: 'موديل جاهز من جوجل يشتغل داخل المتصفح عبر WASM وWebGL ويكشف الإنسان (Pose / Object Detector) وليس الحركة فقط. التحميل الأول للموديل حوالي ٦–١٢ ميجا من CDN مجاني.',
      ref: 'github.com/google-ai-edge/mediapipe'
    },
    {
      name: 'كشف الأشخاص — TensorFlow.js COCO-SSD',
      status: 'ok',
      label: 'مجاني ومفتوح (Apache-2.0)',
      text: 'بديل يعمل في المتصفح ويكشف ٨٠ نوع جسم من ضمنها person، مع صندوق حول كل شخص ونسبة ثقة.',
      ref: 'github.com/tensorflow/tfjs-models'
    },
    {
      name: 'كاميرات RTSP / IP — Frigate',
      status: 'decide',
      label: 'مجاني ومفتوح لكن يحتاج سيرفر',
      text: 'Frigate (MIT) يسجّل ويكشف الأشخاص من كاميرات IP عبر RTSP، لكنه يحتاج جهازًا داخل الصيدلية (راسبيري أو ميني PC) يعمل ٢٤ ساعة. المتصفح لا يتصل بـ RTSP مباشرة؛ لازم جسر محلي مثل go2rtc (MIT) أو MediaMTX (MIT) يحوّل البث إلى WebRTC/HLS.',
      ref: 'github.com/blakeblackshear/frigate — github.com/AlexxIT/go2rtc'
    },
    {
      name: 'خدمات سحابية للكاميرات',
      status: 'paid',
      label: 'مدفوع',
      text: 'حلول مثل التحليلات السحابية للكاميرات وربط NVR تجاريًا تعمل باشتراك شهري أو تحتاج أجهزة مدفوعة. مش مستخدمة هنا.',
      ref: ''
    }
  ];

  function statusPill(s) {
    if (s === 'ok') return '<span class="pill ok">مجاني / مفتوح</span>';
    if (s === 'decide') return '<span class="pill warn">محتاج قرار</span>';
    return '<span class="pill danger">مدفوع</span>';
  }

  function stopSession() {
    if (!session) return;
    if (session.stream) session.stream.getTracks().forEach(function (t) { t.stop(); });
    if (session.timer) clearInterval(session.timer);
    session = null;
    var stage = document.getElementById('camStage');
    if (stage) {
      stage.querySelectorAll('video,canvas').forEach(function (n) { n.remove(); });
      var msg = stage.querySelector('.cam-msg');
      if (msg) { msg.textContent = 'الكاميرا متوقفة'; msg.hidden = false; }
    }
    var st = document.getElementById('camStatus');
    if (st) st.innerHTML = '<span class="dot"></span>متوقفة';
    var b = document.getElementById('camBtn');
    if (b) { b.textContent = 'تشغيل الكاميرا'; b.classList.add('primary'); }
  }

  function startSession(view) {
    var stage = view.querySelector('#camStage');
    var msg = stage.querySelector('.cam-msg');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      msg.hidden = false;
      msg.textContent = 'المتصفح لا يدعم الوصول للكاميرا (يجب فتح الصفحة على https أو localhost).';
      return;
    }
    msg.hidden = false;
    msg.textContent = 'جارٍ طلب إذن الكاميرا...';
    navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 960 }, height: { ideal: 720 } }, audio: false })
      .then(function (stream) {
        var video = document.createElement('video');
        video.autoplay = true; video.playsInline = true; video.muted = true;
        video.srcObject = stream;
        var overlay = document.createElement('canvas');
        overlay.className = 'cam-overlay';
        stage.appendChild(video);
        stage.appendChild(overlay);
        msg.hidden = true;
        session = { stream: stream, video: video, overlay: overlay, last: null, lastEventAt: 0, prev: null };
        var st = view.querySelector('#camStatus');
        st.innerHTML = '<span class="dot live"></span>تعمل — كشف الحركة نشط';
        var b = view.querySelector('#camBtn');
        b.textContent = 'إيقاف الكاميرا'; b.classList.remove('primary');

        var work = document.createElement('canvas');
        work.width = 160; work.height = 120;
        var wctx = work.getContext('2d', { willReadFrequently: true });

        session.timer = setInterval(function () {
          if (!session || video.readyState < 2) return;
          wctx.drawImage(video, 0, 0, work.width, work.height);
          var frame;
          try { frame = wctx.getImageData(0, 0, work.width, work.height).data; } catch (e) { return; }
          var gray = new Uint8Array(work.width * work.height);
          for (var i = 0, p = 0; i < frame.length; i += 4, p++) {
            gray[p] = (frame[i] * 0.299 + frame[i + 1] * 0.587 + frame[i + 2] * 0.114) | 0;
          }
          if (session.prev) {
            var sens = DB.num(view.querySelector('#sens').value) || 12;
            var changed = 0, minX = 999, minY = 999, maxX = 0, maxY = 0;
            for (var y = 0; y < work.height; y++) {
              for (var x = 0; x < work.width; x++) {
                var idx = y * work.width + x;
                if (Math.abs(gray[idx] - session.prev[idx]) > sens) {
                  changed++;
                  if (x < minX) minX = x; if (x > maxX) maxX = x;
                  if (y < minY) minY = y; if (y > maxY) maxY = y;
                }
              }
            }
            var ratio = changed / (work.width * work.height);
            var box = null;
            if (ratio > 0.012 && changed > 180) {
              box = {
                x: (minX / work.width) * overlay.width, y: (minY / work.height) * overlay.height,
                w: ((maxX - minX) / work.width) * overlay.width, h: ((maxY - minY) / work.height) * overlay.height
              };
              var now = Date.now();
              if (now - session.lastEventAt > 5000) {
                session.lastEventAt = now;
                DB.addCameraEvent({ level: Math.round(ratio * 1000) / 10, note: 'حركة مكتشفة', source: 'webcam' });
                refreshLog(view);
                var counter = view.querySelector('#camCount');
                if (counter) counter.textContent = DB.cameraEvents().length;
              }
            }
            drawOverlay(overlay, video, box, ratio);
            var live = view.querySelector('#camLevel');
            if (live) live.textContent = (Math.round(ratio * 1000) / 10) + '%';
          }
          session.prev = gray;
        }, 220);
      })
      .catch(function (err) {
        msg.hidden = false;
        msg.textContent = 'تعذر تشغيل الكاميرا: ' + (err && err.name === 'NotAllowedError' ? 'الإذن مرفوض. افتح إعدادات المتصفح واسمح بالكاميرا لهذا الموقع.' : (err && err.message) || 'خطأ غير معروف');
        var st = view.querySelector('#camStatus');
        if (st) st.innerHTML = '<span class="dot"></span>لا توجد كاميرا';
      });
  }

  function drawOverlay(overlay, video, box, ratio) {
    overlay.width = overlay.clientWidth || 640;
    overlay.height = overlay.clientHeight || 480;
    var ctx = overlay.getContext('2d');
    ctx.clearRect(0, 0, overlay.width, overlay.height);
    if (box) {
      ctx.strokeStyle = 'rgba(34,197,94,.95)';
      ctx.lineWidth = 3;
      ctx.strokeRect(box.x, box.y, Math.max(box.w, 12), Math.max(box.h, 12));
      ctx.fillStyle = 'rgba(34,197,94,.95)';
      ctx.font = '600 13px "Segoe UI",sans-serif';
      ctx.fillText('حركة', box.x + 4, Math.max(box.y - 6, 14));
    }
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    ctx.fillRect(0, 0, 118, 24);
    ctx.fillStyle = '#fff';
    ctx.font = '600 12px "Segoe UI",sans-serif';
    ctx.fillText('حركة: ' + (Math.round(ratio * 1000) / 10) + '%', 8, 16);
  }

  function refreshLog(view) {
    var body = view.querySelector('#camLog');
    if (!body) return;
    var list = DB.cameraEvents().slice(0, 40);
    body.innerHTML = list.length ? list.map(function (e) {
      return '<tr><td>' + UI.dateFmt(e.at) + '</td><td class="num">' + UI.num(e.level).toFixed(1) + '%</td>' +
        '<td>' + UI.esc(e.note) + '</td><td>' + UI.esc(e.source) + '</td></tr>';
    }).join('') : UI.emptyRow(4, 'لا حركة مسجلة بعد');
  }

  function render(view) {
    var events = DB.cameraEvents();
    var today = DB.todayISO();
    var todayCount = events.filter(function (e) { return DB.dayKey(e.at) === today; }).length;

    view.innerHTML =
      '<div class="page-head"><div class="grow"><h1>الكاميرات</h1>' +
      '<p>كشف الحركة من كاميرا الويب مباشرة في المتصفح، وسجل لكل حركة. كاميرات RTSP موضّحة أدناه كقرار مطلوب.</p></div>' +
      '<div class="head-actions"><span class="pill muted" id="camStatus"><span class="dot"></span>متوقفة</span></div></div>' +
      '<div class="grid" style="grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);margin-bottom:16px">' +
      '<div class="card"><div class="cam-stage" id="camStage"><div class="cam-msg">الكاميرا متوقفة — اضغط تشغيل</div></div>' +
      '<div class="split" style="margin-top:12px">' +
      '<button class="btn primary" id="camBtn">تشغيل الكاميرا</button>' +
      '<div class="field" style="margin:0;flex:1 1 180px"><label>حساسية الكشف: <span id="sensVal">12</span></label>' +
      '<input id="sens" type="range" min="4" max="40" value="12" step="1"></div>' +
      '<div style="font-size:.85rem;color:#5c7480">نسبة الحركة الآن: <strong id="camLevel">0%</strong></div>' +
      '</div>' +
      '<div class="note" style="margin-top:12px;margin-bottom:0">كل هذا يعمل محليًا على الجهاز: الفيديو لا يُرسل لأي سيرفر ولا يُخزَّن. الكشف يعتمد على اختلاف الإطارات، فالإضاءة المتغيرة أو تحرك الستارة قد تُسجَّل كحركة.</div>' +
      '</div>' +
      '<div class="card"><h3>سجل الحركة</h3>' +
      '<div class="split" style="margin-bottom:10px"><span class="pill muted">إجمالي: <strong id="camCount">' + events.length + '</strong></span>' +
      '<span class="pill muted">اليوم: ' + todayCount + '</span>' +
      '<button class="btn sm" id="camClear">تفريغ السجل</button></div>' +
      '<div class="table-wrap"><table><thead><tr><th>الوقت</th><th>الشدة</th><th>الحدث</th><th>المصدر</th></tr></thead><tbody id="camLog"></tbody></table></div>' +
      '</div></div>' +
      '<h2 style="margin:6px 0 10px">التقنية المتاحة — الحقيقة كاملة</h2>' +
      '<div class="grid k2">' + TECH.map(function (t) {
        return '<div class="card"><div class="split" style="justify-content:space-between"><h3 style="margin:0">' + UI.esc(t.name) + '</h3>' + statusPill(t.status) + '</div>' +
          '<p style="font-size:.86rem;color:#3d5b66;margin:8px 0 6px">' + UI.esc(t.text) + '</p>' +
          (t.ref ? '<div class="mono" style="font-size:.74rem;color:#5c7480">' + UI.esc(t.ref) + '</div>' : '') +
          '</div>';
      }).join('') + '</div>' +
      '<div class="note warn" style="margin-top:16px">الشاشة معلّمة «محتاج قرار» في جزء كاميرات RTSP: الربط الحقيقي بكاميرات الصيدلية يحتاج جهازًا داخل الشبكة يشغّل جسرًا مجانيًا مفتوح المصدر (go2rtc أو MediaMTX) أو Frigate. متاح مجانًا بالكامل، لكنه يحتاج جهازًا يعمل دائمًا وقرارًا منك.</div>';

    refreshLog(view);
    view.querySelector('#camBtn').addEventListener('click', function () {
      if (session) stopSession(); else startSession(view);
    });
    var sens = view.querySelector('#sens');
    sens.addEventListener('input', function () { view.querySelector('#sensVal').textContent = sens.value; });
    view.querySelector('#camClear').addEventListener('click', function () {
      DB.state.cameraEvents = [];
      DB.save();
      refreshLog(view);
      view.querySelector('#camCount').textContent = '0';
      UI.toast('تم تفريغ سجل الحركة');
    });
    if (session) {
      // إعادة الربط بعد إعادة الرسم: أوقف الجلسة القديمة حتى لا تبقى كاميرا مفتوحة بلا شاشة
      stopSession();
    }
  }

  S.cameras = { render: render, stop: stopSession };
})(window);
