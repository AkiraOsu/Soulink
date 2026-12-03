import { test } from 'node:test';
import assert from 'node:assert/strict';
import { configured, generateActivity, ollamaStatus } from '../lib/ai';
import { adaptation } from '../lib/soulink';

const config = {
  OLLAMA_BASE_URL: 'http://localhost:11434',
  OLLAMA_MODEL: 'qwen3:4b',
};
const input = {
  profile: {
    name: 'NAME_MUST_NOT_LEAVE_SERVER',
    age: 8,
    goal: 'Practicar operaciones',
    interests: 'Los trenes',
    skills: 'Agrupa objetos',
    preferences: 'Apoyos visuales',
    support: 'Acompañamiento frecuente',
  },
  adultGoal: 'Aprender jugando, sin sentir que está haciendo tarea.',
  kind: 'Actividad educativa',
  source: 'Resolver sumas, restas y una multiplicación.',
  history: [{ outcome: 'Necesitó apoyo', privateNote: 'DO_NOT_SEND' }],
};
const activity = {
  title: 'Aventura matemática',
  objective: 'Aprender operaciones básicas mediante el juego.',
  skill: 'Pensamiento matemático',
  age_range: '8 años',
  difficulty: 'easy',
  duration_minutes: 10,
  instructions: 'Ayuda a los personajes a resolver los desafíos.',
  materials: 'Tarjetas y lápices.',
  adaptation: 'Permite usar objetos para contar y hacer una pausa.',
  activities: [
    {
      type: 'math',
      question: '2 + 3',
      answer: '5',
      options: ['4', '5', '6'],
      choice_feedback: [
        'Vas cerca; puedes volver a contar.',
        'Correcto: juntaste las dos cantidades.',
        'Revisa la suma con fichas.',
      ],
      feedback: '¡Buen trabajo al resolverlo!',
      previous_action: null,
    },
    {
      type: 'reflection',
      question: '¿Qué parte del juego te gustó más?',
      answer: null,
      options: [],
      choice_feedback: [],
      feedback: 'Gracias por compartirlo; cualquier respuesta está bien.',
      previous_action: null,
    },
  ],
  completion_message: '¡Felicidades por completar la aventura!',
};
const req = (body: unknown = input, origin = 'http://localhost:3001') =>
  new Request('http://localhost:3001/api/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin },
    body: JSON.stringify(body),
  });
const ollamaResponse = (value: unknown = activity) =>
  Response.json({
    model: 'qwen3:4b',
    message: { role: 'assistant', content: JSON.stringify(value) },
    done: true,
  });

void test('Solo acepta direcciones locales y configura Ollama sin claves', () => {
  assert.equal(configured(config), true);
  assert.equal(
    configured({
      OLLAMA_BASE_URL: 'https://example.com',
      OLLAMA_MODEL: 'qwen3:4b',
    }),
    false,
  );
  assert.equal(
    configured({
      OLLAMA_BASE_URL: 'http://localhost:11434',
      OLLAMA_MODEL: 'bad model name',
    }),
    false,
  );
});

