/* Tienda de tecnologías de la información.
   - Catálogo: se lee de tu servidor local (assets/js/config.js → tiendaApi). Si no responde (PC apagada) se muestra
     el último catálogo que ese visitante ya había visto o, en su primera visita, tienda/catalogo.json.
   - Pedidos: carrito → datos de envío → datos para depositar. El pago se confirma a mano en la consola y el cliente
     sigue el estatus con su enlace. Solo se puede pedir cuando el servidor responde (catálogo «en vivo»). */
(function () {
  'use strict';
  var cfg = window.CSTI_CONFIG || {};
  var API = String(cfg.tiendaApi || '').replace(/\/+$/, '');
  var WA = String(cfg.whatsapp || '525564030417').replace(/\D/g, '');
  var KEY = 'csti_catalogo_v1', KCART = 'csti_carrito_v1', KORD = 'csti_pedidos_v1', KFORM = 'csti_datos_v1';
  var ESTADOS_MX = ['Aguascalientes', 'Baja California', 'Baja California Sur', 'Campeche', 'Chiapas', 'Chihuahua', 'Ciudad de México', 'Coahuila', 'Colima', 'Durango', 'Estado de México', 'Guanajuato', 'Guerrero', 'Hidalgo', 'Jalisco', 'Michoacán', 'Morelos', 'Nayarit', 'Nuevo León', 'Oaxaca', 'Puebla', 'Querétaro', 'Quintana Roo', 'San Luis Potosí', 'Sinaloa', 'Sonora', 'Tabasco', 'Tamaulipas', 'Tlaxcala', 'Veracruz', 'Yucatán', 'Zacatecas'];
  var PASOS = [['pendiente_pago', 'Pedido recibido · esperando tu pago'], ['pago_recibido', 'Pago recibido'], ['envio_en_proceso', 'Envío en proceso'], ['enviado', 'Enviado'], ['entregado', 'Entregado']];

  var grid = document.getElementById('shopGrid');
  if (!grid) return;
  var statusEl = document.getElementById('shopStatus'), tools = document.getElementById('shopTools'), catsEl = document.getElementById('shopCats'),
    search = document.getElementById('shopSearch'), dlg = document.getElementById('shopDialog'), dlgBody = document.getElementById('shopDlgBody'),
    bar = document.getElementById('shopBar'), cartBtn = document.getElementById('shopCartBtn'), cartN = document.getElementById('shopCartN'), trackBtn = document.getElementById('shopTrackBtn'),
    odlg = document.getElementById('shopOrderDialog'), obody = document.getElementById('shopOrderBody');

  var state = { items: [], cat: 'Todas', q: '', live: false, note: '', failed: false };
  var money = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
  var fmtFecha = function (ts) { try { return new Date(ts).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return ''; } };

  /* ---------- utilidades ---------- */
  function lsGet(k, def) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? def : v; } catch (e) { return def; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } }
  function el(tag, attrs) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (attrs[k] == null || attrs[k] === false) return;
      if (k === 'class') n.className = attrs[k];
      else if (k === 'text') n.textContent = attrs[k];
      else if (k.indexOf('on') === 0) n.addEventListener(k.slice(2), attrs[k]);
      else n.setAttribute(k, attrs[k] === true ? '' : attrs[k]);
    });
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c == null || c === false) continue;
      if (Array.isArray(c)) c.forEach(function (x) { if (x) n.appendChild(typeof x === 'string' ? document.createTextNode(x) : x); });
      else n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return n;
  }
  function empty(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function placeholder() {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('stroke-width', '1.5'); s.setAttribute('aria-hidden', 'true');
    s.innerHTML = '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4"/>';
    return s;
  }
  function safeUrl(u) { return /^https?:\/\//i.test(String(u || '')) ? String(u) : ''; }
  // ngrok (plan gratis) interpone una página de aviso a las imágenes que pide el navegador; con el encabezado se omite.
  function img(url, alt, extra) {
    var im = el('img', Object.assign({ alt: alt || '', decoding: 'async' }, extra || {}));
    if (/ngrok/i.test(API) && url.indexOf(API) === 0 && window.fetch) {
      fetch(url, { headers: { 'ngrok-skip-browser-warning': '1' } }).then(function (r) { return r.ok ? r.blob() : Promise.reject(); }).then(function (b) { im.src = URL.createObjectURL(b); }).catch(function () { /* sin foto */ });
    } else im.src = url;
    return im;
  }
  function waLink(texto) { return 'https://wa.me/' + WA + '?text=' + encodeURIComponent(texto); }
  function consultaWa(p) { return waLink('Hola, me interesa este producto de su tienda: ' + p.nombre + ' (SKU ' + p.sku + ')' + (p.precio > 0 ? ' — ' + money.format(p.precio) : '') + '. ¿Me confirman disponibilidad y tiempo de entrega?'); }
  function flag(p) {
    if (p.disponibilidad === 'agotado') return el('span', { class: 'shop-flag out', text: 'Agotado' });
    if (p.disponibilidad === 'ultimas') return el('span', { class: 'shop-flag', text: 'Últimas piezas' });
    return null;
  }
  function canBuy(p) { return state.live && p.precio > 0 && p.disponibilidad !== 'agotado'; }
  function copiar(texto, btn) {
    var ok = function () { var t = btn.textContent; btn.textContent = 'Copiado ✓'; setTimeout(function () { btn.textContent = t; }, 1600); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texto).then(ok, function () { window.prompt('Copia el dato:', texto); });
    else window.prompt('Copia el dato:', texto);
  }
  function api(method, path, body) {
    var h = { 'ngrok-skip-browser-warning': '1' }; if (body) h['Content-Type'] = 'application/json';
    return fetch(API + path, { method: method, headers: h, body: body ? JSON.stringify(body) : undefined }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.error || 'No se pudo completar la solicitud (' + r.status + ').'); e.status = r.status; throw e; } return j; });
    });
  }

  /* ---------- catálogo ---------- */
  function visible() {
    var q = state.q.trim().toLowerCase();
    return state.items.filter(function (p) {
      if (state.cat !== 'Todas' && p.categoria !== state.cat) return false;
      return !q || (p.nombre + ' ' + (p.marca || '') + ' ' + p.sku + ' ' + (p.categoria || '')).toLowerCase().indexOf(q) >= 0;
    });
  }
  function render() {
    empty(grid);
    var cats = ['Todas'];
    state.items.forEach(function (p) { if (p.categoria && cats.indexOf(p.categoria) < 0) cats.push(p.categoria); });
    tools.hidden = state.items.length === 0;
    empty(catsEl);
    if (cats.length > 2) cats.forEach(function (c) { catsEl.appendChild(el('button', { class: 'shop-chip', type: 'button', 'aria-pressed': String(c === state.cat), text: c, onclick: function () { state.cat = c; render(); } })); });
    var list = visible();
    list.forEach(function (p) {
      var box = el('div', { class: 'shop-img' }), u = safeUrl(p.fotos && p.fotos[0]);
      box.appendChild(u ? img(u, p.nombre, { loading: 'lazy' }) : placeholder());
      var f = flag(p); if (f) box.appendChild(f);
      grid.appendChild(el('button', { class: 'shop-card', type: 'button', onclick: function () { openDetail(p); } }, box,
        el('div', { class: 'shop-info' },
          p.categoria ? el('span', { class: 'shop-cat', text: p.categoria }) : null,
          el('span', { class: 'shop-name', text: p.nombre }),
          p.marca ? el('span', { class: 'shop-brand', text: p.marca }) : null,
          el('span', { class: 'shop-price', text: p.precio > 0 ? money.format(p.precio) : 'Cotizar' }))));
    });
    if (state.items.length && !list.length) statusEl.textContent = 'No hay productos con ese filtro.';
    else if (!state.items.length && !state.failed) statusEl.textContent = 'Próximamente: estamos preparando el catálogo. Mientras tanto, escríbenos por WhatsApp para cotizar.';
    else if (!state.items.length) statusEl.textContent = 'El catálogo no está disponible en este momento. Escríbenos por WhatsApp y te ayudamos.';
    else statusEl.textContent = state.note || '';
    refreshBar();
  }

  function openDetail(p) {
    empty(dlgBody);
    var fotos = (p.fotos || []).map(safeUrl).filter(Boolean);
    var main = el('div', { class: 'shop-gallery-main' }), thumbs = el('div', { class: 'shop-thumbs' });
    function show(i) {
      empty(main); main.appendChild(fotos.length ? img(fotos[i], p.nombre) : placeholder());
      Array.prototype.forEach.call(thumbs.children, function (b, k) { if (k === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    }
    if (fotos.length > 1) fotos.forEach(function (u, i) { thumbs.appendChild(el('button', { class: 'shop-thumb', type: 'button', 'aria-label': 'Foto ' + (i + 1), onclick: function () { show(i); } }, img(u, ''))); });
    var acciones = el('div', { class: 'shop-actions' });
    if (canBuy(p)) acciones.appendChild(el('button', { class: 'btn', type: 'button', text: 'Agregar al carrito', onclick: function () { cartAdd(p.id, 1); dlg.close(); openCart(); } }));
    acciones.appendChild(el('a', { class: canBuy(p) ? 'shop-btn2' : 'btn wa', href: consultaWa(p), target: '_blank', rel: 'noopener', text: p.disponibilidad === 'agotado' ? 'Preguntar por reposición' : canBuy(p) ? 'Preguntar por WhatsApp' : 'Pedir por WhatsApp' }));
    var linkBtn = el('button', { class: 'shop-btn2', type: 'button', text: 'Copiar enlace del producto' });
    linkBtn.addEventListener('click', function () { copyText(productUrl(p), linkBtn); });
    acciones.appendChild(linkBtn);
    dlgBody.appendChild(el('div', null, main, thumbs));
    dlgBody.appendChild(el('div', { class: 'shop-dlg-info' },
      p.categoria ? el('span', { class: 'eyebrow', text: p.categoria }) : null,
      el('h3', { id: 'shopDlgTitle', text: p.nombre }),
      el('div', { class: 'shop-meta', text: [p.marca, 'SKU ' + p.sku].filter(Boolean).join(' · ') }),
      el('div', { class: 'shop-price', text: p.precio > 0 ? money.format(p.precio) : 'Cotizar' }),
      el('div', { class: 'shop-meta', text: p.disponibilidad === 'agotado' ? 'Agotado por el momento' : p.disponibilidad === 'ultimas' ? 'Últimas piezas disponibles' : 'Disponible' }),
      p.descripcion ? el('p', { text: p.descripcion }) : null, acciones,
      el('p', { class: 'shop-meta', text: state.live ? 'Pagas por depósito o transferencia; al confirmar tu pago preparamos tu envío.' : 'Precio y existencia sujetos a confirmación al momento de tu pedido.' })));
    show(0);
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    try { history.replaceState(null, '', '#producto=' + encodeURIComponent(p.id)); } catch (e) {}
  }
  /* Enlace único por producto: tienda.html#producto=<id> */
  function productUrl(p) { return location.origin + location.pathname + '#producto=' + encodeURIComponent(p.id); }
  function copyText(txt, btn) {
    var base = btn.textContent;
    function ok() { btn.textContent = 'Enlace copiado'; setTimeout(function () { btn.textContent = base; }, 1800); }
    function fallback() {
      var t = document.createElement('textarea'); t.value = txt; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select(); try { document.execCommand('copy'); ok(); } catch (e) { window.prompt('Copia este enlace:', txt); } document.body.removeChild(t);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, fallback); else fallback();
  }
  function openFromHash() {
    var m = /^#producto=(.+)$/.exec(location.hash || ''); if (!m) return false;
    var id; try { id = decodeURIComponent(m[1]); } catch (e) { return false; }
    var p = state.items.filter(function (x) { return String(x.id) === id || (x.sku && String(x.sku) === id); })[0];
    if (!p) return false;
    var t = document.getElementById('tienda'); if (t && t.scrollIntoView) t.scrollIntoView();
    if (!dlg.open) openDetail(p);
    return true;
  }
  dlg.addEventListener('close', function () { if (/^#producto=/.test(location.hash || '')) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} } });
  window.addEventListener('hashchange', function () { openFromHash(); });
  document.getElementById('shopDlgClose').addEventListener('click', function () { dlg.close(); });
  dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
  search.addEventListener('input', function () { state.q = search.value; render(); });

  /* ---------- carrito ---------- */
  function cart() { var c = lsGet(KCART, []); return Array.isArray(c) ? c : []; }
  function cartAdd(id, n) {
    var c = cart(), l = c.filter(function (x) { return x.id === id; })[0];
    if (l) l.n += n; else c.push({ id: id, n: n });
    lsSet(KCART, c); refreshBar();
  }
  function cartLines() {   // une el carrito con el catálogo vigente y respeta existencias
    return cart().map(function (l) {
      var p = state.items.filter(function (x) { return x.id === l.id; })[0];
      return p && p.precio > 0 ? { p: p, n: Math.max(1, Math.min(l.n, 99)) } : null;
    }).filter(Boolean);
  }
  function subtotal(lines) { return lines.reduce(function (s, l) { return s + l.p.precio * l.n; }, 0); }
  function refreshBar() {
    var n = cartLines().reduce(function (s, l) { return s + l.n; }, 0), ords = lsGet(KORD, []);
    cartBtn.hidden = !state.live; cartN.textContent = String(n);
    trackBtn.hidden = !(Array.isArray(ords) && ords.length && state.live);
    bar.hidden = cartBtn.hidden && trackBtn.hidden;
  }
  function openOrder(render) { empty(obody); render(obody); if (!odlg.open) { if (typeof odlg.showModal === 'function') odlg.showModal(); else odlg.setAttribute('open', ''); } }
  document.getElementById('shopOrderClose').addEventListener('click', function () { odlg.close(); });
  odlg.addEventListener('click', function (e) { if (e.target === odlg) odlg.close(); });
  cartBtn.addEventListener('click', function () { openCart(); });
  trackBtn.addEventListener('click', function () { openTrackList(); });

  function openCart() {
    openOrder(function (b) {
      var lines = cartLines();
      b.appendChild(el('h3', { text: 'Tu carrito' }));
      if (!lines.length) { b.appendChild(el('p', { text: 'Todavía no agregas productos.' })); b.appendChild(el('div', { class: 'shop-actions' }, el('button', { class: 'shop-btn2', type: 'button', text: 'Ver productos', onclick: function () { odlg.close(); } }))); return; }
      var ul = el('ul', { class: 'shop-lines' });
      lines.forEach(function (l) {
        var c = cart(), maxq = 99;
        ul.appendChild(el('li', { class: 'shop-line' },
          el('div', null, l.p.nombre, el('small', { text: money.format(l.p.precio) + ' c/u · SKU ' + l.p.sku })),
          el('div', { class: 'shop-qty' },
            el('button', { type: 'button', 'aria-label': 'Quitar una', text: '−', onclick: function () { setQty(l.p.id, l.n - 1); openCart(); } }), el('span', { text: String(l.n) }),
            el('button', { type: 'button', 'aria-label': 'Agregar una', text: '+', onclick: function () { setQty(l.p.id, Math.min(l.n + 1, maxq)); openCart(); } })),
          el('strong', { text: money.format(l.p.precio * l.n) })));
      });
      b.appendChild(ul);
      b.appendChild(el('div', { class: 'shop-sum' }, el('span', { text: 'Subtotal' }), el('span', { text: money.format(subtotal(lines)) })));
      b.appendChild(el('p', { class: 'shop-meta', text: 'El costo de envío (si aplica) y el total final se muestran en el siguiente paso. Si algún producto ya no tiene existencias, te avisaremos antes de generar el pedido.' }));
      b.appendChild(el('div', { class: 'shop-actions' },
        el('button', { class: 'btn', type: 'button', text: 'Continuar con mis datos de envío', onclick: openForm }),
        el('button', { class: 'shop-btn2', type: 'button', text: 'Seguir comprando', onclick: function () { odlg.close(); } })));
    });
  }
  function setQty(id, n) {
    var c = cart().map(function (l) { return l.id === id ? { id: id, n: n } : l; }).filter(function (l) { return l.n > 0; });
    lsSet(KCART, c); refreshBar();
  }

  /* ---------- datos de envío y creación del pedido ---------- */
  function openForm() {
    var lines = cartLines(); if (!lines.length) return openCart();
    var saved = lsGet(KFORM, {});
    openOrder(function (b) {
      var F = {};
      function inp(name, label, attrs, cls) {
        F[name] = el('input', Object.assign({ name: name, value: saved[name] || '' }, attrs || {}));
        return el('label', { class: cls || '' }, label, F[name]);
      }
      F.estado = el('select', { name: 'estado', required: true }, el('option', { value: '', text: 'Elige…' }), ESTADOS_MX.map(function (e) { return el('option', { value: e, text: e }); }));
      F.estado.value = saved.estado || '';
      F.sitio = el('input', { name: 'sitio', tabindex: '-1', autocomplete: 'off' });
      F.aviso = el('input', { type: 'checkbox', required: true });
      var err = el('p', { class: 'shop-err', role: 'alert', hidden: true });
      var enviar = el('button', { class: 'btn', type: 'submit', text: 'Generar pedido y ver datos de pago' });
      var form = el('form', { class: 'shop-form', novalidate: true },
        inp('nombre', 'Nombre completo', { required: true, maxlength: '80', autocomplete: 'name' }, 'full'),
        inp('telefono', 'Teléfono / WhatsApp (10 dígitos)', { required: true, inputmode: 'tel', maxlength: '16', autocomplete: 'tel' }),
        inp('correo', 'Correo (opcional)', { type: 'email', maxlength: '80', autocomplete: 'email' }),
        inp('calle', 'Calle y número', { required: true, maxlength: '120', autocomplete: 'address-line1' }, 'full'),
        inp('colonia', 'Colonia', { required: true, maxlength: '60' }),
        inp('cp', 'Código postal', { required: true, inputmode: 'numeric', maxlength: '5', autocomplete: 'postal-code' }),
        inp('ciudad', 'Ciudad o municipio', { required: true, maxlength: '60', autocomplete: 'address-level2' }),
        el('label', null, 'Estado', F.estado),
        inp('referencias', 'Referencias de entrega (opcional)', { maxlength: '160', placeholder: 'Entre calles, color de portón…' }, 'full'),
        el('div', { class: 'hp', 'aria-hidden': 'true' }, el('label', null, 'No llenar', F.sitio)),
        el('label', { class: 'shop-check full' }, F.aviso, 'Acepto que Grupo Conecta Sistemas TI use estos datos únicamente para procesar mi pedido, contactarme y enviarlo. No se comparten con terceros, salvo la paquetería que entrega mi paquete. ', el('a', { href: 'privacidad.html', target: '_blank', rel: 'noopener', text: 'Ver aviso de privacidad' }), ' y ', el('a', { href: 'terminos.html', target: '_blank', rel: 'noopener', text: 'términos de la tienda' }), '.'),
        el('div', { class: 'full' }, err, el('div', { class: 'shop-actions' }, enviar, el('button', { class: 'shop-btn2', type: 'button', text: 'Volver al carrito', onclick: openCart }))));
      form.addEventListener('submit', function (e) {
        e.preventDefault(); err.hidden = true;
        var d = {}; ['nombre', 'telefono', 'correo', 'calle', 'colonia', 'cp', 'ciudad', 'estado', 'referencias'].forEach(function (k) { d[k] = (F[k].value || '').trim(); });
        if (!F.aviso.checked) { err.textContent = 'Debes aceptar el aviso de privacidad para continuar.'; err.hidden = false; return; }
        enviar.disabled = true; enviar.textContent = 'Generando pedido…';
        lsSet(KFORM, d);
        api('POST', '/api/tienda/pedidos', {
          items: lines.map(function (l) { return { id: l.p.id, cantidad: l.n }; }), aviso: true, sitio: F.sitio.value,
          cliente: { nombre: d.nombre, telefono: d.telefono, correo: d.correo },
          envio: { calle: d.calle, colonia: d.colonia, cp: d.cp, ciudad: d.ciudad, estado: d.estado, referencias: d.referencias }
        }).then(function (r) {
          var o = r.pedido, ords = lsGet(KORD, []); ords.unshift({ folio: o.folio, token: o.token, ts: o.creado }); lsSet(KORD, ords.slice(0, 20));
          lsSet(KCART, []); refreshBar(); loadCatalog(true);
          openOrder(function (bb) { renderPedido(bb, o, true); });
        }).catch(function (ex) {
          enviar.disabled = false; enviar.textContent = 'Generar pedido y ver datos de pago';
          err.textContent = ex.status ? ex.message : 'No pudimos conectar con la tienda. Intenta de nuevo o escríbenos por WhatsApp.'; err.hidden = false;
          if (ex.status === 400) loadCatalog(true);
        });
      });
      b.appendChild(el('h3', { text: 'Datos de envío' }));
      b.appendChild(el('p', { text: 'Resumen: ' + lines.reduce(function (s, l) { return s + l.n; }, 0) + ' pieza(s) · subtotal ' + money.format(subtotal(lines)) + '. Pagas por depósito o transferencia y enviamos cuando se confirma tu pago.' }));
      b.appendChild(form);
    });
  }

  /* ---------- pedido: confirmación y seguimiento ---------- */
  function renderPedido(b, o, nuevo) {
    b.appendChild(el('h3', { text: nuevo ? '¡Pedido ' + o.folio + ' registrado!' : 'Pedido ' + o.folio }));
    b.appendChild(el('p', { class: 'shop-meta', text: fmtFecha(o.creado) + ' · Envío a ' + o.ciudad }));
    var pasos = el('ol', { class: 'shop-steps' });
    if (o.estado === 'cancelado') pasos.appendChild(el('li', { class: 'now', text: 'Pedido cancelado' + (o.cancelacion ? ': ' + o.cancelacion : '') + '. Las piezas regresaron al inventario; si aún lo quieres, genera un pedido nuevo.' }));
    else { var idx = PASOS.map(function (x) { return x[0]; }).indexOf(o.estado); PASOS.forEach(function (x, i) { pasos.appendChild(el('li', { class: i < idx ? 'done' : i === idx ? 'now' : '', text: x[1] })); }); }
    b.appendChild(pasos);
    if (o.guia || o.paqueteria) b.appendChild(el('p', { text: 'Paquetería: ' + (o.paqueteria || '—') + ' · Guía de rastreo: ' + (o.guia || '—') }));
    var ul = el('ul', { class: 'shop-lines' });
    o.items.forEach(function (i) { ul.appendChild(el('li', { class: 'shop-line' }, el('div', null, i.nombre, el('small', { text: 'x' + i.cantidad + ' · ' + money.format(i.precio) + ' c/u' })), el('span'), el('strong', { text: money.format(i.precio * i.cantidad) }))); });
    b.appendChild(ul);
    b.appendChild(el('div', { class: 'shop-sum' }, el('span', { text: 'Envío' }), el('span', { text: o.envio > 0 ? money.format(o.envio) : 'Sin cargo' })));
    b.appendChild(el('div', { class: 'shop-sum total' }, el('span', { text: 'Total' }), el('span', { text: money.format(o.total) })));
    if (o.pago) {
      var pg = o.pago, dl = el('dl');
      [['Banco', pg.banco], ['Titular', pg.titular]].forEach(function (r) { if (r[1]) { dl.appendChild(el('dt', { text: r[0] })); dl.appendChild(el('dd', { text: r[1] })); } });
      dl.appendChild(el('dt', { text: 'Tarjeta / CLABE' })); dl.appendChild(el('dd', { class: 'acct', text: pg.cuenta }));
      dl.appendChild(el('dt', { text: 'Importe' })); dl.appendChild(el('dd', { text: money.format(o.total) }));
      dl.appendChild(el('dt', { text: 'Concepto' })); dl.appendChild(el('dd', { text: o.folio }));
      b.appendChild(el('div', { class: 'shop-pay' }, el('p', { style: 'color:inherit;margin:0 0 10px', text: 'Deposita o transfiere exactamente ' + money.format(o.total) + ' y escribe ' + o.folio + ' como concepto:' }), dl));
      if (pg.instrucciones) b.appendChild(el('p', { text: pg.instrucciones }));
      b.appendChild(el('p', { text: 'Apartamos tus piezas hasta el ' + fmtFecha(pg.vence) + ' (si no recibimos el pago, el pedido se cancela solo). Cuando confirmemos tu depósito cambiará a «Pago recibido» y prepararemos tu envío.' }));
      var cp = el('button', { class: 'shop-btn2', type: 'button', text: 'Copiar número' }); cp.addEventListener('click', function () { copiar(pg.cuenta, cp); });
      b.appendChild(el('div', { class: 'shop-actions' },
        el('a', { class: 'btn wa', href: waLink('Hola, ya realicé el pago del pedido ' + o.folio + ' por ' + money.format(o.total) + '. Te comparto mi comprobante.'), target: '_blank', rel: 'noopener', text: 'Enviar comprobante por WhatsApp' }), cp));
    }
    var link = location.origin + location.pathname + '#pedido=' + o.token;
    var cl = el('button', { class: 'shop-btn2', type: 'button', text: 'Copiar enlace de seguimiento' }); cl.addEventListener('click', function () { copiar(link, cl); });
    var ref = el('button', { class: 'shop-btn2', type: 'button', text: 'Actualizar estatus', onclick: function () { verPedido(o.token); } });
    b.appendChild(el('p', { class: 'shop-meta', text: 'Guarda tu enlace de seguimiento: con él ves el estatus de tu pedido desde cualquier dispositivo.' }));
    b.appendChild(el('div', { class: 'shop-actions' }, ref, cl, el('button', { class: 'shop-btn2', type: 'button', text: 'Cerrar', onclick: function () { odlg.close(); } })));
  }
  function verPedido(token) {
    openOrder(function (b) { b.appendChild(el('p', { text: 'Consultando tu pedido…' })); });
    api('GET', '/api/tienda/pedidos/' + encodeURIComponent(token)).then(function (r) { openOrder(function (b) { renderPedido(b, r.pedido, false); }); })
      .catch(function (ex) { openOrder(function (b) { b.appendChild(el('h3', { text: 'No encontramos ese pedido' })); b.appendChild(el('p', { text: ex.status === 404 ? 'Revisa que el enlace esté completo.' : 'No pudimos conectar con la tienda en este momento. Intenta de nuevo más tarde o escríbenos por WhatsApp.' })); }); });
  }
  function openTrackList() {
    var ords = lsGet(KORD, []);
    if (ords.length === 1) return verPedido(ords[0].token);
    openOrder(function (b) {
      b.appendChild(el('h3', { text: 'Mis pedidos' }));
      var ul = el('ul', { class: 'shop-orders' });
      ords.forEach(function (o) { ul.appendChild(el('li', null, el('button', { type: 'button', onclick: function () { verPedido(o.token); } }, el('strong', { text: o.folio }), el('span', { text: fmtFecha(o.ts) })))); });
      b.appendChild(ul);
    });
  }

  /* ---------- carga del catálogo ---------- */
  function fetchJson(url, ms, headers) {
    var ctl = typeof AbortController === 'function' ? new AbortController() : null, t = ctl ? setTimeout(function () { ctl.abort(); }, ms) : null;
    return fetch(url, { headers: headers || {}, signal: ctl ? ctl.signal : undefined, cache: 'no-cache' }).then(function (r) { if (t) clearTimeout(t); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }, function (e) { if (t) clearTimeout(t); throw e; });
  }
  function accept(data, note, live) {
    state.items = (data && Array.isArray(data.productos) ? data.productos : []).filter(function (p) { return p && p.id && p.nombre; });
    state.note = note || ''; state.failed = false; state.live = !!live; render();
  }
  function fromSnapshot() {
    return fetchJson('tienda/catalogo.json', 8000).then(function (d) { accept(d, d.productos && d.productos.length ? 'Catálogo de referencia: para comprar, escríbenos por WhatsApp y confirma existencia y precio.' : '', false); })
      .catch(function () { state.failed = true; render(); });
  }
  function fromCache() {
    var d = lsGet(KEY, null);
    if (d && d.productos && d.productos.length) { accept(d, 'La tienda en línea no responde en este momento. Mostramos el último catálogo guardado; para comprar escríbenos por WhatsApp.', false); return true; }
    return false;
  }
  function loadCatalog(silent) {
    if (!API) return silent ? Promise.resolve() : fromSnapshot();
    return fetchJson(API + '/api/tienda/productos', 7000, { 'ngrok-skip-browser-warning': '1' }).then(function (d) {
      if (!d || !Array.isArray(d.productos)) throw new Error('formato');
      lsSet(KEY, d); accept(d, '', true);
    }).catch(function () { if (!silent && !fromCache()) fromSnapshot(); });
  }

  loadCatalog(false).then(function () {
    if (openFromHash()) return;
    var m = /^#pedido=([a-f0-9]{32})$/.exec(location.hash || '');
    if (m && API) { document.getElementById('tienda').scrollIntoView(); verPedido(m[1]); }
  });
})();
