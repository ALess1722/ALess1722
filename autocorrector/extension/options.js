const campos = ["apiKey", "modelo", "instrucciones"];
const $ = (id) => document.getElementById(id);

function estado(texto, clase = "") {
  $("estado").textContent = texto;
  $("estado").className = clase;
}

chrome.storage.local.get({ apiKey: "", modelo: "claude-opus-5-5", instrucciones: "" }).then((a) => {
  for (const c of campos) $(c).value = a[c];
});

async function guardar() {
  const datos = Object.fromEntries(campos.map((c) => [c, $(c).value.trim()]));
  await chrome.storage.local.set(datos);
  return datos;
}

$("guardar").onclick = async () => {
  await guardar();
  estado("✓ Guardado", "ok");
};

$("probar").onclick = async () => {
  const { apiKey } = await guardar();
  if (!apiKey) return estado("Escribe tu API key primero.", "error");
  $("probar").disabled = true;
  estado("Probando…");
  const r = await chrome.runtime.sendMessage({ tipo: "procesar", modo: "corregir", texto: "ola, como estas? te escrivo para confirmar tu pedido" });
  $("probar").disabled = false;
  if (r?.ok) estado(`✓ Funciona: "${r.texto}"`, "ok");
  else estado(r?.error ?? "Error desconocido", "error");
};
