import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateActivity, configured } from '../lib/ai';
import { adaptation } from '../lib/soulink';
const config = {
  DEEPSEEK_API_KEY: 'test-only-not-a-real-key',
  DEEPSEEK_MODEL: 'deepseek-flash',
};
const input = {
  profile: {
    name: 'NAME_MUST_NOT_LEAVE_SERVER',
    age: 6,
    goal: 'Contar',
    interests: 'Estrellas',
    skills: 'Colores',
    preferences: 'Visual',
    support: 'Frecuente',
  },
  kind: 'Actividad educativa',
  source: '',
  history: [
    {
      outcome: 'Necesitó apoyo',
      privateNote: 'PRIVATE_NOTE_MUST_NOT_LEAVE_SERVER',
    },
  ],
};
const activity = {
  title: 'Contemos estrellas',
  description: 'Tocar y contar',
  minutes: 4,
  steps: ['Mira dos estrellas', 'Cuenta con ayuda'],
  materials: 'Papel',
  adaptation: 'Dos pasos y pausa',
};
const req = (body: unknown = input, origin = 'https://soulink.test') =>
  new Request('https://soulink.test/api/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin },
    body: JSON.stringify(body),
  });
const completion = (value: unknown = activity, reason = 'stop') =>
  Response.json({
    choices: [
      { finish_reason: reason, message: { content: JSON.stringify(value) } },
    ],
  });
test('Sin clave no llama a DeepSeek', async () => {
  let called = false;
  const r = await generateActivity(req(), {}, async () => {
    called = true;
    return new Response();
  });
  assert.equal(r.status, 503);
  assert.equal(called, false);
  assert.equal(configured({ DEEPSEEK_API_KEY: ' ' }), false);
  assert.equal(configured({ DEEPSEEK_API_KEY: 'test' }), true);
});
test('Rechaza origen distinto, edades inválidas y cuerpos demasiado grandes', async () => {
  let calls = 0;
  const mock: typeof fetch = async () => {
    calls++;
    return completion();
  };
  assert.equal(
    (await generateActivity(req(input, 'https://other.test'), config, mock))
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
test('Usa el contrato de DeepSeek, JSON y solo el contexto educativo autorizado', async () => {
  let called = false;
  const mock: typeof fetch = async (url, init) => {
    called = true;
    assert.equal(url, 'https://api.deepseek.com/chat/completions');
    assert.equal(
      new Headers(init?.headers).get('Authorization'),
      'Bearer ' + config.DEEPSEEK_API_KEY,
    );
    const body = JSON.parse(String(init?.body));
    assert.equal(body.model, 'deepseek-flash');
    assert.deepEqual(body.response_format, { type: 'json_object' });
    assert.equal(body.thinking.type, 'disabled');
    assert.equal(body.stream, false);
    assert.equal(body.max_tokens, 1800);
    assert.equal(body.messages[0].role, 'system');
    assert.match(body.messages[0].content, /JSON/);
    assert.match(body.messages[0].content, /No uses emojis/);
    assert.equal(body.messages[1].role, 'user');
    assert.equal(
      JSON.stringify(body).includes('NAME_MUST_NOT_LEAVE_SERVER'),
      false,
    );
    assert.equal(
      JSON.stringify(body).includes('PRIVATE_NOTE_MUST_NOT_LEAVE_SERVER'),
      false,
    );
    const c = JSON.parse(body.messages[1].content);
    assert.equal(c.adaptation.steps, 2);
    assert.equal(c.profile.interests, 'Estrellas');
    return completion();
  };
  const r = await generateActivity(req(), config, mock);
  assert.equal(r.status, 200);
  assert.equal(called, true);
  assert.deepEqual(
    ((await r.json()) as { activity: unknown }).activity,
    activity,
  );
});
test('Gestiona truncamiento, rechazo, contenido vacío y JSON inválido', async () => {
  assert.equal(
    (
      await generateActivity(req(), config, async () =>
        completion(activity, 'length'),
      )
    ).status,
    502,
  );
  assert.equal(
    (
      await generateActivity(req(), config, async () =>
        completion(activity, 'content_filter'),
      )
    ).status,
    422,
  );
  assert.equal(
    (
      await generateActivity(req(), config, async () =>
        Response.json({
          choices: [{ finish_reason: 'stop', message: { content: '' } }],
        }),
      )
    ).status,
    422,
  );
  assert.equal(
    (await generateActivity(req(), config, async () => completion({}))).status,
    502,
  );
  assert.equal(
    (
      await generateActivity(req(), config, async () =>
        Response.json({
          choices: [
            { finish_reason: 'stop', message: { content: 'invalid json' } },
          ],
        }),
      )
    ).status,
    502,
  );
});
test('Descarta campos adicionales y valida pasos del resultado', async () => {
  const r = await generateActivity(req(), config, async () =>
    completion({ ...activity, unexpected: 'not-returned' }),
  );
  assert.deepEqual(
    ((await r.json()) as { activity: unknown }).activity,
    activity,
  );
  assert.equal(
    (
      await generateActivity(req(), config, async () =>
        completion({ ...activity, steps: ['one'] }),
      )
    ).status,
    502,
  );
});
test('Distingue saldo, autenticación y saturación sin filtrar el cuerpo del proveedor', async () => {
  for (const [status, code] of [
    [401, 'invalid_api_key'],
    [402, 'insufficient_quota'],
    [403, 'permission_denied'],
    [404, 'model_not_found'],
    [429, 'rate_limit_exceeded'],
    [422, 'invalid_provider_request'],
    [500, 'provider_unavailable'],
    [503, 'provider_unavailable'],
  ] as const) {
    const r = await generateActivity(req(), config, async () =>
      Response.json(
        { error: { message: 'private-key-fragment-DO-NOT-EXPOSE' } },
        { status },
      ),
    );
    assert.equal(r.status, 502);
    const body = (await r.json()) as { code: string };
    assert.equal(body.code, code);
    assert.equal(JSON.stringify(body).includes('DO-NOT-EXPOSE'), false);
  }
});
test('Timeouts y fallos de red conservan un error seguro', async () => {
  const r = await generateActivity(req(), config, async () => {
    throw Error('private-key-fragment');
  });
  assert.equal(r.status, 502);
  assert.equal(
    JSON.stringify(await r.json()).includes('private-key-fragment'),
    false,
  );
});
test('La adaptación responde a observaciones sin alterar el historial', () => {
  const h = [{ outcome: 'Perdió interés' }];
  assert.equal(adaptation(h).minutes, 3);
  assert.equal(adaptation([{ outcome: 'Fue demasiado fácil' }]).steps, 4);
  assert.equal(adaptation([{ outcome: 'Fue demasiado difícil' }]).steps, 2);
  assert.equal(h.length, 1);
});
