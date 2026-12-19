# Autocorrector IA (extensión de Chrome)

Corrige y mejora tus mensajes con IA (Claude) en tu CRM, Gmail, Google Docs, Google Sheets y cualquier página.

## Instalar

1. Descarga este repositorio: en GitHub, botón verde **Code > Download ZIP**, y descomprímelo.
2. En Chrome abre `chrome://extensions`.
3. Activa **Modo de desarrollador** (arriba a la derecha).
4. Pulsa **Cargar descomprimida** y elige la carpeta `autocorrector/extension`.
5. Se abrirá la página de Opciones. Pega tu **API key** de Anthropic, pulsa **Probar conexión** y luego **Guardar**.
   - La key se crea en https://console.anthropic.com/settings/keys. Necesitas cargar saldo; con 5 USD tienes para mucho tiempo (ver Costos).
6. **Recarga (F5) las pestañas que ya tenías abiertas**, porque la extensión solo entra en las páginas que se cargan después de instalarla.

## Usar

| Dónde | Qué haces |
|---|---|
| CRM, Gmail, chats, formularios | Escribe tu mensaje y pulsa **Alt+Shift+C** (corregir) o **Alt+Shift+M** (mejorar para cliente). El texto se reemplaza solo. **Ctrl+Z** lo deshace. Si seleccionas una parte, solo se cambia esa parte. |
| Google Docs y Google Sheets | Selecciona el texto o la celda, **Ctrl+C**, pulsa el atajo y, cuando el panel diga "Copiado", pega con **Ctrl+V**. |
| Cualquier texto seleccionado | **Clic derecho** > *Corregir / Mejorar para cliente / Parafrasear con IA*. |
| Ícono de la extensión | Pega un texto y elige Corregir, Mejorar o Parafrasear. |

- **Corregir:** solo arregla ortografía, acentos, gramática y puntuación. No cambia tu estilo.
- **Mejorar para cliente:** además lo deja claro, amable y profesional, sin inventar datos.
- **Parafrasear:** lo dice con otras palabras.

Para cambiar los atajos ve a `chrome://extensions/shortcuts`. En Opciones puedes escribir preferencias que se aplican siempre, por ejemplo "trato a los clientes de usted" o "uso español de México".

## Costos aproximados

Pagas directamente a Anthropic por lo que usas. Un mensaje de chat normal cuesta aproximadamente:

| Modelo (en Opciones) | Por mensaje | 1000 mensajes |
|---|---|---|
| Claude Opus 5.5 (por defecto, la mejor calidad) | ~0.5 centavos de dólar | ~5 USD |
| Claude Sonnet 5.5 | ~0.25 centavos | ~2.5 USD |
| Claude Haiku 5.5 (la más rápida) | ~0.01 centavos | ~0.15 USD |

En la consola de Anthropic puedes poner un límite de gasto mensual.

## Privacidad

El texto que corriges se envía a la API de Anthropic para procesarlo. Si en tu trabajo manejas datos de clientes, confirma que tu empresa permite usar herramientas de IA externas. Tu API key se guarda solo en tu navegador.

## Si algo falla

- **"Recarga esta página":** pulsa F5 en esa pestaña.
- **No hace nada en Docs o Sheets:** recuerda copiar primero con Ctrl+C.
- **El atajo no responde:** revisa `chrome://extensions/shortcuts`. Puede que otra extensión ya use esa combinación.
- **Error de API key o de saldo:** revisa la key en Opciones y el saldo en console.anthropic.com.

## Para modificar el código

`extension/background.js` se genera a partir de `src/background.js`. Si cambias ese archivo, vuelve a generarlo:

```bash
cd autocorrector
npm install
npm run build
```

Luego, en `chrome://extensions`, pulsa el botón de recargar de la extensión.
