// Se inyecta en todas las páginas y marcos. Toma el texto, lo manda a corregir
// y lo reemplaza en el campo, o lo deja copiado para pegarlo con Ctrl+V.
(() => {
  if (window.__autocorrectorIA) return;
  window.__autocorrectorIA = true;

  const ES_PRINCIPAL = window === window.top;
  const EN_GOOGLE_DOCS = location.hostname === "docs.google.com";
  let ocupado = false;

  chrome.runtime.onMessage.addListener((mensaje) => {
    if (mensaje.tipo === "ejecutar") {
      if (mensaje.forzar || debeActuar()) ejecutar();
    } else if (mensaje.tipo === "panel" && ES_PRINCIPAL) {
      Panel.mostrar(mensaje);
    }
  });

  // Los atajos llegan a todos los marcos de la pestaña; solo actúa uno.
  function debeActuar() {
    // En Docs y Sheets el texto se maneja con el portapapeles desde el marco principal.
    if (EN_GOOGLE_DOCS) return ES_PRINCIPAL;
    if (!document.hasFocus()) return false;
    const activo = document.activeElement;
    return !(activo && (activo.tagName === "IFRAME" || activo.tagName === "FRAME"));
  }

  function panel(datos) {
    chrome.runtime.sendMessage({ tipo: "panel", ...datos }).catch(() => {});
  }

  function enviar(mensaje) {
    return chrome.runtime.sendMessage(mensaje).catch((e) => ({
      ok: false,
      error: /context invalidated/i.test(String(e))
        ? "La extensión se actualizó. Recarga esta página (F5)."
        : String(e?.message ?? e),
    }));
  }

  async function ejecutar() {
    if (ocupado) return;
    ocupado = true;
    try {
      let objetivo = EN_GOOGLE_DOCS ? null : capturarObjetivo();
      let texto = objetivo?.texto ?? "";
      let desdePortapapeles = false;

      if (!texto.trim()) {
        objetivo = null;
        const r = await enviar({ tipo: "leerPortapapeles" });
        texto = r?.texto ?? "";
        desdePortapapeles = true;
        if (!texto.trim()) {
          panel({
            estado: "error",
            error: EN_GOOGLE_DOCS
              ? "Selecciona el texto y cópialo con Ctrl+C antes de usar el atajo."
              : "Selecciona texto, haz clic en un campo con texto, o cópialo con Ctrl+C antes de usar el atajo.",
          });
          return;
        }
      }

      panel({ estado: "cargando", desdePortapapeles });
      const r = await enviar({ tipo: "corregir", texto });
      if (!r?.ok) {
        panel({ estado: "error", error: r?.error ?? "Error desconocido" });
        return;
      }
      if (!r.cambios.length) {
        panel({ estado: "sinErrores" });
        return;
      }

      if (objetivo && objetivo.reemplazar(r.texto)) {
        panel({ estado: "reemplazado", cambios: r.cambios });
        return;
      }
      const copia = await enviar({ tipo: "copiar", texto: r.texto });
      panel({ estado: copia?.ok ? "copiado" : "listo", resultado: r.texto, cambios: r.cambios });
    } finally {
      ocupado = false;
    }
  }

  // ---------- Captura del texto y reemplazo ----------

  const TIPOS_INPUT = new Set(["text", "search", "email", "url", ""]);

  function capturarObjetivo() {
    const activo = profundo(document.activeElement);

    if (activo && (activo.tagName === "TEXTAREA" || (activo.tagName === "INPUT" && TIPOS_INPUT.has(activo.type)))) {
      if (activo.readOnly || activo.disabled) return null;
      let inicio = activo.selectionStart ?? 0;
      let fin = activo.selectionEnd ?? 0;
      if (inicio === fin) {
        inicio = 0;
        fin = activo.value.length;
      }
      const texto = activo.value.slice(inicio, fin);
      return {
        texto,
        reemplazar(nuevo) {
          activo.focus();
          activo.setSelectionRange(inicio, fin);
          const hecho = document.execCommand("insertText", false, nuevo);
          if (hecho && activo.value.includes(nuevo)) return true;
          // Respaldo para campos que no aceptan insertText.
          activo.setRangeText(nuevo, inicio, fin, "end");
          activo.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: nuevo }));
          return activo.value.includes(nuevo);
        },
      };
    }

    if (activo && activo.isContentEditable) {
      const raiz = raizEditable(activo);
      const sel = raiz.getRootNode().getSelection?.() ?? window.getSelection();
      let rango = sel && sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
      if (!rango || rango.collapsed || !raiz.contains(rango.commonAncestorContainer)) {
        rango = document.createRange();
        rango.selectNodeContents(raiz);
      }
      const texto = rango.toString().trim() ? textoDeRango(rango) : "";
      return {
        texto,
        reemplazar(nuevo) {
          raiz.focus();
          const s = window.getSelection();
          s.removeAllRanges();
          s.addRange(rango);
          const hecho = document.execCommand("insertText", false, nuevo);
          return hecho && normalizar(raiz.innerText).includes(normalizar(nuevo).slice(0, 40));
        },
      };
    }

    // Texto seleccionado en una parte de la página que no se puede editar.
    const seleccion = window.getSelection()?.toString() ?? "";
    if (seleccion.trim()) return { texto: seleccion, reemplazar: () => false };
    return null;
  }

  // Entra en shadow DOM (algunos CRM ponen el campo de chat dentro de uno).
  function profundo(el) {
    while (el && el.shadowRoot && el.shadowRoot.activeElement) el = el.shadowRoot.activeElement;
    return el;
  }

  function raizEditable(el) {
    let raiz = el;
    while (raiz.parentElement && raiz.parentElement.isContentEditable) raiz = raiz.parentElement;
    return raiz;
  }

  // Conserva los saltos de línea de los párrafos al leer un contenteditable.
  function textoDeRango(rango) {
    const div = document.createElement("div");
    div.style.cssText = "position:fixed;left:-99999px;top:0;white-space:pre-wrap;";
    div.appendChild(rango.cloneContents());
    // innerText pone una línea en blanco entre <p>; los editores de chat usan
    // un <p> por línea, así que se tratan como <div> (un solo salto).
    for (const p of div.querySelectorAll("p")) {
      const d = document.createElement("div");
      d.append(...p.childNodes);
      p.replaceWith(d);
    }
    document.body.appendChild(div);
    const texto = div.innerText;
    div.remove();
    return texto.replace(/\n{3,}/g, "\n\n").trim();
  }

  function normalizar(s) {
    return (s || "").replace(/\s+/g, " ").trim();
  }

  // ---------- Panel flotante (solo en el marco principal) ----------

  const Panel = {
    host: null,
    raiz: null,
    temporizador: null,

    crear() {
      if (this.host?.isConnected) return;
      this.host = document.createElement("div");
      this.host.style.cssText = "all:initial;position:fixed;z-index:2147483647;right:16px;bottom:16px;";
      this.raiz = this.host.attachShadow({ mode: "closed" });
      this.raiz.innerHTML = `
        <style>
          .caja{font:14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#1f2328;background:#fff;
            border:1px solid #d0d7de;border-radius:12px;box-shadow:0 8px 28px rgba(0,0,0,.18);width:360px;max-width:calc(100vw - 32px);
            padding:12px 14px;box-sizing:border-box}
          .cab{display:flex;align-items:center;gap:8px;margin-bottom:6px}
          .titulo{font-weight:600;flex:1}
          .x{border:0;background:none;font-size:18px;line-height:1;cursor:pointer;color:#656d76;padding:2px 4px}
          .estado{color:#656d76;font-size:13px}
          .estado.ok{color:#1a7f37}.estado.error{color:#cf222e}
          .cambios{margin:8px 0 0;padding:0;list-style:none;font-size:13px;max-height:140px;overflow:auto}
          .cambios li{padding:1px 0}
          .cambios del{color:#cf222e;text-decoration:line-through}
          .cambios ins{color:#1a7f37;text-decoration:none;font-weight:600}
          .texto{white-space:pre-wrap;word-break:break-word;max-height:220px;overflow:auto;background:#f6f8fa;
            border-radius:8px;padding:8px 10px;margin-top:8px;font-size:13px}
          .acciones{display:flex;gap:8px;margin-top:10px}
          button.b{font:inherit;font-size:13px;border:1px solid #d0d7de;background:#f6f8fa;border-radius:8px;padding:5px 12px;cursor:pointer}
          button.b.p{background:#1f6feb;border-color:#1f6feb;color:#fff}
          .spin{width:14px;height:14px;border:2px solid #d0d7de;border-top-color:#1f6feb;border-radius:50%;animation:g 0.8s linear infinite}
          @keyframes g{to{transform:rotate(360deg)}}
          [hidden]{display:none!important}
        </style>
        <div class="caja" role="status" aria-live="polite">
          <div class="cab"><div class="spin" hidden></div><div class="titulo"></div><button class="x" title="Cerrar">×</button></div>
          <div class="estado"></div>
          <ul class="cambios" hidden></ul>
          <div class="texto" hidden></div>
          <div class="acciones" hidden><button class="b p copiar">Copiar</button><button class="b cerrar">Cerrar</button></div>
        </div>`;
      // No robar el foco del documento (en Docs hay que poder pegar con Ctrl+V enseguida).
      this.raiz.addEventListener("mousedown", (e) => {
        if (!e.target.closest?.("button")) e.preventDefault();
      });
      this.raiz.querySelector(".x").onclick = () => this.cerrar();
      this.raiz.querySelector(".cerrar").onclick = () => this.cerrar();
      this.raiz.querySelector(".copiar").onclick = async () => {
        const r = await enviar({ tipo: "copiar", texto: this.resultado ?? "" });
        this.pintarEstado(r?.ok ? "✓ Copiado. Pégalo con Ctrl+V." : "No se pudo copiar.", r?.ok ? "ok" : "error");
      };
      document.documentElement.appendChild(this.host);
    },

    mostrar(d) {
      this.crear();
      clearTimeout(this.temporizador);
      const $ = (s) => this.raiz.querySelector(s);
      this.resultado = d.resultado;
      $(".titulo").textContent = "Corrector";
      $(".spin").hidden = d.estado !== "cargando";
      $(".texto").hidden = true;
      $(".acciones").hidden = true;
      this.pintarCambios(d.cambios);
      const n = d.cambios?.length ?? 0;
      const correcciones = `${n} ${n === 1 ? "corrección" : "correcciones"}`;

      if (d.estado === "cargando") {
        this.pintarEstado(d.desdePortapapeles ? "Revisando el texto que copiaste…" : "Revisando…");
      } else if (d.estado === "error") {
        this.pintarEstado(d.error, "error");
      } else if (d.estado === "sinErrores") {
        this.pintarEstado("✓ No encontré errores.", "ok");
        this.temporizador = setTimeout(() => this.cerrar(), 2500);
      } else if (d.estado === "reemplazado") {
        this.pintarEstado(`✓ ${correcciones}. Ctrl+Z para deshacer.`, "ok");
        this.temporizador = setTimeout(() => this.cerrar(), 5000);
      } else {
        this.pintarEstado(
          d.estado === "copiado" ? `✓ ${correcciones}. Ya está copiado: pega con Ctrl+V.` : `${correcciones}. Usa el botón Copiar.`,
          d.estado === "copiado" ? "ok" : ""
        );
        $(".texto").textContent = d.resultado;
        $(".texto").hidden = false;
        $(".acciones").hidden = false;
      }
    },

    pintarCambios(cambios) {
      const ul = this.raiz.querySelector(".cambios");
      ul.replaceChildren();
      ul.hidden = !cambios?.length;
      for (const c of (cambios ?? []).slice(0, 12)) {
        const li = document.createElement("li");
        const del = document.createElement("del");
        const ins = document.createElement("ins");
        del.textContent = c.original.trim() || "␣";
        ins.textContent = c.sugerencia.trim() || "(quitar)";
        li.append(del, " → ", ins);
        ul.append(li);
      }
      if ((cambios?.length ?? 0) > 12) ul.append(Object.assign(document.createElement("li"), { textContent: `y ${cambios.length - 12} más…` }));
    },

    pintarEstado(texto, clase = "") {
      const e = this.raiz.querySelector(".estado");
      e.textContent = texto;
      e.className = `estado ${clase}`;
    },

    cerrar() {
      clearTimeout(this.temporizador);
      this.host?.remove();
      this.host = null;
    },
  };

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && Panel.host) Panel.cerrar();
  });
})();
