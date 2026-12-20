const $ = (id) => document.getElementById(id);

function estado(texto, clase = "") {
  $("estado").textContent = texto;
  $("estado").className = `pie ${clase}`;
}

$("corregir").onclick = async () => {
  const texto = $("entrada").value;
  if (!texto.trim()) return estado("Escribe o pega un texto primero.", "error");
  $("corregir").disabled = true;
  $("resultado").hidden = true;
  $("copiar").hidden = true;
  estado("Revisando…");
  const r = await chrome.runtime.sendMessage({ tipo: "corregir", texto });
  $("corregir").disabled = false;
  if (!r?.ok) return estado(r?.error ?? "Error desconocido", "error");
  if (!r.cambios.length) return estado("✓ No encontré errores.", "ok");

  const n = r.cambios.length;
  estado(`${n} ${n === 1 ? "corrección" : "correcciones"}: ` + r.cambios.map((c) => `${c.original.trim()} → ${c.sugerencia.trim()}`).join(", "));
  $("resultado").textContent = r.texto;
  $("resultado").hidden = false;
  $("copiar").hidden = false;
};

$("copiar").onclick = async () => {
  await navigator.clipboard.writeText($("resultado").textContent);
  estado("✓ Copiado", "ok");
};

$("opciones").onclick = (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
};

$("entrada").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) $("corregir").click();
});
