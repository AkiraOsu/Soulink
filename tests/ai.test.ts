import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateActivity,configured} from '../lib/ai';
import {adaptation} from '../lib/soulink';
const config={OPENAI_API_KEY:'test-only-not-a-real-key',OPENAI_MODEL:'test-model'};
const input={profile:{name:'NAME_MUST_NOT_LEAVE_SERVER',age:6,goal:'Contar',interests:'Estrellas',skills:'Colores',preferences:'Visual',support:'Frecuente'},kind:'Actividad educativa',source:'',history:[{outcome:'Necesitó apoyo'}]};
const req=(body:unknown=input,origin='https://soulink.test')=>new Request('https://soulink.test/api/ai',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify(body)});
test('Sin configuración no llama al proveedor',async()=>{let called=false;const r=await generateActivity(req(),{},async()=>{called=true;return new Response()});assert.equal(r.status,503);assert.equal(called,false);assert.equal(configured({OPENAI_API_KEY:'a'}),false)});
test('Rechaza origen diferente e información inválida',async()=>{assert.equal((await generateActivity(req(input,'https://other.test'),config)).status,403);assert.equal((await generateActivity(req({...input,profile:{...input.profile,age:0}}),config)).status,400);assert.equal((await generateActivity(req({...input,source:'x'.repeat(17000)}),config)).status,413)});
test('Envía preferencias e historial, omite alias y pide salida estructurada',async()=>{const activity={title:'Contemos estrellas',description:'Tocar y contar',minutes:4,steps:['Mira dos estrellas','Cuenta con ayuda'],materials:'Papel',adaptation:'Dos pasos y pausa'};const mock:typeof fetch=async(_url,init)=>{const body=JSON.parse(String(init?.body));assert.equal(body.store,false);assert.equal(body.text.format.type,'json_schema');assert.equal(body.input.includes('NAME_MUST_NOT_LEAVE_SERVER'),false);const c=JSON.parse(body.input);assert.equal(c.adaptation.steps,2);assert.equal(c.profile.interests,'Estrellas');return Response.json({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify(activity)}]}]})};const r=await generateActivity(req(),config,mock);assert.equal(r.status,200);assert.deepEqual((await r.json() as {activity:unknown}).activity,activity)});
test('Gestiona límites, rechazos y respuestas inválidas',async()=>{assert.equal((await generateActivity(req(),config,async()=>new Response('',{status:429}))).status,502);assert.equal((await generateActivity(req(),config,async()=>Response.json({status:'completed',output:[{content:[{type:'refusal'}]}]}))).status,422);assert.equal((await generateActivity(req(),config,async()=>Response.json({status:'completed',output:[{content:[{type:'output_text',text:'{}'}]}]}))).status,502)});
test('La adaptación responde a observaciones sin alterar el historial',()=>{const h=[{outcome:'Perdió interés'}];assert.equal(adaptation(h).minutes,3);assert.equal(adaptation([{outcome:'Fue demasiado fácil'}]).steps,4);assert.equal(adaptation([{outcome:'Fue demasiado difícil'}]).steps,2);assert.equal(h.length,1)});
test('Distingue facturación de un límite temporal sin filtrar errores del proveedor',async()=>{
 const cases=[
  {status:401,upstream:'invalid_api_key',expected:'invalid_api_key',message:'rechazó la clave'},
  {status:404,upstream:'model_not_found',expected:'model_not_found',message:'modelo configurado'},
  {status:429,upstream:'insufficient_quota',expected:'insufficient_quota',message:'saldo y la facturación'},
  {status:429,upstream:'project_spend_limit_exceeded',expected:'project_spend_limit_exceeded',message:'límite de gasto'},
  {status:429,upstream:'organization_usage_limit_exceeded',expected:'organization_usage_limit_exceeded',message:'límite de uso'},
  {status:429,upstream:'rate_limit_exceeded',expected:'rate_limit_exceeded',message:'límite temporal'},
  {status:403,upstream:'permission_denied',expected:'permission_denied',message:'permiso'},
  {status:400,upstream:'unsupported_parameter',expected:'invalid_provider_request',message:'parámetros'},
  {status:500,upstream:'arbitrary-secret-code',expected:'provider_unavailable',message:'temporalmente'}
 ];
 for(const c of cases){const r=await generateActivity(req(),config,async()=>Response.json({error:{code:c.upstream,message:'Incorrect API key provided: sk-DO-NOT-EXPOSE',type:'insufficient_quota'}},{status:c.status}));const body=await r.json() as {code:string;error:string};assert.equal(r.status,502);assert.equal(body.code,c.expected);assert.ok(body.error.includes(c.message));assert.equal(JSON.stringify(body).includes('sk-DO-NOT-EXPOSE'),false);assert.equal(JSON.stringify(body).includes('arbitrary-secret-code'),false);}
});
test('Un error sin JSON no oculta el estado de autenticación',async()=>{const r=await generateActivity(req(),config,async()=>new Response('upstream proxy body',{status:401}));assert.equal((await r.json() as {code:string}).code,'invalid_api_key')});
