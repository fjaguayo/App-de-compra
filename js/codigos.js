/* Códigos de barras → producto.
   Orden de búsqueda:
   1. Códigos aprendidos en esta casa (se comparten con los móviles por la nube).
   2. Los códigos de ejemplo de js/datos.js.
   3. Open Food Facts, Open Beauty Facts y Open Products Facts (gratis, sin registro para leer).
   Con el nombre que devuelven se busca el producto del catálogo («Leche semidesnatada Hacendado» → Leche).
   Si no hay equivalente, se apunta con su nombre como texto libre. */
var Codigos = (function () {
  var CLAVE = 'apunta.codigos';
  var BASES = ['world.openfoodfacts.org', 'world.openbeautyfacts.org', 'world.openproductsfacts.org'];
  var CAMPOS = 'product_name,product_name_es,generic_name_es,generic_name,brands,quantity,categories_tags,image_front_small_url,image_front_url';
  var aprendidos = {};
  try { aprendidos = JSON.parse(localStorage.getItem(CLAVE) || '{}') || {}; } catch (e) { aprendidos = {}; }

  function guardarLocal() {
    try { localStorage.setItem(CLAVE, JSON.stringify(aprendidos)); } catch (e) {}
  }

  function aprender(codigo, r, compartir) {
    var datos = {};
    ['k', 'libre', 'nombre'].forEach(function (c) { if (r[c]) datos[c] = r[c]; });
    aprendidos[codigo] = datos;
    guardarLocal();
    if (compartir !== false && window.Nube && Nube.guardarCodigo) Nube.guardarCodigo(codigo, datos);
  }

  /* Lo que llega de la nube (aprendido en otro aparato) */
  function mezclar(remotos) {
    Object.keys(remotos || {}).forEach(function (c) { aprendidos[c] = remotos[c]; });
    guardarLocal();
  }

  /* Producto del catálogo que nombran las primeras palabras ("Aceite de oliva virgen extra" → aceite).
     Solo las primeras: en «Galletas con leche» la leche no es el producto. */
  function deCatalogo(nombre) {
    if (!nombre) return null;
    var inicio = nombre.split(/\s+/).slice(0, 3).join(' ');
    var cosas = Voz.entender(inicio).filter(function (x) { return x.k; });
    return cosas.length ? cosas[0].k : null;
  }

  function conTiempo(promesa, ms) {
    return new Promise(function (ok, mal) {
      var t = setTimeout(function () { mal(new Error('tiempo')); }, ms);
      promesa.then(function (v) { clearTimeout(t); ok(v); }, function (e) { clearTimeout(t); mal(e); });
    });
  }

  function consultar(base, codigo) {
    return conTiempo(fetch('https://' + base + '/api/v2/product/' + encodeURIComponent(codigo) + '.json?fields=' + CAMPOS), 5000)
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { return j && j.status === 1 && j.product ? j.product : null; })
      .catch(function () { return null; });
  }

  function nombreBonito(p) {
    var n = (p.product_name_es || p.product_name || p.generic_name_es || p.generic_name || '').trim();
    if (!n) return '';
    var marca = (p.brands || '').split(',')[0].trim();
    if (marca && n.toLowerCase().indexOf(marca.toLowerCase()) === -1) n += ' ' + marca;
    return n.charAt(0).toUpperCase() + n.slice(1);
  }

  /* Tipo del catálogo según las categorías de Open Food Facts (o la base de donde viene) */
  var TIPO_POR_CATEGORIA = [
    [/en:(fresh-)?vegetables|en:legumes|en:potatoes|en:salads/, 'verdura'],
    [/en:(fresh-)?fruits|en:tomatoes/, 'fruta'],
    [/en:meats|en:poultr|en:hams|en:sausages|en:charcuteries/, 'carne'],
    [/en:fishes|en:seafood|en:tunas|en:canned-fishes/, 'pescado'],
    [/en:dairies|en:milks|en:cheeses|en:yogurts|en:eggs|en:butters|en:creams/, 'lacteos'],
    [/en:household|en:cleaning|en:detergents|en:dishwashing/, 'limpieza'],
    [/en:hygiene|en:shampoos|en:toothpastes|en:deodorants|en:shower-gels|en:soaps/, 'higiene']
  ];
  function tipoDe(p, base) {
    var cats = (p.categories_tags || []).join(' ');
    for (var i = 0; i < TIPO_POR_CATEGORIA.length; i++) if (TIPO_POR_CATEGORIA[i][0].test(cats)) return TIPO_POR_CATEGORIA[i][1];
    if (/beauty/.test(base)) return 'higiene';
    if (/products/.test(base)) return 'limpieza';
    return 'despensa';
  }
  function nombreCorto(p) {
    var n = (p.product_name_es || p.product_name || p.generic_name_es || p.generic_name || '').trim().replace(/\s+/g, ' ');
    if (n.length > 40) n = n.slice(0, 38).replace(/\s+\S*$/, '') + '…';
    return n.charAt(0).toUpperCase() + n.slice(1);
  }

  /* Devuelve {k, nombre?, origen} o {libre, nombre, origen} o null si nadie lo conoce */
  async function buscar(codigo) {
    /* Lo aprendido como texto libre antes de existir el catálogo común se vuelve a buscar */
    if (aprendidos[codigo] && (aprendidos[codigo].k || !window.Catalogo)) return Object.assign({ origen: 'aprendido' }, aprendidos[codigo]);
    if (typeof CODIGOS !== 'undefined' && CODIGOS[codigo]) return { k: CODIGOS[codigo], origen: 'ejemplo' };
    for (var i = 0; i < BASES.length; i++) {
      var p = await consultar(BASES[i], codigo);
      if (!p) continue;
      var nombre = nombreBonito(p);
      if (!nombre) continue;
      var k = deCatalogo(p.product_name_es || p.product_name) || deCatalogo(p.generic_name_es || p.generic_name);
      var nuevo = false;
      if (!k && window.Catalogo) {
        /* No está en el catálogo: se añade como baldosa nueva, compartida con los móviles */
        var foto = p.image_front_small_url || p.image_front_url || '';
        k = Catalogo.anadir({ k: 'c' + codigo, n: nombreCorto(p) || nombre, c: tipoDe(p, BASES[i]), u: 'ud', foto: foto, codigo: codigo });
        nuevo = !!k;
      }
      var r = k ? { k: k, nombre: nombre } : { libre: nombre, nombre: nombre };
      aprender(codigo, r);
      r.origen = BASES[i];
      r.nuevo = nuevo;
      return r;
    }
    return null;
  }

  return { buscar: buscar, aprender: aprender, mezclar: mezclar, deCatalogo: deCatalogo };
})();
