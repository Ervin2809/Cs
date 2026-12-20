import { esc } from "./html.js";

const PAD = 4;
const f = (n) => (Number.isFinite(n) ? +n.toFixed(1) : 0);

function skala(values, h) {
  const angka = values.map((v) => (Number.isFinite(v) ? v : 0));
  const min = Math.min(0, ...angka);
  const max = Math.max(0, ...angka);
  const range = max - min || 1;
  const y = (v) => f(h - PAD - ((v - min) / range) * (h - 2 * PAD));
  return { angka, y, y0: y(0) };
}

function bungkus(body, { width, height, warna, label }) {
  const gaya = warna ? ` style="color:${esc(warna)}"` : "";
  const aria = label ? ` role="img" aria-label="${esc(label)}"` : "";
  return `<svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none"${aria}${gaya}>${body}</svg>`;
}

export function areaChartSvg(values, opts) {
  const { width, height } = opts;
  const { angka, y, y0 } = skala(values, height);
  const garis0 = `<line class="nol" x1="${PAD}" x2="${width - PAD}" y1="${y0}" y2="${y0}"/>`;
  if (!angka.length) return bungkus(garis0, opts);
  const n = angka.length;
  const x = (i) => f(n === 1 ? width / 2 : PAD + (i * (width - 2 * PAD)) / (n - 1));
  const titik = angka.map((v, i) => `${x(i)},${y(v)}`);
  const garis = "M" + titik.join(" L");
  const area = `${garis} L${x(n - 1)},${y0} L${x(0)},${y0} Z`;
  return bungkus(`${garis0}<path class="area" d="${area}"/><path class="garis" d="${garis}"/>`, opts);
}

export function barChartSvg(values, opts) {
  const { width, height, labels = [] } = opts;
  const { angka, y, y0 } = skala(values, height);
  const n = angka.length || 1;
  const slot = (width - 2 * PAD) / n;
  const lebar = f(Math.max(1, slot * 0.7));
  const batang = angka.map((v, i) => {
    const x = f(PAD + i * slot + (slot - lebar) / 2);
    const yv = y(v);
    const top = v >= 0 ? yv : y0;
    const tinggi = f(Math.max(0, Math.abs(y0 - yv)));
    const nama = labels[i] !== undefined ? `${esc(labels[i])}: ` : "";
    return `<rect class="${v < 0 ? "neg" : "pos"}" x="${x}" y="${top}" width="${lebar}" height="${tinggi}"><title>${nama}${esc(v)}</title></rect>`;
  });
  const garis0 = `<line class="nol" x1="${PAD}" x2="${width - PAD}" y1="${y0}" y2="${y0}"/>`;
  return bungkus(garis0 + batang.join(""), opts);
}
