// Minimaler .xlsx-Schreiber ohne Fremdbibliotheken (ZIP ohne Kompression).
// Zelle: Zahl | Text | null | {v, f, s}  mit f = Formel ohne "=", s = Stilname.
(function () {
  "use strict";

  const STILE = { std: 0, fett: 1, eur: 2, eurFett: 3, kopf: 4, prozent: 5, titel: 6, faktor: 7, zahl: 8, wrap: 9 };

  const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="3">
<numFmt numFmtId="164" formatCode="#,##0.00\\ &quot;€&quot;;[Red]\\-#,##0.00\\ &quot;€&quot;"/>
<numFmt numFmtId="165" formatCode="0.0%"/>
<numFmt numFmtId="166" formatCode="0.0000"/>
</numFmts>
<fonts count="3">
<font><sz val="11"/><name val="Calibri"/></font>
<font><b/><sz val="11"/><name val="Calibri"/></font>
<font><b/><sz val="14"/><name val="Calibri"/></font>
</fonts>
<fills count="3">
<fill><patternFill patternType="none"/></fill>
<fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFE8EEF6"/><bgColor indexed="64"/></patternFill></fill>
</fills>
<borders count="2">
<border><left/><right/><top/><bottom/><diagonal/></border>
<border><left/><right/><top/><bottom style="thin"><color rgb="FF8899AA"/></bottom><diagonal/></border>
</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="10">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="164" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment wrapText="1" vertical="center"/></xf>
<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="166" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Standard" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function spalte(i) { // 0 -> A
    let s = "";
    i += 1;
    while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); }
    return s;
  }

  function zelleXml(z, ref) {
    if (z === null || z === undefined || z === "") return "";
    if (typeof z !== "object") z = { v: z };
    const s = STILE[z.s || "std"] || 0;
    const sAttr = s ? ` s="${s}"` : "";
    if (z.f) {
      const v = typeof z.v === "number" && isFinite(z.v) ? `<v>${z.v}</v>` : "";
      return `<c r="${ref}"${sAttr}><f>${esc(z.f)}</f>${v}</c>`;
    }
    if (typeof z.v === "number") return isFinite(z.v) ? `<c r="${ref}"${sAttr}><v>${z.v}</v></c>` : "";
    if (z.v === undefined || z.v === null) return s ? `<c r="${ref}"${sAttr}/>` : "";
    return `<c r="${ref}"${sAttr} t="inlineStr"><is><t xml:space="preserve">${esc(z.v)}</t></is></c>`;
  }

  function blattXml(blatt) {
    const breiten = blatt.breiten || [];
    const cols = breiten.length
      ? "<cols>" + breiten.map((b, i) => `<col min="${i + 1}" max="${i + 1}" width="${b}" customWidth="1"/>`).join("") + "</cols>"
      : "";
    const fix = blatt.fixiert
      ? `<sheetViews><sheetView workbookViewId="0"><pane xSplit="${blatt.fixiert[0]}" ySplit="${blatt.fixiert[1]}" topLeftCell="${spalte(blatt.fixiert[0])}${blatt.fixiert[1] + 1}" activePane="bottomRight" state="frozen"/></sheetView></sheetViews>`
      : "";
    const zeilen = blatt.zeilen.map((zeile, r) => {
      const zellen = (zeile || []).map((z, c) => zelleXml(z, spalte(c) + (r + 1))).join("");
      return zellen ? `<row r="${r + 1}">${zellen}</row>` : "";
    }).join("");
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${fix}${cols}<sheetData>${zeilen}</sheetData></worksheet>`;
  }

  function blattName(n, vergeben) {
    let s = String(n).replace(/[\[\]:*?\/\\]/g, " ").slice(0, 31) || "Blatt";
    let b = s, i = 2;
    while (vergeben.has(b.toLowerCase())) { const suf = " (" + i++ + ")"; b = s.slice(0, 31 - suf.length) + suf; }
    vergeben.add(b.toLowerCase());
    return b;
  }

  // ---- ZIP (Methode "stored") ----
  const CRC_TAB = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  function crc32(b) { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC_TAB[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

  function zip(dateien) { // [{name, text}]
    const enc = new TextEncoder();
    const teile = [], zentral = [];
    let offset = 0;
    for (const d of dateien) {
      const name = enc.encode(d.name), data = enc.encode(d.text), crc = crc32(data);
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true);
      lh.setUint16(8, 0, true); lh.setUint16(10, 0, true); lh.setUint16(12, 0x21, true);
      lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true);
      lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
      teile.push(new Uint8Array(lh.buffer), name, data);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true);
      ch.setUint16(10, 0, true); ch.setUint16(12, 0, true); ch.setUint16(14, 0x21, true);
      ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true);
      ch.setUint16(28, name.length, true); ch.setUint32(42, offset, true);
      zentral.push(new Uint8Array(ch.buffer), name);
      offset += 30 + name.length + data.length;
    }
    const zGroesse = zentral.reduce((a, b) => a + b.length, 0);
    const ende = new DataView(new ArrayBuffer(22));
    ende.setUint32(0, 0x06054b50, true); ende.setUint16(8, dateien.length, true); ende.setUint16(10, dateien.length, true);
    ende.setUint32(12, zGroesse, true); ende.setUint32(16, offset, true);
    return new Blob([...teile, ...zentral, new Uint8Array(ende.buffer)], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
  }

  function erzeugeXlsx(blaetter) {
    const vergeben = new Set();
    const namen = blaetter.map((b) => blattName(b.name, vergeben));
    const dateien = [
      { name: "[Content_Types].xml", text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${blaetter.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>` },
      { name: "_rels/.rels", text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
      { name: "xl/workbook.xml", text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${namen.map((n, i) => `<sheet name="${esc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>` },
      { name: "xl/_rels/workbook.xml.rels", text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${blaetter.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${blaetter.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
      { name: "xl/styles.xml", text: STYLES_XML },
      ...blaetter.map((b, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, text: blattXml(b) })),
    ];
    return zip(dateien);
  }

  window.WibeXlsx = { erzeugeXlsx, spalte };
})();
