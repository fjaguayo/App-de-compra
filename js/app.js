/* App de la tablet (v2 en marcha). La lista y los ajustes se guardan en esta tablet. */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var POR_K = {};
  PRODUCTOS.forEach(function (p) { POR_K[p.k] = p; });
  /* ---------- Catálogo común ----------
     Lo que se escanea y no está en el catálogo se añade como baldosa nueva, con la foto y el
     nombre de Open Food Facts, y se comparte con los móviles (hogares/{id}/productos). */
  function normalizarProducto(x) {
    if (!x || !x.k || !x.n) return null;
    var tipo = TIPOS.filter(function (t) { return t.id === x.c && t.id !== 'todo'; })[0] || TIPOS.filter(function (t) { return t.id === 'despensa'; })[0];
    var o = {};
    ['k', 'n', 'c', 't', 'u', 'p', 'foto', 'codigo', 'a', 'propio', 'ok'].forEach(function (c) { if (x[c] != null) o[c] = x[c]; });
    o.c = tipo.id; o.t = tipo.tint; o.u = o.u || 'ud'; o.propio = true;
    o.p = Array.isArray(o.p) && o.p.length === TIENDAS.length ? o.p : TIENDAS.map(function () { return null; });
    o.a = Array.isArray(o.a) ? o.a : [];
    if (o.foto && !/^https:\/\//.test(o.foto)) delete o.foto;
    return o;
  }
  function meterEnCatalogo(o) {
    var ya = POR_K[o.k];
    if (ya && !ya.propio) return false;
    if (ya) { Object.keys(o).forEach(function (c) { ya[c] = o[c]; }); return true; }
    PRODUCTOS.push(o);
    POR_K[o.k] = o;
    return true;
  }
  function guardarProductosLocal() {
    try { localStorage.setItem('apunta.productos', JSON.stringify(PRODUCTOS.filter(function (p) { return p.propio; }))); } catch (e) {}
  }
  /* Un elemento de la lista que apunta a un producto que aún no ha llegado de la nube */
  function asegurarProducto(i) {
    if (i && i.k && !POR_K[i.k]) meterEnCatalogo(normalizarProducto({ k: i.k, n: 'Producto', c: 'despensa' }));
    return i;
  }
  var Catalogo = window.Catalogo = {
    anadir: function (x) {
      var o = normalizarProducto(x);
      if (!o) return null;
      meterEnCatalogo(o);
      guardarProductosLocal();
      Voz.reindexar();
      if (Nube.guardarProducto) Nube.guardarProducto(o);
      if (estado.pagina === 'comprar') pintarRejilla(false);
      return o.k;
    },
    mezclar: function (lista) {
      var cambio = false;
      (lista || []).forEach(function (x) { var o = normalizarProducto(x); if (o && meterEnCatalogo(o)) cambio = true; });
      if (!cambio) return;
      guardarProductosLocal();
      Voz.reindexar();
      Precios.aplicar();
      refrescar();
    }
  };
  /* ---------- Precios reales (de los tickets) ----------
     hogares/{id}/precios/{producto} = { p: [Mercadona, Hipercor, Lidl], f: [fechas] }.
     Sustituyen a los precios de ejemplo de esa tienda. */
  var Precios = (function () {
    var CLAVE = 'apunta.precios';
    var reales = {};
    try { reales = JSON.parse(localStorage.getItem(CLAVE) || '{}') || {}; } catch (e) { reales = {}; }
    function aplicar() {
      Object.keys(reales).forEach(function (k) {
        var prod = POR_K[k], r = reales[k];
        if (!prod || !r || !Array.isArray(r.p)) return;
        r.p.forEach(function (v, i) { if (typeof v === 'number' && v > 0 && i < TIENDAS.length) prod.p[i] = v; });
      });
    }
    function guardarLocal() { try { localStorage.setItem(CLAVE, JSON.stringify(reales)); } catch (e) {} }
    function poner(k, tienda, valor, fecha) {
      var r = reales[k] || (reales[k] = { p: TIENDAS.map(function () { return null; }), f: TIENDAS.map(function () { return null; }) });
      if ((r.f[tienda] || 0) > fecha) return;   /* ya había uno más reciente */
      r.p[tienda] = Math.round(valor * 100) / 100;
      r.f[tienda] = fecha;
      guardarLocal();
      aplicar();
      if (Nube.guardarDoc) Nube.guardarDoc('precios', k, { p: r.p, f: r.f }, true);
    }
    function mezclar(lista) {
      (lista || []).forEach(function (x) {
        if (!x.id || !Array.isArray(x.p)) return;
        var r = reales[x.id] || (reales[x.id] = { p: TIENDAS.map(function () { return null; }), f: TIENDAS.map(function () { return null; }) });
        x.p.forEach(function (v, i) {
          var f = (x.f || [])[i] || 0;
          if (typeof v === 'number' && f >= (r.f[i] || 0)) { r.p[i] = v; r.f[i] = f; }
        });
      });
      guardarLocal();
      aplicar();
    }
    function recientes(n) {
      var l = [];
      Object.keys(reales).forEach(function (k) {
        if (!POR_K[k]) return;
        reales[k].p.forEach(function (v, i) { if (typeof v === 'number') l.push({ k: k, s: i, v: v, f: reales[k].f[i] || 0 }); });
      });
      return l.sort(function (a, b) { return b.f - a.f; }).slice(0, n || 20);
    }
    return { aplicar: aplicar, poner: poner, mezclar: mezclar, recientes: recientes };
  })();

  /* Productos añadidos en otras sesiones */
  (function () {
    try {
      (JSON.parse(localStorage.getItem('apunta.productos') || '[]') || []).forEach(function (x) { var o = normalizarProducto(x); if (o) meterEnCatalogo(o); });
      Voz.reindexar();
    } catch (e) {}
    Precios.aplicar();
  })();

  var IC = {
    x: '<svg class="ac-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    menos: '<svg class="ac-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>',
    mas: '<svg class="ac-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    check: '<svg class="ac-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    mic: '<svg class="ac-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/></svg>'
  };

  var RM = window.matchMedia('(prefers-reduced-motion: reduce)');
  function quieto() { return RM.matches || document.documentElement.classList.contains('quieto'); }
  function euros(x) { return x == null || isNaN(x) ? '—' : x.toFixed(2).replace('.', ',') + ' €'; }
  function por(x, q) { return x == null ? null : x * q; }
  function conPrecio(p) { return p.p.some(function (x) { return x != null; }); }
  function cant(q) { return (Math.round(q * 10) / 10).toString().replace('.', ','); }
  function minimo(p) { var v = p.filter(function (x) { return x != null; }); return v.length ? Math.min.apply(null, v) : null; }
  function masBarata(p) { var m = minimo(p); return m == null ? 0 : p.indexOf(m); }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function burbuja(k, cls) {
    var p = POR_K[k];
    if (p && p.foto) return '<span class="ac-bubble ac-bubble--foto ' + (cls || '') + '"><img src="' + esc(p.foto) + '" alt="" draggable="false" loading="lazy"></span>';
    if (p && p.propio) return burbujaLibre(p.n, cls);
    return '<span class="ac-bubble ' + (cls || '') + '"><img src="img/' + k + '.svg" alt="" draggable="false"></span>';
  }
  function burbujaLibre(txt, cls) { return '<span class="ac-bubble libre ' + (cls || '') + '">' + esc(txt.charAt(0).toUpperCase()) + '</span>'; }

  /* ---------- Estado ---------- */
  var estado, ultimos = null;
  var ajustes = { noche: false, quieto: false, reposo: true, pronto: true };
  function estadoInicial() {
    return {
      lista: [],
      tipo: 'todo',
      pagina: 'comprar'
    };
  }
  estado = estadoInicial();

  /* ---------- Guardado en la tablet ----------
     De momento en la memoria del navegador (localStorage). En el paso 4 del plan
     se sincroniza con Firestore para que el móvil vea lo mismo. */
  var CLAVE = 'compra.v2';
  function guardar() {
    try {
      localStorage.setItem(CLAVE, JSON.stringify({ v: 2, lista: estado.lista, ajustes: ajustes, fecha: Date.now() }));
    } catch (e) {}
    Nube.cambio(estado.lista);
  }
  function nuevoId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function cargar() {
    try {
      var d = JSON.parse(localStorage.getItem(CLAVE) || 'null');
      if (!d || !Array.isArray(d.lista)) return;
      estado.lista = d.lista.filter(function (i) { return i && (i.libre || i.k); }).map(asegurarProducto);
      estado.lista.forEach(function (i, n) { i.id = String(i.id); if (!i.t) i.t = n; });
      if (d.ajustes) Object.keys(ajustes).forEach(function (k) { if (typeof d.ajustes[k] === 'boolean') ajustes[k] = d.ajustes[k]; });
    } catch (e) {}
  }
  cargar();
  /* Pide al navegador que no borre estos datos aunque falte espacio */
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});

  /* ---------- Lo que se acaba ----------
     Cada vez que un producto se apunta (porque se ha acabado) se guarda la fecha en
     hogares/{id}/historial/{producto}. Con 3 ciclos o más se calcula cada cuánto suele
     hacer falta (media ponderada: pesan más los últimos) y se avisa cuando toca:
     en el móvil, «Puede que falte pronto»; en la tablet, como mucho una pregunta al día.
     Nunca se apunta nada solo. */
  var DIA = 86400000;
  var Pronto = (function () {
    var CLAVE = 'apunta.historial';
    var hist = {};
    try { hist = JSON.parse(localStorage.getItem(CLAVE) || '{}') || {}; } catch (e) { hist = {}; }
    function guardarLocal() { try { localStorage.setItem(CLAVE, JSON.stringify(hist)); } catch (e) {} }
    function apuntado(k, cuando) {
      var ahora = cuando || Date.now();
      var h = hist[k] || (hist[k] = { f: [] });
      var ult = h.f.length ? h.f[h.f.length - 1] : 0;
      if (ahora - ult < 2 * DIA) return;   /* apuntado y quitado varias veces el mismo día: cuenta una */
      h.f = h.f.concat([ahora]).slice(-12);
      delete h.pos;
      guardarLocal();
      if (Nube.guardarDoc) Nube.guardarDoc('historial', k, { f: h.f, pos: 0 }, true);
    }
    function mezclar(lista) {
      (lista || []).forEach(function (x) {
        if (!x.id || !Array.isArray(x.f)) return;
        var mio = hist[x.id] || { f: [] };
        var todas = mio.f.concat(x.f).filter(function (v) { return typeof v === 'number'; }).sort(function (a, b) { return a - b; });
        var f = [];
        todas.forEach(function (v) { if (!f.length || v - f[f.length - 1] >= 2 * DIA) f.push(v); });
        hist[x.id] = { f: f.slice(-12), pos: Math.max(mio.pos || 0, x.pos || 0) || undefined };
      });
      guardarLocal();
    }
    /* Cada cuánto hace falta, o null si aún no hay datos suficientes */
    function ciclo(k) {
      var h = hist[k];
      if (!h || h.f.length < 4) return null;
      var d = [], peso = 0, suma = 0;
      for (var i = 1; i < h.f.length; i++) d.push(h.f[i] - h.f[i - 1]);
      d.forEach(function (x, n) { var w = n + 1; suma += x * w; peso += w; });
      var media = suma / peso;
      return { media: media, proximo: h.f[h.f.length - 1] + media };
    }
    /* Productos que probablemente falten ya o muy pronto, y que no están en la lista */
    function candidatos() {
      var ahora = Date.now();
      return Object.keys(hist).filter(function (k) {
        if (!POR_K[k]) return false;
        var it = enLista(k);
        if (it && !it.hecho) return false;
        if (hist[k].pos && hist[k].pos > ahora) return false;
        var c = ciclo(k);
        if (!c) return false;
        return ahora >= c.proximo - Math.min(2 * DIA, c.media * 0.15) && ahora < c.proximo + 3 * c.media;
      }).sort(function (a, b) { return ciclo(a).proximo - ciclo(b).proximo; });
    }
    /* «Aún queda»: no vuelve a preguntar hasta dentro de un tercio del ciclo (mínimo un día) */
    function aplazar(k) {
      var c = ciclo(k);
      var h = hist[k] || (hist[k] = { f: [] });
      h.pos = Date.now() + Math.max(DIA, c ? c.media / 3 : DIA);
      guardarLocal();
      if (Nube.guardarDoc) Nube.guardarDoc('historial', k, { pos: h.pos }, true);
    }
    function textoCiclo(k) {
      var c = ciclo(k);
      if (!c) return '';
      var dias = Math.round(c.media / DIA);
      return dias <= 1 ? 'Suele hacer falta cada día' : dias < 14 ? 'Suele hacer falta cada ' + dias + ' días'
        : 'Suele hacer falta cada ' + Math.round(dias / 7) + ' semanas';
    }
    return { apuntado: apuntado, mezclar: mezclar, ciclo: ciclo, candidatos: candidatos, aplazar: aplazar, textoCiclo: textoCiclo, hist: function () { return hist; } };
  })();
  window.Pronto = Pronto;

  function enLista(k) { return estado.lista.filter(function (i) { return i.k === k; })[0]; }
  function pendientes() { return estado.lista.filter(function (i) { return !i.hecho; }); }

  function apuntar(k, q, s) {
    var ya = enLista(k);
    if (!ya || ya.hecho) Pronto.apuntado(k);
    if (ya) { ya.q += q; ya.s = s; ya.hecho = false; return { item: ya, nuevo: false, q: q }; }
    var it = { id: nuevoId(), k: k, q: q, s: s, hecho: false, t: Date.now() };
    estado.lista.push(it);
    return { item: it, nuevo: true, q: q };
  }
  function apuntarLibre(txt) {
    var ya = estado.lista.filter(function (i) { return i.libre && i.libre.toLowerCase() === txt.toLowerCase(); })[0];
    if (ya) { ya.q += 1; ya.hecho = false; return { item: ya, nuevo: false, q: 1 }; }
    var it = { id: nuevoId(), libre: txt, q: 1, hecho: false, t: Date.now() };
    estado.lista.push(it);
    return { item: it, nuevo: true, q: 1 };
  }
  /* Quitar de la lista y tachar, para las órdenes de voz */
  function buscarEnLista(c) {
    if (c.k) return enLista(c.k);
    var s = Voz.sonido(c.libre);
    return estado.lista.filter(function (i) {
      if (!i.libre) return false;
      var x = Voz.sonido(i.libre);
      return x === s || x.indexOf(s) !== -1 || s.indexOf(x) !== -1;
    })[0];
  }
  function quitar(item) {
    var pos = estado.lista.indexOf(item);
    estado.lista.splice(pos, 1);
    return { quitado: item, pos: pos };
  }
  function tachar(item) {
    var antes = item.hecho;
    item.hecho = true;
    return { tachado: item, antes: antes };
  }
  /* Deshacer va por id: la lista puede haberse recargado desde la nube entre medias */
  function porId(id) { return estado.lista.filter(function (i) { return i.id === id; })[0]; }
  function deshacer(cambios) {
    cambios.slice().reverse().forEach(function (c) {
      if (c.quitado) { if (!porId(c.quitado.id)) estado.lista.splice(Math.min(c.pos, estado.lista.length), 0, c.quitado); return; }
      if (c.tachado) { var t = porId(c.tachado.id); if (t) t.hecho = c.antes; return; }
      if (c.nuevo) { estado.lista = estado.lista.filter(function (i) { return i.id !== c.item.id; }); return; }
      var it = porId(c.item.id);
      if (it) it.q = Math.max(0, it.q - c.q);
    });
    if (ultimos === cambios) ultimos = null;
    estado.lista = estado.lista.filter(function (i) { return i.libre || i.q > 0; });
    refrescar();
  }


  function refrescar() {
    var n = pendientes().length;
    var b = $('#badge');
    b.textContent = n;
    b.hidden = n === 0;
    b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
    pintarTipos();
    if (estado.pagina === 'comprar') pintarRejilla(false);
    if (estado.pagina === 'lista') pintarLista();
    pintarMovil();
    guardar();
  }

  /* ---------- Fecha ---------- */
  function pintarFecha() {
    var f = new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
    $('#fecha').textContent = f.charAt(0).toUpperCase() + f.slice(1);
  }

  /* ---------- Navegación ---------- */
  function irA(p) {
    if (estado.pagina === 'escanear' && p !== 'escanear') pararCamara();
    estado.pagina = p;
    $$('#tabs .ac-topnav__tab').forEach(function (t) {
      if (t.dataset.p === p) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
    });
    $$('.page').forEach(function (pg) { pg.hidden = pg.id !== 'p-' + p; });
    document.documentElement.setAttribute('data-pagina', p);
    var pg = $('#p-' + p);
    if (!quieto()) { pg.classList.remove('entra'); void pg.offsetWidth; pg.classList.add('entra'); }
    if (p === 'comprar') pintarRejilla(true);
    if (p === 'lista') pintarLista();
    if (p === 'precios') pintarPrecios();
    if (p === 'escanear') prepararEscaner();
  }
  $$('#tabs .ac-topnav__tab').forEach(function (t) { t.addEventListener('click', function () { irA(t.dataset.p); }); });

  /* ---------- Tipos (izquierda) ---------- */
  function pintarTipos() {
    var cuenta = {};
    pendientes().forEach(function (i) { if (i.k) { var c = POR_K[i.k].c; cuenta[c] = (cuenta[c] || 0) + 1; } });
    $('#tipos').innerHTML = TIPOS.map(function (t) {
      var n = t.id === 'todo' ? 0 : (cuenta[t.id] || 0);
      return '<button class="tipo" data-c="' + t.id + '" style="--c:' + t.color + ';--t:var(--tint-' + t.tint + ')"' + (estado.tipo === t.id ? ' aria-current="true"' : '') + '>' +
        '<span class="tipo__punto"></span><span class="tipo__nombre">' + t.nombre + '</span>' +
        (n ? '<span class="tipo__n">' + n + '</span>' : '') + '</button>';
    }).join('');
    $$('#tipos .tipo').forEach(function (b) {
      b.addEventListener('click', function () {
        if ($('#buscar').value) { $('#buscar').value = ''; pintarRejilla(false); }
        marcarTipo(b.dataset.c);
        var sc = $('#comprar-scroll');
        var destino = b.dataset.c === 'todo' ? 0 : ($('#sec-' + b.dataset.c) ? $('#sec-' + b.dataset.c).offsetTop - sc.offsetTop - 8 : 0);
        bloqueoEspia = Date.now() + 700;
        sc.scrollTo({ top: destino, behavior: quieto() ? 'auto' : 'smooth' });
      });
    });
  }
  function marcarTipo(id) {
    estado.tipo = id;
    $$('#tipos .tipo').forEach(function (x) { if (x.dataset.c === id) x.setAttribute('aria-current', 'true'); else x.removeAttribute('aria-current'); });
  }
  /* Al desplazarse, se marca el tipo que se está viendo */
  var bloqueoEspia = 0;
  $('#comprar-scroll').addEventListener('scroll', function () {
    if (Date.now() < bloqueoEspia || $('#buscar').value) return;
    var sc = this, actual = 'todo';
    if (sc.scrollTop > 20) {
      $$('.seccion', sc).forEach(function (sec) { if (sec.offsetTop - sc.offsetTop - 120 <= sc.scrollTop) actual = sec.dataset.c; });
    }
    if (actual !== estado.tipo) marcarTipo(actual);
  }, { passive: true });

  /* ---------- Secciones y baldosas ---------- */
  function baldosa(p, i, animar) {
    var it = enLista(p.k);
    var marca = it && !it.hecho ? '<span class="ac-food__inlist">' + cant(it.q) + ' ' + p.u + '</span>' : '';
    return '<button class="ac-food' + (animar && !quieto() ? ' entra' : '') + (marca ? ' en-lista' : '') + '" style="--i:' + i + '" data-k="' + p.k + '">' +
      '<span class="ac-food__name">' + esc(p.n) + '</span><span class="ac-food__price">' + (conPrecio(p) ? 'desde ' + euros(minimo(p.p)) + '/' + p.u : 'Escaneado') + '</span>' +
      burbuja(p.k) + marca + '<span class="ac-food__mas" aria-hidden="true">' + (marca ? IC.check : IC.mas) + '</span></button>';
  }
  function pintarRejilla(animar) {
    var q = Voz.sonido($('#buscar').value);
    $('#tipo-titulo').textContent = q ? 'Buscando' : '¿Qué falta en casa?';
    var g = $('#grid'), n = 0, html = '';
    TIPOS.forEach(function (t) {
      if (t.id === 'todo') return;
      var prods = PRODUCTOS.filter(function (p) {
        if (p.c !== t.id) return false;
        if (!q) return true;
        return (' ' + Voz.sonido(p.n + ' ' + p.a.join(' '))).indexOf(' ' + q) !== -1 || Voz.sonido(p.n).indexOf(q) !== -1;
      });
      if (!prods.length) return;
      var enL = prods.filter(function (p) { var it = enLista(p.k); return it && !it.hecho; }).length;
      html += '<section class="seccion" id="sec-' + t.id + '" data-c="' + t.id + '" style="--c:' + t.color + ';--t:var(--tint-' + t.tint + ')">' +
        '<header class="seccion__cab"><h2>' + t.nombre + '</h2>' +
        (enL ? '<span class="seccion__n">' + enL + ' en la lista</span>' : '') + '</header>' +
        '<div class="ac-foodgrid">' + prods.map(function (p) { return baldosa(p, n++, animar); }).join('') + '</div></section>';
    });
    if (!html) {
      g.innerHTML = '<div class="vacio-busqueda tablet-body ac-muted">No hay nada con ese nombre. Prueba con el micrófono.</div>';
      return;
    }
    g.innerHTML = html;
    $$('.ac-food', g).forEach(function (b) { b.addEventListener('click', function () { abrirFicha(POR_K[b.dataset.k], b); }); });
  }
  $('#buscar').addEventListener('input', function () { pintarRejilla(false); $('#comprar-scroll').scrollTop = 0; marcarTipo('todo'); });

  /* ---------- Ficha que sube desde abajo ---------- */
  function cerrarCapa(cb) {
    var c = $('#capa').firstChild;
    if (!c) { cb && cb(); return; }
    if (quieto()) { $('#capa').innerHTML = ''; cb && cb(); return; }
    c.classList.add('sale');
    setTimeout(function () { $('#capa').innerHTML = ''; cb && cb(); }, 220);
  }

  function abrirFicha(p) {
    var it = enLista(p.k);
    var q = 1, sel = masBarata(p.p);
    var mejor = sel;
    var tiendas = TIENDAS.map(function (t, i) {
      return '<button class="ac-store-card" role="radio" aria-checked="' + (i === sel) + '" data-i="' + i + '">' +
        (i === mejor && conPrecio(p) ? '<span class="ac-chip ac-chip--ok">Más barato</span>' : '') +
        '<span class="ac-store-card__name"><span class="ac-store">' + t.id + '</span>' + t.nombre + '</span>' +
        '<span class="ac-store-card__kg">' + euros(p.p[i]) + ' <small>/' + p.u + '</small></span>' +
        '<span class="ac-store-card__meta">Precio del ' + FECHA_PRECIOS + '</span></button>';
    }).join('');
    var estadoCasa = it && !it.hecho
      ? '<span class="ac-chip ac-chip--ok">Ya en la lista: ' + cant(it.q) + ' ' + p.u + '</span>'
      : '<span class="ac-chip ac-chip--out">Falta en casa</span>';
    $('#capa').innerHTML =
      '<div class="ac-scrim"><div class="ac-modal" role="dialog" aria-modal="true" aria-label="' + esc(p.n) + '" style="--tint:var(--tint-' + p.t + ')">' +
      '<button class="ac-modal__close" aria-label="Cerrar">' + IC.x + '</button>' +
      '<div class="ac-modal__hero"><h2 class="ac-modal__name">' + esc(p.n) + '</h2>' + estadoCasa + burbuja(p.k) + '</div>' +
      '<div class="ac-stepper" role="group" aria-label="Cantidad"><button class="ac-stepper__btn" data-d="-1" aria-label="Quitar uno">' + IC.menos + '</button>' +
      '<div class="ac-stepper__val" aria-live="polite"><b>1</b><span>' + p.u + '</span></div>' +
      '<button class="ac-stepper__btn ac-stepper__btn--plus" data-d="1" aria-label="Añadir uno">' + IC.mas + '</button></div>' +
      '<div class="ac-stores" role="radiogroup" aria-label="Supermercado">' + tiendas + '</div>' +
      '<div class="ac-modal__foot"><button class="ac-btn ac-btn--primary ac-btn--xl ac-btn--block" id="anadir">' + IC.mas + '<span>Añadir</span></button>' +
      '<span class="caption ac-muted" style="text-align:center" id="estimado"></span></div></div></div>';

    var capa = $('#capa .ac-scrim'), m = $('.ac-modal', capa);
    var val = $('.ac-stepper__val b', m), menos = $('[data-d="-1"]', m), btn = $('#anadir', m), est = $('#estimado', m);
    function upd(bump) {
      val.textContent = q;
      if (bump && !quieto()) { val.classList.remove('is-bump'); void val.offsetWidth; val.classList.add('is-bump'); }
      menos.disabled = q <= 1;
      btn.lastChild.textContent = 'Añadir ' + q + ' ' + p.u + ' a la lista';
      est.textContent = p.p[sel] == null ? 'Sin precio todavía en ' + TIENDAS[sel].nombre : 'Unos ' + euros(p.p[sel] * q) + ' en ' + TIENDAS[sel].nombre + ' · precios de ejemplo';
    }
    $$('.ac-stepper__btn', m).forEach(function (b) {
      b.addEventListener('click', function () { q = Math.max(1, Math.min(20, q + (+b.dataset.d))); upd(true); });
    });
    $$('.ac-store-card', m).forEach(function (c) {
      c.addEventListener('click', function () {
        $$('.ac-store-card', m).forEach(function (x) { x.setAttribute('aria-checked', 'false'); });
        c.setAttribute('aria-checked', 'true'); sel = +c.dataset.i; upd(false);
      });
    });
    btn.addEventListener('click', function () {
      var origen = $('.ac-modal__hero .ac-bubble', m);
      volar(origen, burbuja(p.k));
      var cambio = apuntar(p.k, q, sel);
      cerrarCapa(function () {
        refrescar();
        aviso(burbuja(p.k, 'ac-bubble--sm') + '<span>' + esc(p.n) + ' (' + q + ' ' + p.u + ') a la lista</span>', [cambio]);
      });
    });
    $('.ac-modal__close', m).addEventListener('click', function () { cerrarCapa(); });
    capa.addEventListener('click', function (e) { if (e.target === capa) cerrarCapa(); });
    upd(false);
  }

  /* El dibujo vuela hasta "Mi lista" */
  function volar(desde, html) {
    if (quieto() || !desde || !desde.animate) return;
    var a = desde.getBoundingClientRect(), b = $('#tab-lista').getBoundingClientRect();
    var el = document.createElement('div');
    el.className = 'vuela';
    el.innerHTML = html;
    var t = 96;
    el.style.left = (a.left + a.width / 2 - t / 2) + 'px';
    el.style.top = (a.top + a.height / 2 - t / 2) + 'px';
    document.body.appendChild(el);
    var dx = (b.left + b.width / 2) - (a.left + a.width / 2), dy = (b.top + b.height / 2) - (a.top + a.height / 2);
    var anim = el.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: 'translate(' + dx * 0.55 + 'px,' + (dy * 0.55 - 120) + 'px) scale(0.8)', opacity: 1, offset: 0.55 },
      { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(0.25)', opacity: 0.2 }
    ], { duration: 650, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' });
    anim.onfinish = function () {
      el.remove();
      var tab = $('#tab-lista');
      tab.classList.remove('recibe'); void tab.offsetWidth; tab.classList.add('recibe');
    };
  }

  /* ---------- Aviso con Deshacer ---------- */
  var tAviso;
  function aviso(html, cambios) {
    if (cambios) ultimos = cambios;
    var A = $('#avisos');
    clearTimeout(tAviso);
    A.innerHTML = '<div class="ac-toast ac-toast--xl" role="status"><span class="ac-toast__msg">' + html + '</span>' +
      (cambios ? '<button class="ac-btn">Deshacer</button>' : '') + '<span class="ac-toast__timer"></span></div>';
    var t = A.firstChild;
    function irse() { t.classList.add('is-leaving'); setTimeout(function () { if (t.parentNode) t.remove(); }, 300); }
    if (cambios) $('button', t).addEventListener('click', function () { deshacer(cambios); clearTimeout(tAviso); irse(); });
    tAviso = setTimeout(irse, 6000);
  }

  /* ---------- Mi lista ---------- */
  function pintarLista() {
    var cuerpo = $('#lista-cuerpo');
    var grupos = TIENDAS.map(function () { return []; });
    var libres = [];
    estado.lista.forEach(function (i) { if (i.libre) libres.push(i); else grupos[i.s].push(i); });

    if (!estado.lista.length) {
      cuerpo.innerHTML = '<div class="ac-empty"><div class="ac-medal">' + IC.check + '</div><h2 class="title" style="margin:0">Todo en casa</h2>' +
        '<p class="tablet-body ac-muted" style="margin:0">No falta nada. Cuando se acabe algo, tócalo en Comprar o díselo al micrófono.</p></div>';
    } else {
      var html = '<div class="page-head"><h1 class="title">Mi lista</h1><span class="tablet-body ac-muted">Toca el círculo cuando ya no haga falta</span></div>';
      grupos.forEach(function (g, si) {
        if (!g.length) return;
        var tot = g.reduce(function (s, i) { return s + (POR_K[i.k].p[si] || 0) * i.q; }, 0);
        html += '<section class="seccion seccion--tienda"><header class="seccion__cab"><h2><span class="ac-store">' + TIENDAS[si].id + '</span>' + TIENDAS[si].nombre + '</h2><span class="seccion__n">unos ' + euros(tot) + '</span></header>';
        html += '<ul class="ac-list lista-grande">' + g.map(function (i) { return filaLista(i, si); }).join('') + '</ul></section>';
      });
      if (libres.length) {
        html += '<section class="seccion seccion--libre"><header class="seccion__cab"><h2><span class="ac-store ac-store--libre">?</span>Apuntado tal cual</h2><span class="seccion__n">se revisa en el móvil</span></header>';
        html += '<ul class="ac-list lista-grande">' + libres.map(function (i) { return filaLista(i, -1); }).join('') + '</ul></section>';
      }
      cuerpo.innerHTML = html;
    }
    $$('.ac-li', cuerpo).forEach(function (li) {
      var it = estado.lista.filter(function (x) { return String(x.id) === li.dataset.id; })[0];
      $('.check-btn', li).addEventListener('click', function () {
        it.hecho = !it.hecho;
        li.setAttribute('aria-checked', String(it.hecho));
        refrescarSinLista();
        pintarResumen();
      });
      $$('.ac-stepper__btn', li).forEach(function (b) {
        b.addEventListener('click', function () {
          it.q = Math.max(1, Math.min(20, it.q + (+b.dataset.d)));
          $('.ac-stepper__val b', li).textContent = cant(it.q);
          $('[data-d="-1"]', li).disabled = it.q <= 1;
          var pr = $('.ac-li__price', li);
          if (pr) pr.textContent = euros(por(POR_K[it.k].p[it.s], it.q));
          pintarResumen();
          guardar();
        });
      });
    });
    pintarResumen();
  }
  function refrescarSinLista() {
    var n = pendientes().length;
    $('#badge').textContent = n; $('#badge').hidden = n === 0;
    pintarTipos();
    guardar();
  }
  function filaLista(i, si) {
    if (i.libre) {
      return '<li class="ac-li" data-id="' + i.id + '" aria-checked="' + i.hecho + '">' +
        '<button class="check-btn" aria-label="Ya no hace falta"><span class="ac-check-round">' + IC.check + '</span></button>' +
        burbujaLibre(i.libre, 'ac-bubble--lg') +
        '<div class="ac-li__main"><span class="ac-li__name">' + esc(i.libre) + '</span><span class="ac-li__meta">Apuntado tal cual</span></div></li>';
    }
    var p = POR_K[i.k];
    return '<li class="ac-li" data-id="' + i.id + '" aria-checked="' + i.hecho + '">' +
      '<button class="check-btn" aria-label="Ya no hace falta"><span class="ac-check-round">' + IC.check + '</span></button>' +
      burbuja(p.k, 'ac-bubble--lg') +
      '<div class="ac-li__main"><span class="ac-li__name">' + esc(p.n) + '</span><span class="ac-li__meta">' + (p.p[si] == null ? 'sin precio' : euros(p.p[si]) + '/' + p.u) + '</span></div>' +
      '<div class="ac-stepper ac-stepper--sm"><button class="ac-stepper__btn" data-d="-1" aria-label="Quitar uno"' + (i.q <= 1 ? ' disabled' : '') + '>' + IC.menos + '</button>' +
      '<div class="ac-stepper__val"><b>' + cant(i.q) + '</b><span>' + p.u + '</span></div>' +
      '<button class="ac-stepper__btn ac-stepper__btn--plus" data-d="1" aria-label="Añadir uno">' + IC.mas + '</button></div>' +
      '<span class="ac-li__price">' + euros(por(p.p[si], i.q)) + '</span></li>';
  }
  function pintarResumen() {
    var pend = pendientes();
    var total = estado.lista.length, hechos = total - pend.length;
    var gasto = pend.reduce(function (s, i) { return i.k ? s + (POR_K[i.k].p[i.s] || 0) * i.q : s; }, 0);
    var r = 70, C = 2 * Math.PI * r, frac = total ? hechos / total : 1;
    $('#lista-resumen').innerHTML =
      '<div class="ac-card resumen">' +
      '<div class="ac-ring"><svg viewBox="0 0 168 168"><circle class="ac-ring__track" cx="84" cy="84" r="' + r + '"/>' +
      '<circle class="ac-ring__val" cx="84" cy="84" r="' + r + '" stroke-dasharray="' + C + '" stroke-dashoffset="' + (C * (1 - frac)) + '"/></svg>' +
      '<div class="ac-ring__label"><span class="ac-ring__num">' + pend.length + '</span><span class="ac-ring__cap">por comprar</span></div></div>' +
      '<div class="resumen__gasto"><span class="caption ac-muted">Gasto aproximado</span><b class="title">' + euros(gasto) + '</b></div>' +
      '<p class="caption ac-muted" style="margin:0;text-align:center">En la app de verdad, esta lista aparece al momento en el móvil para ir al súper.</p>' +
      '</div>';
  }

  /* ---------- Precios ---------- */
  function pintarPrecios() {
    $('.js-fecha-precios').textContent = FECHA_PRECIOS;
    $('#precios').innerHTML = PRODUCTOS.filter(conPrecio).map(function (p) {
      var max = Math.max.apply(null, p.p.map(function (x) { return x || 0; })), mi = masBarata(p.p);
      return '<div class="ac-card precio-card"><div class="precio-card__head">' + burbuja(p.k) + '<div><b class="body-strong">' + esc(p.n) + '</b><div class="caption ac-muted">por ' + p.u + '</div></div></div>' +
        TIENDAS.map(function (t, i) {
          return '<div class="ac-price" data-best="' + (i === mi) + '"><span class="ac-store">' + t.id + '</span><span class="ac-price__store">' + t.nombre + '</span>' +
            '<span class="ac-bar__track"><span class="ac-bar__fill" style="width:' + Math.round((p.p[i] || 0) / max * 100) + '%"></span></span>' +
            '<span class="ac-price__val">' + euros(p.p[i]) + '</span></div>';
        }).join('') + '</div>';
    }).join('');
  }

  /* ---------- Voz ---------- */
  var rec = null, tCuenta = null;
  function abrirVoz(fraseDePrueba) {
    var t = $('#avisos .ac-toast'); if (t) t.remove();
    $('#capa').innerHTML =
      '<div class="ac-scrim ac-scrim--center"><div class="voz" role="dialog" aria-modal="true" aria-label="Dime qué falta">' +
      '<button class="ac-modal__close voz__cerrar" aria-label="Cerrar">' + IC.x + '</button>' +
      '<button class="voz__orb" id="voz-orb" aria-label="Volver a escuchar">' + IC.mic + '</button>' +
      '<p class="voz__estado title" id="voz-estado">Te escucho…</p>' +
      '<p class="voz__texto" id="voz-texto">Di lo que falta, por ejemplo: «tomate, leche y lejía»</p>' +
      '<button class="ac-btn ac-btn--text voz__ayuda" id="voz-ayuda">¿Qué puedo decir?</button>' +
      '<div class="voz__items" id="voz-items"></div>' +
      '<div class="voz__ejemplos" id="voz-ejemplos" hidden></div>' +
      '<div class="voz__pie" id="voz-pie" hidden><button class="ac-btn ac-btn--neutral ac-btn--xl" id="voz-otra">Decir otra vez</button>' +
      '<button class="ac-btn ac-btn--primary ac-btn--xl cuenta" id="voz-ok">' + IC.check + '<span>Apuntar</span></button></div>' +
      '</div></div>';
    var capa = $('#capa .ac-scrim');
    $('.voz__cerrar', capa).addEventListener('click', cerrarVoz);
    capa.addEventListener('click', function (e) { if (e.target === capa) cerrarVoz(); });
    $('#voz-orb').addEventListener('click', empezarEscucha);
    $('#voz-ayuda').addEventListener('click', function () {
      clearTimeout(tCuenta);
      if (rec) { try { rec.abort(); } catch (e) {} rec = null; }
      abrirGuia();
    });
    if (fraseDePrueba) procesar(fraseDePrueba);
    else empezarEscucha();
  }
  function cerrarVoz() {
    clearTimeout(tCuenta);
    if (rec) { try { rec.abort(); } catch (e) {} rec = null; }
    cerrarCapa();
  }
  function mostrarEjemplos(msg) {
    $('#voz-orb').classList.remove('escucha');
    $('#voz-estado').textContent = msg;
    $('#voz-texto').textContent = 'Para ver cómo funciona, toca una de estas frases:';
    var E = $('#voz-ejemplos');
    var frases = ['Tomate, leche y lejía', 'Dos kilos de naranjas del Lidl', 'Quita la leche', 'Ya he comprado el pan', '¿Qué falta?'];
    E.innerHTML = frases.map(function (f) { return '<button class="ac-btn ac-btn--tonal">«' + f + '»</button>'; }).join('');
    E.hidden = false;
    $$('button', E).forEach(function (b, i) { b.addEventListener('click', function () { E.hidden = true; procesar(frases[i]); }); });
  }
  function empezarEscucha() {
    clearTimeout(tCuenta);
    $('#voz-items').innerHTML = '';
    $('#voz-pie').hidden = true;
    $('#voz-ejemplos').hidden = true;
    if (!Voz.disponible()) { mostrarEjemplos('Este navegador no puede oír'); return; }
    $('#voz-estado').textContent = 'Te escucho…';
    $('#voz-texto').textContent = 'Di lo que falta, por ejemplo: «tomate, leche y lejía»';
    $('#voz-orb').classList.add('escucha');
    var algo = false;
    var tSilencio = setTimeout(function () { if (!algo && rec) { try { rec.abort(); } catch (e) {} } }, 8000);
    rec = Voz.escuchar({
      onParcial: function (t) { algo = true; $('#voz-texto').textContent = '«' + t + '»'; },
      onFin: function (t) {
        clearTimeout(tSilencio);
        rec = null;
        if (!$('#voz-orb')) return;
        $('#voz-orb').classList.remove('escucha');
        if (t) procesar(t);
        else if (!algo && $('#voz-ejemplos').hidden) mostrarEjemplos('No te he oído');
      },
      onError: function (err) {
        clearTimeout(tSilencio);
        rec = null;
        if (!$('#voz-orb')) return;
        var m = err === 'not-allowed' || err === 'service-not-allowed' ? 'Falta el permiso del micrófono'
          : err === 'network' ? 'Para oír hace falta internet'
          : err === 'no-speech' ? 'No te he oído' : 'No he podido escuchar';
        mostrarEjemplos(m);
      }
    });
  }
  var ETIQUETA = { apuntar: '', quitar: 'Quitar', tachar: 'Ya hay' };
  function nombreDe(c) { return c.k ? POR_K[c.k].n : c.libre; }
  function procesar(frase) {
    clearTimeout(tCuenta);
    $('#voz-texto').textContent = '«' + frase + '»';
    $('#voz-items').innerHTML = '';
    $('#voz-pie').hidden = true;
    $('#voz-ejemplos').hidden = true;
    var ord = Voz.ordenes(frase);
    if (ord.especial === 'leer') { leerLista(); return; }
    if (ord.especial === 'deshacer') { deshacerPorVoz(); return; }
    /* Quitar y tachar solo tienen sentido con lo que ya está en la lista */
    var cosas = ord.filter(function (c) { return c.accion === 'apuntar' || buscarEnLista(c); });
    if (!cosas.length) {
      if (ord.length) $('#voz-estado').textContent = 'Eso no estaba en la lista';
      else mostrarEjemplos('No he entendido nada');
      return;
    }
    var soloApuntar = cosas.every(function (c) { return c.accion === 'apuntar'; });
    $('#voz-estado').textContent = soloApuntar ? 'Voy a apuntar' : 'Voy a hacer esto';
    var I = $('#voz-items');
    I.innerHTML = cosas.map(function (c, n) {
      var et = ETIQUETA[c.accion] ? '<em class="voz__accion">' + ETIQUETA[c.accion] + '</em>' : '';
      var extra = c.accion === 'apuntar' && c.k && c.q !== 1 ? ' · ' + cant(c.q) + ' ' + POR_K[c.k].u : '';
      var tienda = c.accion === 'apuntar' && c.s != null ? ' · ' + TIENDAS[c.s].nombre : '';
      var cont = (c.k ? burbuja(c.k, 'ac-bubble--sm') : burbujaLibre(c.libre, 'ac-bubble--sm')) +
        '<span>' + et + '<i class="voz__nombre">' + esc(nombreDe(c)) + '</i>' + extra + tienda + '</span>';
      return '<div class="voz__item voz__item--' + c.accion + (c.k ? '' : ' voz__item--libre') + '" style="--i:' + n + '">' + cont +
        '<button class="voz__quitar" data-n="' + n + '" aria-label="No hacer esto">' + IC.x + '</button></div>';
    }).join('');
    $$('.voz__quitar', I).forEach(function (b) {
      b.addEventListener('click', function () {
        cosas[+b.dataset.n] = null;
        b.parentNode.remove();
        reiniciarCuenta();
        if (!cosas.filter(Boolean).length) { clearTimeout(tCuenta); $('#voz-pie').hidden = true; $('#voz-estado').textContent = 'No se hace nada'; }
      });
    });
    $('#voz-pie').hidden = false;
    $('#voz-ok').lastChild.textContent = soloApuntar ? 'Apuntar' : 'Hecho';
    $('#voz-otra').onclick = empezarEscucha;
    $('#voz-ok').onclick = function () { confirmar(cosas); };
    reiniciarCuenta();
    function reiniciarCuenta() {
      clearTimeout(tCuenta);
      var ok = $('#voz-ok');
      ok.classList.remove('corre'); void ok.offsetWidth; ok.classList.add('corre');
      tCuenta = setTimeout(function () { confirmar(cosas); }, 4000);
    }
  }
  function frasePara(lista) {
    return lista.length === 1 ? lista[0] : lista.slice(0, -1).join(', ') + ' y ' + lista[lista.length - 1];
  }
  function confirmar(cosas) {
    clearTimeout(tCuenta);
    cosas = cosas.filter(Boolean);
    if (!cosas.length) return;
    var cambios = [], hechos = { apuntar: [], quitar: [], tachar: [] };
    cosas.forEach(function (c) {
      var n = nombreDe(c);
      if (c.accion === 'apuntar') {
        cambios.push(c.k ? apuntar(c.k, c.q, c.s != null ? c.s : masBarata(POR_K[c.k].p)) : apuntarLibre(c.libre));
      } else {
        var it = buscarEnLista(c);
        if (!it) return;
        cambios.push(c.accion === 'quitar' ? quitar(it) : tachar(it));
      }
      hechos[c.accion].push(n);
    });
    if (!cambios.length) return;
    var partes = [];
    if (hechos.apuntar.length) partes.push(frasePara(hechos.apuntar) + ' a la lista');
    if (hechos.quitar.length) partes.push('Quitado: ' + frasePara(hechos.quitar).toLowerCase());
    if (hechos.tachar.length) partes.push('Tachado: ' + frasePara(hechos.tachar).toLowerCase());
    var primero = cosas[0];
    cerrarCapa(function () {
      refrescar();
      aviso((primero.k ? burbuja(primero.k, 'ac-bubble--sm') : burbujaLibre(primero.libre, 'ac-bubble--sm')) + '<span>' + esc(partes.join('. ')) + '</span>', cambios);
    });
  }
  function leerLista() {
    var pend = pendientes();
    $('#voz-estado').textContent = pend.length ? 'En la lista hay' : 'No falta nada';
    $('#voz-items').innerHTML = pend.map(function (i, n) {
      return '<div class="voz__item' + (i.k ? '' : ' voz__item--libre') + '" style="--i:' + n + '">' +
        (i.k ? burbuja(i.k, 'ac-bubble--sm') : burbujaLibre(i.libre, 'ac-bubble--sm')) + '<span>' + esc(i.k ? POR_K[i.k].n : i.libre) + '</span></div>';
    }).join('');
    var dichos = pend.map(function (i) {
      if (!i.k) return i.libre;
      var p = POR_K[i.k];
      return i.q !== 1 ? cant(i.q) + ' ' + (p.u === 'ud' ? '' : p.u + ' de ') + p.n.toLowerCase() : p.n.toLowerCase();
    });
    Voz.hablar(pend.length ? 'En la lista hay ' + frasePara(dichos) + '.' : 'No falta nada.');
  }
  function deshacerPorVoz() {
    if (!ultimos) { $('#voz-estado').textContent = 'No hay nada que deshacer'; return; }
    deshacer(ultimos);
    $('#voz-estado').textContent = 'Deshecho';
    setTimeout(function () { if ($('#voz-orb')) cerrarVoz(); }, 1500);
  }

  /* ---------- Guía: ¿Qué puedo decir? ---------- */
  function abrirGuia() {
    $('#capa').innerHTML =
      '<div class="ac-scrim ac-scrim--center"><div class="voz guia" role="dialog" aria-modal="true" aria-label="¿Qué puedo decir?">' +
      '<button class="ac-modal__close voz__cerrar" aria-label="Cerrar">' + IC.x + '</button>' +
      '<h2 class="title guia__titulo">¿Qué puedo decir?</h2>' +
      '<p class="guia__intro">Toca «Dime qué falta» y habla normal. Toca un ejemplo para probarlo.</p>' +
      '<div class="guia__filas">' + GUIA.map(function (g, gi) {
        return '<div class="guia__fila"><div class="guia__que"><b>' + g.titulo + '</b><span>' + g.explica + '</span></div>' +
          '<div class="guia__ejemplos">' + g.ejemplos.map(function (e, ei) {
            return '<button class="ac-btn ac-btn--tonal" data-g="' + gi + '" data-e="' + ei + '">«' + esc(e) + '»</button>';
          }).join('') + '</div></div>';
      }).join('') + '</div>' +
      '<p class="caption ac-muted guia__nota">' + GUIA_NOTA + '</p>' +
      '</div></div>';
    var capa = $('#capa .ac-scrim');
    $('.voz__cerrar', capa).addEventListener('click', function () { cerrarCapa(); });
    capa.addEventListener('click', function (e) { if (e.target === capa) cerrarCapa(); });
    $$('.guia__ejemplos .ac-btn', capa).forEach(function (b) {
      b.addEventListener('click', function () { abrirVoz(GUIA[+b.dataset.g].ejemplos[+b.dataset.e]); });
    });
  }
  /* ---------- Escribir a mano ----------
     Pizarra donde se escribe con el dedo. Quién lee la letra, por orden:
     1. La app de la tablet (modo quiosco), con ML Kit de Google: gratis y sin internet.
     2. El lector de escritura del navegador, si lo tiene en español (hoy solo en ChromeOS).
     3. Si no hay ninguno, un cuadro de texto grande: el teclado del sistema (Gboard)
        tiene su propio modo de escritura a mano.
     Lo que se lee pasa por el mismo intérprete que la voz («tomate y legia» → Tomate, Lejía). */
  var Escritura = (function () {
    var pendientes = {}, nId = 0;
    window.ApuntaNativoRespuesta = function (id, json) {
      var cb = pendientes[id];
      delete pendientes[id];
      if (!cb) return;
      try { cb(JSON.parse(json) || []); } catch (e) { cb([]); }
    };
    function nativo() {
      try { return !!(window.ApuntaNativo && ApuntaNativo.escrituraDisponible && ApuntaNativo.escrituraDisponible()); } catch (e) { return false; }
    }
    var web = null;
    var webListo = (navigator.queryHandwritingRecognizer
      ? navigator.queryHandwritingRecognizer({ languages: ['es'] }).then(function (r) { return !!r; }).catch(function () { return false; })
      : Promise.resolve(false));
    function modo() { return nativo() ? Promise.resolve('nativo') : webListo.then(function (ok) { return ok ? 'web' : 'texto'; }); }
    /* trazos: [[{x,y,t}, ...], ...] -> promesa con hasta 3 candidatos */
    function leer(trazos, m) {
      if (m === 'nativo') {
        return new Promise(function (ok) {
          var id = 'e' + (++nId);
          pendientes[id] = ok;
          setTimeout(function () { if (pendientes[id]) { delete pendientes[id]; ok([]); } }, 8000);
          try { ApuntaNativo.reconocerEscritura(id, JSON.stringify(trazos)); } catch (e) { delete pendientes[id]; ok([]); }
        });
      }
      if (m === 'web') {
        return (web ? Promise.resolve(web) : navigator.createHandwritingRecognizer({ languages: ['es'] }).then(function (r) { web = r; return r; }))
          .then(function (rec) {
            var dib = rec.startDrawing({ recognitionType: 'text', inputType: 'touch', alternatives: 3 });
            trazos.forEach(function (tr) {
              var st = new HandwritingStroke();
              tr.forEach(function (pt) { st.addPoint({ x: pt.x, y: pt.y, t: pt.t }); });
              dib.addStroke(st);
            });
            return dib.getPrediction().then(function (pr) { dib.clear(); return (pr || []).map(function (x) { return x.text; }); });
          }).catch(function () { return []; });
      }
      return Promise.resolve([]);
    }
    return { modo: modo, leer: leer };
  })();

  function abrirEscribir() {
    var t = $('#avisos .ac-toast'); if (t) t.remove();
    Escritura.modo().then(function (m) {
      var conLienzo = m !== 'texto';
      $('#capa').innerHTML =
        '<div class="ac-scrim ac-scrim--center"><div class="voz pizarra" role="dialog" aria-modal="true" aria-label="Escribe lo que falta">' +
        '<button class="ac-modal__close voz__cerrar" aria-label="Cerrar">' + IC.x + '</button>' +
        '<h2 class="title">Escribe lo que falta</h2>' +
        (conLienzo
          ? '<p class="voz__texto">Con el dedo, en grande. Por ejemplo: «tomate, leche».</p>' +
            '<canvas class="pizarra__lienzo" id="pz-lienzo" aria-label="Pizarra para escribir"></canvas>' +
            '<div class="pizarra__leido"><span class="caption ac-muted">Leo:</span><div class="mv-chips" id="pz-cand"><span class="ac-muted">…</span></div></div>'
          : '<p class="voz__texto">Escribe aquí. Si el teclado tiene el lápiz, también puedes escribir con el dedo.</p>' +
            '<input class="pizarra__texto" id="pz-texto" type="text" autocomplete="off" autocapitalize="sentences" enterkeyhint="done" placeholder="Tomate, leche…">') +
        '<div class="voz__pie"><button class="ac-btn ac-btn--neutral ac-btn--xl" id="pz-borrar">Borrar</button>' +
        '<button class="ac-btn ac-btn--primary ac-btn--xl" id="pz-ok">' + IC.check + '<span>Listo</span></button></div>' +
        '</div></div>';
      var capa = $('#capa .ac-scrim');
      $('.voz__cerrar', capa).addEventListener('click', function () { cerrarCapa(); });
      var elegido = '';
      function terminar() {
        var txt = conLienzo ? elegido : $('#pz-texto').value.trim();
        if (!txt) return;
        $('#capa').innerHTML = '';
        abrirVoz(txt);
      }
      $('#pz-ok').addEventListener('click', terminar);
      if (!conLienzo) {
        var inp = $('#pz-texto');
        setTimeout(function () { inp.focus(); }, 50);
        inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') terminar(); });
        $('#pz-borrar').addEventListener('click', function () { inp.value = ''; inp.focus(); });
        return;
      }
      var cv = $('#pz-lienzo'), g = cv.getContext('2d');
      var dpr = window.devicePixelRatio || 1;
      var r = cv.getBoundingClientRect();
      cv.width = r.width * dpr; cv.height = r.height * dpr;
      g.scale(dpr, dpr);
      g.lineWidth = 6; g.lineCap = 'round'; g.lineJoin = 'round';
      g.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--ink') || '#111';
      var trazos = [], actual = null, t0 = 0, tLeer = null;
      function punto(e) { var b = cv.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top, t: Date.now() - t0 }; }
      cv.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        cv.setPointerCapture(e.pointerId);
        if (!t0) t0 = Date.now();
        clearTimeout(tLeer);
        actual = [punto(e)];
        trazos.push(actual);
        g.beginPath(); g.moveTo(actual[0].x, actual[0].y); g.lineTo(actual[0].x + 0.1, actual[0].y); g.stroke();
      });
      cv.addEventListener('pointermove', function (e) {
        if (!actual) return;
        var p = punto(e), u = actual[actual.length - 1];
        actual.push(p);
        g.beginPath(); g.moveTo(u.x, u.y); g.lineTo(p.x, p.y); g.stroke();
      });
      function soltar() {
        if (!actual) return;
        actual = null;
        clearTimeout(tLeer);
        tLeer = setTimeout(leer, 700);
      }
      cv.addEventListener('pointerup', soltar);
      cv.addEventListener('pointercancel', soltar);
      function pintarCand(cands) {
        var C = $('#pz-cand');
        if (!C) return;
        elegido = cands[0] || '';
        C.innerHTML = cands.length ? cands.map(function (c, i) { return '<button class="mv-chip' + (i === 0 ? ' is-on' : '') + '" data-i="' + i + '"><span>' + esc(c) + '</span></button>'; }).join('')
          : '<span class="ac-muted">…</span>';
        $$('button', C).forEach(function (b) {
          b.addEventListener('click', function () {
            elegido = cands[+b.dataset.i];
            $$('button', C).forEach(function (x) { x.classList.toggle('is-on', x === b); });
          });
        });
      }
      function leer() {
        if (!trazos.length) return;
        Escritura.leer(trazos, m).then(function (c) {
          pintarCand(c.filter(function (x, i, a) { return x && a.indexOf(x) === i; }).slice(0, 3));
        });
      }
      $('#pz-borrar').addEventListener('click', function () {
        trazos = []; t0 = 0; clearTimeout(tLeer);
        g.clearRect(0, 0, cv.width, cv.height);
        pintarCand([]);
      });
    });
  }
  $('#escribir-lado').addEventListener('click', abrirEscribir);
  window.abrirEscribir = abrirEscribir;

  $('#mic').addEventListener('click', function () { abrirVoz(); });
  $('#mic-lado').addEventListener('click', function () { abrirVoz(); });

  /* ---------- Escáner ----------
     Cámara trasera en continuo. Lee EAN/UPC con el lector de Chrome (Android) o, si no lo hay,
     con el lector incluido (js/vendor/barcode-detector.js + zxing_reader.wasm, sin CDN).
     Un código cuenta cuando sale igual en dos fotogramas seguidos; el mismo código se ignora 3 s.
     A los 60 s sin leer nada, la cámara se apaga para no gastar batería.
     Un lector USB en modo teclado entra por el mismo camino (ver más abajo). */
  var FORMATOS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
  var stream = null, detector = null, tLeer = null, tApagar = null, tResultado = null;
  var candidato = '', ultimoCod = '', ultimoVez = 0, ocupado = false, linterna = false;

  function cargarLectorIncluido() {
    return new Promise(function (ok, mal) {
      if (window.BarcodeDetectionAPI) { ok(); return; }
      var s = document.createElement('script');
      s.src = 'js/vendor/barcode-detector.js';
      s.onload = function () { ok(); };
      s.onerror = mal;
      document.head.appendChild(s);
    }).then(function () {
      var base = new URL('js/vendor/', location.href).href;
      window.BarcodeDetectionAPI.prepareZXingModule({
        overrides: { locateFile: function (ruta, prefijo) { return ruta.slice(-5) === '.wasm' ? base + ruta : prefijo + ruta; } }
      });
      return new window.BarcodeDetectionAPI.BarcodeDetector({ formats: FORMATOS });
    });
  }
  function crearDetector() {
    if (detector) return Promise.resolve(detector);
    var nativo = 'BarcodeDetector' in window && window.BarcodeDetector.getSupportedFormats
      ? window.BarcodeDetector.getSupportedFormats().catch(function () { return []; })
      : Promise.resolve([]);
    return nativo.then(function (sop) {
      var f = FORMATOS.filter(function (x) { return sop.indexOf(x) !== -1; });
      if (f.length) return new window.BarcodeDetector({ formats: f });
      return cargarLectorIncluido();
    }).then(function (d) { detector = d; return d; });
  }

  function prepararEscaner() {
    $('#scan').removeAttribute('data-state');
    if (!ocupado) $('#scan-result').innerHTML = '';
    var nota = [];
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) nota.push('La cámara solo funciona si la página se abre con https.');
    $('#scan-nota').textContent = nota.join(' ');
    /* Precarga el lector mientras se elige */
    crearDetector().catch(function () {});
  }
  function pararCamara() {
    clearTimeout(tLeer); clearTimeout(tApagar);
    if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
    $('#video').srcObject = null;
    $('#scan-ph').hidden = false;
    $('#scan-luz').hidden = true;
    $('#scan-cam').hidden = false;
    linterna = false;
  }
  function programarApagado() {
    clearTimeout(tApagar);
    tApagar = setTimeout(function () {
      pararCamara();
      $('#scan-hint').textContent = 'Cámara apagada para ahorrar batería';
    }, 60000);
  }
  function encenderCamara() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { $('#scan-nota').textContent = 'No hay acceso a la cámara desde aquí.'; return; }
    $('#scan-hint').textContent = 'Abriendo la cámara…';
    navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false
    }).then(function (st) {
      stream = st;
      var v = $('#video');
      v.srcObject = st;
      v.play().catch(function () {});
      $('#scan-ph').hidden = true;
      $('#scan-cam').hidden = true;
      var pista = st.getVideoTracks()[0];
      try { pista.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(function () {}); } catch (e) {}
      var caps = pista.getCapabilities ? pista.getCapabilities() : {};
      $('#scan-luz').hidden = !caps.torch;
      $('#scan-hint').textContent = 'Acerca el código';
      programarApagado();
      return crearDetector().then(bucle);
    }).catch(function () {
      $('#scan-hint').textContent = 'Acerca el código';
      $('#scan-nota').textContent = 'No se ha podido abrir la cámara (falta el permiso o está ocupada).';
    });
  }
  function bucle() {
    clearTimeout(tLeer);
    if (!stream) return;
    var v = $('#video');
    if (ocupado || v.readyState < 2) { tLeer = setTimeout(bucle, 250); return; }
    detector.detect(v).then(function (cods) {
      var c = cods && cods.length ? cods[0].rawValue : '';
      if (c && c === candidato) {
        candidato = '';
        if (!(c === ultimoCod && Date.now() - ultimoVez < 3000)) leido(c);
      } else {
        candidato = c;
      }
    }).catch(function () {}).then(function () { if (stream) tLeer = setTimeout(bucle, 200); });
  }
  $('#scan-cam').addEventListener('click', encenderCamara);
  $('#scan-luz').addEventListener('click', function () {
    if (!stream) return;
    linterna = !linterna;
    stream.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: linterna }] }).catch(function () {});
    $('#scan-luz').setAttribute('aria-pressed', String(linterna));
  });
  $('#scan-demo').addEventListener('click', function () { leido('8480000107008'); });

  var audio = null;
  function pitido() {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      var o = audio.createOscillator(), g = audio.createGain();
      o.type = 'sine'; o.frequency.value = 1320;
      g.gain.setValueAtTime(0.25, audio.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.15);
      o.connect(g); g.connect(audio.destination);
      o.start(); o.stop(audio.currentTime + 0.16);
    } catch (e) {}
    if (navigator.vibrate) navigator.vibrate(80);
  }

  function leido(codigo) {
    ultimoCod = codigo; ultimoVez = Date.now();
    ocupado = true;
    pitido();
    programarApagado();
    var enPagina = estado.pagina === 'escanear' && !esMovil();
    var s = $('#scan'), R = $('#scan-result');
    clearTimeout(tResultado);
    if (enPagina) {
      R.innerHTML = burbujaLibre('…', 'ac-bubble--lg') + '<div class="scan-res__txt"><b class="title">Buscando…</b><span class="tablet-body ac-muted">' + esc(codigo) + '</span></div>';
      s.setAttribute('data-state', 'ok');
    }
    Codigos.buscar(codigo).catch(function () { return null; }).then(function (r) {
      var cambio, html, nombre;
      if (r && r.k && POR_K[r.k]) {
        var p = POR_K[r.k];
        nombre = p.n;
        cambio = apuntar(r.k, 1, masBarata(p.p));
        html = burbuja(r.k, 'ac-bubble--lg') + '<div class="scan-res__txt"><b class="title">' + esc(p.n) + '</b><span class="tablet-body ac-muted">' +
          (r.nuevo ? 'Nuevo en el catálogo · ' : r.nombre ? esc(r.nombre) + ' · ' : '') + 'Apuntado</span></div>';
      } else {
        nombre = r && r.libre ? r.libre : 'Producto escaneado (' + codigo + ')';
        cambio = apuntarLibre(nombre);
        html = burbujaLibre(r && r.libre ? r.libre : '?', 'ac-bubble--lg') + '<div class="scan-res__txt"><b class="title">' + esc(r && r.libre ? r.libre : 'Apuntado') + '</b><span class="tablet-body ac-muted">' +
          (r && r.libre ? 'Apuntado' : 'No lo conozco. Javier le pondrá nombre desde el móvil') + '</span></div>';
      }
      refrescar();
      aviso('<span>' + esc(nombre) + ' a la lista</span>', [cambio]);
      if (estado.pagina === 'escanear' && !esMovil()) {
        R.innerHTML = html + '<span class="ac-add ac-add--xl" aria-pressed="true"><span class="ac-icon ac-i-add"></span>' + IC.check.replace('ac-icon', 'ac-icon ac-i-done') + '</span>';
        s.setAttribute('data-state', 'ok');
      }
      tResultado = setTimeout(function () {
        ocupado = false;
        if (estado.pagina === 'escanear') { s.removeAttribute('data-state'); R.innerHTML = ''; }
      }, 2200);
    });
  }

  /* Lector USB o Bluetooth en modo teclado: teclea las cifras muy deprisa y pulsa Intro.
     Se distingue de una persona porque entre tecla y tecla pasan menos de 60 ms. */
  var teclas = '', ultimaTecla = 0;
  document.addEventListener('keydown', function (e) {
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    var ahora = Date.now();
    if (/^\d$/.test(e.key)) {
      teclas = ahora - ultimaTecla > 60 ? e.key : teclas + e.key;
      ultimaTecla = ahora;
    } else if (e.key === 'Enter') {
      if ([8, 12, 13].indexOf(teclas.length) !== -1 && ahora - ultimaTecla < 200) { e.preventDefault(); leido(teclas); }
      teclas = '';
    }
  });

  /* ---------- Reposo ---------- */
  var tReposo = null, reposoActivo = true;
  function relojReposo() {
    var R = $('#reposo');
    if (R.hidden) return;
    var d = new Date();
    $('.reposo__hora', R).textContent = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  }
  function mostrarReposo() {
    var R = $('#reposo');
    var pend = pendientes();
    R.innerHTML = '<div class="reposo__hora"></div><div class="reposo__fecha">' + $('#fecha').textContent + '</div>' +
      '<div class="reposo__lista">' + (pend.length
        ? '<span>En la lista: ' + pend.length + (pend.length === 1 ? ' cosa' : ' cosas') + '</span><div class="reposo__dibujos">' +
          pend.slice(0, 8).map(function (i) { return i.k ? burbuja(i.k) : burbujaLibre(i.libre); }).join('') + '</div>'
        : '<span>No falta nada</span>') + '</div>' +
      '<div class="reposo__pista">Toca para volver</div>';
    R.hidden = false;
    document.documentElement.setAttribute('data-reposo', '');
    relojReposo();
  }
  function quitarReposo() {
    $('#reposo').hidden = true;
    document.documentElement.removeAttribute('data-reposo');
    vigilar();
  }
  function vigilar() {
    clearTimeout(tReposo);
    if (reposoActivo && !esMovil()) tReposo = setTimeout(mostrarReposo, 120000);
  }
  ['pointerdown', 'keydown'].forEach(function (ev) { document.addEventListener(ev, function () { if ($('#reposo').hidden) vigilar(); }, true); });
  $('#reposo').addEventListener('click', quitarReposo);
  setInterval(function () { relojReposo(); pintarFecha(); }, 15000);

  /* ---------- Ajustes ---------- */
  function interruptor(id, clave, fn) {
    var b = $(id);
    b.setAttribute('aria-checked', String(ajustes[clave]));
    fn(ajustes[clave]);
    b.addEventListener('click', function () {
      var v = b.getAttribute('aria-checked') !== 'true';
      b.setAttribute('aria-checked', String(v));
      ajustes[clave] = v;
      fn(v);
      guardar();
    });
  }
  interruptor('#sw-noche', 'noche', function (v) {
    if (v) document.documentElement.setAttribute('data-theme', 'dark'); else document.documentElement.removeAttribute('data-theme');
    $('meta[name="theme-color"]').setAttribute('content', v ? '#0b1a26' : '#0a94e0');
  });
  interruptor('#sw-quieto', 'quieto', function (v) { document.documentElement.classList.toggle('quieto', v); });
  interruptor('#sw-reposo', 'reposo', function (v) { reposoActivo = v; vigilar(); });
  interruptor('#sw-pronto', 'pronto', function () { pintarMovil(); });
  $('#btn-guia').addEventListener('click', abrirGuia);
  $('#btn-completa').addEventListener('click', function () {
    var d = document.documentElement;
    if (document.fullscreenElement) { document.exitFullscreen(); return; }
    if (d.requestFullscreen) d.requestFullscreen().then(function () {
      if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(function () {});
    }).catch(function () {});
  });
  $('#btn-reposo').addEventListener('click', function (e) { e.stopPropagation(); setTimeout(mostrarReposo, 50); });
  $('#btn-reiniciar').addEventListener('click', function () {
    estado = estadoInicial();
    ultimos = null;
    refrescar();
    aviso('<span>Lista vacía</span>');
  });
  $('#info-voz').textContent = Voz.disponible()
    ? 'Micrófono: este navegador puede reconocer la voz (en Android necesita internet).'
    : 'Micrófono: este navegador no reconoce la voz; el botón enseña frases de ejemplo.';

  /* ---------- Nube: tablet y móvil con la misma lista ---------- */
  var TEXTO_NUBE = {
    apagada: 'Sin conectar',
    conectando: 'Conectando…',
    uniendo: 'Uniendo este aparato a la casa…',
    ok: 'Conectada: la lista se comparte con los móviles unidos',
    error: 'No se ha podido conectar'
  };
  function pintarNube(e) {
    var el = $('#nube-estado');
    if (!el) return;
    el.textContent = e.detalle === 'codigo-caducado' ? 'El código del QR ya no vale. Pide otro en la tablet.'
      : TEXTO_NUBE[e.fase] + (e.fase === 'error' && e.detalle ? ' (' + e.detalle + ')' : '');
    if (e.detalle === 'codigo-caducado') aviso('<span>Ese código ya no vale. Pide otro en la tablet.</span>');
    el.setAttribute('data-fase', e.fase);
    $('#btn-unir').disabled = !(e.fase === 'ok' || (e.fase === 'error' && e.detalle === 'codigo-caducado'));
  }
  function abrirUnir() {
    $('#capa').innerHTML =
      '<div class="ac-scrim ac-scrim--center"><div class="voz unir" role="dialog" aria-modal="true" aria-label="Conectar un móvil">' +
      '<button class="ac-modal__close voz__cerrar" aria-label="Cerrar">' + IC.x + '</button>' +
      '<h2 class="title">Conectar un móvil</h2>' +
      '<p class="voz__texto">Abre la cámara del móvil y apunta a este código.</p>' +
      '<div class="unir__qr" id="unir-qr"><span class="caption ac-muted">Preparando…</span></div>' +
      '<p class="caption ac-muted unir__enlace" id="unir-enlace"></p>' +
      '<p class="caption ac-muted">El código sirve 10 minutos y para un solo móvil.</p>' +
      '</div></div>';
    var capa = $('#capa .ac-scrim');
    $('.voz__cerrar', capa).addEventListener('click', function () { cerrarCapa(); });
    capa.addEventListener('click', function (e) { if (e.target === capa) cerrarCapa(); });
    Nube.invitar().then(function (url) {
      if (!$('#unir-qr')) return;
      $('#unir-qr').innerHTML = Nube.qrSvg(url);
      $('#unir-enlace').textContent = url;
    }).catch(function () {
      if ($('#unir-qr')) $('#unir-qr').innerHTML = '<span class="caption">No se ha podido crear el código. Mira que haya internet.</span>';
    });
  }
  $('#btn-unir').addEventListener('click', abrirUnir);

  Nube.iniciar({
    lista: function () { return estado.lista; },
    alEstado: pintarNube,
    alCodigos: function (m) { Codigos.mezclar(m); },
    alProductos: function (lista) { Catalogo.mezclar(lista); },
    alAlias: function (lista) { Voz.mezclarAlias(lista); },
    alHistorial: function (lista) { Pronto.mezclar(lista); pintarMovil(); },
    alPrecios: function (lista) {
      Precios.mezclar(lista);
      if (estado.pagina === 'precios') pintarPrecios();
      if (estado.pagina === 'comprar') pintarRejilla(false);
      pintarPreciosMovil();
    },
    alUnirse: function () {
      estado.lista = [];
      ultimos = null;
      refrescar();
      aviso('<span>Este aparato ya comparte la lista de casa</span>');
    },
    alCambiar: function (lista) {
      estado.lista = lista.filter(function (i) { return i.libre || i.k; }).map(asegurarProducto);
      refrescar();
    }
  });

  /* ---------- Tablet: «¿Queda leche?» (como mucho una vez al día) ---------- */
  function hoyTexto() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function tocaPreguntar() {
    if (!ajustes.pronto || esMovil() || estado.pagina !== 'comprar') return null;
    if ($('#capa').firstChild || !$('#reposo').hidden) return null;
    var h = new Date().getHours();
    if (h < 9 || h >= 21) return null;
    if (localStorage.getItem('apunta.pregunta') === hoyTexto()) return null;
    return Pronto.candidatos()[0] || null;
  }
  function preguntarSiQueda(k) {
    var p = POR_K[k];
    localStorage.setItem('apunta.pregunta', hoyTexto());
    $('#capa').innerHTML =
      '<div class="ac-scrim ac-scrim--center"><div class="voz queda" role="dialog" aria-modal="true" aria-label="¿Queda ' + esc(p.n) + '?">' +
      '<button class="ac-modal__close voz__cerrar" aria-label="Cerrar">' + IC.x + '</button>' +
      burbuja(k, 'ac-bubble--lg queda__dibujo') +
      '<h2 class="queda__t">¿Queda ' + esc(p.n.toLowerCase()) + '?</h2>' +
      '<p class="voz__texto">' + esc(Pronto.textoCiclo(k)) + ' y ya toca.</p>' +
      '<div class="queda__pie"><button class="ac-btn ac-btn--tonal ac-btn--lg" data-a="queda">Sí, queda</button>' +
      '<button class="ac-btn ac-btn--primary ac-btn--lg" data-a="apuntar">No, apúntalo</button></div></div></div>';
    var capa = $('#capa .ac-scrim');
    function cerrar() { cerrarCapa(); }
    $('.voz__cerrar', capa).addEventListener('click', cerrar);
    capa.addEventListener('click', function (e) { if (e.target === capa) cerrar(); });
    $('[data-a="queda"]', capa).addEventListener('click', function () { Pronto.aplazar(k); cerrar(); });
    $('[data-a="apuntar"]', capa).addEventListener('click', function () {
      var c = apuntar(k, 1, masBarata(p.p));
      refrescar();
      cerrarCapa(function () { aviso('<span>' + esc(p.n) + ' a la lista</span>', [c]); });
    });
  }
  function mirarSiPreguntar() { var k = tocaPreguntar(); if (k) preguntarSiQueda(k); }
  setTimeout(mirarSiPreguntar, 20000);
  setInterval(mirarSiPreguntar, 20 * 60000);
  window.preguntarSiQueda = mirarSiPreguntar;

  /* ---------- Bandeja del móvil: lo que hay que revisar ----------
     - Lo que se apuntó tal cual porque no se entendió («Legia», «Lo de la tos»...).
       Al decir qué producto es, la app aprende la palabra para la próxima vez.
     - Los códigos escaneados que nadie conoce: al decir qué son, se aprende el código.
     - Las baldosas nuevas que se crearon solas al escanear: nombre y sección. */
  var RE_CODIGO = /\((\d{6,14})\)$/;
  function dudas() { return estado.lista.filter(function (i) { return i.libre && !i.ok; }); }
  function nuevosSinRevisar() { return PRODUCTOS.filter(function (p) { return p.propio && !p.ok && p.codigo; }); }
  function cuantasRevisar() { return dudas().length + nuevosSinRevisar().length; }
  function opcionesTipo(sel) {
    return TIPOS.filter(function (t) { return t.id !== 'todo'; }).map(function (t) {
      return '<option value="' + t.id + '"' + (t.id === sel ? ' selected' : '') + '>' + esc(t.nombre) + '</option>';
    }).join('');
  }
  function chipProducto(k) {
    return '<button class="mv-chip" data-k="' + esc(k) + '">' + burbuja(k, 'ac-bubble--sm') + '<span>' + esc(POR_K[k].n) + '</span></button>';
  }
  function nuevoK() {
    var r = new Uint32Array(2);
    crypto.getRandomValues(r);
    return 'p' + r[0].toString(36) + r[1].toString(36).slice(0, 3);
  }
  /* Convierte lo apuntado tal cual en un producto del catálogo, y aprende */
  function resolverDuda(item, k) {
    var p = POR_K[k];
    if (!p) return;
    var texto = item.libre, m = RE_CODIGO.exec(texto);
    if (m) Codigos.aprender(m[1], { k: k });
    else {
      var a = Voz.aprender(texto, k);
      if (a && Nube.guardarDoc) Nube.guardarDoc('alias', a.id, a.datos);
    }
    var otro = estado.lista.filter(function (i) { return i !== item && i.k === k && !i.hecho; })[0];
    if (otro) { otro.q += item.q || 1; quitar(item); }
    else {
      delete item.libre;
      delete item.ok;
      item.k = k;
      item.q = item.q || 1;
      item.s = masBarata(p.p);
      if (!item.hecho) Pronto.apuntado(k, item.t);
    }
    ultimos = null;
    refrescar();
    aviso('<span>' + (m ? 'Código aprendido: ' : 'Aprendido: «' + esc(texto) + '» es ') + esc(p.n) + '</span>');
  }
  function tarjetaDuda(i) {
    var m = RE_CODIGO.exec(i.libre);
    var pregunta = m
      ? 'Se escaneó un código que nadie conoce <small>(' + esc(m[1]) + ')</small>. ¿Qué es?'
      : 'Se apuntó <b>«' + esc(i.libre) + '»</b>. ¿Qué producto es?';
    var sug = m ? [] : Voz.parecidos(i.libre, 4);
    return '<article class="mv-duda" data-id="' + esc(i.id) + '">' +
      '<p class="mv-duda__q">' + pregunta + '</p>' +
      (sug.length ? '<div class="mv-chips">' + sug.map(chipProducto).join('') + '</div>' : '') +
      '<input class="mv-buscar" type="search" placeholder="Buscar en el catálogo…" aria-label="Buscar en el catálogo">' +
      '<div class="mv-chips mv-res"></div>' +
      '<div class="mv-nuevo" hidden><input class="mv-nuevo__n" type="text" value="' + esc(m ? '' : i.libre) + '" placeholder="Nombre" aria-label="Nombre del producto">' +
      '<select class="mv-nuevo__c" aria-label="Sección">' + opcionesTipo('despensa') + '</select>' +
      '<button class="ac-btn ac-btn--primary mv-nuevo__ok">Crear y apuntar</button></div>' +
      '<div class="mv-duda__pie"><button class="ac-btn ac-btn--text" data-a="nuevo">Es un producto nuevo</button>' +
      '<button class="ac-btn ac-btn--text" data-a="dejar">Dejar como está</button></div></article>';
  }
  function tarjetaNuevo(p) {
    return '<article class="mv-duda" data-k="' + esc(p.k) + '">' +
      '<p class="mv-duda__q">Se escaneó y se añadió al catálogo. ¿Está bien?</p>' +
      '<div class="mv-prod">' + burbuja(p.k, 'ac-bubble--lg') +
      '<div class="mv-prod__campos"><input class="mv-prod__n" type="text" value="' + esc(p.n) + '" aria-label="Nombre">' +
      '<select class="mv-prod__c" aria-label="Sección">' + opcionesTipo(p.c) + '</select></div></div>' +
      '<div class="mv-duda__pie"><button class="ac-btn ac-btn--primary" data-a="bien">Está bien</button></div></article>';
  }
  function pintarRevisar() {
    var P = $('#mv-p-revisar');
    var ds = dudas(), ns = nuevosSinRevisar();
    var n = ds.length + ns.length;
    var b = $('#mv-nrev');
    b.textContent = n; b.hidden = !n;
    if (P.hidden) return;
    if (P.contains(document.activeElement) && document.activeElement.tagName !== 'BUTTON') { P.dataset.pendiente = '1'; return; }
    delete P.dataset.pendiente;
    P.innerHTML = n
      ? '<p class="mv-ayuda">Lo que la tablet no entendió o se escaneó nuevo. Al corregirlo, aprende la palabra para la próxima vez.</p>' +
        ds.map(tarjetaDuda).join('') + ns.map(tarjetaNuevo).join('')
      : '<p class="mv-vacio mv-vacio--centro">Todo en orden. Aquí saldrá lo que la tablet no entienda y lo nuevo que se escanee.</p>';
    $$('.mv-duda[data-id]', P).forEach(function (card) {
      var it = porId(card.dataset.id);
      if (!it) return;
      function elegir(e) {
        var b = e.target.closest('[data-k]');
        if (b) resolverDuda(it, b.dataset.k);
      }
      $$('.mv-chips', card).forEach(function (c) { c.addEventListener('click', elegir); });
      var inp = $('.mv-buscar', card), res = $('.mv-res', card);
      inp.addEventListener('input', function () {
        var q = inp.value.trim();
        if (!q) { res.innerHTML = ''; return; }
        var pl = q.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        var directos = PRODUCTOS.filter(function (p) {
          return p.n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').indexOf(pl) !== -1;
        }).map(function (p) { return p.k; });
        var ks = directos.concat(Voz.parecidos(q, 6).filter(function (k) { return directos.indexOf(k) === -1; })).slice(0, 6);
        res.innerHTML = ks.map(chipProducto).join('') || '<span class="mv-ayuda">No hay nada parecido. Prueba «Es un producto nuevo».</span>';
      });
      inp.addEventListener('blur', function () { setTimeout(function () { if (P.dataset.pendiente && !P.contains(document.activeElement)) pintarRevisar(); }, 300); });
      $('[data-a="nuevo"]', card).addEventListener('click', function () {
        var f = $('.mv-nuevo', card);
        f.hidden = !f.hidden;
        if (!f.hidden) $('.mv-nuevo__n', f).focus();
      });
      $('.mv-nuevo__ok', card).addEventListener('click', function () {
        var nombre = $('.mv-nuevo__n', card).value.trim();
        if (!nombre) { $('.mv-nuevo__n', card).focus(); return; }
        nombre = nombre.charAt(0).toUpperCase() + nombre.slice(1);
        var m = RE_CODIGO.exec(it.libre);
        var k = Catalogo.anadir({ k: nuevoK(), n: nombre, c: $('.mv-nuevo__c', card).value, u: 'ud', ok: true, codigo: m ? m[1] : null });
        if (k) { document.activeElement.blur(); resolverDuda(it, k); }
      });
      $('[data-a="dejar"]', card).addEventListener('click', function () {
        it.ok = true;
        refrescar();
      });
    });
    $$('.mv-duda[data-k]', P).forEach(function (card) {
      var p = POR_K[card.dataset.k];
      $('[data-a="bien"]', card).addEventListener('click', function () {
        var n = $('.mv-prod__n', card).value.trim() || p.n;
        var o = {};
        Object.keys(p).forEach(function (c) { o[c] = p[c]; });
        o.n = n.charAt(0).toUpperCase() + n.slice(1);
        o.c = $('.mv-prod__c', card).value;
        o.ok = true;
        document.activeElement.blur();
        Catalogo.anadir(o);
        refrescar();
        aviso('<span>' + esc(o.n) + ' guardado en ' + esc(TIPOS.filter(function (t) { return t.id === o.c; })[0].nombre) + '</span>');
      });
    });
  }

  /* ---------- Móvil: precios con la foto del ticket ---------- */
  var ticketActual = null;
  function precioParaProducto(c, k) {
    var prod = POR_K[k];
    var cont = Ticket.contenido(c.texto);
    if (prod.u === 'kg') {
      if (c.porKg) return c.precio;
      if (cont && cont.kg) return c.precio / cont.kg;
    }
    if (/^l$/i.test(prod.u) && cont && cont.l) return c.precio / cont.l;
    return c.precio;
  }
  function productoDeTicket(texto) {
    var k = Voz.deTicket(texto);
    if (k && POR_K[k]) return { k: k, seguro: true };
    k = Codigos.deCatalogo(texto);
    if (k) return { k: k, seguro: true };
    var p = Voz.parecidos(texto, 1);
    return p.length ? { k: p[0], seguro: false } : { k: null, seguro: false };
  }
  function pintarPreciosMovil() {
    var P = $('#mv-p-precios');
    if (!P || P.hidden || ticketActual) return;
    var rec = Precios.recientes(25);
    P.innerHTML = '<div class="mv-ticket">' +
      '<p class="mv-ayuda">Haz una foto al ticket, recto y con buena luz. Se lee aquí mismo, en el móvil, y los precios quedan guardados para toda la casa.</p>' +
      '<div class="mv-ticket__botones"><label class="ac-btn ac-btn--primary">Hacer foto al ticket<input type="file" accept="image/*" capture="environment" hidden></label>' +
      '<label class="ac-btn ac-btn--tonal">Elegir foto de la galería<input type="file" accept="image/*" hidden></label></div>' +
      '<div class="mv-progreso" id="mv-progreso" hidden><div class="mv-progreso__barra"><span></span></div><p></p></div></div>' +
      (rec.length ? '<div class="mv-sep"><span>Últimos precios</span></div><ul class="mv-lista">' + rec.map(function (r) {
        var prod = POR_K[r.k];
        return '<li class="mv-fila">' + burbuja(r.k, 'ac-bubble--sm') + '<span class="mv-nombre">' + esc(prod.n) +
          '<small>' + esc(TIENDAS[r.s].nombre) + (r.f ? ' · ' + new Date(r.f).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) : '') + '</small></span>' +
          '<b class="mv-precio">' + euros(r.v) + (prod.u !== 'ud' ? '<small>/' + esc(prod.u) + '</small>' : '') + '</b></li>';
      }).join('') + '</ul>' : '<p class="mv-vacio mv-vacio--centro">Aún no hay precios de tickets. Los de la tablet son de ejemplo hasta que leas el primero.</p>');
    $$('input[type=file]', P).forEach(function (inp) {
      inp.addEventListener('change', function () { if (inp.files && inp.files[0]) leerTicket(inp.files[0]); });
    });
  }
  function leerTicket(fichero) {
    var pr = $('#mv-progreso');
    pr.hidden = false;
    $$('.mv-ticket__botones label', $('#mv-p-precios')).forEach(function (l) { l.classList.add('is-disabled'); });
    function progreso(f, txt) {
      $('span', pr).style.width = Math.round(f * 100) + '%';
      $('p', pr).textContent = txt;
    }
    Ticket.leer(fichero, progreso).then(function (r) {
      if (!r.cosas.length) throw new Error('nada');
      ticketActual = r;
      r.cosas.forEach(function (c) {
        var m = productoDeTicket(c.texto);
        c.k = m.k; c.seguro = m.seguro; c.usar = !!(m.k && m.seguro);
      });
      pintarRevisionTicket();
    }).catch(function (e) {
      progreso(0, '');
      pr.hidden = true;
      $$('.mv-ticket__botones label', $('#mv-p-precios')).forEach(function (l) { l.classList.remove('is-disabled'); });
      aviso('<span>' + (e && e.message === 'nada' ? 'No he encontrado precios en la foto. Prueba con más luz y el ticket recto.' : 'No se ha podido leer el ticket. ¿Hay internet la primera vez?') + '</span>');
    });
  }
  function pintarRevisionTicket() {
    var r = ticketActual, P = $('#mv-p-precios');
    var opcionesTienda = TIENDAS.map(function (t, i) { return '<option value="' + i + '"' + (r.tienda === i ? ' selected' : '') + '>' + esc(t.nombre) + '</option>'; }).join('');
    P.innerHTML = '<div class="mv-ticket">' +
      '<p class="mv-duda__q">He leído ' + r.cosas.length + (r.cosas.length === 1 ? ' línea' : ' líneas') + '. Revisa y guarda.</p>' +
      '<label class="mv-campo"><span>Supermercado</span><select id="tk-tienda">' + (r.tienda === null ? '<option value="">Elige…</option>' : '') + opcionesTienda + '</select></label>' +
      '</div><ul class="mv-tk">' + r.cosas.map(function (c, n) {
        var prod = c.k ? POR_K[c.k] : null;
        var v = prod ? precioParaProducto(c, c.k) : c.precio;
        return '<li class="mv-tk__fila" data-n="' + n + '">' +
          '<label class="mv-tk__usar"><input type="checkbox"' + (c.usar ? ' checked' : '') + ' aria-label="Usar esta línea"></label>' +
          '<div class="mv-tk__main"><small class="mv-tk__txt">' + esc(c.texto) + '</small>' +
          '<button class="mv-chip mv-tk__prod">' + (prod ? burbuja(c.k, 'ac-bubble--sm') + '<span>' + esc(prod.n) + (c.seguro ? '' : ' ?') + '</span>' : '<span>Elegir producto…</span>') + '</button>' +
          '<div class="mv-tk__buscar" hidden><input class="mv-buscar" type="search" placeholder="Buscar en el catálogo…"><div class="mv-chips mv-res"></div></div></div>' +
          '<label class="mv-tk__precio"><input type="text" inputmode="decimal" value="' + (v != null ? (Math.round(v * 100) / 100).toFixed(2).replace('.', ',') : '') + '" aria-label="Precio"><small>' + (prod && prod.u !== 'ud' ? '€/' + esc(prod.u) : '€') + '</small></label></li>';
      }).join('') + '</ul>' +
      '<div class="mv-ticket mv-ticket__pie"><button class="ac-btn ac-btn--text" id="tk-cancelar">Descartar</button><button class="ac-btn ac-btn--primary" id="tk-guardar">Guardar precios</button></div>';
    function contar() {
      var n = $$('.mv-tk__usar input:checked', P).length;
      $('#tk-guardar').textContent = n ? 'Guardar ' + n + (n === 1 ? ' precio' : ' precios') : 'Guardar precios';
      $('#tk-guardar').disabled = !n;
    }
    contar();
    $$('.mv-tk__fila', P).forEach(function (li) {
      var c = r.cosas[+li.dataset.n];
      $('.mv-tk__usar input', li).addEventListener('change', function (e) { c.usar = e.target.checked; contar(); });
      $('.mv-tk__precio input', li).addEventListener('input', function (e) {
        var v = parseFloat(e.target.value.replace(',', '.'));
        c.manual = isNaN(v) ? null : v;
      });
      $('.mv-tk__prod', li).addEventListener('click', function () {
        var b = $('.mv-tk__buscar', li);
        b.hidden = !b.hidden;
        if (!b.hidden) $('input', b).focus();
      });
      var inp = $('.mv-tk__buscar input', li), res = $('.mv-tk__buscar .mv-res', li);
      inp.addEventListener('input', function () {
        var q = inp.value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        if (!q) { res.innerHTML = ''; return; }
        var ks = PRODUCTOS.filter(function (p) { return p.n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').indexOf(q) !== -1; }).map(function (p) { return p.k; });
        ks = ks.concat(Voz.parecidos(q, 6).filter(function (k) { return ks.indexOf(k) === -1; })).slice(0, 6);
        res.innerHTML = ks.map(chipProducto).join('');
      });
      res.addEventListener('click', function (e) {
        var b = e.target.closest('[data-k]');
        if (!b) return;
        c.k = b.dataset.k; c.seguro = true; c.usar = true; c.elegido = true; c.manual = null;
        pintarRevisionTicket();
      });
    });
    $('#tk-tienda').addEventListener('change', function (e) { r.tienda = e.target.value === '' ? null : +e.target.value; });
    $('#tk-cancelar').addEventListener('click', function () { ticketActual = null; pintarPreciosMovil(); });
    $('#tk-guardar').addEventListener('click', function () {
      if (r.tienda === null) { $('#tk-tienda').focus(); aviso('<span>Elige de qué supermercado es el ticket</span>'); return; }
      var fecha = r.fecha || Date.now(), n = 0;
      r.cosas.forEach(function (c) {
        if (!c.usar || !c.k || !POR_K[c.k]) return;
        var v = c.manual != null ? c.manual : precioParaProducto(c, c.k);
        if (!(v > 0)) return;
        Precios.poner(c.k, r.tienda, v, fecha);
        var a = Voz.aprender(c.texto, c.k, true);
        if (a && Nube.guardarDoc) Nube.guardarDoc('alias', a.id, a.datos);
        n++;
      });
      ticketActual = null;
      pintarPreciosMovil();
      refrescar();
      aviso('<span>' + n + (n === 1 ? ' precio guardado' : ' precios guardados') + ' de ' + esc(TIENDAS[r.tienda].nombre) + '</span>');
    });
  }

  /* ---------- Vista de móvil: la lista como bloc de notas ---------- */
  var MQ_MOVIL = window.matchMedia('(max-width: 700px)');
  function esMovil() { return window.matchMedia('(max-width: 700px)').matches; }
  function nombreItem(i) { return i.k ? POR_K[i.k].n : i.libre; }
  function detalleItem(i) {
    if (!i.k) return i.ok ? '' : 'Por revisar';
    var p = POR_K[i.k];
    var partes = [];
    if (i.q !== 1 || p.u !== 'ud') partes.push(cant(i.q) + ' ' + p.u);
    if (i.s != null && TIENDAS[i.s]) partes.push(TIENDAS[i.s].nombre);
    return partes.join(' · ');
  }
  function filaMovil(i) {
    var d = detalleItem(i);
    return '<li class="mv-fila" data-id="' + esc(i.id) + '" aria-checked="' + !!i.hecho + '">' +
      '<button class="mv-check" aria-label="' + (i.hecho ? 'Volver a apuntar' : 'Comprado') + '">' + IC.check + '</button>' +
      '<span class="mv-nombre">' + esc(nombreItem(i)) + (d ? '<small>' + esc(d) + '</small>' : '') + '</span>' +
      '<button class="mv-borrar" aria-label="Borrar">' + IC.x + '</button></li>';
  }
  function pintarMovil() {
    if (!esMovil()) return;
    var pend = pendientes(), hechos = estado.lista.filter(function (i) { return i.hecho; });
    $('#mv-n').textContent = pend.length ? pend.length + (pend.length === 1 ? ' cosa por comprar' : ' cosas por comprar') : 'No falta nada';
    $('#mv-lista').innerHTML = pend.map(filaMovil).join('') ||
      '<li class="mv-vacio">Escribe abajo lo que falte o díselo a la tablet.</li>';
    $('#mv-hechos').innerHTML = hechos.length
      ? '<div class="mv-sep"><span>Comprado</span><button class="ac-btn ac-btn--text" id="mv-limpiar">Borrar lo comprado</button></div><ul class="mv-lista">' + hechos.map(filaMovil).join('') + '</ul>'
      : '';
    $$('#mv-lista .mv-fila, #mv-hechos .mv-fila').forEach(function (li) {
      var it = porId(li.dataset.id);
      $('.mv-check', li).addEventListener('click', function () {
        var antes = it.hecho;
        it.hecho = !it.hecho;
        refrescar();
        if (!antes) aviso('<span>' + esc(nombreItem(it)) + ' comprado</span>', [{ tachado: it, antes: antes }]);
      });
      $('.mv-borrar', li).addEventListener('click', function () {
        var c = quitar(it);
        refrescar();
        aviso('<span>Borrado: ' + esc(nombreItem(it)) + '</span>', [c]);
      });
    });
    var L = $('#mv-limpiar');
    if (L) L.addEventListener('click', function () {
      var cambios = estado.lista.filter(function (i) { return i.hecho; }).map(quitar);
      refrescar();
      aviso('<span>Borrado lo comprado</span>', cambios);
    });
    pintarPronto();
    pintarRevisar();
    pintarPreciosMovil();
  }
  function pintarPronto() {
    var ks = ajustes.pronto ? Pronto.candidatos().slice(0, 6) : [];
    var P = $('#mv-pronto');
    P.innerHTML = ks.length
      ? '<div class="mv-sep"><span>Puede que falte pronto</span></div><ul class="mv-lista">' + ks.map(function (k) {
          return '<li class="mv-fila mv-pronto" data-k="' + esc(k) + '">' + burbuja(k, 'ac-bubble--sm') +
            '<span class="mv-nombre">' + esc(POR_K[k].n) + '<small>' + esc(Pronto.textoCiclo(k)) + '</small></span>' +
            '<button class="ac-btn ac-btn--text" data-a="queda">Aún queda</button>' +
            '<button class="ac-btn ac-btn--tonal" data-a="apuntar">Apuntar</button></li>';
        }).join('') + '</ul>'
      : '';
    $$('.mv-pronto', P).forEach(function (li) {
      var k = li.dataset.k;
      $('[data-a="queda"]', li).addEventListener('click', function () { Pronto.aplazar(k); pintarMovil(); });
      $('[data-a="apuntar"]', li).addEventListener('click', function () {
        var c = apuntar(k, 1, masBarata(POR_K[k].p));
        refrescar();
        aviso('<span>' + esc(POR_K[k].n) + ' a la lista</span>', [c]);
      });
    });
  }
  $('#mv-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var inp = $('#mv-input'), txt = inp.value.trim();
    if (!txt) return;
    var ord = Voz.ordenes(txt);
    if (ord.especial === 'deshacer') { if (ultimos) deshacer(ultimos); inp.value = ''; return; }
    if (ord.especial || !ord.length) ord = [{ accion: 'apuntar', libre: txt.charAt(0).toUpperCase() + txt.slice(1), q: 1 }];
    var cosas = ord.filter(function (c) { return c.accion === 'apuntar' || buscarEnLista(c); });
    if (!cosas.length) { aviso('<span>Eso no estaba en la lista</span>'); return; }
    inp.value = '';
    confirmar(cosas);
  });
  $('#mv-mic').addEventListener('click', function () { abrirVoz(); });
  function verPanel(id) {
    $('#movil').setAttribute('data-mv', id);
    $$('#mv-tabs button').forEach(function (b) {
      if (b.dataset.mv === id) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    });
    $$('#movil .mv-panel').forEach(function (p) { p.hidden = p.id !== 'mv-p-' + id; });
    $('#movil').scrollTop = 0;
    pintarMovil();
  }
  $$('#mv-tabs button').forEach(function (b) { b.addEventListener('click', function () { verPanel(b.dataset.mv); }); });
  function aplicarVista() {
    document.documentElement.setAttribute('data-vista', esMovil() ? 'movil' : 'tablet');
    if (esMovil()) { clearTimeout(tReposo); pintarMovil(); }
    else vigilar();
  }
  if (MQ_MOVIL.addEventListener) MQ_MOVIL.addEventListener('change', aplicarVista);

  /* ---------- Arranque ---------- */
  pintarFecha();
  document.documentElement.setAttribute('data-pagina', 'comprar');
  refrescar();
  pintarRejilla(true);
  aplicarVista();
})();
