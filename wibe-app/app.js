// WiBe-App – Wirtschaftlichkeitsbetrachtung nach WiBe 5.0, mit eigenen Kriterienkatalogen
// Läuft lokal im Browser; speichert (abschaltbar) automatisch im Browser und als .wibe.json-Datei.
(function () {
  "use strict";

  const KATALOG_STANDARD = window.WIBE_KATALOG;
  const SPEICHER_SCHLUESSEL = "wibe-app-projekt-v1";
  const DATEI_VERSION = 1;

  // ---------- Katalog-Hilfen ----------
  const alleKriterien = (g) => g.kinder.flatMap((c) => (c.art === "gruppe" ? alleKriterien(c) : [c]));
  // Der Katalog gehört zum Projekt (S.katalog): ein Name steht für den eingebauten Standardkatalog, ein Objekt für einen eigenen.
  // Hauptgruppen mit Bewertungstyp 1 sind monetär (Kapitalwert), mit Typ 2 Nutzwertgruppen mit eigenem Kennwert (WiBe D, Q, E, I …).
  const KURZTITEL = {
    "Entwicklungskosten und Entwicklungsnutzen": ["Entwicklung", "Einmalige Kosten & Nutzen"],
    "Betriebskosten und Betriebsnutzen": ["Betrieb", "Laufende Kosten & Nutzen"],
    "Qualitativ-strategische Kriterien": ["Qualitativ-strategisch"],
    "Qualitativ-Strategische Kriterien": ["Qualitativ-strategisch"],
    "Externe Effekte": ["Externe Effekte"],
    "Dringlichkeitskriterien": ["Dringlichkeit"],
    "WiBe Invest": ["Invest"],
  };
  let K, MONETAER_GRUPPEN, QUALITATIV, MONETAER, SCHRITTE;
  const katalogVon = (d) => (d && d.katalog && typeof d.katalog === "object" ? d.katalog : KATALOG_STANDARD);
  const istStandardKatalog = () => K === KATALOG_STANDARD;
  function katalogAnwenden(kat) {
    K = kat;
    MONETAER_GRUPPEN = K.gruppen.filter((g) => g.typ === 1);
    QUALITATIV = K.gruppen.filter((g) => g.typ === 2);
    MONETAER = MONETAER_GRUPPEN.flatMap(alleKriterien);
    SCHRITTE = [
      { id: "projekt", titel: "Projekt", untertitel: "Rahmendaten" },
      { id: "richtwerte", titel: "Richtwerte", untertitel: "Kostensätze für Formeln" },
      { id: "alternativen", titel: "Alternativen", untertitel: "Was wird verglichen?" },
      ...K.gruppen.map((g) => {
        const kt = g.kurz ? [g.kurz] : KURZTITEL[g.titel] || [g.titel.length > 26 ? g.titel.slice(0, 25) + "…" : g.titel];
        return { id: "g" + g.nr, titel: kt[0], untertitel: g.typ === 1 ? kt[1] || "Kosten & Nutzen" : g.kennwert || "Nutzwert", gruppe: g };
      }),
      { id: "ergebnis", titel: "Ergebnis", untertitel: "Kennwerte & Export" },
    ];
    const el = document.getElementById("katalogname");
    if (el) el.textContent = K.name;
  }
  const schrittVonNr = (nr) => "g" + String(nr).split(".")[0];
  katalogAnwenden(KATALOG_STANDARD);

  // ---------- Zustand ----------
  const jetzt = new Date().getFullYear();
  let neueId = () => Math.random().toString(36).slice(2, 9);

  function neueAlternative(name) {
    return { id: neueId(), name, beschreibung: "", m: {}, p: {} };
  }

  function heute() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  // Eine Version ist ein vollständiger Stand: Alternativen, Richtwerte und Rechenparameter. Die aktive Version liegt direkt in
  // S.projekt / S.richtwerte / S.alternativen (daten = null), alle anderen in ihrem Feld "daten".
  function neueVersion(nummer) {
    return { id: neueId(), name: "Version " + nummer, notiz: "", erstellt: heute(), gesperrt: false, daten: null };
  }

  // Projektattribute, die der WiBe-Kalkulator standardmäßig mitführt; die Behörde wird als eigenes Attribut übertragen.
  const STANDARD_ATTRIBUTE = ["Finanzierung aus", "Haushaltsinformation", "Vorhabensnummer lt. IT-Rahmenkonzept"];
  const ATTR_BEHOERDE = "Behörde / Organisationseinheit";

  function neuesProjekt(kat = KATALOG_STANDARD) {
    const v = neueVersion(1);
    return {
      versionen: [v], aktiveVersion: v.id,
      version: DATEI_VERSION,
      katalog: kat === KATALOG_STANDARD ? kat.name : kat,
      projekt: {
        name: "Neue Wirtschaftlichkeitsbetrachtung", bezeichnung: "", behoerde: "", projektleiter: "", bearbeiter: "",
        basisjahr: jetzt, startjahr: jetzt, jahre: 5, zinssatz: null, abzinsung: true,
        attribute: STANDARD_ATTRIBUTE.map((name) => ({ name, wert: "" })),
      },
      richtwerte: [],
      alternativen: [neueAlternative("Alternative 1")],
    };
  }

  // Einstellung „automatisch im Browser speichern“ (Standard: an). Ist sie aus, bleibt kein Projektstand im Browser.
  const EINSTELLUNGEN_SCHLUESSEL = "wibe-app-einstellungen";
  const einst = (() => { try { return { autoSpeichern: true, ...JSON.parse(localStorage.getItem(EINSTELLUNGEN_SCHLUESSEL) || "{}") }; } catch (e) { return { autoSpeichern: true }; } })();
  let ungesichert = false; // Änderungen seit dem letzten Speichern als Datei bzw. Öffnen

  // Thema: dunkel ist Standard, hell über html.light (Knopf ☀/☾ im Kopf). Nur Bequemlichkeit je Browser.
  const THEMA_SCHLUESSEL = "wibe-app-thema";
  try { if (localStorage.getItem(THEMA_SCHLUESSEL) === "hell") document.documentElement.classList.add("light"); } catch (e) { /* ohne Speicher: dunkel */ }
  // Navigation (B) einklappen: nur Schrittnummern mit Status; Zustand je Browser.
  const NAV_SCHLUESSEL = "wibe-app-nav-zu";
  function navSetzen(zu) {
    document.body.classList.toggle("nav-zu", zu);
    const b = document.querySelector('[data-aktion="nav-zu"]');
    if (b) {
      b.setAttribute("aria-expanded", String(!zu));
      b.title = zu ? "Navigation ausklappen" : "Navigation einklappen";
      b.querySelector(".nr").textContent = zu ? "»" : "«";
    }
  }
  function navUmschalten() {
    const zu = !document.body.classList.contains("nav-zu");
    navSetzen(zu);
    try { localStorage.setItem(NAV_SCHLUESSEL, zu ? "1" : ""); } catch (e) { /* gilt nur bis zum Schließen */ }
  }
  try { if (localStorage.getItem(NAV_SCHLUESSEL)) navSetzen(true); } catch (e) { /* ohne Speicher: ausgeklappt */ }
  const themaKnopf = () => { const b = document.querySelector('[data-aktion="thema"]'); if (b) b.textContent = document.documentElement.classList.contains("light") ? "☾" : "☀"; };
  themaKnopf();
  function themaUmschalten() {
    const hell = document.documentElement.classList.toggle("light");
    themaKnopf();
    try { localStorage.setItem(THEMA_SCHLUESSEL, hell ? "hell" : "dunkel"); } catch (e) { /* gilt nur bis zum Schließen */ }
  }

  let S = laden() || neuesProjekt();
  const ui = { schritt: "projekt", alt: 0, hilfe: null, notiz: null };

  function laden() {
    if (!einst.autoSpeichern) return null;
    try { const t = localStorage.getItem(SPEICHER_SCHLUESSEL); return t ? pruefen(JSON.parse(t)) : null; } catch (e) { katalogAnwenden(KATALOG_STANDARD); return null; }
  }
  function pruefen(d) {
    if (!d || !d.projekt || !Array.isArray(d.alternativen) || !d.alternativen.length) throw new Error("Keine gültige WiBe-Projektdatei.");
    if (!Array.isArray(d.richtwerte)) d.richtwerte = [];
    // Älteres Format (ein Wert je Jahr) -> getrennt nach haushaltswirksam/nicht haushaltswirksam; Werte gelten zunächst für beide.
    d.richtwerte.forEach((r) => {
      if (!r.werte || (!r.werte.hw && !r.werte.nh)) { const alt = r.werte || {}; r.werte = { hw: { ...alt }, nh: { ...alt } }; }
      r.werte.hw = r.werte.hw || {}; r.werte.nh = r.werte.nh || {};
    });
    if (!Array.isArray(d.versionen) || !d.versionen.length) { const v = neueVersion(1); d.versionen = [v]; d.aktiveVersion = v.id; }
    if (!d.versionen.some((v) => v.id === d.aktiveVersion)) throw new Error("Die aktive Version fehlt in der Projektdatei.");
    if (d.katalog && typeof d.katalog === "object") katalogPruefen(d.katalog);
    else if (d.katalog && d.katalog !== KATALOG_STANDARD.name) throw new Error(`Die Datei beruht auf dem Katalog „${d.katalog}“, der hier nicht vorliegt.`);
    else d.katalog = KATALOG_STANDARD.name;
    katalogAnwenden(katalogVon(d));
    return d;
  }
  let speicherTimer;
  const uhrzeit = () => new Date().toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
  function speicherStatus(text) {
    const el = document.getElementById("speicherstatus");
    if (!el) return;
    const warn = !einst.autoSpeichern && ungesichert;
    el.textContent = text || (einst.autoSpeichern ? "Automatisch gespeichert" : warn ? "Nicht gespeichert – bitte als Datei sichern" : "Automatisches Speichern aus");
    el.classList.toggle("warn", warn);
    el.title = (einst.autoSpeichern ? "Wird automatisch im Browser gespeichert." : "Automatisches Speichern ist aus.") + " Klicken für Speicheroptionen.";
  }
  function speichern() {
    ungesichert = true;
    clearTimeout(speicherTimer);
    if (!einst.autoSpeichern) return speicherStatus();
    speicherTimer = setTimeout(() => {
      try {
        localStorage.setItem(SPEICHER_SCHLUESSEL, JSON.stringify(S));
        speicherStatus("Gespeichert " + uhrzeit());
      } catch (e) { speicherStatus("Speichern im Browser nicht möglich – bitte als Datei sichern"); }
    }, 300);
  }

  // ---------- Zahlen ----------
  const fmtEur0 = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
  const fmtZahl = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 2 });
  const eur = (v) => fmtEur0.format(Math.round(v || 0) || 0);
  function zahlLesen(t) {
    if (t === null || t === undefined) return null;
    let s = String(t).replace(/[\s€%]/g, "");
    if (!s) return null;
    if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
    const v = Number(s);
    return isFinite(v) ? v : NaN;
  }
  const zahlZeigen = (v) => (v === null || v === undefined || v === "" ? "" : fmtZahl.format(v));

  // ---------- Formeln (eigener Rechner, kein eval) ----------
  // Erlaubt: Zahlen (deutsches Format), + - * / ^, Klammern, % (= /100) und Richtwert-Namen.
  // Beispiel: =12*850*(1+3%)  oder  =PK_gD*0,5
  const NAME_ZEICHEN = "A-Za-zÄÖÜäöüß_";
  const NAME_MUSTER = new RegExp(`^[${NAME_ZEICHEN}][${NAME_ZEICHEN}0-9]{0,29}$`);
  function formelTokens(t) {
    const src = String(t).replace(/^\s*=/, "");
    const re = new RegExp(`\\s*(?:(\\d[\\d.]*(?:,\\d*)?|,\\d+)|([-+*/()%^])|([${NAME_ZEICHEN}][${NAME_ZEICHEN}0-9]*))`, "y");
    const out = [];
    while (re.lastIndex < src.length && !/^\s*$/.test(src.slice(re.lastIndex))) {
      const pos = re.lastIndex, m = re.exec(src);
      if (!m) throw new Error(`unerwartetes Zeichen „${src.slice(pos).trim()[0]}“`);
      if (m[1] !== undefined) {
        const v = zahlLesen(m[1]);
        if (!isFinite(v)) throw new Error(`„${m[1]}“ ist keine Zahl`);
        out.push({ z: v });
      } else if (m[2] !== undefined) out.push({ op: m[2] });
      else out.push({ name: m[3] });
    }
    return out;
  }

  // ---------- Richtwerte ----------
  // {id, name, bezeichnung, einheit, werte: {hw: {jahr: betrag}, nh: {jahr: betrag}}}
  // Ein Wert gilt ab seinem Jahr bis zum nächsten eingetragenen. In einer Formel zählt der Anteil der Zelle.
  const ANTEIL_NAME = { hw: "haushaltswirksam", nh: "nicht haushaltswirksam" };
  const findeRichtwert = (name) => S.richtwerte.find((r) => r.name.toLowerCase() === String(name).toLowerCase());
  function richtwertImJahr(r, jahr, anteil) {
    const w = r.werte[anteil] || {};
    const js = Object.keys(w).map(Number).filter((j) => w[j] !== null && w[j] !== "" && isFinite(w[j])).sort((a, b) => a - b);
    if (!js.length) return null;
    const passend = js.filter((j) => j <= jahr).pop();
    return { wert: +w[passend ?? js[0]], ausJahr: passend ?? js[0], eigen: passend === jahr };
  }
  function richtwertWert(name, jahr, anteil) {
    const r = findeRichtwert(name);
    if (!r) throw new Error(`Richtwert „${name}“ ist nicht angelegt`);
    const x = richtwertImJahr(r, jahr, anteil);
    if (!x) throw new Error(`Richtwert „${r.name}“ hat für „${ANTEIL_NAME[anteil]}“ noch keinen Wert`);
    return x.wert;
  }
  const namenInFormel = (f) => { try { return formelTokens(f).filter((x) => x.name).map((x) => x.name.toLowerCase()); } catch (e) { return []; } };
  function richtwertVerwendung(name) {
    const n = name.toLowerCase(), treffer = [];
    for (const a of S.alternativen) for (const [nr, e] of Object.entries(a.m)) {
      if (!e.formel) continue;
      for (const an of ["hw", "nh"]) for (const [j, f] of Object.entries(e.formel[an])) {
        if (namenInFormel(f).includes(n)) treffer.push(`${a.name}: ${nr} ${an === "hw" ? "hw" : "nhw"} ${j}`);
      }
    }
    return treffer;
  }
  function richtwertUmbenennen(alt, neu) {
    const re = new RegExp(`(^|[^${NAME_ZEICHEN}0-9])(${alt.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})(?![${NAME_ZEICHEN}0-9])`, "gi");
    for (const a of S.alternativen) for (const e of Object.values(a.m)) {
      if (!e.formel) continue;
      for (const an of ["hw", "nh"]) for (const j of Object.keys(e.formel[an])) e.formel[an][j] = e.formel[an][j].replace(re, `$1${neu}`);
    }
  }

  function formelAuswerten(t, jahr, anteil) {
    const tk = formelTokens(t);
    if (!tk.length) throw new Error("die Formel ist leer");
    let i = 0;
    const op = (o) => (tk[i] && tk[i].op === o ? (i++, true) : false);
    const ausdruck = () => { let v = term(); for (;;) { if (op("+")) v += term(); else if (op("-")) v -= term(); else return v; } };
    const term = () => {
      let v = potenz();
      for (;;) {
        if (op("*")) v *= potenz();
        else if (op("/")) { const d = potenz(); if (d === 0) throw new Error("Division durch 0"); v /= d; }
        else return v;
      }
    };
    const potenz = () => { const b = vorzeichen(); return op("^") ? Math.pow(b, potenz()) : b; };
    const vorzeichen = () => (op("-") ? -vorzeichen() : op("+") ? vorzeichen() : prozent());
    const prozent = () => { let v = atom(); while (op("%")) v /= 100; return v; };
    const atom = () => {
      const x = tk[i++];
      if (!x) throw new Error("die Formel ist unvollständig");
      if (x.z !== undefined) return x.z;
      if (x.name !== undefined) return richtwertWert(x.name, jahr, anteil);
      if (x.op === "(") { const v = ausdruck(); if (!op(")")) throw new Error("schließende Klammer fehlt"); return v; }
      throw new Error(`„${x.op}“ an dieser Stelle nicht erwartet`);
    };
    const v = ausdruck();
    if (i < tk.length) throw new Error(`„${tk[i].op ?? tk[i].name ?? zahlZeigen(tk[i].z)}“ an dieser Stelle nicht erwartet`);
    if (!isFinite(v)) throw new Error("das Ergebnis ist keine Zahl");
    return v;
  }
  // nameRef(name) liefert den Excel-Bezug auf den Richtwert des passenden Jahres
  const formelExcel = (t, nameRef) => formelTokens(t).map((x) => (x.z !== undefined ? String(x.z) : x.name !== undefined ? nameRef(x.name) : x.op)).join("");

  // Eingabe eines Betragsfelds lesen: Zahl oder Formel. Wirft bei Fehlern.
  function betragLesen(text, jahr, anteil) {
    const t = String(text).trim();
    if (t.startsWith("=")) return { v: formelAuswerten(t, jahr, anteil), formel: t };
    const v = zahlLesen(t);
    if (Number.isNaN(v)) throw new Error("keine gültige Zahl");
    return { v, formel: null };
  }

  // ---------- Berechnung ----------
  const jahre = () => Array.from({ length: Math.max(1, +S.projekt.jahre || 1) }, (_, i) => (+S.projekt.startjahr || jetzt) + i);
  const zins = () => (+S.projekt.zinssatz || 0) / 100;
  const abzinsfaktor = (j) => (S.projekt.abzinsung ? 1 / Math.pow(1 + zins(), j - (+S.projekt.basisjahr || jetzt)) : 1);

  function eintrag(alt, nr) {
    const e = alt.m[nr] || (alt.m[nr] = { hw: {}, nh: {}, rhw: null, rnh: null });
    if (!e.formel) e.formel = { hw: {}, nh: {} };   // Formeltexte je Jahr
    if (!e.fort) e.fort = { hw: null, nh: null };    // Fortschreibung {ab, p, bis}
    return e;
  }
  const fortRegel = (e, anteil) => (e && e.fort && e.fort[anteil]) || null;
  const istAbgeleitet = (e, anteil, j) => { const f = fortRegel(e, anteil); return !!f && j > f.ab && j <= f.bis; };
  function fortAnwenden(e, anteil) {
    const f = fortRegel(e, anteil);
    if (!f) return;
    const start = +e[anteil][f.ab] || 0, fx = e.formel[anteil][f.ab];
    for (let j = f.ab + 1; j <= f.bis; j++) {
      e[anteil][j] = fortBasis(fx, start, j, anteil) * Math.pow(1 + f.p / 100, j - f.ab);
      delete e.formel[anteil][j];
    }
  }
  // Ist der Startbetrag eine Formel mit Richtwerten, wird sie mit den Richtwerten des jeweiligen Jahres gerechnet.
  function fortBasis(fx, start, j, anteil) {
    if (!fx || !namenInFormel(fx).length) return start;
    try { return formelAuswerten(fx, j, anteil); } catch (err) { return start; }
  }

  // Alle Formeln neu rechnen (z. B. nach Änderung eines Richtwerts). Fehler werden gesammelt;
  // eine fehlerhafte Zelle behält ihren letzten gültigen Wert.
  const formelFehler = new Map(); // "altId|nr|anteil|jahr" -> Meldung
  const fehlerSchluessel = (alt, nr, an, j) => `${alt.id}|${nr}|${an}|${j}`;
  function neuBerechnen() {
    formelFehler.clear();
    for (const a of S.alternativen.filter((x) => !istGesperrt(x))) for (const [nr, e] of Object.entries(a.m)) {
      if (!e.formel) continue;
      for (const an of ["hw", "nh"]) {
        for (const [j, f] of Object.entries(e.formel[an])) {
          try { e[an][j] = formelAuswerten(f, +j, an); } catch (err) { formelFehler.set(fehlerSchluessel(a, nr, an, j), err.message); }
        }
        fortAnwenden(e, an);
      }
    }
  }
  const betrag = (alt, nr, anteil, j) => +((alt.m[nr] && alt.m[nr][anteil][j]) || 0);
  const nominal = (alt, nr, anteil) => jahre().reduce((s, j) => s + betrag(alt, nr, anteil, j), 0);
  const barwertRoh = (alt, nr, anteil) => jahre().reduce((s, j) => s + betrag(alt, nr, anteil, j) * abzinsfaktor(j), 0);
  // Vorzeichen: Kosten negativ, Nutzen positiv
  const barwert = (alt, k, anteil) => (k.kosten ? -1 : 1) * barwertRoh(alt, k.nr, anteil);
  // Risiko je Jahr (aus dem WiBe-Kalkulator übernommen) hat Vorrang vor dem Risiko je Kriterium.
  const hatRisikoJeJahr = (e, an) => !!(e && e.rj && e.rj[an] && Object.keys(e.rj[an]).length);
  function risikoJahr(e, an, j) {
    if (hatRisikoJeJahr(e, an) && e.rj[an][j] !== undefined) return +e.rj[an][j] || 0;
    return +((e && e[an === "hw" ? "rhw" : "rnh"]) || 0);
  }
  function barwertRisiko(alt, k, anteil) {
    const e = alt.m[k.nr];
    return jahre().reduce((s, j) => {
      const b = betrag(alt, k.nr, anteil, j) * abzinsfaktor(j), r = risikoJahr(e, anteil, j) / 100;
      return s + (k.kosten ? -b * (1 + r) : b * (1 - r));
    }, 0);
  }

  // Rechenblatt: Positionen mit Anzahl × Betrag je Jahr (hw und nhw); die Summen sind die Jahresbeträge des Kriteriums.
  const hatRechenblatt = (e) => !!(e && Array.isArray(e.rb) && e.rb.length);
  function rechenblattSummen(rb) {
    const s = { hw: {}, nh: {} };
    rb.forEach((pos) => Object.entries(pos.z || {}).forEach(([j, c]) => {
      const a = c.a === undefined || c.a === null || c.a === "" ? 1 : +c.a;
      s.hw[j] = (s.hw[j] || 0) + a * (+c.hw || 0);
      s.nh[j] = (s.nh[j] || 0) + a * (+c.nh || 0);
    }));
    return s;
  }
  function rechenblattAnwenden(e) {
    if (!hatRechenblatt(e)) return;
    const s = rechenblattSummen(e.rb);
    for (const an of ["hw", "nh"]) {
      e[an] = {};
      Object.entries(s[an]).forEach(([j, v]) => { if (Math.abs(v) > 1e-9) e[an][j] = v; });
      e.formel[an] = {}; e.fort[an] = null;
    }
  }
  const hatWerte = (alt, nr) => !!alt.m[nr] && ["hw", "nh"].some((a) => Object.values(alt.m[nr][a]).some((v) => +v));

  function punkte(alt, gruppe) {
    const kr = alleKriterien(gruppe);
    const wert = kr.reduce((s, k) => s + k.gewicht * (alt.p[k.nr] ?? 0), 0);
    const max = kr.reduce((s, k) => s + k.gewicht * 10, 0);
    const bewertet = kr.filter((k) => alt.p[k.nr] !== undefined && alt.p[k.nr] !== null).length;
    return { wert, max, bewertet, gesamt: kr.length };
  }

  function kennzahlen(alt) {
    let kwH = 0, kwNH = 0, kwR = 0;
    for (const k of MONETAER) {
      kwH += barwert(alt, k, "hw"); kwNH += barwert(alt, k, "nh");
      kwR += barwertRisiko(alt, k, "hw") + barwertRisiko(alt, k, "nh");
    }
    const reihe = jahre().map((j) => {
      let kosten = 0, nutzen = 0;
      for (const k of MONETAER) {
        const b = betrag(alt, k.nr, "hw", j) + betrag(alt, k.nr, "nh", j);
        if (k.kosten) kosten += b; else nutzen += b;
      }
      const saldo = nutzen - kosten;
      return { jahr: j, kosten, nutzen, saldo, faktor: abzinsfaktor(j), bw: saldo * abzinsfaktor(j) };
    });
    let kum = 0;
    reihe.forEach((r) => { kum += r.bw; r.kum = kum; });
    const amortisation = reihe.find((r, i) => r.kum >= 0 && (i === 0 || reihe[i - 1].kum < 0) && reihe.slice(i).every((x) => x.kum >= 0));
    return { kwH, kwNH, kw: kwH + kwNH, kwR, nw: QUALITATIV.map((g) => punkte(alt, g)), reihe, amortisation: amortisation && amortisation.jahr };
  }

  function gruppenSumme(alt, g, anteil) {
    return alleKriterien(g).reduce((s, k) => s + barwert(alt, k, anteil), 0);
  }

  // ---------- HTML-Hilfen ----------
  const h = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const absaetze = (t) => h(t).split(/\n{2,}/).map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`).join("");
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
  const aktAlt = () => S.alternativen[Math.min(ui.alt, S.alternativen.length - 1)];

  // ---------- Navigation ----------
  function schrittStatus(s) {
    const alts = S.alternativen;
    if (s.id === "projekt") return S.projekt.zinssatz === null || S.projekt.zinssatz === "" ? { text: "Zinssatz fehlt", warn: true } : { text: "vollständig", ok: true };
    if (s.id === "richtwerte") {
      const n = S.richtwerte.length, ohne = S.richtwerte.filter((r) => !["hw", "nh"].some((a) => Object.values(r.werte[a]).some((v) => v !== null && v !== ""))).length;
      if (!n) return { text: "optional" };
      return ohne ? { text: `${ohne} ohne Wert`, warn: true } : { text: n + (n === 1 ? " Richtwert" : " Richtwerte"), ok: true };
    }
    if (s.id === "alternativen") { const g = alts.filter(istGesperrt).length; return { text: alts.length + (alts.length === 1 ? " Alternative" : " Alternativen") + (g ? ` · ${g} gesperrt` : ""), ok: alts.length > 0 }; }
    if (s.gruppe && s.gruppe.typ === 1) {
      const kr = alleKriterien(s.gruppe);
      const n = alts.reduce((a, alt) => a + kr.filter((k) => hatWerte(alt, k.nr)).length, 0);
      const m = alts.reduce((a, alt) => a + kr.filter((k) => notizVon(alt, k.nr).trim()).length, 0);
      return { text: n ? n + " Positionen erfasst" + (m ? ` · ${m} Notiz${m === 1 ? "" : "en"}` : "") : "noch leer", ok: n > 0 };
    }
    if (s.gruppe && s.gruppe.typ === 2) {
      const b = alts.reduce((a, alt) => a + punkte(alt, s.gruppe).bewertet, 0);
      const g = alts.length * alleKriterien(s.gruppe).length;
      return { text: `${b} von ${g} bewertet`, ok: b === g, warn: b > 0 && b < g };
    }
    return { text: "" };
  }

  function renderNav() {
    $("#schritte").innerHTML = SCHRITTE.map((s, i) => {
      const st = schrittStatus(s);
      const beschr = `${s.titel} – ${st.text || s.untertitel}`;   // Tooltip/Name, wichtig bei eingeklappter Navigation
      return `<li><button class="schritt ${ui.schritt === s.id ? "aktiv" : ""}" data-schritt="${s.id}" title="${h(beschr)}" aria-label="${h(`Schritt ${i + 1}: ${beschr}`)}" ${ui.schritt === s.id ? 'aria-current="step"' : ""}>
        <span class="nr ${st.ok ? "ok" : ""} ${st.warn ? "warn" : ""}">${st.ok && s.id !== "ergebnis" ? "✓" : i + 1}</span>
        <span class="txt"><strong>${h(s.titel)}</strong><small>${h(st.text || s.untertitel)}</small></span></button></li>`;
    }).join("");
    $("#versionwahl").innerHTML = S.versionen.map((v) => `<option value="${v.id}" ${v.id === S.aktiveVersion ? "selected" : ""}>${v.gesperrt ? "🔒 " : ""}${h(v.name)}</option>`).join("");
    $("#projekttitel").textContent = S.projekt.name || "Unbenanntes Projekt";
    document.title = (S.projekt.name || "WiBe") + " – WiBe";
  }

  function geheZu(id) {
    if (ui.schritt === "katalog" && id !== "katalog" && ui.kat) {
      if (ui.kat.geaendert && !confirm("Die Änderungen am Katalog sind noch nicht übernommen. Verwerfen?")) return;
      ui.kat = null;
    }
    ui.schritt = id; ui.hilfe = null; ui.notiz = null;
    render();
    window.scrollTo(0, 0);
    $("#inhalt").focus({ preventScroll: true });
  }

  function weiterZurueck() {
    const i = SCHRITTE.findIndex((s) => s.id === ui.schritt);
    const z = SCHRITTE[i - 1], w = SCHRITTE[i + 1];
    return `<div class="weiter">${z ? `<button class="btn" data-schritt="${z.id}">← ${h(z.titel)}</button>` : "<span></span>"}
      ${w ? `<button class="btn primaer" data-schritt="${w.id}">Weiter: ${h(w.titel)} →</button>` : ""}</div>`;
  }

  // ---------- Sperren ----------
  // Eine gesperrte Alternative ist schreibgeschützt und eingefroren: Richtwert-Änderungen rechnen sie nicht neu,
  // und die Rechenparameter des Projekts (Zeitraum, Bezugsjahr, Zinssatz, Abzinsung) bleiben fest.
  const istGesperrt = (a) => versionGesperrt() || !!(a && a.gesperrt);
  const sperreAktiv = () => versionGesperrt() || S.alternativen.some((a) => a.gesperrt);
  const RECHENPARAMETER = ["startjahr", "jahre", "basisjahr", "zinssatz", "abzinsung"];
  function versionBanner() {
    if (!versionGesperrt()) return "";
    const v = aktVersion();
    return `<div class="sperrhinweis" role="status"><span class="sperr-i" aria-hidden="true">🔒</span>
      <div><strong>${h(v.name)}</strong> ist gesperrt – dieser Stand ist komplett schreibgeschützt.</div>
      <div class="sperr-aktionen"><button class="btn klein" data-aktion="ver-neu" data-id="${v.id}" title="Neue Version als Kopie dieses Stands anlegen">Neue Version daraus</button>
        <button class="btn klein" data-aktion="ver-sperre" data-id="${v.id}">Version entsperren …</button></div></div>`;
  }
  function sperrBanner(alt) {
    if (versionGesperrt()) return versionBanner();
    if (!istGesperrt(alt)) return "";
    const i = S.alternativen.indexOf(alt);
    return `<div class="sperrhinweis" role="status"><span class="sperr-i" aria-hidden="true">🔒</span>
      <div><strong>${h(alt.name)}</strong> ist gesperrt – Eingaben sind schreibgeschützt, die Werte bleiben auch bei geänderten Richtwerten unverändert.</div>
      <div class="sperr-aktionen"><button class="btn klein" data-aktion="alt-kopieren" data-i="${i}" title="Legt eine ungesperrte Kopie mit allen Werten an">Als bearbeitbare Kopie</button>
        <button class="btn klein" data-aktion="alt-sperre" data-i="${i}">Entsperren …</button></div></div>`;
  }

  // ---------- Versionen ----------
  const aktVersion = () => S.versionen.find((v) => v.id === S.aktiveVersion);
  const versionGesperrt = () => !!aktVersion().gesperrt;
  const klon = (x) => JSON.parse(JSON.stringify(x));
  const datum = (iso) => (iso ? iso.split("-").reverse().join(".") : "");
  const standAktiv = () => ({ rechnen: Object.fromEntries(RECHENPARAMETER.map((k) => [k, S.projekt[k]])), richtwerte: S.richtwerte, alternativen: S.alternativen });
  function standLaden(d) { Object.assign(S.projekt, d.rechnen); S.richtwerte = d.richtwerte; S.alternativen = d.alternativen; }
  // Führt fn mit den Daten einer anderen Version aus (für Vergleiche) und stellt danach den aktiven Stand wieder her.
  function mitStand(v, fn) {
    if (v.id === S.aktiveVersion) return fn();
    const vorher = standAktiv();
    standLaden(v.daten);
    try { return fn(); } finally { standLaden(vorher); }
  }
  function versionWechseln(id) {
    const ziel = S.versionen.find((v) => v.id === id);
    if (!ziel || id === S.aktiveVersion) return;
    const weg = aktVersion();
    weg.aktAlt = aktAlt() && aktAlt().id;
    weg.daten = klon(standAktiv());
    standLaden(ziel.daten);
    ziel.daten = null; S.aktiveVersion = id;
    ui.alt = Math.max(0, S.alternativen.findIndex((a) => a.id === ziel.aktAlt)); ui.hilfe = null; ui.notiz = null;
    neuBerechnen(); speichern(); neuZeichnen();
  }
  // Neue Version als Kopie des aktiven Stands; der bisherige Stand kann dabei gesperrt werden.
  function versionAnlegen(bisherigenSperren) {
    const bisher = aktVersion(), kopie = klon(standAktiv());
    bisher.daten = klon(standAktiv());
    if (bisherigenSperren) bisher.gesperrt = true;
    let n = S.versionen.length + 1;
    while (S.versionen.some((v) => v.name === "Version " + n)) n++;
    const neu = neueVersion(n);
    bisher.aktAlt = neu.aktAlt = aktAlt() && aktAlt().id;
    kopie.alternativen.forEach((a) => { a.gesperrt = false; });
    standLaden(kopie);
    S.versionen.push(neu); S.aktiveVersion = neu.id;
    ui.hilfe = null; ui.notiz = null;
    neuBerechnen(); speichern(); neuZeichnen();
    hinweis(`„${neu.name}“ angelegt${bisherigenSperren ? `, „${bisher.name}“ gesperrt` : ""}. Sie arbeiten jetzt in „${neu.name}“.`);
  }

  function versionenKarte() {
    return `<section class="karte"><h2>Versionen</h2>
      <p class="untertitel">Jede Version ist ein vollständiger Stand mit Alternativen, Richtwerten, Zeitraum und Zinssatz – zum Fortschreiben der Betrachtung. Änderungen wirken nur auf die geöffnete Version.</p>
      <div class="versionsliste">${S.versionen.map((v) => {
        const aktiv = v.id === S.aktiveVersion;
        return `<div class="vzeile ${aktiv ? "aktiv" : ""}">
          <div class="vkopf">
            <input class="vname" data-version="${v.id}" data-vfeld="name" value="${h(v.name)}" aria-label="Name der Version" ${v.gesperrt ? "readonly" : ""}>
            <span class="vinfo">angelegt ${datum(v.erstellt)}</span>
            ${aktiv ? `<span class="vmarke aktiv">geöffnet</span>` : ""}${v.gesperrt ? `<span class="vmarke">🔒 gesperrt</span>` : ""}
            <div class="vaktionen">
              ${aktiv ? "" : `<button class="btn klein" data-aktion="ver-oeffnen" data-id="${v.id}">Öffnen</button>`}
              <button class="btn klein" data-aktion="ver-neu" data-id="${v.id}" title="Neue Version als Kopie dieses Stands">Neue Version daraus</button>
              <button class="btn klein" data-aktion="ver-sperre" data-id="${v.id}">${v.gesperrt ? "🔓 Entsperren" : "🔒 Sperren"}</button>
              ${S.versionen.length > 1 ? `<button class="btn klein gefahr" data-aktion="ver-loeschen" data-id="${v.id}" aria-label="Version ${h(v.name)} löschen" ${v.gesperrt ? 'disabled title="Zuerst entsperren"' : 'title="Version mit allen Alternativen und Richtwerten löschen (fragt nach)"'}>🗑 Löschen</button>` : ""}
            </div></div>
          <textarea data-version="${v.id}" data-vfeld="notiz" rows="2" aria-label="Notiz zur Version" placeholder="Anlass dieser Version, was hat sich geändert?" ${v.gesperrt ? "readonly" : ""}>${h(v.notiz)}</textarea></div>`;
      }).join("")}</div>
      <label class="vsperren"><input type="checkbox" id="vor-sperren" checked> Beim Anlegen einer neuen Version den Ausgangsstand sperren</label></section>`;
  }

  // Kennwerte je Alternative über alle Versionen (Zuordnung über die interne Kennung, auch nach Umbenennen)
  function versionsDaten() {
    const spalten = S.versionen.map((v) => mitStand(v, () => ({
      v, zins: zins() * 100, jahre: jahre(),
      alts: new Map(S.alternativen.map((a) => [a.id, { name: a.name, k: kennzahlen(a) }])),
    })));
    const alternativen = new Map();
    spalten.forEach((sp) => sp.alts.forEach((x, id) => alternativen.set(id, x.name)));
    return { spalten, alternativen };
  }
  const vergleichsZeilen = () => [
    [() => `Kapitalwert (${K.kennwerte.Kapitalwertname})`, (k) => k.kw, true],
    [() => `Risikoangepasst (${K.kennwerte.Risikowertname})`, (k) => k.kwR, true],
    ...QUALITATIV.map((g, i) => [() => g.kennwert, (k) => k.nw[i].wert, false]),
  ];
  function versionsVergleich() {
    if (S.versionen.length < 2) return "";
    const { spalten, alternativen } = versionsDaten();
    const zahl = (v, geld) => (geld ? eur(v) : zahlZeigen(v));
    const tabellen = [...alternativen].map(([id, name]) => `<h3 class="vh">${h(name)}</h3>
      <div class="scroll"><table class="ergebnis"><thead><tr><th></th>${spalten.map((s) => `<th scope="col">${s.v.gesperrt ? "🔒 " : ""}${h(s.v.name)}</th>`).join("")}</tr></thead><tbody>
      ${vergleichsZeilen().map(([label, f, geld]) => {
        let vorher = null;
        return `<tr><th scope="row">${h(label())}</th>${spalten.map((s) => {
          const x = s.alts.get(id);
          if (!x) return `<td>–</td>`;
          const w = f(x.k), d = vorher === null ? 0 : w - vorher;
          vorher = w;
          return `<td class="${w < 0 ? "neg" : ""}">${zahl(w, geld)}${Math.round(d) ? `<small class="delta ${d < 0 ? "ab" : "auf"}">${d > 0 ? "▲ +" : "▼ "}${zahl(d, geld)}</small>` : ""}</td>`;
        }).join("")}</tr>`;
      }).join("")}</tbody></table></div>`).join("");
    return `<section class="karte"><h2>Versionsvergleich</h2>
      <p class="untertitel">Die kleinen Zahlen zeigen die Veränderung zur Version links daneben. ${spalten.map((s) => `${h(s.v.name)}: ${s.jahre[0]}–${s.jahre.at(-1)}, Zinssatz ${zahlZeigen(s.zins)} %`).join(" · ")}</p>${tabellen}</section>`;
  }

  function altTabs() {
    if (S.alternativen.length < 2) return `<div class="alt-einzeln">Alternative: <strong>${istGesperrt(aktAlt()) ? "🔒 " : ""}${h(aktAlt().name)}</strong></div>`;
    return `<div class="tabs" role="tablist" aria-label="Alternative wählen">${S.alternativen.map((a, i) =>
      `<button role="tab" class="tab ${i === ui.alt ? "aktiv" : ""}" aria-selected="${i === ui.alt}" data-alt="${i}">${istGesperrt(a) ? "🔒 " : ""}${h(a.name)}</button>`).join("")}</div>`;
  }

  // Klebender Seitenkopf (Bereich C1 der Vorlage): Titel links, Umschalter/Summen rechts. titel ist bereits HTML (escaped).
  const seitenTitel = (titel, mitte = "", rechts = "") =>
    `<div class="seitentitel"><h1>${titel}</h1>${mitte}<span class="platz"></span>${rechts}</div>`;

  // ---------- Seitenbereich (Bereich D der Vorlage) ----------
  // Details und Editoren öffnen rechts statt in Fenstern: Erläuterung, Notiz, Fortschreiben, Rechenblatt.
  // seiteOeffnen() liefert den Inhaltsbereich (.mbody) – er wird bei jedem Öffnen neu erzeugt, Listener daran
  // verschwinden also mit ihm. Der Bereich ist an Schritt, Alternative und Projekt gebunden (seite.kontext);
  // render() schließt ihn, sobald sich eines davon ändert. Esc und ✕ schließen ihn.
  const seite = { art: null, schluessel: null, kontext: null, projekt: null, zurueck: null, zurueckSel: null, beimSchliessen: null };
  const seitenKontext = () => `${ui.schritt}|${ui.alt}|${ui.kat ? "kat" : ""}`;
  function seiteOeffnen({ art, schluessel = null, titel, inhalt, breit = false, zurueckSel = null, beimSchliessen = null }) {
    if (seite.art) seiteSchliessen(true);
    const el = $("#seite");
    Object.assign(seite, { art, schluessel, kontext: seitenKontext(), projekt: S, zurueck: document.activeElement, zurueckSel, beimSchliessen });
    el.innerHTML = `<div class="mhdr"><h2 class="mhdr-titel">${titel}</h2>
      <button type="button" class="mhdr-zu" data-seitezu title="Schließen (Esc)" aria-label="Seitenbereich schließen">✕</button></div>
      <div class="mbody"></div>`;
    const body = $(".mbody", el);
    body.innerHTML = inhalt;
    el.hidden = false;
    document.body.classList.add("seite-an");
    document.body.classList.toggle("seite-breit", breit);
    return body;
  }
  function seiteSchliessen(ohneFokus = false) {
    if (!seite.art) return;
    const { beimSchliessen, zurueck, zurueckSel } = seite;
    Object.assign(seite, { art: null, schluessel: null, kontext: null, projekt: null, zurueck: null, zurueckSel: null, beimSchliessen: null });
    vorschlaegeSchliessen();
    const el = $("#seite");
    el.hidden = true; el.innerHTML = "";
    document.body.classList.remove("seite-an", "seite-breit");
    if (beimSchliessen) beimSchliessen();
    if (ohneFokus) return;
    const ziel = zurueck && document.contains(zurueck) ? zurueck : zurueckSel && $(zurueckSel);
    if (ziel) ziel.focus({ preventScroll: true });
  }

  // Erläuterung eines Kriteriums (monetäre Seiten) im Seitenbereich; nochmal klicken schließt.
  function hilfeMarkieren(nr) {
    $$("[data-hilfe]").forEach((b) => b.setAttribute("aria-expanded", String(b.dataset.hilfe === nr)));
    $$("tr.kr.fokus").forEach((x) => x.classList.remove("fokus"));
    if (nr) $$(`tr.kr[data-nr="${nr}"]`).forEach((x) => x.classList.add("fokus"));
  }
  function hilfeOeffnen(nr) {
    if (seite.art === "hilfe" && seite.schluessel === nr) return seiteSchliessen();
    const k = findeKnoten(nr); if (!k) return;
    ui.hilfe = nr;
    seiteOeffnen({ art: "hilfe", schluessel: nr, titel: "Erläuterung",
      inhalt: `<p class="untertitel"><span class="knr">${h(k.nr)}</span> ${h(k.titel)}</p>
        <div class="hilfetext">${k.info ? absaetze(k.info) : "<p>Für dieses Kriterium enthält der Katalog keine Erläuterung.</p>"}</div>`,
      beimSchliessen: () => { ui.hilfe = null; hilfeMarkieren(null); } });
    hilfeMarkieren(nr);
  }

  // Notiz zu einem Kriterium der aktiven Alternative bearbeiten; gespeichert wird bei jeder Eingabe (input-Listener, data-notiz).
  function notizOeffnen(nr) {
    const alt = aktAlt(), k = findeKnoten(nr);
    if (!k) return;
    if (istGesperrt(alt)) return hinweis("Diese Alternative ist gesperrt. Zum Ändern zuerst entsperren.");
    if (seite.art === "notiz" && seite.schluessel === nr) return seiteSchliessen();
    ui.notiz = nr;
    const body = seiteOeffnen({ art: "notiz", schluessel: nr, titel: "Notiz / Begründung",
      inhalt: `<p class="untertitel"><span class="knr">${h(k.nr)}</span> ${h(k.titel)} · ${h(alt.name)}</p>
        <label class="notizfeld"><span>Notiz</span>
        <textarea data-notiz="${h(nr)}" rows="12" placeholder="Eigene Gedanken, Annahmen, Herleitung der Zahl, offene Fragen …">${h(notizVon(alt, nr))}</textarea></label>
        <p class="hinweis klein">Wird bei jeder Eingabe gespeichert und im Excel-Export auf dem Blatt „Notizen“ ausgegeben.</p>
        <div class="dialog-knoepfe"><span class="platz"></span><button type="button" class="btn primaer" data-seitezu>Fertig</button></div>`,
      zurueckSel: `[data-notizedit="${nr}"]`,
      beimSchliessen: () => { ui.notiz = null; neuZeichnen(); } });
    const ta = $("textarea", body);
    ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
  }

  // ---------- Seiten ----------
  // ---------- Notizen ----------
  // Je Alternative und Kriterium eine Notiz (alt.n[nr]), dazu eine Notiz je Alternative (alt.notiz) und je Projekt (projekt.notiz).
  const notizVon = (alt, nr) => (alt.n && alt.n[nr]) || "";
  function notizBereich(c, alt, sp) {
    // Notizbereich eines Kriteriums: Editor (geöffnet), Vorschau (Notiz vorhanden) oder nichts. sp: Spaltenzahl in Tabellen, sonst null.
    // Bearbeitet wird im Seitenbereich (notizOeffnen); hier nur Vorschau bzw. Einstieg.
    const gesp = istGesperrt(alt), text = notizVon(alt, c.nr), offen = ui.notiz === c.nr && !gesp;
    let inhalt = "";
    if (text && gesp) {
      inhalt = `<div class="notizanzeige statisch" title="Gesperrt"><span class="notiz-i" aria-hidden="true">✎</span><span class="notiz-text">${h(text)}</span></div>`;
    } else if (text) {
      inhalt = `<button class="notizanzeige" data-notizedit="${h(c.nr)}" title="Notiz bearbeiten"><span class="notiz-i" aria-hidden="true">✎</span><span class="notiz-text">${h(text)}</span></button>`;
    } else if (!sp && !gesp) {
      inhalt = `<button class="link notiz-neu" data-notizedit="${h(c.nr)}">+ Notiz / Begründung</button>`;
    } else return "";
    return sp ? `<tr class="notiz${offen ? " offen" : ""}"><td colspan="${sp}">${inhalt}</td></tr>` : `<div class="notiz${offen ? " offen" : ""}">${inhalt}</div>`;
  }

  function notizenUebersicht() {
    const posten = [];
    if (S.projekt.notiz && S.projekt.notiz.trim()) posten.push({ art: "Projekt", titel: S.projekt.name || "Projekt", text: S.projekt.notiz, gehe: "projekt" });
    const ver = aktVersion();
    if (ver.notiz && ver.notiz.trim()) posten.push({ art: "Version", titel: ver.name, text: ver.notiz, gehe: "projekt" });
    S.alternativen.forEach((a, i) => { if (a.notiz && a.notiz.trim()) posten.push({ art: "Alternative", titel: a.name, text: a.notiz, gehe: "alternativen" }); });
    let erfasst = 0, mitNotiz = 0;
    const nrKey = (nr) => nr.split(".").map((x) => String(x).padStart(3, "0")).join(".");
    S.alternativen.forEach((a, i) => {
      const monet = MONETAER.filter((k) => hatWerte(a, k.nr)).map((k) => k.nr);
      const qual = QUALITATIV.flatMap(alleKriterien).filter((k) => a.p[k.nr] !== undefined && a.p[k.nr] !== null).map((k) => k.nr);
      [...monet, ...qual].forEach((nr) => { erfasst++; if (notizVon(a, nr).trim()) mitNotiz++; });
      Object.keys(a.n || {}).filter((nr) => a.n[nr].trim()).sort((x, y) => nrKey(x).localeCompare(nrKey(y))).forEach((nr) => {
        const k = findeKnoten(nr);
        posten.push({ art: "Kriterium", titel: `${nr} ${k ? k.titel : ""}`, alt: a.name, ai: i, nr, text: a.n[nr] });
      });
    });
    return { posten, erfasst, mitNotiz };
  }
  function notizenKarte() {
    const { posten, erfasst, mitNotiz } = notizenUebersicht();
    const kopf = erfasst ? `<p class="untertitel">${mitNotiz} von ${erfasst} erfassten Kriterien haben eine Notiz. Notizen halten fest, wie ein Betrag oder eine Punktzahl zustande kam – das hilft bei Rückfragen und beim Prüfen.</p>` : "";
    return `<section class="karte"><h2>Notizen</h2>${kopf}${posten.length ? `<div class="notizliste">${posten.map((x) => `<div class="notizposten">
        <div class="np-kopf"><span class="np-art">${h(x.art)}</span><strong>${h(x.titel)}</strong>${x.alt ? `<span class="np-alt">${h(x.alt)}</span>` : ""}
          ${x.nr ? `<button class="link" data-notizgehe="${h(x.nr)}" data-i="${x.ai}">bearbeiten</button>` : `<button class="link" data-schritt="${x.gehe}">bearbeiten</button>`}</div>
        <p>${h(x.text).replace(/\n/g, "<br>")}</p></div>`).join("")}</div>` : `<p class="hinweis klein">Noch keine Notizen. Sie lassen sich bei jedem Kriterium über das Stiftsymbol ✎ bzw. „+ Notiz“, bei jeder Alternative und im Projekt eintragen.</p>`}</section>`;
  }

  function seiteProjekt() {
    const p = S.projekt;
    const feld = (key, label, hinweis = "", typ = "text", extra = "") =>
      `<label class="feld"><span>${label}</span><input type="${typ}" data-projekt="${key}" value="${h(p[key] ?? "")}" ${extra} ${sperre && RECHENPARAMETER.includes(key) ? "readonly" : ""}>${hinweis ? `<small>${hinweis}</small>` : ""}</label>`;
    const zinsFehlt = p.zinssatz === null || p.zinssatz === "";
    const sperre = sperreAktiv();
    return `${seitenTitel("Projekt")}<header class="seitenkopf"><p>Rahmendaten der Wirtschaftlichkeitsbetrachtung. Diese Angaben erscheinen auch im Excel-Export.</p></header>
    <section class="karte"><h2>Allgemein</h2><div class="raster2">
      ${feld("name", "Name der Maßnahme")}
      ${feld("behoerde", "Behörde / Organisationseinheit")}
      ${feld("projektleiter", "Projektleitung")}
      ${feld("bearbeiter", "Bearbeitung")}
    </div>
    <label class="feld"><span>Kurzbeschreibung</span><textarea data-projekt="bezeichnung" rows="3">${h(p.bezeichnung)}</textarea></label></section>
    <section class="karte"><h2>Projektattribute</h2>
      <p class="untertitel">Zusätzliche Angaben wie im WiBe-Kalkulator, etwa Haushaltsinformation oder Vorhabensnummer. Sie gelten für alle Versionen, erscheinen im Excel-Export und werden beim Austausch mit dem WiBe-Kalkulator übertragen.</p>
      <div class="attrliste">${(p.attribute || []).map((a, i) => `<div class="attrzeile">
        <input data-attr="${i}" data-attrfeld="name" value="${h(a.name)}" aria-label="Name des Attributs" placeholder="Name">
        <input data-attr="${i}" data-attrfeld="wert" value="${h(a.wert)}" aria-label="Wert von ${h(a.name)}" placeholder="Wert">
        <button class="btn klein gefahr" data-aktion="attr-loeschen" data-i="${i}" aria-label="Attribut ${h(a.name || "ohne Namen")} löschen" title="Attribut löschen">🗑</button></div>`).join("")}</div>
      <button class="btn klein" data-aktion="attr-neu">+ Attribut</button></section>
    ${katalogKarte()}
    <section class="karte"><h2>Berechnung</h2>${sperre ? `<p class="sperrhinweis"><span class="sperr-i" aria-hidden="true">🔒</span><span>Zeitraum, Bezugsjahr, Zinssatz und Abzinsung sind gesperrt, ${versionGesperrt() ? "solange diese Version gesperrt ist" : `solange Alternativen gesperrt sind (${S.alternativen.filter(istGesperrt).map((a) => h(a.name)).join(", ")})`}. Sonst würden sich gesperrte Ergebnisse verschieben.</span></p>` : ""}<div class="raster3">
      ${feld("startjahr", "Erstes Jahr des Betrachtungszeitraums", "", "number", 'min="1990" max="2100"')}
      ${feld("jahre", "Betrachtungszeitraum (Jahre)", "Entwicklung + Nutzungsdauer", "number", 'min="1" max="20"')}
      ${feld("basisjahr", "Bezugsjahr der Abzinsung", "Barwerte beziehen sich auf dieses Jahr", "number", 'min="1990" max="2100"')}
    </div><div class="raster3">
      <label class="feld ${zinsFehlt ? "fehlt" : ""}"><span>Kalkulationszinssatz (%)</span>
        <input type="text" inputmode="decimal" data-projekt="zinssatz" data-zahl ${sperre ? "readonly" : ""} value="${h(zahlZeigen(p.zinssatz))}" placeholder="z. B. 2,5">
        <small>Aktuellen Satz dem Rundschreiben des BMF zu Personal- und Sachkostensätzen entnehmen.</small></label>
      <label class="feld schalter"><input type="checkbox" data-projekt="abzinsung" ${p.abzinsung ? "checked" : ""} ${sperre ? "disabled" : ""}><span>Beträge abzinsen (Kapitalwertmethode)</span></label>
    </div>
    <p class="hinweis">Betrachtet werden die Jahre <strong>${jahre()[0]}–${jahre().at(-1)}</strong>.</p></section>
    ${versionenKarte()}
    <section class="karte"><h2>Notizen zum Projekt</h2>
      <label class="feld"><span>Hintergrund, Annahmen, offene Fragen</span><textarea data-projekt="notiz" rows="5" placeholder="Worum geht es, welche Annahmen liegen allen Alternativen zugrunde, was ist noch zu klären?">${h(p.notiz)}</textarea>
        <small>Die Notiz erscheint auf dem Excel-Blatt „Notizen“ und in der Übersicht.</small></label></section>
    ${weiterZurueck()}`;
  }

  const RICHTWERT_VORLAGE = [
    ["PK_hD", "Personalkostensatz höherer Dienst", "€/Jahr"],
    ["PK_gD", "Personalkostensatz gehobener Dienst", "€/Jahr"],
    ["PK_mD", "Personalkostensatz mittlerer Dienst", "€/Jahr"],
    ["PK_eD", "Personalkostensatz einfacher Dienst", "€/Jahr"],
    ["SK_AP", "Sachkostenpauschale je Arbeitsplatz", "€/Jahr"],
  ];

  function seiteRichtwerte() {
    const J = jahre();
    const zeilen = S.richtwerte.map((r, i) => {
      const verw = richtwertVerwendung(r.name);
      const werte = (an) => J.map((j) => {
        const x = richtwertImJahr(r, j, an), w = r.werte[an][j];
        const eigen = w !== undefined && w !== null && w !== "";
        return `<td><input class="zahl ${eigen ? "" : "geerbt"}" data-rw="${r.id}" data-rwa="${an}" data-rwj="${j}" value="${eigen ? h(zahlZeigen(w)) : ""}"
          placeholder="${x ? h(zahlZeigen(x.wert)) : "–"}" title="${eigen ? "" : x ? `Übernommen aus ${x.ausJahr}` : "Noch kein Wert"}" aria-label="${h(r.name)} ${ANTEIL_NAME[an]} ${j}" autocomplete="off"></td>`;
      }).join("");
      return `<tr class="rw-erste" data-rwid="${r.id}">
        <td rowspan="2"><input class="rw-name" data-rw="${r.id}" data-rwfeld="name" value="${h(r.name)}" aria-label="Name" spellcheck="false" autocomplete="off"></td>
        <td rowspan="2"><input data-rw="${r.id}" data-rwfeld="bezeichnung" value="${h(r.bezeichnung)}" aria-label="Bezeichnung" placeholder="Wofür steht der Wert?" title="${h(r.quelle ? "Quelle: " + r.quelle : "")}"></td>
        <td rowspan="2"><input class="rw-einheit" data-rw="${r.id}" data-rwfeld="einheit" value="${h(r.einheit)}" aria-label="Einheit" placeholder="€"></td>
        <td class="anteil"><span class="anteil-tag hw" title="haushaltswirksam">hw</span></td>
        ${werte("hw")}
        <td rowspan="2" class="verwendung" title="${h(verw.join("\n"))}">${verw.length ? `${verw.length}×` : "–"}</td>
        <td rowspan="2"><button class="btn klein gefahr" data-aktion="rw-loeschen" data-i="${i}" aria-label="Richtwert ${h(r.name)} löschen" title="Richtwert löschen">🗑</button></td></tr>
        <tr class="rw-zweite"><td class="anteil"><span class="anteil-tag nh" title="nicht haushaltswirksam">nhw</span>
          <button class="btn klein" data-aktion="rw-kopieren" data-i="${i}" title="Die Werte von „haushaltswirksam“ hier übernehmen">= hw</button></td>
        ${werte("nh")}</tr>`;
    }).join("");
    const beispiel = S.richtwerte[0] ? S.richtwerte[0].name : "PK_gD";
    return `${seitenTitel("Richtwerte")}<header class="seitenkopf">
      <p>Richtwerte sind benannte Beträge, zum Beispiel Personalkostensätze aus dem Rundschreiben des BMF (die <strong>Vorlage Bund PSK 2025</strong> trägt sie samt Werten ein).
      In jeder Betragszelle können Sie sie in Formeln verwenden, etwa <code>=${h(beispiel)}*0,5</code> für eine halbe Stelle.
      Jeder Richtwert hat getrennte Werte für <strong>haushaltswirksam (hw)</strong> und <strong>nicht haushaltswirksam (nhw)</strong>:
      In einer Formel gilt automatisch der Satz des Anteils, in dessen Zelle sie steht.
      Ändert sich ein Satz, rechnen alle Formeln automatisch neu.</p>${sperreAktiv() ? `<p class="hinweis klein">🔒 Gesperrte Alternativen (${S.alternativen.filter(istGesperrt).map((a) => h(a.name)).join(", ")}) behalten ihre gespeicherten Werte, auch wenn Sie Richtwerte ändern.</p>` : ""}</header>
      <section class="karte tabelle-karte">
        <div class="karte-kopf"><h2>Richtwerte dieses Projekts</h2>
          <div class="knopfgruppe"><button class="btn" data-aktion="rw-bund" title="Personal- und Sachkostensätze der Bundesverwaltung (BMF) mit Werten einfügen">Vorlage Bund PSK 2025 …</button>
          <button class="btn" data-aktion="rw-vorlage" title="Fügt Namen für die üblichen Kostensätze ein – die Beträge tragen Sie selbst ein">Leere Vorlage einfügen</button>
          <button class="btn primaer" data-aktion="rw-neu">+ Richtwert</button></div></div>
        ${S.richtwerte.length ? `<div class="scroll"><table class="erfassung richtwerte">
          <thead><tr><th scope="col" class="krsp">Name in Formeln</th><th scope="col" class="links">Bezeichnung</th><th scope="col" class="links">Einheit</th><th scope="col" class="links" title="haushaltswirksam / nicht haushaltswirksam">Anteil</th>
            ${J.map((j) => `<th scope="col">${j}</th>`).join("")}<th scope="col" title="Anzahl der Formeln, die diesen Richtwert verwenden">Verwendet</th><th></th></tr></thead>
          <tbody>${zeilen}</tbody></table></div>
          ${(() => { const q = [...new Set(S.richtwerte.map((r) => r.quelle).filter(Boolean))]; return q.length ? `<p class="hinweis klein innen"><strong>Quelle:</strong> ${q.map(h).join("; ")}. Durchschnittswerte, keine behördenspezifischen Ist-Kosten.</p>` : ""; })()}
          <p class="hinweis klein innen">Ein Betrag gilt ab seinem Jahr, bis ein späteres Jahr einen neuen Betrag hat. Grau dargestellte Werte sind übernommen. „= hw“ kopiert die haushaltswirksamen Werte in die nicht haushaltswirksame Zeile.
            Namen beginnen mit einem Buchstaben und enthalten nur Buchstaben, Ziffern und _. Groß- und Kleinschreibung spielt in Formeln keine Rolle.</p>`
          : `<div class="leerzustand"><p>Noch keine Richtwerte angelegt.</p><p class="hinweis klein">Legen Sie einen Richtwert an oder fügen Sie die Vorlage mit den üblichen Kostensätzen ein.</p></div>`}
      </section>
      ${weiterZurueck()}`;
  }

  function seiteAlternativen() {
    return `${seitenTitel("Alternativen")}<header class="seitenkopf"><p>Legen Sie die Lösungsvarianten an, die verglichen werden sollen. Jede Alternative wird in den folgenden Schritten einzeln bewertet.</p></header>
    <div class="altliste">${S.alternativen.map((a, i) => {
      const kz = kennzahlen(a), gesp = istGesperrt(a);
      return `<section class="karte alt${gesp ? " gesperrt" : ""}">
        <div class="alt-kopf"><span class="altnr">${i + 1}</span>
          <input class="alt-name" data-altfeld="name" data-i="${i}" value="${h(a.name)}" aria-label="Name der Alternative ${i + 1}" ${gesp ? "readonly" : ""}>
          <div class="alt-aktionen">
            <button class="btn klein" data-aktion="alt-kopieren" data-i="${i}" title="Alternative mit allen Werten kopieren">Kopieren</button>
            <button class="btn klein ${gesp ? "gesperrt-knopf" : ""}" data-aktion="alt-sperre" data-i="${i}" title="${gesp ? "Alternative entsperren, damit sich Eingaben wieder ändern lassen" : "Alternative sperren: Eingaben werden schreibgeschützt und eingefroren"}">${gesp ? "🔓 Entsperren" : "🔒 Sperren"}</button>
            ${S.alternativen.length > 1 ? `<button class="btn klein gefahr" data-aktion="alt-loeschen" data-i="${i}" aria-label="Alternative ${h(a.name)} löschen" ${gesp ? 'disabled title="Gesperrte Alternativen lassen sich nicht löschen – zuerst entsperren"' : 'title="Alternative mit allen Eingaben löschen"'}>🗑 Löschen</button>` : ""}
          </div></div>
        <textarea data-altfeld="beschreibung" data-i="${i}" rows="2" placeholder="Kurze Beschreibung der Lösung (optional)" ${gesp ? "readonly" : ""}>${h(a.beschreibung)}</textarea>
        <textarea data-altfeld="notiz" data-i="${i}" rows="3" placeholder="Notizen zur Alternative: Annahmen, Hintergründe, offene Punkte …" aria-label="Notizen zur Alternative ${i + 1}" ${gesp ? "readonly" : ""}>${h(a.notiz)}</textarea>
        <dl class="mini"><div><dt>Kapitalwert</dt><dd class="${kz.kw < 0 ? "neg" : ""}">${eur(kz.kw)}</dd></div>
          ${QUALITATIV.map((g, gi) => `<div><dt>${h(g.kennwert)}</dt><dd>${kz.nw[gi].wert}</dd></div>`).join("")}</dl>
      </section>`;
    }).join("")}</div>
    <button class="btn" data-aktion="alt-neu">+ Alternative hinzufügen</button>
    ${weiterZurueck()}`;
  }

  function seiteMonetaer(gruppe) {
    const alt = aktAlt(), J = jahre(), gesp = istGesperrt(alt);
    const sp = J.length + 7;
    const zelle = (c, e, j, anteil) => {
      const rb = hatRechenblatt(e), abg = !rb && istAbgeleitet(e, anteil, j);
      const fx = e && e.formel && e.formel[anteil][j];
      const f = fortRegel(e, anteil);
      const fehler = fx && formelFehler.get(fehlerSchluessel(alt, c.nr, anteil, j));
      const titel = rb ? "Aus dem Rechenblatt – bearbeiten über ▦" : abg ? `Fortgeschrieben aus ${f.ab} mit ${zahlZeigen(f.p)} % pro Jahr – ändern über ↦`
        : fehler ? `Formel: ${fx}\nFehler: ${fehler} – es gilt der letzte gültige Wert.` : fx ? `Formel: ${fx}` : "";
      return `<td><input class="zahl ${fx ? "formel" : ""} ${fehler ? "fehler" : ""} ${abg ? "abgeleitet" : ""} ${rb ? "rb" : ""} ${gesp ? "gesp" : ""}" data-nr="${c.nr}" data-an="${anteil}" data-j="${j}" ${abg || rb || gesp ? "readonly" : ""}
        value="${h(zahlZeigen(e && e[anteil][j]))}" title="${h(titel)}" aria-label="${h(c.titel)} ${ANTEIL_NAME[anteil]} ${j}" autocomplete="off"></td>`;
    };
    const fortZelle = (c, e, anteil) => {
      const f = fortRegel(e, anteil), rb = hatRechenblatt(e);
      return `<td class="fort-sp"><button class="fortknopf ${f && !rb ? "aktiv" : ""}" data-fort="${c.nr}" data-fortan="${anteil}" ${gesp || rb ? "disabled" : ""} title="${rb ? "Rechenblatt aktiv – keine Fortschreibung" : f ? `Fortschreibung ab ${f.ab} mit ${h(zahlZeigen(f.p))} % pro Jahr – bearbeiten` : "Betrag periodisch in die Folgejahre fortschreiben"}" aria-label="Fortschreiben ${h(c.titel)} ${ANTEIL_NAME[anteil]}">↦${f && !rb ? ` <small>${h(zahlZeigen(f.p))} %</small>` : ""}</button></td>`;
    };
    const risikoZelle = (c, e, anteil) => {
      const r = e ? e[anteil === "hw" ? "rhw" : "rnh"] : null;
      const jj = hatRisikoJeJahr(e, anteil);
      const tip = jj ? "Risiko je Jahr (aus dem WiBe-Kalkulator): " + J.map((j) => `${j}: ${zahlZeigen(risikoJahr(e, anteil, j))} %`).join(", ") + ". Eine Eingabe hier ersetzt es durch einen Wert für alle Jahre." : "";
      return `<td><input class="zahl risiko ${jj ? "jejahr" : ""}" inputmode="decimal" data-risiko="${c.nr}" data-an="${anteil}" ${gesp ? "readonly" : ""} value="${jj ? "" : h(zahlZeigen(r))}" aria-label="Risiko in Prozent ${h(c.titel)} ${ANTEIL_NAME[anteil]}" placeholder="${jj ? "je Jahr" : "–"}" title="${h(tip)}"></td>`;
    };
    const zeilen = (g, tiefe) => g.kinder.map((c) => {
      if (c.art === "gruppe") {
        return `<tr class="zw t${tiefe}"><th colspan="${sp}" scope="rowgroup"><span class="knr">${c.nr}</span> ${h(c.titel)}</th></tr>${zeilen(c, tiefe + 1)}`;
      }
      const e = alt.m[c.nr], rb = hatRechenblatt(e), fokus = ui.hilfe === c.nr ? "fokus" : "";
      return `<tr class="kr kr-hw ${fokus}" data-nr="${c.nr}">
        <th scope="rowgroup" rowspan="2"><div class="krzeile">
          <span class="kn ${c.kosten ? "k" : "n"}" title="${c.kosten ? "Kosten" : "Nutzen"}" role="img" aria-label="${c.kosten ? "Kosten" : "Nutzen"}">${c.kosten ? "K" : "N"}</span>
          <button class="krname" data-hilfe="${c.nr}" aria-expanded="${ui.hilfe === c.nr}" title="Erläuterung ein-/ausblenden"><span class="knr">${c.nr}</span> ${h(c.titel)}</button>
          <button class="infoknopf" data-hilfe="${c.nr}" aria-expanded="${ui.hilfe === c.nr}" aria-label="Erläuterung zu ${h(c.titel)} ein-/ausblenden" title="Erläuterung ein-/ausblenden">i</button>
          <button class="notizknopf ${notizVon(alt, c.nr) ? "hat" : ""}" data-notizedit="${c.nr}" ${gesp ? "disabled" : ""} aria-expanded="${ui.notiz === c.nr}" aria-label="Notiz zu ${h(c.titel)}" title="${notizVon(alt, c.nr) ? "Notiz bearbeiten" : "Notiz hinzufügen"}">✎</button>
        </div></th>
        <td class="anteil"><span class="anteil-tag hw" title="haushaltswirksam">hw</span></td>
        ${J.map((j) => zelle(c, e, j, "hw")).join("")}
        ${fortZelle(c, e, "hw")}
        <td class="rb-sp" rowspan="2"><button class="rbknopf ${rb ? "aktiv" : ""}" data-rb="${c.nr}" title="${rb ? `Rechenblatt mit ${e.rb.length} Position${e.rb.length === 1 ? "" : "en"} – öffnen` : "Rechenblatt: Betrag aus Positionen (Anzahl × Betrag) berechnen"}" aria-label="Rechenblatt ${h(c.titel)}">▦${rb ? ` <small>${e.rb.length}</small>` : ""}</button></td>
        ${risikoZelle(c, e, "hw")}
        <td class="summe" data-calc="nom:${c.nr}:hw"></td><td class="summe bw" data-calc="bw:${c.nr}:hw"></td></tr>
        <tr class="kr kr-nh ${fokus}" data-nr="${c.nr}">
        <td class="anteil"><span class="anteil-tag nh" title="nicht haushaltswirksam">nhw</span></td>
        ${J.map((j) => zelle(c, e, j, "nh")).join("")}
        ${fortZelle(c, e, "nh")}
        ${risikoZelle(c, e, "nh")}
        <td class="summe" data-calc="nom:${c.nr}:nh"></td><td class="summe bw" data-calc="bw:${c.nr}:nh"></td></tr>
        ${notizBereich(c, alt, sp)}`;
    }).join("");

    const karten = gruppe.kinder.map((c) => {
      const inhalt = c.art === "gruppe" ? zeilen(c, 0) : zeilen({ kinder: [c] }, 0);
      return `<section class="karte tabelle-karte">
        <div class="karte-kopf"><h2><span class="knr">${c.nr}</span> ${h(c.titel)}</h2>
          <div class="zwsumme">Barwert <span class="klein">hw</span> <span data-calc="g:${c.nr}:hw"></span> · <span class="klein">nhw</span> <span data-calc="g:${c.nr}:nh"></span> · gesamt <strong data-calc="g:${c.nr}:ges"></strong></div></div>
        <div class="scroll"><table class="erfassung monetaer">
          <thead><tr><th scope="col" class="krsp">Kriterium</th><th scope="col" class="anteil" title="haushaltswirksam / nicht haushaltswirksam"><span class="sr">Anteil</span></th>${J.map((j) => `<th scope="col">${j}</th>`).join("")}
            <th scope="col" title="Periodisch fortschreiben"><span class="sr">Fortschreiben</span></th>
            <th scope="col" title="Rechenblatt"><span class="sr">Rechenblatt</span></th>
            <th scope="col" title="Risikozuschlag (Kosten) bzw. -abschlag (Nutzen) in Prozent">Risiko %</th><th scope="col">Summe</th><th scope="col">Barwert</th></tr></thead>
          <tbody>${inhalt}</tbody></table></div></section>`;
    }).join("");

    return `${seitenTitel(h(gruppe.titel), altTabs(), `<dl class="summenleiste" aria-label="Barwerte dieses Abschnitts">
          <div><dt>Barwert hw</dt><dd data-calc="seite:hw"></dd></div>
          <div><dt>Barwert nhw</dt><dd data-calc="seite:nh"></dd></div>
          <div class="gesamt"><dt>Abschnitt gesamt</dt><dd data-calc="seite:ges"></dd></div>
        </dl>`)}
      <header class="seitenkopf"><details class="erklaerung"><summary>Worum geht es in diesem Abschnitt?</summary>${absaetze(gruppe.info)}</details></header>
      ${sperrBanner(alt)}
      <p class="hinweis klein">Beträge in Euro je Jahr (nominal). Je Kriterium steht oben der <span class="anteil-tag hw">hw</span> haushaltswirksame, darunter der <span class="anteil-tag nh">nhw</span> nicht haushaltswirksame Anteil. Mit <kbd>Enter</kbd> geht es zur nächsten Zeile.
        Formeln beginnen mit <kbd>=</kbd>, z. B. <code>=12*850</code> oder <code>=40000*(1+3%)</code>${S.richtwerte.length
          ? `, auch mit <button class="link" data-schritt="richtwerte">Richtwerten</button> wie <code>=${h(S.richtwerte[0].name)}*0,5</code> (<kbd>Strg</kbd>+<kbd>Leertaste</kbd> zeigt alle)`
          : ` – mit <button class="link" data-schritt="richtwerte">Richtwerten</button> auch Kostensätze wie <code>=PK_gD*0,5</code>`}.
        Mit <span class="fortknopf mini">↦</span> wird ein Betrag periodisch in die Folgejahre fortgeschrieben.
        Ein Klick auf ein Kriterium blendet die Erläuterung aus dem Katalog ein.</p>
      <p class="legende-zellen"><span class="kn k">K</span> Kosten <span class="kn n">N</span> Nutzen <span class="lz formel"></span> Formel <span class="lz abgeleitet"></span> fortgeschrieben <span class="lz rbz"></span> aus Rechenblatt ▦</p>
      ${karten}
      ${weiterZurueck()}`;
  }

  function findeKnoten(nr, gruppen = K.gruppen) {
    for (const g of gruppen) {
      if (g.nr === nr) return g;
      if (g.kinder) { const f = findeKnoten(nr, g.kinder); if (f) return f; }
    }
    return null;
  }

  function hilfeKarte() {
    const k = ui.hilfe && findeKnoten(ui.hilfe);
    if (!k) return `<section class="karte hilfe leer" id="hilfe"><h2>Erläuterung</h2><p>Klicken Sie auf ein Kriterium, um hier die Hinweise aus dem Kriterienkatalog zu sehen.</p></section>`;
    return `<section class="karte hilfe" id="hilfe"><h2><span class="knr">${k.nr}</span> ${h(k.titel)}</h2>
      <div class="hilfetext">${k.info ? absaetze(k.info) : "<p>Für dieses Kriterium enthält der Katalog keine Erläuterung.</p>"}</div></section>`;
  }

  function optionsText(k, v) {
    if (v === undefined || v === null) return "Noch nicht bewertet";
    if (k.optionen[v]) return k.optionen[v];
    const stufen = Object.keys(k.optionen).map(Number).sort((a, b) => a - b);
    const unten = stufen.filter((s) => s < v).pop(), oben = stufen.find((s) => s > v);
    if (unten !== undefined && oben !== undefined) return `zwischen „${k.optionen[unten]}“ und „${k.optionen[oben]}“`;
    return "";
  }

  function seiteQualitativ(gruppe) {
    const alt = aktAlt();
    const kriterium = (k) => {
      const v = alt.p[k.nr];
      return `<div class="qk ${v === undefined || v === null ? "offen" : ""}" data-nr="${k.nr}">
        <div class="qk-kopf"><button class="krname" data-hilfe="${k.nr}"><span class="knr">${k.nr}</span> ${h(k.titel)}</button>
          <span class="gewicht" title="Gewicht des Kriteriums">Gewicht ${k.gewicht}</span>
          <span class="qpunkte">${v === undefined || v === null ? "–" : v * k.gewicht} <small>/ ${k.gewicht * 10}</small></span></div>
        <div class="skala" role="radiogroup" aria-label="${h(k.titel)}">${Array.from({ length: 11 }, (_, i) =>
          `<button role="radio" aria-checked="${v === i}" class="${v === i ? "aktiv" : ""} ${k.optionen[i] ? "anker" : ""}" data-punkt="${i}" data-nr="${k.nr}" ${istGesperrt(alt) ? "disabled" : ""} title="${h(optionsText(k, i))}">${i}</button>`).join("")}</div>
        <p class="qtext">${h(optionsText(k, v))}</p>
        ${notizBereich(k, alt, null)}</div>`;
    };
    const karten = gruppe.kinder.map((g) => `<section class="karte"><h2><span class="knr">${g.nr}</span> ${h(g.titel)}</h2>
      ${g.art === "gruppe" ? g.kinder.map(kriterium).join("") : kriterium(g)}</section>`).join("");
    const pk = punkte(alt, gruppe);
    const vergleich = S.alternativen.length > 1 ? `<table class="vergleich">${S.alternativen.map((a, i) => {
      const x = punkte(a, gruppe);
      return `<tr class="${i === ui.alt ? "aktiv" : ""}"><th>${h(a.name)}</th><td><div class="balken"><span style="width:${(x.wert / x.max) * 100}%"></span></div></td><td>${x.wert}</td></tr>`;
    }).join("")}</table>` : "";
    return `${seitenTitel(`${h(gruppe.titel)} <span class="kennwert">${h(gruppe.kennwert)}</span>`, altTabs())}
      <header class="seitenkopf"><details class="erklaerung"><summary>Worum geht es in diesem Abschnitt?</summary>${absaetze(gruppe.info)}</details></header>
      ${sperrBanner(alt)}
      <p class="hinweis klein">Bewerten Sie jedes Kriterium mit 0 bis 10 Punkten. Hervorgehobene Stufen sind im Katalog beschrieben; die Beschreibung erscheint unter der Skala. Ein zweiter Klick hebt die Bewertung auf.</p>
      <div class="zweispaltig"><div>${karten}</div>
      <aside class="seitenleiste"><div class="klebrig">
        <section class="karte summenkarte"><h2>${h(gruppe.kennwert)}</h2><p class="untertitel">${h(alt.name)}</p>
          <div class="grosszahl">${pk.wert}<small> / ${pk.max}</small></div>
          <div class="balken gross"><span style="width:${(pk.wert / pk.max) * 100}%"></span></div>
          <p class="untertitel">${pk.bewertet} von ${pk.gesamt} Kriterien bewertet</p>${vergleich}</section>
        ${hilfeKarte()}</div></aside></div>
      ${weiterZurueck()}`;
  }

  const NW_FARBEN = ["var(--q)", "var(--e)", "var(--k-violett)", "var(--k-magenta)", "var(--k-grau)"];   // Kennfarben, keine Bewertung
  function seiteErgebnis() {
    const kz = S.alternativen.map(kennzahlen);
    const warnungen = [];
    if (formelFehler.size) {
      const beispiel = [...formelFehler.values()][0];
      warnungen.push(["richtwerte", `${formelFehler.size} Formel${formelFehler.size === 1 ? " lässt" : "n lassen"} sich nicht berechnen (z. B. ${beispiel}). Dort gilt der letzte gültige Wert.`]);
    }
    if (S.projekt.zinssatz === null || S.projekt.zinssatz === "") warnungen.push(["projekt", "Es ist kein Kalkulationszinssatz eingetragen; die Barwerte sind deshalb nicht abgezinst."]);
    S.alternativen.forEach((a, i) => {
      QUALITATIV.forEach((g, gi) => {
        const p = kz[i].nw[gi];
        if (p.bewertet < p.gesamt) warnungen.push([schrittVonNr(g.nr), `${a.name}: ${p.gesamt - p.bewertet} Kriterien in „${g.titel}“ sind noch nicht bewertet.`]);
      });
      if (MONETAER_GRUPPEN.length && !MONETAER.some((k) => hatWerte(a, k.nr))) warnungen.push([schrittVonNr(MONETAER_GRUPPEN[0].nr), `${a.name}: Es sind noch keine Kosten oder Nutzen erfasst.`]);
    });
    const bestes = (f) => { const w = kz.map(f); const m = Math.max(...w); const alleGleich = w.every((x) => x === w[0]); return w.map((x) => !alleGleich && x === m); };
    const zeile = (label, sub, f, fmt) => {
      const b = bestes(f);
      return `<tr><th scope="row">${label}${sub ? `<small>${sub}</small>` : ""}</th>${kz.map((x, i) => {
        const v = f(x);
        return `<td class="${b[i] ? "bester" : ""} ${v < 0 ? "neg" : ""}">${fmt(v)}</td>`;
      }).join("")}</tr>`;
    };
    const kw = K.kennwerte;
    const maxKw = Math.max(1, ...kz.map((x) => Math.abs(x.kw)));
    const alt = aktAlt(), ka = kz[Math.min(ui.alt, kz.length - 1)];
    return `${seitenTitel("Ergebnis")}<header class="seitenkopf"><p>Die Kennwerte werden laufend aus Ihren Eingaben berechnet. Der Excel-Export enthält alle Eingaben mit nachvollziehbaren Formeln.</p></header>
      ${warnungen.length ? `<section class="karte warnkarte"><h2>Noch offen</h2><ul>${warnungen.map(([s, t]) => `<li><button class="link" data-schritt="${s}">${h(t)}</button></li>`).join("")}</ul></section>` : ""}
      <section class="karte"><h2>Kennwerte im Vergleich</h2>
        <div class="scroll"><table class="ergebnis"><thead><tr><th></th>${S.alternativen.map((a) => `<th scope="col">${istGesperrt(a) ? "🔒 " : ""}${h(a.name)}</th>`).join("")}</tr></thead><tbody>
        ${zeile(kw.Kapitalwertbezeichnung, kw.Kapitalwertname, (x) => x.kw, eur)}
        ${zeile(kw.TeilkapitalwertbezeichnungHW, kw.TeilkapitalwertnameHW, (x) => x.kwH, eur)}
        ${zeile(kw.TeilkapitalwertbezeichnungNH, kw.TeilkapitalwertnameNH, (x) => x.kwNH, eur)}
        ${zeile("Risikoangepasster Kapitalwert", kw.Risikowertname, (x) => x.kwR, eur)}
        ${QUALITATIV.map((g, gi) => zeile(g.titel, `${g.kennwert} · max. ${kz.length ? kz[0].nw[gi].max : ""}`, (x) => x.nw[gi].wert, String)).join("")}
        <tr><th scope="row">Amortisation<small>Jahr, ab dem der kumulierte Barwert positiv bleibt</small></th>${kz.map((x) => `<td>${x.amortisation || "–"}</td>`).join("")}</tr>
        </tbody></table></div>
        ${S.alternativen.length > 1 ? `<p class="hinweis klein">Grün markiert: jeweils bester Wert.</p>` : ""}</section>
      <div class="raster2">
        <section class="karte"><h2>Kapitalwert</h2><div class="diagramm">${kz.map((x, i) => `<div class="dzeile"><span>${h(S.alternativen[i].name)}</span>
          <div class="divergent"><span class="${x.kw < 0 ? "neg" : "pos"}" style="width:${(Math.abs(x.kw) / maxKw) * 50}%"></span></div><strong class="${x.kw < 0 ? "neg" : ""}">${eur(x.kw)}</strong></div>`).join("")}</div></section>
        <section class="karte"><h2>Nutzwerte</h2><div class="diagramm">${kz.map((x, i) => `<div class="dzeile"><span>${h(S.alternativen[i].name)}</span>
          <div class="doppel">${x.nw.map((n, gi) => `<div class="balken"><span style="width:${n.max ? (n.wert / n.max) * 100 : 0}%;background:${NW_FARBEN[gi % NW_FARBEN.length]}"></span></div>`).join("")}</div>
          <strong>${x.nw.map((n) => n.wert).join(" / ")}</strong></div>`).join("")}
          <p class="legende">${QUALITATIV.map((g, gi) => `<span style="background:${NW_FARBEN[gi % NW_FARBEN.length]}"></span>${h(g.kennwert)}`).join(" ")}</p></div></section>
      </div>
      <section class="karte"><div class="karte-kopf"><h2>Jahresübersicht</h2>${altTabs()}</div>
        <div class="scroll"><table class="jahre"><thead><tr><th scope="col">Jahr</th><th scope="col">Kosten</th><th scope="col">Nutzen</th><th scope="col">Saldo</th><th scope="col">Abzinsungsfaktor</th><th scope="col">Barwert</th><th scope="col">kumuliert</th></tr></thead>
        <tbody>${ka.reihe.map((r) => `<tr><th scope="row">${r.jahr}</th><td>${eur(r.kosten)}</td><td>${eur(r.nutzen)}</td><td class="${r.saldo < 0 ? "neg" : ""}">${eur(r.saldo)}</td>
          <td>${r.faktor.toLocaleString("de-DE", { minimumFractionDigits: 4, maximumFractionDigits: 4 })}</td><td class="${r.bw < 0 ? "neg" : ""}">${eur(r.bw)}</td><td class="${r.kum < 0 ? "neg" : ""}"><strong>${eur(r.kum)}</strong></td></tr>`).join("")}</tbody></table></div>
        <p class="untertitel">${h(alt.name)} · haushaltswirksam und nicht haushaltswirksam zusammen</p></section>
      ${versionsVergleich()}
      ${notizenKarte()}
      <section class="karte export"><div><h2>Export</h2><p>Excel-Arbeitsmappe mit Übersicht, allen monetären Eingaben je Alternative, der Nutzwertbewertung und den Notizen. Summen und Barwerte stehen als Formeln in der Datei.</p></div>
        <div class="knopfgruppe senkrecht"><button class="btn primaer gross" data-aktion="excel">Excel-Datei erstellen</button>
          <button class="btn" data-aktion="xml-export" title="Projektdatei im Format des WiBe-Kalkulators (dort: Projekt importieren)">Für WiBe-Kalkulator (XML)</button></div></section>
      ${weiterZurueck()}`;
  }

  // ---------- Rendering ----------
  function render() {
    const main = $("#inhalt");
    if (seite.art && (seite.kontext !== seitenKontext() || seite.projekt !== S)) seiteSchliessen(true);
    if (ui.schritt === "katalog" && ui.kat) { renderNav(); main.innerHTML = seiteKatalog(); layoutAnpassen(); return; }
    let s = SCHRITTE.find((x) => x.id === ui.schritt);
    if (!s) { ui.schritt = "projekt"; s = SCHRITTE[0]; }
    renderNav();
    if (s.id === "projekt") main.innerHTML = seiteProjekt();
    else if (s.id === "richtwerte") main.innerHTML = seiteRichtwerte();
    else if (s.id === "alternativen") main.innerHTML = seiteAlternativen();
    else if (s.gruppe && s.gruppe.typ === 1) main.innerHTML = seiteMonetaer(s.gruppe);
    else if (s.gruppe) main.innerHTML = seiteQualitativ(s.gruppe);
    else main.innerHTML = seiteErgebnis();
    if (versionGesperrt() && (s.id === "richtwerte" || s.id === "alternativen")) {
      $("header", main).insertAdjacentHTML("afterend", versionBanner());
      $$('input[data-rw]', main).forEach((el) => { el.readOnly = true; });
      $$('[data-aktion^="rw-"], [data-aktion="alt-neu"], [data-aktion="alt-kopieren"], [data-aktion="alt-sperre"], [data-aktion="alt-loeschen"]', main)
        .forEach((el) => { if (!el.closest(".sperrhinweis")) el.disabled = true; });
    }
    aktualisiereBerechnungen();
    layoutAnpassen();
  }

  // Klebende Bereiche: Höhe des Seitenkopfs als --titel-h (darunter kleben Leisten und Tabellenköpfe).
  // Ein Tabellenkopf kann nur kleben, wenn sein Rahmen nicht selbst waagerecht scrollt: Passt die Tabelle
  // in die Breite, bekommt .scroll die Klasse „passt“ (overflow sichtbar), sonst bleibt sie scrollbar.
  // Aufgerufen nach jedem render() und bei Größenänderungen.
  const layoutBeobachter = typeof ResizeObserver === "function" ? new ResizeObserver(() => layoutMessen()) : null;
  function layoutMessen() {
    const t = $(".seitentitel");
    document.documentElement.style.setProperty("--titel-h", (t ? t.offsetHeight : 0) + "px");
    $$(".scroll").forEach((sc) => {
      const tab = sc.querySelector("table");
      sc.classList.toggle("passt", !!tab && tab.offsetWidth <= sc.clientWidth + 1);
    });
  }
  function layoutAnpassen() {
    layoutMessen();
    if (!layoutBeobachter) return;
    layoutBeobachter.disconnect();
    layoutBeobachter.observe($("#inhalt"));
    const t = $(".seitentitel"); if (t) layoutBeobachter.observe(t);
  }

  function aktualisiereBerechnungen() {
    const s = SCHRITTE.find((x) => x.id === ui.schritt);
    if (!s || !s.gruppe || s.gruppe.typ !== 1) return;
    const alt = aktAlt();
    for (const el of $$("[data-calc]")) {
      const [art, nr, an] = el.dataset.calc.split(":");
      let v;
      if (art === "nom") v = nominal(alt, nr, an);
      else if (art === "bw") v = barwert(alt, findeKnoten(nr), an);
      else if (art === "g") { const g = findeKnoten(nr); v = an === "ges" ? gruppenSumme(alt, g, "hw") + gruppenSumme(alt, g, "nh") : gruppenSumme(alt, g, an); }
      else if (art === "seite") v = nr === "ges" ? gruppenSumme(alt, s.gruppe, "hw") + gruppenSumme(alt, s.gruppe, "nh") : gruppenSumme(alt, s.gruppe, nr);
      el.textContent = (art === "nom" || art === "bw") && !v ? "" : eur(v);
      el.classList.toggle("neg", v < 0);
    }
  }

  // ---------- Ereignisse ----------
  function setzeProjektfeld(el) {
    const key = el.dataset.projekt;
    if (sperreAktiv() && RECHENPARAMETER.includes(key)) return;
    let v;
    if (el.type === "checkbox") v = el.checked;
    else if (el.type === "number") v = el.value === "" ? "" : +el.value;
    else if ("zahl" in el.dataset) { v = zahlLesen(el.value); el.classList.toggle("ungueltig", Number.isNaN(v)); if (Number.isNaN(v)) return; }
    else v = el.value;
    if (key === "jahre" && v !== "") v = Math.min(20, Math.max(1, Math.round(v)));
    S.projekt[key] = v;
    speichern(); renderNav();
  }

  document.addEventListener("input", (ev) => {
    const el = ev.target;
    if ((el.dataset.katfeld || el.dataset.katmeta) && ui.kat) return katEingabe(el);
    if (el.dataset.projekt !== undefined) return setzeProjektfeld(el);
    if (el.dataset.attrfeld) { S.projekt.attribute[+el.dataset.attr][el.dataset.attrfeld] = el.value; speichern(); return; }
    if (el.dataset.version) {
      const v = S.versionen.find((x) => x.id === el.dataset.version);
      if (v.gesperrt) return;
      if (el.dataset.vfeld === "notiz") v.notiz = el.value;
      else if (el.value.trim()) v.name = el.value;
      speichern(); renderNav(); return;
    }
    if ((el.dataset.rw || el.dataset.altfeld) && versionGesperrt()) return;
    if (el.dataset.rw) {
      const r = S.richtwerte.find((x) => x.id === el.dataset.rw);
      if (el.dataset.rwj) {
        const v = zahlLesen(el.value);
        el.classList.toggle("ungueltig", Number.isNaN(v));
        if (Number.isNaN(v)) return;
        if (v === null) delete r.werte[el.dataset.rwa][el.dataset.rwj]; else r.werte[el.dataset.rwa][el.dataset.rwj] = v;
        el.classList.toggle("geerbt", v === null);
        rwZeileAktualisieren(r);
        neuBerechnen(); speichern(); renderNav(); return;
      }
      if (el.dataset.rwfeld === "name") {
        const fehler = richtwertNameFehler(el.value, r);
        el.classList.toggle("ungueltig", !!fehler); el.title = fehler || "";
        return;
      }
      r[el.dataset.rwfeld] = el.value; speichern(); return;
    }
    if ((el.dataset.notiz || el.dataset.j || el.dataset.risiko) && istGesperrt(aktAlt())) return;
    if (el.dataset.altfeld && istGesperrt(S.alternativen[+el.dataset.i])) return;
    if (el.dataset.notiz) {
      const alt = aktAlt(), nr = el.dataset.notiz, hat = el.value.trim().length > 0;
      if (!alt.n) alt.n = {};
      if (hat) alt.n[nr] = el.value; else delete alt.n[nr];
      $$(`.notizknopf[data-notizedit="${nr}"]`).forEach((b) => b.classList.toggle("hat", hat));
      speichern(); renderNav(); return;
    }
    if (el.dataset.altfeld) {
      S.alternativen[+el.dataset.i][el.dataset.altfeld] = el.value;
      speichern(); renderNav(); return;
    }
    if (el.dataset.j) {
      const alt = aktAlt(), an = el.dataset.an, j = +el.dataset.j;
      let r;
      vorschlaegeZeigen(el);
      try { r = betragLesen(el.value, j, an); } catch (err) {
        el.classList.add("ungueltig"); el.title = "Ungültig: " + err.message; return;
      }
      const e = eintrag(alt, el.dataset.nr);
      formelFehler.delete(fehlerSchluessel(alt, el.dataset.nr, an, j));
      el.classList.remove("ungueltig", "fehler");
      el.classList.toggle("formel", !!r.formel);
      el.title = r.formel ? `Formel: ${r.formel}  =  ${zahlZeigen(r.v)}` : "";
      if (r.formel) e.formel[an][j] = r.formel; else delete e.formel[an][j];
      if (r.v === null) delete e[an][j]; else e[an][j] = r.v;
      const f = fortRegel(e, an);
      if (f && j === f.ab) { fortAnwenden(e, an); aktualisiereZeile(el.dataset.nr, an); }
      aktualisiereBerechnungen(); speichern(); return;
    }
    if (el.dataset.risiko) {
      const v = zahlLesen(el.value);
      el.classList.toggle("ungueltig", Number.isNaN(v));
      if (Number.isNaN(v)) return;
      const er = eintrag(aktAlt(), el.dataset.risiko);
      er[el.dataset.an === "hw" ? "rhw" : "rnh"] = v;
      if (er.rj) delete er.rj[el.dataset.an];
      el.classList.remove("jejahr"); el.placeholder = "–"; el.title = "";
      aktualisiereBerechnungen(); speichern(); return;
    }
  });

  function richtwertNameFehler(name, selbst) {
    if (!NAME_MUSTER.test(name)) return "Der Name muss mit einem Buchstaben beginnen und darf nur Buchstaben, Ziffern und _ enthalten (höchstens 30 Zeichen).";
    const andere = findeRichtwert(name);
    if (andere && andere !== selbst) return `Der Name „${andere.name}“ ist schon vergeben.`;
    return "";
  }
  function rwZeileAktualisieren(r) {
    for (const inp of $$(`input[data-rw="${r.id}"][data-rwj]`)) {
      const x = richtwertImJahr(r, +inp.dataset.rwj, inp.dataset.rwa);
      inp.placeholder = x ? zahlZeigen(x.wert) : "–";
      if (!inp.value) inp.title = x ? `Übernommen aus ${x.ausJahr}` : "Noch kein Wert";
    }
  }

  document.addEventListener("change", (ev) => {
    const el = ev.target;
    if (el.id === "versionwahl") return versionWechseln(el.value);
    if (el.dataset.rw && el.dataset.rwfeld === "name") {
      const r = S.richtwerte.find((x) => x.id === el.dataset.rw);
      const neu = el.value.trim(), fehler = richtwertNameFehler(neu, r);
      if (fehler) { hinweis(fehler + " Der bisherige Name bleibt."); el.value = r.name; el.classList.remove("ungueltig"); return; }
      if (neu !== r.name) {
        const anzahl = richtwertVerwendung(r.name).length;
        richtwertUmbenennen(r.name, neu); r.name = neu;
        neuBerechnen(); speichern(); neuZeichnen();
        if (anzahl) hinweis(`Umbenannt – ${anzahl} Formel${anzahl === 1 ? "" : "n"} angepasst.`);
      }
      return;
    }
    if (el.dataset.projekt === "startjahr" || el.dataset.projekt === "jahre" || el.dataset.projekt === "zinssatz" || el.dataset.projekt === "abzinsung") {
      if (el.dataset.projekt === "startjahr" && S.projekt.basisjahr === "") S.projekt.basisjahr = S.projekt.startjahr;
      render();
    }
  });

  function aktualisiereZeile(nr, an) {
    const e = aktAlt().m[nr];
    for (const inp of $$(`input[data-nr="${nr}"][data-an="${an}"][data-j]`)) {
      if (inp !== document.activeElement) inp.value = zahlZeigen(e && e[an][inp.dataset.j]);
    }
  }

  document.addEventListener("focusout", (ev) => {
    const el = ev.target;
    if (vs.el === el) vorschlaegeSchliessen();
    if (!el.dataset) return;
    if (el.dataset.j) {
      const e = aktAlt().m[el.dataset.nr];
      if (el.classList.contains("ungueltig")) {
        hinweis("Ungültige Eingabe verworfen – der vorherige Wert gilt weiter.");
        el.classList.remove("ungueltig");
      }
      el.value = zahlZeigen(e && e[el.dataset.an][el.dataset.j]);
      return;
    }
    if ((el.dataset.risiko || "zahl" in el.dataset) && !el.classList.contains("ungueltig")) el.value = zahlZeigen(zahlLesen(el.value));
  });

  // Nur Zahlen bzw. Rechenzeichen zulassen
  const ZEICHEN_FORMEL = /^[0-9.,+\-*\/()=%^\s]*$/;
  const ZEICHEN_FORMEL_NAMEN = new RegExp(`^[0-9.,+\\-*/()=%^\\s${NAME_ZEICHEN}]*$`);
  const ZEICHEN_ZAHL = /^[0-9.,\-\s]*$/;
  const ZEICHEN_NAME = new RegExp(`^[${NAME_ZEICHEN}0-9]*$`);
  document.addEventListener("beforeinput", (ev) => {
    const el = ev.target, d = el.dataset;
    if (!d) return;
    const istName = d.rwfeld === "name";
    if (!(d.j || d.formel !== undefined || d.risiko || d.rwj || "zahl" in d || istName || (d.rbf && d.rbf !== "bez"))) return;
    const text = ev.data ?? (ev.dataTransfer ? ev.dataTransfer.getData("text/plain") : null);
    if (text == null) return;
    const formel = !!(d.j || d.formel !== undefined);
    let muster = istName ? ZEICHEN_NAME : ZEICHEN_ZAHL, meldung = "Erlaubt sind nur Zahlen.";
    if (formel) {
      const kuenftig = el.value.slice(0, el.selectionStart ?? 0) + text + el.value.slice(el.selectionEnd ?? 0);
      muster = kuenftig.trimStart().startsWith("=") ? ZEICHEN_FORMEL_NAMEN : ZEICHEN_FORMEL;
      meldung = "Erlaubt sind Zahlen und Rechenzeichen ( + − * / ^ % Klammern ). Formeln beginnen mit = und dürfen Richtwert-Namen enthalten.";
    }
    if (istName) meldung = "Namen bestehen aus Buchstaben, Ziffern und _.";
    if (!muster.test(text)) {
      ev.preventDefault();
      el.classList.remove("abgelehnt"); void el.offsetWidth; el.classList.add("abgelehnt");
      hinweis(meldung);
    }
  });

  // ---------- Vorschläge für Richtwerte beim Tippen einer Formel ----------
  const vs = { el: null, liste: [], i: 0, start: 0, box: null };
  function vorschlaegeSchliessen() {
    if (vs.box) vs.box.remove();
    vs.box = null; vs.el = null; vs.liste = [];
  }
  function vorschlaegeZeigen(el, alle = false) {
    const wert = el.value, pos = el.selectionStart ?? wert.length, vor = wert.slice(0, pos);
    if (!S.richtwerte.length || !wert.trimStart().startsWith("=")) return vorschlaegeSchliessen();
    const m = vor.match(new RegExp(`(^|[^${NAME_ZEICHEN}0-9])([${NAME_ZEICHEN}][${NAME_ZEICHEN}0-9]*)$`));
    const nurGleich = vor.trim() === "=";
    if (!m && !alle && !nurGleich) return vorschlaegeSchliessen();
    const praefix = m ? m[2].toLowerCase() : "";
    const liste = S.richtwerte
      .filter((r) => r.name.toLowerCase().startsWith(praefix) || (praefix.length > 1 && r.bezeichnung.toLowerCase().includes(praefix)))
      .sort((a, b) => (b.name.toLowerCase().startsWith(praefix) - a.name.toLowerCase().startsWith(praefix)) || a.name.localeCompare(b.name))
      .slice(0, 8);
    if (!liste.length || (liste.length === 1 && liste[0].name.toLowerCase() === praefix)) return vorschlaegeSchliessen();
    const an = el.dataset.an || "hw";
    const jahr = +(el.dataset.j || (el.form && el.form.elements.ab && el.form.elements.ab.value) || jahre()[0]);
    const behaelter = el.closest("dialog") || document.body;
    if (!vs.box || vs.box.parentNode !== behaelter) { vorschlaegeSchliessen(); vs.box = document.createElement("div"); vs.box.id = "vorschlaege"; vs.box.setAttribute("role", "listbox"); behaelter.appendChild(vs.box); }
    if (vs.el !== el || vs.liste.map((r) => r.id).join() !== liste.map((r) => r.id).join()) vs.i = 0;
    Object.assign(vs, { el, liste, start: pos - praefix.length });
    const rect = el.getBoundingClientRect();
    vs.box.style.left = Math.min(rect.left, window.innerWidth - 380) + "px";
    vs.box.style.top = rect.bottom + 4 + "px";
    vs.box.innerHTML = `<div class="vs-kopf">Richtwerte für ${jahr}, ${ANTEIL_NAME[an]} · ↑↓ wählen, Enter übernehmen</div>` + liste.map((r, i) => {
      const x = richtwertImJahr(r, jahr, an);
      return `<div class="vs-eintrag ${i === vs.i ? "aktiv" : ""}" role="option" aria-selected="${i === vs.i}" data-vs="${i}">
        <strong>${h(r.name)}</strong><span class="vs-bez">${h(r.bezeichnung)}</span><span class="vs-wert">${x ? h(zahlZeigen(x.wert)) + " " + h(r.einheit) : "kein Wert"}</span></div>`;
    }).join("");
  }
  function vorschlagUebernehmen(i) {
    const el = vs.el, r = vs.liste[i];
    if (!el || !r) return;
    const pos = el.selectionStart ?? el.value.length;
    el.value = el.value.slice(0, vs.start) + r.name + el.value.slice(pos);
    const neuPos = vs.start + r.name.length;
    el.setSelectionRange(neuPos, neuPos);
    vorschlaegeSchliessen();
    el.dispatchEvent(new Event("input", { bubbles: true }));
    vorschlaegeSchliessen();
  }
  document.addEventListener("mousedown", (ev) => {
    const e = ev.target.closest && ev.target.closest("[data-vs]");
    if (e) { ev.preventDefault(); vorschlagUebernehmen(+e.dataset.vs); }
  });
  document.addEventListener("scroll", () => vorschlaegeSchliessen(), true);

  let hinweisTimer;
  function hinweis(text) {
    let t = $("#toast");
    if (!t) { t = document.createElement("div"); t.id = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = text; t.classList.add("sichtbar");
    clearTimeout(hinweisTimer); hinweisTimer = setTimeout(() => t.classList.remove("sichtbar"), 3200);
  }

  // Löschen ohne Rückfrage, dafür 8 Sekunden „↶ Rückgängig“ (Muster der Vorlage). fn stellt den alten Stand wieder her;
  // gueltig() prüft vorher, ob das noch geht (z. B. gleiche Version, gleiches Projekt, Editor noch offen).
  let rueck = null;
  function rueckgaengigAnbieten(text, fn, gueltig = () => true) {
    rueckgaengigWeg();
    let el = $("#undo-toast");
    if (!el) { el = document.createElement("div"); el.id = "undo-toast"; el.setAttribute("role", "status"); el.setAttribute("aria-live", "polite"); document.body.appendChild(el); }
    el.innerHTML = `<span>${h(text)}</span><button type="button" class="btn klein" data-rueck="ja">↶ Rückgängig</button>
      <button type="button" class="undo-x" data-rueck="weg" aria-label="Meldung schließen" title="Schließen">✕</button>`;
    el.classList.add("sichtbar");
    rueck = { fn, gueltig, timer: setTimeout(rueckgaengigWeg, 8000) };
  }
  function rueckgaengigWeg() {
    if (rueck) clearTimeout(rueck.timer);
    rueck = null;
    const el = $("#undo-toast"); if (el) el.classList.remove("sichtbar");
  }
  function rueckgaengigAusfuehren() {
    const r = rueck; rueckgaengigWeg();
    if (!r) return;
    if (!r.gueltig()) return hinweis("Rückgängig ist hier nicht mehr möglich – inzwischen wurde die Version, das Projekt oder der Editor gewechselt.");
    r.fn(); hinweis("Wiederhergestellt.");
  }

  document.addEventListener("focusin", (ev) => {
    const el = ev.target;
    if (el.dataset && el.dataset.j && !el.readOnly) {
      const e = aktAlt().m[el.dataset.nr];
      const fx = e && e.formel && e.formel[el.dataset.an][el.dataset.j];
      if (fx) { el.value = fx; el.select(); }
    }
    const tr = ev.target.closest && ev.target.closest("tr.kr");
    if (!tr) return;
    $$("tr.kr.fokus").forEach((x) => x.classList.remove("fokus"));
    $$(`tr.kr[data-nr="${tr.dataset.nr}"]`).forEach((x) => x.classList.add("fokus"));
  });

  function zeigeHilfe(nr) {
    ui.hilfe = nr;
    $$("tr.kr.fokus, .qk.fokus").forEach((x) => x.classList.remove("fokus"));
    $$(`[data-nr="${nr}"].kr, .qk[data-nr="${nr}"]`).forEach((x) => x.classList.add("fokus"));
    const alt = $("#hilfe");
    if (alt) alt.outerHTML = hilfeKarte();
  }

  document.addEventListener("keydown", (ev) => {
    const el = ev.target;
    if (vs.box && vs.el === el) {
      if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
        ev.preventDefault();
        vs.i = (vs.i + (ev.key === "ArrowDown" ? 1 : -1) + vs.liste.length) % vs.liste.length;
        return vorschlaegeZeigen(el, true);
      }
      if (ev.key === "Enter" || ev.key === "Tab") { ev.preventDefault(); ev.stopPropagation(); return vorschlagUebernehmen(vs.i); }
      if (ev.key === "Escape") { ev.preventDefault(); return vorschlaegeSchliessen(); }
    }
    if (ev.key === "Escape" && seite.art && !$("dialog[open]")) { ev.preventDefault(); return seiteSchliessen(); }
    if (ev.key === " " && ev.ctrlKey && el.dataset && (el.dataset.j || el.dataset.formel !== undefined)) { ev.preventDefault(); return vorschlaegeZeigen(el, true); }
    if (el.readOnly && el.dataset && (el.dataset.j || el.dataset.risiko) && ev.key.length === 1 && !ev.ctrlKey && !ev.metaKey) {
      hinweis(istGesperrt(aktAlt()) ? "Diese Alternative ist gesperrt. Zum Ändern zuerst entsperren." : hatRechenblatt(aktAlt().m[el.dataset.nr]) ? "Dieser Wert kommt aus dem Rechenblatt. Ändern Sie ihn über ▦." : "Dieser Wert wird fortgeschrieben. Ändern Sie den Betrag im Ausgangsjahr oder die Fortschreibung über ↦.");
    }
    if (ev.key === "Enter" && el.dataset && (el.dataset.j || el.dataset.risiko)) {
      ev.preventDefault();
      const sel = el.dataset.j ? `input[data-j="${el.dataset.j}"]` : "input[data-risiko]";
      const liste = $$(sel);
      const n = liste[liste.indexOf(el) + (ev.shiftKey ? -1 : 1)];
      if (n) { n.focus(); n.select(); }
    }
  });

  document.addEventListener("click", (ev) => {
    const b = ev.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (d.seitezu !== undefined) return seiteSchliessen();
    if (d.rueck) return d.rueck === "ja" ? rueckgaengigAusfuehren() : rueckgaengigWeg();
    if (d.kat && ui.kat) return katAktion(d.kat, d.kid, d.typ);
    if (d.schritt) return geheZu(d.schritt);
    if (d.alt !== undefined) { ui.alt = +d.alt; return render(); }
    if (d.fort) return oeffneFortDialog(d.fort, d.fortan || "hw");
    if (d.rb) return oeffneRechenblatt(d.rb);
    if (d.notizedit) return notizOeffnen(d.notizedit);
    if (d.notizgehe) {
      const nr = d.notizgehe;
      geheZu(schrittVonNr(nr));
      ui.alt = +d.i; render();
      const zeile = $(`[data-notizedit="${nr}"]`);
      if (zeile) zeile.scrollIntoView({ block: "center" });
      return notizOeffnen(nr);
    }
    if (d.hilfe) {
      const s = SCHRITTE.find((x) => x.id === ui.schritt);
      if (s && s.gruppe && s.gruppe.typ === 1) return hilfeOeffnen(d.hilfe);
      return zeigeHilfe(d.hilfe);
    }
    if (d.punkt !== undefined) {
      if (istGesperrt(aktAlt())) return hinweis("Diese Alternative ist gesperrt. Zum Ändern zuerst entsperren.");
      const alt = aktAlt(), v = +d.punkt;
      if (alt.p[d.nr] === v) delete alt.p[d.nr]; else alt.p[d.nr] = v;
      ui.hilfe = d.nr; speichern();
      const y = window.scrollY; render(); window.scrollTo(0, y);
      const btn = $(`.skala button[data-nr="${d.nr}"][data-punkt="${v}"]`); if (btn) btn.focus({ preventScroll: true });
      return;
    }
    if (versionGesperrt() && /^(rw-|alt-)/.test(d.aktion || "")) return hinweis("Diese Version ist gesperrt. Zum Ändern entsperren oder eine neue Version daraus anlegen.");
    switch (d.aktion) {
      case "ver-oeffnen": return versionWechseln(d.id);
      case "attr-neu": {
        (S.projekt.attribute = S.projekt.attribute || []).push({ name: "", wert: "" });
        speichern(); neuZeichnen();
        const inp = $$('input[data-attrfeld="name"]').at(-1); if (inp) inp.focus();
        return;
      }
      case "attr-loeschen": {
        const liste = S.projekt.attribute, i = +d.i, [weg] = liste.splice(i, 1);
        speichern(); neuZeichnen();
        return rueckgaengigAnbieten(`Attribut „${weg.name || "ohne Namen"}“ gelöscht`, () => { liste.splice(i, 0, weg); speichern(); neuZeichnen(); }, () => S.projekt.attribute === liste);
      }
      case "xml-export": return exportiereOriginal();
      case "ver-neu": {
        const haken = $("#vor-sperren");
        const sperren = haken ? haken.checked : true;
        if (d.id !== S.aktiveVersion) versionWechseln(d.id);
        return versionAnlegen(sperren);
      }
      case "ver-sperre": {
        const v = S.versionen.find((x) => x.id === d.id);
        if (v.gesperrt) {
          if (!confirm(`Soll „${v.name}“ entsperrt werden? Danach lässt sich dieser Stand wieder ändern.`)) return;
          v.gesperrt = false; neuBerechnen(); hinweis(`„${v.name}“ entsperrt.`);
        } else { v.gesperrt = true; ui.notiz = null; hinweis(`„${v.name}“ gesperrt.`); }
        speichern(); return neuZeichnen();
      }
      case "ver-loeschen": {
        const v = S.versionen.find((x) => x.id === d.id);
        if (v.gesperrt || S.versionen.length < 2) return;
        if (!confirm(`„${v.name}“ mit allen Alternativen und Richtwerten löschen?`)) return;
        if (v.id === S.aktiveVersion) versionWechseln(S.versionen.filter((x) => x.id !== v.id).at(-1).id);
        S.versionen = S.versionen.filter((x) => x.id !== v.id);
        speichern(); return neuZeichnen();
      }
      case "rw-neu": {
        let n = S.richtwerte.length + 1;
        while (findeRichtwert("RW" + n)) n++;
        const r = { id: neueId(), name: "RW" + n, bezeichnung: "", einheit: "€", werte: { hw: {}, nh: {} } };
        S.richtwerte.push(r); speichern(); neuZeichnen();
        const inp = $(`input[data-rw="${r.id}"][data-rwfeld="name"]`); if (inp) { inp.focus(); inp.select(); }
        return;
      }
      case "rw-bund": return oeffneBundDialog();
      case "rw-vorlage": {
        const neu = RICHTWERT_VORLAGE.filter(([n]) => !findeRichtwert(n));
        neu.forEach(([name, bezeichnung, einheit]) => S.richtwerte.push({ id: neueId(), name, bezeichnung, einheit, werte: { hw: {}, nh: {} } }));
        speichern(); neuZeichnen();
        hinweis(neu.length ? `${neu.length} Richtwerte eingefügt – bitte die Beträge aus dem aktuellen BMF-Rundschreiben eintragen.` : "Die Vorlage ist bereits vollständig vorhanden.");
        return;
      }
      case "rw-kopieren": {
        const r = S.richtwerte[+d.i];
        if (Object.keys(r.werte.nh).length && !confirm(`Die Werte „nicht haushaltswirksam“ von ${r.name} durch die haushaltswirksamen ersetzen?`)) return;
        r.werte.nh = { ...r.werte.hw };
        neuBerechnen(); speichern(); neuZeichnen();
        hinweis(`${r.name}: haushaltswirksame Werte als nicht haushaltswirksame übernommen.`);
        return;
      }
      case "rw-loeschen": {
        const r = S.richtwerte[+d.i], verw = richtwertVerwendung(r.name);
        if (verw.length) return hinweis(`„${r.name}“ wird in ${verw.length} Formel${verw.length === 1 ? "" : "n"} verwendet und kann nicht gelöscht werden. Die Stellen zeigt ein Tooltip in der Spalte „Verwendet“.`);
        const liste = S.richtwerte, i = +d.i;
        liste.splice(i, 1); speichern(); neuZeichnen();
        return rueckgaengigAnbieten(`Richtwert „${r.name}“ gelöscht`, () => { liste.splice(i, 0, r); speichern(); neuZeichnen(); }, () => S.richtwerte === liste);
      }
      case "alt-neu": S.alternativen.push(neueAlternative("Alternative " + (S.alternativen.length + 1))); speichern(); return render();
      case "alt-kopieren": {
        const k = JSON.parse(JSON.stringify(S.alternativen[+d.i]));
        k.id = neueId(); k.name = k.name + " (Kopie)"; k.gesperrt = false;
        S.alternativen.splice(+d.i + 1, 0, k); neuBerechnen(); speichern(); return render();
      }
      case "alt-sperre": {
        const a = S.alternativen[+d.i];
        if (a.gesperrt) {
          if (!confirm(`Soll „${a.name}“ entsperrt werden? Danach lassen sich ihre Eingaben wieder ändern, und Formeln mit Richtwerten werden mit den aktuellen Richtwerten neu berechnet.`)) return;
          a.gesperrt = false; neuBerechnen();
          hinweis(`„${a.name}“ entsperrt.`);
        } else {
          ui.notiz = null; a.gesperrt = true;
          hinweis(`„${a.name}“ gesperrt – Eingaben sind jetzt schreibgeschützt.`);
        }
        speichern(); return neuZeichnen();
      }
      case "alt-loeschen":
        if (S.alternativen[+d.i].gesperrt) return hinweis("Gesperrte Alternativen lassen sich nicht löschen – bitte zuerst entsperren.");
        {
          const liste = S.alternativen, i = +d.i, [weg] = liste.splice(i, 1), altVorher = ui.alt;
          ui.alt = 0; speichern(); render();
          return rueckgaengigAnbieten(`„${weg.name}“ gelöscht`, () => { liste.splice(i, 0, weg); ui.alt = altVorher; speichern(); render(); }, () => S.alternativen === liste);
        }
      case "neu": return neuesProjektDialog();
      case "kat-bearbeiten": return katalogEditorOeffnen();
      case "kat-laden": katalogAusstehend = null; return $("#katalogwahl").click();
      case "kat-export": return katalogExportieren();
      case "kat-standard": return katalogWechseln(KATALOG_STANDARD);
      case "speicheroptionen": return speicherOptionen();
      case "impressum": return impressumDialog("impressum");
      case "datenschutz": return impressumDialog("datenschutz");
      case "thema": return themaUmschalten();
      case "nav-zu": return navUmschalten();
      case "bedienung": return impressumDialog("bedienung");
      case "speichern": return dateiSpeichern();
      case "oeffnen": return $("#dateiwahl").click();
      case "excel": return exportiereExcel();
    }
  });

  // ---------- Fortschreiben ----------
  // ---------- Vorlage Bund PSK 2025 ----------
  // Quelle: BMF-Rundschreiben vom 8. Juni 2026 (GZ II A 3 - H 1012/00236/008/005), PSK-Tabelle "Ist 2025".
  // Die Jahreswerte sind Durchschnittswerte der Bundesverwaltung; Berechnung nach dem Kalkulationsschema des Schreibens:
  // (Personaleinzelkosten + Sacheinzelkosten) x (1 + Gemeinkostenzuschlag).
  const PSK = {
    quelle: "BMF-Rundschreiben vom 8.6.2026 (GZ II A 3 - H 1012/00236/008/005), PSK 2025 (Ist 2025), Bundesdurchschnitt",
    zins: 1.3,                       // nominaler Kalkulationszinssatz in %
    sach: 16700 + 6250 + 11500,      // sächliche Verwaltungsausgaben + Investitionen + Büroräume je Beschäftigten
    gemein: [29.4, 37.1],            // Gemeinkostenzuschlag %: nachgeordnete, oberste Bundesbehörde
    beamteSonst: 3600,               // sonstige Personalnebenkosten Beamte und Richter
    arbeitnehmerSonst: 750,          // sonstige Personalnebenkosten Arbeitnehmer
    // [Name, Bezeichnung, steuerpflichtiges Brutto [nachgeordnet, oberste], Versorgungssatz %]
    beamte: [
      ["PK_eD", "Beamte einfacher Dienst", [44103, 45957], 27.9],
      ["PK_mD", "Beamte mittlerer Dienst", [51607, 55648], 27.9],
      ["PK_gD", "Beamte gehobener Dienst", [67389, 77245], 29.3],
      ["PK_hD", "Beamte höherer Dienst (A- und B-Besoldung)", [92537, 103479], 36.9],
    ],
    // [Name, Bezeichnung, Brutto [nachgeordnet, oberste], Personalnebenkosten Bezüge [nachgeordnet, oberste]]
    arbeitnehmer: [
      ["PK_E2_4", "Arbeitnehmer E 2 bis E 4", [43109, 46572], [10905, 11052]],
      ["PK_E5_9a", "Arbeitnehmer E 5 bis E 9a", [50247, 54878], [13059, 13824]],
      ["PK_E9b_12", "Arbeitnehmer E 9b bis E 12", [69920, 77991], [17633, 18959]],
      ["PK_E13_15", "Arbeitnehmer E 13 bis E 15 Ü", [80803, 86218], [19858, 19935]],
    ],
  };
  function pskRichtwerte(oberste, mitBeamte, mitArbeitnehmer) {
    const i = oberste ? 1 : 0, liste = [];
    if (mitBeamte) PSK.beamte.forEach(([name, bez, brutto, vers]) =>
      liste.push({ name, bezeichnung: `${bez}, Personaleinzelkosten`, einheit: "€/Jahr", wert: Math.round(brutto[i] * (1 + vers / 100) + PSK.beamteSonst) }));
    if (mitArbeitnehmer) PSK.arbeitnehmer.forEach(([name, bez, brutto, pnk]) =>
      liste.push({ name, bezeichnung: `${bez}, Personaleinzelkosten`, einheit: "€/Jahr", wert: brutto[i] + pnk[i] + PSK.arbeitnehmerSonst }));
    liste.push({ name: "SK_AP", bezeichnung: "Sacheinzelkosten je Beschäftigten (sächl. Verwaltungsausgaben, Investitionen, Büroräume)", einheit: "€/Jahr", wert: PSK.sach });
    liste.push({ name: "GK", bezeichnung: "Gemeinkostenzuschlag auf Personal- und Sacheinzelkosten", einheit: "%", wert: PSK.gemein[i] });
    return liste;
  }

  function oeffneBundDialog() {
    let dlg = $("#rwdialog"); if (dlg) dlg.remove();
    dlg = document.createElement("dialog"); dlg.id = "rwdialog";
    const zinsLeer = S.projekt.zinssatz === null || S.projekt.zinssatz === "";
    dlg.innerHTML = `<form class="dialog" method="dialog">
      <h2>Vorlage Bund PSK 2025</h2>
      <p class="untertitel">Personal- und Sachkosten in der Bundesverwaltung für Wirtschaftlichkeitsuntersuchungen (BMF-Rundschreiben vom 8. Juni 2026, Ist 2025).
        Bundesdurchschnitte – für Landes- und Kommunalverwaltungen nur eine Orientierung.</p>
      <div class="raster2">
        <label class="feld"><span>Behördenebene</span><select name="ebene"><option value="nach">Nachgeordnete Bundesbehörde</option><option value="oberste">Oberste Bundesbehörde</option></select></label>
        <label class="feld"><span>Werte gelten ab Jahr</span><input name="jahr" type="number" min="1990" max="2100" value="2026"></label>
      </div>
      <div class="auswahl"><label><input type="checkbox" name="beamte" checked> Beamte (einfacher bis höherer Dienst)</label>
        <label><input type="checkbox" name="an" checked> Arbeitnehmer (E 2 bis E 15 Ü)</label>
        <label><input type="checkbox" name="zins" ${sperreAktiv() ? "disabled" : zinsLeer ? "checked" : ""}> Kalkulationszinssatz ${zahlZeigen(PSK.zins)} % ins Projekt übernehmen${zinsLeer ? "" : ` (derzeit ${h(zahlZeigen(+S.projekt.zinssatz))} %)`}</label></div>
      <div class="vorschau gross" aria-live="polite"></div>
      <p class="hinweis klein">Die Werte werden für haushaltswirksam und nicht haushaltswirksam gleich eingetragen und lassen sich danach einzeln ändern.
        Eine halbe Stelle gehobener Dienst: <code>=(PK_gD+SK_AP)*(1+GK%)*0,5</code></p>
      <div class="dialog-knoepfe"><span class="platz"></span>
        <button type="button" class="btn" data-dlg="abbrechen">Abbrechen</button>
        <button type="submit" class="btn primaer">Richtwerte einfügen</button></div></form>`;
    document.body.appendChild(dlg);
    const form = $("form", dlg), fe = form.elements;
    const lesen = () => ({ liste: pskRichtwerte(fe.ebene.value === "oberste", fe.beamte.checked, fe.an.checked), jahr: Math.round(+fe.jahr.value) });
    const vorschau = () => {
      const { liste, jahr } = lesen();
      $(".vorschau", dlg).innerHTML = `<table><thead><tr><th>Name</th><th>Bezeichnung</th><th>Wert ab ${h(String(jahr || ""))}</th></tr></thead><tbody>${liste.map((x) =>
        `<tr><td><code>${h(x.name)}</code></td><td>${h(x.bezeichnung)}</td><td class="r">${h(zahlZeigen(x.wert))} ${h(x.einheit)}</td></tr>`).join("")}</tbody></table>`;
    };
    form.addEventListener("input", vorschau); form.addEventListener("change", vorschau);
    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const { liste, jahr } = lesen();
      if (!(jahr >= 1990 && jahr <= 2100)) { fe.jahr.focus(); return hinweis("Bitte ein gültiges Jahr eintragen."); }
      const belegt = liste.map((x) => findeRichtwert(x.name)).filter((r) => r && ["hw", "nh"].some((a) => r.werte[a][jahr] !== undefined && r.werte[a][jahr] !== ""));
      if (belegt.length && !confirm(`${belegt.length} vorhandene Richtwerte haben für ${jahr} schon Werte (${belegt.map((r) => r.name).join(", ")}). Mit den Bundeswerten überschreiben?`)) return;
      let neu = 0;
      liste.forEach((x) => {
        let r = findeRichtwert(x.name);
        if (!r) { r = { id: neueId(), name: x.name, bezeichnung: "", einheit: "", werte: { hw: {}, nh: {} } }; S.richtwerte.push(r); neu++; }
        r.bezeichnung = x.bezeichnung; r.einheit = x.einheit; r.quelle = PSK.quelle;
        r.werte.hw[jahr] = x.wert; r.werte.nh[jahr] = x.wert;
      });
      const zinsSetzen = fe.zins.checked && !sperreAktiv();
      if (zinsSetzen) S.projekt.zinssatz = PSK.zins;
      dlg.close(); neuBerechnen(); speichern(); neuZeichnen();
      hinweis(`${liste.length} Richtwerte eingetragen (${neu} neu, ${liste.length - neu} aktualisiert)${zinsSetzen ? `, Zinssatz ${zahlZeigen(PSK.zins)} %` : ""}.`);
    });
    dlg.addEventListener("click", (ev) => { if (ev.target.closest('[data-dlg="abbrechen"]')) dlg.close(); });
    dlg.addEventListener("close", () => dlg.remove());
    vorschau(); dlg.showModal();
  }

  // ---------- Rechenblatt ----------
  const fmtAnzahl = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 4 });
  function oeffneRechenblatt(nr) {
    const alt = aktAlt(), k = findeKnoten(nr), J = jahre(), nurLesen = istGesperrt(alt), e0 = alt.m[nr];
    // Arbeitskopie; ohne Rechenblatt werden vorhandene Beträge als erste Position übernommen
    const rb = hatRechenblatt(e0) ? klon(e0.rb)
      : [{ bez: "Position 1", z: Object.fromEntries(J.map((j) => [j, { a: 1, hw: +(e0 && e0.hw[j]) || 0, nh: +(e0 && e0.nh[j]) || 0 }])) }];
    let dlg;   // Inhaltsbereich im Seitenbereich (breit), siehe seiteOeffnen()
    const GROESSEN = [["a", "Anzahl"], ["hw", "Betrag hw (€)"], ["nh", "Betrag nhw (€)"]];
    const anzeigen = (f, v) => (f === "a" ? fmtAnzahl.format(v ?? 1) : zahlZeigen(v || 0));
    const zelle = (p, j, f) => {
      const c = (rb[p].z[j] = rb[p].z[j] || { a: 1, hw: 0, nh: 0 });
      return `<td><input class="zahl" data-rbp="${p}" data-rbj="${j}" data-rbf="${f}" value="${h(anzeigen(f, c[f]))}" ${nurLesen ? "readonly" : ""} autocomplete="off" aria-label="${h(rb[p].bez)} ${j} ${f === "a" ? "Anzahl" : f === "hw" ? "Betrag haushaltswirksam" : "Betrag nicht haushaltswirksam"}"></td>`;
    };
    const summenZeilen = () => {
      const sm = rechenblattSummen(rb);
      return ["hw", "nh"].map((an) => `<tr><td></td><th class="rb-groesse">Summe ${an === "hw" ? "hw" : "nhw"}</th>${J.map((j) => `<td class="summe">${eur(sm[an][j] || 0)}</td>`).join("")}</tr>`).join("");
    };
    const zeichnen = () => {
      $(".rb-tabelle", dlg).innerHTML = `<table class="erfassung rb"><thead><tr><th class="krsp">Position</th><th></th>${J.map((j) => `<th scope="col">${j}</th>`).join("")}</tr></thead><tbody>
        ${rb.map((pos, p) => GROESSEN.map(([f, label], i) => `<tr class="${i === 0 ? "rb-erste" : ""}">
          ${i === 0 ? `<td rowspan="3" class="rb-pos"><input class="rb-bez" data-rbp="${p}" data-rbf="bez" value="${h(pos.bez)}" ${nurLesen ? "readonly" : ""} aria-label="Bezeichnung der Position">${nurLesen ? "" : `<button type="button" class="btn klein gefahr" data-rbweg="${p}" title="Position löschen" aria-label="Position ${h(pos.bez)} löschen">🗑</button>`}</td>` : ""}
          <th class="rb-groesse" scope="row">${label}</th>${J.map((j) => zelle(p, j, f)).join("")}</tr>`).join("")).join("")}
        </tbody><tfoot>${summenZeilen()}</tfoot></table>`;
    };
    dlg = seiteOeffnen({ art: "rb", schluessel: nr, titel: "Rechenblatt", breit: true, zurueckSel: `[data-rb="${nr}"]`, inhalt: `<form class="dialog" method="dialog">
      <p class="untertitel"><span class="knr">${h(k.nr)}</span> ${h(k.titel)} · ${h(alt.name)}${nurLesen ? " · gesperrt, nur Ansicht" : ""}</p>
      <p class="hinweis klein">Jede Position wird je Jahr als Anzahl × Betrag gerechnet, getrennt nach haushaltswirksam und nicht haushaltswirksam – zum Beispiel 2 Server zu je 4.500 €. Die Summen werden als Jahresbeträge des Kriteriums übernommen.</p>
      <div class="scroll rb-tabelle"></div>
      ${nurLesen ? "" : `<button type="button" class="btn klein" data-rbneu>+ Position</button>`}
      <div class="dialog-knoepfe">
        ${!nurLesen && hatRechenblatt(e0) ? `<button type="button" class="btn gefahr" data-rbaus title="Die Beträge bleiben als feste Werte stehen">Rechenblatt aufheben</button>` : ""}
        <span class="platz"></span>
        <button type="button" class="btn" data-rbab>${nurLesen ? "Schließen" : "Abbrechen"}</button>
        ${nurLesen ? "" : `<button type="submit" class="btn primaer">Übernehmen</button>`}
      </div></form>` });
    zeichnen();
    const form = $("form", dlg);
    form.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && ev.target.tagName === "INPUT") ev.preventDefault(); });
    form.addEventListener("input", (ev) => {
      const t = ev.target, d = t.dataset;
      if (d.rbp === undefined) return;
      if (d.rbf === "bez") { rb[+d.rbp].bez = t.value; return; }
      const v = zahlLesen(t.value);
      t.classList.toggle("ungueltig", Number.isNaN(v));
      if (Number.isNaN(v)) return;
      rb[+d.rbp].z[d.rbj][d.rbf] = v === null ? (d.rbf === "a" ? 1 : 0) : v;
      $("tfoot", dlg).innerHTML = summenZeilen();
    });
    form.addEventListener("focusout", (ev) => {
      const t = ev.target, d = t.dataset;
      if (d.rbf && d.rbf !== "bez" && !t.classList.contains("ungueltig")) t.value = anzeigen(d.rbf, rb[+d.rbp].z[d.rbj][d.rbf]);
    });
    dlg.addEventListener("click", (ev) => {
      const b = ev.target.closest("button");
      if (!b) return;
      if (b.dataset.rbneu !== undefined) {
        rb.push({ bez: `Position ${rb.length + 1}`, z: Object.fromEntries(J.map((j) => [j, { a: 1, hw: 0, nh: 0 }])) });
        zeichnen();
        const inp = $$(".rb-bez", dlg).at(-1); inp.focus(); inp.select();
        return;
      }
      if (b.dataset.rbweg !== undefined) {
        const i = +b.dataset.rbweg, [weg] = rb.splice(i, 1), offen = dlg;
        zeichnen();
        return rueckgaengigAnbieten(`Position „${weg.bez}“ gelöscht`, () => { rb.splice(i, 0, weg); zeichnen(); }, () => document.contains(offen));
      }
      if (b.dataset.rbab !== undefined) return seiteSchliessen();
      if (b.dataset.rbaus !== undefined) {
        const e = eintrag(alt, nr), vorher = e.rb, liste = S.alternativen;
        e.rb = null;
        speichern(); neuZeichnen(); seiteSchliessen();
        rueckgaengigAnbieten("Rechenblatt aufgehoben – die Beträge bleiben als feste Werte stehen",
          () => { e.rb = vorher; rechenblattAnwenden(e); speichern(); neuZeichnen(); }, () => S.alternativen === liste && !istGesperrt(alt));
      }
    });
    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      if ($(".ungueltig", dlg)) return hinweis("Bitte die rot markierten Felder korrigieren.");
      const e = eintrag(alt, nr);
      e.rb = rb.length ? rb : null;
      rechenblattAnwenden(e);
      speichern(); neuZeichnen(); seiteSchliessen();
      hinweis(e.rb ? `Rechenblatt übernommen (${rb.length} Position${rb.length === 1 ? "" : "en"}).` : "Rechenblatt ohne Positionen – Beträge unverändert.");
    });
    const erstes = $("input:not([readonly])", dlg); if (erstes) erstes.focus();
  }

  function oeffneFortDialog(nr, an) {
    if (istGesperrt(aktAlt())) return hinweis("Diese Alternative ist gesperrt. Zum Ändern zuerst entsperren.");
    if (hatRechenblatt(aktAlt().m[nr])) return hinweis("Für dieses Kriterium ist ein Rechenblatt aktiv – die Beträge werden dort gepflegt.");
    const alt = aktAlt(), k = findeKnoten(nr), J = jahre();
    const e = eintrag(alt, nr), f = fortRegel(e, an);
    const ersterMitWert = J.find((j) => +e[an][j]);
    const ab0 = f ? f.ab : ersterMitWert ?? J[0];
    const startText = (j) => e.formel[an][j] || zahlZeigen(e[an][j]);
    if (seite.art === "fort" && seite.schluessel === nr + "|" + an) return seiteSchliessen();
    const dlg = seiteOeffnen({ art: "fort", schluessel: nr + "|" + an, titel: "Periodisch fortschreiben",
      zurueckSel: `[data-fort="${nr}"][data-fortan="${an}"]`, inhalt: `<form class="dialog" method="dialog">
      <p class="untertitel"><span class="knr">${k.nr}</span> ${h(k.titel)} · ${an === "hw" ? "haushaltswirksam" : "nicht haushaltswirksam"} · ${h(alt.name)}</p>
      <div class="raster2">
        <label class="feld"><span>Ausgangsjahr</span><select name="ab">${J.slice(0, -1).map((j) => `<option ${j === ab0 ? "selected" : ""}>${j}</option>`).join("")}</select></label>
        <label class="feld"><span>Fortschreiben bis einschließlich</span><select name="bis">${J.slice(1).map((j) => `<option ${j === (f ? f.bis : J.at(-1)) ? "selected" : ""}>${j}</option>`).join("")}</select></label>
      </div>
      <label class="feld"><span>Betrag im Ausgangsjahr (€)</span><input name="betrag" data-formel data-an="${an}" autocomplete="off" value="${h(startText(ab0))}" placeholder="z. B. 40.000 oder =12*3500">
        <small>Zahl oder Formel. Enthält die Formel Richtwerte, wird sie in jedem Jahr mit dem Richtwert dieses Jahres gerechnet.</small></label>
      <label class="feld"><span>Jährliche Veränderung (%)</span><input name="p" data-zahl autocomplete="off" value="${h(zahlZeigen(f ? f.p : 0))}">
        <small>Zum Beispiel 2 für eine Preissteigerung von 2 % pro Jahr, 0 für gleichbleibende Beträge, negative Werte für sinkende Kosten.</small></label>
      <div class="vorschau" aria-live="polite"></div>
      <div class="dialog-knoepfe">
        ${f ? `<button type="button" class="btn gefahr" data-dlg="entfernen" title="Die Beträge bleiben als feste Werte stehen">Fortschreibung aufheben</button>` : ""}
        <span class="platz"></span>
        <button type="button" class="btn" data-dlg="abbrechen">Abbrechen</button>
        <button type="submit" class="btn primaer">Übernehmen</button>
      </div></form>` });
    const form = $("form", dlg), fe = form.elements;

    const lesen = () => {
      const ab = +fe.ab.value, bis = +fe.bis.value, p = zahlLesen(fe.p.value) ?? 0;
      let start;
      try { start = betragLesen(fe.betrag.value, +fe.ab.value, an); } catch (err) { return { fehler: "Betrag: " + err.message }; }
      if (Number.isNaN(p)) return { fehler: "Die Veränderung ist keine gültige Zahl." };
      if (bis <= ab) return { fehler: "Das Endjahr muss nach dem Ausgangsjahr liegen." };
      return { ab, bis, p, start };
    };
    const vorschau = () => {
      const x = lesen();
      fe.betrag.classList.toggle("ungueltig", !!x.fehler && x.fehler.startsWith("Betrag"));
      if (x.fehler) { $(".vorschau", dlg).innerHTML = `<p class="fehlertext">${h(x.fehler)}</p>`; return; }
      const reihe = J.filter((j) => j >= x.ab && j <= x.bis).map((j) => [j, (j === x.ab ? x.start.v || 0 : fortBasis(x.start.formel, x.start.v || 0, j, an)) * Math.pow(1 + x.p / 100, j - x.ab)]);
      $(".vorschau", dlg).innerHTML = `<table><tr>${reihe.map(([j]) => `<th>${j}</th>`).join("")}</tr>
        <tr>${reihe.map(([, v]) => `<td>${eur(v)}</td>`).join("")}</tr></table>`;
    };
    form.addEventListener("input", (ev) => { if (ev.target === fe.betrag) vorschlaegeZeigen(fe.betrag); vorschau(); });
    fe.ab.addEventListener("change", () => { fe.betrag.value = startText(+fe.ab.value); vorschau(); });
    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const x = lesen();
      if (x.fehler) return vorschau();
      if (x.start.formel) e.formel[an][x.ab] = x.start.formel; else delete e.formel[an][x.ab];
      if (x.start.v === null) delete e[an][x.ab]; else e[an][x.ab] = x.start.v;
      e.fort[an] = { ab: x.ab, bis: x.bis, p: x.p };
      fortAnwenden(e, an);
      speichern(); neuZeichnen(); seiteSchliessen();
      hinweis(`Fortgeschrieben: ${x.ab}–${x.bis}, ${zahlZeigen(x.p)} % pro Jahr.`);
    });
    dlg.addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-dlg]");
      if (!b) return;
      if (b.dataset.dlg === "entfernen") {
        const vorher = e.fort[an], liste = S.alternativen;
        e.fort[an] = null; speichern(); neuZeichnen(); seiteSchliessen();
        return rueckgaengigAnbieten("Fortschreibung aufgehoben – die Beträge bleiben als feste Werte stehen",
          () => { e.fort[an] = vorher; fortAnwenden(e, an); speichern(); neuZeichnen(); }, () => S.alternativen === liste && !istGesperrt(alt));
      }
      seiteSchliessen();
    });
    vorschau();
    fe.betrag.focus(); fe.betrag.select();
  }

  function neuZeichnen() { const y = window.scrollY; render(); window.scrollTo(0, y); }

  // ---------- Dateien ----------
  const dateiname = (endung) => (S.projekt.name || "WiBe").replace(/[^\wäöüÄÖÜß\- ]+/g, "").trim().replace(/\s+/g, "_") + endung;
  function herunterladen(blob, name) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function dateiSpeichern() {
    herunterladen(new Blob([JSON.stringify({ ...S, appVersion: window.WIBE_VERSION }, null, 1)], { type: "application/json" }), dateiname(".wibe.json"));
    ungesichert = false; speicherStatus("Als Datei gespeichert " + uhrzeit());
  }
  $("#dateiwahl").addEventListener("change", async (ev) => {
    const f = ev.target.files[0];
    ev.target.value = "";
    if (!f) return;
    let text = "";
    try {
      text = await f.text();
      if (/^\uFEFF?\s*<Katalog|<!DOCTYPE Katalog/.test(text.slice(0, 400))) return alert("Das ist ein Kriterienkatalog, kein Projekt. Kataloge laden Sie auf der Seite „Projekt“ unter „Kriterienkatalog“.");
      if (/^\uFEFF?\s*(<\?xml|<!DOCTYPE|<Projekt)/.test(text)) { projektXmlUebernehmen(text); ungesichert = false; return speicherStatus(); }
      const vorher = K;
      try { S = pruefen(JSON.parse(text)); } catch (e) { katalogAnwenden(vorher); throw e; }
      neuBerechnen();
      ui.alt = 0; ui.kat = null; speichern(); ungesichert = false; speicherStatus(); geheZu("ergebnis");
    } catch (e) {
      if (e.katalogFehlt) return katalogNachfragen(text, e.katalogFehlt);
      alert("Die Datei konnte nicht geöffnet werden: " + e.message);
    }
  });

  // ---------- Austausch mit dem WiBe-Kalkulator (XML nach projektstruktur.dtd) ----------
  // Zahlen im deutschen Format mit Tausenderpunkt, Kosten negativ, Risiko je Jahr in %, Datum JJJJ-MM-TT.
  const orgZahl = (t) => { const v = Number(String(t || "").trim().replace(/\./g, "").replace(",", ".")); return isFinite(v) ? v : 0; };
  const orgFormat = (v, dez) => new Intl.NumberFormat("de-DE", { minimumFractionDigits: dez, maximumFractionDigits: dez })
    .format(Math.abs(v) < 0.5 * Math.pow(10, -dez) ? 0 : v);

  function zeigeBericht(titel, absaetze, punkte) {
    let dlg = $("#berichtdialog"); if (dlg) dlg.remove();
    dlg = document.createElement("dialog"); dlg.id = "berichtdialog";
    dlg.innerHTML = `<form class="dialog" method="dialog"><h2>${h(titel)}</h2>${absaetze.map((t) => `<p>${t}</p>`).join("")}
      ${punkte.length ? `<ul class="berichtliste">${punkte.map((t) => `<li>${h(t)}</li>`).join("")}</ul>` : ""}
      <div class="dialog-knoepfe"><span class="platz"></span><button class="btn primaer" value="ok">OK</button></div></form>`;
    document.body.appendChild(dlg);
    dlg.addEventListener("close", () => dlg.remove());
    dlg.showModal();
  }

  function importiereOriginal(text, katVorgabe) {
    const doc = new DOMParser().parseFromString(text, "application/xml");
    if (doc.querySelector("parsererror")) throw new Error("Die XML-Datei ist nicht lesbar.");
    const pr = doc.documentElement;
    if (pr.nodeName !== "Projekt") throw new Error("Die Datei enthält kein Projekt des WiBe-Kalkulators.");
    const at = (el, n) => el.getAttribute(n) || "";
    const katName = at(pr, "Katalog");
    const katalog = katVorgabe || (katName === K.name ? K : katName === KATALOG_STANDARD.name ? KATALOG_STANDARD : null);
    if (!katalog) { const f = new Error(`Das Projekt beruht auf dem Katalog „${katName}“.`); f.katalogFehlt = katName; throw f; }
    const kinder = (el, name) => [...el.children].filter((c) => c.nodeName === name);
    const notiz = (el) => { const n = kinder(el, "Notiz")[0]; return n ? n.textContent.replace(/\r\n?/g, "\n").replace(/\s+$/, "") : ""; };
    const punkte = [], z = { versionen: 0, alternativen: 0, betraege: 0, punkte: 0, null: 0, rb: 0, notizen: 0, rj: 0, formeln: 0 };

    const startjahr = +at(pr, "Startdatum").slice(0, 4), jahreN = +at(pr, "Berechnungsjahre") || 5;
    const J = Array.from({ length: jahreN }, (_, i) => startjahr + i);
    const rechnen = { startjahr, jahre: jahreN, basisjahr: +at(pr, "Basisjahr") || startjahr, zinssatz: orgZahl(at(pr, "Zinssatz")), abzinsung: at(pr, "Abzinsung") === "1" };
    const attribute = kinder(pr, "Attribut").map((a) => ({ name: at(a, "Name"), wert: at(a, "Wert") }));
    const bi = attribute.findIndex((a) => a.name === ATTR_BEHOERDE);
    const behoerde = bi >= 0 ? attribute.splice(bi, 1)[0].wert : "";
    const projekt = {
      name: at(pr, "Name"), bezeichnung: at(pr, "Bezeichnung"), behoerde, projektleiter: at(pr, "Projektleiter"), bearbeiter: at(pr, "Bearbeiter"),
      notiz: notiz(pr), attribute, anlagedatum: at(pr, "Anlagedatum"), startdatum: at(pr, "Startdatum"), enddatum: at(pr, "Endedatum"),
      nutzungsdauer: +at(pr, "Nutzungsdauer") || jahreN, ...rechnen,
    };
    const kat = new Map(katalog.gruppen.flatMap(alleKriterien).map((k) => [k.nr, k]));
    const unbekannt = new Set();

    const versionen = kinder(pr, "Version").map((v) => {
      z.versionen++;
      const alternativen = kinder(v, "Alternative").map((a) => {
        z.alternativen++;
        const alt = { id: neueId(), name: at(a, "Name"), beschreibung: "", notiz: notiz(a), gesperrt: at(a, "Gesperrt") === "1", m: {}, p: {}, n: {}, st: {} };
        kinder(a, "Kriterium").forEach((kr) => {
          const nr = at(kr, "Stufe"), k = kat.get(nr);
          if (!k) return unbekannt.add(nr);
          const st = at(kr, "Status");
          if (st && st !== "OFFEN") alt.st[nr] = st;
          const nz = notiz(kr);
          if (nz) { alt.n[nr] = nz; z.notizen++; }
          const bew = kinder(kr, "Bewertung");
          if (k.typ === 2) {
            const f = Math.round(orgZahl(at(bew[0] || kr, "Faktor")));
            if (f > 0) { alt.p[nr] = Math.min(10, f); z.punkte++; } else z.null++;
            return;
          }
          const e = { hw: {}, nh: {}, rhw: null, rnh: null, formel: { hw: {}, nh: {} }, fort: { hw: null, nh: null } };
          const vz = k.kosten ? -1 : 1, risiko = { hw: {}, nh: {} };
          let daten = false;
          bew.forEach((b) => {
            const j = +at(b, "Jahr");
            for (const [an, A] of [["hw", "HW"], ["nh", "NH"]]) {
              const x = vz * orgZahl(at(b, "Betrag" + A));
              if (Math.abs(x) > 1e-9) { e[an][j] = x; z.betraege++; daten = true; }
              risiko[an][j] = orgZahl(at(b, "Risiko" + A));
              const fx = at(b, "Formel" + A).trim();
              if (fx) {
                try {
                  const t = fx.startsWith("=") ? fx : "=" + fx, w = formelAuswerten(t, j, an);
                  if (Math.abs(w - x) < 0.005) { e.formel[an][j] = t; z.formeln++; }
                  else if (Math.abs(w + x) < 0.005) { e.formel[an][j] = "=-(" + t.slice(1) + ")"; z.formeln++; }
                  else punkte.push(`${alt.name} ${nr} ${j}: Formel „${fx}“ passt nicht zum Betrag und wurde nicht übernommen.`);
                } catch (err) { punkte.push(`${alt.name} ${nr} ${j}: Formel „${fx}“ ist nicht lesbar und wurde nicht übernommen.`); }
              }
            }
          });
          for (const an of ["hw", "nh"]) {
            const werte = J.map((j) => risiko[an][j] || 0);
            if (werte.every((r) => r === werte[0])) { e[an === "hw" ? "rhw" : "rnh"] = werte[0] || null; if (werte[0]) daten = true; }
            else { e.rj = e.rj || {}; e.rj[an] = Object.fromEntries(J.map((j, i) => [j, werte[i]])); z.rj++; daten = true; }
          }
          const rbEl = kinder(kr, "Rechenblatt")[0];
          if (rbEl) {
            const rb = kinder(rbEl, "RechenblattZeile").map((zeile) => ({
              bez: at(zeile, "Bezeichnung"),
              z: Object.fromEntries(kinder(zeile, "RechenblattZelle").map((c) => [+at(c, "Jahr"),
                { a: c.hasAttribute("Anzahl") ? orgZahl(at(c, "Anzahl")) : 1, hw: orgZahl(at(c, "BetragHW")), nh: orgZahl(at(c, "BetragNH")) }])),
            }));
            if (rb.length) {
              e.rb = rb; z.rb++; daten = true;
              const sm = rechenblattSummen(rb);
              if (["hw", "nh"].some((an) => J.some((j) => Math.abs((sm[an][j] || 0) - (e[an][j] || 0)) > 0.005)))
                punkte.push(`${alt.name} ${nr}: Rechenblatt und Jahresbeträge weichen voneinander ab – die Jahresbeträge wurden übernommen.`);
            }
          }
          if (daten) alt.m[nr] = e;
        });
        return alt;
      });
      return { version: { id: neueId(), name: at(v, "Name"), notiz: notiz(v), erstellt: projekt.anlagedatum || heute(), gesperrt: at(v, "Gesperrt") === "1",
        daten: { rechnen: { ...rechnen }, richtwerte: [], alternativen },
        aktAlt: (alternativen.find((a) => a.name === at(v, "AktuelleAlternative")) || alternativen[0] || {}).id }, aktAltName: at(v, "AktuelleAlternative") };
    });
    if (!versionen.length) throw new Error("Das Projekt enthält keine Version.");
    const aktiv = versionen.find((x) => x.version.name === at(pr, "AktuelleVersion")) || versionen[0];
    const daten = aktiv.version.daten;
    aktiv.version.daten = null;
    const neu = {
      version: DATEI_VERSION, katalog: katalog === KATALOG_STANDARD ? katalog.name : katalog, versionen: versionen.map((x) => x.version), aktiveVersion: aktiv.version.id,
      projekt, richtwerte: daten.richtwerte, alternativen: daten.alternativen,
    };
    if (unbekannt.size) punkte.push(`Unbekannte Kriterien übersprungen: ${[...unbekannt].join(", ")}.`);
    if (z.rj) punkte.push(`Bei ${z.rj} Kriterien ist das Risiko je Jahr verschieden. Es wurde je Jahr übernommen; die Risiko-Spalte zeigt dann „je Jahr“.`);
    if (z.null) punkte.push("Punktbewertungen mit 0 Punkten stehen jetzt als „nicht bewertet“ da, weil der WiBe-Kalkulator 0 und unbewertet nicht unterscheidet. Am Ergebnis ändert das nichts.");
    const absaetze = [`<strong>${h(projekt.name)}</strong>: ${z.versionen} Version${z.versionen === 1 ? "" : "en"}, ${z.alternativen} Alternative${z.alternativen === 1 ? "" : "n"}, `
      + `${z.betraege} Jahresbeträge, ${z.rb} Rechenblätter, ${z.punkte} Punktbewertungen, ${z.notizen} Notizen zu Kriterien${z.formeln ? `, ${z.formeln} Formeln` : ""}.`,
      "Zeitraum, Bezugsjahr und Zinssatz gelten im WiBe-Kalkulator für das ganze Projekt und wurden in jede Version übernommen."];
    return { S: neu, absaetze, punkte, uiAlt: Math.max(0, daten.alternativen.findIndex((a) => a.name === aktiv.aktAltName)) };
  }

  function exportiereOriginal() {
    const warn = [], p = S.projekt, J = jahre();
    const x = (t) => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const nz = (t) => x(String(t).replace(/\r\n?/g, "\n").trim()).replace(/\n/g, "\r\n");
    const kuerzen = (t, n, was) => {
      t = String(t || "").replace(/\s+/g, " ").trim();
      if (t.length > n) { warn.push(`${was} „${t.slice(0, 40)}…“ auf ${n} Zeichen gekürzt (Grenze des WiBe-Kalkulators).`); t = t.slice(0, n).trim(); }
      return t;
    };
    const eindeutig = (namen, n, was) => {
      const da = new Set();
      return namen.map((nm) => {
        let b = kuerzen(nm || was, n, was), i = 2;
        while (da.has(b)) { const suf = ` ${i++}`; b = b.slice(0, n - suf.length) + suf; }
        da.add(b); return b;
      });
    };
    // Zeitraum und Zinssatz gelten im WiBe-Kalkulator für das ganze Projekt – maßgeblich ist die geöffnete Version.
    S.versionen.forEach((v) => {
      if (v.id !== S.aktiveVersion && RECHENPARAMETER.some((k) => String(v.daten.rechnen[k]) !== String(p[k])))
        warn.push(`„${v.name}“ hat einen anderen Zeitraum, Bezugsjahr oder Zinssatz. Im WiBe-Kalkulator gelten für alle Versionen die Werte der geöffneten Version „${aktVersion().name}“.`);
    });
    const start = p.startdatum && +p.startdatum.slice(0, 4) === +p.startjahr ? p.startdatum : `${p.startjahr}-01-01`;
    const ende = p.enddatum && +p.enddatum.slice(0, 4) === +p.startjahr + +p.jahre ? p.enddatum : `${+p.startjahr + +p.jahre}${start.slice(4)}`;
    let bezeichnung = String(p.bezeichnung || "").replace(/\s+/g, " ").trim(), projNotiz = String(p.notiz || "").trim();
    if (bezeichnung.length > 50) { projNotiz = `Kurzbeschreibung: ${bezeichnung}${projNotiz ? "\n\n" + projNotiz : ""}`; warn.push("Die Kurzbeschreibung ist länger als 50 Zeichen; sie steht vollständig in der Projektnotiz."); }
    const vNamen = eindeutig(S.versionen.map((v) => v.name), 30, "Versionsname");
    const z = [`<?xml version="1.0" encoding="UTF-8"?>`, `<!DOCTYPE Projekt PUBLIC "-//BMI KBSt//DTD WiBe Kalkulator Projektstruktur 1.0//DE" "projektstruktur.dtd">`, ``,
      `<Projekt Name="${x(kuerzen(p.name, 50, "Projektname"))}" Katalog="${x(K.name)}" Bezeichnung="${x(kuerzen(bezeichnung, 50, "Kurzbeschreibung"))}" Anlagedatum="${p.anlagedatum || heute()}" Aenderungsdatum="${heute()}" Startdatum="${start}" Endedatum="${ende}" Basisjahr="${p.basisjahr}" Nutzungsdauer="${p.nutzungsdauer || p.jahre}" Berechnungsjahre="${p.jahre}" Zinssatz="${orgFormat(+p.zinssatz || 0, 3)}" Abzinsung="${p.abzinsung ? 1 : 0}" Projektleiter="${x(kuerzen(p.projektleiter, 30, "Projektleitung"))}" Bearbeiter="${x(kuerzen(p.bearbeiter, 30, "Bearbeitung"))}" AktuelleVersion="${x(vNamen[S.versionen.indexOf(aktVersion())])}">`];
    if (projNotiz) z.push(`  <Notiz>${nz(projNotiz)}</Notiz>`);
    const attribute = [...(p.attribute || []).filter((a) => a.name && a.name.trim()), ...(p.behoerde ? [{ name: ATTR_BEHOERDE, wert: p.behoerde }] : [])];
    attribute.forEach((a) => z.push(`  <Attribut Name="${x(kuerzen(a.name, 40, "Attributname"))}"${a.wert ? ` Wert="${x(kuerzen(a.wert, 255, "Attributwert"))}"` : ""}></Attribut>`));
    let werteStatt = false;
    const kriterien = K.gruppen.flatMap(alleKriterien);
    S.versionen.forEach((v, vi) => mitStand(v, () => {
      const aNamen = eindeutig(S.alternativen.map((a) => a.name), 30, "Name der Alternative");
      const aktAltIdx = v.id === S.aktiveVersion ? Math.min(ui.alt, aNamen.length - 1) : Math.max(0, S.alternativen.findIndex((a) => a.id === v.aktAlt));
      z.push(`  <Version Name="${x(vNamen[vi])}" Nummer="${vi + 1}" Gesperrt="${v.gesperrt ? 1 : 0}" AktuelleAlternative="${x(aNamen[aktAltIdx])}">`);
      if (v.notiz && v.notiz.trim()) z.push(`    <Notiz>${nz(v.notiz)}</Notiz>`);
      if (S.richtwerte.length) werteStatt = true;
      S.alternativen.forEach((a, ai) => {
        z.push(`    <Alternative Name="${x(aNamen[ai])}" Nummer="${ai + 1}" Gesperrt="${a.gesperrt ? 1 : 0}">`);
        const an = [a.beschreibung, a.notiz].map((t) => String(t || "").trim()).filter(Boolean).join("\n\n");
        if (an) z.push(`      <Notiz>${nz(an)}</Notiz>`);
        kriterien.forEach((k) => {
          z.push(`      <Kriterium Bewertungstyp="${k.typ}" Stufe="${k.nr}" Bezeichnung="${x(k.titel)}" Status="${(a.st && a.st[k.nr]) || "OFFEN"}">`);
          const n = notizVon(a, k.nr);
          if (n.trim()) z.push(`        <Notiz>${nz(n)}</Notiz>`);
          if (k.typ === 2) z.push(`        <Bewertung Faktor="${a.p[k.nr] ?? 0}" />`);
          else {
            const e = a.m[k.nr], vz = k.kosten ? -1 : 1;
            if (e && (Object.keys(e.formel?.hw || {}).length || Object.keys(e.formel?.nh || {}).length || e.fort?.hw || e.fort?.nh)) werteStatt = true;
            if (hatRechenblatt(e)) {
              z.push(`        <Rechenblatt>`);
              e.rb.forEach((pos, pi) => {
                z.push(`          <RechenblattZeile Nummer="${pi}" Bezeichnung="${x(pos.bez)}">`);
                J.forEach((j) => {
                  const c = pos.z[j] || { a: 1, hw: 0, nh: 0 };
                  z.push(`            <RechenblattZelle Jahr="${j}" Anzahl="${orgFormat(c.a ?? 1, 4)}" BetragHW="${orgFormat(+c.hw || 0, 2)}" BetragNH="${orgFormat(+c.nh || 0, 2)}" />`);
                });
                z.push(`          </RechenblattZeile>`);
              });
              z.push(`        </Rechenblatt>`);
            }
            J.forEach((j) => z.push(`        <Bewertung Jahr="${j}" BetragHW="${orgFormat(vz * betrag(a, k.nr, "hw", j), 2)}" BetragNH="${orgFormat(vz * betrag(a, k.nr, "nh", j), 2)}" RisikoHW="${orgFormat(risikoJahr(e, "hw", j), 2)}" RisikoNH="${orgFormat(risikoJahr(e, "nh", j), 2)}" FormelHW="" FormelNH="" />`));
          }
          z.push(`      </Kriterium>`);
        });
        z.push(`    </Alternative>`);
      });
      z.push(`  </Version>`);
    }));
    z.push(`</Projekt>`);
    if (werteStatt) warn.push("Formeln, Fortschreibungen und Richtwerte kennt der WiBe-Kalkulator in dieser Form nicht; übertragen werden die berechneten Beträge.");
    herunterladen(new Blob([z.join("\r\n") + "\r\n"], { type: "application/xml" }), dateiname(".xml"));
    zeigeBericht("Export für den WiBe-Kalkulator", [
      `Die Datei <strong>${h(dateiname(".xml"))}</strong> enthält ${S.versionen.length} Version${S.versionen.length === 1 ? "" : "en"} mit allen Alternativen, Beträgen, Risiken, Rechenblättern, Bewertungen, Notizen und Sperren.`,
      `Im WiBe-Kalkulator: <em>Projekt importieren</em> wählen. Dort muss der Katalog „${h(K.name)}“ vorhanden sein${istStandardKatalog() ? "" : " – exportieren Sie ihn auf der Seite „Projekt“ unter „Kriterienkatalog“ und importieren Sie ihn dort zuerst"}; beim Import wird ein eindeutiger Projektname vergeben.`,
    ], warn);
  }

  // ---------- Excel ----------
  function exportiereExcel() {
    const X = window.WibeXlsx, sp = X.spalte;
    const J = jahre(), p = S.projekt;
    const vergeben = new Set(["übersicht", "nutzwerte", "richtwerte", "notizen", "versionsvergleich", "rechenblätter"]);
    const blattname = (n) => {
      let b = n.replace(/[\[\]:*?\/\\]/g, " ").slice(0, 31), i = 2;
      while (vergeben.has(b.toLowerCase())) { const s = ` (${i++})`; b = n.replace(/[\[\]:*?\/\\]/g, " ").slice(0, 31 - s.length) + s; }
      vergeben.add(b.toLowerCase()); return b;
    };
    const ref = (blatt, zelle) => `'${blatt.replace(/'/g, "''")}'!${zelle}`;
    const blaetter = [];
    const kwRefs = [];

    // Richtwerte: je Richtwert eine Zeile für hw und eine für nhw, damit Formeln jahresgenau darauf verweisen
    const rwZeile = new Map();
    const rwBlatt = { name: "Richtwerte", zeilen: [], breiten: [16, 40, 10, 22, ...J.map(() => 14), 60], fixiert: [1, 3] };
    if (S.richtwerte.length) {
      const z = rwBlatt.zeilen;
      z.push([{ v: "Richtwerte", s: "titel" }]);
      z.push(["Ein Betrag gilt ab seinem Jahr, bis ein späteres Jahr einen neuen Betrag hat. In Formeln gilt der Satz des Anteils der jeweiligen Zelle. Änderungen hier wirken auf alle Formeln."]);
      z.push(["Name", "Bezeichnung", "Einheit", "Anteil", ...J, "Quelle"].map((v) => ({ v, s: "kopf" })));
      S.richtwerte.forEach((r) => ["hw", "nh"].forEach((an) => {
        rwZeile.set(r.name.toLowerCase() + "|" + an, z.length + 1);
        z.push([{ v: r.name, s: "fett" }, r.bezeichnung, r.einheit, ANTEIL_NAME[an], ...J.map((j) => { const x = richtwertImJahr(r, j, an); return x ? { v: x.wert, s: "zahl" } : ""; }), r.quelle || ""]);
      }));
    }
    const rwRef = (jahr, an) => (name) => {
      const zeile = rwZeile.get(name.toLowerCase() + "|" + an), ji = J.indexOf(jahr);
      if (!zeile || ji < 0) throw new Error("Richtwert fehlt");
      return ref("Richtwerte", `$${sp(4 + ji)}$${zeile}`);
    };

    // Monetäre Blätter je Alternative
    S.alternativen.forEach((alt) => {
      const name = blattname("Monetär " + alt.name);
      const z = [];
      const c0 = 4, cR = c0 + J.length, cSum = cR + 1, cBw = cR + 2, cBwR = cR + 3;
      const jSp = (i) => sp(c0 + i);
      z.push([{ v: "Monetäre Bewertung – " + alt.name + (istGesperrt(alt) ? " (gesperrt)" : ""), s: "titel" }]);
      z.push(["Kalkulationszinssatz", { v: zins(), s: "prozent" }, "", "Abzinsung: " + (p.abzinsung ? "ja" : "nein")]);
      z.push(["Bezugsjahr", +p.basisjahr || jetzt]);
      z.push([]);
      z.push(["Nr.", "Kriterium", "Art", "Anteil", ...J.map((j) => ({ v: j, s: "kopf" })), "Risiko", "Summe nominal", "Barwert", "Barwert risikoangepasst"].map((v) => (typeof v === "object" ? v : { v, s: "kopf" })));
      const kopfZeile = z.length; // 1-basiert
      z.push(["", "Abzinsungsfaktor", "", "", ...J.map((j, i) => (p.abzinsung ? { f: `1/(1+$B$2)^(${jSp(i)}$${kopfZeile}-$B$3)`, v: abzinsfaktor(j), s: "faktor" } : { v: 1, s: "faktor" }))]);
      const faktorZeile = z.length;
      const ersteDaten = z.length + 1;
      const gruppeSchreiben = (g, tiefe) => {
        z.push([{ v: g.nr, s: "fett" }, { v: g.titel, s: "fett" }]);
        g.kinder.forEach((c) => {
          if (c.art === "gruppe") return gruppeSchreiben(c, tiefe + 1);
          ["hw", "nh"].forEach((an) => {
            const r = z.length + 1;
            const e = alt.m[c.nr];
            const risiko = ((e && e[an === "hw" ? "rhw" : "rnh"]) || 0) / 100;
            const roh = barwertRoh(alt, c.nr, an);
            const vz = c.kosten ? "-" : "";
            z.push([
              c.nr, c.titel, c.kosten ? "Kosten" : "Nutzen", an === "hw" ? "haushaltswirksam" : "nicht haushaltswirksam",
              ...J.map((j, ji) => {
                const v = betrag(alt, c.nr, an, j);
                const fo = fortRegel(e, an);
                if (fo && j > fo.ab && j <= fo.bis && ji > 0) {
                  const sf = e.formel[an][fo.ab];
                  if (sf && namenInFormel(sf).length) {
                    if (istGesperrt(alt)) return { v, s: "eur" };   // eingefroren: Richtwert-Änderungen sollen den Stand nicht verschieben
                    try { return { f: `(${formelExcel(sf, rwRef(j, an))})*(1+${fo.p / 100})^${j - fo.ab}`, v, s: "eur" }; } catch (err) { /* unten als Kette */ }
                  }
                  return { f: `${jSp(ji - 1)}${r}*(1+${fo.p / 100})`, v, s: "eur" };
                }
                const fx = e && e.formel && e.formel[an][j];
                if (fx && !(istGesperrt(alt) && namenInFormel(fx).length)) { try { return { f: formelExcel(fx, rwRef(j, an)), v, s: "eur" }; } catch (err) { /* als Wert exportieren */ } }
                return { v, s: "eur" };
              }),
              hatRisikoJeJahr(e, an) ? "je Jahr" : { v: risiko, s: "prozent" },
              { f: `SUM(${jSp(0)}${r}:${jSp(J.length - 1)}${r})`, v: nominal(alt, c.nr, an), s: "eur" },
              { f: `${vz}SUMPRODUCT(${jSp(0)}${r}:${jSp(J.length - 1)}${r},${jSp(0)}$${faktorZeile}:${jSp(J.length - 1)}$${faktorZeile})`, v: barwert(alt, c, an), s: "eur" },
              hatRisikoJeJahr(e, an) ? { v: barwertRisiko(alt, c, an), s: "eur" } : { f: `${sp(cBw)}${r}*(1${c.kosten ? "+" : "-"}${sp(cR)}${r})`, v: barwertRisiko(alt, c, an), s: "eur" },
            ]);
          });
        });
      };
      MONETAER_GRUPPEN.forEach((g) => gruppeSchreiben(g, 0));
      const letzteDaten = z.length;
      const k = kennzahlen(alt);
      const bwSp = `${sp(cBw)}${ersteDaten}:${sp(cBw)}${letzteDaten}`, anSp = `$D$${ersteDaten}:$D$${letzteDaten}`;
      z.push([]);
      const zKW = z.length + 1;
      const leer = Array(cBw - 1).fill("");
      z.push(["", { v: K.kennwerte.TeilkapitalwertbezeichnungHW + " (" + K.kennwerte.TeilkapitalwertnameHW + ")", s: "fett" }, ...leer.slice(2), "", { f: `SUMIF(${anSp},"haushaltswirksam",${bwSp})`, v: k.kwH, s: "eurFett" }]);
      z.push(["", { v: K.kennwerte.TeilkapitalwertbezeichnungNH + " (" + K.kennwerte.TeilkapitalwertnameNH + ")", s: "fett" }, ...leer.slice(2), "", { f: `SUMIF(${anSp},"nicht haushaltswirksam",${bwSp})`, v: k.kwNH, s: "eurFett" }]);
      z.push(["", { v: K.kennwerte.Kapitalwertbezeichnung + " (" + K.kennwerte.Kapitalwertname + ")", s: "fett" }, ...leer.slice(2), "", { f: `${sp(cBw)}${zKW}+${sp(cBw)}${zKW + 1}`, v: k.kw, s: "eurFett" }]);
      z.push(["", { v: "Risikoangepasster Kapitalwert (" + K.kennwerte.Risikowertname + ")", s: "fett" }, ...leer.slice(2), "", "", { f: `SUM(${sp(cBwR)}${ersteDaten}:${sp(cBwR)}${letzteDaten})`, v: k.kwR, s: "eurFett" }]);
      kwRefs.push({
        hw: ref(name, `$${sp(cBw)}$${zKW}`), nh: ref(name, `$${sp(cBw)}$${zKW + 1}`),
        kw: ref(name, `$${sp(cBw)}$${zKW + 2}`), r: ref(name, `$${sp(cBwR)}$${zKW + 3}`), k,
      });
      blaetter.push({ name, zeilen: z, breiten: [8, 52, 9, 22, ...J.map(() => 14), 9, 16, 16, 20], fixiert: [2, kopfZeile] });
    });

    // Nutzwerte
    const nz = [];
    nz.push([{ v: "Nutzwertbewertung (qualitativ)", s: "titel" }]);
    nz.push([]);
    nz.push(["Nr.", "Kennwert", "Kriterium", "Gewicht", ...S.alternativen.flatMap((a) => [a.name + " – Punkte", a.name + " – gewichtet"])].map((v) => ({ v, s: "kopf" })));
    const nErste = nz.length + 1;
    QUALITATIV.forEach((g) => alleKriterien(g).forEach((k) => {
      const r = nz.length + 1;
      nz.push([k.nr, g.kennwert, k.titel, k.gewicht, ...S.alternativen.flatMap((a, ai) => {
        const v = a.p[k.nr];
        const pc = sp(4 + ai * 2);
        return [v === undefined || v === null ? "" : v, { f: `$D${r}*${pc}${r}`, v: k.gewicht * (v || 0) }];
      })]);
    }));
    const nLetzte = nz.length;
    nz.push([]);
    const qRefs = {};
    QUALITATIV.forEach((g) => {
      const r = nz.length + 1;
      nz.push(["", { v: g.kennwert, s: "fett" }, { v: `${g.titel} (max. ${alleKriterien(g).reduce((x, k) => x + k.gewicht * 10, 0)})`, s: "fett" }, "", ...S.alternativen.flatMap((a, ai) => {
        const wc = sp(5 + ai * 2);
        return ["", { f: `SUMIF($B$${nErste}:$B$${nLetzte},"${g.kennwert}",${wc}${nErste}:${wc}${nLetzte})`, v: punkte(a, g).wert, s: "fett" }];
      })]);
      qRefs[g.kennwert] = (ai) => ref("Nutzwerte", `$${sp(5 + ai * 2)}$${r}`);
    });

    // Übersicht
    const u = [];
    u.push([{ v: "Wirtschaftlichkeitsbetrachtung: " + (p.name || ""), s: "titel" }]);
    u.push([]);
    [["Behörde / OE", p.behoerde], ["Projektleitung", p.projektleiter], ["Bearbeitung", p.bearbeiter], ["Kurzbeschreibung", p.bezeichnung], ...(p.notiz && p.notiz.trim() ? [["Notiz zum Projekt", { v: p.notiz, s: "wrap" }]] : []),
      ["Kriterienkatalog", K.name], ["Version", `${aktVersion().name} (angelegt ${datum(aktVersion().erstellt)}${versionGesperrt() ? ", gesperrt" : ""})`], ["Betrachtungszeitraum", `${J[0]}–${J.at(-1)}`], ["Bezugsjahr", +p.basisjahr || jetzt],
      ["Kalkulationszinssatz", { v: zins(), s: "prozent" }], ["Abzinsung", p.abzinsung ? "ja" : "nein"],
      ["Erstellt am", new Date().toLocaleDateString("de-DE")], ["Erstellt mit", "WiBe-App " + window.WIBE_VERSION]].forEach(([a, b]) => u.push([{ v: a, s: "fett" }, b]));
    (p.attribute || []).filter((a) => a.name && a.wert).forEach((a) => u.push([{ v: a.name, s: "fett" }, a.wert]));
    u.push([]);
    u.push(["Kennwert", ...S.alternativen.map((a) => a.name)].map((v) => ({ v, s: "kopf" })));
    u.push(["Status", ...S.alternativen.map((a) => (istGesperrt(a) ? "gesperrt" : "bearbeitbar"))]);
    const kw = K.kennwerte;
    u.push([kw.Kapitalwertbezeichnung + " (" + kw.Kapitalwertname + ")", ...kwRefs.map((x) => ({ f: x.kw, v: x.k.kw, s: "eur" }))]);
    u.push([kw.TeilkapitalwertbezeichnungHW + " (" + kw.TeilkapitalwertnameHW + ")", ...kwRefs.map((x) => ({ f: x.hw, v: x.k.kwH, s: "eur" }))]);
    u.push([kw.TeilkapitalwertbezeichnungNH + " (" + kw.TeilkapitalwertnameNH + ")", ...kwRefs.map((x) => ({ f: x.nh, v: x.k.kwNH, s: "eur" }))]);
    u.push(["Risikoangepasster Kapitalwert (" + kw.Risikowertname + ")", ...kwRefs.map((x) => ({ f: x.r, v: x.k.kwR, s: "eur" }))]);
    QUALITATIV.forEach((g) => u.push([g.titel + " (" + g.kennwert + ")", ...S.alternativen.map((a, ai) => ({ f: qRefs[g.kennwert](ai), v: punkte(a, g).wert }))]));
    u.push(["Amortisation (Jahr)", ...kwRefs.map((x) => x.k.amortisation || "–")]);
    u.push([]);
    u.push([{ v: "Jahresübersicht (haushaltswirksam und nicht haushaltswirksam)", s: "fett" }]);
    S.alternativen.forEach((a, ai) => {
      u.push([]);
      u.push([{ v: a.name, s: "fett" }]);
      u.push(["Jahr", "Kosten", "Nutzen", "Saldo", "Abzinsungsfaktor", "Barwert", "kumuliert"].map((v) => ({ v, s: "kopf" })));
      kwRefs[ai].k.reihe.forEach((r) => u.push([r.jahr, { v: r.kosten, s: "eur" }, { v: r.nutzen, s: "eur" }, { v: r.saldo, s: "eur" }, { v: r.faktor, s: "faktor" }, { v: r.bw, s: "eur" }, { v: r.kum, s: "eur" }]));
    });

    blaetter.unshift({ name: "Übersicht", zeilen: u, breiten: [52, ...S.alternativen.map(() => 22), 22, 22, 22, 22] });
    if (S.richtwerte.length) blaetter.splice(1, 0, rwBlatt);
    // Rechenblätter
    const rbz = [[{ v: "Rechenblätter", s: "titel" }], [], ["Alternative", "Nr.", "Kriterium", "Position", "Größe", ...J].map((v) => ({ v, s: "kopf" }))];
    S.alternativen.forEach((a) => MONETAER.forEach((k) => {
      const e = a.m[k.nr];
      if (!hatRechenblatt(e)) return;
      e.rb.forEach((pos) => [["a", "Anzahl"], ["hw", "Betrag hw"], ["nh", "Betrag nhw"]].forEach(([f, label]) => rbz.push([a.name, k.nr, k.titel, pos.bez, label,
        ...J.map((j) => { const c = pos.z[j]; return f === "a" ? (c ? c.a ?? 1 : 1) : { v: c ? +c[f] || 0 : 0, s: "eur" }; })])));
      const sm = rechenblattSummen(e.rb);
      ["hw", "nh"].forEach((an) => rbz.push([a.name, k.nr, k.titel, { v: "Summe", s: "fett" }, an === "hw" ? "haushaltswirksam" : "nicht haushaltswirksam",
        ...J.map((j) => ({ v: sm[an][j] || 0, s: "eurFett" }))]));
    }));
    if (rbz.length > 3) blaetter.push({ name: "Rechenblätter", zeilen: rbz, breiten: [22, 9, 40, 24, 22, ...J.map(() => 14)], fixiert: [3, 3] });
    // Notizen
    const { posten } = notizenUebersicht();
    if (posten.length) {
      const nt = [[{ v: "Notizen", s: "titel" }], [], ["Bereich", "Alternative", "Nr.", "Gegenstand", "Notiz"].map((v) => ({ v, s: "kopf" }))];
      posten.forEach((x) => nt.push([x.art, x.alt || (x.art === "Alternative" ? x.titel : ""), x.nr || "", x.art === "Kriterium" ? x.titel.replace(/^\S+\s*/, "") : x.titel, { v: x.text, s: "wrap" }]));
      blaetter.push({ name: "Notizen", zeilen: nt, breiten: [13, 24, 10, 46, 110], fixiert: [1, 3] });
    }
    // Versionsvergleich
    if (S.versionen.length > 1) {
      const { spalten, alternativen } = versionsDaten();
      const vz = [[{ v: "Versionsvergleich", s: "titel" }], [], ["Alternative", "Kennwert", ...spalten.map((s) => s.v.name)].map((v) => ({ v, s: "kopf" }))];
      vz.push(["", "Zeitraum", ...spalten.map((s) => `${s.jahre[0]}–${s.jahre.at(-1)}`)]);
      vz.push(["", "Zinssatz", ...spalten.map((s) => ({ v: s.zins / 100, s: "prozent" }))]);
      [...alternativen].forEach(([id, name]) => vergleichsZeilen().forEach(([label, f, geld]) => vz.push([name, label(), ...spalten.map((s) => {
        const x = s.alts.get(id);
        return x ? { v: f(x.k), s: geld ? "eur" : "std" } : "–";
      })])));
      blaetter.push({ name: "Versionsvergleich", zeilen: vz, breiten: [28, 34, ...spalten.map(() => 18)], fixiert: [2, 3] });
    }
    blaetter.push({ name: "Nutzwerte", zeilen: nz, breiten: [8, 10, 60, 9, ...S.alternativen.flatMap(() => [14, 14])], fixiert: [3, 3] });
    herunterladen(X.erzeugeXlsx(blaetter), dateiname((S.versionen.length > 1 ? "_" + aktVersion().name.replace(/[^\wäöüÄÖÜß\-]+/g, "_") : "") + ".xlsx"));
  }

  // ---------- Kriterienkatalog: prüfen, Austausch (XML nach katalogstruktur.dtd), wechseln, bearbeiten ----------
  const KENNWERT_FELDER = [
    ["Kapitalwertname", "Kapitalwert – Kurzname"], ["Kapitalwertbezeichnung", "Kapitalwert – Bezeichnung"],
    ["TeilkapitalwertnameHW", "Teilkapitalwert hw – Kurzname"], ["TeilkapitalwertbezeichnungHW", "Teilkapitalwert hw – Bezeichnung"],
    ["TeilkapitalwertnameNH", "Teilkapitalwert nhw – Kurzname"], ["TeilkapitalwertbezeichnungNH", "Teilkapitalwert nhw – Bezeichnung"],
    ["Risikowertname", "Risikowert – Kurzname"], ["Risikowertbezeichnung", "Risikowert – Bezeichnung"],
  ];
  function katalogPruefen(kat) {
    if (!kat || typeof kat !== "object" || !Array.isArray(kat.gruppen) || !kat.gruppen.length) throw new Error("Der Kriterienkatalog enthält keine Gruppen.");
    if (!String(kat.name || "").trim()) throw new Error("Der Kriterienkatalog hat keinen Namen.");
    kat.kennwerte = { ...KATALOG_STANDARD.kennwerte, ...(kat.kennwerte || {}) };
    const knoten = (n, typ) => {
      n.typ = typ; n.titel = String(n.titel || ""); n.info = String(n.info || "");
      if (n.art === "gruppe") { n.kinder = Array.isArray(n.kinder) ? n.kinder : []; n.kinder.forEach((c) => knoten(c, typ)); }
      else if (typ === 2) { n.gewicht = Math.max(0, +n.gewicht || 0); n.optionen = n.optionen && typeof n.optionen === "object" ? n.optionen : {}; }
      else n.kosten = !!n.kosten;
    };
    kat.gruppen.forEach((g) => {
      if (g.art !== "gruppe") throw new Error("Auf der obersten Ebene des Katalogs stehen nur Gruppen.");
      knoten(g, g.typ === 2 ? 2 : 1);
      if (g.typ === 2 && !g.kennwert) g.kennwert = "Nutzwert " + g.nr;
    });
    return kat;
  }

  function katalogAusXml(text) {
    const doc = new DOMParser().parseFromString(text, "application/xml");
    if (doc.querySelector("parsererror")) throw new Error("Die XML-Datei ist nicht lesbar.");
    const r = doc.documentElement;
    if (r.nodeName !== "Katalog") throw new Error("Die Datei enthält keinen Kriterienkatalog (XML des WiBe-Kalkulators).");
    const at = (el, n) => el.getAttribute(n) || "";
    const text1 = (el) => { const i = [...el.children].find((c) => c.nodeName === "Information"); return i ? i.textContent.replace(/\r\n?/g, "\n").trim() : ""; };
    const knoten = (el, pfad, typ) => {
      const nr = pfad.join("."), titel = at(el, "Bezeichnung");
      if (el.nodeName === "Gruppe") {
        const g = { nr, art: "gruppe", titel, typ, info: text1(el) };
        if (el.hasAttribute("Kennwertname")) { g.kennwert = at(el, "Kennwertname"); g.kennwertTitel = at(el, "Kennwertbezeichnung"); }
        g.kinder = [...el.children].filter((c) => c.nodeName === "Gruppe" || c.nodeName === "Kriterium")
          .map((c, i) => knoten(c, [...pfad, at(c, "Position") || String(i + 1)], typ));
        return g;
      }
      const k = { nr, art: "kriterium", titel, typ, info: text1(el) };
      if (typ === 1) k.kosten = at(el, "Kostenkriterium") === "1";
      else {
        k.gewicht = +at(el, "Gewicht") || 0; k.optionen = {};
        [...el.children].filter((c) => c.nodeName === "Optionstext" && at(c, "Bezeichnung")).forEach((o) => { k.optionen[at(o, "Faktor")] = at(o, "Bezeichnung"); });
      }
      return k;
    };
    const kennwerte = {};
    KENNWERT_FELDER.forEach(([f]) => { if (r.hasAttribute(f)) kennwerte[f] = at(r, f); });
    return katalogPruefen({
      name: at(r, "Name"), titel: at(r, "Titel"), autor: at(r, "Autor"), kommentar: at(r, "Kommentar").replace(/\r\n?/g, "\n"), kennwerte,
      gruppen: [...r.children].filter((c) => c.nodeName === "Gruppe").map((g, i) => knoten(g, [at(g, "Position") || String(i + 1)], at(g, "Bewertungstyp") === "2" ? 2 : 1)),
    });
  }

  function katalogNachXml(kat) {
    const att = (t) => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/\r?\n/g, "&#xD;&#xA;");
    const inh = (t) => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\r?\n/g, "&#xD;\r\n");
    const z = ['<?xml version="1.0" encoding="UTF-8"?>', '<!DOCTYPE Katalog PUBLIC "-//BMI KBSt//DTD WiBe Kalkulator Katalogstruktur 1.0//DE" "katalogstruktur.dtd">', ""];
    const kw = KENNWERT_FELDER.map(([f]) => ` ${f}="${att(kat.kennwerte[f])}"`).join("");
    z.push(`<Katalog Name="${att(kat.name)}" Titel="${att(kat.titel || kat.name)}"${kat.autor ? ` Autor="${att(kat.autor)}"` : ""}${kat.kommentar ? ` Kommentar="${att(kat.kommentar)}"` : ""}${kw}>`);
    const knoten = (n, tiefe) => {
      const e = "  ".repeat(tiefe), pos = n.nr.split(".").pop();
      const info = n.info ? `${e}  <Information>${inh(n.info)}</Information>` : null;
      if (n.art === "gruppe") {
        z.push(`${e}<Gruppe Bewertungstyp="${n.typ}" Position="${pos}" Bezeichnung="${att(n.titel)}"${n.kennwert ? ` Kennwertname="${att(n.kennwert)}" Kennwertbezeichnung="${att(n.kennwertTitel || n.titel)}"` : ""}>`);
        if (info) z.push(info);
        n.kinder.forEach((c) => knoten(c, tiefe + 1));
        z.push(`${e}</Gruppe>`);
        return;
      }
      const opt = n.typ === 2 ? Array.from({ length: 11 }, (_, f) => `${e}  <Optionstext Faktor="${f}"${n.optionen[f] ? ` Bezeichnung="${att(n.optionen[f])}"` : ""} />`) : [];
      const attr = n.typ === 1 ? ` Kostenkriterium="${n.kosten ? 1 : 0}"` : ` Gewicht="${n.gewicht}"`;
      if (!info && !opt.length) { z.push(`${e}<Kriterium Bewertungstyp="${n.typ}" Position="${pos}" Bezeichnung="${att(n.titel)}"${attr} />`); return; }
      z.push(`${e}<Kriterium Bewertungstyp="${n.typ}" Position="${pos}" Bezeichnung="${att(n.titel)}"${attr}>`);
      if (info) z.push(info);
      z.push(...opt, `${e}</Kriterium>`);
    };
    kat.gruppen.forEach((g) => knoten(g, 1));
    z.push("</Katalog>", "");
    return z.join("\r\n");
  }
  function katalogExportieren() {
    const name = K.name.replace(/[^\wäöüÄÖÜß\-. ]+/g, "_").trim() || "Katalog";
    herunterladen(new Blob([katalogNachXml(K)], { type: "application/xml" }), name + ".xml");
  }

  // Alle Stände (aktive Version und gespeicherte Versionen) mit ihren Alternativen.
  const alleStaende = () => [{ v: aktVersion(), alts: S.alternativen }, ...S.versionen.filter((v) => v.daten).map((v) => ({ v, alts: v.daten.alternativen }))];
  const gesperrteDaten = () => alleStaende().some(({ v, alts }) => v.gesperrt || alts.some((a) => a.gesperrt));
  // Schlüsselt Eingaben (Beträge, Punkte, Notizen, Status) von alten auf neue Kriteriennummern um; was keine Zuordnung hat, entfällt.
  function datenUmschluesseln(zuordnung, nurZaehlen) {
    const verloren = new Set(), gesperrt = [];
    const hatDaten = (f, x) => (f === "m" ? !!x && (["hw", "nh"].some((a) => Object.values(x[a] || {}).some((v) => +v)) || hatRechenblatt(x))
      : f === "p" ? x !== undefined && x !== null : f === "n" ? !!String(x || "").trim() : false);
    alleStaende().forEach(({ v, alts }) => alts.forEach((a) => {
      ["m", "p", "n", "st"].forEach((f) => {
        if (!a[f]) return;
        const neu = {};
        Object.keys(a[f]).forEach((nr) => {
          const ziel = zuordnung.get(nr);
          if (ziel) neu[ziel] = a[f][nr];
          else if (hatDaten(f, a[f][nr])) {
            verloren.add(nr);
            if (v.gesperrt || a.gesperrt) gesperrt.push(`${nr}: Eingaben in „${a.name}“ (${v.name}, gesperrt)`);
          }
        });
        if (!nurZaehlen) a[f] = neu;
      });
    }));
    return { verloren: [...verloren], gesperrt: [...new Set(gesperrt)] };
  }

  function katalogWechseln(neu) {
    if (neu.name === K.name && JSON.stringify(neu) === JSON.stringify(K)) return hinweis("Dieser Katalog wird bereits verwendet.");
    if (gesperrteDaten()) return zeigeBericht("Katalog lässt sich nicht austauschen", ["Solange gesperrte Versionen oder Alternativen bestehen, bleibt der Katalog, damit sich gesperrte Ergebnisse nicht verschieben. Entsperren Sie sie zuerst oder beginnen Sie ein neues Projekt mit diesem Katalog."], []);
    const ziel = new Map(neu.gruppen.flatMap(alleKriterien).map((k) => [k.nr, k]));
    const zuordnung = new Map();
    K.gruppen.flatMap(alleKriterien).forEach((k) => { const z = ziel.get(k.nr); if (z && z.typ === k.typ) zuordnung.set(k.nr, k.nr); });
    const r = datenUmschluesseln(zuordnung, true);
    const text = `Katalog „${neu.name}“ für dieses Projekt verwenden?\n\nEingaben werden nach der Kriteriennummer übernommen – bitte prüfen, ob die Kriterien inhaltlich zueinander passen.`
      + (r.verloren.length ? `\n\nEingaben zu ${r.verloren.length} Kriterien, die es dort nicht gibt, gehen verloren (${r.verloren.slice(0, 6).join(", ")}${r.verloren.length > 6 ? " …" : ""}).` : "");
    if (!confirm(text)) return;
    datenUmschluesseln(zuordnung, false);
    S.katalog = neu === KATALOG_STANDARD ? neu.name : neu;
    katalogAnwenden(neu); neuBerechnen(); speichern(); neuZeichnen();
    hinweis(`Katalog „${neu.name}“ wird verwendet.`);
  }

  // Projekt-XML, dessen Katalog fehlt: Katalogdatei nachfordern.
  let katalogAusstehend = null;
  function katalogNachfragen(text, name) {
    let dlg = $("#berichtdialog"); if (dlg) dlg.remove();
    dlg = document.createElement("dialog"); dlg.id = "berichtdialog";
    dlg.innerHTML = `<form class="dialog" method="dialog"><h2>Katalog wird gebraucht</h2>
      <p>Das Projekt beruht auf dem Kriterienkatalog <strong>„${h(name)}“</strong>, der hier nicht eingebaut ist.</p>
      <p>Wählen Sie die passende Katalogdatei (XML aus dem WiBe-Kalkulator, z. B. aus dessen Ordner mit den Kriterienkatalogen). Danach wird das Projekt übernommen.</p>
      <div class="dialog-knoepfe"><span class="platz"></span><button class="btn" value="abbrechen">Abbrechen</button><button class="btn primaer" type="button" data-katdatei>Katalogdatei wählen …</button></div></form>`;
    document.body.appendChild(dlg);
    $("[data-katdatei]", dlg).addEventListener("click", () => { katalogAusstehend = { text, name }; dlg.close(); $("#katalogwahl").click(); });
    dlg.addEventListener("close", () => dlg.remove());
    dlg.showModal();
  }
  function projektXmlUebernehmen(text, kat) {
    const r = importiereOriginal(text, kat);
    S = pruefen(r.S);
    neuBerechnen();
    ui.alt = r.uiAlt; ui.kat = null; speichern(); geheZu("ergebnis");
    zeigeBericht("Aus dem WiBe-Kalkulator übernommen", r.absaetze, r.punkte);
  }
  $("#katalogwahl").addEventListener("change", async (ev) => {
    const f = ev.target.files[0];
    ev.target.value = "";
    const ausstehend = katalogAusstehend; katalogAusstehend = null;
    if (!f) return;
    try {
      const text = await f.text();
      let kat = /^﻿?\s*</.test(text) ? katalogAusXml(text) : katalogPruefen(JSON.parse(text));
      if (kat.name === KATALOG_STANDARD.name) kat = KATALOG_STANDARD;
      if (ausstehend) {
        if (kat.name !== ausstehend.name) throw new Error(`Die Datei enthält den Katalog „${kat.name}“, das Projekt braucht „${ausstehend.name}“.`);
        return projektXmlUebernehmen(ausstehend.text, kat);
      }
      katalogWechseln(kat);
    } catch (e) { alert("Der Katalog konnte nicht geladen werden: " + e.message); }
  });

  function katalogKarte() {
    const n = K.gruppen.flatMap(alleKriterien).length;
    return `<section class="karte"><h2>Kriterienkatalog</h2>
      <p class="kat-name"><strong>${h(K.name)}</strong> <span class="kat-art ${istStandardKatalog() ? "" : "eigen"}">${istStandardKatalog() ? "Standardkatalog" : "eigener Katalog"}</span></p>
      <p class="untertitel">${K.gruppen.length} Hauptgruppen (${MONETAER_GRUPPEN.length} monetär, ${QUALITATIV.length} Nutzwert${QUALITATIV.length ? ": " + QUALITATIV.map((g) => h(g.kennwert)).join(", ") : ""}) mit ${n} Kriterien.
        Mit einem eigenen Katalog passen Sie Kriterien, Gewichte und Erläuterungen an andere Anwendungsfälle an. Der Katalog wird mit dem Projekt gespeichert.</p>
      <div class="knopfgruppe"><button class="btn" data-aktion="kat-bearbeiten">Katalog bearbeiten</button>
        <button class="btn" data-aktion="kat-laden" title="Katalog-XML des WiBe-Kalkulators (z. B. 4.1 oder Migration) oder ein mit dieser App exportierter Katalog">Katalog laden …</button>
        <button class="btn" data-aktion="kat-export" title="Im Format des WiBe-Kalkulators – dort über Katalog importieren einlesbar">Als XML exportieren</button>
        ${istStandardKatalog() ? "" : `<button class="btn" data-aktion="kat-standard">Standardkatalog 5.0 verwenden</button>`}</div></section>`;
  }

  // ---- Editor: arbeitet auf einer Kopie (ui.kat.kat); jeder Knoten trägt eine interne Kennung (_id),
  // jedes vorhandene Kriterium zusätzlich seine bisherige Nummer (_alt), damit Eingaben beim Umnummerieren mitwandern.
  function katalogNummerieren(kat) {
    const walk = (liste, pfad) => liste.forEach((n, i) => { n.nr = [...pfad, i + 1].join("."); if (n.kinder) walk(n.kinder, [...pfad, i + 1]); });
    walk(kat.gruppen, []);
  }
  const katalogBereinigt = (kat) => JSON.parse(JSON.stringify(kat, (key, v) => (key === "_id" || key === "_alt" ? undefined : v)));
  function katalogEditorOeffnen() {
    const kat = klon(K);
    const walk = (n) => { n._id = neueId(); if (n.art === "kriterium") n._alt = n.nr; (n.kinder || []).forEach(walk); };
    kat.gruppen.forEach(walk);
    ui.kat = { kat, offen: new Set(), geaendert: false, fokus: null };
    geheZu("katalog");
  }
  function editorKnoten(id) {
    let t = null;
    const walk = (liste, top) => liste.forEach((n) => { if (t) return; if (n._id === id) t = { n, liste, top: top || n }; else if (n.kinder) walk(n.kinder, top || n); });
    walk(ui.kat.kat.gruppen, null);
    return t;
  }
  const neuesKriterium = (typ) => ({ _id: neueId(), art: "kriterium", titel: "", typ, info: "", ...(typ === 1 ? { kosten: true } : { gewicht: 0, optionen: {} }) });
  const gewichtSumme = (g) => alleKriterien(g).reduce((s, k) => s + (+k.gewicht || 0), 0);
  const kurzVorschlag = (g) => (KURZTITEL[g.titel] || [g.titel || "Kurzname"])[0];

  function katalogFehler(kat) {
    const fehler = [], warn = [];
    if (!String(kat.name || "").trim()) fehler.push("Der Katalog braucht einen Namen.");
    if (!kat.gruppen.length) fehler.push("Der Katalog braucht mindestens eine Hauptgruppe.");
    const kennwerte = new Set();
    const pruefe = (n) => {
      if (!n.titel.trim()) fehler.push(`${n.nr}: Die Bezeichnung fehlt.`);
      if (n.art === "gruppe") { if (!n.kinder.length) fehler.push(`${n.nr} ${n.titel || ""}: Die Gruppe enthält noch keine Kriterien.`); n.kinder.forEach(pruefe); }
      else if (n.typ === 2 && !(Number.isInteger(n.gewicht) && n.gewicht >= 0)) fehler.push(`${n.nr}: Das Gewicht muss eine ganze Zahl ab 0 sein.`);
    };
    kat.gruppen.forEach((g) => {
      pruefe(g);
      if (g.typ !== 2) return;
      const kw = String(g.kennwert || "").trim();
      if (!kw) fehler.push(`${g.nr}: Der Kennwert fehlt (z. B. „WiBe Q“).`);
      else if (kennwerte.has(kw)) fehler.push(`Der Kennwert „${kw}“ ist mehrfach vergeben.`);
      kennwerte.add(kw);
      const s = gewichtSumme(g);
      if (s !== 100 && g.kinder.length) warn.push(`${g.nr} ${g.titel}: Die Gewichte ergeben ${s} statt 100 – höchstens ${s * 10} statt 1000 Punkte.`);
    });
    if (kat.gruppen.length && !kat.gruppen.some((g) => g.typ === 1)) warn.push("Ohne monetäre Gruppe gibt es keinen Kapitalwert.");
    if (String(kat.name).trim() === KATALOG_STANDARD.name && JSON.stringify(katalogBereinigt(kat)) !== JSON.stringify(KATALOG_STANDARD))
      fehler.push(`Ein geänderter Katalog braucht einen eigenen Namen – „${KATALOG_STANDARD.name}“ steht für den unveränderten Standardkatalog.`);
    return { fehler, warn };
  }
  function katStatusHtml() {
    const { fehler, warn } = katalogFehler(ui.kat.kat);
    if (!fehler.length && !warn.length) return `<span class="kat-ok">✓ Katalog vollständig</span>`;
    return `${fehler.length ? `<details class="kat-meldungen fehler"><summary>${fehler.length} offene${fehler.length === 1 ? "r Punkt" : " Punkte"}</summary><ul>${fehler.map((t) => `<li>${h(t)}</li>`).join("")}</ul></details>` : ""}
      ${warn.length ? `<details class="kat-meldungen warn"><summary>${warn.length} Hinweis${warn.length === 1 ? "" : "e"}</summary><ul>${warn.map((t) => `<li>${h(t)}</li>`).join("")}</ul></details>` : ""}`;
  }
  function katStatusAktualisieren() {
    const st = $("[data-katstatus]");
    if (st) st.innerHTML = katStatusHtml();
    $$("[data-katsumme]").forEach((el) => {
      const t = editorKnoten(el.dataset.katsumme); if (!t) return;
      const s = gewichtSumme(t.n);
      el.textContent = `Summe der Gewichte: ${s}${s === 100 ? " ✓" : " – üblich sind 100"} · höchstens ${s * 10} Punkte`;
      el.classList.toggle("warn", s !== 100);
    });
  }

  function seiteKatalog() {
    const kat = ui.kat.kat, offen = ui.kat.offen;
    katalogNummerieren(kat);
    const pfeile = (n, liste) => {
      const i = liste.indexOf(n);
      return `<span class="kat-pfeile"><button class="btn klein" data-kat="hoch" data-kid="${n._id}" ${i === 0 ? "disabled" : ""} aria-label="${h(n.nr)} nach oben" title="Nach oben">↑</button><button class="btn klein" data-kat="runter" data-kid="${n._id}" ${i === liste.length - 1 ? "disabled" : ""} aria-label="${h(n.nr)} nach unten" title="Nach unten">↓</button><button class="btn klein gefahr" data-kat="loeschen" data-kid="${n._id}" aria-label="${h(n.nr)} löschen" title="Löschen">🗑</button></span>`;
    };
    const infoKnopf = (n, text) => `<button class="btn klein ${offen.has(n._id) ? "aktiv" : ""} ${n.info ? "hat" : ""}" data-kat="details" data-kid="${n._id}" aria-expanded="${offen.has(n._id)}">${text}</button>`;
    const infoFeld = (n) => `<label class="feld kat-info"><span>Erläuterung${n.art === "kriterium" ? " (erscheint bei i)" : ""}</span><textarea rows="4" data-kid="${n._id}" data-katfeld="info">${h(n.info)}</textarea></label>`;
    const stufen = (n) => `<div class="kat-stufen"><p class="kat-stufen-kopf">Beschreibung der Punktstufen – leere Stufen gelten als Zwischenstufen</p>${Array.from({ length: 11 }, (_, p) =>
      `<label><span>${p}</span><input data-kid="${n._id}" data-katfeld="opt" data-opt="${p}" value="${h(n.optionen[p] || "")}" aria-label="${h(n.nr)}: Beschreibung für ${p} Punkte"></label>`).join("")}</div>`;
    const neuKnoepfe = (g) => `<div class="kat-neu"><button class="btn klein" data-kat="neu-kriterium" data-kid="${g._id}">+ Kriterium</button><button class="btn klein" data-kat="neu-gruppe" data-kid="${g._id}">+ Untergruppe</button></div>`;
    const knoten = (n, liste, tiefe) => {
      if (n.art === "gruppe") {
        return `<div class="kat-knoten gruppe">
          <div class="kat-zeile"><span class="knr">${n.nr}</span><input class="kat-titel" data-kid="${n._id}" data-katfeld="titel" value="${h(n.titel)}" placeholder="Bezeichnung der Untergruppe" aria-label="Bezeichnung ${h(n.nr)}">
            ${infoKnopf(n, "Erläuterung")}${pfeile(n, liste)}</div>
          ${offen.has(n._id) ? infoFeld(n) : ""}
          <div class="kat-kinder">${n.kinder.map((c) => knoten(c, n.kinder, tiefe + 1)).join("")}</div>${neuKnoepfe(n)}</div>`;
      }
      return `<div class="kat-knoten kriterium">
        <div class="kat-zeile">${n.typ === 1 ? `<span class="kn ${n.kosten ? "k" : "n"}" aria-hidden="true">${n.kosten ? "K" : "N"}</span>` : ""}<span class="knr">${n.nr}</span>
          <input class="kat-titel" data-kid="${n._id}" data-katfeld="titel" value="${h(n.titel)}" placeholder="Bezeichnung des Kriteriums" aria-label="Bezeichnung ${h(n.nr)}">
          ${n.typ === 1 ? `<select data-kid="${n._id}" data-katfeld="kosten" aria-label="${h(n.nr)}: Kosten oder Nutzen"><option value="1" ${n.kosten ? "selected" : ""}>Kosten</option><option value="0" ${n.kosten ? "" : "selected"}>Nutzen</option></select>`
            : `<label class="kat-gewicht"><span>Gewicht</span><input type="number" min="0" max="100" step="1" data-kid="${n._id}" data-katfeld="gewicht" value="${h(n.gewicht)}"></label>`}
          ${infoKnopf(n, n.typ === 2 ? "Erläuterung & Stufen" : "Erläuterung")}${pfeile(n, liste)}</div>
        ${offen.has(n._id) ? infoFeld(n) + (n.typ === 2 ? stufen(n) : "") : ""}</div>`;
    };
    const gruppen = kat.gruppen.map((g) => `<section class="karte kat-gruppe">
      <div class="kat-kopf"><span class="knr">${g.nr}</span><input class="kat-titel gross" data-kid="${g._id}" data-katfeld="titel" value="${h(g.titel)}" placeholder="Bezeichnung der Hauptgruppe" aria-label="Bezeichnung der Hauptgruppe ${g.nr}">
        <span class="kat-typ ${g.typ === 1 ? "m" : "q"}">${g.typ === 1 ? "monetär" : "Nutzwert"}</span>${pfeile(g, kat.gruppen)}</div>
      <div class="raster3">
        <label class="feld"><span>Kurzname im Menü</span><input data-kid="${g._id}" data-katfeld="kurz" value="${h(g.kurz || "")}" placeholder="${h(kurzVorschlag(g))}"></label>
        ${g.typ === 2 ? `<label class="feld"><span>Kennwert (Kurzname)</span><input data-kid="${g._id}" data-katfeld="kennwert" value="${h(g.kennwert || "")}" placeholder="z. B. WiBe Q"></label>
          <label class="feld"><span>Kennwert (Bezeichnung)</span><input data-kid="${g._id}" data-katfeld="kennwertTitel" value="${h(g.kennwertTitel || "")}" placeholder="z. B. Qualitativ-strategischer Nutzen"></label>` : ""}
      </div>
      ${g.typ === 2 ? `<p class="kat-summe" data-katsumme="${g._id}"></p>` : ""}
      <div class="kat-zeile">${infoKnopf(g, "Erläuterung zur Hauptgruppe")}</div>${offen.has(g._id) ? infoFeld(g) : ""}
      <div class="kat-kinder oben">${g.kinder.map((c) => knoten(c, g.kinder, 1)).join("")}</div>${neuKnoepfe(g)}</section>`).join("");
    setTimeout(() => {
      katStatusAktualisieren();
      if (ui.kat && ui.kat.fokus) {
        const el = $(`[data-kid="${ui.kat.fokus}"][data-katfeld="titel"]`);
        ui.kat.fokus = null;
        if (el) { el.scrollIntoView({ block: "center" }); el.focus(); }
      }
    });
    return `${seitenTitel("Kriterienkatalog bearbeiten")}<header class="seitenkopf">
      <p>Passen Sie Gruppen, Kriterien, Gewichte und Erläuterungen an. Die Nummern vergibt die App selbst; vorhandene Eingaben wandern beim Verschieben mit.
        Änderungen gelten erst nach <strong>Übernehmen</strong> – für dieses Projekt. Über „Als XML exportieren“ steht der Katalog auch anderen Projekten und dem WiBe-Kalkulator zur Verfügung.</p></header>
      <div class="werkzeugleiste klebend kat-leiste"><div class="kat-status" data-katstatus></div>
        <div class="knopfgruppe"><button class="btn" data-kat="verwerfen">Verwerfen</button><button class="btn primaer" data-kat="uebernehmen">Änderungen übernehmen</button></div></div>
      <section class="karte"><h2>Allgemein</h2><div class="raster2">
        <label class="feld"><span>Name des Katalogs</span><input data-katmeta="name" value="${h(kat.name)}"><small>Unter diesem Namen erkennt auch der WiBe-Kalkulator den Katalog.</small></label>
        <label class="feld"><span>Autor / Herausgeber</span><input data-katmeta="autor" value="${h(kat.autor || "")}"></label></div>
        <label class="feld"><span>Kommentar</span><textarea data-katmeta="kommentar" rows="3">${h(kat.kommentar || "")}</textarea></label>
        <details class="kat-kennwerte"><summary>Bezeichnungen der Kapitalwerte</summary><div class="raster2">${KENNWERT_FELDER.map(([f, label]) =>
          `<label class="feld"><span>${h(label)}</span><input data-katmeta="kw:${f}" value="${h(kat.kennwerte[f] || "")}"></label>`).join("")}</div></details></section>
      ${gruppen}
      <div class="kat-neu haupt"><button class="btn" data-kat="neu-haupt" data-typ="1">+ Monetäre Hauptgruppe</button><button class="btn" data-kat="neu-haupt" data-typ="2">+ Nutzwert-Hauptgruppe</button></div>
      <div class="weiter"><button class="btn" data-kat="verwerfen">Verwerfen</button><button class="btn primaer" data-kat="uebernehmen">Änderungen übernehmen</button></div>`;
  }

  function katEingabe(el) {
    const kat = ui.kat.kat;
    if (el.dataset.katmeta) {
      const f = el.dataset.katmeta;
      if (f.startsWith("kw:")) kat.kennwerte[f.slice(3)] = el.value; else kat[f] = el.value;
    } else {
      const t = editorKnoten(el.dataset.kid);
      if (!t) return;
      const n = t.n, f = el.dataset.katfeld;
      if (f === "gewicht") n.gewicht = el.value === "" ? 0 : Number(el.value);
      else if (f === "kosten") {
        n.kosten = el.value === "1";
        const kn = el.parentNode.querySelector(".kn");
        if (kn) { kn.className = "kn " + (n.kosten ? "k" : "n"); kn.textContent = n.kosten ? "K" : "N"; }
      } else if (f === "opt") { if (el.value.trim()) n.optionen[el.dataset.opt] = el.value; else delete n.optionen[el.dataset.opt]; }
      else if (f === "kurz") { if (el.value.trim()) n.kurz = el.value; else delete n.kurz; }
      else n[f] = el.value;
    }
    ui.kat.geaendert = true;
    katStatusAktualisieren();
  }

  function katAktion(a, id, typ) {
    const kat = ui.kat.kat;
    if (a === "verwerfen") {
      if (!ui.kat.geaendert || confirm("Änderungen am Katalog verwerfen?")) { ui.kat = null; geheZu("projekt"); }
      return;
    }
    if (a === "uebernehmen") return katalogUebernehmen();
    if (a === "neu-haupt") {
      const g = { _id: neueId(), art: "gruppe", titel: "", typ: +typ, info: "", kinder: [] };
      if (+typ === 2) { g.kennwert = ""; g.kennwertTitel = ""; }
      kat.gruppen.push(g); ui.kat.fokus = g._id;
    } else {
      const t = editorKnoten(id);
      if (!t) return;
      if (a === "details") { if (ui.kat.offen.has(id)) ui.kat.offen.delete(id); else ui.kat.offen.add(id); return neuZeichnen(); }
      const i = t.liste.indexOf(t.n);
      if (a === "hoch" || a === "runter") {
        const j = i + (a === "hoch" ? -1 : 1);
        if (j < 0 || j >= t.liste.length) return;
        [t.liste[i], t.liste[j]] = [t.liste[j], t.liste[i]];
      } else if (a === "loeschen") {
        const n = t.n.art === "gruppe" ? alleKriterien(t.n).length : 0, liste = t.liste, knoten = t.n, editor = ui.kat;
        liste.splice(i, 1);
        rueckgaengigAnbieten(`„${knoten.nr} ${knoten.titel || "(ohne Bezeichnung)"}“${n ? ` mit ${n} Kriteri${n === 1 ? "um" : "en"}` : ""} entfernt – wirksam erst mit „Übernehmen“`,
          () => { liste.splice(i, 0, knoten); neuZeichnen(); }, () => ui.kat === editor);
      } else if (a === "neu-kriterium") {
        const k = neuesKriterium(t.n.typ); t.n.kinder.push(k); ui.kat.fokus = k._id;
      } else if (a === "neu-gruppe") {
        const g = { _id: neueId(), art: "gruppe", titel: "", typ: t.n.typ, info: "", kinder: [] };
        t.n.kinder.push(g); ui.kat.fokus = g._id;
      }
    }
    ui.kat.geaendert = true;
    neuZeichnen();
  }

  function katalogUebernehmen() {
    const kat = ui.kat.kat;
    katalogNummerieren(kat);
    const { fehler } = katalogFehler(kat);
    if (fehler.length) return zeigeBericht("Der Katalog ist noch nicht vollständig", ["Bitte zuerst diese Punkte klären:"], fehler);
    const neu = katalogPruefen(katalogBereinigt(kat));
    if (JSON.stringify(neu) === JSON.stringify(K)) { ui.kat = null; geheZu("projekt"); return hinweis("Am Katalog hat sich nichts geändert."); }
    const zuordnung = new Map(), vorher = new Map(K.gruppen.flatMap(alleKriterien).map((k) => [k.nr, k]));
    const walk = (n) => { if (n.art === "kriterium") { if (n._alt) zuordnung.set(n._alt, n.nr); } else n.kinder.forEach(walk); };
    kat.gruppen.forEach(walk);
    const r = datenUmschluesseln(zuordnung, true), probleme = [...r.gesperrt];
    if (gesperrteDaten()) {
      const nachher = new Map(neu.gruppen.flatMap(alleKriterien).map((k) => [k.nr, k]));
      zuordnung.forEach((nr, alt) => {
        const a = vorher.get(alt), b = nachher.get(nr);
        if (a.typ === 2 && a.gewicht !== b.gewicht) probleme.push(`${nr} ${b.titel}: Gewicht ${a.gewicht} → ${b.gewicht}`);
        if (a.typ === 1 && a.kosten !== b.kosten) probleme.push(`${nr} ${b.titel}: Kosten/Nutzen getauscht`);
      });
    }
    if (probleme.length) return zeigeBericht("Diese Änderungen sind nicht möglich", ["Es gibt gesperrte Versionen oder Alternativen; deren Ergebnisse dürfen sich nicht verschieben. Nehmen Sie diese Änderungen zurück oder entsperren Sie zuerst:"], probleme);
    if (r.verloren.length && !confirm(`Zu ${r.verloren.length} entfernten Kriterien gibt es Eingaben (${r.verloren.slice(0, 6).join(", ")}${r.verloren.length > 6 ? " …" : ""}). Sie gehen beim Übernehmen verloren. Fortfahren?`)) return;
    datenUmschluesseln(zuordnung, false);
    S.katalog = neu;
    katalogAnwenden(neu);
    ui.kat = null; neuBerechnen(); speichern(); geheZu("projekt");
    hinweis(`Katalog „${neu.name}“ übernommen.`);
  }

  function neuesProjektDialog() {
    const anlegen = (kat) => { S = neuesProjekt(kat === KATALOG_STANDARD ? kat : klon(kat)); katalogAnwenden(katalogVon(S)); ui.alt = 0; ui.kat = null; speichern(); ungesichert = false; speicherStatus(); geheZu("projekt"); };
    if (istStandardKatalog()) { if (confirm("Neues Projekt beginnen? Nicht als Datei gespeicherte Eingaben gehen verloren.")) anlegen(KATALOG_STANDARD); return; }
    let dlg = $("#berichtdialog"); if (dlg) dlg.remove();
    dlg = document.createElement("dialog"); dlg.id = "berichtdialog";
    dlg.innerHTML = `<form class="dialog" method="dialog"><h2>Neues Projekt beginnen</h2>
      <p>Nicht als Datei gespeicherte Eingaben gehen verloren. Mit welchem Kriterienkatalog?</p>
      <div class="wahl"><label><input type="radio" name="kat" value="eigen" checked> „${h(K.name)}“ (eigener Katalog dieses Projekts)</label>
        <label><input type="radio" name="kat" value="standard"> „${h(KATALOG_STANDARD.name)}“ (Standard)</label></div>
      <div class="dialog-knoepfe"><span class="platz"></span><button class="btn" value="abbrechen">Abbrechen</button><button class="btn primaer" value="ok">Neues Projekt</button></div></form>`;
    document.body.appendChild(dlg);
    dlg.addEventListener("close", () => {
      if (dlg.returnValue === "ok") anlegen($("input[name=kat]:checked", dlg).value === "standard" ? KATALOG_STANDARD : K);
      dlg.remove();
    });
    dlg.showModal();
  }

  // ---------- Speicheroptionen ----------
  function speicherOptionen() {
    let dlg = $("#berichtdialog"); if (dlg) dlg.remove();
    dlg = document.createElement("dialog"); dlg.id = "berichtdialog";
    dlg.innerHTML = `<form class="dialog" method="dialog"><h2>Speichern</h2>
      <label class="feld schalter"><input type="checkbox" name="auto" ${einst.autoSpeichern ? "checked" : ""}><span>Automatisch im Browser speichern</span></label>
      <p><strong>An:</strong> Jede Änderung wird im Speicher dieses Browsers auf diesem Rechner abgelegt (localStorage). Beim nächsten Öffnen geht es dort weiter.</p>
      <p><strong>Aus:</strong> Im Browser bleibt nichts zurück – sinnvoll an gemeinsam genutzten Rechnern oder bei vertraulichen Angaben. Beim Ausschalten wird der dort abgelegte Stand gelöscht.
        Sichern Sie Ihre Arbeit dann mit <em>Speichern</em> als Datei; schließen Sie die Seite mit ungesicherten Änderungen, fragt der Browser nach.</p>
      <p class="hinweis klein">Unabhängig davon enthält eine mit „Speichern“ erzeugte .wibe.json-Datei immer das vollständige Projekt.</p>
      <div class="dialog-knoepfe"><span class="platz"></span><button class="btn" value="abbrechen">Abbrechen</button><button class="btn primaer" value="ok">Übernehmen</button></div></form>`;
    document.body.appendChild(dlg);
    dlg.addEventListener("close", () => {
      const an = $("input[name=auto]", dlg).checked;
      dlg.remove();
      if (dlg.returnValue !== "ok" || an === einst.autoSpeichern) return;
      einst.autoSpeichern = an;
      try { localStorage.setItem(EINSTELLUNGEN_SCHLUESSEL, JSON.stringify(einst)); } catch (e) { /* ohne Speicher gilt die Einstellung nur bis zum Schließen */ }
      if (an) { speichern(); hinweis("Automatisches Speichern ist an."); }
      else { clearTimeout(speicherTimer); try { localStorage.removeItem(SPEICHER_SCHLUESSEL); } catch (e) { /* nichts abgelegt */ } ungesichert = true; speicherStatus(); hinweis("Automatisches Speichern ist aus; der Stand im Browser wurde gelöscht. Bitte als Datei speichern."); }
    });
    dlg.showModal();
  }

  // ---------- Impressum und Datenschutz ----------
  // Ohne Anbieterangaben in impressum.js gibt es kein Impressum, sondern „Über die App“ (lokale Nutzung, Repository).
  const hatAnbieter = () => { const I = window.WIBE_IMPRESSUM || {}; return !!(I.anbieter && String(I.anbieter).trim()); };
  const impressumTitel = () => (hatAnbieter() ? "Impressum" : "Über die App");
  function impressumDialog(teil) {
    const I = window.WIBE_IMPRESSUM || {};
    const zeilen = (t) => h(t).replace(/\n/g, "<br>");
    const angaben = [["Vertreten durch", I.vertreten], ["Kontakt", I.kontakt], ["Verantwortlich für den Inhalt", I.verantwortlich]].filter(([, v]) => v && String(v).trim());
    const impressum = `<h2>${impressumTitel()}</h2>
      ${hatAnbieter() ? `<h3>Angaben gemäß § 5 DDG</h3><p>${zeilen(I.anbieter)}${I.anschrift ? "<br>" + zeilen(I.anschrift) : ""}</p>
        ${angaben.map(([k, v]) => `<p><strong>${k}:</strong><br>${zeilen(v)}</p>`).join("")}${I.zusatz ? `<p>${zeilen(I.zusatz)}</p>` : ""}`
        : ""}
      ${hatAnbieter() ? "<h3>Über diese App</h3>" : ""}
      <p>WiBe-App ${h(window.WIBE_VERSION)} – ein Hilfsmittel für Wirtschaftlichkeitsbetrachtungen nach der Methode WiBe (Konzept WiBe 5.0). Sie ist kein amtliches Produkt und steht in keiner Verbindung zu den Herausgebern des WiBe-Konzepts oder des WiBe-Kalkulators.</p>
      <p>Verwendeter Kriterienkatalog: ${h(K.name)}${K.autor ? ` (${h(K.autor)})` : ""}. Personal- und Sachkostensätze der Vorlage Bund: BMF-Rundschreiben zu den Personal- und Sachkosten 2025.</p>
      <h3>Haftung</h3>
      <p>Die Berechnungen wurden sorgfältig umgesetzt und nachgeprüft. Für Richtigkeit und Vollständigkeit der Ergebnisse wird keine Gewähr übernommen. Maßgeblich sind die geltenden Vorgaben, etwa § 7 BHO bzw. die Landeshaushaltsordnung und die zugehörigen Verwaltungsvorschriften. Prüfen Sie Ergebnisse vor ihrer Verwendung.</p>
      <h3>Lizenz</h3>
      <p>Freie Software unter der MIT-Lizenz: Nutzung, Weitergabe und Änderung sind erlaubt, sofern der Lizenzhinweis erhalten bleibt. Die App enthält keine fremden Bibliotheken.</p>
      ${hatAnbieter() ? "" : `<p class="hinweis klein">Für die eigene, lokale Nutzung ist kein Impressum nötig. Wer die App anderen bereitstellt (Internet oder Intranet), trägt die Anbieterangaben in <code>impressum.js</code> ein; dann erscheint hier das Impressum.</p>`}`;
    // Landkarte der Oberfläche (Bereiche A–E wie in der Vorlage) – bei Änderungen am Gerüst mitpflegen.
    const bedienung = `<h2>Bedienung</h2>
      <p>Die Oberfläche hat feste Bereiche. Ihre Buchstaben helfen, wenn Sie eine Stelle beschreiben oder einen Fehler melden.</p>
      <div class="landkarte" aria-hidden="true"><div class="lk lk-a">A Kopfleiste</div><div class="lk lk-b">B Navigation</div>
        <div class="lk lk-c"><div class="lk lk-c1">C1 Seitenkopf</div><div class="lk-c2">C2 Inhalt</div><div class="lk lk-e">E Meldung</div></div>
        <div class="lk lk-d">D Seitenbereich</div></div>
      <dl class="lk-liste">
        <dt>A Kopfleiste</dt><dd>Projektname und Speicherstatus, Wahl der Version, ? Bedienung, ☀/☾ hell/dunkel, Neu, Öffnen, Speichern, Excel-Export.</dd>
        <dt>B Navigation</dt><dd>Die Arbeitsschritte mit ihrem Stand: ✓ erledigt, orange markierte Nummer mit Text = hier fehlt noch etwas. « klappt sie auf die Nummern ein, » wieder aus.</dd>
        <dt>C1 Seitenkopf</dt><dd>Titel des Schritts, Wahl der Alternative und – bei Kosten und Nutzen – die Barwerte. Bleibt beim Scrollen stehen.</dd>
        <dt>C2 Inhalt</dt><dd>Die Eingaben. Jede Eingabe wird sofort übernommen; einen Speichern-Knopf für Felder gibt es nicht. Tabellenköpfe bleiben beim Scrollen stehen.</dd>
        <dt>D Seitenbereich</dt><dd>Öffnet sich rechts für Erläuterung (i), Notiz (✎), Fortschreiben (↦) und Rechenblatt (▦). <kbd>Esc</kbd> oder ✕ schließt ihn.</dd>
        <dt>E Meldungen</dt><dd>Kurze Bestätigungen unten. Nach dem Löschen (🗑) steht dort 8 Sekunden lang „↶ Rückgängig“.</dd>
      </dl>
      <h3>Tastatur</h3>
      <dl class="lk-liste">
        <dt><kbd>Enter</kbd> / <kbd>Umschalt</kbd>+<kbd>Enter</kbd></dt><dd>In Betragstabellen zur nächsten bzw. vorherigen Zeile derselben Spalte.</dd>
        <dt><kbd>=</kbd></dt><dd>Beginnt eine Formel, z. B. <code>=12*850</code>.</dd>
        <dt><kbd>Strg</kbd>+<kbd>Leertaste</kbd></dt><dd>Zeigt in einer Formel alle Richtwerte zur Auswahl.</dd>
        <dt><kbd>Esc</kbd></dt><dd>Schließt Vorschläge, den Seitenbereich und Fenster.</dd>
      </dl>`;
    const datenschutz = `<h2>Datenschutz</h2>
      <p>Die App läuft vollständig in Ihrem Browser. Eingaben werden an keinen Server übertragen; es gibt keine Cookies, kein Tracking und keine Inhalte von Drittanbietern.</p>
      <h3>Speicherung im Browser</h3>
      <p>Automatisches Speichern ist derzeit <strong>${einst.autoSpeichern ? "an" : "aus"}</strong>. ${einst.autoSpeichern
        ? "Das Projekt liegt im lokalen Speicher (localStorage) dieses Browsers auf diesem Gerät und bleibt dort, bis Sie die Option ausschalten oder die Browserdaten löschen."
        : "Projektdaten werden nicht im Browser abgelegt und sind nach dem Schließen der Seite weg, sofern Sie sie nicht als Datei gespeichert haben."}
        Gespeichert wird außerdem nur diese Einstellung selbst.</p>
      <p><button class="btn klein" type="button" data-optionen>Speicheroptionen …</button></p>
      <h3>Dateien</h3>
      <p>Dateien (.wibe.json, Excel, XML) entstehen nur, wenn Sie Speichern oder einen Export wählen, und liegen dort, wo Ihr Browser Downloads ablegt.</p>
      <h3>Bereitstellung über einen Webserver</h3>
      <p>Wird die App über einen Webserver aufgerufen, verarbeitet dessen Betreiber beim Abruf technisch notwendige Daten wie IP-Adresse und Zeitpunkt in seinen Protokollen. Auskunft dazu gibt der Anbieter${hatAnbieter() ? " (siehe Impressum)" : ""}.</p>
      ${I.datenschutzKontakt && String(I.datenschutzKontakt).trim() ? `<h3>Ansprechpartner für Datenschutz</h3><p>${zeilen(I.datenschutzKontakt)}</p>` : ""}`;
    let dlg = $("#berichtdialog"); if (dlg) dlg.remove();
    dlg = document.createElement("dialog"); dlg.id = "berichtdialog"; dlg.className = "rechtliches";
    dlg.innerHTML = `<form class="dialog" method="dialog"><div class="segment" role="tablist">
        <button type="button" role="tab" data-teil="bedienung" class="${teil === "bedienung" ? "aktiv" : ""}" aria-selected="${teil === "bedienung"}">Bedienung</button>
        <button type="button" role="tab" data-teil="impressum" class="${teil === "impressum" ? "aktiv" : ""}" aria-selected="${teil === "impressum"}">${impressumTitel()}</button>
        <button type="button" role="tab" data-teil="datenschutz" class="${teil === "datenschutz" ? "aktiv" : ""}" aria-selected="${teil === "datenschutz"}">Datenschutz</button></div>
      <div class="rechtstext">${teil === "datenschutz" ? datenschutz : teil === "bedienung" ? bedienung : impressum}</div>
      <div class="dialog-knoepfe"><span class="platz"></span><button class="btn primaer" value="ok">Schließen</button></div></form>`;
    document.body.appendChild(dlg);
    dlg.addEventListener("click", (ev) => {
      const t = ev.target.closest("[data-teil]");
      if (t) { dlg.close(); impressumDialog(t.dataset.teil); }
      if (ev.target.closest("[data-optionen]")) { dlg.close(); speicherOptionen(); }
    });
    dlg.addEventListener("close", () => dlg.remove());
    dlg.showModal();
  }

  // ---------- Start ----------
  $("[data-aktion='impressum']").textContent = impressumTitel();
  $("#katalogname").textContent = K.name;
  $("#version").textContent = "v" + window.WIBE_VERSION;
  neuBerechnen();
  speicherStatus();
  window.addEventListener("beforeunload", (ev) => {
    if (einst.autoSpeichern) { try { localStorage.setItem(SPEICHER_SCHLUESSEL, JSON.stringify(S)); } catch (e) { /* voll */ } return; }
    if (ungesichert) { ev.preventDefault(); ev.returnValue = ""; }
  });
  render();

  // Für Tests
  window.WibeApp = { get zustand() { return S; }, set zustand(v) { S = pruefen(v); render(); }, kennzahlen, exportiereExcel, geheZu, katalogAusXml, katalogNachXml, get katalog() { return K; } };
})();
