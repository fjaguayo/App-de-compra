# Apunta para la tablet (modo quiosco)

App de Android que convierte la tablet de la cocina en un aparato de un solo uso: al encenderla sale Apunta, no hay barra de notificaciones ni botón de inicio, y no se puede abrir otra cosa. Dentro va la misma web de siempre (https://fjaguayo.github.io/App-de-compra/), así que los cambios de la app llegan solos sin reinstalar nada.

Además da a la web lo que el navegador de dentro no trae:

- **Voz**: usa el reconocimiento de voz de Android (el de Google). Necesita internet, igual que en Chrome.
- **Escritura a mano**: la pizarra de «Escribir» la lee ML Kit de Google, gratis y sin internet. La primera vez se baja el español (unos 20 MB) con wifi.
- **Leer en voz alta** («¿qué falta?») con la voz del sistema.

Todo gratis. No hay que publicar nada en Play Store.

## Descargar la app (APK)

GitHub la compila sola (pestaña **Actions › App de la tablet**) cada vez que cambia algo en `android/`.

- Cuando está en `main`, hay un enlace fijo: https://github.com/fjaguayo/App-de-compra/releases/download/app-tablet/apunta-tablet.apk
- Antes de fusionar, se descarga desde la ejecución de Actions, en «Artifacts».

## Tablet definitiva: modo quiosco completo

Android solo deja bloquear del todo una tablet si la app es su **propietaria** (Device Owner). Para eso la tablet tiene que estar **recién restablecida y sin ninguna cuenta**. Por eso **esto no se hace en la Lenovo personal**.

1. Restablece la tablet de fábrica. En el asistente del principio conecta el wifi y **salta** el paso de la cuenta de Google. Si te obliga a poner una, quítala luego en Ajustes › Cuentas antes del paso 4.
2. Ajustes › Información del teléfono/tablet › toca 7 veces «Número de compilación». Luego, en Ajustes › Sistema › Opciones de desarrollador, activa **Depuración USB**.
3. En el ordenador instala las *platform-tools* de Android (gratis, solo traen `adb`): https://developer.android.com/tools/releases/platform-tools. Conecta la tablet por USB y acepta el aviso en la tablet.
4. Desde la carpeta donde está el APK:

   ```
   adb install apunta-tablet.apk
   adb shell dpm set-device-owner es.apunta.cocina/.Admin
   adb shell am start -n es.apunta.cocina/.MainActivity
   ```

   Si el segundo comando dice que ya hay cuentas o usuarios, vuelve al paso 1.
5. Listo. Apunta queda como pantalla de inicio, sin barra de arriba ni botones, con la cámara y el micrófono ya permitidos. Conecta los móviles desde Ajustes › Conectar un móvil, como siempre.
6. Puedes desactivar la Depuración USB (desde los ajustes ocultos, abajo).

### Ajustes ocultos

Toca **5 veces seguidas la esquina de arriba a la izquierda** y escribe el PIN. El PIN de fábrica es **0000**: cámbialo la primera vez. Desde ahí:

- Recargar la app.
- Cambiar el PIN.
- Horario de pantalla: encendida de 8:00 a 22:00 por defecto. Fuera de ese horario se apaga sola como cualquier tablet.
- Cambiar la dirección de la web (por si algún día cambia).
- Abrir los ajustes de Android (wifi, brillo…).
- Salir del modo quiosco o volver a él.
- Quitar la app como propietaria. Así la tablet vuelve a ser normal y la app se puede desinstalar.

### Actualizar la app

Casi nunca hace falta: lo que cambia es la web y llega solo. Si cambia la parte de Android, conecta la tablet al ordenador y ejecuta `adb install -r apunta-tablet.apk`. Se instala encima sin perder nada, porque la app va firmada siempre con la misma clave (`app/apunta.keystore`). La clave está en el repositorio a propósito: la app no se publica en ninguna tienda y solo se instala a mano.

## Lenovo Idea Tab (personal): sin tocar nada

En la Lenovo **no** se usa el modo propietario, porque exige borrarla. Hay dos formas de probar, las dos reversibles y sin borrar nada:

**A. Sin instalar nada (recomendada).** Abre la web en Chrome, menú ⋮ › «Añadir a pantalla de inicio». Se abre a pantalla completa, como una app. Para quitarla, mantén pulsado el icono › Eliminar.

**B. Con la app.** Instala el APK como cualquier app. Android pedirá permitir «instalar apps desconocidas» al navegador o al gestor de archivos: es un permiso que puedes volver a quitar después. La app **no** cambia la pantalla de inicio de la Lenovo, porque esa parte solo se activa en modo propietario. Si quieres que no se pueda salir de ella:

1. Activa la fijación de pantalla: Ajustes › Seguridad › Más ajustes de seguridad › **Fijar aplicaciones** (en Lenovo puede llamarse «Fijar pantalla»).
2. En Apunta, ajustes ocultos (5 toques + PIN) › «Fijar la app en pantalla».
3. Para salir: mantén pulsados a la vez Atrás y Recientes (o desliza y mantén, según el modo de navegación).

Para quitarlo todo: desinstala Apunta como cualquier app y desactiva «Fijar aplicaciones».

## Para desarrollar

- Kotlin sin AndroidX, `minSdk 23` (Android 6), `targetSdk 35`.
- `MainActivity.kt`: WebView, permisos, modo quiosco, horario y ajustes ocultos.
- `Puente.kt`: lo que ve la web como `window.ApuntaNativo` (voz, escritura, hablar).
- La web detecta la app por `window.ApuntaNativo` y la usa si está; si no, sigue con lo de Chrome.
