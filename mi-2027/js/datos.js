// Catálogos: sugerencias que se pueden elegir. Nada de esto se guarda hasta que la persona lo toca.
export const FOTOS = ['correr', 'casa', 'leer', 'negocio', 'fuerza', 'viajar', 'familia', 'musica', 'descanso', 'propia'];
export const METAS = [
  { t: 'Correr una media maratón', foto: 'correr', paso: 'Correr 3 km sin parar' },
  { t: 'Ahorrar para algo grande', foto: 'casa', paso: 'Decidir cuánto guardar al mes' },
  { t: 'Hacer crecer mi negocio', foto: 'negocio', paso: 'Escribir la oferta en una frase' },
  { t: 'Ponerme fuerte', foto: 'fuerza', paso: 'Entrenar tres veces esta semana' },
  { t: 'Leer 12 libros', foto: 'leer', paso: 'Elegir el primer libro' },
  { t: 'Hacer un gran viaje', foto: 'viajar', paso: 'Elegir el destino y el mes' },
  { t: 'Estar más con los míos', foto: 'familia', paso: 'Invitar a alguien a comer' },
  { t: 'Aprender un instrumento', foto: 'musica', paso: 'Practicar 15 minutos' },
  { t: 'Descansar de verdad', foto: 'descanso', paso: 'Bloquear un fin de semana libre' },
];
export const TODOS = [0, 1, 2, 3, 4, 5, 6], HABILES = [1, 2, 3, 4, 5];
export const HABITOS = [
  { t: 'Levantarme temprano', icono: 'despertar', dias: HABILES },
  { t: 'Tender la cama', icono: 'cama', dias: TODOS },
  { t: 'Tomar agua', icono: 'agua', dias: TODOS, auto: 'agua' },
  { t: 'Moverme 30 min', icono: 'pesa', dias: TODOS },
  { t: 'Leer 20 páginas', icono: 'libro', dias: TODOS, auto: 'lectura' },
  { t: 'Salir a correr', icono: 'correr', dias: [1, 3, 6] },
  { t: 'Meditar', icono: 'loto', dias: TODOS },
  { t: 'Vitaminas', icono: 'pastilla', dias: TODOS },
  { t: 'Comer bien', icono: 'manzana', dias: TODOS },
  { t: 'Publicar un video', icono: 'video', dias: [1, 3, 5] },
  { t: 'Celular lejos a las 22:00', icono: 'celular', dias: TODOS },
  { t: 'Dormir 8 horas', icono: 'luna', dias: TODOS },
];
export const ICONOS = { despertar: 'Despertador', cama: 'Cama', agua: 'Agua', pesa: 'Pesa', libro: 'Libro', correr: 'Zapatilla', loto: 'Loto', pastilla: 'Vitamina', manzana: 'Manzana', video: 'Cámara', celular: 'Celular', luna: 'Luna', guitarra: 'Guitarra', cuaderno: 'Cuaderno', monedas: 'Monedas', planta: 'Planta' };

