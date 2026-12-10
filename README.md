# grupocsti.com

Sitio de Grupo Conecta Sistemas TI (GitHub Pages, dominio `grupocsti.com` vía el archivo `CNAME`).

```
index.html              Estructura de la página (secciones, menú, modal de contacto, tienda)
CNAME                   Dominio (no lo borres: GitHub Pages lo necesita)
.nojekyll               Evita que GitHub procese el sitio con Jekyll
assets/
  css/styles.css        Todos los estilos
  js/main.js            Animaciones, menú, modal de contacto, chatbot
  js/tienda.js          Tienda: lee el catálogo y lo muestra
  js/config.js          ← aquí se configura la dirección de la tienda (tiendaApi) y el WhatsApp
tienda/catalogo.json    Respaldo del catálogo para cuando tu PC está apagada
```

## Tienda
Los productos se suben desde la consola local de `credencial-csti` (pestaña **Tienda**). Para que esta página los muestre,
pon en `assets/js/config.js` la dirección pública https de ese servidor en `tiendaApi`. Detalles en el README de `credencial-csti`, sección 4D.

## Publicar cambios
`git add . && git commit -m "mensaje" && git push` — GitHub Pages publica solo en 1–2 minutos.

## ¿Cómo convive GitHub Pages con el Docker de tu PC?
- **GitHub Pages** sirve solo archivos estáticos (esta carpeta). Tu dominio apunta ahí con el DNS de siempre y el archivo `CNAME`. **No se toca.**
- **Tu PC con Docker** corre el servidor de `credencial-csti` (base de datos, consola, tienda). La página lo consulta desde el navegador del visitante mediante una dirección **https** que sale por un túnel (no abres puertos del módem).
- Opciones de túnel para esa dirección (pónla en `assets/js/config.js` → `tiendaApi` y en `PUBLIC_URL` del servidor):
  1. **Cloudflare Tunnel** con un subdominio propio (ej. `tienda.grupocsti.com`): lo más profesional y estable, pero exige pasar el DNS del dominio a Cloudflare (se copian los registros de GitHub Pages tal cual, en «solo DNS»).
  2. **Tailscale Funnel**: gratis, https estable (`https://tu-pc.tu-red.ts.net`), sin cambiar el DNS del dominio.
  3. **ngrok** con dominio estático gratuito: funciona (la página ya manda el encabezado para saltar su aviso), pero el plan gratis tiene límites.
- Si la PC está apagada la página sigue en línea; el catálogo sale del último respaldo y el carrito se desactiva (se ofrece WhatsApp).
- Este repositorio es **público**: nunca subas `.env`, contraseñas ni datos bancarios (los de pago viven en la base de tu PC).

## Páginas
- `index.html`: página principal (incluye sección de Signage digital y un acceso a la tienda).
- `tienda.html`: tienda independiente (catálogo, carrito, pedidos). Los enlaces de seguimiento `#pedido=…` apuntan aquí; si alguien abre uno en `index.html`, se redirige solo.
