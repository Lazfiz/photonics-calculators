// Direction C: the spectrum ribbon and wavelength-true accent colours. Needs ../shared/physics.js (window.Optics).
(function () {
  const LMIN = 180, LMAX = 1e6; // nm: 180 nm to 1 mm, the ICNIRP 2013 span
  const L0 = Math.log10(LMIN), L1 = Math.log10(LMAX);
  const PAPER = [251, 250, 247];
  let uid = 0;

  const rgbArr = (s) => s.match(/\d+/g).slice(0, 3).map(Number);
  function lum(c) {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  }
  function contrast(a, b) { const A = lum(a), B = lum(b); return (Math.max(A, B) + 0.05) / (Math.min(A, B) + 0.05); }

  /** Pure spectral colour, and the same hue darkened until it reaches `target` contrast on the paper. */
  function accentFor(nm, target) {
    target = target || 4.6;
    const pure = rgbArr(Optics.wavelengthToRGB(nm));
    let k = 1, c = pure.slice();
    while (contrast(c, PAPER) < target && k > 0) { k -= 0.01; c = pure.map((v) => Math.round(v * k)); }
    return { pure: `rgb(${pure.join(', ')})`, text: `rgb(${c.join(', ')})`, ratio: contrast(c, PAPER), pureRatio: contrast(pure, PAPER) };
  }
  function applyAccent(nm) {
    const a = accentFor(nm);
    const s = document.documentElement.style;
    s.setProperty('--beam', a.pure);
    s.setProperty('--accent', a.text);
    return a;
  }
  const fmtNm = (nm) => (Math.round(nm * 10) / 10).toString();

  /** CSS gradient of the spectrum between lo and hi nm (linear in λ). */
  function cssSpectrum(lo, hi) {
    const stops = [];
    for (let nm = lo; nm <= hi + 0.01; nm += 5) stops.push(`${Optics.wavelengthToRGB(nm)} ${(((nm - lo) / (hi - lo)) * 100).toFixed(2)}%`);
    return `linear-gradient(to right, ${stops.join(', ')})`;
  }

  let ctx;
  function textW(str, font) {
    ctx = ctx || document.createElement('canvas').getContext('2d');
    ctx.font = font;
    return ctx.measureText(str).width;
  }
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const fmtLen = (nm) => (nm >= 1e6 ? nm / 1e6 + ' mm' : nm >= 1e3 ? +(nm / 1e3).toPrecision(3) + ' µm' : nm + ' nm');

  /**
   * Draw a log-scale spectrum ribbon, 180 nm to 1 mm, into host.
   * opts: marker (nm), brackets [{lo, hi, label}], zoom [lo, hi] (connectors to a linear strip below), rows (home chapters).
   */
  function ribbon(host, opts) {
    opts = Object.assign({}, opts);
    const id = 'rb' + ++uid;

    function draw() {
      const W = Math.max(260, Math.floor(host.clientWidth));
      const narrow = W < 620;
      const X = (nm) => ((Math.log10(nm) - L0) / (L1 - L0)) * W;
      const o = [];
      let y = 0;

      // marker label space
      const mk = opts.marker != null;
      if (mk) y += 24;
      const bandY = y + 12; y += 18;
      const barT = y, barH = 16, barB = y + barH; y = barB;

      // defs: hatches for UV, spectrum gradient for the visible band, grey ramp for IR-C
      const vis = [];
      for (let nm = 400; nm <= 780; nm += 4) vis.push(`<stop offset="${((X(nm) - X(400)) / (X(780) - X(400))).toFixed(4)}" stop-color="${Optics.wavelengthToRGB(nm)}"/>`);
      const hatch = (n, s) => `<pattern id="${id}${n}" width="${s}" height="${s}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${s}" height="${s}" fill="#fbfaf7"/><line x1="0" y1="0" x2="0" y2="${s}" stroke="#1d1d1f" stroke-width="0.9"/></pattern>`;
      o.push(`<defs>${hatch('uc', 3)}${hatch('ub', 4.5)}${hatch('ua', 6.5)}
        <linearGradient id="${id}vis">${vis.join('')}</linearGradient>
        <linearGradient id="${id}visr" gradientUnits="userSpaceOnUse" x1="${X(400)}" x2="${X(780)}">${vis.join('')}</linearGradient>
        <linearGradient id="${id}irc"><stop offset="0" stop-color="#c4c2bb"/><stop offset="1" stop-color="#ecebe5"/></linearGradient></defs>`);

      // rows background: decade grid and a faint column of real light behind the chapter rows
      const rows = opts.rows || [];
      const rowH = 30, rowsT = barB + 34 + (opts.brackets ? opts.brackets.length * 26 : 0);
      const rowsB = rowsT + rows.length * rowH + 4;
      if (rows.length) {
        o.push(`<rect x="${X(400)}" y="${barB}" width="${X(780) - X(400)}" height="${rowsB - barB}" fill="url(#${id}visr)" opacity="0.13"/>`);
        [1e3, 1e4, 1e5].forEach((nm) => o.push(`<line x1="${X(nm)}" x2="${X(nm)}" y1="${barB}" y2="${rowsB}" stroke="#e4e1d9" stroke-width="1"/>`));
      }

      // the bar
      const bands = [
        [180, 280, `url(#${id}uc)`, 'UV-C, 180–280 nm'], [280, 315, `url(#${id}ub)`, 'UV-B, 280–315 nm'], [315, 400, `url(#${id}ua)`, 'UV-A, 315–400 nm'],
        [400, 780, `url(#${id}vis)`, 'Visible, 400–780 nm'], [780, 1400, '#77756f', 'IR-A, 780 nm – 1.4 µm'],
        [1400, 3000, '#a19f98', 'IR-B, 1.4–3 µm'], [3000, 1e6, `url(#${id}irc)`, 'IR-C, 3 µm – 1 mm'],
      ];
      bands.forEach(([a, b, fill, t]) => o.push(`<rect x="${X(a)}" y="${barT}" width="${X(b) - X(a)}" height="${barH}" fill="${fill}"><title>${t}</title></rect>`));
      [280, 315, 400, 780, 1400, 3000].forEach((nm) => o.push(`<line x1="${X(nm)}" x2="${X(nm)}" y1="${barT}" y2="${barB}" stroke="#1d1d1f" stroke-width="0.6"/>`));
      o.push(`<rect x="0.5" y="${barT + 0.5}" width="${W - 1}" height="${barH - 1}" fill="none" stroke="#1d1d1f" stroke-width="1"/>`);

      // span highlighted on the bar itself
      if (opts.highlight) {
        const [a, b] = opts.highlight;
        o.push(`<rect x="${X(a)}" y="${barT - 2}" width="${X(b) - X(a)}" height="${barH + 4}" fill="none" stroke="#1d1d1f" stroke-width="2.5"/>`);
      }

      // marker line and triangle: under the band names, which carry a paper halo
      if (mk) {
        const m = Math.min(LMAX, Math.max(LMIN, opts.marker)), mx = X(m);
        o.push(`<line x1="${mx}" x2="${mx}" y1="22" y2="${barB + 4}" stroke="#1d1d1f" stroke-width="1.5"/>`);
        o.push(`<path d="M${mx - 6} 13 H${mx + 6} L${mx} 23 Z" fill="${Optics.wavelengthToRGB(m)}" stroke="#1d1d1f" stroke-width="0.8"/>`);
      }

      // band names above the bar
      if (narrow) {
        o.push(`<text class="t-band halo" x="0" y="${bandY}">UV</text><text class="t-band halo" x="${X(400) + 1}" y="${bandY}">visible</text>`);
        o.push(`<text class="t-band halo" x="${(X(780) + W) / 2}" y="${bandY}" text-anchor="middle">infrared</text>`);
      } else {
        [['ultraviolet', 180, 400], ['visible', 400, 780], ['IR-A', 780, 1400], ['IR-B', 1400, 3000], ['IR-C · far infrared', 3000, 1e6]]
          .forEach(([t, a, b]) => o.push(`<text class="t-band halo" x="${(X(a) + X(b)) / 2}" y="${bandY}" text-anchor="middle">${t}</text>`));
      }

      // ticks under the bar
      for (let k = 2; k <= 6; k++) for (let m = 1; m <= 9; m++) {
        const nm = m * Math.pow(10, k);
        if (nm < LMIN || nm > LMAX) continue;
        const major = m === 1;
        o.push(`<line x1="${X(nm)}" x2="${X(nm)}" y1="${barB}" y2="${barB + (major ? 6 : 3)}" stroke="#1d1d1f" stroke-width="${major ? 1 : 0.6}"/>`);
      }
      const tl = [[180, '180 nm', 'start'], [1e3, '1 µm', 'middle'], [1e4, '10 µm', 'middle'], [1e5, '100 µm', 'middle'], [1e6, '1 mm', 'end']];
      if (!narrow) tl.splice(1, 0, [400, '400 nm', 'middle']);
      tl.forEach(([nm, t, an]) => o.push(`<text class="t-tick halo" x="${Math.min(W, Math.max(0, X(nm)))}" y="${barB + 18}" text-anchor="${an}">${t}</text>`));
      y = barB + 24;

      // brackets: spans the page is about
      (opts.brackets || []).forEach((b, i) => {
        const by = y + 8, x1 = X(b.lo), x2 = X(b.hi);
        o.push(`<path d="M${x1 + 0.75} ${by - 5} V${by} H${x2 - 0.75} V${by - 5}" fill="none" stroke="#1d1d1f" stroke-width="${i ? 1 : 1.5}"/>`);
        const font = 'italic 13px Spectral, Georgia, serif';
        const tw = textW(b.label, font);
        let cx = (x1 + x2) / 2 - tw / 2;
        cx = Math.max(0, Math.min(W - tw, cx));
        o.push(`<text class="t-brk halo" x="${cx}" y="${by + 15}">${esc(b.label)}</text>`);
        y += 26;
      });

      // zoom: connectors from a span of the log bar to a full-width linear strip below
      if (opts.zoom) {
        const [a, b] = opts.zoom, zb = y + 22;
        o.push(`<path d="M${X(a)} ${barB} L0 ${zb} H${W} L${X(b)} ${barB} Z" fill="url(#${id}visr)" opacity="0.10"/>`);
        o.push(`<path d="M${X(a)} ${barB} L0 ${zb} M${X(b)} ${barB} L${W} ${zb}" stroke="#1d1d1f" stroke-width="0.7" fill="none"/>`);
        y = zb;
      }

      // chapter rows (home)
      if (rows.length) {
        y = rowsT;
        const rf = '13.5px Spectral, Georgia, serif';
        rows.forEach((r, i) => {
          const ty = y + 13, ly = y + 20;
          const spans = (r.core || []).concat(r.ext || []), pts = r.points || [];
          let lo = r.any ? LMIN : Math.min(...spans.map((s) => s[0]).concat(pts));
          let hi = r.any ? LMAX : Math.max(...spans.map((s) => s[1]).concat(pts));
          if (r.core && r.core.length) { lo = Math.min(lo, r.core[0][0]); }
          const label = `${r.n}  ${r.label}`;
          const tw = textW(label, rf) + 8;
          const g = [];
          g.push(`<rect class="hit" x="0" y="${y}" width="${W}" height="${rowH}" fill="transparent"/>`);
          if (r.any) g.push(`<line x1="0" x2="${W}" y1="${ly}" y2="${ly}" stroke="#1d1d1f" stroke-width="1.2" stroke-dasharray="1.5 3.5"/>`);
          (r.ext || []).forEach(([a, b]) => g.push(`<line x1="${X(a)}" x2="${X(b)}" y1="${ly}" y2="${ly}" stroke="#1d1d1f" stroke-width="1"/><line x1="${X(a)}" x2="${X(a)}" y1="${ly - 3}" y2="${ly + 3}" stroke="#1d1d1f"/><line x1="${X(b)}" x2="${X(b)}" y1="${ly - 3}" y2="${ly + 3}" stroke="#1d1d1f"/>`));
          (r.core || []).forEach(([a, b]) => g.push(`<rect x="${X(a)}" y="${ly - 3}" width="${Math.max(2, X(b) - X(a))}" height="6" fill="#1d1d1f"/>`));
          pts.forEach((p) => {
            g.push(`<circle cx="${X(p)}" cy="${ly}" r="4" fill="#1d1d1f"/>`);
          });
          // label: start at the span, or end-anchored when it would run off the right edge
          let lx = X(lo);
          if (lx + tw > W) lx = Math.max(0, X(hi) - tw);
          g.push(`<text class="t-row halo" x="${lx}" y="${ty}"><tspan class="n">${r.n}</tspan> ${esc(r.label)}</text>`);
          if (r.note && !narrow) {
            const nx = lx + tw + 6;
            if (nx + textW(r.note, 'italic 12px Spectral') < W) g.push(`<text class="t-note halo" x="${nx}" y="${ty}">${esc(r.note)}</text>`);
          }
          o.push(`<a href="${r.href}" aria-label="Chapter ${r.n}, ${esc(r.label)}: ${esc(r.range)}">${g.join('')}<title>${esc(r.label)}: ${esc(r.range)}</title></a>`);
          y += rowH;
        });
        y += 4;
      }

      // marker label last, so it sits on top
      if (mk) {
        const m = Math.min(LMAX, Math.max(LMIN, opts.marker)), mx = X(m);
        const lab = `λ ${fmtNm(m)} nm`;
        const tw = textW(lab, '500 11.5px "JetBrains Mono", monospace');
        const lx = Math.max(0, Math.min(W - tw, mx - tw / 2));
        o.push(`<text class="t-mark" x="${lx}" y="11">${lab}</text>`);
      }

      const H = Math.ceil(y + 2);
      host.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.label || 'Electromagnetic spectrum, 180 nm to 1 mm, log scale')}">${o.join('')}</svg>`;
    }

    let last = 0;
    const ro = new ResizeObserver(() => { const w = host.clientWidth; if (w !== last) { last = w; draw(); } });
    ro.observe(host);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
    draw();
    return { setMarker(nm) { opts.marker = nm; draw(); }, redraw: draw };
  }

  window.Spectral = { ribbon, accentFor, applyAccent, cssSpectrum, contrast, rgbArr, PAPER, fmtLen, fmtNm, esc, LMIN, LMAX };
})();
