// Documento oculto que lee y escribe el portapapeles por la extensión.
chrome.runtime.onMessage.addListener((mensaje, _sender, responder) => {
  if (mensaje.destino !== "offscreen") return false;
  const area = document.getElementById("area");
  if (mensaje.accion === "leer") {
    area.value = "";
    area.focus();
    document.execCommand("paste");
    responder(area.value);
  } else if (mensaje.accion === "escribir") {
    area.value = mensaje.texto ?? "";
    area.select();
    responder(document.execCommand("copy"));
  }
  return false;
});
