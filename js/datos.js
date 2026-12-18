/* Datos de ejemplo de la demo. Los precios son inventados para ver la interfaz. */
var TIENDAS = [
  { id: 'M', nombre: 'Mercadona' },
  { id: 'H', nombre: 'Hipercor' },
  { id: 'L', nombre: 'Lidl' }
];

var TIPOS = [
  { id: 'todo', nombre: 'Todo', color: '#0b7f78', tint: 'brand' },
  { id: 'verdura', nombre: 'Verdura', color: '#2f8a4e', tint: 'veg' },
  { id: 'fruta', nombre: 'Fruta', color: '#d9791a', tint: 'fruit' },
  { id: 'carne', nombre: 'Carne', color: '#c24a5a', tint: 'meat' },
  { id: 'pescado', nombre: 'Pescado', color: '#2f74b5', tint: 'fish' },
  { id: 'lacteos', nombre: 'Lácteos y huevos', color: '#3f8fb0', tint: 'dairy' },
  { id: 'despensa', nombre: 'Despensa', color: '#a57b23', tint: 'pantry' },
  { id: 'limpieza', nombre: 'Limpieza', color: '#3d8a84', tint: 'home' },
  { id: 'higiene', nombre: 'Higiene', color: '#8a62a8', tint: 'care' }
];

/* k: clave (y nombre del dibujo), n: nombre, c: tipo, t: color de baldosa,
   u: unidad, p: precio por unidad en [Mercadona, Hipercor, Lidl],
   a: otras formas de decirlo (para la voz) */
var PRODUCTOS = [
  { k: 'tomate', n: 'Tomate', c: 'verdura', t: 'veg', u: 'kg', p: [2.19, 2.95, 1.99], a: ['tomates'] },
  { k: 'zanahoria', n: 'Zanahoria', c: 'verdura', t: 'veg', u: 'kg', p: [0.99, 1.45, 0.89], a: ['zanahorias'] },
  { k: 'lechuga', n: 'Lechuga', c: 'verdura', t: 'veg', u: 'ud', p: [0.85, 1.2, 0.79], a: ['lechugas', 'ensalada'] },
  { k: 'platano', n: 'Plátano', c: 'fruta', t: 'fruit', u: 'kg', p: [1.99, 2.6, 1.79], a: ['platanos', 'banana', 'bananas'] },
  { k: 'manzana', n: 'Manzana', c: 'fruta', t: 'fruit', u: 'kg', p: [1.89, 2.49, 1.69], a: ['manzanas'] },
  { k: 'naranja', n: 'Naranja', c: 'fruta', t: 'fruit', u: 'kg', p: [1.39, 1.95, 1.29], a: ['naranjas'] },
  { k: 'filete', n: 'Filete de ternera', c: 'carne', t: 'meat', u: 'kg', p: [12.95, 15.9, 11.99], a: ['filete', 'filetes', 'ternera'] },
  { k: 'pollo', n: 'Muslos de pollo', c: 'carne', t: 'meat', u: 'kg', p: [3.19, 4.95, 3.29], a: ['pollo', 'muslos'] },
  { k: 'pescado', n: 'Merluza', c: 'pescado', t: 'fish', u: 'kg', p: [8.9, 7.75, 7.99], a: ['pescado', 'merluzas'] },
  { k: 'leche', n: 'Leche', c: 'lacteos', t: 'dairy', u: 'L', p: [0.89, 1.25, 0.92], a: ['litro de leche', 'cartones de leche'] },
  { k: 'huevos', n: 'Huevos', c: 'lacteos', t: 'dairy', u: 'docena', p: [2.35, 3.1, 2.49], a: ['huevo', 'docena de huevos'] },
  { k: 'arroz', n: 'Arroz', c: 'despensa', t: 'pantry', u: 'kg', p: [1.29, 1.75, 1.19], a: [] },
  { k: 'aceite', n: 'Aceite de oliva', c: 'despensa', t: 'pantry', u: 'L', p: [8.29, 10.5, 8.49], a: ['aceite'] },
  { k: 'pan', n: 'Pan', c: 'despensa', t: 'pantry', u: 'ud', p: [0.59, 1.1, 0.69], a: ['barra', 'barras de pan', 'barra de pan'] },
  { k: 'detergente', n: 'Detergente', c: 'limpieza', t: 'home', u: 'L', p: [2.1, 3.4, 1.95], a: ['jabon de la ropa', 'detergente lavadora'] },
  { k: 'lejia', n: 'Lejía', c: 'limpieza', t: 'home', u: 'L', p: [1.05, 1.45, 0.95], a: ['lejia', 'legia', 'leija'] },
  { k: 'jabon', n: 'Jabón de manos', c: 'higiene', t: 'care', u: 'ud', p: [1.2, 1.85, 0.99], a: ['jabon', 'gel de manos'] },
  { k: 'papel', n: 'Papel higiénico', c: 'higiene', t: 'care', u: 'paquete', p: [3.59, 4.8, 3.79], a: ['papel', 'papel de bater', 'rollos de papel'] }
];

/* Códigos de barras de ejemplo para el escáner */
var CODIGOS = {
  '8480000107008': 'leche',
  '8410188012092': 'aceite',
  '8480000290229': 'arroz'
};

var FECHA_PRECIOS = '12 dic';
