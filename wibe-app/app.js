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
      alternativen: [neueAlternative("Alternative 1")],
    };
  }

  let S = laden() || neuesProjekt();
  const ui = { schritt: "projekt", alt: 0, anteil: "hw", hilfe: null };

  function laden() {
    try { const t = localStorage.getItem(SPEICHER_SCHLUESSEL); return t ? pruefen(JSON.parse(t)) : null; } catch (e) { return null; }
  }
  function pruefen(d) {
    if (!d || !d.projekt || !Array.isArray(d.alternativen) || !d.alternativen.length) throw new Error("Keine gültige WiBe-Projektdatei.");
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

  // ---------- Berechnung ----------
  const jahre = () => Array.from({ length: Math.max(1, +S.projekt.jahre || 1) }, (_, i) => (+S.projekt.startjahr || jetzt) + i);
  const zins = () => (+S.projekt.zinssatz || 0) / 100;
  const abzinsfaktor = (j) => (S.projekt.abzinsung ? 1 / Math.pow(1 + zins(), j - (+S.projekt.basisjahr || jetzt)) : 1);

  function eintrag(alt, nr) { return alt.m[nr] || (alt.m[nr] = { hw: {}, nh: {}, rhw: null, rnh: null }); }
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
    if (s.id === "alternativen") return { text: alts.length + (alts.length === 1 ? " Alternative" : " Alternativen"), ok: alts.length > 0 };
    if (s.id === "g1" || s.id === "g2") {
      const kr = alleKriterien(s.gruppe);
      const n = alts.reduce((a, alt) => a + kr.filter((k) => hatWerte(alt, k.nr)).length, 0);
      return { text: n ? n + " Positionen erfasst" : "noch leer", ok: n > 0 };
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
    ui.schritt = id; ui.hilfe = null;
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
        <dl class="mini"><div><dt>Kapitalwert</dt><dd class="${kz.kw < 0 ? "neg" : ""}">${eur(kz.kw)}</dd></div>
          <div><dt>${h(GRUPPE_Q.kennwert)}</dt><dd>${kz.q.wert}</dd></div><div><dt>${h(GRUPPE_E.kennwert)}</dt><dd>${kz.e.wert}</dd></div></dl>
      </section>`;
    }).join("")}</div>
    <button class="btn" data-aktion="alt-neu">+ Alternative hinzufügen</button>
    ${weiterZurueck()}`;
  }

  function seiteMonetaer(gruppe) {
    const alt = aktAlt(), J = jahre(), anteil = ui.anteil;
    const sp = J.length + 4;
    const zeilen = (g, tiefe) => g.kinder.map((c) => {
      if (c.art === "gruppe") {
        return `<tr class="zw t${tiefe}"><th colspan="${sp}" scope="rowgroup"><span class="knr">${c.nr}</span> ${h(c.titel)}</th></tr>${zeilen(c, tiefe + 1)}`;
      }
      const e = alt.m[c.nr];
      const r = e ? e[anteil === "hw" ? "rhw" : "rnh"] : null;
      return `<tr class="kr ${ui.hilfe === c.nr ? "fokus" : ""}" data-nr="${c.nr}">
        <th scope="row"><button class="krname" data-hilfe="${c.nr}" aria-expanded="${ui.hilfe === c.nr}" title="Erläuterung ein-/ausblenden"><span class="knr">${c.nr}</span> ${h(c.titel)} <span class="info-i" aria-hidden="true">i</span></button>
          <span class="tag ${c.kosten ? "kosten" : "nutzen"}">${c.kosten ? "Kosten" : "Nutzen"}</span></th>
        ${J.map((j) => `<td><input class="zahl" inputmode="decimal" data-nr="${c.nr}" data-j="${j}" value="${h(zahlZeigen(e && e[anteil][j]))}" aria-label="${h(c.titel)} ${j}"></td>`).join("")}
        <td><input class="zahl risiko" inputmode="decimal" data-risiko="${c.nr}" value="${h(zahlZeigen(r))}" aria-label="Risiko in Prozent ${h(c.titel)}" placeholder="–"></td>
        <td class="summe" data-calc="nom:${c.nr}"></td><td class="summe bw" data-calc="bw:${c.nr}"></td></tr>
        ${ui.hilfe === c.nr ? `<tr class="info"><td colspan="${sp}"><div class="hilfetext">${c.info ? absaetze(c.info) : "<p>Für dieses Kriterium enthält der Katalog keine Erläuterung.</p>"}</div></td></tr>` : ""}`;
    }).join("");

    const karten = gruppe.kinder.map((c) => {
      const inhalt = c.art === "gruppe" ? zeilen(c, 0) : zeilen({ kinder: [c] }, 0);
      return `<section class="karte tabelle-karte">
        <div class="karte-kopf"><h2><span class="knr">${c.nr}</span> ${h(c.titel)}</h2>
          <div class="zwsumme">Barwert <strong data-calc="g:${c.nr}"></strong></div></div>
        <div class="scroll"><table class="erfassung">
          <thead><tr><th scope="col" class="krsp">Kriterium</th>${J.map((j) => `<th scope="col">${j}</th>`).join("")}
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
      <p class="hinweis klein">Beträge in Euro je Jahr (nominal), gerade angezeigt: <strong>${anteil === "hw" ? "haushaltswirksam" : "nicht haushaltswirksam"}</strong>. Mit <kbd>Enter</kbd> geht es zur nächsten Zeile. Ein Klick auf ein Kriterium blendet die Erläuterung aus dem Katalog ein.</p>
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
        <p class="qtext">${h(optionsText(k, v))}</p></div>`;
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
      <section class="karte export"><div><h2>Export</h2><p>Excel-Arbeitsmappe mit Übersicht, allen monetären Eingaben je Alternative und der Nutzwertbewertung. Summen und Barwerte stehen als Formeln in der Datei.</p></div>
        <button class="btn primaer gross" data-aktion="excel">Excel-Datei erstellen</button></section>
      ${weiterZurueck()}`;
  }

  // ---------- Rendering ----------
  function render() {
    renderNav();
    const s = SCHRITTE.find((x) => x.id === ui.schritt);
    const main = $("#inhalt");
    if (s.id === "projekt") main.innerHTML = seiteProjekt();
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
    if (el.dataset.altfeld) {
      S.alternativen[+el.dataset.i][el.dataset.altfeld] = el.value;
      speichern(); renderNav(); return;
    }
    if (el.dataset.j || el.dataset.risiko) {
      const v = zahlLesen(el.value);
      el.classList.toggle("ungueltig", Number.isNaN(v));
      if (Number.isNaN(v)) return;
      if (el.dataset.risiko) eintrag(aktAlt(), el.dataset.risiko)[ui.anteil === "hw" ? "rhw" : "rnh"] = v;
      else {
        const e = eintrag(aktAlt(), el.dataset.nr);
        if (v === null) delete e[ui.anteil][el.dataset.j]; else e[ui.anteil][el.dataset.j] = v;
      }
      aktualisiereBerechnungen(); speichern(); return;
    }
  });

  document.addEventListener("change", (ev) => {
    const el = ev.target;
    if (el.dataset.projekt === "startjahr" || el.dataset.projekt === "jahre" || el.dataset.projekt === "zinssatz" || el.dataset.projekt === "abzinsung") {
      if (el.dataset.projekt === "startjahr" && S.projekt.basisjahr === "") S.projekt.basisjahr = S.projekt.startjahr;
      render();
    }
  });

  document.addEventListener("focusout", (ev) => {
    const el = ev.target;
    if ((el.dataset.j || el.dataset.risiko || "zahl" in el.dataset) && !el.classList.contains("ungueltig")) el.value = zahlZeigen(zahlLesen(el.value));
  });

  document.addEventListener("focusin", (ev) => {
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

  // ---------- Dateien ----------
  const dateiname = (endung) => (S.projekt.name || "WiBe").replace(/[^\wäöüÄÖÜß\- ]+/g, "").trim().replace(/\s+/g, "_") + endung;
  function herunterladen(blob, name) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function dateiSpeichern() {
    herunterladen(new Blob([JSON.stringify(S, null, 1)], { type: "application/json" }), dateiname(".wibe.json"));
  }
  $("#dateiwahl").addEventListener("change", async (ev) => {
    const f = ev.target.files[0];
    ev.target.value = "";
    if (!f) return;
    try {
      S = pruefen(JSON.parse(await f.text()));
      ui.alt = 0; speichern(); geheZu("ergebnis");
    } catch (e) { alert("Die Datei konnte nicht geöffnet werden: " + e.message); }
  });

  // ---------- Excel ----------
  function exportiereExcel() {
    const X = window.WibeXlsx, sp = X.spalte;
    const J = jahre(), p = S.projekt;
    const vergeben = new Set(["übersicht", "nutzwerte"]);
    const blattname = (n) => {
      let b = n.replace(/[\[\]:*?\/\\]/g, " ").slice(0, 31), i = 2;
      while (vergeben.has(b.toLowerCase())) { const s = ` (${i++})`; b = n.replace(/[\[\]:*?\/\\]/g, " ").slice(0, 31 - s.length) + s; }
      vergeben.add(b.toLowerCase()); return b;
    };
    const ref = (blatt, zelle) => `'${blatt.replace(/'/g, "''")}'!${zelle}`;
    const blaetter = [];
    const kwRefs = [];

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
              ...J.map((j) => ({ v: betrag(alt, c.nr, an, j), s: "eur" })),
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
    [["Behörde / OE", p.behoerde], ["Projektleitung", p.projektleiter], ["Bearbeitung", p.bearbeiter], ["Kurzbeschreibung", p.bezeichnung],
      ["Kriterienkatalog", K.name], ["Betrachtungszeitraum", `${J[0]}–${J.at(-1)}`], ["Bezugsjahr", +p.basisjahr || jetzt],
      ["Kalkulationszinssatz", { v: zins(), s: "prozent" }], ["Abzinsung", p.abzinsung ? "ja" : "nein"],
      ["Erstellt am", new Date().toLocaleDateString("de-DE")]].forEach(([a, b]) => u.push([{ v: a, s: "fett" }, b]));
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
    blaetter.push({ name: "Nutzwerte", zeilen: nz, breiten: [8, 10, 60, 9, ...S.alternativen.flatMap(() => [14, 14])], fixiert: [3, 3] });
    herunterladen(X.erzeugeXlsx(blaetter), dateiname(".xlsx"));
  }

  // ---------- Start ----------
  $("#katalogname").textContent = K.name;
  window.addEventListener("beforeunload", () => { try { localStorage.setItem(SPEICHER_SCHLUESSEL, JSON.stringify(S)); } catch (e) {} });
  render();

  // Für Tests
  window.WibeApp = { get zustand() { return S; }, set zustand(v) { S = pruefen(v); render(); }, kennzahlen, exportiereExcel, geheZu };
})();
