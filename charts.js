/* Diagramme mit Chart.js – dunkles Theme, antippbar (Tooltips). */
(function (global) {
  'use strict';
  const reg = [];
  const C = global.Calc;
  const font = '-apple-system,BlinkMacSystemFont,"SF Pro Text","Inter","Segoe UI",Roboto,sans-serif';

  if (global.Chart) {
    Chart.defaults.locale = 'de-AT';
    Chart.defaults.color = '#8e8e93';
    Chart.defaults.font.family = font;
    Chart.defaults.font.size = 11;
    Chart.defaults.borderColor = 'rgba(255,255,255,.06)';
    Chart.defaults.animation.duration = 500;
  }

  const alpha = (hex, a) => {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
  };
  const short = d => { const x = C.parseDate(d); return x.getDate() + '.' + (x.getMonth() + 1) + '.'; };
  const long = d => C.parseDate(d).toLocaleDateString('de-AT', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const paceStr = kmh => { if (!kmh) return '–'; const s = Math.round(3600 / kmh); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + ' /km'; };

  const tooltip = {
    backgroundColor: 'rgba(36,36,40,.96)', borderColor: 'rgba(255,255,255,.12)', borderWidth: 1,
    titleColor: '#f5f5f7', bodyColor: '#d1d1d6', footerColor: '#8e8e93', padding: 12, cornerRadius: 12,
    titleFont: { weight: '700', size: 13 }, bodyFont: { size: 12 }, footerFont: { size: 11, weight: '500' },
    displayColors: false, caretSize: 6
  };
  const scales = (y = {}) => ({
    x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 6 }, border: { display: false } },
    y: Object.assign({ grid: { color: 'rgba(255,255,255,.06)' }, ticks: { maxTicksLimit: 5, padding: 6 }, border: { display: false } }, y)
  });

  function make(canvas, cfg) {
    const ch = new Chart(canvas.getContext('2d'), cfg);
    reg.push(ch);
    return ch;
  }
  function destroyAll() { while (reg.length) { try { reg.pop().destroy(); } catch (e) { /* egal */ } } }

  /* Verlauf eines Messwerts mit Baseline (gestrichelt) und Normalband (Fläche) */
  function metric(canvas, rows, o) {
    const many = rows.length > 35;
    const labels = rows.map(r => short(r.date));
    const fmt = o.fmt || (v => Math.round(v) + (o.unit ? ' ' + o.unit : ''));
    return make(canvas, {
      type: 'line',
      data: {
        labels,
        datasets: [
          { label: 'oben', data: rows.map(r => r.hi), borderWidth: 0, pointRadius: 0, pointHitRadius: 0, fill: false, spanGaps: true, tension: .35 },
          { label: 'Normalband', data: rows.map(r => r.lo), borderWidth: 0, pointRadius: 0, pointHitRadius: 0, fill: '-1', backgroundColor: alpha(o.color, .13), spanGaps: true, tension: .35 },
          { label: 'Baseline', data: rows.map(r => r.mean), borderColor: alpha(o.color, .55), borderDash: [4, 4], borderWidth: 1.5, pointRadius: 0, pointHitRadius: 0, spanGaps: true, tension: .35 },
          {
            label: o.label, data: rows.map(r => r.value), borderColor: o.color, borderWidth: 2.2, tension: .35, spanGaps: true,
            pointRadius: rows.map(r => r.sick ? 5 : many ? 0 : 3.5), pointHoverRadius: 7, pointHitRadius: 14,
            pointBackgroundColor: rows.map(r => r.sick ? '#ff453a' : o.color), pointBorderColor: '#121214', pointBorderWidth: 2,
            backgroundColor: ctx => { const { chartArea: a, ctx: c } = ctx.chart; if (!a) return 'transparent'; const g = c.createLinearGradient(0, a.top, 0, a.bottom); g.addColorStop(0, alpha(o.color, .18)); g.addColorStop(1, alpha(o.color, 0)); return g; },
            fill: o.area ? 'origin' : false
          }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: Object.assign({}, tooltip, {
            filter: it => it.datasetIndex === 3 && it.raw !== null,
            callbacks: {
              title: it => long(rows[it[0].dataIndex].date),
              label: it => (o.label + ': ' + fmt(it.raw)),
              afterLabel: it => { const r = rows[it.dataIndex]; return r.lo !== null ? `Band: ${fmt(r.lo)} – ${fmt(r.hi)}` : 'Baseline im Aufbau'; },
              footer: it => rows[it[0].dataIndex].sick ? 'als krank markiert' : ''
            }
          })
        },
        scales: scales(Object.assign({ suggestedMin: o.min, suggestedMax: o.max }, o.ticks ? { ticks: Object.assign({ maxTicksLimit: 5, padding: 6 }, o.ticks) } : {}))
      }
    });
  }

  /* Wochenbelastung als Balken */
  function load(canvas, weeks, color) {
    const last = weeks.length - 1;
    return make(canvas, {
      type: 'bar',
      data: {
        labels: weeks.map(w => short(w.week)),
        datasets: [{ data: weeks.map(w => w.load), backgroundColor: weeks.map((w, i) => i === last ? color : alpha(color, .45)), borderRadius: 6, borderSkipped: false, maxBarThickness: 34, categoryPercentage: .8, barPercentage: .9 }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: Object.assign({}, tooltip, {
            callbacks: {
              title: it => 'Woche ab ' + long(weeks[it[0].dataIndex].week),
              label: it => it.raw.toLocaleString('de-AT') + ' Punkte (Dauer × RPE)',
              footer: it => it[0].dataIndex === last ? 'laufende Woche' : ''
            }
          })
        },
        scales: scales({ beginAtZero: true })
      }
    });
  }

  /* Leistungskurve: Punkte = einzelne Läufe, Linie = gleitender Schnitt */
  function ef(canvas, runs, smooth, refHr) {
    const labels = runs.map(r => short(r.date));
    const pt = runs.map(r => C.kmhAtHr(r.ef, refHr));
    const sm = smooth.map(v => C.kmhAtHr(v, refHr));
    return make(canvas, {
      type: 'line',
      data: {
        labels,
        datasets: [
          { label: 'Trend', data: sm, borderColor: '#b8ff3c', borderWidth: 2.6, pointRadius: 0, pointHitRadius: 0, tension: .4, order: 1,
            fill: 'origin', backgroundColor: ctx => { const { chartArea: a, ctx: c } = ctx.chart; if (!a) return 'transparent'; const g = c.createLinearGradient(0, a.top, 0, a.bottom); g.addColorStop(0, 'rgba(184,255,60,.16)'); g.addColorStop(1, 'rgba(184,255,60,0)'); return g; } },
          { label: 'Lauf', data: pt, showLine: false, pointRadius: 4.5, pointHoverRadius: 8, pointHitRadius: 14, pointBackgroundColor: 'rgba(184,255,60,.35)', pointBorderColor: '#b8ff3c', pointBorderWidth: 1.5, order: 0 }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        interaction: { mode: 'nearest', intersect: false, axis: 'x' },
        plugins: {
          legend: { display: false },
          tooltip: Object.assign({}, tooltip, {
            filter: it => it.datasetIndex === 1,
            callbacks: {
              title: it => long(runs[it[0].dataIndex].date),
              label: it => { const r = runs[it.dataIndex]; return [`Tempo: ${paceStr(r.kmh)} (${r.kmh.toFixed(1).replace('.', ',')} km/h)`, `Ø Puls: ${r.hr} bpm`, `Effizienz: ${r.ef.toFixed(3).replace('.', ',')}`, `≙ ${it.raw.toFixed(1).replace('.', ',')} km/h bei Puls ${refHr}`]; },
              footer: it => { const n = runs[it[0].dataIndex].s.note; return n ? '„' + n + '“' : ''; }
            }
          })
        },
        scales: scales({ ticks: { maxTicksLimit: 5, padding: 6, callback: v => v.toFixed(1).replace('.', ',') } })
      }
    });
  }

  /* Zweiter Blick: Tempo bei ähnlichem Puls */
  function sameHr(canvas, runs) {
    const kmh = runs.map(r => r.kmh);
    const tr = C.smooth(kmh, 3);
    return make(canvas, {
      type: 'line',
      data: {
        labels: runs.map(r => short(r.date)),
        datasets: [
          { label: 'Trend', data: tr, borderColor: '#40d4ff', borderWidth: 2.4, pointRadius: 0, pointHitRadius: 0, tension: .4 },
          { label: 'Lauf', data: kmh, showLine: false, pointRadius: 4.5, pointHoverRadius: 8, pointHitRadius: 14, pointBackgroundColor: 'rgba(64,212,255,.35)', pointBorderColor: '#40d4ff', pointBorderWidth: 1.5 }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        interaction: { mode: 'nearest', intersect: false, axis: 'x' },
        plugins: {
          legend: { display: false },
          tooltip: Object.assign({}, tooltip, {
            filter: it => it.datasetIndex === 1,
            callbacks: {
              title: it => long(runs[it[0].dataIndex].date),
              label: it => { const r = runs[it.dataIndex]; return [`Tempo: ${paceStr(r.kmh)} (${r.kmh.toFixed(1).replace('.', ',')} km/h)`, `Ø Puls: ${r.hr} bpm`]; },
              footer: it => { const n = runs[it[0].dataIndex].s.note; return n ? '„' + n + '“' : ''; }
            }
          })
        },
        scales: scales({ ticks: { maxTicksLimit: 5, padding: 6, callback: v => v.toFixed(1).replace('.', ',') } })
      }
    });
  }

  global.Charts = { metric, load, ef, sameHr, destroyAll, alpha, paceStr, long, short };
})(window);
