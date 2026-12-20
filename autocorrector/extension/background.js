// Service worker: corrige textos con el servicio gratuito de LanguageTool.
const API = "https://api.languagetool.org/v2/check";
const LIMITE_CARACTERES = 18000; // el servicio gratis acepta ~20 KB por petición

const AJUSTES_POR_DEFECTO = {
  idioma: "es",
  diccionario: "", // palabras que nunca se corrigen, una por línea
};

// Solo aplicamos correcciones de errores; las sugerencias de estilo cambian
// tu forma de escribir y no son errores.
const TIPOS_IGNORADOS = new Set(["style", "locale-violation"]);
const CATEGORIAS_IGNORADAS = new Set(["STYLE", "REDUNDANCY", "COLLOQUIALISMS", "REGIONALISMS"]);

async function leerAjustes() {
  return chrome.storage.local.get(AJUSTES_POR_DEFECTO);
}

async function corregir(texto) {
  if (texto.length > LIMITE_CARACTERES) {
    return { ok: false, error: `El texto es muy largo (${texto.length} caracteres). Corrige partes de menos de ${LIMITE_CARACTERES}.` };
  }
  const ajustes = await leerAjustes();
  const cuerpo = new URLSearchParams({ text: texto, language: ajustes.idioma });
  if (ajustes.idioma === "auto") cuerpo.set("preferredVariants", "es,en-US,pt-BR");

  let datos;
  try {
    const r = await fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: cuerpo,
    });
    if (r.status === 429) return { ok: false, error: "Demasiadas correcciones seguidas (el servicio gratis acepta ~20 por minuto). Espera unos segundos." };
    if (r.status === 413) return { ok: false, error: "El texto es muy largo para el servicio gratis. Corrige una parte más pequeña." };
    if (!r.ok) return { ok: false, error: `El servicio de corrección respondió con un error (${r.status}). Inténtalo en un momento.` };
    datos = await r.json();
  } catch {
    return { ok: false, error: "No hay conexión con el servicio de corrección. Revisa tu internet." };
  }

  const diccionario = new Set(
    ajustes.diccionario.split(/[\n,]+/).map((p) => p.trim().toLowerCase()).filter(Boolean)
  );
  return { ok: true, ...aplicarCorrecciones(texto, datos.matches ?? [], diccionario) };
}

// Palabras pegadas frecuentes cuya corrección es segura y que el corrector
// ortográfico no siempre sugiere bien.
const PEGADAS = {
  atravez: "a través", atraves: "a través", aveces: "a veces", osea: "o sea", enserio: "en serio",
  talvez: "tal vez", apesar: "a pesar", sinembargo: "sin embargo", almenos: "al menos",
  deacuerdo: "de acuerdo", alrato: "al rato", envez: "en vez", depronto: "de pronto",
  encuanto: "en cuanto", porfavor: "por favor", asique: "así que", aparir: "a partir",
  apartir: "a partir", entonses: "entonces", nomas: "nomás", sobretodo: "sobre todo",
};

// Cómo "suena" una palabra en español: la mayoría de las faltas son de sonido.
function fonetica(p) {
  return p
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ch/g, "1")
    .replace(/h/g, "")
    .replace(/v/g, "b")
    .replace(/w/g, "b")
    .replace(/ll/g, "y")
    .replace(/c([ei])/g, "s$1")
    .replace(/z/g, "s")
    .replace(/qu/g, "k")
    .replace(/c/g, "k")
    .replace(/x/g, "ks")
    .replace(/g([ei])/g, "j$1");
}

