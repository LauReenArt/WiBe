// WiBe-App – Wirtschaftlichkeitsbetrachtung nach WiBe 5.0
// Läuft lokal im Browser, speichert automatisch im Browser und als .wibe.json-Datei.
(function () {
  "use strict";

  const K = window.WIBE_KATALOG;
  const SPEICHER_SCHLUESSEL = "wibe-app-projekt-v1";
  const DATEI_VERSION = 1;

  // ---------- Katalog-Hilfen ----------
  const alleKriterien = (g) => g.kinder.flatMap((c) => (c.art === "gruppe" ? alleKriterien(c) : [c]));
  const GRUPPE_ENTWICKLUNG = K.gruppen[0];
  const GRUPPE_BETRIEB = K.gruppen[1];
  const GRUPPE_Q = K.gruppen[2];
  const GRUPPE_E = K.gruppen[3];
  const MONETAER = [GRUPPE_ENTWICKLUNG, GRUPPE_BETRIEB].flatMap(alleKriterien);
  const QUALITATIV = [GRUPPE_Q, GRUPPE_E];

  const SCHRITTE = [
    { id: "projekt", titel: "Projekt", untertitel: "Rahmendaten" },
    { id: "richtwerte", titel: "Richtwerte", untertitel: "Kostensätze für Formeln" },
    { id: "alternativen", titel: "Alternativen", untertitel: "Was wird verglichen?" },
    { id: "g1", titel: "Entwicklung", untertitel: "Einmalige Kosten & Nutzen", gruppe: GRUPPE_ENTWICKLUNG },
    { id: "g2", titel: "Betrieb", untertitel: "Laufende Kosten & Nutzen", gruppe: GRUPPE_BETRIEB },
    { id: "q", titel: "Qualitativ-strategisch", untertitel: GRUPPE_Q.kennwert, gruppe: GRUPPE_Q },
    { id: "e", titel: "Externe Effekte", untertitel: GRUPPE_E.kennwert, gruppe: GRUPPE_E },
    { id: "ergebnis", titel: "Ergebnis", untertitel: "Kennwerte & Export" },
  ];

  // ---------- Zustand ----------
  const jetzt = new Date().getFullYear();
  let neueId = () => Math.random().toString(36).slice(2, 9);

  function neueAlternative(name) {
    return { id: neueId(), name, beschreibung: "", m: {}, p: {} };
  }

  function neuesProjekt() {
    return {
      version: DATEI_VERSION,
      katalog: K.name,
      projekt: {
        name: "Neue Wirtschaftlichkeitsbetrachtung", bezeichnung: "", behoerde: "", projektleiter: "", bearbeiter: "",
        basisjahr: jetzt, startjahr: jetzt, jahre: 5, zinssatz: null, abzinsung: true,
      },
      richtwerte: [],
      alternativen: [neueAlternative("Alternative 1")],
    };
  }

  let S = laden() || neuesProjekt();
  const ui = { schritt: "projekt", alt: 0, anteil: "hw", hilfe: null, notiz: null };

  function laden() {
    try { const t = localStorage.getItem(SPEICHER_SCHLUESSEL); return t ? pruefen(JSON.parse(t)) : null; } catch (e) { return null; }
  }
  function pruefen(d) {
    if (!d || !d.projekt || !Array.isArray(d.alternativen) || !d.alternativen.length) throw new Error("Keine gültige WiBe-Projektdatei.");
    if (!Array.isArray(d.richtwerte)) d.richtwerte = [];
    // Älteres Format (ein Wert je Jahr) -> getrennt nach haushaltswirksam/nicht haushaltswirksam; Werte gelten zunächst für beide.
    d.richtwerte.forEach((r) => {
      if (!r.werte || (!r.werte.hw && !r.werte.nh)) { const alt = r.werte || {}; r.werte = { hw: { ...alt }, nh: { ...alt } }; }
      r.werte.hw = r.werte.hw || {}; r.werte.nh = r.werte.nh || {};
    });
    return d;
  }
  let speicherTimer;
  function speichern() {
    clearTimeout(speicherTimer);
    speicherTimer = setTimeout(() => {
      try {
        localStorage.setItem(SPEICHER_SCHLUESSEL, JSON.stringify(S));
        const el = document.getElementById("speicherstatus");
        el.textContent = "Gespeichert " + new Date().toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
      } catch (e) { /* Speicher voll o. ä. */ }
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
    for (const a of S.alternativen) for (const [nr, e] of Object.entries(a.m)) {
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
  function barwertRisiko(alt, k, anteil) {
    const r = ((alt.m[k.nr] && alt.m[k.nr][anteil === "hw" ? "rhw" : "rnh"]) || 0) / 100;
    const b = barwertRoh(alt, k.nr, anteil);
    return k.kosten ? -b * (1 + r) : b * (1 - r);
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
    return { kwH, kwNH, kw: kwH + kwNH, kwR, q: punkte(alt, GRUPPE_Q), e: punkte(alt, GRUPPE_E), reihe, amortisation: amortisation && amortisation.jahr };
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
    if (s.id === "alternativen") return { text: alts.length + (alts.length === 1 ? " Alternative" : " Alternativen"), ok: alts.length > 0 };
    if (s.id === "g1" || s.id === "g2") {
      const kr = alleKriterien(s.gruppe);
      const n = alts.reduce((a, alt) => a + kr.filter((k) => hatWerte(alt, k.nr)).length, 0);
      const m = alts.reduce((a, alt) => a + kr.filter((k) => notizVon(alt, k.nr).trim()).length, 0);
      return { text: n ? n + " Positionen erfasst" + (m ? ` · ${m} Notiz${m === 1 ? "" : "en"}` : "") : "noch leer", ok: n > 0 };
    }
    if (s.id === "q" || s.id === "e") {
      const b = alts.reduce((a, alt) => a + punkte(alt, s.gruppe).bewertet, 0);
      const g = alts.length * alleKriterien(s.gruppe).length;
      return { text: `${b} von ${g} bewertet`, ok: b === g, warn: b > 0 && b < g };
    }
    return { text: "" };
  }

  function renderNav() {
    $("#schritte").innerHTML = SCHRITTE.map((s, i) => {
      const st = schrittStatus(s);
      return `<li><button class="schritt ${ui.schritt === s.id ? "aktiv" : ""}" data-schritt="${s.id}" ${ui.schritt === s.id ? 'aria-current="step"' : ""}>
        <span class="nr ${st.ok ? "ok" : ""} ${st.warn ? "warn" : ""}">${st.ok && s.id !== "ergebnis" ? "✓" : i + 1}</span>
        <span class="txt"><strong>${h(s.titel)}</strong><small>${h(st.text || s.untertitel)}</small></span></button></li>`;
    }).join("");
    $("#projekttitel").textContent = S.projekt.name || "Unbenanntes Projekt";
    document.title = (S.projekt.name || "WiBe") + " – WiBe";
  }

  function geheZu(id) {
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

  function altTabs() {
    if (S.alternativen.length < 2) return `<div class="alt-einzeln">Alternative: <strong>${h(aktAlt().name)}</strong></div>`;
    return `<div class="tabs" role="tablist" aria-label="Alternative wählen">${S.alternativen.map((a, i) =>
      `<button role="tab" class="tab ${i === ui.alt ? "aktiv" : ""}" aria-selected="${i === ui.alt}" data-alt="${i}">${h(a.name)}</button>`).join("")}</div>`;
  }

  // ---------- Seiten ----------
  // ---------- Notizen ----------
  // Je Alternative und Kriterium eine Notiz (alt.n[nr]), dazu eine Notiz je Alternative (alt.notiz) und je Projekt (projekt.notiz).
  const notizVon = (alt, nr) => (alt.n && alt.n[nr]) || "";
  const SCHRITT_VON_NR = { 1: "g1", 2: "g2", 3: "q", 4: "e" };
  function notizBereich(c, alt, sp) {
    // Notizbereich eines Kriteriums: Editor (geöffnet), Vorschau (Notiz vorhanden) oder nichts. sp: Spaltenzahl in Tabellen, sonst null.
    const text = notizVon(alt, c.nr), offen = ui.notiz === c.nr;
    let inhalt = "";
    if (offen) {
      inhalt = `<label class="notizfeld"><span>Notiz zu ${h(c.nr)} ${h(c.titel)} · ${h(alt.name)}</span>
        <textarea data-notiz="${h(c.nr)}" rows="4" placeholder="Eigene Gedanken, Annahmen, Herleitung der Zahl, offene Fragen …">${h(text)}</textarea></label>
        <div class="notiz-aktionen"><span class="hinweis klein">Wird automatisch gespeichert und im Excel-Export auf dem Blatt „Notizen“ ausgegeben.</span>
        <button class="btn klein" data-notizedit="${h(c.nr)}">Fertig</button></div>`;
    } else if (text) {
      inhalt = `<button class="notizanzeige" data-notizedit="${h(c.nr)}" title="Notiz bearbeiten"><span class="notiz-i" aria-hidden="true">✎</span><span class="notiz-text">${h(text)}</span></button>`;
    } else if (!sp) {
      inhalt = `<button class="link notiz-neu" data-notizedit="${h(c.nr)}">+ Notiz / Begründung</button>`;
    } else return "";
    return sp ? `<tr class="notiz${offen ? " offen" : ""}"><td colspan="${sp}">${inhalt}</td></tr>` : `<div class="notiz${offen ? " offen" : ""}">${inhalt}</div>`;
  }

  function notizenUebersicht() {
    const posten = [];
    if (S.projekt.notiz && S.projekt.notiz.trim()) posten.push({ art: "Projekt", titel: S.projekt.name || "Projekt", text: S.projekt.notiz, gehe: "projekt" });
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
      `<label class="feld"><span>${label}</span><input type="${typ}" data-projekt="${key}" value="${h(p[key] ?? "")}" ${extra}>${hinweis ? `<small>${hinweis}</small>` : ""}</label>`;
    const zinsFehlt = p.zinssatz === null || p.zinssatz === "";
    return `<header class="seitenkopf"><h1>Projekt</h1><p>Rahmendaten der Wirtschaftlichkeitsbetrachtung. Diese Angaben erscheinen auch im Excel-Export.</p></header>
    <section class="karte"><h2>Allgemein</h2><div class="raster2">
      ${feld("name", "Name der Maßnahme")}
      ${feld("behoerde", "Behörde / Organisationseinheit")}
      ${feld("projektleiter", "Projektleitung")}
      ${feld("bearbeiter", "Bearbeitung")}
    </div>
    <label class="feld"><span>Kurzbeschreibung</span><textarea data-projekt="bezeichnung" rows="3">${h(p.bezeichnung)}</textarea></label></section>
    <section class="karte"><h2>Berechnung</h2><div class="raster3">
      ${feld("startjahr", "Erstes Jahr des Betrachtungszeitraums", "", "number", 'min="1990" max="2100"')}
      ${feld("jahre", "Betrachtungszeitraum (Jahre)", "Entwicklung + Nutzungsdauer", "number", 'min="1" max="20"')}
      ${feld("basisjahr", "Bezugsjahr der Abzinsung", "Barwerte beziehen sich auf dieses Jahr", "number", 'min="1990" max="2100"')}
    </div><div class="raster3">
      <label class="feld ${zinsFehlt ? "fehlt" : ""}"><span>Kalkulationszinssatz (%)</span>
        <input type="text" inputmode="decimal" data-projekt="zinssatz" data-zahl value="${h(zahlZeigen(p.zinssatz))}" placeholder="z. B. 2,5">
        <small>Aktuellen Satz dem Rundschreiben des BMF zu Personal- und Sachkostensätzen entnehmen.</small></label>
      <label class="feld schalter"><input type="checkbox" data-projekt="abzinsung" ${p.abzinsung ? "checked" : ""}><span>Beträge abzinsen (Kapitalwertmethode)</span></label>
    </div>
    <p class="hinweis">Betrachtet werden die Jahre <strong>${jahre()[0]}–${jahre().at(-1)}</strong>.</p></section>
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
        <td rowspan="2"><button class="btn klein gefahr" data-aktion="rw-loeschen" data-i="${i}" aria-label="Richtwert ${h(r.name)} löschen">✕</button></td></tr>
        <tr class="rw-zweite"><td class="anteil"><span class="anteil-tag nh" title="nicht haushaltswirksam">nhw</span>
          <button class="btn klein" data-aktion="rw-kopieren" data-i="${i}" title="Die Werte von „haushaltswirksam“ hier übernehmen">= hw</button></td>
        ${werte("nh")}</tr>`;
    }).join("");
    const beispiel = S.richtwerte[0] ? S.richtwerte[0].name : "PK_gD";
    return `<header class="seitenkopf"><h1>Richtwerte</h1>
      <p>Richtwerte sind benannte Beträge, zum Beispiel Personalkostensätze aus dem Rundschreiben des BMF (die <strong>Vorlage Bund PSK 2025</strong> trägt sie samt Werten ein).
      In jeder Betragszelle können Sie sie in Formeln verwenden, etwa <code>=${h(beispiel)}*0,5</code> für eine halbe Stelle.
      Jeder Richtwert hat getrennte Werte für <strong>haushaltswirksam (hw)</strong> und <strong>nicht haushaltswirksam (nhw)</strong>:
      In einer Formel gilt automatisch der Satz des Anteils, in dessen Zelle sie steht.
      Ändert sich ein Satz, rechnen alle Formeln automatisch neu.</p></header>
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
    return `<header class="seitenkopf"><h1>Alternativen</h1><p>Legen Sie die Lösungsvarianten an, die verglichen werden sollen. Jede Alternative wird in den folgenden Schritten einzeln bewertet.</p></header>
    <div class="altliste">${S.alternativen.map((a, i) => {
      const kz = kennzahlen(a);
      return `<section class="karte alt">
        <div class="alt-kopf"><span class="altnr">${i + 1}</span>
          <input class="alt-name" data-altfeld="name" data-i="${i}" value="${h(a.name)}" aria-label="Name der Alternative ${i + 1}">
          <div class="alt-aktionen">
            <button class="btn klein" data-aktion="alt-kopieren" data-i="${i}" title="Alternative mit allen Werten kopieren">Kopieren</button>
            ${S.alternativen.length > 1 ? `<button class="btn klein gefahr" data-aktion="alt-loeschen" data-i="${i}">Löschen</button>` : ""}
          </div></div>
        <textarea data-altfeld="beschreibung" data-i="${i}" rows="2" placeholder="Kurze Beschreibung der Lösung (optional)">${h(a.beschreibung)}</textarea>
        <textarea data-altfeld="notiz" data-i="${i}" rows="3" placeholder="Notizen zur Alternative: Annahmen, Hintergründe, offene Punkte …" aria-label="Notizen zur Alternative ${i + 1}">${h(a.notiz)}</textarea>
        <dl class="mini"><div><dt>Kapitalwert</dt><dd class="${kz.kw < 0 ? "neg" : ""}">${eur(kz.kw)}</dd></div>
          <div><dt>${h(GRUPPE_Q.kennwert)}</dt><dd>${kz.q.wert}</dd></div><div><dt>${h(GRUPPE_E.kennwert)}</dt><dd>${kz.e.wert}</dd></div></dl>
      </section>`;
    }).join("")}</div>
    <button class="btn" data-aktion="alt-neu">+ Alternative hinzufügen</button>
    ${weiterZurueck()}`;
  }

  function seiteMonetaer(gruppe) {
    const alt = aktAlt(), J = jahre(), anteil = ui.anteil;
    const sp = J.length + 5;
    const zelle = (c, e, j) => {
      const abg = istAbgeleitet(e, anteil, j);
      const fx = e && e.formel && e.formel[anteil][j];
      const f = fortRegel(e, anteil);
      const fehler = fx && formelFehler.get(fehlerSchluessel(alt, c.nr, anteil, j));
      const titel = abg ? `Fortgeschrieben aus ${f.ab} mit ${zahlZeigen(f.p)} % pro Jahr – ändern über ↦`
        : fehler ? `Formel: ${fx}\nFehler: ${fehler} – es gilt der letzte gültige Wert.` : fx ? `Formel: ${fx}` : "";
      return `<td><input class="zahl ${fx ? "formel" : ""} ${fehler ? "fehler" : ""} ${abg ? "abgeleitet" : ""}" data-nr="${c.nr}" data-j="${j}" ${abg ? "readonly" : ""}
        value="${h(zahlZeigen(e && e[anteil][j]))}" title="${h(titel)}" aria-label="${h(c.titel)} ${j}" autocomplete="off"></td>`;
    };
    const zeilen = (g, tiefe) => g.kinder.map((c) => {
      if (c.art === "gruppe") {
        return `<tr class="zw t${tiefe}"><th colspan="${sp}" scope="rowgroup"><span class="knr">${c.nr}</span> ${h(c.titel)}</th></tr>${zeilen(c, tiefe + 1)}`;
      }
      const e = alt.m[c.nr];
      const r = e ? e[anteil === "hw" ? "rhw" : "rnh"] : null;
      return `<tr class="kr ${ui.hilfe === c.nr ? "fokus" : ""}" data-nr="${c.nr}">
        <th scope="row"><div class="krzeile">
          <span class="kn ${c.kosten ? "k" : "n"}" title="${c.kosten ? "Kosten" : "Nutzen"}" role="img" aria-label="${c.kosten ? "Kosten" : "Nutzen"}">${c.kosten ? "K" : "N"}</span>
          <button class="krname" data-hilfe="${c.nr}" aria-expanded="${ui.hilfe === c.nr}" title="Erläuterung ein-/ausblenden"><span class="knr">${c.nr}</span> ${h(c.titel)}</button>
          <button class="infoknopf" data-hilfe="${c.nr}" aria-expanded="${ui.hilfe === c.nr}" aria-label="Erläuterung zu ${h(c.titel)} ein-/ausblenden" title="Erläuterung ein-/ausblenden">i</button>
          <button class="notizknopf ${notizVon(alt, c.nr) ? "hat" : ""}" data-notizedit="${c.nr}" aria-expanded="${ui.notiz === c.nr}" aria-label="Notiz zu ${h(c.titel)}" title="${notizVon(alt, c.nr) ? "Notiz bearbeiten" : "Notiz hinzufügen"}">✎</button>
        </div></th>
        ${J.map((j) => zelle(c, e, j)).join("")}
        <td class="fort-sp">${(() => {
          const f = fortRegel(e, anteil);
          return `<button class="fortknopf ${f ? "aktiv" : ""}" data-fort="${c.nr}" title="${f ? `Fortschreibung ab ${f.ab} mit ${h(zahlZeigen(f.p))} % pro Jahr – bearbeiten` : "Betrag periodisch in die Folgejahre fortschreiben"}" aria-label="Fortschreiben ${h(c.titel)}">↦${f ? ` <small>${h(zahlZeigen(f.p))} %</small>` : ""}</button>`;
        })()}</td>
        <td><input class="zahl risiko" inputmode="decimal" data-risiko="${c.nr}" value="${h(zahlZeigen(r))}" aria-label="Risiko in Prozent ${h(c.titel)}" placeholder="–"></td>
        <td class="summe" data-calc="nom:${c.nr}"></td><td class="summe bw" data-calc="bw:${c.nr}"></td></tr>
        ${ui.hilfe === c.nr ? `<tr class="info"><td colspan="${sp}"><div class="hilfetext">${c.info ? absaetze(c.info) : "<p>Für dieses Kriterium enthält der Katalog keine Erläuterung.</p>"}</div></td></tr>` : ""}
        ${notizBereich(c, alt, sp)}`;
    }).join("");

    const karten = gruppe.kinder.map((c) => {
      const inhalt = c.art === "gruppe" ? zeilen(c, 0) : zeilen({ kinder: [c] }, 0);
      return `<section class="karte tabelle-karte">
        <div class="karte-kopf"><h2><span class="knr">${c.nr}</span> ${h(c.titel)}</h2>
          <div class="zwsumme">Barwert <strong data-calc="g:${c.nr}"></strong></div></div>
        <div class="scroll"><table class="erfassung">
          <thead><tr><th scope="col" class="krsp">Kriterium</th>${J.map((j) => `<th scope="col">${j}</th>`).join("")}
            <th scope="col" title="Periodisch fortschreiben"><span class="sr">Fortschreiben</span></th>
            <th scope="col" title="Risikozuschlag (Kosten) bzw. -abschlag (Nutzen) in Prozent">Risiko %</th><th scope="col">Summe</th><th scope="col">Barwert</th></tr></thead>
          <tbody>${inhalt}</tbody></table></div></section>`;
    }).join("");

    return `<header class="seitenkopf"><h1>${h(gruppe.titel)}</h1>
      <details class="erklaerung"><summary>Worum geht es in diesem Abschnitt?</summary>${absaetze(gruppe.info)}</details></header>
      <div class="werkzeugleiste klebend">${altTabs()}
        <div class="segment" role="radiogroup" aria-label="Anteil">
          <button role="radio" aria-checked="${anteil === "hw"}" class="${anteil === "hw" ? "aktiv" : ""}" data-anteil="hw">Haushaltswirksam</button>
          <button role="radio" aria-checked="${anteil === "nh"}" class="${anteil === "nh" ? "aktiv" : ""}" data-anteil="nh">Nicht haushaltswirksam</button>
        </div>
        <dl class="summenleiste" aria-label="Barwerte dieses Abschnitts">
          <div><dt>Barwert hw</dt><dd data-calc="seite:hw"></dd></div>
          <div><dt>Barwert nhw</dt><dd data-calc="seite:nh"></dd></div>
          <div class="gesamt"><dt>Abschnitt gesamt</dt><dd data-calc="seite:ges"></dd></div>
        </dl></div>
      <p class="hinweis klein">Beträge in Euro je Jahr (nominal), gerade angezeigt: <strong>${anteil === "hw" ? "haushaltswirksam" : "nicht haushaltswirksam"}</strong>. Mit <kbd>Enter</kbd> geht es zur nächsten Zeile.
        Formeln beginnen mit <kbd>=</kbd>, z. B. <code>=12*850</code> oder <code>=40000*(1+3%)</code>${S.richtwerte.length
          ? `, auch mit <button class="link" data-schritt="richtwerte">Richtwerten</button> wie <code>=${h(S.richtwerte[0].name)}*0,5</code> (<kbd>Strg</kbd>+<kbd>Leertaste</kbd> zeigt alle)`
          : ` – mit <button class="link" data-schritt="richtwerte">Richtwerten</button> auch Kostensätze wie <code>=PK_gD*0,5</code>`}.
        Mit <span class="fortknopf mini">↦</span> wird ein Betrag periodisch in die Folgejahre fortgeschrieben.
        Ein Klick auf ein Kriterium blendet die Erläuterung aus dem Katalog ein.</p>
      <p class="legende-zellen"><span class="kn k">K</span> Kosten <span class="kn n">N</span> Nutzen <span class="lz formel"></span> Formel <span class="lz abgeleitet"></span> fortgeschrieben</p>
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
          `<button role="radio" aria-checked="${v === i}" class="${v === i ? "aktiv" : ""} ${k.optionen[i] ? "anker" : ""}" data-punkt="${i}" data-nr="${k.nr}" title="${h(optionsText(k, i))}">${i}</button>`).join("")}</div>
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
    return `<header class="seitenkopf"><h1>${h(gruppe.titel)} <span class="kennwert">${h(gruppe.kennwert)}</span></h1>
      <details class="erklaerung"><summary>Worum geht es in diesem Abschnitt?</summary>${absaetze(gruppe.info)}</details></header>
      <div class="werkzeugleiste">${altTabs()}</div>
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

  function seiteErgebnis() {
    const kz = S.alternativen.map(kennzahlen);
    const warnungen = [];
    if (formelFehler.size) {
      const beispiel = [...formelFehler.values()][0];
      warnungen.push(["richtwerte", `${formelFehler.size} Formel${formelFehler.size === 1 ? " lässt" : "n lassen"} sich nicht berechnen (z. B. ${beispiel}). Dort gilt der letzte gültige Wert.`]);
    }
    if (S.projekt.zinssatz === null || S.projekt.zinssatz === "") warnungen.push(["projekt", "Es ist kein Kalkulationszinssatz eingetragen; die Barwerte sind deshalb nicht abgezinst."]);
    S.alternativen.forEach((a, i) => {
      [GRUPPE_Q, GRUPPE_E].forEach((g, gi) => {
        const p = kz[i][gi ? "e" : "q"];
        if (p.bewertet < p.gesamt) warnungen.push([gi ? "e" : "q", `${a.name}: ${p.gesamt - p.bewertet} Kriterien in „${g.titel}“ sind noch nicht bewertet.`]);
      });
      if (!MONETAER.some((k) => hatWerte(a, k.nr))) warnungen.push(["g1", `${a.name}: Es sind noch keine Kosten oder Nutzen erfasst.`]);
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
    return `<header class="seitenkopf"><h1>Ergebnis</h1><p>Die Kennwerte werden laufend aus Ihren Eingaben berechnet. Der Excel-Export enthält alle Eingaben mit nachvollziehbaren Formeln.</p></header>
      ${warnungen.length ? `<section class="karte warnkarte"><h2>Noch offen</h2><ul>${warnungen.map(([s, t]) => `<li><button class="link" data-schritt="${s}">${h(t)}</button></li>`).join("")}</ul></section>` : ""}
      <section class="karte"><h2>Kennwerte im Vergleich</h2>
        <div class="scroll"><table class="ergebnis"><thead><tr><th></th>${S.alternativen.map((a) => `<th scope="col">${h(a.name)}</th>`).join("")}</tr></thead><tbody>
        ${zeile(kw.Kapitalwertbezeichnung, kw.Kapitalwertname, (x) => x.kw, eur)}
        ${zeile(kw.TeilkapitalwertbezeichnungHW, kw.TeilkapitalwertnameHW, (x) => x.kwH, eur)}
        ${zeile(kw.TeilkapitalwertbezeichnungNH, kw.TeilkapitalwertnameNH, (x) => x.kwNH, eur)}
        ${zeile("Risikoangepasster Kapitalwert", kw.Risikowertname, (x) => x.kwR, eur)}
        ${zeile(GRUPPE_Q.titel, GRUPPE_Q.kennwert + " · max. 1000", (x) => x.q.wert, String)}
        ${zeile(GRUPPE_E.titel, GRUPPE_E.kennwert + " · max. 1000", (x) => x.e.wert, String)}
        <tr><th scope="row">Amortisation<small>Jahr, ab dem der kumulierte Barwert positiv bleibt</small></th>${kz.map((x) => `<td>${x.amortisation || "–"}</td>`).join("")}</tr>
        </tbody></table></div>
        ${S.alternativen.length > 1 ? `<p class="hinweis klein">Grün markiert: jeweils bester Wert.</p>` : ""}</section>
      <div class="raster2">
        <section class="karte"><h2>Kapitalwert</h2><div class="diagramm">${kz.map((x, i) => `<div class="dzeile"><span>${h(S.alternativen[i].name)}</span>
          <div class="divergent"><span class="${x.kw < 0 ? "neg" : "pos"}" style="width:${(Math.abs(x.kw) / maxKw) * 50}%"></span></div><strong class="${x.kw < 0 ? "neg" : ""}">${eur(x.kw)}</strong></div>`).join("")}</div></section>
        <section class="karte"><h2>Nutzwerte</h2><div class="diagramm">${kz.map((x, i) => `<div class="dzeile"><span>${h(S.alternativen[i].name)}</span>
          <div class="doppel"><div class="balken q"><span style="width:${x.q.wert / 10}%"></span></div><div class="balken e"><span style="width:${x.e.wert / 10}%"></span></div></div>
          <strong>${x.q.wert} / ${x.e.wert}</strong></div>`).join("")}
          <p class="legende"><span class="lq"></span>${h(GRUPPE_Q.kennwert)} <span class="le"></span>${h(GRUPPE_E.kennwert)}</p></div></section>
      </div>
      <section class="karte"><div class="karte-kopf"><h2>Jahresübersicht</h2>${altTabs()}</div>
        <div class="scroll"><table class="jahre"><thead><tr><th scope="col">Jahr</th><th scope="col">Kosten</th><th scope="col">Nutzen</th><th scope="col">Saldo</th><th scope="col">Abzinsungsfaktor</th><th scope="col">Barwert</th><th scope="col">kumuliert</th></tr></thead>
        <tbody>${ka.reihe.map((r) => `<tr><th scope="row">${r.jahr}</th><td>${eur(r.kosten)}</td><td>${eur(r.nutzen)}</td><td class="${r.saldo < 0 ? "neg" : ""}">${eur(r.saldo)}</td>
          <td>${r.faktor.toLocaleString("de-DE", { minimumFractionDigits: 4, maximumFractionDigits: 4 })}</td><td class="${r.bw < 0 ? "neg" : ""}">${eur(r.bw)}</td><td class="${r.kum < 0 ? "neg" : ""}"><strong>${eur(r.kum)}</strong></td></tr>`).join("")}</tbody></table></div>
        <p class="untertitel">${h(alt.name)} · haushaltswirksam und nicht haushaltswirksam zusammen</p></section>
      ${notizenKarte()}
      <section class="karte export"><div><h2>Export</h2><p>Excel-Arbeitsmappe mit Übersicht, allen monetären Eingaben je Alternative, der Nutzwertbewertung und den Notizen. Summen und Barwerte stehen als Formeln in der Datei.</p></div>
        <button class="btn primaer gross" data-aktion="excel">Excel-Datei erstellen</button></section>
      ${weiterZurueck()}`;
  }

  // ---------- Rendering ----------
  function render() {
    renderNav();
    const s = SCHRITTE.find((x) => x.id === ui.schritt);
    const main = $("#inhalt");
    if (s.id === "projekt") main.innerHTML = seiteProjekt();
    else if (s.id === "richtwerte") main.innerHTML = seiteRichtwerte();
    else if (s.id === "alternativen") main.innerHTML = seiteAlternativen();
    else if (s.id === "g1" || s.id === "g2") main.innerHTML = seiteMonetaer(s.gruppe);
    else if (s.id === "q" || s.id === "e") main.innerHTML = seiteQualitativ(s.gruppe);
    else main.innerHTML = seiteErgebnis();
    aktualisiereBerechnungen();
  }

  function aktualisiereBerechnungen() {
    const s = SCHRITTE.find((x) => x.id === ui.schritt);
    if (!s.gruppe || s.gruppe.typ !== 1) return;
    const alt = aktAlt(), anteil = ui.anteil;
    for (const el of $$("[data-calc]")) {
      const [art, nr] = el.dataset.calc.split(":");
      let v;
      if (art === "nom") v = nominal(alt, nr, anteil);
      else if (art === "bw") v = barwert(alt, findeKnoten(nr), anteil);
      else if (art === "g") v = gruppenSumme(alt, findeKnoten(nr), anteil);
      else if (art === "seite") v = nr === "ges" ? gruppenSumme(alt, s.gruppe, "hw") + gruppenSumme(alt, s.gruppe, "nh") : gruppenSumme(alt, s.gruppe, nr);
      el.textContent = (art === "nom" || art === "bw") && !v ? "" : eur(v);
      el.classList.toggle("neg", v < 0);
    }
  }

  // ---------- Ereignisse ----------
  function setzeProjektfeld(el) {
    const key = el.dataset.projekt;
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
    if (el.dataset.projekt !== undefined) return setzeProjektfeld(el);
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
      const alt = aktAlt(), an = ui.anteil, j = +el.dataset.j;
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
      if (f && j === f.ab) { fortAnwenden(e, an); aktualisiereZeile(el.dataset.nr); }
      aktualisiereBerechnungen(); speichern(); return;
    }
    if (el.dataset.risiko) {
      const v = zahlLesen(el.value);
      el.classList.toggle("ungueltig", Number.isNaN(v));
      if (Number.isNaN(v)) return;
      eintrag(aktAlt(), el.dataset.risiko)[ui.anteil === "hw" ? "rhw" : "rnh"] = v;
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

  function aktualisiereZeile(nr) {
    const e = aktAlt().m[nr];
    for (const inp of $$(`input[data-nr="${nr}"][data-j]`)) {
      if (inp !== document.activeElement) inp.value = zahlZeigen(e && e[ui.anteil][inp.dataset.j]);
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
      el.value = zahlZeigen(e && e[ui.anteil][el.dataset.j]);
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
    if (!(d.j || d.formel !== undefined || d.risiko || d.rwj || "zahl" in d || istName)) return;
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
    const jahr = +(el.dataset.j || (el.form && el.form.elements.ab && el.form.elements.ab.value) || jahre()[0]);
    const behaelter = el.closest("dialog") || document.body;
    if (!vs.box || vs.box.parentNode !== behaelter) { vorschlaegeSchliessen(); vs.box = document.createElement("div"); vs.box.id = "vorschlaege"; vs.box.setAttribute("role", "listbox"); behaelter.appendChild(vs.box); }
    if (vs.el !== el || vs.liste.map((r) => r.id).join() !== liste.map((r) => r.id).join()) vs.i = 0;
    Object.assign(vs, { el, liste, start: pos - praefix.length });
    const rect = el.getBoundingClientRect();
    vs.box.style.left = Math.min(rect.left, window.innerWidth - 380) + "px";
    vs.box.style.top = rect.bottom + 4 + "px";
    vs.box.innerHTML = `<div class="vs-kopf">Richtwerte für ${jahr}, ${ui.anteil === "hw" ? "haushaltswirksam" : "nicht haushaltswirksam"} · ↑↓ wählen, Enter übernehmen</div>` + liste.map((r, i) => {
      const x = richtwertImJahr(r, jahr, ui.anteil);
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

  document.addEventListener("focusin", (ev) => {
    const el = ev.target;
    if (el.dataset && el.dataset.j && !el.readOnly) {
      const e = aktAlt().m[el.dataset.nr];
      const fx = e && e.formel && e.formel[ui.anteil][el.dataset.j];
      if (fx) { el.value = fx; el.select(); }
    }
    const tr = ev.target.closest && ev.target.closest("tr.kr");
    if (!tr) return;
    $$("tr.kr.fokus").forEach((x) => x.classList.remove("fokus"));
    tr.classList.add("fokus");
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
    if (ev.key === "Escape" && el.dataset && el.dataset.notiz) { ev.preventDefault(); ui.notiz = null; neuZeichnen(); return; }
    if (vs.box && vs.el === el) {
      if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
        ev.preventDefault();
        vs.i = (vs.i + (ev.key === "ArrowDown" ? 1 : -1) + vs.liste.length) % vs.liste.length;
        return vorschlaegeZeigen(el, true);
      }
      if (ev.key === "Enter" || ev.key === "Tab") { ev.preventDefault(); ev.stopPropagation(); return vorschlagUebernehmen(vs.i); }
      if (ev.key === "Escape") { ev.preventDefault(); return vorschlaegeSchliessen(); }
    }
    if (ev.key === " " && ev.ctrlKey && el.dataset && (el.dataset.j || el.dataset.formel !== undefined)) { ev.preventDefault(); return vorschlaegeZeigen(el, true); }
    if (el.readOnly && el.dataset && el.dataset.j && ev.key.length === 1 && !ev.ctrlKey && !ev.metaKey) {
      hinweis("Dieser Wert wird fortgeschrieben. Ändern Sie den Betrag im Ausgangsjahr oder die Fortschreibung über ↦.");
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
    if (d.schritt) return geheZu(d.schritt);
    if (d.alt !== undefined) { ui.alt = +d.alt; return render(); }
    if (d.anteil) { ui.anteil = d.anteil; return render(); }
    if (d.fort) return oeffneFortDialog(d.fort);
    if (d.notizedit) {
      const nr = d.notizedit;
      ui.notiz = ui.notiz === nr ? null : nr;
      neuZeichnen();
      const ta = ui.notiz && $(`textarea[data-notiz="${nr}"]`);
      if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
      return;
    }
    if (d.notizgehe) {
      const nr = d.notizgehe;
      geheZu(SCHRITT_VON_NR[nr.split(".")[0]]);
      ui.alt = +d.i; ui.notiz = nr; render();
      const ta = $(`textarea[data-notiz="${nr}"]`);
      if (ta) { ta.scrollIntoView({ block: "center" }); ta.focus(); }
      return;
    }
    if (d.hilfe) {
      const s = SCHRITTE.find((x) => x.id === ui.schritt);
      if (s.gruppe && s.gruppe.typ === 1) { ui.hilfe = ui.hilfe === d.hilfe ? null : d.hilfe; const y = window.scrollY; render(); window.scrollTo(0, y); return; }
      return zeigeHilfe(d.hilfe);
    }
    if (d.punkt !== undefined) {
      const alt = aktAlt(), v = +d.punkt;
      if (alt.p[d.nr] === v) delete alt.p[d.nr]; else alt.p[d.nr] = v;
      ui.hilfe = d.nr; speichern();
      const y = window.scrollY; render(); window.scrollTo(0, y);
      const btn = $(`.skala button[data-nr="${d.nr}"][data-punkt="${v}"]`); if (btn) btn.focus({ preventScroll: true });
      return;
    }
    switch (d.aktion) {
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
        if (confirm(`Richtwert „${r.name}“ löschen?`)) { S.richtwerte.splice(+d.i, 1); speichern(); neuZeichnen(); }
        return;
      }
      case "alt-neu": S.alternativen.push(neueAlternative("Alternative " + (S.alternativen.length + 1))); speichern(); return render();
      case "alt-kopieren": {
        const k = JSON.parse(JSON.stringify(S.alternativen[+d.i]));
        k.id = neueId(); k.name = k.name + " (Kopie)";
        S.alternativen.splice(+d.i + 1, 0, k); speichern(); return render();
      }
      case "alt-loeschen":
        if (confirm(`„${S.alternativen[+d.i].name}“ mit allen Eingaben löschen?`)) { S.alternativen.splice(+d.i, 1); ui.alt = 0; speichern(); render(); }
        return;
      case "neu":
        if (confirm("Neues Projekt beginnen? Nicht als Datei gespeicherte Eingaben gehen verloren.")) { S = neuesProjekt(); ui.alt = 0; speichern(); geheZu("projekt"); }
        return;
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
        <label><input type="checkbox" name="zins" ${zinsLeer ? "checked" : ""}> Kalkulationszinssatz ${zahlZeigen(PSK.zins)} % ins Projekt übernehmen${zinsLeer ? "" : ` (derzeit ${h(zahlZeigen(+S.projekt.zinssatz))} %)`}</label></div>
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
      if (fe.zins.checked) S.projekt.zinssatz = PSK.zins;
      dlg.close(); neuBerechnen(); speichern(); neuZeichnen();
      hinweis(`${liste.length} Richtwerte eingetragen (${neu} neu, ${liste.length - neu} aktualisiert)${fe.zins.checked ? `, Zinssatz ${zahlZeigen(PSK.zins)} %` : ""}.`);
    });
    dlg.addEventListener("click", (ev) => { if (ev.target.closest('[data-dlg="abbrechen"]')) dlg.close(); });
    dlg.addEventListener("close", () => dlg.remove());
    vorschau(); dlg.showModal();
  }

  function oeffneFortDialog(nr) {
    const alt = aktAlt(), an = ui.anteil, k = findeKnoten(nr), J = jahre();
    const e = eintrag(alt, nr), f = fortRegel(e, an);
    const ersterMitWert = J.find((j) => +e[an][j]);
    const ab0 = f ? f.ab : ersterMitWert ?? J[0];
    const startText = (j) => e.formel[an][j] || zahlZeigen(e[an][j]);
    let dlg = $("#fortdialog");
    if (dlg) dlg.remove();
    dlg = document.createElement("dialog");
    dlg.id = "fortdialog";
    dlg.innerHTML = `<form class="dialog" method="dialog">
      <h2>Periodisch fortschreiben</h2>
      <p class="untertitel"><span class="knr">${k.nr}</span> ${h(k.titel)} · ${an === "hw" ? "haushaltswirksam" : "nicht haushaltswirksam"} · ${h(alt.name)}</p>
      <div class="raster2">
        <label class="feld"><span>Ausgangsjahr</span><select name="ab">${J.slice(0, -1).map((j) => `<option ${j === ab0 ? "selected" : ""}>${j}</option>`).join("")}</select></label>
        <label class="feld"><span>Fortschreiben bis einschließlich</span><select name="bis">${J.slice(1).map((j) => `<option ${j === (f ? f.bis : J.at(-1)) ? "selected" : ""}>${j}</option>`).join("")}</select></label>
      </div>
      <label class="feld"><span>Betrag im Ausgangsjahr (€)</span><input name="betrag" data-formel autocomplete="off" value="${h(startText(ab0))}" placeholder="z. B. 40.000 oder =12*3500">
        <small>Zahl oder Formel. Enthält die Formel Richtwerte, wird sie in jedem Jahr mit dem Richtwert dieses Jahres gerechnet.</small></label>
      <label class="feld"><span>Jährliche Veränderung (%)</span><input name="p" data-zahl autocomplete="off" value="${h(zahlZeigen(f ? f.p : 0))}">
        <small>Zum Beispiel 2 für eine Preissteigerung von 2 % pro Jahr, 0 für gleichbleibende Beträge, negative Werte für sinkende Kosten.</small></label>
      <div class="vorschau" aria-live="polite"></div>
      <div class="dialog-knoepfe">
        ${f ? `<button type="button" class="btn gefahr" data-dlg="entfernen" title="Die Beträge bleiben als feste Werte stehen">Fortschreibung aufheben</button>` : ""}
        <span class="platz"></span>
        <button type="button" class="btn" data-dlg="abbrechen">Abbrechen</button>
        <button type="submit" class="btn primaer">Übernehmen</button>
      </div></form>`;
    document.body.appendChild(dlg);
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
      dlg.close(); speichern(); neuZeichnen();
      hinweis(`Fortgeschrieben: ${x.ab}–${x.bis}, ${zahlZeigen(x.p)} % pro Jahr.`);
    });
    dlg.addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-dlg]");
      if (!b) return;
      if (b.dataset.dlg === "entfernen") { e.fort[an] = null; speichern(); neuZeichnen(); hinweis("Fortschreibung aufgehoben – die Beträge bleiben als feste Werte stehen."); }
      dlg.close();
    });
    dlg.addEventListener("close", () => dlg.remove());
    vorschau();
    dlg.showModal();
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
  }
  $("#dateiwahl").addEventListener("change", async (ev) => {
    const f = ev.target.files[0];
    ev.target.value = "";
    if (!f) return;
    try {
      S = pruefen(JSON.parse(await f.text()));
      neuBerechnen();
      ui.alt = 0; speichern(); geheZu("ergebnis");
    } catch (e) { alert("Die Datei konnte nicht geöffnet werden: " + e.message); }
  });

  // ---------- Excel ----------
  function exportiereExcel() {
    const X = window.WibeXlsx, sp = X.spalte;
    const J = jahre(), p = S.projekt;
    const vergeben = new Set(["übersicht", "nutzwerte", "richtwerte"]);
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
      z.push([{ v: "Monetäre Bewertung – " + alt.name, s: "titel" }]);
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
                    try { return { f: `(${formelExcel(sf, rwRef(j, an))})*(1+${fo.p / 100})^${j - fo.ab}`, v, s: "eur" }; } catch (err) { /* unten als Kette */ }
                  }
                  return { f: `${jSp(ji - 1)}${r}*(1+${fo.p / 100})`, v, s: "eur" };
                }
                const fx = e && e.formel && e.formel[an][j];
                if (fx) { try { return { f: formelExcel(fx, rwRef(j, an)), v, s: "eur" }; } catch (err) { /* als Wert exportieren */ } }
                return { v, s: "eur" };
              }),
              { v: risiko, s: "prozent" },
              { f: `SUM(${jSp(0)}${r}:${jSp(J.length - 1)}${r})`, v: nominal(alt, c.nr, an), s: "eur" },
              { f: `${vz}SUMPRODUCT(${jSp(0)}${r}:${jSp(J.length - 1)}${r},${jSp(0)}$${faktorZeile}:${jSp(J.length - 1)}$${faktorZeile})`, v: barwert(alt, c, an), s: "eur" },
              { f: `${sp(cBw)}${r}*(1${c.kosten ? "+" : "-"}${sp(cR)}${r})`, v: barwertRisiko(alt, c, an), s: "eur" },
            ]);
          });
        });
      };
      [GRUPPE_ENTWICKLUNG, GRUPPE_BETRIEB].forEach((g) => gruppeSchreiben(g, 0));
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
      nz.push(["", { v: g.kennwert, s: "fett" }, { v: g.titel + " (max. 1000)", s: "fett" }, "", ...S.alternativen.flatMap((a, ai) => {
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
      ["Kriterienkatalog", K.name], ["Betrachtungszeitraum", `${J[0]}–${J.at(-1)}`], ["Bezugsjahr", +p.basisjahr || jetzt],
      ["Kalkulationszinssatz", { v: zins(), s: "prozent" }], ["Abzinsung", p.abzinsung ? "ja" : "nein"],
      ["Erstellt am", new Date().toLocaleDateString("de-DE")], ["Erstellt mit", "WiBe-App " + window.WIBE_VERSION]].forEach(([a, b]) => u.push([{ v: a, s: "fett" }, b]));
    u.push([]);
    u.push(["Kennwert", ...S.alternativen.map((a) => a.name)].map((v) => ({ v, s: "kopf" })));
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
    // Notizen
    const { posten } = notizenUebersicht();
    if (posten.length) {
      const nt = [[{ v: "Notizen", s: "titel" }], [], ["Bereich", "Alternative", "Nr.", "Gegenstand", "Notiz"].map((v) => ({ v, s: "kopf" }))];
      posten.forEach((x) => nt.push([x.art, x.alt || (x.art === "Alternative" ? x.titel : ""), x.nr || "", x.art === "Kriterium" ? x.titel.replace(/^\S+\s*/, "") : x.titel, { v: x.text, s: "wrap" }]));
      blaetter.push({ name: "Notizen", zeilen: nt, breiten: [13, 24, 10, 46, 110], fixiert: [1, 3] });
    }
    blaetter.push({ name: "Nutzwerte", zeilen: nz, breiten: [8, 10, 60, 9, ...S.alternativen.flatMap(() => [14, 14])], fixiert: [3, 3] });
    herunterladen(X.erzeugeXlsx(blaetter), dateiname(".xlsx"));
  }

  // ---------- Start ----------
  $("#katalogname").textContent = K.name;
  $("#version").textContent = "v" + window.WIBE_VERSION;
  neuBerechnen();
  window.addEventListener("beforeunload", () => { try { localStorage.setItem(SPEICHER_SCHLUESSEL, JSON.stringify(S)); } catch (e) {} });
  render();

  // Für Tests
  window.WibeApp = { get zustand() { return S; }, set zustand(v) { S = pruefen(v); render(); }, kennzahlen, exportiereExcel, geheZu };
})();
