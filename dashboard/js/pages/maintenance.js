import { esc } from "../html.js";
import { toast, pesanGalat } from "../ui.js";
import { judul, tulis } from "./util.js";

const DEFAULT = {
  ALSTORE: "AL-STORE sedang dalam perbaikan. Silakan kembali beberapa saat lagi.",
  ALXITTER: "ALXITTER sedang dalam perbaikan. Silakan kembali beberapa saat lagi.",
};

export async function render(ctx) {
  const { api, el } = ctx;
  tulis(ctx, `${judul("Maintenance Mode", "Pengunjung tanpa login maupun member akan melihat halaman maintenance. Admin yang terverifikasi tetap bisa membuka website normal.")}
    <div class="grid-panel" id="mt-cards"><p class="kosong">Memuat pengaturan…</p></div>
    <p class="catatan">Pengaturan tersimpan langsung ke database dan berlaku untuk kedua website. Matikan kembali setelah perbaikan selesai.</p>`);
  const host = el.querySelector("#mt-cards");

  async function muat() {
    const rows = await api.select("site_maintenance", { select: "app,enabled,message,updated_at", order: "app.asc" });
    if (!ctx.aktif()) return;
    const map = Object.fromEntries(rows.map((r) => [r.app, r]));
    host.innerHTML = ["ALSTORE", "ALXITTER"].map((app) => {
      const row = map[app] || { app, enabled: false, message: DEFAULT[app] };
      const nama = app === "ALSTORE" ? "AL-STORE" : "ALXITTER";
      return `<section class="panel" data-app="${app}">
        <h2>${nama}</h2>
        <p><strong class="${row.enabled ? "neg" : "pos"}">${row.enabled ? "MAINTENANCE AKTIF" : "WEBSITE NORMAL"}</strong></p>
        <label>Pesan untuk pengunjung<textarea class="mt-message" rows="3" maxlength="240" style="display:block;width:100%;margin-top:5px;padding:9px;border:1px solid var(--garis);border-radius:8px;background:var(--kartu);color:var(--teks);font:inherit">${esc(row.message || DEFAULT[app])}</textarea></label>
        <div class="aksi">
          <button type="button" class="tombol bahaya mt-on" ${row.enabled ? "disabled" : ""}>Aktifkan maintenance</button>
          <button type="button" class="tombol sekunder mt-off" ${row.enabled ? "" : "disabled"}>Matikan maintenance</button>
        </div>
        <small>Terakhir diubah: ${row.updated_at ? esc(new Date(row.updated_at).toLocaleString("id-ID")) : "Belum ada"}</small>
      </section>`;
    }).join("");

    host.querySelectorAll("[data-app]").forEach((card) => {
      const app = card.dataset.app;
      async function simpan(enabled) {
        const on = card.querySelector(".mt-on");
        const off = card.querySelector(".mt-off");
        on.disabled = true; off.disabled = true;
        try {
          const message = card.querySelector(".mt-message").value.trim() || DEFAULT[app];
          await api.update("site_maintenance", { app }, { enabled, message, updated_at: new Date().toISOString() });
          toast(enabled ? "Maintenance " + app + " diaktifkan." : "Maintenance " + app + " dimatikan.");
          await muat();
        } catch (e) {
          if (!(e && e.status === 401)) toast(pesanGalat(e), "err");
          on.disabled = false; off.disabled = false;
        }
      }
      card.querySelector(".mt-on").addEventListener("click", () => simpan(true));
      card.querySelector(".mt-off").addEventListener("click", () => simpan(false));
    });
  }
  try { await muat(); }
  catch (e) { if (ctx.aktif()) host.innerHTML = `<p class="pesan-err">${esc(pesanGalat(e))}</p>`; }
}
