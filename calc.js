/* =====================================================================
   Puls – alle Berechnungen
   ---------------------------------------------------------------------
   Grundsätze:
   - Nicht der absolute Wert zählt, sondern die Abweichung von DEINER
     persönlichen Baseline (gleitender 7-Tage-Schnitt + Normalband).
   - Alle Schwellen sind Parameter (DEFAULT_PARAMS) und in der App unter
     "Mehr → Schwellenwerte" einstellbar. Die Studien geben keine exakten
     Grenzen vor – die Startwerte sind bewusst vorsichtig gewählt.
   - Keine Funktion erzeugt eine Prozentzahl für "Bereitschaft". Ergebnis
     ist immer eine Ampel + Begründung in Worten.
   ===================================================================== */
(function (global) {
  'use strict';

  /* ------------------------------------------------------------------
     EINSTELLBARE PARAMETER (Startwerte)
     ------------------------------------------------------------------ */
  const DEFAULT_PARAMS = {
    // --- Baseline ---------------------------------------------------
    baselineDays: 7,          // gleitender Durchschnitt über 7 Tage
    sdWindowDays: 28,         // Standardabweichung aus den letzten 4 Wochen
    minBaselineDays: 7,       // ab so vielen Messtagen gilt die Baseline als nutzbar
    goodBaselineDays: 21,     // ab so vielen Messtagen (im 4-Wochen-Fenster) gilt sie als stabil
    swcFactor: 0.5,           // Normalband = Baseline ± 0,5 × SD (Smallest Worthwhile Change)
    noticeableFactor: 1.0,    // "spürbare" Abweichung (zählt für Gelb) ab 1,0 × SD. Werte zwischen
                              // Bandrand (0,5 SD) und 1,0 SD gelten als "leicht außerhalb" und werden
                              // angezeigt, kippen die Ampel aber nicht. Für die strenge Variante
                              // ("alles außerhalb des Bandes zählt") auf 0,5 setzen.
    strongFactor: 1.5,        // "deutliche" Abweichung ab 1,5 × SD in die ungünstige Richtung
    sdFloorRhr: 1.5,          // Mindest-SD Ruhepuls (bpm) – verhindert ein winziges Band
    sdFloorHrv: 3,            // Mindest-SD HRV (ms)
    sdFloorSleep: 20,         // Mindest-SD Schlafdauer (min)
    sdFloorSleepScore: 3,     // Mindest-SD Sleep Score (Punkte)
    excludeSickFromBaseline: 1, // Krank-Tage fließen nicht in die Baseline ein (1 = ja)

    // --- Ampel ------------------------------------------------------
    moodGreenMin: 3,          // Grün nur, wenn Morgengefühl mindestens so hoch
    redMinStrong: 2,          // Rot ab so vielen gleichzeitig DEUTLICHEN Abweichungen

    // --- Krankheitsfrühwarnung -------------------------------------
    illnessMinSignals: 3,     // alternativ zu "Ruhepuls hoch UND HRV tief": so viele Signale, mind. 1 davon Puls/HRV
    illnessRhrZ: 0,           // persönliche Schwelle Ruhepuls in SD (0 = Standard: "spürbar", siehe noticeableFactor)
    illnessHrvZ: 0,           // persönliche Schwelle HRV in SD (0 = Standard)
    moodLowMax: 2,            // Morgengefühl bis zu diesem Wert gilt als "schlecht"
    stressConfounderMin: 4,   // Stress ab diesem Wert gilt als Störfaktor

    // --- Trainingsbelastung ----------------------------------------
    hardSessionLoad: 420,     // Einheit gilt als hart ab Dauer × RPE (z. B. 60 min × 7)
    hardSessionRpe: 8,        // … oder ab dieser Anstrengung
    loadSpikeRatio: 1.3,      // Hinweis, wenn Woche > 1,3 × Schnitt der Vorwochen
    loadSpikeStrongRatio: 1.5,// deutlicher Hinweis ab 1,5 ×
    concentrationShare: 0.8,  // einseitig, wenn die 2 härtesten Tage ≥ 80 % der Woche tragen …
    concentrationMinDays: 3,  // … und an mindestens 3 Tagen trainiert wurde
    minWeeklyLoad: 300,       // unter dieser Wochenbelastung keine Belastungshinweise

    // --- Leistungskurve --------------------------------------------
    efMinDuration: 20,        // nur lockere Läufe ab 20 Minuten
    efSmoothRuns: 5,          // gleitender Schnitt über 5 Läufe
    efHrWindow: 5             // "gleicher Puls"-Ansicht: ± 5 bpm um den gewählten Puls
  };

  /* ------------------------------------------------------------------
     DATUM (immer lokale Zeit, nie UTC)
     ------------------------------------------------------------------ */
  const pad = n => String(n).padStart(2, '0');
  const dateStr = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parseDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const today = () => dateStr(new Date());
  const addDays = (s, n) => { const d = parseDate(s); d.setDate(d.getDate() + n); return dateStr(d); };
  const daysBetween = (a, b) => Math.round((parseDate(b) - parseDate(a)) / 86400000);
  const weekStart = s => { const d = parseDate(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return dateStr(d); };

  /* ------------------------------------------------------------------
     STATISTIK
     ------------------------------------------------------------------ */
  const isNum = v => typeof v === 'number' && isFinite(v);
  const mean = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : null;
  function sd(a) {               // Stichproben-Standardabweichung
    if (a.length < 2) return 0;
    const m = mean(a);
    return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1));
  }
  function median(a) {
    if (!a.length) return null;
    const s = [...a].sort((x, y) => x - y), i = Math.floor(s.length / 2);
    return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2;
  }

  /* ------------------------------------------------------------------
     PROFIL
     ------------------------------------------------------------------ */
  // Maximalpuls-Schätzung nach Tanaka et al. 2001: 208 − 0,7 × Alter.
  // Streuung zwischen Personen ca. ± 10 bpm → wird immer als Schätzung markiert.
  const estimateHrMax = age => Math.round(208 - 0.7 * age);

  function effectiveHrMax(p) {
    if (p && isNum(p.hrMax)) return { value: p.hrMax, estimated: false };
    if (p && isNum(p.age)) return { value: estimateHrMax(p.age), estimated: true };
    return null;
  }

  // BMI = Gewicht / Größe² (WHO-Kategorien). Nur Nebeninformation.
  function bmi(p) {
    if (!p || !isNum(p.weight) || !isNum(p.height)) return null;
    const v = p.weight / (p.height / 100) ** 2;
    const cat = v < 18.5 ? 'Untergewicht' : v < 25 ? 'Normalgewicht' : v < 30 ? 'Übergewicht' : 'Adipositas';
    return { value: v, category: cat };
  }

  // Grobe Normbereiche NUR für die ersten Tage ohne eigene Baseline.
  // Bewusst breit, weil die Streuung zwischen Menschen sehr groß ist.
  function populationNorms(p) {
    const age = (p && p.age) || 25, female = p && p.sex === 'w';
    const trained = p && p.runsPerWeek >= 3;
    // Ruhepuls (nachts gemessen, wie Garmin): junge aktive Erwachsene grob 45–68
    let rhr = [48, 68];
    if (female) rhr = [rhr[0] + 3, rhr[1] + 3];
    if (age >= 40) rhr = [rhr[0] + 2, rhr[1] + 2];
    if (trained) rhr = [rhr[0] - 4, rhr[1] - 4];
    // HRV (nächtlicher RMSSD-Schnitt) nimmt mit dem Alter ab
    const hrv = age < 25 ? [45, 100] : age < 35 ? [38, 90] : age < 45 ? [30, 75] : age < 55 ? [25, 60] : [20, 50];
    return {
      rhr, hrv,
      sleep: [420, 540],      // 7–9 h Empfehlung für Erwachsene
      sleepScore: [70, 100]   // Garmin: ab ~70 "ordentlich"
    };
  }

  /* ------------------------------------------------------------------
     METRIKEN
     badDir: +1 = höher ist ungünstig (Ruhepuls), −1 = niedriger ist ungünstig
     ------------------------------------------------------------------ */
  const METRICS = {
    rhr:        { label: 'Ruhepuls',    short: 'Ruhepuls', unit: 'bpm', badDir: +1, floor: 'sdFloorRhr' },
    hrv:        { label: 'HRV',         short: 'HRV',      unit: 'ms',  badDir: -1, floor: 'sdFloorHrv' },
    sleep:      { label: 'Schlafdauer', short: 'Schlaf',   unit: 'min', badDir: -1, floor: 'sdFloorSleep' },
    sleepScore: { label: 'Sleep Score', short: 'Score',    unit: '',    badDir: -1, floor: 'sdFloorSleepScore' }
  };
  const METRIC_KEYS = Object.keys(METRICS);

  function metricValue(c, key) {
    if (!c) return null;
    const v = key === 'sleep' ? c.sleepMin : c[key];   // auch 'mood' möglich
    return isNum(v) ? v : null;
  }

  /* ------------------------------------------------------------------
     BASELINE
     Mittelwert der letzten 7 Kalendertage (ohne den heutigen Tag),
     Normalband = ± swcFactor × SD der letzten 4 Wochen.
     ------------------------------------------------------------------ */
  function baseline(state, key, date, P) {
    const recent = [], all = [];
    for (let i = 1; i <= P.sdWindowDays; i++) {
      const c = state.checkins[addDays(date, -i)];
      if (!c || (P.excludeSickFromBaseline && c.sick)) continue;
      const v = metricValue(c, key);
      if (v === null) continue;
      all.push(v);
      if (i <= P.baselineDays) recent.push(v);
    }
    if (all.length < P.minBaselineDays) return { status: 'building', n: all.length, need: P.minBaselineDays };
    // Fallback: wenn in den letzten 7 Tagen < 3 Werte, die letzten 7 vorhandenen Werte nehmen
    const m = recent.length >= 3 ? mean(recent) : mean(all.slice(0, 7));
    const s = Math.max(sd(all), METRICS[key] ? P[METRICS[key].floor] : 0.5);  // Morgengefühl: Mindest-SD 0,5
    const half = P.swcFactor * s;
    return {
      status: 'ok', mean: m, sd: s, lo: m - half, hi: m + half, n: all.length,
      quality: all.length >= P.goodBaselineDays ? 'stabil' : 'vorläufig'
    };
  }

  /* Ein Wert wird gegen Baseline (oder grobe Norm) eingeordnet.
     level: missing | better | ok | slight (leicht außerhalb) | noticeable (spürbar) | strong (deutlich) */
  function evaluate(value, base, norm, key, P) {
    if (value === null) return { level: 'missing', key };
    const dir = METRICS[key].badDir;
    if (base.status === 'ok') {
      const z = (value - base.mean) / base.sd;   // Abweichung in SD
      const dz = z * dir;                         // > 0 = ungünstige Richtung
      const level = dz >= P.strongFactor ? 'strong'
        : dz > Math.max(P.noticeableFactor, P.swcFactor) ? 'noticeable'
        : dz > P.swcFactor ? 'slight'
        : dz < -P.swcFactor ? 'better' : 'ok';
      return { level, key, value, z, dz, mean: base.mean, lo: base.lo, hi: base.hi, source: 'baseline', quality: base.quality };
    }
    const [lo, hi] = norm;
    const bad = dir > 0 ? value > hi : value < lo;
    return { level: bad ? 'noticeable' : 'ok', key, value, lo, hi, source: 'norm', n: base.n, need: base.need };
  }

  function evaluateDay(state, date, P) {
    const c = state.checkins[date];
    const norms = populationNorms(state.profile);
    const out = {};
    METRIC_KEYS.forEach(k => {
      out[k] = evaluate(metricValue(c, k), baseline(state, k, date, P), norms[k], k, P);
    });
    return out;
  }

  /* ------------------------------------------------------------------
     STÖRFAKTOREN (Angaben im Check-in zum Vortag)
     ------------------------------------------------------------------ */
  function confounders(c, P) {
    if (!c) return [];
    const list = [];
    if (c.alcohol) list.push('Alkohol am Vortag');
    if (c.lateMeal) list.push('späte Mahlzeit');
    if (isNum(c.stress) && c.stress >= P.stressConfounderMin) list.push('hoher Stress');
    if (c.irregular) list.push('unregelmäßiger Schlafrhythmus');
    return list;
  }

  /* ------------------------------------------------------------------
     TRAININGSBELASTUNG (Session-RPE nach Foster et al. 2001)
     Belastung einer Einheit = Dauer (min) × Anstrengung (RPE 1–10)
     ------------------------------------------------------------------ */
  const sessionLoad = s => (isNum(s.durationMin) && isNum(s.rpe)) ? Math.round(s.durationMin * s.rpe) : 0;

  function dailyLoads(sessions) {
    const m = {};
    sessions.forEach(s => { m[s.date] = (m[s.date] || 0) + sessionLoad(s); });
    return m;
  }

  // Wochenbelastung bis einschließlich `date` vs. Schnitt der 3 Wochen davor
  function loadStatus(state, date, P) {
    const sessions = state.sessions;
    if (!sessions.length) return { hasData: false, hints: [] };
    const dl = dailyLoads(sessions);
    const week = [];
    for (let i = 0; i < 7; i++) week.push(dl[addDays(date, -i)] || 0);
    const acute = week.reduce((a, b) => a + b, 0);
    const first = sessions.reduce((m, s) => s.date < m ? s.date : m, sessions[0].date);
    const fullBlocks = Math.max(0, Math.min(3, Math.floor((daysBetween(first, date) - 6) / 7)));
    const blocks = [];
    for (let k = 1; k <= fullBlocks; k++) {
      let sum = 0;
      for (let i = 0; i < 7; i++) sum += dl[addDays(date, -(7 * k + i))] || 0;
      blocks.push(sum);
    }
    const chronic = blocks.length >= 2 ? mean(blocks) : null;   // mind. 2 Vergleichswochen
    const ratio = chronic ? acute / chronic : null;
    const sorted = [...week].sort((a, b) => b - a);
    const trainingDays = week.filter(v => v > 0).length;
    const top2share = acute ? (sorted[0] + sorted[1]) / acute : 0;

    const hints = [];
    if (ratio !== null && acute >= P.minWeeklyLoad) {
      if (ratio >= P.loadSpikeStrongRatio) hints.push({ kind: 'spike', strong: true, text: `Die letzten 7 Tage liegen deutlich über deinem Schnitt der Vorwochen (etwa ${fmtRatio(ratio)}). Steigere lieber schrittweise.` });
      else if (ratio >= P.loadSpikeRatio) hints.push({ kind: 'spike', strong: false, text: `Die letzten 7 Tage liegen spürbar über deinem Schnitt der Vorwochen (etwa ${fmtRatio(ratio)}).` });
    }
    if (acute >= P.minWeeklyLoad && trainingDays >= P.concentrationMinDays && top2share >= P.concentrationShare) {
      hints.push({ kind: 'concentration', strong: false, text: `Sehr einseitig verteilt: Zwei Tage tragen ca. ${Math.round(top2share * 10) * 10} % der Wochenbelastung.` });
    }
    return { hasData: true, acute, chronic, ratio, blocks, week, trainingDays, top2share, hints };
  }
  const fmtRatio = r => r.toFixed(1).replace('.', ',') + '-fach';

  // Harte Einheiten am Vortag / Vorvortag – erklären erhöhten Ruhepuls & tiefere HRV
  function recentHardSessions(state, date, P) {
    const from = addDays(date, -2), to = addDays(date, -1);
    return state.sessions.filter(s => s.date >= from && s.date <= to &&
      (sessionLoad(s) >= P.hardSessionLoad || (isNum(s.rpe) && s.rpe >= P.hardSessionRpe)));
  }

  function loadContext(state, date, P) {
    const hard = recentHardSessions(state, date, P);
    const ls = loadStatus(state, addDays(date, -1), P);
    const spike = ls.hints.some(h => h.kind === 'spike');
    const reasons = [];
    if (hard.length) reasons.push(hard.length > 1 ? 'harte Einheiten in den letzten 2 Tagen' : 'harte Einheit in den letzten 2 Tagen');
    if (spike) reasons.push('deutlich mehr Belastung als in den Vorwochen');
    return { hard, spike, active: hard.length > 0 || spike, reasons, status: ls };
  }

  /* ------------------------------------------------------------------
     TAGESBEREITSCHAFT (Ampel)
     Grün : alles im Normalband UND Morgengefühl ≥ moodGreenMin
     Gelb : 1–2 Werte spürbar daneben ODER Morgengefühl niedrig
     Rot  : mind. redMinStrong Werte gleichzeitig DEUTLICH daneben
     Nach harter Belastung wird Rot, das nur aus Ruhepuls/HRV kommt,
     auf Gelb gesenkt – das ist dann erwartbar und kein Alarm.
     ------------------------------------------------------------------ */
  function readiness(state, date, P) {
    const c = state.checkins[date];
    if (!c || METRIC_KEYS.every(k => metricValue(c, k) === null) && !isNum(c.mood)) return { status: 'none' };
    const ev = evaluateDay(state, date, P);
    const list = METRIC_KEYS.map(k => ev[k]);
    const bad = list.filter(e => e.level === 'noticeable' || e.level === 'strong');
    const strong = list.filter(e => e.level === 'strong');
    const mood = isNum(c.mood) ? c.mood : null;
    const moodLow = mood !== null && mood < P.moodGreenMin;
    const conf = confounders(c, P);
    const load = loadContext(state, date, P);
    const building = list.some(e => e.source === 'norm');

    let status = 'green';
    if (strong.length >= P.redMinStrong) status = 'red';
    else if (bad.length || moodLow) status = 'yellow';

    let loadDowngrade = false;
    if (status === 'red' && load.active && strong.every(e => e.key === 'rhr' || e.key === 'hrv')) {
      status = 'yellow'; loadDowngrade = true;
    }

    const reasons = [];
    bad.forEach(e => reasons.push(describeDeviation(e)));
    if (moodLow) reasons.push(`Morgengefühl nur ${mood} von 5.`);
    const slight = list.filter(e => e.level === 'slight');
    if (slight.length) reasons.push('Leicht außerhalb des Bandes, aber noch im Rahmen: ' + slight.map(e => METRICS[e.key].label).join(', ') + '.');
    const better = list.filter(e => e.level === 'better' && e.key === 'hrv');
    if (better.length) reasons.push('HRV liegt über deinem Band – meist gut, kann aber selten auch kurz vor einem Infekt auftreten.');
    if (!bad.length && !moodLow && !slight.length) reasons.push(building ? 'Alle Werte liegen im groben Normbereich.' : 'Ruhepuls, HRV und Schlaf liegen in deinem Normalband.');
    if (loadDowngrade) reasons.push('Nach der harten Belastung zuletzt sind höherer Ruhepuls und tiefere HRV erwartbar – deshalb Gelb statt Rot.');
    else if (load.active && bad.some(e => e.key === 'rhr' || e.key === 'hrv')) reasons.push('Möglicher Grund: ' + load.reasons.join(', ') + '.');
    if (conf.length && bad.length) reasons.push('Mögliche Störfaktoren: ' + conf.join(', ') + '.');

    const titles = { green: 'Bereit', yellow: 'Mit Bedacht', red: 'Erholung' };
    const advice = {
      green: 'Harte Einheit ist drin, wenn du dich auch so fühlst.',
      yellow: 'Lieber locker oder kürzer trainieren.',
      red: 'Heute Erholung oder nur ganz locker bewegen.'
    };
    const missing = list.filter(e => e.level === 'missing').map(e => METRICS[e.key].label);
    return { status, title: titles[status], advice: advice[status], reasons, ev, mood, conf, load, building, missing, loadDowngrade };
  }

  function describeDeviation(e) {
    const m = METRICS[e.key];
    const v = e.key === 'sleep' ? fmtMin(e.value) : Math.round(e.value) + (m.unit ? ' ' + m.unit : '');
    const band = e.key === 'sleep' ? `${fmtMin(e.lo)}–${fmtMin(e.hi)}` : `${Math.round(e.lo)}–${Math.round(e.hi)}`;
    const where = m.badDir > 0 ? 'über' : 'unter';
    const what = e.source === 'norm' ? 'dem groben Normbereich' : 'deinem Normalband';
    const strength = e.level === 'strong' ? 'deutlich ' : '';
    return `${m.label} ${v} – ${strength}${where} ${what} (${band}).`;
  }
  function fmtMin(min) {
    if (!isNum(min)) return '–';
    const h = Math.floor(min / 60), m = Math.round(min - h * 60);
    return m === 60 ? `${h + 1} h 0 min` : `${h} h ${m} min`;
  }

  /* ------------------------------------------------------------------
     KRANKHEITS-FRÜHWARNUNG
     Nur bei MEHREREN gleichzeitigen Signalen, nie bei einem Ausreißer.
     Signale: Ruhepuls über Band, HRV unter Band, Schlaf kürzer/schlechter,
     Morgengefühl schlecht. Auslöser: (Ruhepuls hoch UND HRV tief) ODER
     mind. illnessMinSignals Signale, davon mind. eines Ruhepuls/HRV.
     Störfaktoren und harte Belastung schwächen die Warnung ab.
     ------------------------------------------------------------------ */
  function illnessSignals(state, date, P) {
    const c = state.checkins[date];
    if (!c) return null;
    const bR = baseline(state, 'rhr', date, P), bH = baseline(state, 'hrv', date, P);
    if (bR.status !== 'ok' || bH.status !== 'ok') return { ready: false };
    const ev = evaluateDay(state, date, P);
    const std = Math.max(P.noticeableFactor, P.swcFactor);
    const tR = P.illnessRhrZ > 0 ? P.illnessRhrZ : std;   // persönliche Schwelle, falls gesetzt
    const tH = P.illnessHrvZ > 0 ? P.illnessHrvZ : std;
    const rhrUp = ev.rhr.level !== 'missing' && ev.rhr.dz > tR;
    const hrvDown = ev.hrv.level !== 'missing' && ev.hrv.dz > tH;
    const sleepWorse = ['noticeable', 'strong'].includes(ev.sleep.level) || ['noticeable', 'strong'].includes(ev.sleepScore.level);
    const moodLow = isNum(c.mood) && c.mood <= P.moodLowMax;
    const phys = (rhrUp ? 1 : 0) + (hrvDown ? 1 : 0);
    const total = phys + (sleepWorse ? 1 : 0) + (moodLow ? 1 : 0);
    const triggered = (rhrUp && hrvDown) || (total >= P.illnessMinSignals && phys >= 1);
    const strongPhys = ev.rhr.level === 'strong' && ev.hrv.level === 'strong';
    return { ready: true, ev, rhrUp, hrvDown, sleepWorse, moodLow, phys, total, triggered, strongPhys };
  }

  function illness(state, date, P) {
    const s = illnessSignals(state, date, P);
    if (!s) return { active: false, reason: 'nodata' };
    if (!s.ready) return { active: false, reason: 'baseline' };
    if (!s.triggered) return { active: false, reason: 'ok', signals: s };
    const c = state.checkins[date];
    const prev = illnessSignals(state, addDays(date, -1), P);
    const persistent = !!(prev && prev.ready && prev.triggered);

    let level = 1;                                     // 1 = Hinweis
    if (s.strongPhys || s.total >= 3 || persistent) level = 2;  // 2 = deutlicher Hinweis
    const conf = confounders(c, P);
    const load = loadContext(state, date, P);
    const explain = conf.concat(load.reasons);
    if (explain.length) level -= 1;                   // Störfaktor → abschwächen

    const parts = [];
    if (s.rhrUp) parts.push('Ruhepuls über deinem Band');
    if (s.hrvDown) parts.push('HRV unter deinem Band');
    if (s.sleepWorse) parts.push('Schlaf kürzer oder schlechter');
    if (s.moodLow) parts.push('schlechtes Morgengefühl');

    let text;
    if (level <= 0) text = `Mehrere Werte weichen ab (${parts.join(', ')}), das lässt sich aber wahrscheinlich durch ${explain.join(', ')} erklären. Beobachte es morgen nochmal.`;
    else if (level === 1) text = `Mehrere Werte weichen gleichzeitig ab: ${parts.join(', ')}. So ein Muster tritt manchmal vor einem Infekt auf – oder nach Stress. Achte heute auf dich.`;
    else text = `${parts.join(', ')}${persistent ? ' – und das schon den zweiten Tag' : ''}. Dieses Muster tritt manchmal vor einem Infekt auf. Lieber Pause oder nur ganz locker und schauen, wie es dir geht.`;
    if (level > 0 && explain.length) text += ` Mögliche Mitursache: ${explain.join(', ')}.`;

    return { active: true, level: Math.max(0, level), text, parts, explain, persistent, signals: s };
  }

  /* ------------------------------------------------------------------
     LERNMODUS
     Vergleicht die Tage VOR markierten Erkrankungen mit normalen Tagen
     und schlägt persönliche Schwellen vor (Youden-Index = Trefferquote
     minus Fehlalarmquote). Erst nach ein paar Monaten & ≥ 3 Erkrankungen.
     ------------------------------------------------------------------ */
  function learning(state, P) {
    const dates = Object.keys(state.checkins).sort();
    const res = { episodes: 0, spanDays: 0, ready: false, minEpisodes: 3, minSpan: 90 };
    if (!dates.length) return res;
    res.spanDays = daysBetween(dates[0], dates[dates.length - 1]) + 1;
    const sick = d => !!(state.checkins[d] && state.checkins[d].sick);
    const onsets = dates.filter(d => sick(d) && !sick(addDays(d, -1)));
    res.episodes = onsets.length;

    // Für jede Erkrankung: stärkste Abweichung in den 3 Tagen davor
    const pre = onsets.map(on => {
      let r = null, h = null;
      for (let i = 1; i <= 3; i++) {
        const d = addDays(on, -i);
        if (!state.checkins[d] || sick(d)) continue;
        const ev = evaluateDay(state, d, P);
        if (ev.rhr.source === 'baseline') r = r === null ? ev.rhr.dz : Math.max(r, ev.rhr.dz);
        if (ev.hrv.source === 'baseline') h = h === null ? ev.hrv.dz : Math.max(h, ev.hrv.dz);
      }
      return { onset: on, rhr: r, hrv: h };
    }).filter(e => e.rhr !== null || e.hrv !== null);

    const nearSick = new Set();
    onsets.forEach(on => { for (let i = -3; i <= 0; i++) nearSick.add(addDays(on, i)); });
    const normal = [];
    dates.forEach(d => {
      if (sick(d) || nearSick.has(d)) return;
      const ev = evaluateDay(state, d, P);
      if (ev.rhr.source === 'baseline' || ev.hrv.source === 'baseline')
        normal.push({ rhr: ev.rhr.source === 'baseline' ? ev.rhr.dz : null, hrv: ev.hrv.source === 'baseline' ? ev.hrv.dz : null });
    });
    res.pre = pre; res.normalDays = normal.length;
    res.avgPreRhr = mean(pre.map(e => e.rhr).filter(isNum));
    res.avgPreHrv = mean(pre.map(e => e.hrv).filter(isNum));
    res.ready = pre.length >= res.minEpisodes && res.spanDays >= res.minSpan && normal.length >= 30;
    if (!res.ready) return res;

    const best = key => {
      const p = pre.map(e => e[key]).filter(isNum), n = normal.map(e => e[key]).filter(isNum);
      let top = null;
      for (let t = 0.3; t <= 2.51; t += 0.1) {
        const hit = p.filter(v => v > t).length / p.length;
        const fa = n.filter(v => v > t).length / n.length;
        const j = hit - fa;
        if (!top || j > top.j) top = { t: Math.round(t * 10) / 10, hit, fa, j };
      }
      return top;
    };
    res.suggestRhr = best('rhr');
    res.suggestHrv = best('hrv');
    return res;
  }

  /* ------------------------------------------------------------------
     LEISTUNGSKURVE – Effizienzfaktor (EF)
     EF = Geschwindigkeit (m/min) ÷ Ø Puls. Höher = effizienter.
     Nur lockere Dauerläufe ab efMinDuration Minuten.
     ------------------------------------------------------------------ */
  function speedMpm(s) {          // Meter pro Minute
    if (isNum(s.distanceKm) && s.distanceKm > 0 && isNum(s.durationMin) && s.durationMin > 0) return s.distanceKm * 1000 / s.durationMin;
    if (isNum(s.paceSec) && s.paceSec > 0) return 1000 / (s.paceSec / 60);
    return null;
  }

  function efRuns(state, P) {
    return state.sessions
      .filter(s => s.sport === 'Laufen' && s.type === 'locker' && isNum(s.durationMin) && s.durationMin >= P.efMinDuration && isNum(s.avgHr) && s.avgHr > 0 && speedMpm(s))
      .map(s => { const v = speedMpm(s); return { s, date: s.date, speed: v, kmh: v * 60 / 1000, hr: s.avgHr, ef: v / s.avgHr }; })
      .sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  }

  // Gleitender Durchschnitt über die letzten n Läufe (inklusive aktuellem)
  function smooth(values, n) {
    return values.map((_, i) => mean(values.slice(Math.max(0, i - n + 1), i + 1)));
  }

  // "km/h bei Referenzpuls" – macht den EF anschaulich: EF × Puls × 60 / 1000
  const kmhAtHr = (ef, hr) => ef * hr * 60 / 1000;

  // Zweiter Blick: nur Läufe in einem ähnlichen Pulsbereich
  function similarHrRuns(runs, center, w) {
    return runs.filter(r => Math.abs(r.hr - center) <= w);
  }

  /* ------------------------------------------------------------------
     HILFEN FÜR DIAGRAMME
     ------------------------------------------------------------------ */
  function weeklyLoads(state, from, to) {
    const dl = dailyLoads(state.sessions);
    const out = [];
    for (let w = weekStart(from); w <= to; w = addDays(w, 7)) {
      let sum = 0;
      for (let i = 0; i < 7; i++) sum += dl[addDays(w, i)] || 0;
      out.push({ week: w, load: sum });
    }
    return out;
  }

  function seriesWithBand(state, key, from, to, P) {
    const rows = [];
    for (let d = from; d <= to; d = addDays(d, 1)) {
      const c = state.checkins[d];
      const b = baseline(state, key, d, P);
      rows.push({
        date: d,
        value: metricValue(c, key),
        mean: b.status === 'ok' ? b.mean : null,
        lo: b.status === 'ok' ? b.lo : null,
        hi: b.status === 'ok' ? b.hi : null,
        sick: !!(c && c.sick)
      });
    }
    return rows;
  }

  global.Calc = {
    DEFAULT_PARAMS, METRICS, METRIC_KEYS,
    dateStr, parseDate, today, addDays, daysBetween, weekStart,
    mean, sd, median, isNum,
    estimateHrMax, effectiveHrMax, bmi, populationNorms,
    metricValue, baseline, evaluate, evaluateDay, confounders,
    sessionLoad, dailyLoads, loadStatus, loadContext, recentHardSessions,
    readiness, illness, illnessSignals, learning,
    speedMpm, efRuns, smooth, kmhAtHr, similarHrRuns,
    weeklyLoads, seriesWithBand, fmtMin
  };
})(typeof window !== 'undefined' ? window : globalThis);
