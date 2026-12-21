async function perkiraan(api, markup) {
  const rows = await api.select("product_packages", { select: "sku,harga" });
  const map = {};
  for (const r of rows) {
    const harga = Number(r.harga);
    if (r.sku && harga > 0) map[r.sku] = Math.round(harga / (1 + markup / 100));
  }
  return { map, sumber: "perkiraan", markup };
}

// Modal asli dari katalog worker Drip; bila tak terjangkau (atau mode konektor) memakai perkiraan harga jual / (1 + markup).
export async function muatModal(api, { markup = 30 } = {}) {
  if (api.mode === "mcp") return perkiraan(api, markup);
  try {
    const d = await api.drip("catalog");
    const map = {};
    for (const p of d?.products ?? []) {
      for (const i of p.items ?? []) {
        if (i && i.sku && Number.isFinite(Number(i.cost))) map[i.sku] = Number(i.cost);
      }
    }
    return { map, sumber: "drip" };
  } catch (e) {
    const r = await perkiraan(api, markup);
    return { ...r, peringatan: `Modal asli dari Drip tidak bisa diambil (${e.message}). Memakai perkiraan dari harga jual.` };
  }
}

export async function muatSaldoDrip(api) {
  if (api.mode === "mcp") return null;
  try {
    const d = await api.drip("balance");
    return { usd: Number(d.usd), idr: Number(d.idr) };
  } catch {
    return null;
  }
}

// Simpan harga jual manual / sembunyikan produk Drip. Mode REST lewat worker /admin/save, mode konektor langsung ke tabel drip_overrides
// (tabel yang sama yang ditulis worker).
export async function simpanOverride(api, { key, price, hidden }) {
  if (typeof key !== "string" || !/^(P:)?[A-Za-z0-9._ -]{1,120}$/.test(key)) throw new Error("Kunci tidak valid.");
  if (price !== null && !(Number.isInteger(price) && price >= 1 && price <= 100000000)) {
    throw new Error("Harga harus angka bulat Rp1 sampai Rp100.000.000.");
  }
  if (api.mode === "mcp") {
    await api.remove("drip_overrides", { key });
    if (price !== null || hidden) await api.insert("drip_overrides", { key, price, hidden: !!hidden, updated_at: new Date().toISOString() });
    return;
  }
  await api.drip("save", { items: [{ key, price, hidden: hidden === true }] });
}
