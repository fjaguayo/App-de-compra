# Firebase (paso 4 del plan de la v2)

La app usará Cloud Firestore con el plan gratuito Spark para que la tablet y el móvil vean la misma lista. Hasta que esto esté hecho, la lista se guarda solo en la tablet.

## Lo que hay que hacer en la consola (una vez)

En https://console.firebase.google.com/ con tu cuenta:

1. **Crear proyecto**, por ejemplo `app-compra`. Google Analytics no hace falta.
2. **Compilación › Firestore Database › Crear base de datos**. Ubicación `eur3 (europe-west)`, modo producción.
3. **Compilación › Authentication › Comenzar** y activar el proveedor **Anónimo**.
4. **Configuración del proyecto › Tus apps › Web (`</>`)**. Ponle un nombre, sin Hosting. Copia el bloque `firebaseConfig` y pásalo por el hilo del proyecto. No es secreto: va dentro de la web igualmente; lo que protege los datos son las reglas.
5. **Firestore Database › Reglas**: pegar el contenido de [`firestore.rules`](firestore.rules) y pulsar **Publicar**.
6. **Authentication › Configuración › Dominios autorizados**: añadir `fjaguayo.github.io`.

## Qué se guarda

Todo cuelga de `hogares/{id}`:

| Colección | Contenido |
| --- | --- |
| `lista` | Lo que falta: producto o texto libre, cantidad, súper, quién y cuándo, tachado |
| `productos` | Catálogo de la casa |
| `codigos` | Código de barras → producto, aprendido al escanear |
| `alias` | Palabras dichas → producto («legia» → Lejía) |
| `bandeja` | Dudas para resolver desde el móvil |
| `historial` | Altas, tachados y compras con fecha |
| `ajustes` | Tema, reposo, súper preferidos |
| `miembros` | Aparatos unidos a la casa |
| `invitaciones` | Códigos QR de un solo uso para unir un móvil (caducan a los 10 min) |

## Límites del plan gratis

50.000 lecturas y 20.000 escrituras al día. Una casa gasta unos pocos cientos. Si algún día se pasara, Firestore deja de responder hasta el día siguiente; nunca cobra en el plan Spark.
