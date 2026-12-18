/* Voz: reconocimiento con la Web Speech API de Chrome (necesita internet en Android)
   y un buscador "por cómo suena" para entender lo que se dice o se escribe mal
   ("legía", "vanana", "aseite"). */
var Voz = (function () {
  var NUM = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, doce: 12 };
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

  var indice = null;
  function crearIndice() {
    indice = [];
    PRODUCTOS.forEach(function (p) {
      [p.n, p.k].concat(p.a || []).forEach(function (alias) {
        var s = sonido(alias);
        if (s) indice.push({ s: ' ' + s + ' ', k: p.k, largo: s.length });
      });
    });
    indice.sort(function (a, b) { return b.largo - a.largo; });
  }

  var NUM_S = null;
  /* Cantidad dicha en un trozo ya normalizado ("do kilo de" -> 2) */
  function cantidad(normal) {
    if (!NUM_S) { NUM_S = {}; Object.keys(NUM).forEach(function (k) { NUM_S[sonido(k)] = NUM[k]; }); }
    var palabras = normal.split(/\s+/);
    for (var i = 0; i < palabras.length; i++) {
      if (/^\d+$/.test(palabras[i])) return Math.max(1, Math.min(20, parseInt(palabras[i], 10)));
      if (NUM_S[palabras[i]]) return NUM_S[palabras[i]];
    }
    return 1;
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
  function entender(frase) {
    if (!indice) crearIndice();
    var trozos = (frase || '').split(/\s*[,;.]\s*|\s+(?:y|e|más|mas|también|tambien|luego)\s+/i);
    var salida = [];
    trozos.forEach(function (trozo) {
      if (!trozo || !trozo.trim()) return;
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
    });
    return salida;
  }

  /* Reconocedor del navegador, si lo hay */
  var Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  function disponible() { return !!Rec; }

  function escuchar(opts) {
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

  return { entender: entender, escuchar: escuchar, disponible: disponible, sonido: sonido };
})();
