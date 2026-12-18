/* Nube: sincroniza la lista entre la tablet y los móviles con Cloud Firestore (plan gratis Spark).
   - Cada aparato entra con una sesión anónima de Firebase.
   - La primera vez, la tablet crea su casa (hogares/{id}) y queda como miembro.
   - Para unir un móvil, la tablet crea una invitación que caduca a los 10 minutos y enseña un QR
     con la dirección ?unir=CASA.CODIGO. El móvil la abre y queda unido.
   - La lista vive en hogares/{id}/lista, un documento por cosa apuntada.
   Las reglas de seguridad están en firebase/firestore.rules. */
var Nube = (function () {
  var CONFIG = {
    apiKey: 'AIzaSyDckJApbuR0AiaW_zdhwu_w6kZPcn4r70Q',
    authDomain: 'app-compra-ea0a8.firebaseapp.com',
    projectId: 'app-compra-ea0a8',
    storageBucket: 'app-compra-ea0a8.firebasestorage.app',
    messagingSenderId: '846325093999',
    appId: '1:846325093999:web:2010eea1da2263d4241f9a'
  };
  var CLAVE_HOGAR = 'apunta.hogar';
  var CAMPOS = ['k', 'libre', 'q', 's', 'hecho', 't', 'ok'];

  var db = null, uid = null, hogar = null, cb = {};
  var remoto = {}, listo = false, recienCreado = false, quitarEscucha = null, quitarCodigos = null, hogarAnterior;
  var estado = { fase: 'apagada', detalle: '' };

  function fijar(fase, detalle) {
    estado = { fase: fase, detalle: detalle || '' };
    if (cb.alEstado) cb.alEstado(estado);
  }

  function firma(x) { return JSON.stringify(CAMPOS.map(function (c) { return x[c] === undefined ? null : x[c]; })); }
  function limpio(x) {
    var o = {};
    CAMPOS.forEach(function (c) { if (x[c] !== undefined && x[c] !== null) o[c] = x[c]; });
    return o;
  }
  function refLista() { return FB.collection(db, 'hogares', hogar, 'lista'); }

  function iniciar(opciones) {
    cb = opciones || {};
    if (!window.FB) { fijar('error', 'sin-libreria'); return; }
    fijar('conectando');
    try {
      var app = FB.initializeApp(CONFIG);
      try {
        db = FB.initializeFirestore(app, { localCache: FB.persistentLocalCache({ tabManager: FB.persistentMultipleTabManager() }) });
      } catch (e) {
        db = FB.initializeFirestore(app, {});
      }
      var auth = FB.getAuth(app);
      var empezado = false;
      FB.onAuthStateChanged(auth, function (u) {
        if (!u || empezado) return;
        empezado = true;
        uid = u.uid;
        preparar().catch(function (e) { fijar('error', e && (e.code || e.message)); });
      });
      FB.signInAnonymously(auth).catch(function (e) { fijar('error', e && e.code); });
    } catch (e) {
      fijar('error', e && e.message);
    }
  }

  function miembro(h, datos) {
    return FB.setDoc(FB.doc(db, 'hogares', h, 'miembros', uid), datos).catch(function (e) {
      /* Si ya era miembro, la regla no deja reescribirlo: no pasa nada */
      if (!(e && e.code === 'permission-denied')) throw e;
    });
  }

  async function preparar() {
    var params = new URLSearchParams(location.search);
    var unir = params.get('unir');
    if (unir && unir.indexOf('.') > 0) {
      var partes = unir.split('.');
      fijar('uniendo');
      hogarAnterior = localStorage.getItem(CLAVE_HOGAR);
      await miembro(partes[0], { codigo: partes[1], alta: FB.Timestamp.now(), aparato: aparato() });
      localStorage.setItem(CLAVE_HOGAR, partes[0]);
      params.delete('unir');
      var resto = params.toString();
      history.replaceState(null, '', location.pathname + (resto ? '?' + resto : '') + location.hash);
      if (cb.alUnirse) cb.alUnirse();
    }
    hogar = localStorage.getItem(CLAVE_HOGAR);
    if (!hogar) {
      hogar = FB.doc(FB.collection(db, 'hogares')).id;
      await FB.setDoc(FB.doc(db, 'hogares', hogar), { creador: uid, alta: FB.Timestamp.now() });
      await miembro(hogar, { rol: 'creador', alta: FB.Timestamp.now(), aparato: aparato() });
      localStorage.setItem(CLAVE_HOGAR, hogar);
      recienCreado = true;
    }
    escuchar();
  }

  function aparato() {
    return /Mobi|iPhone|Android(?!.*Tablet)/i.test(navigator.userAgent) && Math.min(screen.width, screen.height) < 600 ? 'movil' : 'tablet';
  }

  function escuchar() {
    if (quitarEscucha) quitarEscucha();
    quitarEscucha = FB.onSnapshot(refLista(), function (snap) {
      var lista = [];
      remoto = {};
      snap.forEach(function (d) {
        var x = d.data();
        x.id = d.id;
        lista.push(x);
        remoto[d.id] = firma(x);
      });
      lista.sort(function (a, b) { return (a.t || 0) - (b.t || 0) || (a.id < b.id ? -1 : 1); });
      if (!listo) {
        listo = true;
        hogarAnterior = undefined;
        fijar('ok');
        /* Casa recién creada y vacía: sube lo que ya hubiera apuntado en la tablet */
        if (recienCreado && !lista.length && cb.lista && cb.lista().length) { cambio(cb.lista()); return; }
      }
      if (estado.fase !== 'ok') fijar('ok');
      if (cb.alCambiar) cb.alCambiar(lista);
      escucharCodigos();
      escucharProductos();
      escucharCol('alias', cb.alAlias);
      escucharCol('historial', cb.alHistorial);
      escucharCol('precios', cb.alPrecios);
    }, function (e) {
      if (hogarAnterior !== undefined && e && e.code === 'permission-denied') {
        /* El código del QR no valía (caducado o ya usado): vuelve a la casa de antes */
        if (hogarAnterior) localStorage.setItem(CLAVE_HOGAR, hogarAnterior); else localStorage.removeItem(CLAVE_HOGAR);
        hogarAnterior = undefined;
        listo = false;
        preparar().then(function () { fijar('error', 'codigo-caducado'); }).catch(function () { fijar('error', 'codigo-caducado'); });
        return;
      }
      fijar('error', e && e.code);
    });
  }

  /* Códigos de barras aprendidos: se comparten entre los aparatos de la casa */
  function escucharCodigos() {
    if (quitarCodigos || !cb.alCodigos) return;
    quitarCodigos = FB.onSnapshot(FB.collection(db, 'hogares', hogar, 'codigos'), function (snap) {
      var m = {};
      snap.forEach(function (d) { m[d.id] = d.data(); });
      cb.alCodigos(m);
    }, function () {});
  }
  /* Productos añadidos al catálogo al escanear */
  var quitarProductos = null;
  function escucharProductos() {
    if (quitarProductos || !cb.alProductos) return;
    quitarProductos = FB.onSnapshot(FB.collection(db, 'hogares', hogar, 'productos'), function (snap) {
      var l = [];
      snap.forEach(function (d) { var x = d.data(); x.k = d.id; l.push(x); });
      cb.alProductos(l);
    }, function () {});
  }
  function guardarProducto(prod) {
    if (!listo || !db || !/^[a-z0-9]{2,40}$/.test(prod.k)) return;
    var o = {};
    ['n', 'c', 'u', 'p', 'foto', 'codigo', 'a', 'ok'].forEach(function (c) { if (prod[c] != null) o[c] = prod[c]; });
    FB.setDoc(FB.doc(db, 'hogares', hogar, 'productos', prod.k), o).catch(function () {});
  }
  /* Otras colecciones pequeñas de la casa: alias (palabras aprendidas), historial (cuándo se
     apunta cada producto, para avisar de lo que se acaba) y precios (de los tickets) */
  var otras = {};
  function escucharCol(nombre, fn) {
    if (otras[nombre] || !fn) return;
    otras[nombre] = FB.onSnapshot(FB.collection(db, 'hogares', hogar, nombre), function (snap) {
      var l = [];
      snap.forEach(function (d) { var x = d.data(); x.id = d.id; l.push(x); });
      fn(l);
    }, function () { otras[nombre] = null; });
  }
  function guardarDoc(col, id, datos, mezclar) {
    if (!listo || !db || !/^[A-Za-z0-9_-]{1,100}$/.test(id)) return Promise.resolve(false);
    return FB.setDoc(FB.doc(db, 'hogares', hogar, col, id), datos, mezclar ? { merge: true } : undefined)
      .then(function () { return true; }).catch(function () { return false; });
  }
  function guardarCodigo(codigo, datos) {
    if (!listo || !db || !/^\d{6,14}$/.test(codigo)) return;
    FB.setDoc(FB.doc(db, 'hogares', hogar, 'codigos', codigo), datos).catch(function () {});
  }

  /* La app llama a esto cada vez que guarda: sube solo lo que ha cambiado */
  function cambio(lista) {
    if (!listo || !db) return;
    var lote = FB.writeBatch(db), hay = false, vistos = {};
    lista.forEach(function (x) {
      var id = String(x.id);
      vistos[id] = true;
      var f = firma(x);
      if (remoto[id] !== f) { lote.set(FB.doc(refLista(), id), limpio(x)); remoto[id] = f; hay = true; }
    });
    Object.keys(remoto).forEach(function (id) {
      if (!vistos[id]) { lote.delete(FB.doc(refLista(), id)); delete remoto[id]; hay = true; }
    });
    if (hay) lote.commit().catch(function (e) { fijar('error', e && e.code); });
  }

  /* Crea una invitación de 10 minutos y devuelve la dirección para el QR */
  async function invitar() {
    if (!listo) throw new Error('no-conectado');
    var abc = 'abcdefghijkmnpqrstuvwxyz23456789', codigo = '';
    var r = new Uint32Array(10);
    crypto.getRandomValues(r);
    for (var i = 0; i < r.length; i++) codigo += abc[r[i] % abc.length];
    await FB.setDoc(FB.doc(db, 'hogares', hogar, 'invitaciones', codigo), { caduca: FB.Timestamp.fromMillis(Date.now() + 10 * 60 * 1000) });
    return location.origin + location.pathname + '?unir=' + hogar + '.' + codigo;
  }

  function qrSvg(texto) {
    var q = window.QR(0, 'M');
    q.addData(texto);
    q.make();
    return q.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
  }

  return {
    iniciar: iniciar,
    cambio: cambio,
    guardarCodigo: guardarCodigo,
    guardarProducto: guardarProducto,
    guardarDoc: guardarDoc,
    invitar: invitar,
    qrSvg: qrSvg,
    estado: function () { return estado; },
    hogar: function () { return hogar; }
  };
})();
