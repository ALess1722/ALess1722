const $ = (id) => document.getElementById(id);
const botones = document.querySelectorAll("button[data-modo]");

function estado(texto, clase = "") {
  $("estado").textContent = texto;
  $("estado").className = `pie ${clase}`;
}

for (const b of botones) {
  b.onclick = async () => {
    const texto = $("entrada").value;
    if (!texto.trim()) return estado("Escribe o pega un texto primero.", "error");
    botones.forEach((x) => (x.disabled = true));
    $("resultado").hidden = true;
    $("copiar").hidden = true;
    estado("Trabajando…");
    const r = await chrome.runtime.sendMessage({ tipo: "procesar", texto, modo: b.dataset.modo });
    botones.forEach((x) => (x.disabled = false));
    if (!r?.ok) return estado(r?.error ?? "Error desconocido", "error");
    estado("");
    $("resultado").textContent = r.texto;
    $("resultado").hidden = false;
    $("copiar").hidden = false;
  };
}

$("copiar").onclick = async () => {
  await navigator.clipboard.writeText($("resultado").textContent);
  estado("✓ Copiado", "ok");
};

$("opciones").onclick = (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
};

$("entrada").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) botones[0].click();
});
