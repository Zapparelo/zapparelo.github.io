/* pegton kerf & finger-joint calculator – math + SVG layout.
   Works in the browser (window.KerfCalc) and in Node (module.exports). */
(function (root) {
  'use strict';

  var LIMITS = {
    t: [0.5, 30], k: [0, 10], f: [1, 200], c: [-0.5, 2], dim: [5, 3000]
  };

  function r3(x) { return Math.round(x * 1000) / 1000; }

  /* Lay out one finger-jointed edge of drawn length L.
     startsWithFinger: true for the panel whose fingers reach the top/bottom corners (front/back).
     Model: the beam is centred on the drawn line, every cut removes kerf/2 on each side.
       finished inner finger = drawn finger - kerf ; finished inner slot = drawn slot + kerf
       finished end finger   = drawn end finger - kerf (outer edge + one joint cut)
       finished end slot     = drawn end slot (outer edge loss and joint-cut gain cancel)
     Target: finished slot - finished finger = clearance c, nominal width f.
       drawn finger = f + kerf - c/2 ;  drawn slot = f - kerf + c/2
       drawn end finger = E + kerf ;    drawn end slot = E + c/2
     With these values both panels add up to the same L for the same E. The leftover length
     goes into the two end segments, so the end fingers are usually a bit longer. */
  function edge(L, f, k, c, startsWithFinger) {
    var df = f + k - c / 2;
    var ds = f - k + c / 2;
    var m = Math.max(1, Math.round((L - df) / (df + ds)));
    function endFor(mm) { return (L - mm * ds - (mm - 1) * df) / 2; }
    var best = null;
    for (var cand = Math.max(1, m - 2); cand <= m + 2; cand++) {
      var e = endFor(cand);
      if (e <= 0.3) continue;
      var score = Math.abs(e - df) + (e < 0.6 * df ? 1000 : 0);
      if (best === null || score < best.score) best = { m: cand, end: e, score: score };
    }
    var scale = 1;
    if (best === null) { best = { m: 1, end: Math.max(endFor(1), 0.3) }; }
    m = best.m;
    var endF = best.end;
    var sum = 2 * endF + m * ds + (m - 1) * df;
    scale = L / sum;
    df *= scale; ds *= scale; endF *= scale;
    var E = endF - k * scale;
    var endS = E + (c / 2) * scale;
    // numeric guard: recompute end slot from length so both panels sum exactly to L
    endS = (L - m * df - (m - 1) * ds) / 2;
    var front = [], side = [];
    front.push(['finger', endF]); side.push(['slot', endS]);
    for (var i = 0; i < m; i++) {
      front.push(['slot', ds]); side.push(['finger', df]);
      if (i < m - 1) { front.push(['finger', df]); side.push(['slot', ds]); }
    }
    front.push(['finger', endF]); side.push(['slot', endS]);
    function toSegs(arr) {
      var out = [], pos = 0;
      for (var z = 0; z < arr.length; z++) { out.push({ type: arr[z][0], start: pos, len: arr[z][1] }); pos += arr[z][1]; }
      out[out.length - 1].len = L - out[out.length - 1].start;
      return out;
    }
    var segs = toSegs(startsWithFinger ? front : side);
    return {
      segments: segs, drawnFinger: df, drawnSlot: ds,
      endFinger: endF, endSlot: endS, scale: scale, slots: m,
      finishedFinger: df - k * scale, finishedSlot: ds + k * scale,
      fingers: segs.filter(function (s) { return s.type === 'finger'; }).length
    };
  }

  function check(name, v, lim, errs) {
    if (typeof v !== 'number' || !isFinite(v)) { errs.push(name + ':missing'); return false; }
    if (v < lim[0] || v > lim[1]) { errs.push(name + ':range'); return false; }
    return true;
  }

  /* input: t, k, f, c (clearance), mode 'outer'|'inner', w, d, h (as entered),
     bottom 'inside' (between walls) | 'under' (under the walls) | 'none'          */
  function compute(inp) {
    var errs = [];
    var t = inp.t, k = inp.k, f = inp.f, c = inp.c;
    check('t', t, LIMITS.t, errs);
    check('k', k, LIMITS.k, errs);
    check('f', f, LIMITS.f, errs);
    check('c', c, LIMITS.c, errs);
    check('w', inp.w, LIMITS.dim, errs);
    check('d', inp.d, LIMITS.dim, errs);
    check('h', inp.h, LIMITS.dim, errs);
    var bottom = inp.bottom || 'under';
    if (errs.length) return { ok: false, errors: errs };
    if (k >= t) return { ok: false, errors: ['k:tooBig'] };

    // Construction: front/back span the full width; left/right sit between them;
    // bottom 'under' = full outer footprint underneath the walls (outer height = walls + t),
    // bottom 'flush' = panel between the walls, flush with their lower edge, 'none' = open.
    var outW, outD, outH, wallH;
    if (inp.mode === 'inner') {
      outW = inp.w + 2 * t; outD = inp.d + 2 * t;
      wallH = inp.h + (bottom === 'none' ? 0 : t);
      outH = wallH + (bottom === 'under' ? t : 0);
    } else {
      outW = inp.w; outD = inp.d; outH = inp.h;
      wallH = outH - (bottom === 'under' ? t : 0);
    }
    var inW = outW - 2 * t, inD = outD - 2 * t;
    var inH = bottom === 'none' ? wallH : wallH - t;
    if (inW < 3 || inD < 3 || inH <= 0 || wallH < 5) return { ok: false, errors: ['dim:tooSmall'] };
    if (f < k + Math.max(c, 0)) return { ok: false, errors: ['f:tooSmall'] };

    // drawn sizes: every outer edge loses kerf/2, so add one kerf per dimension
    var fw = outW + k, fd = outD + k, fh = wallH + k;
    var fingerLen = t + k; // tip and shoulder each lose kerf/2

    var eF = edge(fh, f, k, c, false);  // front/back: notches, slots at both ends
    var eS = edge(fh, f, k, c, true);   // sides: fingers at both ends
    if (eF.drawnSlot <= 0.2 || eS.drawnSlot <= 0.2 || eF.drawnFinger <= 0.2) return { ok: false, errors: ['f:tooSmall'] };

    var warn = [];
    if (Math.abs(eF.scale - 1) > 0.15) warn.push('scaled');
    if (eF.fingers < 2) warn.push('fewFingers');
    if (k === 0) warn.push('zeroKerf');

    return {
      ok: true, warnings: warn,
      t: t, k: k, f: f, c: c, bottom: bottom,
      outer: { w: outW, d: outD, h: outH }, wallH: wallH,
      inner: { w: inW, d: inD, h: inH },
      drawn: { frontW: fw, sideW: fd, sideBody: fd - 2 * fingerLen, h: fh, fingerLen: fingerLen, slotDepth: t - k / 2,
               bottomW: bottom === 'flush' ? inW + k : bottom === 'under' ? outW + k : 0,
               bottomD: bottom === 'flush' ? inD + k : bottom === 'under' ? outD + k : 0 },
      joint: {
        drawnFinger: eF.drawnFinger, drawnSlot: eF.drawnSlot,
        finishedFinger: eF.finishedFinger, finishedSlot: eF.finishedSlot,
        clearance: (eF.drawnSlot + k) - (eF.drawnFinger - k),
        endFinger: eF.endFinger, endSlot: eS.endSlot,
        fingersSide: eS.fingers, slotsFront: eF.segments.filter(function (x) { return x.type === 'slot'; }).length,
        scale: eF.scale
      },
      edges: { front: eF, side: eS }
    };
  }

  /* ---------- test strip: kerf from a measured strip ---------- */
  // squares: nominal size s, count N, separated by single cuts.
  // strip drawn length = N*s ; measured assembled length M -> kerf = (N*s - M)/(N-1)
  function kerfFromStrip(N, s, measured) { return (N * s - measured) / (N - 1); }
  // single square: kerf = drawn - measured (outside piece)
  function kerfFromSquare(drawn, measured) { return drawn - measured; }

  /* ---------- SVG ---------- */
  function fmt(x) { return (Math.round(x * 1000) / 1000).toString(); }

  // outline of a side wall. kind 'finger': fingers protrude (front/back);
  // kind 'slot': notches cut in (left/right). x0,y0 = top-left of drawn bounding box.
  function wallPath(e, kind, x0, y0, W, H, fl) {
    var p = [];
    var segs = e.segments;
    if (kind === 'finger') {
      var bl = x0 + fl, br = x0 + W - fl;
      p.push([x0, y0]); p.push([x0 + W, y0]);
      // right edge, top -> bottom
      for (var i = 0; i < segs.length; i++) {
        var s = segs[i], a = y0 + s.start, b = y0 + s.start + s.len;
        var x = s.type === 'finger' ? x0 + W : br;
        p.push([x, a]); p.push([x, b]);
      }
      p.push([x0 + W, y0 + H]); p.push([x0, y0 + H]);
      // left edge, bottom -> top
      for (var j = segs.length - 1; j >= 0; j--) {
        var s2 = segs[j], a2 = y0 + s2.start, b2 = y0 + s2.start + s2.len;
        var x2 = s2.type === 'finger' ? x0 : bl;
        p.push([x2, b2]); p.push([x2, a2]);
      }
    } else {
      var L = x0, R = x0 + W;
      p.push([L, y0]); p.push([R, y0]);
      for (var m = 0; m < segs.length; m++) {
        var s3 = segs[m], a3 = y0 + s3.start, b3 = y0 + s3.start + s3.len;
        var xr = s3.type === 'slot' ? R - fl : R;
        p.push([xr, a3]); p.push([xr, b3]);
      }
      p.push([R, y0 + H]); p.push([L, y0 + H]);
      for (var q = segs.length - 1; q >= 0; q--) {
        var s4 = segs[q], a4 = y0 + s4.start, b4 = y0 + s4.start + s4.len;
        var xl = s4.type === 'slot' ? L + fl : L;
        p.push([xl, b4]); p.push([xl, a4]);
      }
    }
    // drop consecutive duplicates
    var out = [];
    for (var z = 0; z < p.length; z++) {
      var prev = out[out.length - 1];
      if (!prev || Math.abs(prev[0] - p[z][0]) > 1e-9 || Math.abs(prev[1] - p[z][1]) > 1e-9) out.push(p[z]);
    }
    return 'M' + out.map(function (pt) { return fmt(pt[0]) + ' ' + fmt(pt[1]); }).join('L') + 'Z';
  }

  function buildSVG(res, labels) {
    labels = labels || {};
    var gap = 5, margin = 8;
    var fw = res.drawn.frontW, sw = res.drawn.sideW, H = res.drawn.h, fl = res.drawn.fingerLen;
    var paths = [], texts = [];
    var x = margin, y = margin + 6;
    function label(tx, ty, s) { texts.push('<text x="' + fmt(tx) + '" y="' + fmt(ty) + '" font-family="sans-serif" font-size="3.5" fill="#0000ff" stroke="none">' + s + '</text>'); }
    var rowH = H;
    // row 1: front + back
    paths.push(wallPath(res.edges.front, 'slot', x, y, fw, H, fl));
    label(x, y - 1.5, (labels.front || 'Front') + ' ' + fmt(fw) + ' x ' + fmt(H));
    var x2 = x + fw + gap;
    paths.push(wallPath(res.edges.front, 'slot', x2, y, fw, H, fl));
    label(x2, y - 1.5, (labels.back || 'Back') + ' ' + fmt(fw) + ' x ' + fmt(H));
    var rowEnd = x2 + fw;
    // row 2: sides (+ bottom)
    var y2 = y + rowH + gap + 6;
    paths.push(wallPath(res.edges.side, 'finger', x, y2, sw, H, fl));
    label(x, y2 - 1.5, (labels.left || 'Left') + ' ' + fmt(sw) + ' x ' + fmt(H));
    x2 = x + sw + gap;
    paths.push(wallPath(res.edges.side, 'finger', x2, y2, sw, H, fl));
    label(x2, y2 - 1.5, (labels.right || 'Right') + ' ' + fmt(sw) + ' x ' + fmt(H));
    rowEnd = Math.max(rowEnd, x2 + sw);
    var yEnd = y2 + H;
    if (res.bottom !== 'none') {
      var bw = res.drawn.bottomW, bd = res.drawn.bottomD;
      var x3 = x2 + sw + gap;
      if (x3 + bw > 600) { // wrap below if very wide
        x3 = x; y2 = y2 + H + gap + 6;
      }
      paths.push('M' + fmt(x3) + ' ' + fmt(y2) + 'h' + fmt(bw) + 'v' + fmt(bd) + 'h' + fmt(-bw) + 'Z');
      label(x3, y2 - 1.5, (labels.bottom || 'Bottom') + ' ' + fmt(bw) + ' x ' + fmt(bd));
      rowEnd = Math.max(rowEnd, x3 + bw);
      yEnd = Math.max(yEnd, y2 + bd);
    }
    var W = rowEnd + margin, HT = yEnd + margin + 5;
    var info = (labels.info || 'Kerf') + ' ' + fmt(res.k) + ' mm, ' + (labels.thickness || 'thickness') + ' ' + fmt(res.t) + ' mm';
    var svg = '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<svg xmlns="http://www.w3.org/2000/svg" width="' + fmt(W) + 'mm" height="' + fmt(HT) + 'mm" viewBox="0 0 ' + fmt(W) + ' ' + fmt(HT) + '">\n' +
      '<desc>' + info + '. Units: mm. Cut lines only, drawn on the line (no kerf offset in software).</desc>\n' +
      '<g fill="none" stroke="#ff0000" stroke-width="0.1">\n' + paths.map(function (d) { return '<path d="' + d + '"/>'; }).join('\n') + '\n</g>\n' +
      texts.join('\n') + '\n' +
      '<text x="' + fmt(margin) + '" y="' + fmt(HT - 2.5) + '" font-family="sans-serif" font-size="3" fill="#0000ff">' + info + ' - zapparelo.github.io</text>\n' +
      '</svg>\n';
    return svg;
  }

  var api = { compute: compute, edge: edge, buildSVG: buildSVG, wallPath: wallPath,
              kerfFromStrip: kerfFromStrip, kerfFromSquare: kerfFromSquare, LIMITS: LIMITS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.KerfCalc = api;
})(typeof window !== 'undefined' ? window : globalThis);
