/* Guía de comandos de voz. La usan la pantalla «¿Qué puedo decir?» y la hoja para imprimir (comandos.html).
   Si se añade una orden nueva en js/voz.js, se apunta aquí también. */
var GUIA = [
  {
    titulo: 'Apuntar lo que falta',
    explica: 'Di una o varias cosas seguidas. No hace falta decir «apunta».',
    ejemplos: ['Tomate, leche y lejía', 'Falta pan', 'Apunta huevos y aceite']
  },
  {
    titulo: 'Con cantidad',
    explica: 'Números en voz normal: «dos», «medio», «un par», «una docena».',
    ejemplos: ['Dos kilos de naranjas', 'Medio kilo de tomates', 'Un par de barras de pan']
  },
  {
    titulo: 'En un súper concreto',
    explica: 'Añade el nombre del súper al final.',
    ejemplos: ['Leche del Lidl', 'Aceite en Mercadona']
  },
  {
    titulo: 'Quitar de la lista',
    explica: 'Para lo que se apuntó sin querer o ya no hace falta.',
    ejemplos: ['Quita la leche', 'El pan no', 'Borra el detergente']
  },
  {
    titulo: 'Ya lo tengo',
    explica: 'Lo tacha, pero no lo borra.',
    ejemplos: ['Ya hay leche', 'Ya he comprado el pan']
  },
  {
    titulo: 'Qué hay apuntado',
    explica: 'La tablet lo enseña y lo lee en voz alta.',
    ejemplos: ['¿Qué falta?', 'Léeme la lista']
  },
  {
    titulo: 'Me he equivocado',
    explica: 'Deshace lo último que se hizo.',
    ejemplos: ['Deshaz', 'Me he equivocado']
  }
];

var GUIA_NOTA = 'Antes de hacer nada enseña lo que ha entendido y lo hace solo a los 4 segundos. Con la X se quita lo que no era. ' +
  'Lo que no conoce se apunta tal cual. Para oír hace falta internet.';
