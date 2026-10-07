import fs from 'node:fs/promises';
import path from 'node:path';
import ts from 'typescript';
import {spawnSync} from 'node:child_process';
for(const file of ['lib/soulink.ts','lib/ai.ts','tests/ai.test.ts']){
 const source=await fs.readFile(file,'utf8');
 const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText.replace(/from '(\.\.?\/[^']+)'/g,"from '$1.mjs'");
 const dest='.test-build/'+file.replace(/\.ts$/,'.mjs');
 await fs.mkdir(path.dirname(dest),{recursive:true});await fs.writeFile(dest,compiled);
}
const result=spawnSync(process.execPath,['--test','.test-build/tests/ai.test.mjs','tests/offline.test.mjs','tests/id.test.mjs'],{stdio:'inherit'});process.exit(result.status??1);
