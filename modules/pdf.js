// Tiny dependency-free PDF writer (text + rectangles, Helvetica, WinAnsi => å ä ö work). CSP-safe, works offline.
const W = 595, H = 842, M = 48;
const CP1252 = { "–": 0x96, "—": 0x97, "’": 0x92, "‘": 0x91, "“": 0x93, "”": 0x94, "•": 0x95, "…": 0x85, "€": 0x80, "·": 0xb7, "✓": 0x2b };

function esc(str) {
  let out = "";
  for (const ch of String(str)) {
    let c = CP1252[ch] ?? ch.codePointAt(0);
    if (c > 255) c = 0x3f; // unsupported -> ?
    if (c === 0x28 || c === 0x29 || c === 0x5c) out += "\\" + String.fromCharCode(c);
    else if (c < 32 || c > 126) out += "\\" + c.toString(8).padStart(3, "0");
    else out += String.fromCharCode(c);
  }
  return out;
}

export class Pdf {
  constructor() { this.pages = []; this.cur = null; this.newPage(); }
  newPage() { this.cur = { ops: [], y: H - M }; this.pages.push(this.cur); }
  need(h) { if (this.cur.y - h < M + 20) this.newPage(); }
  rect(x, y, w, h, [r, g, b]) { this.cur.ops.push(`${r} ${g} ${b} rg ${x} ${y} ${w} ${h} re f`); }
  textAt(x, y, text, { size = 10, bold = false, color = [0.1, 0.1, 0.1] } = {}) {
    this.cur.ops.push(`BT /${bold ? "F2" : "F1"} ${size} Tf ${color.join(" ")} rg ${x} ${y} Td (${esc(text)}) Tj ET`);
  }
  wrap(text, size, width, bold) {
    const cw = size * (bold ? 0.58 : 0.53);
    const max = Math.max(10, Math.floor(width / cw));
    const lines = [];
    for (const para of String(text).split("\n")) {
      let line = "";
      for (const word of para.split(/\s+/)) {
        if (!word) continue;
        if ((line + " " + word).trim().length > max) { if (line) lines.push(line); line = word; while (line.length > max) { lines.push(line.slice(0, max)); line = line.slice(max); } }
        else line = (line + " " + word).trim();
      }
      lines.push(line);
    }
    return lines;
  }
  para(text, { size = 10, bold = false, color, indent = 0, gap = 4 } = {}) {
    const lines = this.wrap(text, size, W - 2 * M - indent, bold);
    for (const l of lines) {
      this.need(size + 4);
      this.cur.y -= size + 2;
      this.textAt(M + indent, this.cur.y, l, { size, bold, color });
    }
    this.cur.y -= gap;
  }
  space(h) { this.cur.y -= h; }
  bytes() {
    const objs = [];
    const add = (s) => { objs.push(s); return objs.length; };
    add("<< /Type /Catalog /Pages 2 0 R >>");
    add(""); // pages placeholder
    add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
    add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
    const kids = [];
    const total = this.pages.length;
    this.pages.forEach((p, i) => {
      const footer = `BT /F1 8 Tf 0.45 0.5 0.55 rg ${M} 28 Td (${esc(`Cyberfort IT - cyberfortit.se - ${i + 1}/${total}`)}) Tj ET`;
      const content = [...p.ops, footer].join("\n");
      const cid = add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
      const pid = add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${cid} 0 R >>`);
      kids.push(`${pid} 0 R`);
    });
    objs[1] = `<< /Type /Pages /Kids [${kids.join(" ")}] /Count ${kids.length} >>`;
    let out = "%PDF-1.4\n";
    const offsets = [];
    objs.forEach((o, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xref = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
    offsets.forEach((o) => { out += `${String(o).padStart(10, "0")} 00000 n \n`; });
    out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
    const bytes = new Uint8Array(out.length);
    for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;
    return bytes;
  }
}

export const PDF_PAGE = { W, H, M };
