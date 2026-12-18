# Apunta · demo v1 de la tablet

**Apunta** es el nombre de la app. El logo (bolsa con una marca de hecho) está en `icono.svg` y sus variantes en `marca/`.

Demo web para ver la interfaz de la tablet de la cocina: cómo se mueve y cómo se apuntan las cosas. **No guarda nada**: al recargar, la lista vuelve a como estaba al principio. Los precios son de ejemplo.

Sigue la plantilla de diseño elegida (estilo Mosaico, colores Fresco, letra Onest).

## Qué se puede probar

- **Comprar**: tipos a la izquierda, baldosas de comida, buscador. Al tocar una comida sube la ficha con -1/+1, precio por kilo en Mercadona, Hipercor y Lidl (el más barato marcado) y «Añadir a la lista». El dibujo vuela hasta «Mi lista» y sale el aviso con «Deshacer» durante 6 s.
- **Dime qué falta** (micrófono): se dice «tomate, leche y lejía» y salen los productos reconocidos. Se apunta solo a los 4 s salvo que se quite algo. Entiende fallos de escritura o pronunciación (legía, aseite, vananas). Lo que no conoce se apunta tal cual. Si el navegador no puede oír, enseña frases de ejemplo.
- **Mi lista**: agrupada por supermercado, con cantidades, tachar y gasto aproximado.
- **Escanear**: con la cámara si el navegador lee códigos, o «Probar sin cámara».
- **Precios**: comparador por producto.
- **Ajustes**: tema Noche, reducir animaciones, reposo, pantalla completa y «Empezar de cero».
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
- `js/voz.js`: reconocimiento de voz y búsqueda «por cómo suena».
- `js/app.js`: la lógica de la demo.
- `img/`: dibujos de la plantilla (y la lejía, nueva con la misma receta).
