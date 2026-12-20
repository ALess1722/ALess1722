const campos = ["idioma", "diccionario"];
const $ = (id) => document.getElementById(id);

chrome.storage.local.get({ idioma: "es", diccionario: "" }).then((a) => {
  for (const c of campos) $(c).value = a[c];
});

$("guardar").onclick = async () => {
  await chrome.storage.local.set(Object.fromEntries(campos.map((c) => [c, $(c).value.trim()])));
  $("estado").textContent = "✓ Guardado";
  $("estado").className = "ok";
};
