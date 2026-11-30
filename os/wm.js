(function () {
  var desktop = null;
  var zTop = 10;
  var openCount = 0;
  var wins = {}; // id -> element

  function focusWin(el) {
    zTop += 1;
    el.style.zIndex = zTop;
  }

  function makeDraggable(el, bar) {
    var sx, sy, ox, oy, dragging = false;
    bar.addEventListener('pointerdown', function (e) {
      if (e.target.closest('.traffic')) return;
      if (e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (el.classList.contains('max')) return;
      dragging = true;
      sx = e.clientX; sy = e.clientY;
      ox = el.offsetLeft; oy = el.offsetTop;
      bar.setPointerCapture(e.pointerId);
    });
    bar.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var x = ox + (e.clientX - sx);
      var y = oy + (e.clientY - sy);
      var maxX = desktop.clientWidth - 80;
      var maxY = desktop.clientHeight - 48;
      el.style.left = Math.min(Math.max(x, 80 - el.offsetWidth), maxX) + 'px';
      el.style.top = Math.min(Math.max(y, 0), maxY) + 'px';
    });
    bar.addEventListener('pointerup', function () {
      dragging = false;
    });
  }

  function addResizers(el) {
    var MIN_W = 340, MIN_H = 240;
    ['l', 'r', 'b', 'bl', 'br'].forEach(function (k) {
      var h = document.createElement('div');
      h.className = 'rz rz-' + k;
      el.appendChild(h);
      h.addEventListener('pointerdown', function (e) {
        if (el.classList.contains('max')) return;
        if (e.button !== 0) return;
        e.stopPropagation();
        e.preventDefault();
        focusWin(el);
        var sx = e.clientX, sy = e.clientY;
        var r = el.getBoundingClientRect();
        var sl = el.offsetLeft, st = el.offsetTop, sw = r.width, sh = r.height;
        el.style.maxHeight = 'none';
        h.setPointerCapture(e.pointerId);
        function mv(e2) {
          var dx = e2.clientX - sx, dy = e2.clientY - sy;
          var maxW = desktop.clientWidth, maxH = desktop.clientHeight - st;
          if (k.indexOf('r') >= 0) {
            el.style.width = Math.min(Math.max(MIN_W, sw + dx), maxW - sl) + 'px';
          }
          if (k.indexOf('l') >= 0) {
            var w = Math.min(Math.max(MIN_W, sw - dx), sl + sw);
            el.style.width = w + 'px';
            el.style.left = (sl + (sw - w)) + 'px';
          }
          if (k.indexOf('b') >= 0) {
            el.style.height = Math.min(Math.max(MIN_H, sh + dy), maxH) + 'px';
          }
        }
        function up() {
          h.removeEventListener('pointermove', mv);
          h.removeEventListener('pointerup', up);
        }
        h.addEventListener('pointermove', mv);
        h.addEventListener('pointerup', up);
      });
    });
  }

  function closeWin(id) {
    var el = wins[id];
    if (!el) return;
    el.removeAttribute('data-app');
    el.style.pointerEvents = 'none';
    el.classList.remove('open');
    setTimeout(function () { el.remove(); }, 180);
    delete wins[id];
    var d = document.querySelector('.dock-item[data-app="' + id + '"]');
    if (d) d.classList.remove('running');
  }

  function minimizeWin(id) {
    var el = wins[id];
    if (!el || el.__min) return;
    el.__min = true;
    var dock = document.querySelector('.dock');
    var r = el.getBoundingClientRect(), d = dock.getBoundingClientRect();
    var dx = (d.left + d.width / 2) - (r.left + r.width / 2);
    var dy = (d.top + 20) - (r.top + r.height / 2);
    el.style.transition = 'transform 0.3s ease, opacity 0.3s ease';
    el.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(0.04)';
    el.style.opacity = '0';
    setTimeout(function () { if (el.__min) el.style.visibility = 'hidden'; }, 300);
  }

  function restoreWin(id) {
    var el = wins[id];
    if (!el) return;
    if (el.__min) {
      el.__min = false;
      el.style.visibility = '';
      void el.offsetWidth;
      el.style.transform = '';
      el.style.opacity = '';
      setTimeout(function () { el.style.transition = ''; }, 320);
    }
    focusWin(el);
  }

  function toggleMax(id) {
    var el = wins[id];
    if (!el) return;
    var desk = document.querySelector('.desktop');
    var deskRect = desk.getBoundingClientRect();
    var dock = document.querySelector('.dock');
    var dockRect = dock && dock.getBoundingClientRect();
    var maxH = dockRect ? Math.max(240, dockRect.top - deskRect.top - 10) : desk.clientHeight;
    var r = el.getBoundingClientRect();
    // 先把当前尺寸固化为 px，确保过渡有起点
    el.style.width = r.width + 'px';
    el.style.height = r.height + 'px';
    el.style.maxHeight = 'none';
    void el.offsetWidth;
    el.style.transition = 'left 0.32s ease, top 0.32s ease, width 0.32s ease, height 0.32s ease, border-radius 0.32s ease';
    if (!el.classList.contains('max')) {
      el.__rect = { l: el.offsetLeft + 'px', t: el.offsetTop + 'px', w: r.width + 'px', h: r.height + 'px' };
      el.classList.add('max');
      el.style.left = '0px';
      el.style.top = '0px';
      el.style.width = desk.clientWidth + 'px';
      el.style.height = maxH + 'px';
    } else {
      el.classList.remove('max');
      var p = el.__rect || {};
      el.style.left = p.l; el.style.top = p.t;
      el.style.width = p.w; el.style.height = p.h;
    }
    setTimeout(function () { el.style.transition = ''; el.style.maxHeight = ''; }, 340);
    focusWin(el);
  }

  function openWin(id, title, content, opts) {
    opts = opts || {};
    if (wins[id]) {
      restoreWin(id);
      return wins[id];
    }
    desktop = desktop || document.querySelector('.desktop');

    var el = document.createElement('section');
    el.className = 'window' + (opts.klass ? ' ' + opts.klass : '');
    el.__id = id;
    el.dataset.app = id;
    el.setAttribute('data-screen-label', title);
    if (opts.width) el.style.width = 'min(' + opts.width + 'px, calc(100vw - 32px))';
    if (opts.height) el.style.height = 'min(' + opts.height + 'px, calc(100% - 80px))';

    var bar = document.createElement('header');
    bar.className = 'win-bar';
    var traffic = document.createElement('span');
    traffic.className = 'traffic';
    var bClose = document.createElement('button');
    bClose.className = 't-close'; bClose.title = '关闭';
    var bMin = document.createElement('button');
    bMin.className = 't-min'; bMin.title = '最小化';
    var bMax = document.createElement('button');
    bMax.className = 't-max'; bMax.title = '最大化';
    traffic.appendChild(bClose); traffic.appendChild(bMin); traffic.appendChild(bMax);
    bar.appendChild(traffic);

      var tt = document.createElement('span');
      tt.className = 'win-title';
      tt.textContent = title;
      bar.appendChild(tt);

    var body = document.createElement('div');
    body.className = 'win-body';
    body.appendChild(content);

    el.appendChild(bar); el.appendChild(body);
    desktop.appendChild(el);

    // 级联定位（可被 opts.x/opts.y 覆盖）
    var n = openCount % 7;
    var baseX = (desktop.clientWidth - Math.min(opts.width || 720, desktop.clientWidth - 32)) / 2;
    el.style.left = Math.max(12, baseX + (n - 2) * 36) + 'px';
    el.style.top = Math.max(8, 48 + n * 30) + 'px';
    openCount += 1;
    if (opts.x != null) el.style.left = Math.max(0, Math.min(opts.x, desktop.clientWidth - el.offsetWidth - 8)) + 'px';
    if (opts.y != null) el.style.top = Math.max(0, Math.min(opts.y, desktop.clientHeight - 60)) + 'px';

    bClose.addEventListener('click', function (e) { e.stopPropagation(); closeWin(id); });
    bMin.addEventListener('click', function (e) { e.stopPropagation(); minimizeWin(id); });
    bMax.addEventListener('click', function (e) { e.stopPropagation(); toggleMax(id); });
    el.addEventListener('pointerdown', function () { focusWin(el); });
    makeDraggable(el, bar);
    addResizers(el);

    wins[id] = el;
    focusWin(el);
    void el.offsetWidth; // 强制 reflow，确保入场过渡稳定触发
    requestAnimationFrame(function () { el.classList.add('open'); });

    var d = document.querySelector('.dock-item[data-app="' + id + '"]');
    if (d) d.classList.add('running');
    return el;
  }

  window.DesktopWindows = { open: openWin, close: closeWin };
})();

