import { esc } from "./html.js";

function teks(c, row) {
  const v = row[c.key];
  const t = c.format ? c.format(v, row) : v;
  return t === null || t === undefined || t === "" ? "-" : String(t);
}

export function renderTable(columns, rows) {
  if (!rows.length) return '<p class="kosong">Belum ada data.</p>';
  const kepala = columns.map((c) => `<th>${esc(c.label)}</th>`).join("");
  const kelas = (c, row) => (c.cls ? esc(c.cls(row[c.key], row)) : "");
  const baris = rows
    .map((row) => `<tr>${columns.map((c) => `<td class="${kelas(c, row)}">${esc(teks(c, row))}</td>`).join("")}</tr>`)
    .join("");
  const kartu = rows
    .map((row) => `<div class="kartu">${columns
      .map((c) => `<div class="kb"><span class="kl">${esc(c.label)}</span><span class="kv ${kelas(c, row)}">${esc(teks(c, row))}</span></div>`)
      .join("")}</div>`)
    .join("");
  return `<div class="tabel"><table><thead><tr>${kepala}</tr></thead><tbody>${baris}</tbody></table><div class="kartu-daftar">${kartu}</div></div>`;
}
