# Apunta v2 · Guía de comprobaciones

Sirve para probar la v2 de principio a fin: guardado, comandos de voz, guía de comandos, tablet y móvil sincronizados, la vista del móvil y el escáner. Los apartados 10 a 15 son lo nuevo del [PR 7](https://github.com/fjaguayo/App-de-compra/pull/7): catálogo ampliado, revisar desde el móvil, aviso de lo que se acaba, precios con el ticket, escribir a mano y la app de la tablet. Se tarda unos 45 minutos. Necesitas la tablet (Lenovo), tu móvil y el ordenador.

En la Lenovo no se instala nada ni se cambia ningún ajuste: todo se hace desde Chrome.

Marca cada casilla al comprobarla. Si algo falla, apunta en qué paso y qué ha salido en pantalla.

---

## 0. Antes de empezar (ordenador)

- [ ] Fusionar el [PR 3](https://github.com/fjaguayo/App-de-compra/pull/3) en GitHub (botón verde **Merge pull request**).
- [ ] Esperar 1–2 minutos y abrir https://fjaguayo.github.io/App-de-compra/ en el ordenador. Sale la app con el logo de Apunta.
- [ ] En la [consola de Firebase](https://console.firebase.google.com/), proyecto **app-compra**:
  - [ ] **Authentication › Método de acceso**: «Anónimo» aparece como **Habilitado**.
  - [ ] **Authentication › Configuración › Dominios autorizados**: aparece `fjaguayo.github.io`. Si no, **Agregar dominio** y escribirlo.
  - [ ] **Firestore Database › Reglas**: el texto empieza por `rules_version = '2';` y menciona `hogares`. Si sigue la regla por defecto, pegar [firestore.rules](https://github.com/fjaguayo/App-de-compra/blob/main/firebase/firestore.rules) y **Publicar**.
- [ ] (Opcional) Borrar las casas de prueba: **Firestore Database › Datos**, colección `hogares`, menú ⋮ › **Eliminar colección**. Así empiezas con la base limpia.

## 1. Primera vez en la tablet

- [ ] Abrir Chrome en la Lenovo y entrar en https://fjaguayo.github.io/App-de-compra/
- [ ] Si Chrome pide permiso de micrófono o cámara más adelante, pulsar **Permitir**.
- [ ] Ir a **Ajustes**. En la tarjeta **Móviles** pone «Conectada: la lista se comparte con los móviles unidos» (puede tardar unos segundos).
- [ ] Pulsar **Pantalla completa**. La barra de Chrome desaparece.
- [ ] (Recomendado) Menú ⋮ de Chrome › **Añadir a pantalla de inicio**, para abrir Apunta como una app.

## 2. Guía de comandos

- [ ] En **Ajustes**, pulsar **¿Qué puedo decir?**. Sale la lista de órdenes con ejemplos.
- [ ] Tocar «Tomate, leche y lejía». Sale la ventana de voz con los tres productos y se apuntan solos a los 4 segundos.
- [ ] El contador de **Mi lista** sube a 3.
- [ ] Desde la ventana del micro (**Dime qué falta**), el enlace **¿Qué puedo decir?** abre la misma guía.
- [ ] En **Ajustes**, **Hoja para imprimir** abre la hoja de comandos en otra pestaña. (Imprimirla para pegarla junto a la tablet.)

## 3. Comandos de voz hablando de verdad

Pulsar **Dime qué falta** y decir cada frase. Debe salir lo indicado antes de aplicarse.

- [ ] «Pan y huevos» → apunta Pan y Huevos.
- [ ] «Dos kilos de naranjas» → apunta Naranja, 2 kg.
- [ ] «Medio kilo de tomates» → suma 0,5 kg a Tomate.
- [ ] «Leche del Lidl» → Leche, súper Lidl.
- [ ] «Quita la lejía» → sale en rojo, tachado «Quitar Lejía». Al aplicarse desaparece de la lista.
- [ ] «El pan no» → quita el pan.
- [ ] «Ya hay leche» → la leche queda tachada en **Mi lista** (no se borra).
- [ ] «¿Qué falta?» → enseña la lista y la tablet la lee en voz alta.
- [ ] «Me he equivocado» → deshace lo último.
- [ ] Una cosa que no está en el catálogo («pilas para el mando») → se apunta tal cual como texto.
- [ ] Decir algo y pulsar la **X** de un producto antes de los 4 segundos → ese no se apunta.
- [ ] Frases de tu madre: pide que diga 10 cosas a su manera. Apunta cuántas entiende bien a la primera: ___ / 10.

## 4. Guardado en la tablet

- [ ] Con varias cosas en la lista, cerrar Chrome del todo (botón de apps recientes › deslizar Chrome).
- [ ] Volver a abrir Apunta: la lista sigue igual.
- [ ] Apagar y encender la tablet: la lista sigue igual.
- [ ] Activar **Tema Noche** en Ajustes, recargar: sigue en Noche.

## 5. Conectar el móvil

- [ ] En la tablet, **Ajustes › Conectar un móvil**. Sale un código QR.
- [ ] En el móvil, abrir la cámara y apuntar al QR. Abrir el enlace que propone.
- [ ] En el móvil sale «Este aparato ya comparte la lista de casa» y la lista con lo mismo que la tablet.
- [ ] (Recomendado) En el móvil, Chrome › ⋮ › **Añadir a pantalla de inicio**.
- [ ] Probar un código caducado: generar un QR, esperar más de 10 minutos y escanearlo con otro aparato. Debe decir «Ese código ya no vale. Pide otro en la tablet.»

## 6. Sincronización en tiempo real

- [ ] Apuntar algo en la tablet (tocando una baldosa). Aparece en el móvil en menos de 3 segundos.
- [ ] Escribir «yogures» en el móvil y pulsar Intro. Aparece en la tablet en menos de 3 segundos.
- [ ] Tachar algo en el móvil (círculo). En la tablet sale tachado en **Mi lista**.
- [ ] Decir «quita los yogures» a la tablet. Desaparece del móvil.
- [ ] Recargar la tablet y el móvil: los dos siguen viendo lo mismo.

## 7. Vista del móvil (bloc de notas)

- [ ] El móvil enseña solo la lista: arriba cuántas cosas faltan, abajo la caja para escribir y el micro.
- [ ] Escribir «2 kilos de naranjas» → apunta Naranja, 2 kg (entiende lo mismo que la voz).
- [ ] Escribir «quita la leche» → la quita.
- [ ] Escribir algo raro («regalo para la tía») → se apunta tal cual.
- [ ] Tocar el círculo de una fila → pasa a **Comprado**, tachada. Sale **Deshacer** unos segundos.
- [ ] Pulsar la **X** de una fila → se borra. **Deshacer** la recupera.
- [ ] **Borrar lo comprado** quita todas las tachadas.
- [ ] El micro del móvil abre la misma ventana de voz que la tablet.

## 8. Escáner de códigos de barras

Coge 10 envases vacíos o empezados de la cocina (leche, aceite, galletas, detergente, champú…).

- [ ] En la tablet, **Escanear › Usar la cámara**. Chrome pide permiso de cámara: **Permitir**.
- [ ] Acercar un envase con el código hacia la cámara. Suena un pitido, sale el producto en grande y «Apuntado».
- [ ] Pasar varios seguidos sin tocar la pantalla: se apuntan todos.
- [ ] Dejar el mismo envase delante: no se apunta dos veces seguidas.
- [ ] Un producto básico (leche, aceite, huevos…) sale con su dibujo del catálogo; uno que no está en el catálogo (galletas, champú) sale con su nombre de Open Food Facts.
- [ ] Si la tablet tiene linterna, sale el botón arriba a la derecha y la enciende.
- [ ] Dejar la cámara 1 minuto sin leer nada: se apaga sola.
- [ ] Volver a escanear un envase ya leído antes, ahora con el wifi quitado: lo reconoce igual.
- [ ] El móvil ve lo escaneado en la lista.
- [ ] Resultado: ___ de 10 envases leídos en menos de 3 segundos cada uno. (Objetivo: 9.)
- [ ] Si alguno no se lee, probar con más luz, más cerca o más lejos y anotar cuál: ____________

## 9. Casos raros

- [ ] Quitar el wifi de la tablet un momento: el micro no funciona, pero tocar baldosas sigue apuntando. Al volver el wifi, lo apuntado llega al móvil.
- [ ] Abrir la app en una ventana de incógnito del ordenador sin QR: crea una casa nueva vacía y no ve tu lista. (Se puede cerrar sin más.)
- [ ] Dejar la tablet 2 minutos sin tocar: sale el reposo con la hora y lo que hay en la lista. Al tocar, vuelve.

## 10. Catálogo ampliado

- [ ] En **Comprar** salen 93 productos, cada uno con su dibujo, repartidos por secciones (Verdura, Fruta, Carne, Pescado, Lácteos, Despensa, Limpieza, Higiene).
- [ ] Decir o escribir «fairy, colacao y papel de cocina» → Lavavajillas, Cacao y Papel de cocina.

## 11. Revisar desde el móvil

- [ ] En la tablet, decir algo que no esté en el catálogo, por ejemplo «lo de la tos». Se apunta tal cual, sin quejarse.
- [ ] En el móvil sale la pestaña **Revisar** con un número rojo.
- [ ] Dentro aparece «Se apuntó «Lo de la tos». ¿Qué producto es?». Pulsar **Es un producto nuevo**, escribir «Jarabe», elegir **Higiene** y **Crear y apuntar**.
- [ ] La tablet enseña la baldosa nueva «Jarabe» en Higiene.
- [ ] Decir en la tablet «yogurcitos». Se apunta tal cual y en **Revisar** sale con la sugerencia **Yogur**: tocarla.
- [ ] Volver a decir «yogurcitos» en la tablet: ahora apunta Yogur a la primera (ha aprendido la palabra).
- [ ] Escanear algo que no esté en el catálogo (galletas, champú). En **Revisar** aparece con su foto para corregir el nombre o la sección. **Está bien** lo quita de la bandeja.

## 12. Aviso de lo que se acaba

Este tarda semanas en notarse: la app necesita ver al menos 4 veces que se apunta el mismo producto para saber cada cuánto hace falta.

- [ ] En **Ajustes** de la tablet está el interruptor «Avisar de lo que suele acabarse», encendido.
- [ ] (Dentro de unas semanas) En el móvil, arriba de la lista, sale **Puede que falte pronto** con productos y «Suele hacer falta cada N días». **Apuntar** lo añade; **Aún queda** lo calla unos días.
- [ ] (Dentro de unas semanas) La tablet pregunta como mucho una vez al día, entre las 9 y las 21, «¿Queda leche?» con el dibujo. **No, apúntalo** lo apunta; **Sí, queda** no vuelve a preguntar en unos días.

## 13. Precios con la foto del ticket

- [ ] En el móvil, pestaña **Precios › Hacer foto al ticket**. La primera vez tarda un poco más, porque se descarga el lector (unos 6 MB, una sola vez).
- [ ] Sale «He leído N líneas». El supermercado está bien elegido (Mercadona, Hipercor o Lidl).
- [ ] Cada línea trae el producto del catálogo y su precio. Lo dudoso sale con «?» y sin marcar. Tocar el producto permite cambiarlo.
- [ ] **Guardar precios** → en la tablet, **Precios** y las fichas enseñan el precio nuevo de ese súper.
- [ ] Al leer otro ticket del mismo súper, las líneas que ya se corrigieron salen bien a la primera.
- [ ] Resultado: ___ de ___ líneas bien leídas en un ticket real.

## 14. Escribir a mano en la tablet

- [ ] En **Comprar**, al lado de «Dime qué falta», está el botón **Escribir**.
- [ ] En Chrome (Lenovo) sale un cuadro de texto grande con el teclado. Si el teclado tiene el lápiz de escritura a mano, se puede escribir con el dedo. Escribir «tomate y legia» → **Listo** → Tomate y Lejía.
- [ ] Con la app de la tablet (apartado 15) sale una pizarra: escribir con el dedo «tomate» en grande. Debajo aparece «Leo: tomate» y **Listo** lo apunta.

## 15. App de la tablet (opcional en la Lenovo)

Las instrucciones completas están en [android/README.md](https://github.com/fjaguayo/App-de-compra/blob/main/android/README.md). En la Lenovo **no** se usa el modo propietario, porque obliga a borrarla.

- [ ] Descargar `apunta-tablet.apk` (enlace en el README) e instalarlo en la Lenovo como una app normal.
- [ ] Al abrirla, pide permiso de cámara y micrófono: **Permitir**. Sale Apunta a pantalla completa.
- [ ] La voz funciona (la reconoce Android) y «¿qué falta?» lo lee en voz alta.
- [ ] **Escribir** abre la pizarra. La primera vez, con wifi, tarda un minuto en bajar el español.
- [ ] 5 toques en la esquina de arriba a la izquierda + PIN **0000** abren los ajustes ocultos. Cambiar el PIN.
- [ ] El botón de inicio de la Lenovo sigue llevando a su pantalla de siempre (no la cambia).
- [ ] Para quitarla: desinstalar Apunta como cualquier app.

---

## Si algo falla

| Qué pasa | Qué mirar |
| --- | --- |
| En Ajustes pone «No se ha podido conectar (auth/…)» | Que «Anónimo» esté habilitado y `fjaguayo.github.io` esté en Dominios autorizados |
| Pone «No se ha podido conectar (permission-denied)» | Que las reglas estén publicadas tal cual el archivo `firestore.rules` |
| El micro dice «Para oír hace falta internet» | Wifi de la tablet |
| El micro dice «Falta el permiso del micrófono» | Chrome › candado junto a la dirección › Permisos › Micrófono › Permitir |
| El móvil no ve lo de la tablet | Volver a conectar con un QR nuevo desde la tablet |
| El escáner no lee nada | Más luz, envase a 10–20 cm, código plano y sin brillos. Si no hay manera, un lector USB (15–30 €) se enchufa a la tablet y funciona sin tocar nada |
| El ticket no se lee | Foto con luz, el ticket recto y entero, sin arrugas. La primera vez necesita internet para bajar el lector |
| La pizarra no lee la letra (app de la tablet) | La primera vez necesita wifi para bajar el español; esperar un minuto y volver a abrir |
| La web sale vieja después de fusionar | Esperar 2 minutos y recargar; si sigue, Chrome › ⋮ › Configuración › Privacidad › Borrar datos de navegación › Archivos en caché |

Resultado de la prueba: ______ de ______ casillas bien. Fecha: ____________
