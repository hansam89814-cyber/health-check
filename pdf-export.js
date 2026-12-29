/* pdf-export.js — 화면의 결과지·결과표를 PDF 파일로 바로 저장 (서버로 보내지 않고 이 브라우저 안에서 만듦) */
(function (W) {
  'use strict';
  var D = W.document, busy = false, MM = 96 / 25.4;
  function load(src) {
    return new Promise(function (ok, no) {
      var s = D.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { s.remove(); no(new Error('load')); }; D.head.appendChild(s);
    });
  }
  function ready() {
    return Promise.resolve()
      .then(function () { return W.html2canvas || load('lib/html2canvas.min.js'); })
      .then(function () { return W.jspdf || load('lib/jspdf.umd.min.js'); });
  }
  function overlay() {
    var o = D.createElement('div'); o.className = 'pdf-ov'; o.setAttribute('role', 'status'); o.innerHTML = '<div><b>PDF를 만들고 있습니다</b><span></span></div>';
    D.body.appendChild(o);
    return { say: function (t) { o.querySelector('span').textContent = t; }, close: function () { o.remove(); } };
  }
  function stage(land) {
    var b = D.createElement('div'); b.className = 'pdf-stage'; b.style.width = (land ? 297 : 210) + 'mm'; D.body.appendChild(b); return b;
  }
  /* 한 장을 넘는 내용은 표의 줄 사이에서 나눔 */
  function cuts(el, pageH, fit) {
    var top = el.getBoundingClientRect().top, H = el.offsetHeight, out = [0], at = 0;
    if (H <= pageH * (fit || 1.06)) return [0, H];
    var y = [].map.call(el.querySelectorAll('tr,h2,p,.box'), function (e) { return Math.floor(e.getBoundingClientRect().top - top); }).filter(function (v) { return v > 0; }).sort(function (a, b) { return a - b; });
    while (H - at > pageH + 1) {
      var c = y.filter(function (v) { return v > at + pageH * 0.4 && v <= at + pageH; }).pop() || at + pageH;
      out.push(c); at = c;
    }
    out.push(H); return out;
  }
  /* 아이콘(SVG)은 먼저 그림으로 바꿔야 잘리지 않음 */
  async function drawSvgs(el) {
    var list = [].slice.call(el.querySelectorAll('svg'));
    for (var i = 0; i < list.length; i++) {
      var v = list[i], st = getComputedStyle(v), w = v.getBoundingClientRect().width, h = v.getBoundingClientRect().height;
      if (!w || !h) continue;
      var x = v.cloneNode(true), c = D.createElement('canvas'), im = new Image();
      x.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); x.setAttribute('width', w * 3); x.setAttribute('height', h * 3);
      x.setAttribute('style', 'color:' + st.color + ';fill:' + st.fill + ';stroke:' + st.stroke + ';font-family:' + st.fontFamily.replace(/"/g, "'") + ';font-weight:' + st.fontWeight);
      c.width = Math.round(w * 3); c.height = Math.round(h * 3);
      c.style.cssText = 'width:' + w + 'px;height:' + h + 'px;display:' + st.display + ';margin:' + st.margin + ';vertical-align:' + st.verticalAlign;
      im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(x));
      try { await im.decode(); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); v.replaceWith(c); } catch (e) {}
    }
  }
  async function build(name, nodes, land, fit) {
    if (busy) return false;
    busy = true;
    var ov = overlay(), box = null;
    try {
      ov.say('잠시만 기다려 주세요.');
      await ready();
      if (D.fonts && D.fonts.ready) await D.fonts.ready;
      box = stage(land);
      var PW = land ? 297 : 210, PH = land ? 210 : 297, pdf = null;
      for (var i = 0; i < nodes.length; i++) {
        ov.say((i + 1) + ' / ' + nodes.length + '장');
        await new Promise(function (r) { setTimeout(r, 0); });
        var el = nodes[i].cloneNode(true); box.replaceChildren(el);
        var sc = nodes[i].querySelectorAll('canvas'), dc = el.querySelectorAll('canvas');   // QR 그림 옮기기
        for (var k = 0; k < sc.length; k++) dc[k].getContext('2d').drawImage(sc[k], 0, 0);
        await drawSvgs(el);
        var cs = cuts(el, PH * MM, fit), cv = await W.html2canvas(el, { scale: 2, backgroundColor: '#ffffff', logging: false, windowWidth: 1300,
              ignoreElements: function (e) { return !box.contains(e) && !e.contains(box) && !/^(STYLE|LINK|HEAD|SCRIPT)$/.test(e.tagName) && !e.querySelector('style,link'); } });
        var f = cv.height / el.offsetHeight;
        for (var j = 0; j < cs.length - 1; j++) {
          var sy = Math.round(cs[j] * f), sh = Math.min(cv.height, Math.round(cs[j + 1] * f)) - sy;
          if (sh < 4) continue;
          var p = D.createElement('canvas'); p.width = cv.width; p.height = sh;
          p.getContext('2d').drawImage(cv, 0, sy, cv.width, sh, 0, 0, cv.width, sh);
          if (!pdf) pdf = new W.jspdf.jsPDF({ unit: 'mm', format: 'a4', orientation: land ? 'landscape' : 'portrait', compress: true });
          else pdf.addPage('a4', land ? 'landscape' : 'portrait');
          var w = PW, h = sh / cv.width * PW; if (h > PH) { w = PW * PH / h; h = PH; }
          pdf.addImage(p.toDataURL('image/jpeg', 0.9), 'JPEG', (PW - w) / 2, 0, w, h);
        }
      }
      if (!pdf) return false;
      pdf.save(String(name).replace(/[\\/:*?"<>|#&'\s]+/g, '_') + '.pdf');
      return true;
    } finally { if (box) box.remove(); ov.close(); busy = false; }
  }
  /* 결과표: 가로 A4에 줄이 들어가는 만큼 나눠 담음. o = {title, info, sum, head, rows[], note} (모두 HTML) */
  function tablePages(o) {
    var box = stage(true), pages = [], i = 0;
    do {
      var pg = D.createElement('div'); pg.className = 'pdf-tp';
      pg.innerHTML = '<h1>' + o.title + '</h1><div class="i">' + o.info + '</div>' + (pages.length ? '' : '<div class="s">' + o.sum + '</div>') +
        '<table><thead><tr>' + o.head + '</tr></thead><tbody></tbody></table><div class="f"><span>' + o.note + '</span><span class="n"></span></div>';
      box.appendChild(pg); pages.push(pg);
      var tb = pg.querySelector('tbody'), tbl = pg.querySelector('table'), limit = pg.getBoundingClientRect().top + 192 * MM, n = 0;
      while (i < o.rows.length) {
        tb.insertAdjacentHTML('beforeend', o.rows[i]);
        if (tbl.getBoundingClientRect().bottom > limit && n) { tb.lastElementChild.remove(); break; }
        i++; n++;
      }
    } while (i < o.rows.length);
    pages.forEach(function (p, k) { p.querySelector('.n').textContent = 'Made by 한샘M · ' + (k + 1) + ' / ' + pages.length; });
    box.remove(); return pages;
  }
  W.PdfExport = {
    pages: function (name, nodes, fit) { return build(name, [].slice.call(nodes), false, fit); },   // fit: 이 배율까지는 줄여서 한 장에 맞춤
    table: function (name, o) { return build(name, tablePages(o), true); }
  };
})(window);
