import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {webcrypto} from 'node:crypto';
import ts from 'typescript';
const source=ts.transpileModule(await readFile(new URL('../lib/id.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
test('Android HTTP: IDs work without randomUUID and do not collide',()=>{
  const context={exports:{},crypto:{getRandomValues:array=>webcrypto.getRandomValues(array)}};
  runInNewContext(source,context);
  const ids=Array.from({length:1000},()=>context.exports.createId());
  assert.equal(new Set(ids).size,1000);
  for(const id of ids)assert.match(id,/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});
test('HTTPS keeps the native UUID implementation',()=>{
 const context={exports:{},crypto:{randomUUID:()=> 'native-id'}};
 runInNewContext(source,context);assert.equal(context.exports.createId(),'native-id');
});
