/* UI glue for the kerf & finger-joint calculator. No network, no tracking. */
(function () {
  'use strict';
  var K = window.KerfCalc;
  var lang = document.documentElement.lang === 'de' ? 'de' : 'en';
  var T = {
    en: {
      labels: { front: 'Front', back: 'Back', left: 'Left side', right: 'Right side', bottom: 'Bottom', info: 'Kerf', thickness: 'thickness' },
      err: {
        'missing': 'Please enter a number.', 'range': 'Value out of range.',
        't:range': 'Thickness must be between 0.5 and 30 mm.', 'k:range': 'Kerf must be between 0 and 10 mm.',
        'f:range': 'Finger width must be between 1 and 200 mm.', 'c:range': 'Clearance must be between -0.5 and 2 mm.',
        'w:range': 'Width must be between 5 and 3000 mm.', 'd:range': 'Depth must be between 5 and 3000 mm.', 'h:range': 'Height must be between 5 and 3000 mm.',
        'k:tooBig': 'The kerf is as large as the material thickness. Please check the units.',
        'dim:tooSmall': 'The box is too small for this material thickness. Inner width and depth must be at least 3 mm.',
        'f:tooSmall': 'The finger width is too small for this kerf and clearance.'
      },
      warn: { scaled: 'The finger pattern had to be scaled to fit this edge. Try a smaller finger width.',
              fewFingers: 'Only a few fingers fit on this edge. A smaller finger width gives a stronger joint.',
              zeroKerf: 'Kerf is 0: use this only if your software already applies kerf compensation.' },
      stripRes: function (k) { return 'Kerf ≈ ' + k + ' mm'; },
      stripBad: 'Please enter the number of pieces, the drawn size and the measured length.',
      file: 'finger-joint-box'
    },
    de: {
      labels: { front: 'Vorne', back: 'Hinten', left: 'Links', right: 'Rechts', bottom: 'Boden', info: 'Schnittbreite', thickness: 'Materialstärke' },
      err: {
        'missing': 'Bitte eine Zahl eingeben.', 'range': 'Wert außerhalb des Bereichs.',
        't:range': 'Die Materialstärke muss zwischen 0,5 und 30 mm liegen.', 'k:range': 'Die Schnittbreite muss zwischen 0 und 10 mm liegen.',
        'f:range': 'Die Zinkenbreite muss zwischen 1 und 200 mm liegen.', 'c:range': 'Das Spiel muss zwischen -0,5 und 2 mm liegen.',
        'w:range': 'Die Breite muss zwischen 5 und 3000 mm liegen.', 'd:range': 'Die Tiefe muss zwischen 5 und 3000 mm liegen.', 'h:range': 'Die Höhe muss zwischen 5 und 3000 mm liegen.',
        'k:tooBig': 'Die Schnittbreite ist so groß wie die Materialstärke. Bitte die Einheiten prüfen.',
        'dim:tooSmall': 'Die Box ist für diese Materialstärke zu klein. Innenbreite und Innentiefe müssen mindestens 3 mm betragen.',
        'f:tooSmall': 'Die Zinkenbreite ist für diese Schnittbreite und dieses Spiel zu klein.'
      },
      warn: { scaled: 'Das Zinkenmuster musste an diese Kante angepasst werden. Probier eine kleinere Zinkenbreite.',
              fewFingers: 'Auf diese Kante passen nur wenige Zinken. Mit einer kleineren Zinkenbreite wird die Verbindung stabiler.',
              zeroKerf: 'Schnittbreite ist 0: Das nur verwenden, wenn deine Software die Schnittbreite schon ausgleicht.' },
      stripRes: function (k) { return 'Schnittbreite ≈ ' + k + ' mm'; },
      stripBad: 'Bitte Anzahl der Teile, gezeichnetes Maß und gemessene Länge eingeben.',
      file: 'fingerzinken-box'
    }
  }[lang];

  function num(id) {
    var el = document.getElementById(id);
    if (!el) return NaN;
    var v = String(el.value).trim().replace(',', '.');
    return v === '' ? NaN : Number(v);
  }
  function f2(x, d) {
    if (x === undefined || x === null || !isFinite(x)) return '–';
    var s = (Math.round(x * Math.pow(10, d || 2)) / Math.pow(10, d || 2)).toFixed(d === undefined ? 2 : d);
    return lang === 'de' ? s.replace('.', ',') : s;
  }
  function set(id, txt) { var el = document.getElementById(id); if (el) el.textContent = txt; }
  var current = null;

  function calc() {
    var inp = {
      t: num('kc-t'), k: num('kc-k'), f: num('kc-f'), c: num('kc-c'),
      w: num('kc-w'), d: num('kc-d'), h: num('kc-h'),
      mode: document.getElementById('kc-mode').value,
      bottom: document.getElementById('kc-bottom').value
    };
    var res = K.compute(inp);
    var errBox = document.getElementById('kc-errors');
    var out = document.getElementById('kc-results');
    if (!res.ok) {
      current = null;
      errBox.hidden = false;
      errBox.textContent = res.errors.map(function (e) { return T.err[e] || T.err[e.split(':')[1]] || e; }).join(' ');
      out.hidden = true;
      return;
    }
    errBox.hidden = true;
    out.hidden = false;
    current = res;
    var j = res.joint;
    set('kc-o-outer', f2(res.outer.w) + ' × ' + f2(res.outer.d) + ' × ' + f2(res.outer.h) + ' mm');
    set('kc-o-inner', f2(res.inner.w) + ' × ' + f2(res.inner.d) + ' × ' + f2(res.inner.h) + ' mm');
    set('kc-o-wall', f2(res.wallH) + ' mm');
    set('kc-o-df', f2(j.drawnFinger) + ' mm');
    set('kc-o-ds', f2(j.drawnSlot) + ' mm');
    set('kc-o-ff', f2(j.finishedFinger) + ' mm');
    set('kc-o-fs', f2(j.finishedSlot) + ' mm');
    set('kc-o-clear', f2(j.clearance) + ' mm');
    set('kc-o-ef', f2(j.endFinger) + ' mm');
    set('kc-o-es', f2(j.endSlot) + ' mm');
    set('kc-o-len', f2(res.drawn.fingerLen) + ' mm');
    set('kc-o-depth', f2(res.drawn.slotDepth) + ' mm');
    set('kc-o-front', f2(res.drawn.frontW) + ' × ' + f2(res.drawn.h) + ' mm');
    set('kc-o-side', f2(res.drawn.sideW) + ' × ' + f2(res.drawn.h) + ' mm');
    set('kc-o-bottom', res.bottom === 'none' ? '–' : f2(res.drawn.bottomW) + ' × ' + f2(res.drawn.bottomD) + ' mm');
    set('kc-o-count', String(j.fingersSide) + ' / ' + String(j.slotsFront));
    var wb = document.getElementById('kc-warnings');
    wb.textContent = res.warnings.map(function (w) { return T.warn[w]; }).join(' ');
    wb.hidden = !res.warnings.length;
    var svg = K.buildSVG(res, T.labels);
    var prev = document.getElementById('kc-preview');
    prev.innerHTML = svg.replace(/^<\?xml[^>]*>\s*/, '');
  }

  function download() {
    if (!current) return;
    var svg = K.buildSVG(current, T.labels);
    var blob = new Blob([svg], { type: 'image/svg+xml' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = T.file + '-' + String(current.outer.w).replace('.', '-') + 'x' + String(current.outer.d).replace('.', '-') + 'x' + String(current.outer.h).replace('.', '-') + '-kerf-' + String(current.k).replace('.', '-') + '.svg';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function strip() {
    var n = num('ks-n'), s = num('ks-s'), m = num('ks-m');
    var outEl = document.getElementById('ks-out');
    if (!isFinite(n) || !isFinite(s) || !isFinite(m) || n < 2 || s <= 0 || m <= 0) { outEl.textContent = T.stripBad; return; }
    var k = K.kerfFromStrip(n, s, m);
    outEl.textContent = T.stripRes(f2(k, 3));
    var use = document.getElementById('ks-use');
    if (use) { use.hidden = !(k > 0 && k < 10); use.dataset.k = k; }
  }
  function stripUse() {
    var k = Number(document.getElementById('ks-use').dataset.k);
    var el = document.getElementById('kc-k');
    el.value = lang === 'de' ? k.toFixed(3).replace('.', ',') : k.toFixed(3);
    calc();
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  document.addEventListener('DOMContentLoaded', function () {
    var form = document.getElementById('kc-form');
    if (!form) return;
    form.addEventListener('input', calc);
    form.addEventListener('change', calc);
    form.addEventListener('submit', function (e) { e.preventDefault(); calc(); });
    document.querySelectorAll('[data-preset-t]').forEach(function (b) {
      b.addEventListener('click', function () {
        var el = document.getElementById('kc-t');
        el.value = lang === 'de' ? b.dataset.presetT.replace('.', ',') : b.dataset.presetT;
        calc();
      });
    });
    document.getElementById('kc-download').addEventListener('click', download);
    var sb = document.getElementById('ks-calc'); if (sb) sb.addEventListener('click', strip);
    var su = document.getElementById('ks-use'); if (su) su.addEventListener('click', stripUse);
    calc();
  });
})();
