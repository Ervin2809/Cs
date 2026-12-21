// Dialog dan toast di dalam halaman (alert/confirm/prompt diblokir di artefak).
let tutupDialog = null;

export function toast(pesan, jenis = "ok") {
  const wadah = document.getElementById("toasts");
  if (!wadah) return;
  const t = document.createElement("div");
  t.className = "toast " + jenis;
  t.setAttribute("role", "status");
  t.textContent = pesan;
  wadah.appendChild(t);
  setTimeout(() => t.remove(), 4500);
}

export function konfirmasi(pesan, { ya = "Ya, lanjut", batal = "Batal" } = {}) {
  const d = document.getElementById("dialog");
  if (!d) return Promise.resolve(false);
  if (tutupDialog) tutupDialog(false);
  d.querySelector("#dialog-teks").textContent = pesan;
  const bYa = d.querySelector("#dialog-ya");
  const bBatal = d.querySelector("#dialog-batal");
  bYa.textContent = ya;
  bBatal.textContent = batal;
  d.hidden = false;
  bYa.focus();
  return new Promise((selesai) => {
    const beres = (hasil) => {
      d.hidden = true;
      bYa.onclick = bBatal.onclick = null;
      document.removeEventListener("keydown", tekan);
      tutupDialog = null;
      selesai(hasil);
    };
    const tekan = (e) => { if (e.key === "Escape") beres(false); };
    tutupDialog = beres;
    bYa.onclick = () => beres(true);
    bBatal.onclick = () => beres(false);
    document.addEventListener("keydown", tekan);
  });
}

export function pesanGalat(e) {
  return (e && e.message) || "Terjadi kesalahan.";
}
