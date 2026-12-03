export type Profile = {
  id: string;
  name: string;
  age: number;
  goal: string;
  interests: string;
  skills: string;
  preferences: string;
  support: string;
  color: string;
};
export type Activity = {
  id: string;
  profileId?: string;
  title: string;
  description: string;
  category: string;
  minutes: number;
  steps: string[];
  materials: string;
  adaptation: string;
  origin: string;
  objective?: string;
  skill?: string;
  ageRange?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  instructions?: string;
  activities?: ActivityExercise[];
  completionMessage?: string;
};
export type ActivityExercise = {
  type:
    | 'multiple_choice'
    | 'math'
    | 'reflection'
    | 'routine'
    | 'creative'
    | 'interactive';
  question: string;
  answer: string | null;
  options: string[];
  choiceFeedback?: string[];
  feedback: string;
};
export type RecordEntry = {
  id: string;
  profileId: string;
  activityId: string;
  title: string;
  outcome: string;
  date: string;
  role: string;
};
export const initialProfiles: Profile[] = [
  {
    id: 'leo',
    name: 'Leo',
    age: 6,
    goal: 'Reconocer y comunicar emociones',
    interests: 'El espacio y los animales',
    skills: 'Reconoce colores y relaciona imágenes',
    preferences: 'Apoyos visuales y pasos cortos',
    support: 'Acompañamiento frecuente',
    color: 'mint',
  },
  {
    id: 'mia',
    name: 'Mía',
    age: 8,
    goal: 'Seguir rutinas con mayor autonomía',
    interests: 'La música y la naturaleza',
    skills: 'Recuerda secuencias y canciones',
    preferences: 'Movimiento y ejemplos prácticos',
    support: 'Acompañamiento ocasional',
    color: 'purple',
  },
  {
    id: 'nico',
    name: 'Nico',
    age: 5,
    goal: 'Practicar el conteo del 1 al 5',
    interests: 'Los trenes y los colores',
    skills: 'Agrupa objetos por color',
    preferences: 'Objetos concretos y pausas',
    support: 'Acompañamiento continuo',
    color: 'peach',
  },
];
export const examples: Activity[] = [
  {
    id: 'emotions',
    title: '¿Cómo me siento hoy?',
    description: 'Descubrimos emociones, una expresión a la vez.',
    category: 'Emociones',
    minutes: 5,
    steps: [
      'Mira las tres tarjetas: alegría, calma y sorpresa. Elige una para explorar.',
      'Imagina que tu animal favorito viene a saludarte. Señala cómo podrías sentirte.',
      'Elige la expresión que se parece a cómo te sientes ahora. Puedes señalar o decirlo.',
    ],
    materials:
      'Las expresiones de esta pantalla o tres tarjetas dibujadas en papel.',
    adaptation:
      'Ofrece dos opciones si tres son demasiadas. Acepta señalar como respuesta y evita exigir contacto visual.',
    origin: 'Ejemplo',
  },
  {
    id: 'routine',
    title: 'Pequeños pasos, grandes logros',
    description: 'Una rutina visual para lavarnos las manos.',
    category: 'Vida cotidiana',
    minutes: 5,
    steps: [
      'Prepara el jabón y una toalla. Mira lo que vas a usar.',
      'Moja tus manos y pon un poco de jabón. Frota con ayuda si la necesitas.',
      'Enjuaga y seca tus manos. Reconoce el esfuerzo realizado.',
    ],
    materials: 'Agua, jabón y toalla; supervisión de una persona adulta.',
    adaptation:
      'Anticipa la sensación del agua. Permite una pausa y ofrece ayuda sin forzar.',
    origin: 'Ejemplo',
  },
  {
    id: 'space',
    title: 'Contamos hasta las estrellas',
    description: 'Un pequeño viaje espacial para explorar números.',
    category: 'Pensamiento lógico',
    minutes: 7,
    steps: [
      'Dibuja tres estrellas grandes en una hoja.',
      'Toca cada estrella mientras cuentas: uno, dos, tres.',
      'Coloca una ficha sobre cada estrella. Cuenta las fichas junto a una persona adulta.',
    ],
    materials: 'Papel, lápiz y tres fichas grandes apropiadas para la edad.',
    adaptation:
      'Empieza por dos estrellas si hace falta. Usa elementos grandes y permite responder señalando.',
    origin: 'Ejemplo',
  },
];
export function adaptation(history: Pick<RecordEntry, 'outcome'>[]) {
  const last = history.at(-1)?.outcome;
  if (last === 'Fue demasiado difícil' || last === 'Necesitó apoyo')
    return {
      label: 'Un paso a la vez',
      description:
        'Probemos menos pasos, una demostración y más acompañamiento.',
      minutes: 4,
      steps: 2,
      breaks: 'Una pausa entre pasos',
    };
  if (last === 'Perdió interés')
    return {
      label: 'Volvamos a lo que le gusta',
      description:
        'Una experiencia más breve, con sus intereses y una pausa para moverse.',
      minutes: 3,
      steps: 2,
      breaks: 'Pausa libre de movimiento',
    };
  if (last === 'Fue demasiado fácil')
    return {
      label: 'Un pequeño reto nuevo',
      description: 'Podemos añadir un paso manteniendo sus apoyos preferidos.',
      minutes: 7,
      steps: 4,
      breaks: 'Pausa cuando lo necesite',
    };
  return {
    label: history.length
      ? 'Sigamos a este ritmo'
      : 'Empecemos con pasos cortos',
    description:
      'Instrucciones sencillas, apoyos visuales y tiempo para explorar.',
    minutes: 5,
    steps: 3,
    breaks: 'Pausa cuando lo necesite',
  };
}