void test('Envía JSON Schema a la API local de chat y conserva solo datos educativos', async () => {
  let called = false;
  const mock: typeof fetch = async (url, init) => {
    called = true;
    assert.equal(url, 'http://localhost:11434/api/chat');
    assert.equal(init?.method, 'POST');
    assert.equal(
      new Headers(init?.headers).get('Content-Type'),
      'application/json',
    );
    if (typeof init?.body !== 'string') throw Error('Falta el cuerpo JSON.');
    const body = JSON.parse(init.body);
    assert.equal(body.model, 'qwen3:4b');
    assert.equal(body.keep_alive, '10m');
    assert.equal(body.stream, false);
    assert.equal(body.think, false);
    assert.equal(body.options.num_ctx, 8192);
    assert.equal(body.options.num_predict, 2400);
    assert.deepEqual(body.format.required, [
      'title',
      'objective',
      'skill',
      'age_range',
      'difficulty',
      'duration_minutes',
      'instructions',
      'materials',
      'adaptation',
      'activities',
      'completion_message',
    ]);
    assert.equal(
      body.format.properties.activities.items.additionalProperties,
      false,
    );
    assert.equal(body.format.properties.activities.minItems, 2);
    assert.equal(body.format.properties.activities.maxItems, 2);
    assert.equal(body.format.properties.activities.items.properties.options.maxItems, 4);
    assert.equal(
      body.format.properties.activities.items.properties.previous_action.type[1],
      'null',
    );
    assert.equal(body.messages[0].role, 'system');
    assert.equal(body.messages[1].role, 'user');
    assert.equal(
      JSON.stringify(body).includes('NAME_MUST_NOT_LEAVE_SERVER'),
      false,
    );
    assert.equal(JSON.stringify(body).includes('DO_NOT_SEND'), false);
    const prompt = JSON.parse(body.messages[1].content);
    assert.equal(prompt.adult_instructions, input.source);
    assert.equal(prompt.adult_objective, input.adultGoal);
    assert.equal(prompt.profile.age, 8);
    assert.equal(prompt.adaptation.steps, 2);
    return ollamaResponse();
  };
  const response = await generateActivity(req(), config, mock);
  assert.equal(response.status, 200);
  assert.equal(called, true);
  const body = (await response.json()) as {
    activity: {
      title: string;
      minutes: number;
      steps: string[];
      activities: { feedback: string; choiceFeedback: string[] }[];
      completionMessage: string;
    };
  };
  assert.equal(body.activity.title, activity.title);
  assert.equal(body.activity.minutes, 10);
  assert.deepEqual(body.activity.steps, [
    '2 + 3',
    '¿Qué parte del juego te gustó más?',
  ]);
  assert.equal(body.activity.activities.length, 2);
  assert.equal(body.activity.activities[0].feedback, '¡Muy bien! 2 + 3 = 5.');
  assert.equal(body.activity.activities[0].choiceFeedback.length, 3);
  assert.equal(body.activity.completionMessage, activity.completion_message);
});

