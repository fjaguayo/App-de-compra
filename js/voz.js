/* Voz: reconocimiento con la Web Speech API de Chrome (necesita internet en Android)
   y un buscador "por cómo suena" para entender lo que se dice o se escribe mal
   ("legía", "vanana", "aseite"). */
var Voz = (function () {
  var NUM = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10,
    once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20,
    medio: 0.5, media: 0.5 };
  var RELLENO = /^(me hace falta|nos hace falta|me hacen falta|hay que comprar|se ha acabado|se acabo|se acabó|no queda|no quedan|me falta|me faltan|falta|faltan|hace falta|hacen falta|necesito|apunta|apuntame|compra|comprar|quiero|pon|y|e|de|del|tambien|también|por favor|un poco de|algo de)\s+/i;

  /* Normaliza para comparar por sonido: sin tildes, h muda, b/v, ll/y, g/j, c/z/s, plurales. */
  function sonido(txt) {
    var s = (txt || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    s = s.replace(/[^a-zñ0-9 ]/g, ' ');
    s = s.replace(/ch/g, 'ç').replace(/h/g, '').replace(/ç/g, 'ch');
    s = s.replace(/ll/g, 'y').replace(/v/g, 'b').replace(/w/g, 'b');
    s = s.replace(/g([ei])/g, 'j$1').replace(/gu([ei])/g, 'g$1');
    s = s.replace(/qu/g, 'k').replace(/c([ei])/g, 's$1').replace(/z/g, 's').replace(/c(?!h)/g, 'k').replace(/x/g, 'ks');
    s = s.replace(/ñ/g, 'ny');
    return s.split(/\s+/).filter(Boolean).map(function (w) {
      return w.replace(/s$/, '').replace(/e$/, '');
    }).join(' ');
  }

  /* Palabras aprendidas en casa: cuando alguien corrige en el móvil que «legia» es lejía,
     se guarda aquí (y en la nube) y desde entonces se entiende a la primera. */
  var CLAVE_ALIAS = 'apunta.alias';
  var aprendidas = {};
  try { aprendidas = JSON.parse(localStorage.getItem(CLAVE_ALIAS) || '{}') || {}; } catch (e) { aprendidas = {}; }

  var indice = null;
  function crearIndice() {
    indice = [];
    var hay = {};
    PRODUCTOS.forEach(function (p) {
      hay[p.k] = true;
      [p.n, p.k].concat(p.a || []).forEach(function (alias) {
        var s = sonido(alias);
        if (s) indice.push({ s: ' ' + s + ' ', k: p.k, largo: s.length });
      });
    });
    Object.keys(aprendidas).forEach(function (s) {
      var a = aprendidas[s];
      if (a && a.k && hay[a.k] && !a.ticket) indice.push({ s: ' ' + s + ' ', k: a.k, largo: s.length + 0.5 });
    });
    indice.sort(function (a, b) { return b.largo - a.largo; });
  }

  /* Guarda una palabra aprendida. Devuelve la clave con la que se guarda en la nube. */
  function aprender(texto, k, ticket) {
    var s = sonido(texto);
    if (!s || !k) return null;
    aprendidas[s] = ticket ? { k: k, texto: texto, ticket: true } : { k: k, texto: texto };
    try { localStorage.setItem(CLAVE_ALIAS, JSON.stringify(aprendidas)); } catch (e) {}
    indice = null;
    return { id: s.replace(/ /g, '_').slice(0, 80), datos: aprendidas[s] };
  }
  /* Lo aprendido en otros aparatos */
  function mezclarAlias(lista) {
    (lista || []).forEach(function (a) { if (a && a.texto && a.k) aprendidas[sonido(a.texto)] = a; });
    try { localStorage.setItem(CLAVE_ALIAS, JSON.stringify(aprendidas)); } catch (e) {}
    indice = null;
  }
  /* Palabra del ticket ya aprendida ("LECHE SEMI HCDO" -> leche) */
  function deTicket(texto) {
    var a = aprendidas[sonido(texto)];
    return a && a.k ? a.k : null;
  }

  /* Distancia de edición, para proponer el producto más parecido a algo que no se entendió */
  function distancia(a, b) {
    if (a === b) return 0;
    var v = [], i, j;
    for (j = 0; j <= b.length; j++) v[j] = j;
    for (i = 1; i <= a.length; i++) {
      var prev = v[0]; v[0] = i;
      for (j = 1; j <= b.length; j++) {
        var t = v[j];
        v[j] = Math.min(v[j] + 1, v[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
        prev = t;
      }
    }
    return v[b.length];
  }
  /* Los n productos que más se parecen a un texto (por cómo suena) */
  function parecidos(texto, n) {
    if (!indice) crearIndice();
    var s = sonido(texto);
    if (!s) return [];
    var palabras = s.split(' ');
    var mejor = {};
    indice.forEach(function (e) {
      var x = e.s.trim();
      var d = distancia(s, x) / Math.max(s.length, x.length);
      palabras.forEach(function (w) {
        if (w.length < 3) return;
        x.split(' ').forEach(function (y) {
          if (y.length < 3) return;
          var dw = distancia(w, y) / Math.max(w.length, y.length);
          if (y.indexOf(w) === 0 || w.indexOf(y) === 0) dw = Math.min(dw, 0.15);
          d = Math.min(d, dw + 0.05);
        });
      });
      if (mejor[e.k] == null || d < mejor[e.k]) mejor[e.k] = d;
    });
    return Object.keys(mejor).filter(function (k) { return mejor[k] < 0.42; })
      .sort(function (a, b) { return mejor[a] - mejor[b]; }).slice(0, n || 4);
  }

  var NUM_S = null;
  /* Cantidad dicha en un trozo ya normalizado ("do kilo de" -> 2) */
  function cantidad(normal) {
    if (!NUM_S) { NUM_S = {}; Object.keys(NUM).forEach(function (k) { NUM_S[sonido(k)] = NUM[k]; }); }
    var palabras = normal.split(/\s+/).filter(Boolean);
    var base = 0;
    for (var i = 0; i < palabras.length; i++) {
      if (/^\d+$/.test(palabras[i])) { base = parseInt(palabras[i], 10); break; }
      if (NUM_S[palabras[i]]) { base = NUM_S[palabras[i]]; break; }
    }
    if (palabras.indexOf(sonido('docena')) !== -1) return Math.min(20, (base || 1) * 12);
    if (palabras.indexOf('par') !== -1) return 2;
    if (!base) return 1;
    return Math.max(0.5, Math.min(20, base));
  }

  function limpiarLibre(trozo) {
    var t = trozo.trim();
    var antes;
    do { antes = t; t = t.replace(RELLENO, ''); } while (t !== antes);
    if (!t) return '';
    return t.charAt(0).toUpperCase() + t.slice(1);
  }

  /* "Dos kilos de tomates, leche y legía" ->
     [{k:'tomate', q:2}, {k:'leche', q:1}, {k:'lejia', q:1}] ; lo desconocido -> {libre:'Pilas'} */
  function partir(frase) {
    return (frase || '').split(/\s*[,;.]\s*|\s+(?:y|e|más|mas|también|tambien|luego)\s+/i).filter(function (t) { return t && t.trim(); });
  }
  function entender(frase) {
    var salida = [];
    partir(frase).forEach(function (trozo) { entenderTrozo(trozo, salida); });
    return salida;
  }
  /* Busca productos dentro de un trozo de frase y los añade a "salida" */
  function entenderTrozo(trozo, salida) {
    if (!indice) crearIndice();
    var original = ' ' + sonido(trozo) + ' ';
    var s = original;
    var hallados = [];
    for (var i = 0; i < indice.length; i++) {
      var pos = s.indexOf(indice[i].s);
      while (pos !== -1) {
        hallados.push({ pos: pos, fin: pos + indice[i].s.length, k: indice[i].k });
        s = s.slice(0, pos + 1) + new Array(indice[i].s.length - 1).join(' ') + s.slice(pos + indice[i].s.length - 1);
        pos = s.indexOf(indice[i].s);
      }
    }
    hallados.sort(function (x, y) { return x.pos - y.pos; });
    if (hallados.length) {
      var desde = 0;
      hallados.forEach(function (h) {
        var q = cantidad(original.slice(desde, h.pos));
        desde = h.fin;
        var ya = salida.filter(function (x) { return x.k === h.k; })[0];
        if (ya) ya.q += q;
        else salida.push({ k: h.k, q: q });
      });
    } else {
      var libre = limpiarLibre(trozo);
      if (libre && libre.length > 1) salida.push({ libre: libre, q: 1 });
    }
    return salida;
  }

  /* ---------- Órdenes ----------
     "Quita la leche y el pan"      -> [{accion:'quitar', k:'leche'}, {accion:'quitar', k:'pan'}]
     "Ya he comprado los huevos"    -> [{accion:'tachar', k:'huevos'}]
     "Dos kilos de patatas del Lidl"-> [{accion:'apuntar', k:'patata', q:2, s:2}]
     "¿Qué falta?"                  -> {especial:'leer'}
     "Deshaz"                       -> {especial:'deshacer'} */
  function plano(t) {
    return (t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[¿?¡!"']/g, ' ').replace(/\s+/g, ' ').trim();
  }
  var LEER = /\b(que (me |nos )?falta|que hay (en la lista|apuntado)|lee(me)? (la )?lista|dime (la )?lista|que (tengo|tenemos|he|hemos) apuntado|que hay que comprar)\b/;
  var DESHACER = /^(deshaz(lo)?|deshacer|me he equivocado|me equivoque|borra lo ultimo|quita lo ultimo|eso no|lo ultimo no)$/;
  var V_QUITAR = /^(quita(me|lo|la|los|las)?|quitar|borra(me|lo|la|los|las)?|borrar|elimina|saca|ya no (hace falta|hacen falta|quiero|necesito|falta|faltan))\s+/;
  var V_TACHAR = /^(ya (hay|tengo|tenemos|he comprado|hemos comprado|compre|compramos|lo he comprado|esta)|tacha(me|lo|la)?|tachar|marca)\s+/;
  var V_APUNTAR = /^(apunta(me|lo)?|anota|pon(me)?|añade|anade|falta|faltan|me falta|me faltan|hace falta|hacen falta|necesito|compra|hay que comprar|se ha acabado|no queda|no quedan)\s+/;
  var FIN_NO = /\s+no$/;
  var TIENDA = [
    { s: 0, re: /\b(en |de |del |el |al )*(mercadona)\b/ },
    { s: 1, re: /\b(en |de |del |el |al )*(hipercor|el corte ingles|corte ingles)\b/ },
    { s: 2, re: /\b(en |de |del |el |al )*(lidl|lidel|lidle|lid l|lidal)\b/ }
  ];

  /* Quita del principio de t las palabras que casan con re (comparando sin tildes) */
  function sinPrefijo(t, re) {
    var m = plano(t).match(re);
    if (!m) return null;
    var n = m[0].trim().split(' ').length;
    return t.split(' ').slice(n).join(' ');
  }

  function ordenes(frase) {
    var p = plano(frase);
    if (!p) return [];
    if (DESHACER.test(p)) return { especial: 'deshacer' };
    if (LEER.test(p)) return { especial: 'leer' };
    var limpia = (frase || '').toLowerCase().replace(/[¿?¡!"']/g, ' ').replace(/\s+/g, ' ').trim();
    var salida = [];
    var accion = 'apuntar';
    partir(limpia).forEach(function (trozo) {
      var t = ' ' + trozo.trim() + ' ';
      var s = null;
      TIENDA.forEach(function (x) { if (x.re.test(plano(t))) { s = x.s; t = ' ' + plano(t).replace(x.re, ' ') + ' '; } });
      t = t.replace(/\s+/g, ' ').trim();
      var r;
      if ((r = sinPrefijo(t, V_QUITAR)) !== null) { accion = 'quitar'; t = r; }
      else if ((r = sinPrefijo(t, V_TACHAR)) !== null) { accion = 'tachar'; t = r; }
      else if (V_APUNTAR.test(plano(t))) { accion = 'apuntar'; }
      var esteNo = FIN_NO.test(t);
      if (esteNo) t = t.replace(FIN_NO, '');
      if ((r = sinPrefijo(t, /^(el|la|los|las|lo|unos|unas|comprad[oa]s?|como comprad[oa]s?)\s+/)) !== null) t = r;
      if (!t) return;
      entenderTrozo(t, []).forEach(function (c) {
        c.accion = esteNo ? 'quitar' : accion;
        if (s !== null) c.s = s;
        var ya = salida.filter(function (x) { return x.accion === c.accion && c.k && x.k === c.k; })[0];
        if (ya) ya.q += c.q; else salida.push(c);
      });
    });
    return salida;
  }

  /* Hablar con la voz del sistema */
  function hablar(texto) {
    try { if (window.ApuntaNativo && ApuntaNativo.hablar && ApuntaNativo.hablar(texto)) return true; } catch (e) {}
    if (!('speechSynthesis' in window)) return false;
    try {
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(texto);
      u.lang = 'es-ES';
      u.rate = 0.95;
      var vs = speechSynthesis.getVoices().filter(function (v) { return /^es(-|_)ES/i.test(v.lang); });
      if (vs.length) u.voice = vs[0];
      speechSynthesis.speak(u);
      return true;
    } catch (e) { return false; }
  }

  /* Reconocedor del navegador, si lo hay */
  var Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  /* Dentro de la app de la tablet (modo quiosco) la voz la reconoce Android */
  function nativo() {
    try { return !!(window.ApuntaNativo && ApuntaNativo.vozDisponible && ApuntaNativo.vozDisponible()); } catch (e) { return false; }
  }
  function disponible() { return nativo() || !!Rec; }
  var escuchas = {}, nEscucha = 0;
  window.ApuntaNativoVoz = function (id, tipo, texto) {
    var o = escuchas[id];
    if (!o) return;
    if (tipo === 'parcial') { o.onParcial && o.onParcial(texto); return; }
    delete escuchas[id];
    if (tipo === 'error') { o.onError && o.onError(texto); o.onFin && o.onFin(''); return; }
    o.onParcial && o.onParcial(texto);
    o.onFin && o.onFin((texto || '').trim());
  };
  function escucharNativo(opts) {
    var id = 'v' + (++nEscucha);
    escuchas[id] = opts;
    try { ApuntaNativo.escuchar(id); } catch (e) { delete escuchas[id]; opts.onError && opts.onError('no-arranca'); return null; }
    function cortar() { try { ApuntaNativo.parar(); } catch (e) {} if (escuchas[id]) window.ApuntaNativoVoz(id, 'error', 'aborted'); }
    return { abort: cortar, stop: cortar };
  }

  function escuchar(opts) {
    if (nativo()) return escucharNativo(opts);
    if (!Rec) { opts.onError && opts.onError('no-disponible'); return null; }
    var r = new Rec();
    r.lang = 'es-ES';
    r.interimResults = true;
    r.continuous = false;
    r.maxAlternatives = 1;
    var final = '';
    r.onresult = function (e) {
      var parcial = '';
      for (var i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) final += e.results[i][0].transcript + ' ';
        else parcial += e.results[i][0].transcript;
      }
      opts.onParcial && opts.onParcial((final + parcial).trim());
    };
    r.onerror = function (e) { opts.onError && opts.onError(e.error || 'error'); };
    r.onend = function () { opts.onFin && opts.onFin(final.trim()); };
    try { r.start(); } catch (err) { opts.onError && opts.onError('no-arranca'); return null; }
    return r;
  }

  function reindexar() { indice = null; }

  return { reindexar: reindexar, aprender: aprender, mezclarAlias: mezclarAlias, deTicket: deTicket, parecidos: parecidos, entender: entender, ordenes: ordenes, hablar: hablar, escuchar: escuchar, disponible: disponible, sonido: sonido };
})();