function distancia(a, b) {
  const fila = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = fila[0];
    fila[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const arriba = fila[j];
      fila[j] = Math.min(fila[j] + 1, fila[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
      diagonal = arriba;
    }
  }
  return fila[b.length];
}

function conMayuscula(original, sugerencia) {
  return /^[A-ZÁÉÍÓÚÑ]/.test(original) ? sugerencia[0].toUpperCase() + sugerencia.slice(1) : sugerencia;
}

// Para faltas de ortografía, elige entre las primeras sugerencias la que más
// se parece en sonido a lo que se escribió (en empate, gana la de LanguageTool).
function mejorSugerencia(m, original) {
  const opciones = (m.replacements ?? []).map((r) => r.value).slice(0, 6);
  if (!opciones.length) return null;
  const pegada = PEGADAS[original.toLowerCase()];
  if (pegada) return /^[A-ZÁÉÍÓÚÑ]/.test(opciones[0]) ? conMayuscula("A", pegada) : conMayuscula(original, pegada);
  if (!m.rule?.id?.startsWith("MORFOLOGIK")) return opciones[0];
  const base = fonetica(original);
  let mejor = opciones[0];
  let menor = Infinity;
  for (const o of opciones) {
    const d = distancia(base, fonetica(o));
    if (d < menor) [mejor, menor] = [o, d];
  }
  return mejor;
}

function aplicarCorrecciones(texto, coincidencias, diccionario) {
  const elegidas = [];
  for (const m of coincidencias) {
    const original0 = texto.slice(m.offset, m.offset + m.length);
    const sugerencia = mejorSugerencia(m, original0);
    if (sugerencia == null) continue;
    if (TIPOS_IGNORADOS.has(m.rule?.issueType)) continue;
    if (CATEGORIAS_IGNORADAS.has(m.rule?.category?.id)) continue;
    const original = texto.slice(m.offset, m.offset + m.length);
    if (original === sugerencia) continue;
    if (esPalabraProtegida(texto, m, original, diccionario)) continue;
    elegidas.push({ inicio: m.offset, fin: m.offset + m.length, original, sugerencia });
  }

  // Se aplican de atrás hacia adelante para no mover las posiciones, y se
  // descartan las que se pisan con otra.
  elegidas.sort((a, b) => a.inicio - b.inicio);
  const sinSolapes = [];
  for (const c of elegidas) {
    const anterior = sinSolapes[sinSolapes.length - 1];
    if (anterior && c.inicio < anterior.fin) continue;
    sinSolapes.push(c);
  }
  let resultado = texto;
  for (const c of [...sinSolapes].reverse()) {
    resultado = resultado.slice(0, c.inicio) + c.sugerencia + resultado.slice(c.fin);
  }
  return {
    texto: resultado,
    cambios: sinSolapes.map(({ original, sugerencia }) => ({ original, sugerencia })),
  };
}

// Evita "corregir" nombres de clientes, marcas, códigos y palabras de tu diccionario.
function esPalabraProtegida(texto, m, original, diccionario) {
  const palabra = original.trim().toLowerCase();
  if (diccionario.has(palabra)) return true;
  if (m.rule?.issueType !== "misspelling") return false;
  if (/[0-9@_#/\\]/.test(original)) return true; // códigos, correos, folios
  if (/^[A-ZÁÉÍÓÚÑ]{2,}$/.test(original)) return true; // siglas
  // Palabra con mayúscula que no va al inicio de una oración: probablemente un nombre.
  if (/^[A-ZÁÉÍÓÚÑ]/.test(original)) {
    const antes = texto.slice(0, m.offset).trimEnd();
    const inicioDeOracion = antes === "" || /[.!?¡¿:\n]$/.test(antes);
    if (!inicioDeOracion) return true;
  }
  return false;
}

// ---------- Portapapeles (vía documento offscreen) ----------

let creandoOffscreen = null;
async function asegurarOffscreen() {
  const url = chrome.runtime.getURL("offscreen.html");
  const existentes = await chrome.runtime.getContexts({ contextTypes: ["OFFSCREEN_DOCUMENT"], documentUrls: [url] });
  if (existentes.length) return;
  if (!creandoOffscreen) {
    creandoOffscreen = chrome.offscreen
      .createDocument({ url: "offscreen.html", reasons: ["CLIPBOARD"], justification: "Leer el texto copiado y copiar el texto corregido" })
      .finally(() => (creandoOffscreen = null));
  }
  await creandoOffscreen;
}

async function portapapeles(accion, texto) {
  await asegurarOffscreen();
  return chrome.runtime.sendMessage({ destino: "offscreen", accion, texto });
}

// ---------- Menú, atajo y mensajes ----------

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: "corregir", title: "Corregir ortografía y gramática", contexts: ["selection", "editable"] });
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (!tab?.id) return;
  chrome.tabs.sendMessage(tab.id, { tipo: "ejecutar", forzar: true }, { frameId: info.frameId ?? 0 }).catch(() => {});
});

chrome.commands.onCommand.addListener((comando, tab) => {
  if (comando !== "corregir" || !tab?.id) return;
  // Se envía a todos los marcos; solo actúa el que tiene el foco.
  chrome.tabs.sendMessage(tab.id, { tipo: "ejecutar" }).catch(() => {
    chrome.action.setBadgeText({ tabId: tab.id, text: "!" });
    chrome.action.setTitle({ tabId: tab.id, title: "Recarga la página (F5) para usar el corrector aquí" });
  });
});

chrome.runtime.onMessage.addListener((mensaje, sender, responder) => {
  if (mensaje.destino === "offscreen") return false;

  if (mensaje.tipo === "corregir") {
    corregir(mensaje.texto).then(responder);
    return true;
  }
  if (mensaje.tipo === "leerPortapapeles") {
    portapapeles("leer").then((t) => responder({ texto: t ?? "" }), () => responder({ texto: "" }));
    return true;
  }
  if (mensaje.tipo === "copiar") {
    portapapeles("escribir", mensaje.texto).then(() => responder({ ok: true }), () => responder({ ok: false }));
    return true;
  }
  if (mensaje.tipo === "panel" && sender.tab?.id) {
    // El panel siempre se dibuja en el marco principal de la página.
    chrome.tabs.sendMessage(sender.tab.id, mensaje, { frameId: 0 }).catch(() => {});
  }
  return false;
});
