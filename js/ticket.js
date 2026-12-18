/* Ticket: lee la foto de un ticket de la compra en el propio móvil (Tesseract.js, gratis,
   sin enviar la foto a ningún sitio) y saca las líneas con nombre y precio.
   La librería, el motor y el idioma español están en js/vendor/ocr/ (unos 6 MB) y solo
   se descargan la primera vez que se usa; luego quedan guardados en el navegador. */
var Ticket = (function () {
  var worker = null, ultimo = '';

  function url(r) { return new URL(r, location.href).href; }

  function cargarLibreria() {
    if (window.Tesseract) return Promise.resolve();
    return new Promise(function (ok, mal) {
      var s = document.createElement('script');
      s.src = 'js/vendor/ocr/tesseract.min.js';
      s.onload = function () { ok(); };
      s.onerror = function () { mal(new Error('sin-libreria')); };
      document.head.appendChild(s);
    });
  }

  var avisar = null;
  function prepararWorker() {
    if (worker) return worker;
    worker = cargarLibreria().then(function () {
      return Tesseract.createWorker('spa', 1, {
        workerPath: url('js/vendor/ocr/worker.min.js'),
        corePath: url('js/vendor/ocr/tesseract-core-simd-lstm.wasm.js'),
        langPath: url('js/vendor/ocr'),
        gzip: true,
        logger: function (m) { if (avisar) avisar(m); }
      });
    }).then(function (w) {
      return w.setParameters({ tessedit_pageseg_mode: '4', preserve_interword_spaces: '1' }).then(function () { return w; });
    });
    worker.catch(function () { worker = null; });
    return worker;
  }

  /* Foto -> lienzo en gris, con más contraste y de un tamaño razonable */
  function prepararImagen(fichero) {
    return createImageBitmap(fichero).then(function (img) {
      var escala = Math.min(1, 1800 / img.width);
      if (img.width < 900) escala = 900 / img.width;
      var c = document.createElement('canvas');
      c.width = Math.round(img.width * escala);
      c.height = Math.round(img.height * escala);
      var g = c.getContext('2d');
      g.drawImage(img, 0, 0, c.width, c.height);
      var d = g.getImageData(0, 0, c.width, c.height), px = d.data;
      var min = 255, max = 0, i, v;
      for (i = 0; i < px.length; i += 4) {
        v = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
        px[i] = v;
        if (v < min) min = v;
        if (v > max) max = v;
      }
      var rango = Math.max(1, max - min);
      for (i = 0; i < px.length; i += 4) {
        v = (px[i] - min) * 255 / rango;
        px[i] = px[i + 1] = px[i + 2] = v;
      }
      g.putImageData(d, 0, 0);
      return c;
    });
  }

  /* progreso(fraccion, texto) */
  function leer(fichero, progreso) {
    avisar = function (m) {
      if (!progreso) return;
      if (m.status === 'recognizing text') progreso(0.3 + 0.7 * (m.progress || 0), 'Leyendo el ticket…');
      else if (/load|initializ/.test(m.status || '')) progreso(0.05 + 0.2 * (m.progress || 0), 'Preparando el lector (solo tarda la primera vez)…');
    };
    if (progreso) progreso(0.02, 'Preparando el lector…');
    return Promise.all([prepararWorker(), prepararImagen(fichero)]).then(function (r) {
      return r[0].recognize(r[1]);
    }).then(function (res) {
      ultimo = res.data.text || '';
      return analizar(ultimo);
    });
  }

  /* ---------- Del texto a líneas con precio ---------- */
  var TIENDAS_RE = [
    { s: 0, re: /mercadona/i },
    { s: 1, re: /hipercor|corte\s*ingl/i },
    { s: 2, re: /\blidl\b|lidl\s*supermercados/i }
  ];
  var NO_PRODUCTO = /total|subtotal|\bi\.?v\.?a\b|base\s*imp|cuota|tarjeta|efectivo|entregad|cambio|importe|descuento|ahorro|cupon|cup[oó]n|factura|n\.?i\.?f|c\.?i\.?f|telf|tel[eé]fono|gracias|devoluci|operaci|autoriz|visa|mastercard|contactless|art[ií]culos|unidades|redondeo|socio|puntos|bolsa\s*(de\s*)?pl[aá]stico|^\s*(p\.?\s*unit|descripci)/i;
  var DINERO = /(\d{1,4})[.,](\d{2})(?!\d)/g;

  function numero(t) { return parseFloat(String(t).replace(',', '.')); }

  function analizar(texto) {
    var lineas = texto.split(/\r?\n/).map(function (l) { return l.replace(/[|_]+/g, ' ').replace(/\s+/g, ' ').trim(); }).filter(Boolean);
    var tienda = null;
    lineas.slice(0, 8).concat(lineas.slice(-4)).forEach(function (l) {
      if (tienda !== null) return;
      TIENDAS_RE.forEach(function (t) { if (tienda === null && t.re.test(l)) tienda = t.s; });
    });
    var fecha = null;
    var mf = texto.match(/(\d{2})[\/\-.](\d{2})[\/\-.](\d{2,4})/);
    if (mf) {
      var anio = +mf[3] < 100 ? 2000 + +mf[3] : +mf[3];
      var f = new Date(anio, +mf[2] - 1, +mf[1]);
      if (!isNaN(f) && anio > 2015 && f <= new Date(Date.now() + 86400000)) fecha = f.getTime();
    }
    var cosas = [];
    var anterior = null;
    lineas.forEach(function (l) {
      if (NO_PRODUCTO.test(l)) { anterior = null; return; }
      /* El lector a veces confunde la coma del precio final con / o : ("1/05") */
      l = l.replace(/(\d)[\/:](\d{2})(\s*[A-E])?\s*$/, '$1,$2$3');
      var importes = [];
      var m;
      DINERO.lastIndex = 0;
      while ((m = DINERO.exec(l))) importes.push({ v: numero(m[1] + '.' + m[2]), pos: m.index, txt: m[0] });
      /* Línea de peso: "0,850 kg x 2,19 €/kg 1,86" -> precio por kilo para el producto de arriba */
      var peso = l.match(/(\d+[.,]\d{1,3})\s*kg/i);
      var porKilo = l.match(/(\d+[.,]\d{2})\s*(€|eur|e)?\s*\/\s*kg/i);
      var letras = l.replace(/\d+[.,]?\d*\s*(kg|g|l|ml|cl|x|€|eur|e)?\b/gi, ' ').replace(/[^a-záéíóúñü]/gi, '');
      if (peso && porKilo && letras.length < 4 && anterior) {
        anterior.precio = numero(porKilo[1]);
        anterior.porKg = true;
        anterior.importe = importes.length ? importes[importes.length - 1].v : anterior.importe;
        anterior = null;
        return;
      }
      if (!importes.length) {
        /* Mercadona pone el nombre de la fruta sin precio y el peso en la línea siguiente */
        if (letras.length >= 3 && /^\d?\s*[a-záéíóúñ]/i.test(l)) {
          anterior = { texto: limpiarNombre(l), cantidad: 1, precio: null, importe: null };
          if (anterior.texto.length >= 3) cosas.push(anterior); else anterior = null;
        }
        return;
      }
      var nombre = l.slice(0, importes[0].pos);
      if (peso && porKilo) nombre = l.slice(0, Math.min(l.search(/\d+[.,]\d{1,3}\s*kg/i), importes[0].pos));
      var cantidad = 1;
      var mq = nombre.match(/^\s*(\d{1,2})\s+(?=\D)/);
      if (mq) { cantidad = +mq[1]; nombre = nombre.slice(mq[0].length); }
      var mx = nombre.match(/\s(\d{1,2})\s*[x×]\s*$/i);
      if (mx) { cantidad = +mx[1]; nombre = nombre.slice(0, mx.index); }
      nombre = limpiarNombre(nombre);
      if (nombre.replace(/[^a-záéíóúñ]/gi, '').length < 3) { anterior = null; return; }
      var importe = importes[importes.length - 1].v;
      var precio;
      if (peso && porKilo) precio = numero(porKilo[1]);
      else if (importes.length >= 2 && cantidad > 1) precio = importes[0].v;
      else if (importes.length >= 2 && importes[0].v > 0 && Math.abs(importe / importes[0].v - Math.round(importe / importes[0].v)) < 0.02 && Math.round(importe / importes[0].v) >= 2) {
        /* "2,35 4,70": se ha perdido la cantidad del principio, pero se deduce */
        cantidad = Math.round(importe / importes[0].v);
        precio = importes[0].v;
      }
      else precio = Math.round(importe / cantidad * 100) / 100;
      var c = { texto: nombre, cantidad: cantidad, precio: precio, importe: importe, porKg: !!(peso && porKilo) };
      cosas.push(c);
      anterior = c.precio == null ? c : null;
    });
    cosas = cosas.filter(function (c) { return c.precio != null && c.precio > 0 && c.precio < 500; });
    return { tienda: tienda, fecha: fecha, cosas: cosas, texto: texto };
  }

  function limpiarNombre(t) {
    return t.replace(/^[\s\d.,*#-]+/, '').replace(/\s+[A-E]\s*$/, '').replace(/[*#€]/g, '').replace(/\s+/g, ' ').trim();
  }

  /* Contenido del envase en el nombre ("ACEITE OLIVA 1L", "PATATAS 3 KG") para precio por kilo o litro */
  function contenido(nombre) {
    var m = nombre.match(/(\d+(?:[.,]\d+)?)\s*(kg|kilo|g|gr|l|lt|litro|ml|cl)\b/i);
    if (!m) return null;
    var v = numero(m[1]), u = m[2].toLowerCase();
    if (u === 'g' || u === 'gr') return { kg: v / 1000 };
    if (u === 'kg' || u === 'kilo') return { kg: v };
    if (u === 'ml') return { l: v / 1000 };
    if (u === 'cl') return { l: v / 100 };
    return { l: v };
  }

  return { leer: leer, analizar: analizar, contenido: contenido, ultimo: function () { return ultimo; } };
})();
