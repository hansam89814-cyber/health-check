/* site.js — 두 프로그램 공통: 전용 저장 공간 + 위쪽 메뉴 + 제작자 표시 */
(function (W) {
  'use strict';
  var D = W.document, P = 'hsm:';
  /* 다른 보건 사이트와 자료가 섞이지 않도록 저장 이름 앞에 'hsm:'을 붙임 */
  try {
    var LS = W.localStorage, SP = Storage.prototype, g = SP.getItem, s = SP.setItem, r = SP.removeItem;
    SP.getItem = function (x) { return g.call(this, this === LS ? P + x : x); };
    SP.setItem = function (x, v) { return s.call(this, this === LS ? P + x : x, v); };
    SP.removeItem = function (x) { return r.call(this, this === LS ? P + x : x); };
  } catch (e) {}
  // 근로자가 QR로 여는 설문 화면은 메뉴 없이
  if (/(?:^|[?&])c=/.test(W.location.search)) D.documentElement.classList.add('wk');
  var MENU = [['cardio.html', '뇌심혈관 위험평가'], ['stress.html', '직무스트레스 평가'], ['warning.html', '경고표지·관리요령']];
  W.siteNav = function () {
    var mb = D.createElement('div'); mb.className = 'made-by'; mb.textContent = 'Made by 한샘M';
    D.addEventListener('DOMContentLoaded', function () { D.body.appendChild(mb); });
    if (/\/msds\/(index\.html)?$/.test(W.location.pathname)) return;   // 협력업체용 주소: 다른 메뉴 없음
    var page = W.location.pathname.split('/').pop();
    if (!MENU.some(function (m) { return m[0] === page; })) return;
    var box = D.createElement('div'); box.className = 'sn-root';
    box.innerHTML = '<div class="sn-bar"><div class="sn-in"><a class="sn-home" href="index.html">처음으로</a>' +
      MENU.map(function (m) { return '<a class="hm-link' + (m[0] === page ? ' on" aria-current="page' : '') + '" href="' + m[0] + '">' + m[1] + '</a>'; }).join('') + '<img class="hm-ci" src="ci.png" alt="IPARK 현대산업개발"></div></div>';
    D.body.insertBefore(box, D.body.firstChild);
  };
})(window);
