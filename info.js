/* Info-Texte: Rechenweg + Studienhintergrund + Art der Evidenz.
   Ehrlich bei Unsicherheit – keine erfundene Präzision. */
(function (global) {
  'use strict';
  const I = {};

  I.readiness = {
    title: 'Tagesbereitschaft',
    calc: `<p>Für Ruhepuls, HRV, Schlafdauer und Sleep Score wird jeweils deine <b>Baseline</b> berechnet (gleitender 7-Tage-Schnitt) und ein <b>Normalband</b> darum (± 0,5 × Standardabweichung der letzten 4 Wochen).</p>
      <ul><li><b>Grün:</b> kein Wert spürbar daneben und Morgengefühl mindestens 3.</li>
      <li><b>Gelb:</b> ein bis zwei Werte spürbar daneben (Standard: ab 1 SD in die ungünstige Richtung) oder Morgengefühl unter 3.</li>
      <li><b>Rot:</b> mindestens zwei Werte gleichzeitig deutlich daneben (Standard: ab 1,5 SD).</li></ul>
      <p>Werte knapp außerhalb des Bandes werden als „leicht außerhalb“ angezeigt, kippen die Ampel aber nicht – sonst wäre sie bei vier Messwerten an jedem zweiten Tag gelb. Nach einer harten Einheit oder Woche wird Rot, das nur aus Ruhepuls und HRV kommt, auf Gelb gesenkt, weil das dann erwartbar ist.</p>
      <p>Alle Schwellen findest du unter <b>Mehr → Schwellenwerte</b>. Justier sie nach ein paar Wochen anhand deiner echten Daten nach.</p>`,
    evidence: [
      ['Reviews & Praxisempfehlungen', 'Abweichungen von der individuellen Baseline gelten als empfindlichere Marker für frühe körperliche Veränderungen als Bevölkerungsnormen. Aktuelle Empfehlungen setzen auf gleitende 7-Tage-Baselines (z. B. Plews et al. 2013, Buchheit 2014).'],
      ['Meta-Analyse', 'HRV-gesteuertes Training verbesserte vagal bedingte HRV-Werte, zeigte aber keinen Effekt auf den Ruhepuls.'],
      ['Review (Freizeitläufer)', 'Die HRV-Methode ist nützlich für physiologische Marker, aber nicht zwingend die beste Methode zur Leistungsoptimierung.']
    ],
    caveat: 'Die Ampel ist ein Warnsystem, kein Garant für schnellere Läufe. Die genauen Schwellen geben die Studien nicht vor – die Startwerte sind Richtwerte.'
  };

  I.baseline = {
    title: 'Baseline & Normalband',
    calc: `<p><b>Baseline</b> = Durchschnitt deiner Werte der letzten 7 Tage (ohne heute). Gibt es darin weniger als 3 Werte, nimmt die App die letzten 7 vorhandenen Werte aus 4 Wochen.</p>
      <p><b>Normalband</b> = Baseline ± 0,5 × Standardabweichung deiner Werte der letzten 4 Wochen. Damit das Band bei sehr gleichmäßigen Werten nicht winzig wird, gibt es eine Mindest-Streuung (z. B. 1,5 bpm beim Ruhepuls).</p>
      <p>Tage, die du als „war krank“ markierst, fließen standardmäßig nicht in die Baseline ein.</p>
      <p><b>Aufbauphase:</b> Unter 7 Messtagen gibt es noch keine Baseline – dann vergleicht die App mit groben Normbereichen aus deinem Profil. Ab 7 Tagen ist die Baseline <i>vorläufig</i>, ab ca. 3–4 Wochen <i>stabil</i>.</p>`,
    evidence: [
      ['Konzept aus der Sportwissenschaft', 'Smallest Worthwhile Change (kleinste relevante Änderung, Hopkins): Für das Monitoring einzelner Sportler wird häufig etwa 0,5 × die eigene Standardabweichung als Schwelle genutzt.'],
      ['Beobachtungsstudien an Ausdauersportlern', 'Gleitende 7-Tage-Mittelwerte der HRV bilden Trainingsanpassung zuverlässiger ab als Einzelmessungen (Plews et al. 2012/2013).']
    ],
    caveat: 'Der Faktor 0,5 ist eine Konvention, kein Naturgesetz. Er lässt sich einstellen.'
  };

  I.norms = {
    title: 'Grobe Normbereiche',
    calc: `<p>Solange du weniger als 7 Messtage hast, zeigt die App sehr breite Orientierungsbereiche, abhängig von Alter, Geschlecht und Trainingsstand: Ruhepuls (nachts gemessen) grob 45–70 bpm, HRV (nächtlicher RMSSD) je nach Alter grob 20–100 ms, Schlaf 7–9 h, Sleep Score ab ca. 70.</p>`,
    evidence: [['Bevölkerungsdaten / Empfehlungen', 'Normwerte schwanken zwischen Menschen enorm – zwei gesunde, gleich fitte Personen können bei der HRV um den Faktor zwei auseinanderliegen. Schlafempfehlung 7–9 h für Erwachsene (Fachgesellschaften).']],
    caveat: 'Diese Bereiche sind nur ein Platzhalter. Sobald deine Baseline steht, zählt ausschließlich sie.'
  };

  I.rhr = {
    title: 'Ruhepuls',
    calc: `<p>Abgelesen von deiner Garmin (Ruhepuls des Tages bzw. der Nacht). Ungünstig ist ein Wert <b>über</b> deinem Band.</p>`,
    evidence: [
      ['Beobachtungsstudien mit Wearables', 'Ein erhöhter Ruhepuls gegenüber der eigenen Baseline trat in Studien bei vielen Personen vor oder zu Beginn einer Infektion auf (z. B. Mishra et al. 2020).'],
      ['Meta-Analyse', 'HRV-gesteuertes Training veränderte den Ruhepuls nicht messbar.']
    ],
    caveat: 'Alkohol, Hitze, späte Mahlzeiten, Stress und harte Einheiten erhöhen den Ruhepuls ebenfalls.'
  };

  I.hrv = {
    title: 'HRV (Herzfrequenzvariabilität)',
    calc: `<p>Der nächtliche HRV-Wert von Garmin (Durchschnitt über die Nacht, ein RMSSD-Wert in ms). Ungünstig ist ein Wert <b>unter</b> deinem Band. Ein Wert deutlich darüber wird erwähnt, aber nicht als schlecht gewertet.</p>`,
    evidence: [
      ['Beobachtungsstudien an Ausdauersportlern', 'Fallende 7-Tage-HRV kann auf Ermüdung oder unzureichende Erholung hinweisen.'],
      ['Studien mit Wearables', 'Vor einer Erkrankung zeigt sich kein sauberer Abfall von Nacht zu Nacht – die Schlaf-HRV kann kurz vorher sogar leicht über der Baseline liegen, bevor sie fällt.']
    ],
    caveat: 'HRV ist stark individuell und verrauscht. Einzelne Nächte sind wenig aussagekräftig – der Trend zählt.'
  };

  I.sleep = {
    title: 'Schlafdauer',
    calc: `<p>Gesamtschlaf laut Garmin. Ungünstig ist ein Wert <b>unter</b> deinem Band. Mindest-Streuung 20 Minuten, damit nicht jede kurze Nacht anschlägt.</p>`,
    evidence: [['Empfehlungen / Beobachtungsstudien', 'Zu wenig Schlaf geht mit schlechterer Erholung und höherem Infektrisiko einher. 7–9 h gelten für Erwachsene als Richtwert.']],
    caveat: 'Wearables schätzen die Schlafdauer aus Bewegung und Puls – sie ist nicht so genau wie ein Schlaflabor.'
  };

  I.sleepScore = {
    title: 'Sleep Score (Garmin)',
    calc: `<p>Das ist ein <b>Herstellerwert</b> von Garmin (0–100). Die App rechnet bewusst keine eigene Schlafqualität, sondern übernimmt diesen Wert und vergleicht ihn mit deiner Baseline.</p>`,
    evidence: [['Herstellerangabe', 'Wie Garmin den Score genau berechnet, ist nicht öffentlich und nicht unabhängig validiert.']],
    caveat: 'Behandle ihn als groben Trend, nicht als Messwert.'
  };

  I.mood = {
    title: 'Morgengefühl',
    calc: `<p>Dein subjektives Gefühl am Morgen (1 = mies, 5 = top). Für Grün braucht es mindestens 3. Bei 1–2 zählt es auch als Signal für die Krankheitsfrühwarnung.</p>`,
    evidence: [['Reviews', 'Subjektive Fragebögen zum Befinden reagieren in Studien oft mindestens so empfindlich auf Belastung wie objektive Marker (z. B. Saw et al. 2016).']],
    caveat: 'Dein eigenes Gefühl ist ein vollwertiger Messwert – ignorier es nicht, auch wenn die Zahlen grün sind.'
  };

  I.illness = {
    title: 'Krankheitsfrühwarnung',
    calc: `<p>Ein Hinweis erscheint nur, wenn <b>mehrere Signale gleichzeitig</b> abweichen:</p>
      <ul><li>Ruhepuls über deinem Band <b>und</b> HRV unter deinem Band, oder</li>
      <li>mindestens 3 Signale (Ruhepuls, HRV, Schlaf kürzer/schlechter, Morgengefühl ≤ 2), davon mindestens eins Puls oder HRV.</li></ul>
      <p>Hält das Muster 2 Tage an oder sind Puls und HRV deutlich daneben, wird der Hinweis deutlicher. Hast du <b>Alkohol, späte Mahlzeit, hohen Stress oder unregelmäßigen Schlaf</b> angegeben oder gab es zuletzt <b>harte Belastung</b>, wird der Hinweis abgeschwächt und der mögliche Grund genannt.</p>
      <p>Erst ab 7 Messtagen aktiv. Mit dem <b>Lernmodus</b> (Mehr) kann die App nach einigen Monaten persönliche Schwellen vorschlagen.</p>`,
    evidence: [
      ['Beobachtungsstudien mit Wearables', 'Bei einem Teil der Erkrankungen zeigten sich vorher Abweichungen von Ruhepuls und HRV. Das Signal ist aber verrauscht: kein sauberer Anstieg von Nacht zu Nacht, die HRV kann kurz vorher sogar leicht über der Baseline liegen.'],
      ['Wichtig', 'Zahlen wie „63 % der Fälle früh erkannt“ aus Blogs sind keine belastbaren Fakten und werden hier bewusst nicht verwendet.']
    ],
    caveat: 'Das ist ein Hinweis, keine Diagnose. Die App kann Erkrankungen übersehen und Fehlalarme geben. Bei echten Beschwerden zählt dein Körper bzw. ein Arzt.'
  };

  I.load = {
    title: 'Trainingsbelastung',
    calc: `<p>Belastung pro Einheit = <b>Dauer in Minuten × Anstrengung (RPE 1–10)</b>, z. B. 45 min × 4 = 180.</p>
      <p><b>Wochenbelastung</b> = Summe der letzten 7 Tage. Verglichen wird mit dem Schnitt der 3 Wochen davor (mindestens 2 Vergleichswochen nötig).</p>
      <ul><li>Hinweis ab dem 1,3-fachen, deutlicher Hinweis ab dem 1,5-fachen der Vorwochen.</li>
      <li>Einseitige Woche: Die zwei härtesten Tage tragen ≥ 80 % der Belastung (bei mind. 3 Trainingstagen).</li>
      <li>Unter 300 Punkten pro Woche gibt es keine Hinweise.</li></ul>
      <p>Harte Einheiten (Belastung ≥ 420 oder RPE ≥ 8) in den letzten 2 Tagen erklären erhöhten Ruhepuls und tiefere HRV – das wird nicht als Krankheit gedeutet.</p>`,
    evidence: [
      ['Validierungsstudien', 'Session-RPE nach Foster et al. 2001: einfache, gut untersuchte Methode zur Erfassung der inneren Belastung.'],
      ['Umstrittenes Konzept', 'Der Vergleich „akute vs. chronische Belastung“ (Gabbett 2016) wird kritisiert – die Verletzungsvorhersage ist statistisch fragwürdig (Impellizzeri et al. 2020). Deshalb nur als grober Hinweis auf sprunghafte Steigerungen.']
    ],
    caveat: 'Die Grenzen sind vorsichtige Startwerte, keine gesicherten Schwellen.'
  };

  I.ef = {
    title: 'Leistungskurve (Effizienzfaktor)',
    calc: `<p><b>Effizienzfaktor = Geschwindigkeit (m/min) ÷ Ø Puls.</b> Beispiel: 9 km/h = 150 m/min bei Puls 154 → 0,97. Läufst du später bei gleichem Puls schneller oder brauchst bei gleichem Tempo weniger Puls, steigt der Wert.</p>
      <p>Damit's anschaulich ist, rechnet die App den Wert in <b>„km/h bei Referenzpuls“</b> um: EF × Puls × 60 ÷ 1000.</p>
      <p>Es zählen nur <b>lockere Dauerläufe ab 20 Minuten</b> – Intervalle, Tempoläufe und Wettkämpfe würden die Kurve verfälschen. Die Linie ist ein gleitender Schnitt über 5 Läufe, die Punkte sind einzelne Läufe (antippbar).</p>
      <p>Die Ansicht <b>„Gleicher Puls“</b> zeigt nur Läufe in einem ähnlichen Pulsbereich (± 5 bpm) und deren Tempo.</p>`,
    evidence: [['Praxiskennzahl', 'Der Effizienzfaktor stammt aus der Trainingspraxis im Ausdauersport. Das Prinzip (Tempo im Verhältnis zur Herzfrequenz als Marker aerober Fitness) ist physiologisch plausibel, die Kennzahl selbst ist aber wenig direkt in Studien validiert.']],
    caveat: 'Wärme, Müdigkeit, Steigung, Wind und Koffein beeinflussen den Puls. Die Kurve ist ein Trend, kein Messgerät.'
  };

  I.hrmax = {
    title: 'Maximalpuls',
    calc: `<p>Am besten aus einem harten Lauf (höchster Wert, den du je gesehen hast). Wenn du ihn nicht kennst, schätzt die App: <b>208 − 0,7 × Alter</b> (Tanaka et al. 2001).</p>`,
    evidence: [['Meta-Analyse', 'Die Tanaka-Formel ist genauer als „220 − Alter“, liegt im Einzelfall aber oft ± 10 bpm daneben.']],
    caveat: 'Eine Schätzung ist deutlich als solche markiert.'
  };

  I.bmi = {
    title: 'Body-Mass-Index',
    calc: `<p>BMI = Gewicht (kg) ÷ Größe (m)². Kategorien nach WHO.</p>`,
    evidence: [['Bevölkerungsstatistik', 'Der BMI unterscheidet nicht zwischen Muskel und Fett – bei sportlichen Menschen ist er nur eingeschränkt aussagekräftig.']],
    caveat: 'Reine Nebeninformation, fließt in keine Berechnung ein.'
  };

  I.reminders = {
    title: 'Warum keine echten Push-Erinnerungen?',
    calc: `<p>Erinnerungen zu festen Uhrzeiten bei <b>geschlossener</b> App bräuchten einen Server, der Push-Nachrichten schickt. Diese App hat bewusst keinen Server und kein Konto – deine Daten bleiben auf deinem Gerät.</p>
      <ul><li><b>iPhone:</b> Safari erlaubt Benachrichtigungen nur über Server-Push. Ohne Server gibt es keine verlässlichen Erinnerungen.</li>
      <li><b>Desktop:</b> Solange der Tab offen ist, kann die App zur eingestellten Zeit eine Benachrichtigung zeigen.</li></ul>
      <p><b>Zuverlässiger Ersatz:</b> Lade die Kalender-Erinnerung (.ics) und füge sie deinem Kalender hinzu – der erinnert dich täglich. Außerdem zeigt die App beim Öffnen immer, welche Einträge fehlen.</p>`,
    evidence: [],
    caveat: ''
  };

  I.learning = {
    title: 'Lernmodus',
    calc: `<p>Markierst du Tage als „war krank“, schaut die App auf die <b>3 Tage vor jeder Erkrankung</b> und vergleicht deren Abweichungen (in SD) mit normalen Tagen.</p>
      <p>Ab mindestens 3 Erkrankungen und ca. 3 Monaten Daten sucht sie für Ruhepuls und HRV die Schwelle, bei der „Treffer vor Erkrankungen minus Fehlalarme an normalen Tagen“ am größten ist, und schlägt sie dir vor. Übernehmen musst du sie selbst.</p>`,
    evidence: [['Eigene Auswertung', 'Mit wenigen Erkrankungen ist das statistisch sehr unsicher – drei Fälle sind eine Tendenz, kein Beweis.']],
    caveat: 'Je mehr markierte Erkrankungen, desto sinnvoller der Vorschlag.'
  };

  I.about = {
    title: 'Über Puls',
    calc: `<p>Puls ist ein persönliches Trainings- und Gesundheitstagebuch. Alle Daten bleiben lokal auf deinem Gerät, es gibt keine Cloud und kein Konto. Sichere regelmäßig mit <b>Export</b>, denn wenn der Browser-Speicher geleert wird, sind die Daten sonst weg.</p>
      <p>Alle Auswertungen zeigen über das ⓘ, wie sie berechnet wurden und auf welcher Art von Studie sie beruhen.</p>`,
    evidence: [],
    caveat: 'Puls ist ein Hilfsmittel und kein Medizinprodukt. Es stellt keine Diagnosen und ersetzt keine ärztliche Beratung.'
  };

  global.INFO = I;
})(typeof window !== 'undefined' ? window : globalThis);
