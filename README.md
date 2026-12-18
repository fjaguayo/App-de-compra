# Apunta · tablet de la cocina

**Apunta** es el nombre de la app. El logo (bolsa con una marca de hecho) está en `icono.svg` y sus variantes en `marca/`.

Web para la tablet de la cocina: se apunta lo que falta tocando, hablando o escaneando. **La lista y los ajustes se guardan en la tablet** (siguen ahí al cerrar Chrome o apagarla). Con Firebase (plan gratis) la tablet y los móviles comparten la lista al momento: en la tablet, Ajustes › «Conectar un móvil» enseña un QR que se escanea con el móvil. En el móvil la app se ve como un bloc de notas: escribir abajo, tocar el círculo para tachar. Detalles en [`firebase/`](firebase/README.md). Los precios son de ejemplo.

Estilo: azul y blanco, letra Montserrat.

## Comandos de voz

Toca **«Dime qué falta»** y habla normal. Dentro de la app, el botón **«¿Qué puedo decir?»** (en la ventana del micro y en Ajustes) enseña esta misma guía y deja probar cada ejemplo tocándolo. Hay una hoja para imprimir en [`comandos.html`](https://fjaguayo.github.io/App-de-compra/comandos.html).

| Para | Se dice, por ejemplo |
| --- | --- |
| Apuntar | «Tomate, leche y lejía», «Falta pan», «Apunta huevos y aceite» |
| Con cantidad | «Dos kilos de naranjas», «Medio kilo de tomates», «Un par de barras de pan» |
| En un súper | «Leche del Lidl», «Aceite en Mercadona» |
| Quitar | «Quita la leche», «El pan no», «Borra el detergente» |
| Tachar (ya lo hay) | «Ya hay leche», «Ya he comprado el pan» |
| Oír la lista | «¿Qué falta?», «Léeme la lista» |
| Deshacer | «Deshaz», «Me he equivocado» |

Antes de hacer nada enseña lo que ha entendido y lo hace solo a los 4 segundos; con la X se quita lo que no era. Lo que no conoce se apunta tal cual. Para oír hace falta internet (es el reconocimiento de voz de Chrome).

Al publicar cambios, sube el número `?v=` de los `<link>` y `<script>` de `index.html` (y `comandos.html`): así las tablets no se quedan con CSS o JS viejos en caché.

La guía sale de [`js/guia.js`](js/guia.js): si se añade una orden en [`js/voz.js`](js/voz.js), se apunta también ahí y aparece sola en la app y en la hoja.

## Novedades

- **Móvil, pestaña Revisar**: lo que la tablet apuntó tal cual porque no lo entendió, los códigos que nadie conoce y las baldosas nuevas del escáner. Al corregirlo, la app aprende la palabra (se guarda en `hogares/{id}/alias`).
- **Lo que se acaba**: con 4 apuntes o más de un producto calcula cada cuánto hace falta (`hogares/{id}/historial`). Avisa en el móvil y pregunta en la tablet como mucho una vez al día. Nunca apunta nada solo.
- **Precios del ticket**: foto en el móvil, se lee allí mismo y los precios quedan para toda la casa (`hogares/{id}/precios`).
- **Escribir**: pizarra en la tablet. La letra la lee la app de la tablet (ML Kit) o, en Chrome, el teclado del sistema.
- **App de la tablet**: modo quiosco de verdad, ver `android/README.md`.

## Qué se puede probar

- **Comprar**: tipos a la izquierda, baldosas de comida, buscador. Al tocar una comida sube la ficha con -1/+1, precio por kilo en Mercadona, Hipercor y Lidl (el más barato marcado) y «Añadir a la lista». El dibujo vuela hasta «Mi lista» y sale el aviso con «Deshacer» durante 6 s.
- **Dime qué falta** (micrófono): las órdenes de arriba. Entiende fallos de pronunciación (legía, aseite, vananas). Si el navegador no puede oír, enseña frases de ejemplo.
- **Mi lista**: agrupada por supermercado, con cantidades, tachar y gasto aproximado.
- **Escanear**: cámara trasera en continuo. Suena un pitido, sale el producto y se apunta; se pueden pasar varios envases seguidos. Busca primero en los códigos ya aprendidos (compartidos con los móviles), luego en Open Food Facts, Open Beauty Facts y Open Products Facts, y lo encaja en el catálogo («Leche semidesnatada Hacendado» → Leche). Lo que no conoce se apunta igual. Linterna si la tablet la tiene, y la cámara se apaga a los 60 s sin leer. Un lector USB en modo teclado funciona en cualquier pantalla.
- **Precios**: comparador por producto.
- **Ajustes**: tema Noche, reducir animaciones, reposo, pantalla completa, «¿Qué puedo decir?», hoja para imprimir y «Empezar de cero».
- **Reposo**: a los 2 minutos sin tocar sale un reloj con lo que hay en la lista.

## Abrirla

Es HTML, CSS y JavaScript sin dependencias ni compilación. Vale cualquier servidor estático:

```
python3 -m http.server 8000
```

y abrir `http://localhost:8000`. Para la voz y la cámara en la tablet tiene que servirse por https (por ejemplo, GitHub Pages). La voz de Chrome en Android necesita internet.

## Estructura

- `index.html`: las pantallas.
- `css/tokens.css` y `css/bundle.css`: copiados de la plantilla de diseño.
- `css/app.css`: lo propio de la demo.
- `js/datos.js`: productos, tiendas y precios de ejemplo.
- `css/tema.css`: el estilo azul y blanco, que manda sobre el resto.
- `js/voz.js`: reconocimiento de voz, órdenes (apuntar, quitar, tachar, leer, deshacer) y búsqueda «por cómo suena».
- `js/guia.js`: la guía de comandos.
- `js/app.js`: la lógica de la app y el guardado en la tablet.
- `comandos.html`: hoja de comandos para imprimir.
- `js/nube.js`: sincronización con Firestore y unión de móviles por QR.
- `js/codigos.js`: código de barras → producto (aprendidos, Open Food Facts y parecidos).
- `js/vendor/firebase.js`: Firebase 13.5.1 y qrcode-generator 2.0.4 empaquetados con esbuild (sin CDN).
- `js/vendor/barcode-detector.js` y `zxing_reader.wasm`: lector de códigos incluido (barcode-detector 3.2.6 + zxing-wasm 3.1.9, MIT) para cuando Chrome no trae el suyo. Solo se descarga si hace falta.
- `firebase/`: reglas de Firestore y pasos para el proyecto de Firebase.
- `js/ticket.js`: lee la foto del ticket en el móvil y saca líneas con precio. Usa Tesseract.js 7 (Apache-2.0) con el español, todo en `js/vendor/ocr/` (unos 6 MB, solo se descarga al usarlo).
- `android/`: app de la tablet en modo quiosco (Kotlin). Se compila sola en GitHub Actions; instrucciones en `android/README.md`.
- `docs/comprobaciones-v2.md`: guía paso a paso para probar la v2, con checklist.
- `img/`: dibujos de los 93 productos del catálogo.
