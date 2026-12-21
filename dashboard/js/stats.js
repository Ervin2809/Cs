import { BULAN } from "./format.js";

const angka = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const lunas = (o) => o.status === "lunas";

export function tambahModal(orders, costBySku) {
  return orders.map((o) => {
    const cost = costBySku ? costBySku[o.sku] : undefined;
    if (!lunas(o) || typeof cost !== "number" || !Number.isFinite(cost)) return { ...o, modal: null, untung: null };
    const modal = angka(o.jumlah) * cost;
    return { ...o, modal, untung: angka(o.total) - modal };
  });
}

export function ringkasan(orders, topups, users, now) {
  let omzet = 0, modal = 0, untung = 0, rugi = 0, orderLunas = 0, orderMenunggu = 0, orderTanpaModal = 0;
  for (const o of orders) {
    if (o.status === "menunggu") orderMenunggu++;
    if (!lunas(o)) continue;
    orderLunas++;
    omzet += angka(o.total);
    if (o.modal == null || o.untung == null) { orderTanpaModal++; continue; }
    modal += o.modal;
    untung += o.untung;
    if (o.untung < 0) rugi += -o.untung;
  }
  const topupLunas = topups.filter(lunas).reduce((a, t) => a + angka(t.nominal), 0);
  const batas = now.getTime() - 24 * 3600 * 1000;
  const userBaru24j = users.filter((u) => {
    const t = new Date(u.created_at).getTime();
    return t >= batas && t <= now.getTime();
  }).length;
  return { omzet, modal, untung, rugi, orderLunas, orderMenunggu, orderTanpaModal, topupLunas, userBaru24j };
}

const dua = (n) => String(n).padStart(2, "0");
const awalHari = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

function nilaiBaris(r, field) {
  if (field === null) return 1;
  if (r.status !== undefined && r.status !== "lunas") return 0;
  if (field === "rugi") return r.untung < 0 ? -r.untung : 0;
  return angka(r[field]);
}

export function seri(rows, field, mode, now) {
  const jam = "jam" in mode;
  const n = jam ? mode.jam : mode.hari;
  const out = [];
  let awal;
  if (jam) {
    const sekarang = new Date(now); sekarang.setMinutes(0, 0, 0);
    awal = sekarang.getTime() - (n - 1) * 3600000;
    for (let i = 0; i < n; i++) out.push({ label: `${dua(new Date(awal + i * 3600000).getHours())}:00`, nilai: 0 });
  } else {
    const h0 = awalHari(now);
    awal = new Date(h0.getFullYear(), h0.getMonth(), h0.getDate() - (n - 1));
    for (let i = 0; i < n; i++) {
      const d = new Date(awal.getFullYear(), awal.getMonth(), awal.getDate() + i);
      out.push({ label: `${d.getDate()} ${BULAN[d.getMonth()]}`, nilai: 0 });
    }
  }
  for (const r of rows) {
    const t = new Date(r.created_at);
    if (Number.isNaN(t.getTime())) continue;
    const idx = jam ? Math.floor((t.getTime() - awal) / 3600000) : Math.round((awalHari(t) - awal) / 86400000);
    if (idx < 0 || idx >= n) continue;
    out[idx].nilai += nilaiBaris(r, field);
  }
  return out;
}

export function hitungAkun(profiles, orders, topups) {
  const web = (app, idKey, saldoKey) => ({
    terdaftar: profiles.filter((p) => p[idKey]).length,
    aktif: 0,
    bersaldo: profiles.filter((p) => angka(p[saldoKey]) > 0).length,
    totalSaldo: profiles.reduce((a, p) => a + Math.max(0, angka(p[saldoKey])), 0),
  });
  const aktif = { ALSTORE: new Set(), ALXITTER: new Set() };
  for (const r of [...orders, ...topups]) {
    if (r.status === "batal" || !aktif[r.app]) continue;
    aktif[r.app].add(r.user_id);
  }
  const ids = new Set(profiles.map((p) => p.id));
  const sa = [...aktif.ALSTORE].filter((id) => ids.has(id));
  const xa = [...aktif.ALXITTER].filter((id) => ids.has(id));
  const A = web("ALSTORE", "alstore_user_id", "saldo_alstore");
  const X = web("ALXITTER", "alxitter_user_id", "saldo_alxitter");
  A.aktif = sa.length;
  X.aktif = xa.length;
  const diDua = sa.filter((id) => aktif.ALXITTER.has(id)).length;
  return {
    ALSTORE: A,
    ALXITTER: X,
    gabungan: { orangUnik: profiles.length, diDuaWeb: diDua, hanyaAlstore: sa.length - diDua, hanyaAlxitter: xa.length - diDua },
  };
}
