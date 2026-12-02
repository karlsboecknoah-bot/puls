/* Puls – Oberfläche */
(function () {
  'use strict';
  const C = window.Calc, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const VERSION = '1.1.1';
  let S = null;
  const ui = { tab: 'heute', range: '4w', efView: 'ef', efCenter: null, ciDate: null };

  /* =================================================================
     ZUSTAND & SPEICHERN
     ================================================================= */
  const freshState = () => ({
    version: 1, profile: null, checkins: {}, sessions: [], weightLog: [], demo: false, lastExport: null,
    settings: { params: {}, reminders: { morning: '07:30', eveningOn: true, evening: '20:00', notify: false }, dismissed: {} }
  });
  const P = () => Object.assign({}, C.DEFAULT_PARAMS, S.settings.params);
  let saveT = null;
  function save() {
    clearTimeout(saveT);
    saveT = setTimeout(() => DB.saveState(S).catch(() => toast('Speichern fehlgeschlagen', true)), 150);
  }

  /* =================================================================
     HILFEN
     ================================================================= */
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = v => { if (v === '' || v == null) return null; const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : null; };
  const de = (v, d = 0) => v == null ? '–' : Number(v).toLocaleString('de-AT', { minimumFractionDigits: d, maximumFractionDigits: d });
  const longDate = d => C.parseDate(d).toLocaleDateString('de-AT', { weekday: 'long', day: 'numeric', month: 'long' });
  const shortDate = d => C.parseDate(d).toLocaleDateString('de-AT', { weekday: 'short', day: 'numeric', month: 'numeric' });
  function dayLabel(d) {
    const T = C.today();
    if (d === T) return 'Heute';
    if (d === C.addDays(T, -1)) return 'Gestern';
    return shortDate(d);
  }
  // Dauer: "45" = 45 min, "45:30" = 45 min 30 s, "1:05:00" = 1 h 5 min
  function parseDuration(s) {
    s = String(s || '').trim(); if (!s) return null;
    const p = s.split(':').map(x => parseFloat(x.replace(',', '.')));
    if (p.some(x => !isFinite(x))) return null;
    if (p.length === 1) return p[0];
    if (p.length === 2) return p[0] + p[1] / 60;
    if (p.length === 3) return p[0] * 60 + p[1] + p[2] / 60;
    return null;
  }
  function fmtDur(min) {
    if (!C.isNum(min)) return '';
    const t = Math.round(min * 60), h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60;
    return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
  }
  function parsePace(s) {
    s = String(s || '').trim(); if (!s) return null;
    const p = s.split(':').map(Number);
    if (p.length === 2 && p.every(isFinite)) return p[0] * 60 + p[1];
    const n = num(s); return n ? n * 60 : null;
  }
  const fmtPace = sec => C.isNum(sec) ? `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}` : '';
  const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isStandalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const nowHM = () => { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };

  const LVL_TXT = { ok: 'im Band', better: 'besser als Band', slight: 'leicht außerhalb', noticeable: 'spürbar daneben', strong: 'deutlich daneben', missing: 'nicht eingetragen' };
  const COLORS = { rhr: '#ff375f', hrv: '#40d4ff', sleep: '#7d7aff', sleepScore: '#bf5af2', mood: '#ff9f0a', load: '#0a84ff' };
  const MOOD = ['', 'mies', 'schlapp', 'okay', 'gut', 'top'];
  const STRESS = ['', 'entspannt', 'leicht', 'mittel', 'hoch', 'sehr hoch'];
  const TYPES = { locker: 'Lockerer Dauerlauf', tempo: 'Tempodauerlauf', intervall: 'Intervall', wettkampf: 'Wettkampf' };
  const SPORTS = ['Laufen', 'Radfahren', 'Schwimmen', 'Kraft', 'Wandern', 'Sonstiges'];
  const RPE = ['', 'sehr, sehr leicht', 'leicht', 'moderat', 'etwas schwer', 'schwer', 'schwer+', 'sehr schwer', 'sehr schwer+', 'fast maximal', 'maximal'];
  const FEEL = ['', 'zäh', 'mühsam', 'okay', 'gut', 'super'];

  const ICON = {
    Laufen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="14" cy="4.5" r="2"/><path d="M8 21l3-6 3 2v4M6 11l3-3 4 1 2 3 3 1M11 15l-2-4"/></svg>',
    Radfahren: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="5.5" cy="17" r="3.5"/><circle cx="18.5" cy="17" r="3.5"/><path d="M5.5 17l4-8h6l3 8M9.5 9L8 6H6M12 17l3-8"/></svg>',
    Schwimmen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 18c2 0 2-1.5 4-1.5S8 18 10 18s2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5"/><circle cx="16" cy="7" r="2"/><path d="M4 13l5-4 3 2 3-2"/></svg>',
    Kraft: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 7v10M18 7v10M3 9v6M21 9v6M6 12h12"/></svg>',
    Wandern: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20l6-10 4 6 3-4 5 8z"/></svg>',
    Sonstiges: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/></svg>'
  };

  /* =================================================================
     TOAST, SHEET, INFO
     ================================================================= */
  let toastT = null;
  function toast(msg, bad) {
    const t = $('#toast');
    t.innerHTML = `<i style="${bad ? 'background:#ff453a' : ''}">${bad ? '!' : '✓'}</i><span></span>`;
    t.querySelector('span').textContent = msg;
    t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2400);
  }
  function openSheet(html, mount) {
    const sh = $('#sheet'), sc = $('#scrim');
    sh.innerHTML = `<button class="close" data-act="closeSheet" aria-label="Schließen">✕</button><div class="grabber"></div>` + html;
    sh.classList.remove('hidden'); sc.classList.remove('hidden');
    requestAnimationFrame(() => { sh.classList.add('show'); sc.classList.add('show'); });
    sh.scrollTop = 0;
    if (mount) mount(sh);
  }
  function closeSheet() {
    const sh = $('#sheet'), sc = $('#scrim');
    sh.classList.remove('show'); sc.classList.remove('show');
    setTimeout(() => { sh.classList.add('hidden'); sc.classList.add('hidden'); sh.innerHTML = ''; }, 300);
  }
  function info(key) {
    const it = window.INFO[key]; if (!it) return;
    const ev = it.evidence.map(([k, t]) => `<div class="ev"><span class="k">${esc(k)}</span><p>${esc(t)}</p></div>`).join('');
    openSheet(`<h2>${esc(it.title)}</h2><h4>So wird gerechnet</h4>${it.calc}
      ${ev ? `<h4>Studienhintergrund & Art der Evidenz</h4>${ev}` : ''}
      ${it.caveat ? `<div class="note amber" style="margin-top:16px"><div class="ic">!</div><p>${esc(it.caveat)}</p></div>` : ''}`);
  }
  function confirmSheet(title, text, actions) {
    openSheet(`<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="sheet-acts">${actions.map((a, i) => `<button class="btn ${a.cls || ''}" data-i="${i}">${esc(a.label)}</button>`).join('')}</div>`, sh => {
      sh.querySelectorAll('[data-i]').forEach(b => b.addEventListener('click', () => { const a = actions[+b.dataset.i]; closeSheet(); if (a.fn) a.fn(); }));
    });
  }
  const infoBtn = k => `<button class="info-btn" data-act="info" data-k="${k}" aria-label="Info: Rechenweg und Studienlage">i</button>`;

  /* =================================================================
     ROUTING
     ================================================================= */
  const TABS = ['heute', 'checkin', 'training', 'mehr'];
  function go(tab) { if (location.hash !== '#' + tab) location.hash = tab; else render(); }
  function render() {
    Charts.destroyAll();
    const v = $('#view');
    if (!S.profile) { $('#tabbar').classList.add('hidden'); v.innerHTML = viewOnboarding(); return; }
    $('#tabbar').classList.remove('hidden');
    const h = location.hash.slice(1);
    ui.tab = TABS.includes(h) ? h : 'heute';
    $$('#tabbar button').forEach(b => b.classList.toggle('on', b.dataset.tab === ui.tab));
    v.classList.remove('view'); void v.offsetWidth; v.classList.add('view');
    if (ui.tab === 'heute') { v.innerHTML = viewToday(); mountToday(); }
    if (ui.tab === 'checkin') { v.innerHTML = viewCheckin(); mountCheckin(); }
    if (ui.tab === 'training') { v.innerHTML = viewTraining(); }
    if (ui.tab === 'mehr') { v.innerHTML = viewMore(); }
    window.scrollTo({ top: 0 });
  }

  /* =================================================================
     ONBOARDING / PROFIL
     ================================================================= */
  function profileFields(p) {
    p = p || {};
    const est = p.age ? C.estimateHrMax(p.age) : null;
    return `
      <div class="row2">
        <div class="field"><label for="pAge">Alter</label><input class="inp" id="pAge" inputmode="numeric" placeholder="z. B. 19" value="${esc(p.age ?? '')}"></div>
        <div class="field"><label>Biologisches Geschlecht</label><div class="seg choice" id="pSex" style="min-height:52px">
          <button type="button" data-v="m" class="${p.sex === 'm' ? 'on' : ''}">männlich</button><button type="button" data-v="w" class="${p.sex === 'w' ? 'on' : ''}">weiblich</button></div></div>
      </div>
      <div class="row2">
        <div class="field"><label for="pH">Größe <span class="faint">cm</span></label><input class="inp" id="pH" inputmode="numeric" placeholder="182" value="${esc(p.height ?? '')}"></div>
        <div class="field"><label for="pW">Gewicht <span class="faint">kg · optional</span></label><input class="inp" id="pW" inputmode="decimal" placeholder="74" value="${esc(p.weight ?? '')}"></div>
      </div>
      <div class="field"><label for="pMax">Maximalpuls <span class="faint">optional · aus einem harten Lauf</span></label>
        <input class="inp" id="pMax" inputmode="numeric" placeholder="${est ? 'leer = Schätzung ' + est : 'z. B. 198'}" value="${esc(p.hrMax ?? '')}">
        <span class="hint" id="pMaxHint">Kennst du ihn nicht, schätzt die App ihn aus dem Alter (208 − 0,7 × Alter) und markiert ihn als Schätzung.</span></div>
      <div class="row2">
        <div class="field"><label for="pRuns">Läufe pro Woche</label><input class="inp" id="pRuns" inputmode="numeric" placeholder="3" value="${esc(p.runsPerWeek ?? '')}"></div>
        <div class="field"><label for="pSince">Regelmäßig seit</label><input class="inp" id="pSince" type="month" value="${esc(p.trainingSince ?? '')}"></div>
      </div>
      <div class="err" id="pErr"></div>`;
  }
  function readProfile(prev) {
    const age = num($('#pAge').value), sexB = $('#pSex .on'), height = num($('#pH').value);
    const err = [];
    if (!age || age < 12 || age > 99) err.push('Alter');
    if (!sexB) err.push('Geschlecht');
    if (!height || height < 120 || height > 230) err.push('Größe');
    const weight = num($('#pW').value), hrMax = num($('#pMax').value), runs = num($('#pRuns').value);
    if (weight !== null && (weight < 30 || weight > 250)) err.push('Gewicht');
    if (hrMax !== null && (hrMax < 140 || hrMax > 230)) err.push('Maximalpuls (140–230)');
    if (err.length) { $('#pErr').textContent = 'Bitte prüfen: ' + err.join(', '); return null; }
    return Object.assign({}, prev || {}, {
      age, sex: sexB.dataset.v, height, weight, hrMax, runsPerWeek: runs, trainingSince: $('#pSince').value || null,
      createdAt: (prev && prev.createdAt) || C.today()
    });
  }
  function viewOnboarding() {
    return `<div class="onb">
      <img class="logo" src="icon-192.png" alt="">
      <h1>Wie bereit bist du heute?</h1>
      <p class="lead">Puls vergleicht deine Garmin-Werte mit deiner persönlichen Baseline, warnt früh vor Infekt und Übertraining und zeigt, wie deine Laufform wächst. Alles bleibt auf deinem Gerät.</p>
      <div class="feat">
        <div><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg><div><b>Tägliche Ampel</b><span>Check-in in unter einer Minute, Ergebnis mit Begründung in Worten.</span></div></div>
        <div><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3l9 16H3z"/><path d="M12 10v4M12 17v.5"/></svg><div><b>Frühwarnung</b><span>Nur wenn mehrere Signale gleichzeitig abweichen – als Hinweis, nie als Diagnose.</span></div></div>
        <div><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 17l5-5 4 3 8-8M15 7h5v5"/></svg><div><b>Leistungskurve</b><span>Tempo im Verhältnis zum Puls aus deinen lockeren Läufen.</span></div></div>
      </div>
      <div class="card"><div class="card-head"><h3>Dein Profil</h3></div><div class="form">${profileFields(null)}</div>
        <div style="display:grid;gap:10px;margin-top:18px">
          <button class="btn primary block" data-act="saveOnboarding">Los geht's</button>
          <button class="btn block" data-act="loadDemo">Erst mit Demodaten ausprobieren</button>
        </div></div>
      <p class="caveat" style="text-align:center;margin:18px 0 0">Ein Hilfsmittel, kein Medizinprodukt.</p>
    </div>`;
  }

  /* =================================================================
     HEUTE (Dashboard)
     ================================================================= */
  function ringSVG(status) {
    const r = 84, Cc = 2 * Math.PI * r, sweep = 260, gap = 14, seg = (sweep - 2 * gap) / 3;
    const cap = 8 / Cc * 360;
    const segs = [['red', '#ff453a'], ['yellow', '#ffd60a'], ['green', '#30d158']];
    return `<svg viewBox="0 0 200 172" aria-hidden="true">${segs.map(([k, col], i) => {
      const start = 140 + i * (seg + gap) + cap, len = (seg - 2 * cap) / 360 * Cc;
      return `<circle class="arc ${status === k ? 'on' : ''}" cx="100" cy="100" r="${r}" stroke="${col}" style="color:${col}" stroke-dasharray="${len} ${Cc}" transform="rotate(${start} 100 100)"/>`;
    }).join('')}</svg>`;
  }
  function banners() {
    const T = C.today(), out = [], p = S.profile, rem = S.settings.reminders, dis = S.settings.dismissed || {};
    if (S.demo) out.push(`<div class="note lime"><div class="ic">D</div><div><b>Demo-Modus</b><p>Das sind Beispieldaten zum Ausprobieren.</p><div class="acts"><button class="btn sm" data-act="endDemo">Demo beenden & eigenes Profil anlegen</button></div></div></div>`);
    if (!S.checkins[T] || !C.isNum(S.checkins[T].mood)) {
      out.push(`<div class="note lime"><div class="ic">+</div><div><b>${nowHM() >= rem.morning ? 'Morgen-Check-in fehlt' : 'Noch kein Check-in für heute'}</b><p>Ruhepuls, HRV, Schlaf und Morgengefühl – dauert unter einer Minute.</p><div class="acts"><button class="btn primary sm" data-act="ci" data-d="${T}">Jetzt eintragen</button></div></div></div>`);
    }
    const start = p.createdAt > C.addDays(T, -7) ? p.createdAt : C.addDays(T, -7);
    const miss = [];
    for (let d = start; d < T; d = C.addDays(d, 1)) if (!S.checkins[d]) miss.push(d);
    if (miss.length) out.push(`<div class="note amber"><div class="ic">!</div><div><b>${miss.length === 1 ? '1 Tag' : miss.length + ' Tage'} ohne Check-in</b><p>Nachtragen hält deine Baseline genau.</p><div class="acts">${miss.slice(-5).map(d => `<button class="chip miss" data-act="ci" data-d="${d}">${esc(dayLabel(d))}</button>`).join('')}</div></div></div>`);
    if (rem.eveningOn && nowHM() >= rem.evening && !S.sessions.some(s => s.date === T) && dis.evening !== T) {
      out.push(`<div class="note blue"><div class="ic">↻</div><div><b>Heute trainiert?</b><p>Trag die Einheit ein, solange du die Werte noch weißt.</p><div class="acts"><button class="btn sm primary" data-act="newSession">Einheit eintragen</button><button class="btn sm" data-act="dismissEvening">Heute nicht</button></div></div></div>`);
    }
    const days = Object.keys(S.checkins).length;
    if (!S.demo && days >= 7 && (!S.lastExport || C.daysBetween(S.lastExport.slice(0, 10), T) > 7) && dis.backup !== T) {
      out.push(`<div class="note blue"><div class="ic">⇩</div><div><b>Zeit für ein Backup</b><p>${S.lastExport ? 'Letzte Sicherung vor ' + C.daysBetween(S.lastExport.slice(0, 10), T) + ' Tagen.' : 'Noch nie gesichert.'} Wird der Browser-Speicher geleert, sind die Daten sonst weg.</p><div class="acts"><button class="btn sm primary" data-act="export">Jetzt exportieren</button><button class="btn sm" data-act="dismissBackup">Später</button></div></div></div>`);
    }
    if (isIOS() && !isStandalone() && dis.install !== 'x') {
      out.push(`<div class="note blue"><div class="ic">⬆</div><div><b>Als App installieren</b><p>In Safari auf <b style="display:inline">Teilen</b> und dann <b style="display:inline">Zum Home-Bildschirm</b> tippen – dann startet Puls wie eine echte App, auch offline.</p><div class="acts"><button class="btn sm" data-act="dismissInstall">Ausblenden</button></div></div></div>`);
    }
    return out.length ? `<div class="stack-gap">${out.join('')}</div>` : '';
  }
  function tile(key, label, ev, unitFmt, color) {
    const c = S.checkins[C.today()];
    let big = '–', d = 'nicht eingetragen', bar = '';
    if (ev && ev.level !== 'missing') {
      big = unitFmt(ev.value);
      if (ev.source === 'baseline') {
        const diff = ev.value - ev.mean;
        const ds = key === 'sleep' ? (diff >= 0 ? '+' : '−') + Math.abs(Math.round(diff)) + ' min' : (diff >= 0 ? '+' : '−') + de(Math.abs(diff), key === 'mood' ? 1 : 0);
        d = `${ds} zur Baseline · ${LVL_TXT[ev.level]}`;
        bar = bandBar(ev, color);
      } else d = `Baseline im Aufbau · ${ev.level === 'ok' ? 'im Normbereich' : 'außerhalb Norm'}`;
    } else if (key === 'mood' && c && C.isNum(c.mood)) { big = c.mood; d = MOOD[c.mood]; }
    return `<button class="tile" data-act="info" data-k="${key}"><span class="t">${label}<i class="lvl ${ev ? ev.level : ''}"></i></span><span class="big">${big}</span><span class="d">${esc(d)}</span>${bar}</button>`;
  }
  function bandBar(ev, color) {
    const sdv = (ev.hi - ev.mean) / (P().swcFactor || 0.5);
    const lo = ev.mean - 3 * sdv, hi = ev.mean + 3 * sdv;
    const pos = v => Math.max(0, Math.min(100, (v - lo) / (hi - lo) * 100));
    return `<span class="bandbar"><span class="b" style="left:${pos(ev.lo)}%;width:${pos(ev.hi) - pos(ev.lo)}%"></span><span class="m" style="left:${pos(ev.value)}%;background:${color}"></span></span>`;
  }
  function rangeFrom() {
    const T = C.today();
    if (ui.range === '7d') return C.addDays(T, -6);
    if (ui.range === '4w') return C.addDays(T, -27);
    if (ui.range === '3m') return C.addDays(T, -89);
    const ds = Object.keys(S.checkins).concat(S.sessions.map(s => s.date)).sort();
    return ds[0] && ds[0] < C.addDays(T, -6) ? ds[0] : C.addDays(T, -6);
  }
  function chartCard(key, title, color, infoKey) {
    return `<div class="card"><div class="card-head"><h3><span class="dot" style="background:${color}"></span>${title}</h3>${infoBtn(infoKey)}</div>
      <div class="chart"><canvas id="ch-${key}"></canvas></div>
      <div class="legend"><span><i style="background:${color}"></i>Wert</span><span><i style="background:${Charts.alpha(color, .25)}"></i>Normalband</span><span><i style="background:none;border-top:2px dashed ${Charts.alpha(color, .7)};height:0"></i>Baseline</span></div></div>`;
  }
  /* Datenstand: wie lange noch eintragen, bis die Ergebnisse genau sind */
  function progressCard() {
    const T = C.today(), Pp = P();
    const need = Pp.goodBaselineDays, min = Pp.minBaselineDays;
    let n = 0;
    for (let i = 0; i < Pp.sdWindowDays; i++) {
      const c = S.checkins[C.addDays(T, -i)];
      if (c && !(Pp.excludeSickFromBaseline && c.sick) && C.METRIC_KEYS.some(k => C.metricValue(c, k) !== null)) n++;
    }
    n = Math.min(n, need);
    const todayDone = !!(S.checkins[T] && C.METRIC_KEYS.some(k => C.metricValue(S.checkins[T], k) !== null));
    const left = need - n;
    const eta = left ? C.addDays(T, todayDone ? left : left - 1) : T;
    const first = S.sessions.length ? S.sessions.reduce((m, s) => s.date < m ? s.date : m, S.sessions[0].date) : null;
    const loadDays = first ? Math.min(20, C.daysBetween(first, T)) : 0;
    const runs = C.efRuns(S, Pp).length, runNeed = Pp.efSmoothRuns;
    const L = C.learning(S, Pp);
    const baseOk = left === 0, loadOk = loadDays >= 20, efOk = runs >= runNeed;
    if (baseOk && loadOk && efOk) return '';
    const pct = v => Math.round(Math.max(0, Math.min(1, v)) * 100) + '%';
    const etaTxt = C.parseDate(eta).toLocaleDateString('de-AT', { weekday: 'short', day: 'numeric', month: 'short' });
    const headTxt = baseOk ? 'Deine Baseline ist stabil.'
      : n < min ? `Noch ${min - n} Check-in${min - n === 1 ? '' : 's'}, dann rechnet die Ampel mit deinen eigenen Werten statt mit groben Normwerten.`
      : `Die Ampel nutzt schon deine Baseline, aber noch vorläufig.`;
    const row = (label, val, p, sub) => `<div class="prow"><span>${label}</span><b class="num">${val}</b><span class="mini"><i style="--w:${pct(p)}"></i></span>${sub ? `<span class="faint small" style="grid-column:1/-1">${sub}</span>` : ''}</div>`;
    return `<div class="card prog"><div class="card-head"><h3>Datenstand</h3>${infoBtn('baseline')}</div>
      <div class="kpi"><span class="big">${n}</span><span class="u">von ${need} Check-ins für genaue Ergebnisse</span></div>
      <div class="pbar ${baseOk ? 'done' : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="${need}" aria-valuenow="${n}"><i style="--w:${pct(n / need)}"></i><span class="mk" style="left:${pct(min / need)}"></span></div>
      <div class="pscale"><span>0</span><span style="left:${pct(min / need)}">${min} · Ampel persönlich</span><span class="r">${need} · stabil</span></div>
      <p class="muted" style="margin:10px 0 0;font-size:15px">${headTxt}${left ? ` Noch <b style="color:var(--ink)">${left} Check-in${left === 1 ? '' : 's'}</b> bis zu stabilen Ergebnissen – bei täglichem Eintragen bist du ca. am <b style="color:var(--ink)">${esc(etaTxt)}</b> so weit.` : ''}</p>
      ${row('Belastungsvergleich', first ? `${loadDays}/20 Tage` : '–', loadDays / 20, !first ? 'Trag deine erste Einheit ein.' : loadOk ? '' : `Noch ${20 - loadDays} Tage, dann vergleicht die App mit deinen Vorwochen.`)}
      ${row('Leistungskurve', `${Math.min(runs, runNeed)}/${runNeed} Läufe`, runs / runNeed, efOk ? '' : `Lockere Dauerläufe ab ${Pp.efMinDuration} min mit Distanz und Ø Puls. Ab 2 Läufen gibt's eine erste Kurve.`)}
      ${row('Lernmodus Krankheit', `${Math.min(L.episodes, L.minEpisodes)}/${L.minEpisodes} · ${Math.min(L.spanDays, L.minSpan)}/${L.minSpan} T`, (Math.min(L.episodes, 3) / 3 + Math.min(L.spanDays, 90) / 90) / 2, 'Braucht Monate und markierte Krank-Tage – läuft nebenbei.')}
    </div>`;
  }
  function viewToday() {
    const T = C.today(), Pp = P();
    const r = C.readiness(S, T, Pp), ill = C.illness(S, T, Pp);
    const glow = { green: 'rgba(48,209,88,.2)', yellow: 'rgba(255,214,10,.16)', red: 'rgba(255,69,58,.2)' }[r.status] || 'rgba(255,255,255,.04)';
    const col = { green: 'var(--green)', yellow: 'var(--yellow)', red: 'var(--red)' }[r.status] || 'var(--ink2)';
    let hero;
    if (r.status === 'none') {
      hero = `<div class="card hero" style="--glow:${glow}"><div class="ring">${ringSVG('')}<div class="center"><div><div class="status" style="color:var(--ink2)">Offen</div><div class="lbl">noch kein Check-in</div></div></div></div>
        <div><p class="advice">Starte mit deinem Morgen-Check-in.</p><ul class="reasons"><li>Lies Ruhepuls, HRV, Schlaf und Sleep Score von deiner Garmin ab.</li><li>Danach bekommst du deine Ampel mit Begründung.</li></ul>
        <div class="acts" style="margin-top:14px"><button class="btn primary" data-act="ci" data-d="${T}">Check-in starten</button></div></div></div>`;
    } else {
      const q = Object.values(r.ev).find(e => e.source === 'baseline');
      const n = Object.keys(S.checkins).filter(d => d < T).length;
      const qual = r.building ? `<span class="pill warn">Baseline im Aufbau · ${Math.min(n, 7)}/7 Tage</span>` : q && q.quality === 'vorläufig' ? `<span class="pill">Baseline vorläufig · stabil ab ~4 Wochen</span>` : `<span class="pill ok">Baseline stabil</span>`;
      const pills = [qual];
      if (r.conf.length) pills.push(`<span class="pill">Störfaktor: ${esc(r.conf.join(', '))}</span>`);
      if (r.missing.length) pills.push(`<span class="pill">fehlt: ${esc(r.missing.join(', '))}</span>`);
      hero = `<div class="card hero" style="--glow:${glow}">
        <div class="ring">${ringSVG(r.status)}<div class="center"><div><div class="status" style="color:${col}">${r.title}</div><div class="lbl">Tagesbereitschaft</div></div></div></div>
        <div><div class="card-head" style="margin:0 0 4px"><p class="advice" style="margin:0">${esc(r.advice)}</p>${infoBtn('readiness')}</div>
        <ul class="reasons">${r.reasons.map(t => `<li>${esc(t)}</li>`).join('')}</ul><div class="pills">${pills.join('')}</div></div></div>`;
    }
    let illHtml = '';
    if (ill.active) {
      const cls = ill.level >= 2 ? 'red' : ill.level === 1 ? 'amber' : 'blue';
      const head = ill.level >= 2 ? 'Deutlicher Hinweis: Infekt möglich' : ill.level === 1 ? 'Hinweis: Muster wie vor einem Infekt' : 'Auffälliges Muster – wohl erklärbar';
      illHtml = `<div class="note ${cls}"><div class="ic">${ill.level ? '!' : 'i'}</div><div style="flex:1"><b>${head}</b><p>${esc(ill.text)}</p><p class="small faint" style="margin-top:6px">Kein Befund, keine Diagnose.</p></div>${infoBtn('illness')}</div>`;
    }
    const ev = r.ev || {};
    const c = S.checkins[T];
    const moodEv = c && C.isNum(c.mood) ? (() => { const b = C.baseline(S, 'mood', T, Pp); return b.status === 'ok' ? { level: c.mood < Pp.moodGreenMin ? 'noticeable' : 'ok', value: c.mood, mean: b.mean, lo: b.lo, hi: b.hi, source: 'baseline' } : { level: c.mood < Pp.moodGreenMin ? 'noticeable' : 'ok', value: c.mood, source: 'norm' }; })() : null;
    const tiles = `<div class="tiles">
      ${tile('rhr', 'Ruhepuls', ev.rhr, v => `${Math.round(v)}<small>bpm</small>`, COLORS.rhr)}
      ${tile('hrv', 'HRV', ev.hrv, v => `${Math.round(v)}<small>ms</small>`, COLORS.hrv)}
      ${tile('sleep', 'Schlaf', ev.sleep, v => `${Math.floor(v / 60)}<small>h</small> ${Math.round(v % 60)}<small>min</small>`, COLORS.sleep)}
      ${tile('sleepScore', 'Sleep Score', ev.sleepScore, v => `${Math.round(v)}`, COLORS.sleepScore)}
      ${tile('mood', 'Morgengefühl', moodEv, v => `${v}<small>/5</small>`, COLORS.mood)}
    </div>`;
    const seg = `<div class="seg" id="rangeSeg" style="max-width:340px">${[['7d', '7 T'], ['4w', '4 W'], ['3m', '3 M'], ['all', 'Alles']].map(([k, l]) => `<button data-act="range" data-r="${k}" class="${ui.range === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;

    return `<div class="head"><div><h1>Heute</h1><div class="sub">${esc(longDate(T))}</div></div></div>
      ${banners()}
      <div class="grid">${hero}${illHtml}${progressCard()}${tiles}</div>
      <div class="section-title"><span>Verläufe</span>${seg}</div>
      <div class="grid two">
        ${chartCard('rhr', 'Ruhepuls', COLORS.rhr, 'rhr')}
        ${chartCard('hrv', 'HRV', COLORS.hrv, 'hrv')}
        ${chartCard('sleep', 'Schlafdauer', COLORS.sleep, 'sleep')}
        ${chartCard('sleepScore', 'Sleep Score <span class="faint" style="font-weight:500">· Garmin-Wert</span>', COLORS.sleepScore, 'sleepScore')}
        ${chartCard('mood', 'Morgengefühl', COLORS.mood, 'mood')}
        ${loadCard()}
        <div class="span2">${efCard()}</div>
      </div>
      <p class="caveat" style="text-align:center;margin-top:22px">Puls ist ein Hilfsmittel, kein Medizinprodukt. Tippe auf ⓘ für Rechenweg und Studienlage.</p>`;
  }
  function loadCard() {
    const T = C.today(), ls = C.loadStatus(S, T, P());
    const hints = (ls.hints || []).map(h => `<div class="note ${h.strong ? 'amber' : 'blue'}" style="margin-top:10px"><div class="ic">!</div><p>${esc(h.text)}</p></div>`).join('');
    return `<div class="card"><div class="card-head"><h3><span class="dot" style="background:${COLORS.load}"></span>Wochenbelastung</h3>${infoBtn('load')}</div>
      ${ls.hasData ? `<div class="kpi"><span class="big">${de(ls.acute)}</span><span class="u">Punkte · letzte 7 Tage</span></div>
      <div class="small muted" style="margin-top:4px">${ls.chronic ? `Schnitt der Vorwochen ${de(ls.chronic)} · ${de(ls.ratio, 1)}-fach` : 'Vergleich ab 2 vollen Vorwochen möglich'} · ${ls.trainingDays} Trainingstage</div>` : ''}
      <div class="chart"><canvas id="ch-load"></canvas>${ls.hasData ? '' : '<div class="chart-empty">Noch keine Einheiten eingetragen.</div>'}</div>${hints}</div>`;
  }
  function efState() {
    const Pp = P(), all = C.efRuns(S, Pp);
    if (ui.efCenter === null) ui.efCenter = all.length ? Math.round(C.median(all.map(r => r.hr))) : 150;
    const from = rangeFrom();
    const sm = C.smooth(all.map(r => r.ef), Pp.efSmoothRuns);
    const idx = all.map((r, i) => i).filter(i => all[i].date >= from);
    return { all, sm, runs: idx.map(i => all[i]), smooth: idx.map(i => sm[i]), Pp };
  }
  function efCard() {
    const st = efState(), ref = ui.efCenter;
    let kpi = '';
    if (ui.efView === 'ef' && st.runs.length >= 2) {
      const a = C.kmhAtHr(st.smooth[0], ref), b = C.kmhAtHr(st.smooth[st.smooth.length - 1], ref), d = b - a;
      kpi = `<div class="kpi"><span class="big">${de(b, 1)}</span><span class="u">km/h bei Puls ${ref} (Trend)</span></div><div class="small muted" style="margin-top:4px">${d >= 0 ? '+' : '−'}${de(Math.abs(d), 1)} km/h im gewählten Zeitraum · ${st.runs.length} lockere Läufe</div>`;
    }
    const same = C.similarHrRuns(st.runs, ref, st.Pp.efHrWindow);
    if (ui.efView === 'hr') kpi = `<div class="small muted">Nur lockere Läufe mit Ø Puls ${ref - st.Pp.efHrWindow}–${ref + st.Pp.efHrWindow} bpm · ${same.length} Läufe</div>`;
    const enough = ui.efView === 'ef' ? st.runs.length >= 2 : same.length >= 2;
    return `<div class="card"><div class="card-head"><h3><span class="dot" style="background:var(--c-ef)"></span>Leistungskurve</h3>${infoBtn('ef')}</div>
      <div style="display:grid;gap:10px;margin-bottom:12px">
        <div class="seg"><button data-act="efView" data-v="ef" class="${ui.efView === 'ef' ? 'on' : ''}">Effizienz</button><button data-act="efView" data-v="hr" class="${ui.efView === 'hr' ? 'on' : ''}">Gleicher Puls</button></div>
        <div style="display:flex;align-items:center;gap:6px;justify-content:flex-end"><span class="small muted" style="margin-right:auto">${ui.efView === 'ef' ? 'Referenzpuls (bpm)' : 'Pulsbereich um (bpm)'}</span><button class="btn sm" data-act="efHr" data-d="-1" aria-label="Puls minus">−</button><b class="num" style="min-width:34px;text-align:center">${ref}</b><button class="btn sm" data-act="efHr" data-d="1" aria-label="Puls plus">+</button></div>
      </div>
      ${kpi}
      <div class="chart tall"><canvas id="ch-ef"></canvas>${enough ? '' : `<div class="chart-empty">Noch zu wenig passende Läufe. Es zählen lockere Dauerläufe ab ${st.Pp.efMinDuration} Minuten mit Distanz/Tempo und Ø Puls.</div>`}</div>
      <p class="caveat">Wärme, Müdigkeit, Steigung und Koffein beeinflussen den Puls – die Kurve ist ein Trend, kein Messgerät.</p></div>`;
  }
  function mountToday() {
    const T = C.today(), from = rangeFrom(), Pp = P();
    const has = Object.keys(S.checkins).length > 0;
    const defs = [
      ['rhr', 'Ruhepuls', 'bpm'], ['hrv', 'HRV', 'ms'],
      ['sleep', 'Schlaf', '', v => C.fmtMin(v), { callback: v => de(v / 60, 1) + ' h' }],
      ['sleepScore', 'Sleep Score', ''], ['mood', 'Morgengefühl', '', v => de(v, 1) + ' / 5']
    ];
    defs.forEach(([k, label, unit, fmt, ticks]) => {
      const cv = document.getElementById('ch-' + k); if (!cv) return;
      const rows = C.seriesWithBand(S, k, from, T, Pp);
      if (!rows.some(r => r.value !== null)) { cv.insertAdjacentHTML('afterend', '<div class="chart-empty">Noch keine Werte im Zeitraum.</div>'); return; }
      Charts.metric(cv, rows, { label, unit, color: COLORS[k], fmt, ticks, min: k === 'mood' ? 1 : undefined, max: k === 'mood' ? 5 : undefined });
    });
    const lc = document.getElementById('ch-load');
    if (lc && S.sessions.length) {
      const lf = C.daysBetween(from, T) < 55 ? C.addDays(T, -55) : from;
      Charts.load(lc, C.weeklyLoads(S, lf, T), COLORS.load);
    }
    const ec = document.getElementById('ch-ef');
    if (ec) {
      const st = efState();
      if (ui.efView === 'ef' && st.runs.length >= 2) Charts.ef(ec, st.runs, st.smooth, ui.efCenter);
      if (ui.efView === 'hr') { const same = C.similarHrRuns(st.runs, ui.efCenter, st.Pp.efHrWindow); if (same.length >= 2) Charts.sameHr(ec, same); }
    }
    if (!has) $$('.chart-empty').forEach(e => e.textContent = 'Noch keine Werte. Nach den ersten Check-ins erscheinen hier deine Kurven.');
  }

  /* =================================================================
     CHECK-IN
     ================================================================= */
  function prevCheckin(date) {
    for (let i = 1; i <= 30; i++) { const c = S.checkins[C.addDays(date, -i)]; if (c && (c.rhr || c.hrv)) return c; }
    return null;
  }
  function viewCheckin() {
    const T = C.today();
    const d = ui.ciDate || T;
    const c = S.checkins[d] || {};
    const pv = prevCheckin(d) || {};
    const exists = !!S.checkins[d] && C.isNum(S.checkins[d].mood);
    const start = S.profile.createdAt > C.addDays(T, -7) ? S.profile.createdAt : C.addDays(T, -7);
    const miss = []; for (let x = start; x < T; x = C.addDays(x, 1)) if (!S.checkins[x] && x !== C.addDays(T, -1)) miss.push(x);
    const chip = (x, l, cls) => `<button class="chip ${x === d ? 'on' : ''} ${cls || ''}" data-act="ciDate" data-d="${x}">${esc(l)}</button>`;
    const sh = C.isNum(c.sleepMin) ? Math.floor(c.sleepMin / 60) : '', sm = C.isNum(c.sleepMin) ? Math.round(c.sleepMin % 60) : '';
    const bn = (id, label, color, unit, val, prev, mode = 'numeric') => `<label class="bignum" for="${id}"><span class="lab"><span style="display:flex;align-items:center;gap:6px"><span class="dot" style="background:${color}"></span>${label}</span></span>
      <span class="in"><input id="${id}" inputmode="${mode}" placeholder="${prev != null ? esc(prev) : '–'}" value="${esc(val ?? '')}" autocomplete="off"><span class="u">${unit}</span></span>${prev != null ? `<span class="prev">zuletzt ${esc(prev)}</span>` : ''}</label>`;
    const sw = (id, txt, sub, on) => `<div class="sw"><div class="txt">${txt}${sub ? `<small>${sub}</small>` : ''}</div><label class="toggle"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span></span></label></div>`;
    const pvSleep = C.isNum(pv.sleepMin) ? Math.floor(pv.sleepMin / 60) + ':' + String(Math.round(pv.sleepMin % 60)).padStart(2, '0') : null;

    return `<div class="head"><div><h1>Check-in</h1><div class="sub">${esc(longDate(d))}${exists ? ' · wird aktualisiert' : ''}</div></div></div>
      <div class="chips" style="margin-bottom:16px">${chip(T, 'Heute')}${chip(C.addDays(T, -1), 'Gestern', !S.checkins[C.addDays(T, -1)] ? 'miss' : '')}${miss.slice(-4).map(x => chip(x, dayLabel(x), 'miss')).join('')}
        ${d !== T && d !== C.addDays(T, -1) && !miss.includes(d) ? chip(d, dayLabel(d)) : ''}
        <label class="chip" style="display:inline-flex;align-items:center;position:relative;overflow:hidden">Anderes Datum<input type="date" id="ciPick" max="${T}" value="${d}" style="position:absolute;inset:0;opacity:0;cursor:pointer"></label></div>
      <div class="grid two">
        <div class="card"><div class="card-head"><h3>Von der Garmin</h3><span class="faint small">Vivoactive 5</span></div>
          <div class="row2">
            ${bn('ciRhr', 'Ruhepuls', COLORS.rhr, 'bpm', c.rhr, pv.rhr)}
            ${bn('ciHrv', 'HRV', COLORS.hrv, 'ms', c.hrv, pv.hrv)}
            <label class="bignum" for="ciSh"><span class="lab"><span style="display:flex;align-items:center;gap:6px"><span class="dot" style="background:${COLORS.sleep}"></span>Schlaf</span></span>
              <span class="in"><input id="ciSh" inputmode="numeric" placeholder="${pvSleep ? pvSleep.split(':')[0] : 'h'}" value="${esc(sh)}" style="width:2.2ch;flex:none"><span class="u">h</span><input id="ciSm" inputmode="numeric" placeholder="${pvSleep ? pvSleep.split(':')[1] : 'min'}" value="${esc(sm)}"><span class="u">min</span></span>${pvSleep ? `<span class="prev">zuletzt ${pvSleep.replace(':', ' h ')} min</span>` : ''}</label>
            ${bn('ciScore', 'Sleep Score', COLORS.sleepScore, '', c.sleepScore, pv.sleepScore)}
          </div>
          <p class="caveat">Sleep Score = Herstellerwert von Garmin, wird nicht selbst berechnet.</p>
        </div>
        <div class="card"><div class="card-head"><h3>Wie fühlst du dich heute Morgen?</h3></div>
          <div class="seg big choice" id="ciMood">${[1, 2, 3, 4, 5].map(v => `<button type="button" data-v="${v}" class="${c.mood === v ? 'on' : ''}">${v}</button>`).join('')}</div>
          <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--ink3);margin:6px 4px 0"><span>mies</span><span>okay</span><span>top</span></div>
          <div class="lab" style="margin-top:18px">Stress / Prüfungsdruck</div>
          <div class="seg choice" id="ciStress" style="margin-top:6px">${[1, 2, 3, 4, 5].map(v => `<button type="button" data-v="${v}" class="${c.stress === v ? 'on' : ''}">${v}</button>`).join('')}</div>
          <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--ink3);margin:6px 4px 0"><span>entspannt</span><span>MedAT-Modus</span></div>
        </div>
        <div class="card"><div class="card-head"><h3>Vortag & Umstände</h3></div>
          ${sw('ciAlc', 'Alkohol am Vortag', '', c.alcohol)}
          ${sw('ciLate', 'Späte Mahlzeit am Vortag', '', c.lateMeal)}
          ${sw('ciIrr', 'Unregelmäßiger Schlafrhythmus', 'z. B. Nachtdienst im Zivildienst', c.irregular)}
          ${sw('ciSick', 'War krank', 'auch nachträglich setzbar', c.sick)}
        </div>
        <div class="card"><div class="card-head"><h3>Notiz</h3></div>
          <textarea class="inp" id="ciNote" placeholder="Alles, was dir auffällt …">${esc(c.note || '')}</textarea></div>
      </div>
      <div class="err" id="ciErr" style="margin-top:12px"></div>
      <div class="sticky-save"><button class="btn primary block" data-act="saveCheckin" data-d="${d}">${exists ? 'Check-in aktualisieren' : 'Check-in speichern'}</button></div>
      <div class="section-title"><span>Verlauf</span><span class="small faint" style="font-weight:500">Tippen zum Bearbeiten</span></div>
      <div class="list">${historyRows()}</div>`;
  }
  function historyRows() {
    const T = C.today(), out = [];
    const first = Object.keys(S.checkins).sort()[0] || T;
    const start = first > C.addDays(T, -27) ? first : C.addDays(T, -27);
    for (let d = T; d >= start; d = C.addDays(d, -1)) {
      const c = S.checkins[d];
      const v = c && (C.isNum(c.rhr) || C.isNum(c.mood)) ? [c.rhr ? c.rhr + ' bpm' : null, c.hrv ? c.hrv + ' ms' : null, C.isNum(c.sleepMin) ? C.fmtMin(c.sleepMin) : null, C.isNum(c.mood) ? 'Gefühl ' + c.mood : null].filter(Boolean).join(' · ') : '<span class="faint">kein Check-in</span>';
      out.push(`<div class="hist"><span class="d">${esc(dayLabel(d))}</span><button class="v" data-act="ciDate" data-d="${d}" style="text-align:left">${v}</button>
        <button class="chip ${c && c.sick ? 'on' : ''}" style="${c && c.sick ? 'background:var(--red);color:#fff' : ''};min-height:34px" data-act="toggleSick" data-d="${d}">krank</button></div>`);
    }
    return out.join('');
  }
  function mountCheckin() {
    $$('#ciMood button, #ciStress button').forEach(b => b.addEventListener('click', () => {
      const wasOn = b.classList.contains('on');
      b.parentElement.querySelectorAll('button').forEach(x => x.classList.remove('on'));
      if (!wasOn || b.parentElement.id === 'ciMood') b.classList.add('on');
    }));
    const pick = $('#ciPick');
    if (pick) pick.addEventListener('change', () => { if (pick.value) { ui.ciDate = pick.value; render(); } });
  }
  function saveCheckin(d) {
    const g = id => num($('#' + id).value);
    const rhr = g('ciRhr'), hrv = g('ciHrv'), sh = g('ciSh'), smn = g('ciSm'), score = g('ciScore');
    const moodB = $('#ciMood .on'), stressB = $('#ciStress .on');
    const err = [];
    if (rhr !== null && (rhr < 25 || rhr > 130)) err.push('Ruhepuls (25–130)');
    if (hrv !== null && (hrv < 5 || hrv > 300)) err.push('HRV (5–300)');
    const sleepMin = sh === null && smn === null ? null : (sh || 0) * 60 + (smn || 0);
    if (sleepMin !== null && (sleepMin < 0 || sleepMin > 960 || (smn || 0) >= 60)) err.push('Schlaf');
    if (score !== null && (score < 0 || score > 100)) err.push('Sleep Score (0–100)');
    if (!moodB) err.push('Morgengefühl auswählen');
    if (err.length) { $('#ciErr').textContent = 'Bitte prüfen: ' + err.join(', '); $('#ciErr').scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    S.checkins[d] = {
      date: d, rhr, hrv, sleepMin, sleepScore: score, mood: +moodB.dataset.v,
      stress: stressB ? +stressB.dataset.v : null,
      alcohol: $('#ciAlc').checked, lateMeal: $('#ciLate').checked, irregular: $('#ciIrr').checked, sick: $('#ciSick').checked,
      note: $('#ciNote').value.trim(), updatedAt: new Date().toISOString()
    };
    save();
    toast(d === C.today() ? 'Check-in gespeichert' : 'Gespeichert für ' + dayLabel(d));
    ui.ciDate = null;
    go('heute');
  }

  /* =================================================================
     TRAINING
     ================================================================= */
  function sessionLine(s) {
    const bits = [shortDate(s.date)];
    if (C.isNum(s.distanceKm)) bits.push(de(s.distanceKm, 2) + ' km');
    if (C.isNum(s.durationMin)) bits.push(fmtDur(s.durationMin));
    const sp = C.speedMpm(s);
    if (sp && (s.sport === 'Laufen' || s.sport === 'Wandern')) bits.push(fmtPace(60000 / sp) + ' /km');   // sp in m/min → s/km
    else if (sp) bits.push(de(sp * 60 / 1000, 1) + ' km/h');
    if (C.isNum(s.avgHr)) bits.push('Ø ' + s.avgHr + ' bpm');
    return bits.join(' · ');
  }
  function viewTraining() {
    const T = C.today(), ls = C.loadStatus(S, T, P());
    const sorted = [...S.sessions].sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
    const groups = {};
    sorted.forEach(s => { const w = C.weekStart(s.date); (groups[w] = groups[w] || []).push(s); });
    const list = Object.keys(groups).sort().reverse().map(w => {
      const sum = groups[w].reduce((a, s) => a + C.sessionLoad(s), 0);
      return `<div class="week-h"><span>Woche ab ${esc(shortDate(w))}</span><span>${de(sum)} Punkte</span></div>` + groups[w].map(s => {
        const title = s.sport === 'Laufen' ? (TYPES[s.type] || 'Lauf') : s.sport;
        const col = s.sport === 'Laufen' ? { locker: '#30d158', tempo: '#ff9f0a', intervall: '#ff375f', wettkampf: '#bf5af2' }[s.type] || '#b8ff3c' : '#0a84ff';
        return `<button class="item" data-act="editSession" data-id="${esc(s.id)}"><span class="ico" style="color:${col}">${ICON[s.sport] || ICON.Sonstiges}</span>
          <span class="main"><b>${esc(title)}${s.imageId ? ' <span class="tag">Beleg</span>' : ''}</b><span>${esc(sessionLine(s))}</span></span>
          <span class="end"><b>${de(C.sessionLoad(s))}</b><span>RPE ${esc(s.rpe ?? '–')}</span></span></button>`;
      }).join('');
    }).join('');
    const hints = (ls.hints || []).map(h => `<div class="note ${h.strong ? 'amber' : 'blue'}" style="margin-top:10px"><div class="ic">!</div><p>${esc(h.text)}</p></div>`).join('');
    return `<div class="head"><div><h1>Training</h1><div class="sub">Belastung = Dauer × Anstrengung</div></div><button class="btn primary" data-act="newSession">+ Einheit</button></div>
      <div class="card"><div class="card-head"><h3><span class="dot" style="background:${COLORS.load}"></span>Letzte 7 Tage</h3>${infoBtn('load')}</div>
        ${ls.hasData ? `<div class="row3">
          <div><div class="kpi"><span class="big">${de(ls.acute)}</span></div><div class="small muted">Punkte</div></div>
          <div><div class="kpi"><span class="big">${ls.ratio ? de(ls.ratio, 1) + '×' : '–'}</span></div><div class="small muted">vs. Vorwochen</div></div>
          <div><div class="kpi"><span class="big">${ls.trainingDays}</span></div><div class="small muted">Trainingstage</div></div></div>${hints}` : '<p class="muted" style="margin:0">Noch keine Einheiten. Leg mit „+ Einheit“ los.</p>'}
      </div>
      <div class="list" style="margin-top:6px">${list || ''}</div>`;
  }
  function sessionForm(s) {
    s = s || { date: C.today(), sport: 'Laufen', rpe: null, feel: null };
    const isRun = s.sport === 'Laufen';
    return `<h2>${s.id ? 'Einheit bearbeiten' : 'Neue Einheit'}</h2>
      <div class="form" id="sf">
        <div class="field"><label for="sDate">Datum</label><input class="inp" type="date" id="sDate" max="${C.today()}" value="${esc(s.date)}"></div>
        <div class="field"><label>Sportart</label><div class="chips" id="sSport">${SPORTS.map(x => `<button type="button" class="chip ${s.sport === x ? 'on' : ''}" data-v="${x}">${x}</button>`).join('')}</div></div>
        <div class="field ${isRun ? '' : 'hidden'}" id="sTypeF"><label>Art der Einheit <span class="faint">Pflicht beim Laufen</span></label>
          <div class="chips" id="sType">${Object.entries(TYPES).map(([k, l]) => `<button type="button" class="chip ${s.type === k ? 'on' : ''}" data-v="${k}">${l}</button>`).join('')}</div>
          <span class="hint">Nur lockere Dauerläufe fließen in die Leistungskurve ein.</span></div>
        <div class="row2">
          <div class="field"><label for="sDur">Dauer <span class="faint">min oder h:mm:ss</span></label><input class="inp" id="sDur" inputmode="decimal" placeholder="45:00" value="${esc(s.durationMin ? fmtDur(s.durationMin) : '')}"></div>
          <div class="field"><label for="sDist">Distanz <span class="faint">km</span></label><input class="inp" id="sDist" inputmode="decimal" placeholder="8,4" value="${esc(s.distanceKm != null ? String(s.distanceKm).replace('.', ',') : '')}"></div>
        </div>
        <div class="field"><label for="sPace">Ø Tempo <span class="faint">min/km · rechnet sich aus Dauer & Distanz</span></label><input class="inp" id="sPace" inputmode="decimal" placeholder="5:20" value="${esc(s.paceSec ? fmtPace(s.paceSec) : '')}"></div>
        <div class="row2">
          <div class="field"><label for="sHr">Ø Puls <span class="faint">bpm</span></label><input class="inp" id="sHr" inputmode="numeric" placeholder="152" value="${esc(s.avgHr ?? '')}"></div>
          <div class="field"><label for="sMax">Max. Puls <span class="faint">bpm</span></label><input class="inp" id="sMax" inputmode="numeric" placeholder="171" value="${esc(s.maxHr ?? '')}"></div>
        </div>
        <div class="field"><label for="sRpe">Anstrengung (Session-RPE) <span class="rangeval" id="sRpeV"></span></label>
          <input type="range" class="range" id="sRpe" min="1" max="10" step="1" value="${s.rpe || 5}" data-set="${s.rpe ? 1 : 0}">
          <span class="hint">Wie hart war die Einheit insgesamt? 1 = sehr leicht, 10 = maximal. Ca. 30 Minuten danach einschätzen.</span></div>
        <div class="field"><label for="sFeel">Gefühl während der Einheit <span class="rangeval" id="sFeelV"></span></label>
          <input type="range" class="range" id="sFeel" min="1" max="5" step="1" value="${s.feel || 3}"></div>
        <div class="field"><label for="sNote">Notiz</label><textarea class="inp" id="sNote" placeholder="Strecke, Wetter, Beine …">${esc(s.note || '')}</textarea></div>
        <div class="field"><label>Screenshot als Beleg <span class="faint">optional</span></label>
          <div id="sShot"></div>
          <label class="btn" style="position:relative;overflow:hidden">Bild wählen<input type="file" accept="image/*" id="sFile" style="position:absolute;inset:0;opacity:0;cursor:pointer"></label>
          <span class="hint">Wird nur gespeichert, nicht ausgelesen. Tempo und Puls bitte selbst eintippen.</span></div>
        <div class="err" id="sErr"></div>
        <div class="sheet-acts">${s.id ? `<button class="btn danger" data-act="delSession" data-id="${esc(s.id)}">Löschen</button>` : ''}<button class="btn primary" data-act="saveSession" data-id="${esc(s.id || '')}">Speichern</button></div>
      </div>`;
  }
  let pendingImg = { id: null, url: null, removed: false };
  function openSession(s) {
    pendingImg = { id: s && s.imageId || null, url: null, removed: false };
    openSheet(sessionForm(s), async sh => {
      const sport = sh.querySelector('#sSport'), type = sh.querySelector('#sType');
      const pick = (wrap, cb) => wrap.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { wrap.querySelectorAll('button').forEach(x => x.classList.remove('on')); b.classList.add('on'); cb && cb(b.dataset.v); }));
      pick(sport, v => sh.querySelector('#sTypeF').classList.toggle('hidden', v !== 'Laufen'));
      pick(type);
      const rpe = sh.querySelector('#sRpe'), feel = sh.querySelector('#sFeel');
      const upd = () => {
        const p1 = (rpe.value - 1) / 9 * 100, p2 = (feel.value - 1) / 4 * 100;
        rpe.style.setProperty('--p', p1 + '%'); feel.style.setProperty('--p', p2 + '%');
        sh.querySelector('#sRpeV').innerHTML = `${rpe.value} <small>${RPE[rpe.value]}</small>`;
        sh.querySelector('#sFeelV').innerHTML = `${feel.value} <small>${FEEL[feel.value]}</small>`;
      };
      rpe.addEventListener('input', () => { rpe.dataset.set = 1; upd(); }); feel.addEventListener('input', upd); upd();
      const dur = sh.querySelector('#sDur'), dist = sh.querySelector('#sDist'), pace = sh.querySelector('#sPace');
      let paceAuto = !pace.value;
      pace.addEventListener('input', () => { paceAuto = !pace.value; });
      const autoPace = () => {
        const m = parseDuration(dur.value), k = num(dist.value);
        if (paceAuto && m && k) pace.value = fmtPace(m * 60 / k);
      };
      dur.addEventListener('input', autoPace); dist.addEventListener('input', autoPace);
      const shot = sh.querySelector('#sShot');
      const showShot = url => { shot.innerHTML = url ? `<img class="shot" src="${url}" alt="Screenshot der Einheit"><button class="btn sm danger" type="button" id="sRm" style="margin-top:8px">Bild entfernen</button>` : ''; const rm = shot.querySelector('#sRm'); if (rm) rm.addEventListener('click', () => { pendingImg.removed = true; pendingImg.url = null; showShot(null); }); };
      if (pendingImg.id) { try { showShot(await DB.getImage(pendingImg.id)); } catch (e) { /* ignorieren */ } }
      sh.querySelector('#sFile').addEventListener('change', async e => {
        const f = e.target.files[0]; if (!f) return;
        try { pendingImg.url = await compressImage(f); pendingImg.removed = false; showShot(pendingImg.url); } catch (er) { toast('Bild konnte nicht gelesen werden', true); }
      });
    });
  }
  function compressImage(file) {
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => {
        const img = new Image();
        img.onload = () => {
          const max = 1400, k = Math.min(1, max / Math.max(img.width, img.height));
          const cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          res(cv.toDataURL('image/jpeg', .8));
        };
        img.onerror = rej; img.src = fr.result;
      };
      fr.onerror = rej; fr.readAsDataURL(file);
    });
  }
  async function saveSession(id) {
    const sh = $('#sheet'), g = s => sh.querySelector(s);
    const sport = g('#sSport .on') && g('#sSport .on').dataset.v;
    const type = sport === 'Laufen' ? (g('#sType .on') && g('#sType .on').dataset.v) : null;
    const durationMin = parseDuration(g('#sDur').value), distanceKm = num(g('#sDist').value);
    let paceSec = parsePace(g('#sPace').value);
    if (!paceSec && durationMin && distanceKm) paceSec = Math.round(durationMin * 60 / distanceKm);
    const avgHr = num(g('#sHr').value), maxHr = num(g('#sMax').value);
    const err = [];
    if (!g('#sDate').value) err.push('Datum');
    if (!sport) err.push('Sportart');
    if (sport === 'Laufen' && !type) err.push('Art der Einheit');
    if (!durationMin || durationMin <= 0 || durationMin > 1440) err.push('Dauer');
    if (avgHr !== null && (avgHr < 50 || avgHr > 230)) err.push('Ø Puls');
    if (maxHr !== null && (maxHr < 60 || maxHr > 240)) err.push('Max. Puls');
    if (err.length) { g('#sErr').textContent = 'Bitte prüfen: ' + err.join(', '); return; }
    const sid = id || uid();
    let imageId = pendingImg.id;
    try {
      if (pendingImg.removed && imageId) { await DB.delImage(imageId); imageId = null; }
      if (pendingImg.url) { imageId = imageId || 'img-' + sid; await DB.putImage(imageId, pendingImg.url); }
    } catch (e) { toast('Bild konnte nicht gespeichert werden', true); }
    const s = {
      id: sid, date: g('#sDate').value, sport, type, durationMin, distanceKm, paceSec, avgHr, maxHr,
      rpe: +g('#sRpe').value, feel: +g('#sFeel').value, note: g('#sNote').value.trim(), imageId, updatedAt: new Date().toISOString()
    };
    const i = S.sessions.findIndex(x => x.id === sid);
    if (i >= 0) S.sessions[i] = s; else S.sessions.push(s);
    save(); closeSheet(); toast(`Gespeichert · Belastung ${C.sessionLoad(s)}`); render();
  }

  /* =================================================================
     MEHR: Profil, Erinnerungen, Daten, Schwellen, Lernmodus, Info
     ================================================================= */
  const PARAM_UI = [
    ['Baseline & Normalband', [
      ['baselineDays', 'Baseline-Fenster', 'Tage für den gleitenden Durchschnitt', 1],
      ['sdWindowDays', 'Streuungs-Fenster', 'Tage für die Standardabweichung', 1],
      ['minBaselineDays', 'Mindest-Messtage', 'ab dann gilt die Baseline', 1],
      ['swcFactor', 'Normalband', '± so viele SD um die Baseline', 0.1],
      ['noticeableFactor', '„Spürbar daneben“', 'ab so vielen SD (zählt für Gelb)', 0.1],
      ['strongFactor', '„Deutlich daneben“', 'ab so vielen SD (zählt für Rot)', 0.1],
      ['sdFloorRhr', 'Mindest-SD Ruhepuls', 'bpm', 0.5], ['sdFloorHrv', 'Mindest-SD HRV', 'ms', 0.5],
      ['sdFloorSleep', 'Mindest-SD Schlaf', 'Minuten', 5], ['sdFloorSleepScore', 'Mindest-SD Sleep Score', 'Punkte', 1],
      ['excludeSickFromBaseline', 'Krank-Tage ausschließen', '1 = ja, 0 = nein', 1]]],
    ['Ampel', [
      ['moodGreenMin', 'Morgengefühl für Grün', 'mindestens', 1],
      ['redMinStrong', 'Rot ab', 'so vielen deutlichen Abweichungen gleichzeitig', 1]]],
    ['Krankheitsfrühwarnung', [
      ['illnessMinSignals', 'Signale (Alternative)', 'so viele Signale inkl. Puls oder HRV', 1],
      ['illnessRhrZ', 'Persönliche Schwelle Ruhepuls', 'SD · 0 = Standard', 0.1],
      ['illnessHrvZ', 'Persönliche Schwelle HRV', 'SD · 0 = Standard', 0.1],
      ['moodLowMax', 'Schlechtes Morgengefühl', 'bis zu diesem Wert', 1],
      ['stressConfounderMin', 'Stress als Störfaktor', 'ab diesem Wert', 1]]],
    ['Trainingsbelastung', [
      ['hardSessionLoad', 'Harte Einheit ab', 'Belastungspunkten', 10],
      ['hardSessionRpe', '… oder ab RPE', '1–10', 1],
      ['loadSpikeRatio', 'Hinweis ab', '× Schnitt der Vorwochen', 0.1],
      ['loadSpikeStrongRatio', 'Deutlicher Hinweis ab', '× Schnitt der Vorwochen', 0.1],
      ['concentrationShare', 'Einseitige Woche ab', 'Anteil der 2 härtesten Tage (0–1)', 0.05],
      ['concentrationMinDays', '… bei mindestens', 'Trainingstagen', 1],
      ['minWeeklyLoad', 'Hinweise erst ab', 'Punkten pro Woche', 10]]],
    ['Leistungskurve', [
      ['efMinDuration', 'Mindestdauer', 'Minuten pro lockerem Lauf', 1],
      ['efSmoothRuns', 'Glättung', 'gleitender Schnitt über so viele Läufe', 1],
      ['efHrWindow', '„Gleicher Puls“-Fenster', '± bpm', 1]]]
  ];
  function viewMore() {
    const p = S.profile, hm = C.effectiveHrMax(p), b = C.bmi(p), rem = S.settings.reminders, Pp = P();
    const L = C.learning(S, Pp);
    const perm = 'Notification' in window ? Notification.permission : 'unsupported';
    const learn = L.ready ? `
        <p class="muted small" style="margin-top:0">${L.pre.length} Erkrankungen, ${L.normalDays} normale Tage ausgewertet. Mit so wenigen Fällen ist das eine Tendenz, kein Beweis.</p>
        ${[['rhr', 'Ruhepuls', L.suggestRhr, 'illnessRhrZ'], ['hrv', 'HRV', L.suggestHrv, 'illnessHrvZ']].map(([k, l, sgg, pk]) => sgg ? `<div class="param"><div class="t">${l}: Schwelle ${de(sgg.t, 1)} SD<small>vorher erkannt: ${Math.round(sgg.hit * 100)} % der Erkrankungen · Fehlalarm an ${Math.round(sgg.fa * 100)} % normaler Tage</small></div><button class="btn sm" data-act="applyLearn" data-k="${pk}" data-v="${sgg.t}">Übernehmen</button></div>` : '').join('')}`
      : `<p class="muted small" style="margin:0">Noch nicht genug Daten: ${L.episodes} von ${L.minEpisodes} markierten Erkrankungen, ${L.spanDays} von ~${L.minSpan} Tagen. Markiere Krank-Tage im Check-in-Verlauf – auch nachträglich.</p>
        ${L.pre && L.pre.length ? `<p class="small faint" style="margin:8px 0 0">Bisher vor deinen Erkrankungen im Schnitt: Ruhepuls ${L.avgPreRhr != null ? '+' + de(L.avgPreRhr, 1) + ' SD' : '–'}, HRV ${L.avgPreHrv != null ? '−' + de(L.avgPreHrv, 1) + ' SD' : '–'}.</p>` : ''}`;
    return `<div class="head"><div><h1>Mehr</h1><div class="sub">Profil, Erinnerungen, Daten & Schwellen</div></div></div>
      <div class="grid two">
        <div class="card"><div class="card-head"><h3>Profil</h3><button class="btn sm" data-act="editProfile">Bearbeiten</button></div>
          <dl class="kv">
            <dt>Alter</dt><dd>${esc(p.age)} Jahre</dd>
            <dt>Geschlecht</dt><dd>${p.sex === 'w' ? 'weiblich' : 'männlich'}</dd>
            <dt>Größe</dt><dd>${esc(p.height)} cm</dd>
            <dt>Gewicht</dt><dd>${p.weight ? de(p.weight, p.weight % 1 ? 1 : 0) + ' kg' : '–'}</dd>
            <dt>BMI <button class="info-btn" style="width:22px;height:22px;font-size:11px;display:inline-grid;vertical-align:middle" data-act="info" data-k="bmi">i</button></dt><dd>${b ? de(b.value, 1) + ' · ' + b.category : '–'}</dd>
            <dt>Maximalpuls <button class="info-btn" style="width:22px;height:22px;font-size:11px;display:inline-grid;vertical-align:middle" data-act="info" data-k="hrmax">i</button></dt><dd>${hm ? hm.value + ' bpm' + (hm.estimated ? ' <span class="pill warn" style="padding:2px 8px">Schätzung</span>' : '') : '–'}</dd>
            <dt>Läufe pro Woche</dt><dd>${esc(p.runsPerWeek ?? '–')}</dd>
            <dt>Regelmäßig seit</dt><dd>${p.trainingSince ? esc(C.parseDate(p.trainingSince + '-01').toLocaleDateString('de-AT', { month: 'long', year: 'numeric' })) : '–'}</dd>
          </dl></div>

        <div class="card"><div class="card-head"><h3>Erinnerungen</h3>${infoBtn('reminders')}</div>
          <div class="sw"><div class="txt">Morgen-Check-in<small>Werte vom Vortag & Morgenwerte</small></div><input class="inp" type="time" id="remM" value="${esc(rem.morning)}" style="width:120px;min-height:44px"></div>
          <div class="sw"><div class="txt">Abends Training eintragen<small>optional</small></div><label class="toggle"><input type="checkbox" id="remEOn" ${rem.eveningOn ? 'checked' : ''}><span></span></label></div>
          <div class="sw ${rem.eveningOn ? '' : 'hidden'}" id="remERow"><div class="txt">Uhrzeit abends</div><input class="inp" type="time" id="remE" value="${esc(rem.evening)}" style="width:120px;min-height:44px"></div>
          <div class="note amber" style="margin-top:12px"><div class="ic">!</div><p>${isIOS() ? 'Am iPhone kann eine Web-App ohne Server keine verlässlichen Erinnerungen schicken.' : 'Ohne Server gibt es nur Erinnerungen, solange die App im Browser offen ist.'} Als Ersatz zeigt Puls beim Öffnen, was fehlt – und du kannst eine tägliche Kalender-Erinnerung anlegen.</p></div>
          <div class="acts" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px">
            <button class="btn primary sm" data-act="ics">Kalender-Erinnerung (.ics)</button>
            ${perm === 'unsupported' ? '' : `<button class="btn sm" data-act="notify">${perm === 'granted' ? (rem.notify ? 'Browser-Hinweise: an (tippen = aus)' : 'Browser-Hinweise einschalten') : perm === 'denied' ? 'Hinweise blockiert' : 'Browser-Hinweise erlauben'}</button>`}
          </div></div>

        <div class="card"><div class="card-head"><h3>Daten & Backup</h3></div>
          <dl class="kv"><dt>Check-ins</dt><dd>${Object.keys(S.checkins).length}</dd><dt>Einheiten</dt><dd>${S.sessions.length}</dd>
          <dt>Letztes Backup</dt><dd>${S.lastExport ? esc(dayLabel(S.lastExport.slice(0, 10))) : 'noch nie'}</dd>
          <dt>Speicher</dt><dd>${DB.mode() === 'idb' ? 'lokal (IndexedDB)' : DB.mode() === 'ls' ? 'lokal (localStorage)' : 'nur Sitzung – wird nicht gespeichert!'}</dd></dl>
          <p class="caveat">Alles bleibt auf diesem Gerät. Wird der Browser-Speicher geleert, ist es weg – exportier regelmäßig.</p>
          <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px">
            <button class="btn primary sm" data-act="export">Exportieren</button>
            <button class="btn sm" data-act="import">Importieren</button>
            ${S.demo ? '<button class="btn sm" data-act="endDemo">Demo beenden</button>' : ''}
            <button class="btn sm danger" data-act="wipe">Alles löschen</button>
          </div></div>

        <div class="card"><div class="card-head"><h3>Lernmodus</h3>${infoBtn('learning')}</div>${learn}</div>

        <div class="span2"><div class="section-title"><span>Schwellenwerte</span><button class="btn sm" data-act="resetParams">Standard wiederherstellen</button></div>
          <p class="muted small" style="margin:-4px 4px 12px">Die Studien geben keine exakten Grenzen vor. Starte mit den vorsichtigen Standardwerten und justier nach ein paar Wochen mit deinen echten Daten nach.</p>
          ${PARAM_UI.map(([g, items], gi) => `<details class="group" ${gi === 0 ? '' : ''}><summary>${g}</summary><div class="body">${items.map(([k, l, d, st]) => {
            const v = Pp[k], def = C.DEFAULT_PARAMS[k];
            return `<div class="param"><div class="t">${l}<small>${d}${v !== def ? ` · Standard ${String(def).replace('.', ',')}` : ''}</small></div><input class="inp" type="number" step="${st}" data-param="${k}" value="${v}"></div>`;
          }).join('')}</div></details>`).join('')}
        </div>

        <div class="card span2"><div class="card-head"><h3>Über Puls</h3>${infoBtn('about')}</div>
          <p class="muted" style="margin:0 0 8px">Datenbasiert und an Studien orientiert, aber ehrlich bei Unsicherheit: keine erfundene Präzision, keine Diagnosen. Jede Auswertung erklärt über ⓘ ihren Rechenweg und die Art der Studienlage.</p>
          <p class="caveat" style="margin:0">Puls ist ein Hilfsmittel und kein Medizinprodukt. Version ${VERSION}.</p></div>
      </div>`;
  }

  /* ---------- Export / Import ---------- */
  function deliverFile(name, mime, text) {
    const blob = new Blob([text], { type: mime });
    const file = typeof File === 'function' ? new File([blob], name, { type: mime }) : null;
    const viaDownload = () => {
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    };
    if (isIOS() && file && navigator.canShare && navigator.canShare({ files: [file] })) {
      return navigator.share({ files: [file], title: name }).catch(e => { if (e && e.name !== 'AbortError') viaDownload(); });
    }
    viaDownload();
    return Promise.resolve();
  }
  async function doExport() {
    let images = {};
    try { images = await DB.allImages(); } catch (e) { /* ohne Bilder */ }
    const T = C.today();
    const data = JSON.stringify({ app: 'puls', version: 1, exportedAt: new Date().toISOString(), state: S, images });
    openSheet(`<h2>Daten exportieren</h2><p>Die Datei enthält dein Profil, alle Check-ins, Einheiten, Einstellungen${Object.keys(images).length ? ' und ' + Object.keys(images).length + ' Screenshots' : ''}. ${isIOS() ? 'Am iPhone: im Teilen-Menü „In Dateien sichern“ wählen.' : ''}</p>
      <p class="small faint">Größe: ca. ${de(data.length / 1024)} KB</p>
      <div class="sheet-acts"><button class="btn primary" id="exFile">Als Datei sichern</button><button class="btn" id="exCopy">In Zwischenablage kopieren</button></div>`, sh => {
      const done = () => { S.lastExport = new Date().toISOString(); save(); };
      sh.querySelector('#exFile').addEventListener('click', async () => { await deliverFile(`puls-backup-${T}.json`, 'application/json', data); done(); toast('Backup erstellt'); });
      sh.querySelector('#exCopy').addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(data); done(); toast('In Zwischenablage kopiert'); } catch (e) { toast('Kopieren nicht erlaubt', true); }
      });
    });
  }
  function validImport(o) { return o && o.app === 'puls' && o.state && typeof o.state.checkins === 'object' && Array.isArray(o.state.sessions); }
  async function doImport(text) {
    let o; try { o = JSON.parse(text); } catch (e) { toast('Datei nicht lesbar', true); return; }
    if (!validImport(o)) { toast('Keine gültige Puls-Sicherung', true); return; }
    const n = Object.keys(o.state.checkins).length, m = o.state.sessions.length;
    const writeImgs = async () => { for (const [k, v] of Object.entries(o.images || {})) { try { await DB.putImage(k, v); } catch (e) { /* weiter */ } } };
    confirmSheet('Sicherung importieren', `Die Datei enthält ${n} Check-ins und ${m} Einheiten. Ersetzen löscht deine aktuellen Daten, Zusammenführen ergänzt sie (bei gleichen Tagen gewinnt der neuere Eintrag).`, [
      { label: 'Zusammenführen', cls: 'primary', fn: async () => {
        const st = o.state;
        Object.entries(st.checkins).forEach(([d, c]) => { const cur = S.checkins[d]; if (!cur || (c.updatedAt || '') > (cur.updatedAt || '')) S.checkins[d] = c; });
        const ids = new Map(S.sessions.map(s => [s.id, s]));
        st.sessions.forEach(s => { const cur = ids.get(s.id); if (!cur || (s.updatedAt || '') > (cur.updatedAt || '')) ids.set(s.id, s); });
        S.sessions = [...ids.values()];
        if (!S.profile && st.profile) S.profile = st.profile;
        await writeImgs(); save(); render(); toast('Zusammengeführt');
      } },
      { label: 'Ersetzen', cls: 'danger', fn: async () => {
        S = Object.assign(freshState(), o.state); S.settings = Object.assign(freshState().settings, o.state.settings || {});
        await writeImgs(); save(); render(); toast('Importiert');
      } },
      { label: 'Abbrechen' }
    ]);
  }

  /* ---------- Kalender-Erinnerung ---------- */
  function icsFile() {
    const rem = S.settings.reminders, T = C.today().replace(/-/g, '');
    const ev = (uidS, hm, title, desc) => {
      const [h, m] = hm.split(':');
      const end = String((+h + (+m >= 55 ? 1 : 0)) % 24).padStart(2, '0') + String((+m + 5) % 60).padStart(2, '0');
      return ['BEGIN:VEVENT', `UID:${uidS}@puls.local`, `DTSTAMP:${T}T000000Z`, `DTSTART:${T}T${h}${m}00`, `DTEND:${T}T${end}00`, 'RRULE:FREQ=DAILY',
        `SUMMARY:${title}`, `DESCRIPTION:${desc}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${title}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT'].join('\r\n');
    };
    const parts = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Puls//DE', 'CALSCALE:GREGORIAN',
      ev('puls-morgen', rem.morning, 'Puls: Morgen-Check-in', 'Ruhepuls\\, HRV\\, Schlaf\\, Sleep Score und Morgengefühl eintragen.')];
    if (rem.eveningOn) parts.push(ev('puls-abend', rem.evening, 'Puls: Training eintragen', 'Falls du heute trainiert hast: Einheit in Puls eintragen.'));
    parts.push('END:VCALENDAR');
    return parts.join('\r\n');
  }

  /* ---------- Browser-Benachrichtigungen (nur solange offen) ---------- */
  let notifyTimers = [];
  function scheduleNotifications() {
    notifyTimers.forEach(clearTimeout); notifyTimers = [];
    if (!S || !S.profile || !S.settings.reminders.notify || !('Notification' in window) || Notification.permission !== 'granted') return;
    const rem = S.settings.reminders;
    const plan = (hm, check, title, body) => {
      const [h, m] = hm.split(':').map(Number), t = new Date(); t.setHours(h, m, 0, 0);
      const ms = t - new Date(); if (ms <= 0 || ms > 86400000) return;
      notifyTimers.push(setTimeout(async () => {
        if (!check()) return;
        try { const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if (reg) reg.showNotification(title, { body, icon: 'icon-192.png' }); else new Notification(title, { body, icon: 'icon-192.png' }); } catch (e) { /* ignorieren */ }
      }, ms));
    };
    plan(rem.morning, () => !S.checkins[C.today()], 'Morgen-Check-in', 'Ruhepuls, HRV, Schlaf und Morgengefühl eintragen.');
    if (rem.eveningOn) plan(rem.evening, () => !S.sessions.some(s => s.date === C.today()), 'Heute trainiert?', 'Trag deine Einheit ein.');
  }

  /* =================================================================
     AKTIONEN (Event-Delegation)
     ================================================================= */
  const ACT = {
    closeSheet,
    info: t => info(t.dataset.k),
    ci: t => { ui.ciDate = t.dataset.d; go('checkin'); },
    ciDate: t => { ui.ciDate = t.dataset.d; render(); },
    saveCheckin: t => saveCheckin(t.dataset.d),
    toggleSick: t => {
      const d = t.dataset.d, c = S.checkins[d] || { date: d };
      c.sick = !c.sick; c.updatedAt = new Date().toISOString(); S.checkins[d] = c;
      save(); render(); toast(c.sick ? dayLabel(d) + ' als krank markiert' : 'Markierung entfernt');
    },
    range: t => { ui.range = t.dataset.r; rerenderKeepScroll(); },
    efView: t => { ui.efView = t.dataset.v; rerenderKeepScroll(); },
    efHr: t => { ui.efCenter += +t.dataset.d * (ui.efView === 'hr' ? 2 : 1); rerenderKeepScroll(); },
    newSession: () => openSession(null),
    editSession: t => openSession(S.sessions.find(s => s.id === t.dataset.id)),
    saveSession: t => saveSession(t.dataset.id),
    delSession: t => {
      const id = t.dataset.id;
      confirmSheet('Einheit löschen?', 'Die Einheit wird endgültig entfernt.', [
        { label: 'Löschen', cls: 'danger', fn: () => { const s = S.sessions.find(x => x.id === id); if (s && s.imageId) DB.delImage(s.imageId).catch(() => {}); S.sessions = S.sessions.filter(x => x.id !== id); save(); render(); toast('Gelöscht'); } },
        { label: 'Abbrechen' }]);
    },
    saveOnboarding: () => { const p = readProfile(null); if (!p) return; S.profile = p; if (p.weight) S.weightLog.push({ date: C.today(), kg: p.weight }); save(); DB.persist(); location.hash = 'checkin'; render(); toast('Profil angelegt'); },
    loadDemo: () => { const d = makeDemo(); S = Object.assign(freshState(), d, { demo: true }); save(); location.hash = 'heute'; render(); toast('Demodaten geladen'); },
    endDemo: () => confirmSheet('Demo beenden?', 'Alle Beispieldaten werden gelöscht und du legst dein eigenes Profil an.', [
      { label: 'Demo beenden', cls: 'primary', fn: async () => { await DB.clearAll(); S = freshState(); save(); ui.efCenter = null; location.hash = ''; render(); } }, { label: 'Abbrechen' }]),
    editProfile: () => openSheet(`<h2>Profil</h2><div class="form">${profileFields(S.profile)}</div><div class="sheet-acts"><button class="btn primary" data-act="saveProfile">Speichern</button></div>`, mountProfile),
    saveProfile: () => {
      const p = readProfile(S.profile); if (!p) return;
      if (p.weight && p.weight !== S.profile.weight) S.weightLog.push({ date: C.today(), kg: p.weight });
      S.profile = p; save(); closeSheet(); render(); toast('Profil gespeichert');
    },
    dismissEvening: () => { S.settings.dismissed.evening = C.today(); save(); render(); },
    dismissBackup: () => { S.settings.dismissed.backup = C.today(); save(); render(); },
    dismissInstall: () => { S.settings.dismissed.install = 'x'; save(); render(); },
    export: () => doExport(),
    import: () => $('#importFile').click(),
    wipe: () => confirmSheet('Alles löschen?', 'Profil, Check-ins, Einheiten und Screenshots werden von diesem Gerät gelöscht. Das lässt sich nicht rückgängig machen – exportier vorher, falls du die Daten behalten willst.', [
      { label: 'Endgültig löschen', cls: 'danger', fn: async () => { await DB.clearAll(); S = freshState(); save(); location.hash = ''; render(); toast('Alles gelöscht'); } }, { label: 'Abbrechen' }]),
    ics: () => { deliverFile('puls-erinnerung.ics', 'text/calendar', icsFile()); toast('Kalenderdatei erstellt'); },
    notify: async () => {
      if (!('Notification' in window)) return;
      if (Notification.permission === 'default') { try { await Notification.requestPermission(); } catch (e) { /* alt */ } }
      if (Notification.permission === 'granted') {
        S.settings.reminders.notify = !S.settings.reminders.notify; save(); scheduleNotifications();
        toast(S.settings.reminders.notify ? 'Hinweise an, solange Puls geöffnet ist' : 'Browser-Hinweise aus');
      }
      else toast('Benachrichtigungen nicht erlaubt', true);
      render();
    },
    resetParams: () => { S.settings.params = {}; save(); render(); toast('Standardwerte wiederhergestellt'); },
    applyLearn: t => { S.settings.params[t.dataset.k] = +t.dataset.v; save(); render(); toast('Persönliche Schwelle übernommen'); }
  };
  function rerenderKeepScroll() { const y = window.scrollY; render(); window.scrollTo({ top: y }); }
  function mountProfile(sh) {
    const age = sh.querySelector('#pAge'), max = sh.querySelector('#pMax');
    age.addEventListener('input', () => { const a = num(age.value); max.placeholder = a ? 'leer = Schätzung ' + C.estimateHrMax(a) : 'z. B. 198'; });
  }

  document.addEventListener('click', e => {
    const sx = e.target.closest('#pSex button');   // Geschlecht im Profil (Onboarding & Sheet)
    if (sx) { sx.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === sx)); return; }
    const t = e.target.closest('[data-act]');
    if (t && ACT[t.dataset.act]) { e.preventDefault(); ACT[t.dataset.act](t, e); return; }
    const tab = e.target.closest('#tabbar button');
    if (tab) { ui.ciDate = null; go(tab.dataset.tab); }
  });
  $('#scrim').addEventListener('click', closeSheet);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#sheet').classList.contains('hidden')) closeSheet(); });
  document.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset && el.dataset.param) {
      const v = num(el.value);
      if (v === null || v < 0) { el.value = P()[el.dataset.param]; return; }
      S.settings.params[el.dataset.param] = v; save(); toast('Gespeichert');
      el.closest('.param').querySelector('small').textContent = el.closest('.param').querySelector('small').textContent.split(' · Standard')[0] + (v !== C.DEFAULT_PARAMS[el.dataset.param] ? ' · Standard ' + String(C.DEFAULT_PARAMS[el.dataset.param]).replace('.', ',') : '');
    }
    if (el.id === 'remM' || el.id === 'remE') { S.settings.reminders[el.id === 'remM' ? 'morning' : 'evening'] = el.value; save(); scheduleNotifications(); }
    if (el.id === 'remEOn') { S.settings.reminders.eveningOn = el.checked; $('#remERow').classList.toggle('hidden', !el.checked); save(); scheduleNotifications(); }
    if (el.id === 'importFile' && el.files[0]) { const fr = new FileReader(); fr.onload = () => doImport(fr.result); fr.readAsText(el.files[0]); el.value = ''; }
  });
  window.addEventListener('hashchange', render);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S && S.profile) { scheduleNotifications(); if (ui.tab === 'heute') rerenderKeepScroll(); } });

  /* =================================================================
     START
     ================================================================= */
  (async function init() {
    try { const st = await DB.loadState(); S = st ? Object.assign(freshState(), st) : freshState(); }
    catch (e) { S = freshState(); }
    S.settings = Object.assign(freshState().settings, S.settings || {});
    S.settings.reminders = Object.assign(freshState().settings.reminders, S.settings.reminders || {});
    S.settings.dismissed = S.settings.dismissed || {};
    if (!window.Chart) toast('Diagramm-Bibliothek fehlt', true);
    render();
    scheduleNotifications();
    DB.persist();   // Browser um dauerhaften Speicher bitten (schützt vor automatischem Löschen)
    if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
      try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) { /* z. B. in Sandbox */ }
    }
  })();
})();
