# Corrector gratis (extensión de Chrome)

Corrige ortografía, acentos, gramática y puntuación en tu CRM, Gmail, Google Docs, Google Sheets y cualquier página. Usa el servicio gratuito de [LanguageTool](https://languagetool.org): **no necesitas cuenta, API key ni pagar nada.**

## Instalar

1. En GitHub, descarga el repositorio con **Code > Download ZIP** y descomprímelo.
2. En Chrome abre `chrome://extensions`.
3. Activa **Modo de desarrollador** (arriba a la derecha).
4. Pulsa **Cargar descomprimida** y elige la carpeta `autocorrector/extension`.
5. **Recarga (F5) las pestañas que ya tenías abiertas**, porque la extensión solo entra en las páginas que se cargan después de instalarla.

## Usar

| Dónde | Qué haces |
|---|---|
| CRM, Gmail, chats, formularios | Escribe tu mensaje y pulsa **Alt+Shift+C**. Se corrige solo y un panel muestra qué cambió. **Ctrl+Z** lo deshace. Si seleccionas una parte, solo se corrige esa parte. |
| Google Docs y Google Sheets | Selecciona el texto o la celda, **Ctrl+C**, pulsa **Alt+Shift+C** y, cuando el panel diga "Ya está copiado", pega con **Ctrl+V**. |
| Cualquier texto seleccionado | **Clic derecho** > *Corregir ortografía y gramática*. |
| Ícono de la extensión | Pega un texto y pulsa Corregir. |

En **Opciones** (clic derecho en el ícono > Opciones) puedes:
- Elegir el idioma: español por defecto, o detección automática si a veces escribes en inglés.
- Agregar **palabras que nunca se corrigen**, como el nombre de tu empresa, tus productos o apellidos de clientes.

Para cambiar el atajo ve a `chrome://extensions/shortcuts`.

## Qué corrige y qué no

- **Sí:** faltas de ortografía, acentos, concordancia, puntuación y espacios mal puestos.
- **No:** no cambia tu estilo ni reescribe frases. Las sugerencias de estilo se ignoran a propósito.
- Respeta los nombres con mayúscula en medio de una frase, las siglas, los correos y los códigos.

## Límites del servicio gratis

- Unas **20 correcciones por minuto**. Para chats sobra.
- Textos de hasta unos **18 000 caracteres** por corrección (varias páginas). Para documentos más largos, corrige por partes.
- Es gratis y sin garantías: si algún día va lento, espera un momento.

## Privacidad

El texto que corriges se envía a los servidores de LanguageTool (en Alemania) para revisarlo. Si en tu trabajo manejas datos sensibles de clientes, confirma que tu empresa lo permite.

## Si algo falla

- **"Recarga esta página":** pulsa F5 en esa pestaña.
- **No hace nada en Docs o Sheets:** recuerda copiar primero con Ctrl+C.
- **El atajo no responde:** revisa `chrome://extensions/shortcuts`. Puede que otra extensión ya use esa combinación.
- **"Demasiadas correcciones seguidas":** espera unos segundos.