export const MUSCULOS = { pecho: 'Pecho', hombros: 'Hombros', biceps: 'Bíceps', triceps: 'Tríceps', antebrazos: 'Antebrazos', abdomen: 'Abdomen', espalda: 'Espalda', dorsales: 'Dorsales', gluteos: 'Glúteos', cuadriceps: 'Cuádriceps', femorales: 'Femorales', pantorrillas: 'Pantorrillas' };
export const EJERCICIOS = {
  'Press de banca': ['pecho', 'triceps', 'hombros'], 'Press inclinado': ['pecho', 'hombros'], 'Aperturas': ['pecho'], 'Flexiones': ['pecho', 'triceps'], 'Fondos': ['triceps', 'pecho'],
  'Press militar': ['hombros', 'triceps'], 'Elevaciones laterales': ['hombros'], 'Extensión de tríceps': ['triceps'],
  'Dominadas': ['dorsales', 'biceps'], 'Jalón al pecho': ['dorsales', 'biceps'], 'Remo con barra': ['espalda', 'dorsales', 'biceps'], 'Remo sentado': ['espalda', 'dorsales'], 'Face pull': ['espalda', 'hombros'], 'Curl de bíceps': ['biceps'], 'Curl martillo': ['biceps', 'antebrazos'],
  'Peso muerto': ['espalda', 'gluteos', 'femorales'], 'Peso muerto rumano': ['femorales', 'gluteos'], 'Sentadilla': ['cuadriceps', 'gluteos'], 'Prensa': ['cuadriceps', 'gluteos'], 'Zancadas': ['cuadriceps', 'gluteos'], 'Extensión de piernas': ['cuadriceps'], 'Curl femoral': ['femorales'], 'Empuje de cadera': ['gluteos'], 'Elevación de talones': ['pantorrillas'],
  'Plancha': ['abdomen'], 'Abdominales': ['abdomen'], 'Elevación de piernas': ['abdomen'], 'Paseo del granjero': ['antebrazos', 'espalda'],
  'Correr': ['cuadriceps', 'femorales', 'pantorrillas'], 'Bicicleta': ['cuadriceps', 'pantorrillas'],
};
const e = (t, series, reps) => ({ t, series, reps });
export const RUTINAS = [
  { t: 'Empuje', dias: [1], ejercicios: [e('Press de banca', 4, 8), e('Press militar', 3, 10), e('Elevaciones laterales', 3, 12), e('Extensión de tríceps', 3, 12)] },
  { t: 'Jalón', dias: [3], ejercicios: [e('Peso muerto', 3, 5), e('Dominadas', 4, 8), e('Remo con barra', 3, 8), e('Curl de bíceps', 3, 12)] },
  { t: 'Pierna', dias: [5], ejercicios: [e('Sentadilla', 4, 8), e('Peso muerto rumano', 3, 10), e('Zancadas', 3, 10), e('Elevación de talones', 4, 15)] },
  { t: 'Cuerpo completo', dias: [2, 6], ejercicios: [e('Sentadilla', 3, 10), e('Flexiones', 3, 12), e('Remo sentado', 3, 10), e('Plancha', 3, 40)] },
];
export const CATEGORIAS = ['Comida', 'Supermercado', 'Transporte', 'Casa', 'Salud', 'Negocio', 'Salidas', 'Ropa', 'Otros'];
const PISTAS = { Comida: 'cafe|almuerzo|cena|desayuno|comida|pizza|sushi|restaurante', Supermercado: 'super|mercado|walmart|costco|aldi', Transporte: 'gasolina|bencina|uber|taxi|metro|bus|peaje|estacionamiento|auto', Casa: 'arriendo|renta|luz|agua|internet|gas|casa', Salud: 'farmacia|doctor|dentista|gimnasio|medic', Negocio: 'dominio|hosting|software|anuncio|cliente', Salidas: 'cine|bar|concierto|entrada|trago', Ropa: 'ropa|zapat|polera|hoodie|camisa' };
export const categoria = (t) => { const l = t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); return Object.keys(PISTAS).find((c) => new RegExp(`\\b(${PISTAS[c]})`).test(l)) || 'Otros'; };

export const ANIMOS = ['Muy mal', 'Mal', 'Normal', 'Bien', 'Muy bien'];
export const PREGUNTAS = [
  '¿Qué tendría que pasar para que este año valga la pena?', '¿Qué dejaste para después, y por qué?', '¿Qué fue lo mejor de hoy?', '¿A quién le debes un mensaje?', '¿Qué te quitó energía hoy?', '¿Qué hiciste hoy que tu yo de hace un año no habría hecho?', '¿Qué estás evitando mirar?',
  '¿Qué aprendiste hoy?', '¿Qué repetirías exactamente igual?', '¿Dónde se te fue el tiempo?', '¿Qué te hizo reír?', '¿Qué decisión llevas días postergando?', '¿Qué harías mañana si solo pudieras hacer una cosa?', '¿De qué estás orgulloso y no le has contado a nadie?',
  '¿Qué te preocupa y no depende de ti?', '¿Qué sí depende de ti esta semana?', '¿Quién te ayudó hoy?', '¿Qué podrías soltar?', '¿Cuándo estuviste más concentrado hoy?', '¿Qué conversación te quedó dando vueltas?', '¿Qué significa estar bien para ti, hoy?',
  '¿Qué te gustaría recordar de este día?', '¿Qué costó más de lo que esperabas?', '¿Qué fue más fácil de lo que creías?', '¿En qué te pareces a la persona que quieres ser?', '¿Qué le dirías a alguien en tu lugar?', '¿Qué hábito te está cambiando?', '¿Qué dijiste que sí y querías decir que no?',
  '¿Qué te da curiosidad ahora?', '¿Qué hiciste por tu cuerpo hoy?', '¿Qué hiciste por alguien más hoy?',
];