void test('Rechaza origen externo, edades inválidas y cuerpos demasiado grandes', async () => {
  let calls = 0;
  const mock: typeof fetch = async () => {
    calls++;
    return ollamaResponse();
  };
  assert.equal(
    (await generateActivity(req(input, 'http://other.example'), config, mock))
      .status,
    403,
  );
  assert.equal(
    (
      await generateActivity(
        req({ ...input, profile: { ...input.profile, age: 0 } }),
        config,
        mock,
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await generateActivity(
        req({ ...input, source: 'x'.repeat(17000) }),
        config,
        mock,
      )
    ).status,
    413,
  );
  assert.equal(calls, 0);
});

void test('Devuelve mensajes claros si Ollama no responde o no encuentra el modelo', async () => {
  const unavailable = await generateActivity(req(), config, async () => {
    throw Error('connection refused');
  });
  assert.equal(unavailable.status, 503);
  assert.match(JSON.stringify(await unavailable.json()), /Ollama/);

  const missingModel = await generateActivity(
    req(),
    config,
    async () => new Response(null, { status: 404 }),
  );
  assert.equal(missingModel.status, 502);
  assert.match(JSON.stringify(await missingModel.json()), /qwen3:4b/);
});

void test('Comprueba disponibilidad local del modelo sin filtrar errores de red', async () => {
  const ready = await ollamaStatus(config, async () =>
    Response.json({ models: [{ name: 'qwen3:4b' }] }),
  );
  assert.equal(ready.available, true);
  assert.equal(ready.modelAvailable, true);

  const missing = await ollamaStatus(config, async () =>
    Response.json({ models: [{ name: 'other:latest' }] }),
  );
  assert.equal(missing.available, true);
  assert.equal(missing.modelAvailable, false);

  const disconnected = await ollamaStatus(config, async () => {
    throw Error('private connection detail');
  });
  assert.equal(disconnected.available, false);
  assert.doesNotMatch(disconnected.message, /private connection detail/);
});

void test('Verifica el resultado matemático y no admite una respuesta errónea', async () => {
  const wrongAnswer = structuredClone(activity);
  wrongAnswer.activities[0].answer = '6';
  const response = await generateActivity(req(), config, async () =>
    ollamaResponse(wrongAnswer),
  );
  assert.equal(response.status, 502);
  assert.match(JSON.stringify(await response.json()), /no coincide/);

  const divideByZero = structuredClone(activity);
  divideByZero.activities[0].question = '4 ÷ 0';
  divideByZero.activities[0].answer = '0';
  divideByZero.activities[0].options = ['0', '4'];
  const division = await generateActivity(req(), config, async () =>
    ollamaResponse(divideByZero),
  );
  assert.equal(division.status, 502);
});

void test('Rechaza JSON inválido y normaliza las respuestas de retos abiertos', async () => {
  const invalid = await generateActivity(req(), config, async () =>
    Response.json({
      message: { role: 'assistant', content: '{"title":' },
      done: true,
    }),
  );
  assert.equal(invalid.status, 502);
  assert.match(JSON.stringify(await invalid.json()), /JSON válido/);

  const judgedReflection = structuredClone(activity);
  judgedReflection.activities[1].answer = 'Alegre';
  judgedReflection.activities[1].options = ['Alegre', 'Tranquilo'];
  const reflection = await generateActivity(req(), config, async () =>
    ollamaResponse(judgedReflection),
  );
  assert.equal(reflection.status, 200);
  const body = (await reflection.json()) as {
    activity: { activities: { answer: string | null; options: string[] }[] };
  };
  assert.equal(body.activity.activities[1].answer, null);
  assert.deepEqual(body.activity.activities[1].options, []);
});

void test('Rechaza datos inválidos antes de contactar Ollama', async () => {
  let called = false;
  const invalid = await generateActivity(
    req({ ...input, adultGoal: '' }),
    config,
    async () => {
      called = true;
      return ollamaResponse();
    },
  );
  assert.equal(invalid.status, 400);
  assert.equal(called, false);
});

void test('Acepta retos abiertos sin opciones y sigue exigiéndolas en opción múltiple', async () => {
  const openExercise = {
    ...structuredClone(activity),
    activities: [
      activity.activities[0],
      {
        ...activity.activities[1],
        type: 'routine',
        question: 'Elige qué paso de la rutina hacer primero.',
        answer: 'Lavarse los dientes',
        options: ['Lavarse los dientes', 'Vestirse'],
      },
    ],
  };
  const openResponse = await generateActivity(req(), config, async () =>
    ollamaResponse(openExercise),
  );
  assert.equal(openResponse.status, 200);
  const generated = (await openResponse.json()) as {
    activity: { activities: { answer: string | null; options: string[] }[] };
  };
  assert.equal(generated.activity.activities[1].answer, null);
  assert.deepEqual(generated.activity.activities[1].options, []);

  const invalidChoice = {
    ...structuredClone(activity),
    activities: [
      { ...activity.activities[0], options: null },
      activity.activities[1],
    ],
  };
  const choiceResponse = await generateActivity(req(), config, async () =>
    ollamaResponse(invalidChoice),
  );
  assert.equal(choiceResponse.status, 502);
});

void test('Convierte opciones numéricas válidas a texto', async () => {
  const numericChoices = {
    ...structuredClone(activity),
    activities: [
      { ...activity.activities[0], options: [4, 5, 6] },
      activity.activities[1],
    ],
  };
  const response = await generateActivity(req(), config, async () =>
    ollamaResponse(numericChoices),
  );
  assert.equal(response.status, 200);
  const body = (await response.json()) as {
    activity: { activities: { options: string[] }[] };
  };
  assert.deepEqual(body.activity.activities[0].options, ['4', '5', '6']);
});

void test('Respeta la cantidad de pasos solicitada y la impone en el esquema', async () => {
  const requestBody = {
    ...input,
    source: 'Prepara una actividad sobre trenes con 3 actividades.',
  };
  const request = req(requestBody);
  const threeStepActivity = {
    ...structuredClone(activity),
    activities: [
      activity.activities[0],
      activity.activities[1],
      {
        ...activity.activities[1],
        question: '¿Qué actividad cotidiana harás después?',
      },
    ],
  };
  const response = await generateActivity(request, config, async (_url, init) => {
    if (typeof init?.body !== 'string') throw Error('Falta el cuerpo JSON.');
    const body = JSON.parse(init.body);
    assert.equal(body.format.properties.activities.minItems, 3);
    assert.equal(body.format.properties.activities.maxItems, 3);
    assert.equal(JSON.parse(body.messages[1].content).adaptation.steps, 3);
    return ollamaResponse(threeStepActivity);
  });
  assert.equal(response.status, 200);
  const body = (await response.json()) as {
    activity: { steps: string[] };
  };
  assert.equal(body.activity.steps.length, 3);

  const incompleteResponse = await generateActivity(
    req(requestBody),
    config,
    async () => ollamaResponse(activity),
  );
  assert.equal(incompleteResponse.status, 502);
  assert.match(
    JSON.stringify(await incompleteResponse.json()),
    /exactamente 3 pasos/,
  );
});

void test('Usa la cantidad de pasos seleccionada y valida su rango', async () => {
  const fourStepActivity = {
    ...structuredClone(activity),
    activities: [
      ...activity.activities,
      {
        ...activity.activities[0],
        question: '3 + 2',
        answer: '5',
      },
      {
        ...activity.activities[0],
        question: '4 + 2',
        answer: '6',
        options: ['5', '6', '7'],
        choice_feedback: [
          'Puedes volver a contar.',
          'Correcto.',
          'Revisa las fichas.',
        ],
      },
    ],
  };
  const response = await generateActivity(
    req({
      ...input,
      source: 'Resolver sumas en una actividad con 3 pasos.',
      steps: 4,
    }),
    config,
    async (_url, init) => {
      if (typeof init?.body !== 'string') throw Error('Falta el cuerpo JSON.');
      const body = JSON.parse(init.body);
      assert.equal(body.format.properties.activities.minItems, 4);
      assert.equal(body.format.properties.activities.maxItems, 4);
      assert.equal(JSON.parse(body.messages[1].content).adaptation.steps, 4);
      return ollamaResponse(fourStepActivity);
    },
  );
  assert.equal(response.status, 200);
  const generated = (await response.json()) as {
    activity: { steps: string[] };
  };
  assert.equal(generated.activity.steps.length, 4);

  let called = false;
  const invalid = await generateActivity(
    req({ ...input, steps: 1 }),
    config,
    async () => {
      called = true;
      return ollamaResponse();
    },
  );
  assert.equal(invalid.status, 400);
  assert.equal(called, false);
  assert.match(JSON.stringify(await invalid.json()), /2 a 6 pasos/);
});

void test('Ignora pasos previos generados para una actividad sin secuencia', async () => {
  const strayDependencies = {
    ...structuredClone(activity),
    activities: activity.activities.map((exercise, index) => ({
      ...exercise,
      previous_action: `Acción anterior ${index + 1}`,
    })),
  };
  const response = await generateActivity(req(), config, async () =>
    ollamaResponse(strayDependencies),
  );
  assert.equal(response.status, 200);
  const generated = (await response.json()) as {
    activity: { activities: { previous_action: string | null }[] };
  };
  assert.deepEqual(
    generated.activity.activities.map((exercise) => exercise.previous_action),
    [null, null],
  );
});

void test('Mantiene el orden de una rutina y rechaza secuencias contradictorias', async () => {
  const routineInput = {
    ...input,
    profile: {
      ...input.profile,
      goal: 'Seguir una rutina para ir a la escuela',
    },
    adultGoal: 'Vestirse en el orden correcto',
    kind: 'Rutina',
    source: 'Prepara 3 pasos para vestirse antes de ir a la escuela.',
    history: [],
  };
  const routineActivity = {
    ...structuredClone(activity),
    title: 'Me preparo para salir',
    activities: [
      {
        type: 'multiple_choice',
        question:
          'Vas a vestirte para salir. ¿Qué te pones antes de ponerte los zapatos?',
        answer: 'Ponerte los calcetines',
        options: [
          'Ponerte los calcetines',
          'Ponerte los zapatos',
          'Ponerte la mochila',
        ],
        choice_feedback: [
          'Correcto: los calcetines van antes de los zapatos.',
          'Aún no: primero van los calcetines.',
          'Aún no: termina de vestirte antes de tomar la mochila.',
        ],
        feedback: '¡Muy bien! Ya puedes continuar.',
        previous_action: null,
      },
      {
        type: 'multiple_choice',
        question:
          'Después de ponerte los calcetines, ¿qué te pones antes de tomar la mochila?',
        answer: 'Ponerte los zapatos',
        options: [
          'Ponerte los zapatos',
          'Quitarte los calcetines',
          'Tomar la mochila',
        ],
        choice_feedback: [
          'Correcto: ahora puedes ponerte los zapatos.',
          'Aún no: conserva los calcetines para ponerte los zapatos.',
          'Aún no: termina de vestirte antes de tomar la mochila.',
        ],
        feedback: '¡Bien! Ya estás listo para el siguiente paso.',
        previous_action: 'Ponerte los calcetines',
      },
      {
        type: 'multiple_choice',
        question:
          'Después de ponerte los zapatos, ¿qué tomas antes de salir de casa?',
        answer: 'Tomar la mochila',
        options: [
          'Tomar la mochila',
          'Quitarte los zapatos',
          'Ponerte los calcetines',
        ],
        choice_feedback: [
          'Correcto: revisa que lleves tu mochila antes de salir.',
          'Aún no: deja puestos los zapatos para salir.',
          'Aún no: ya tienes puestos los calcetines y los zapatos.',
        ],
        feedback: '¡Listo! Terminaste la rutina.',
        previous_action: 'Ponerte los zapatos',
      },
    ],
  };
  const response = await generateActivity(
    req(routineInput),
    config,
    async (_url, init) => {
      if (typeof init?.body !== 'string') throw Error('Falta el cuerpo JSON.');
      const body = JSON.parse(init.body);
      assert.match(
        body.messages[0].content,
        /cada paso debe ser de opción múltiple/i,
      );
      assert.equal(
        JSON.parse(body.messages[1].content).sequence_constraints
          .each_step_builds_on_previous_correct_answer,
        true,
      );
      return ollamaResponse(routineActivity);
    },
  );
  assert.equal(response.status, 200);
  const valid = (await response.json()) as {
    activity: { activities: { answer: string | null }[] };
  };
  assert.equal(valid.activity.activities.length, 3);

  const reversed = structuredClone(routineActivity);
  reversed.activities[0].answer = 'Ponerte los zapatos';
  reversed.activities[0].options = [
    'Ponerte los zapatos',
    'Ponerte los calcetines',
    'Ponerte la mochila',
  ];
  reversed.activities[1].question =
    'Después de ponerte los zapatos, ¿qué haces ahora?';
  reversed.activities[1].answer = 'Ponerte los calcetines';
  reversed.activities[1].options = [
    'Ponerte los calcetines',
    'Ponerte los zapatos',
    'Tomar la mochila',
  ];
  reversed.activities[1].previous_action = 'Ponerte los zapatos';
  const rejected = await generateActivity(
    req(routineInput),
    config,
    async () => ollamaResponse(reversed),
  );
  assert.equal(rejected.status, 502);
  assert.match(
    JSON.stringify(await rejected.json()),
    /calcetines.*después.*zapatos/,
  );
});

void test('Crea retos interactivos del tema financiero sin insertar matemáticas', async () => {
  const financialInput = {
    ...input,
    profile: {
      ...input.profile,
      goal: 'Desarrollo de aprendizaje en finanzas',
    },
    adultGoal: 'Aprender a usar el dinero de manera inteligente',
    kind: 'Actividad educativa',
    source: 'Practicar compras y decisiones con un presupuesto pequeño.',
    history: [{ outcome: 'Necesitó apoyo' }],
  };
  const financeActivity = {
    ...structuredClone(activity),
    title: 'El mercado de las decisiones',
    objective: 'Practicar decisiones de compra y ahorro.',
    skill: 'Educación financiera',
    activities: [
      {
        type: 'interactive',
        question:
          'En el mercado del barrio tienes 10 monedas de juego. Una manzana cuesta 3 y una pera 4. Elige cómo comprar sin gastar todas tus monedas (Escribe el nombre del producto).',
        answer: null,
        options: [
          'Comprar una manzana y una pera por 7 monedas.',
          'Entregar las 10 monedas por una manzana.',
        ],
        choice_feedback: [
          'Te quedan 3 monedas para ahorrar o usar después. Ahora, ¿qué harías con ellas? (Escribe una respuesta).',
          'La manzana cuesta 3; pregunta cuánto cuesta antes de pagar.',
        ],
        feedback: 'Cada compra es una oportunidad para pensar.',
      },
      {
        type: 'interactive',
        question:
          'Después de comprar, te quedan 3 monedas. Decide qué hacer con ellas para una meta futura.',
        answer: null,
        options: ['Guardarlas en el frasco de ahorro.', 'Gastarlas todas ahora.'],
        choice_feedback: [
          'Guardar una parte te acerca a una meta que elegiste.',
          'Antes de gastar, piensa si prefieres reservar algo para después.',
        ],
        feedback: 'Puedes volver a elegir y comparar las opciones.',
      },
    ],
  };
  const response = await generateActivity(
    req(financialInput),
    config,
    async (_url, init) => {
      if (typeof init?.body !== 'string') throw Error('Falta el cuerpo JSON.');
      const body = JSON.parse(init.body);
      assert.match(body.messages[0].content, /NO pidió matemáticas/);
      assert.match(body.messages[0].content, /Usa type interactive en todos los pasos/i);
      assert.equal(body.format.properties.activities.items.properties.type.enum.includes('interactive'), true);
      assert.equal(
        JSON.parse(body.messages[1].content).generation_constraints.play_budget,
        '3 fichas ficticias',
      );
      assert.equal(
        JSON.parse(body.messages[1].content).generation_constraints.round_goals.length,
        3,
      );
      return ollamaResponse(financeActivity);
    },
  );
  assert.equal(response.status, 200);
  const result = (await response.json()) as {
    activity: {
      steps: string[];
      materials: string;
      activities: {
        type: string;
        answer: string | null;
        options: string[];
        choiceFeedback: string[];
      }[];
    };
  };
  assert.match(result.activity.steps[0], /mercado del barrio/);
  assert.match(result.activity.materials, /Tarjetas y lápices/);
  assert.equal(result.activity.activities[0].type, 'interactive');
  assert.equal(result.activity.activities[0].answer, null);
  assert.equal(result.activity.activities[0].choiceFeedback.length, 2);
  assert.doesNotMatch(result.activity.steps[0], /escribe/i);
  assert.doesNotMatch(result.activity.activities[0].choiceFeedback[0], /ahora|escribe/i);
  assert.doesNotMatch(result.activity.activities[0].choiceFeedback[0], /¿/);

  const irrelevantMath = structuredClone(financeActivity);
  irrelevantMath.activities[0].type = 'math';
  const rejected = await generateActivity(
    req(financialInput),
    config,
    async () => ollamaResponse(irrelevantMath),
  );
  assert.equal(rejected.status, 502);
  assert.match(
    JSON.stringify(await rejected.json()),
    /actividad financiera debe permitir/,
  );

  const unrelatedMathQuestion = {
    ...structuredClone(financeActivity),
    activities: [
      { ...activity.activities[0], question: '¿Cuánto es 2 + 3?' },
      financeActivity.activities[1],
    ],
  };
  const questionRejected = await generateActivity(
    req(financialInput),
    config,
    async () => ollamaResponse(unrelatedMathQuestion),
  );
  assert.equal(questionRejected.status, 502);
  assert.match(
    JSON.stringify(await questionRejected.json()),
    /actividad financiera debe permitir/,
  );
});

void test('La adaptación educativa refleja observaciones sin alterar historial', () => {
  const history = [{ outcome: 'Perdió interés' }];
  assert.equal(adaptation(history).minutes, 3);
  assert.equal(adaptation([{ outcome: 'Fue demasiado fácil' }]).steps, 4);
  assert.equal(adaptation([{ outcome: 'Fue demasiado difícil' }]).steps, 2);
  assert.equal(history.length, 1);
});
