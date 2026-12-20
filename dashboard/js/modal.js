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
