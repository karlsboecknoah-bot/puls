/* Demodaten zum Ausprobieren – 10 Wochen realistisch wirkende Werte.
   Werden klar als Demo markiert und lassen sich jederzeit löschen. */
(function (global) {
  'use strict';
  function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

  function makeDemo() {
    const C = global.Calc, r = rng(42), T = C.today();
    const gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += r(); return u - 3; };
    const days = 70;
    const checkins = {}, sessions = [];
    const sickStart = C.addDays(T, -33), sickEnd = C.addDays(T, -30);
    let id = 1;
    for (let i = days; i >= 0; i--) {
      const d = C.addDays(T, -i);
      const prog = (days - i) / days;               // 0 → 1 über die Zeit
      let rhr = 54 - 3 * prog + gauss() * 1.4;
      let hrv = 62 + 8 * prog + gauss() * 5;
      let sleep = 440 + gauss() * 30;
      let score = 78 + gauss() * 6;
      let mood = 4;
      const pre = C.daysBetween(d, sickStart);
      if (pre >= 1 && pre <= 2) { rhr += 4 + pre; hrv -= 12; score -= 8; mood = 3; }
      const sick = d >= sickStart && d <= sickEnd;
      if (sick) { rhr += 8; hrv -= 20; sleep += 40; score -= 12; mood = 2; }
      const wd = C.parseDate(d).getDay();
      const alcohol = wd === 0 && r() < 0.5;          // manchmal Sonntag (nach Samstag)
      if (alcohol) { rhr += 3; hrv -= 8; score -= 6; }
      const stress = i < 20 && r() < 0.3 ? 4 : 2 + Math.round(r());
      if (r() < 0.06) mood = 3;
      if (i === 0) { rhr += 3; hrv -= 9; mood = 3; }  // heute nach hartem Training
      checkins[d] = {
        date: d, rhr: Math.round(rhr), hrv: Math.round(hrv), sleepMin: Math.round(sleep / 5) * 5,
        sleepScore: Math.max(40, Math.min(98, Math.round(score))), mood,
        alcohol, lateMeal: r() < 0.12, stress, irregular: r() < 0.05, sick, note: ''
      };
      if (i === 0) continue;
      // Training: Di/Do/Sa locker, Mi manchmal Intervall, So langer Lauf
      if (sick) continue;
      const add = (o) => sessions.push(Object.assign({ id: 'demo' + (id++), date: d, sport: 'Laufen', note: '' }, o));
      if (wd === 2 || wd === 4 || wd === 6) {
        const hr = Math.round(150 + gauss() * 3);
        const eff = 0.97 + 0.07 * prog + gauss() * 0.02; // m/min pro Schlag
        const v = eff * hr;                                 // m/min
        const dur = 35 + Math.round(r() * 20);
        add({ type: 'locker', durationMin: dur, distanceKm: Math.round(v * dur / 10) / 100, avgHr: hr, maxHr: hr + 12, rpe: 3 + Math.round(r()), feel: 4 });
      } else if (wd === 3 && r() < 0.6) {
        add({ type: 'intervall', durationMin: 50, distanceKm: 8.4, avgHr: 166, maxHr: 186, rpe: 8, feel: 3, note: '6 × 800 m' });
      } else if (wd === 0) {
        const dur = 60 + Math.round(prog * 25);
        const hr = Math.round(149 + gauss() * 2);
        const v = (0.96 + 0.07 * prog) * hr;
        add({ type: 'locker', durationMin: dur, distanceKm: Math.round(v * dur / 10) / 100, avgHr: hr, maxHr: hr + 15, rpe: 5, feel: 4, note: 'Langer Lauf' });
      } else if (wd === 5 && r() < 0.5) {
        add({ sport: 'Kraft', type: null, durationMin: 40, rpe: 6, feel: 4 });
      }
      if (i === 1) add({ type: 'tempo', durationMin: 55, distanceKm: 11.2, avgHr: 172, maxHr: 184, rpe: 8, feel: 3, note: 'Tempodauerlauf, zäh' });
    }
    sessions.forEach(s => { if (s.distanceKm && s.durationMin) s.paceSec = Math.round(s.durationMin * 60 / s.distanceKm); });
    return {
      profile: { age: 19, sex: 'm', height: 182, weight: 74, hrMax: null, runsPerWeek: 3, trainingSince: C.addDays(T, -400).slice(0, 7), createdAt: C.addDays(T, -days) },
      checkins, sessions
    };
  }
  global.makeDemo = makeDemo;
})(typeof window !== 'undefined' ? window : globalThis);
