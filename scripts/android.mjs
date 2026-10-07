import {networkInterfaces} from 'node:os';
import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import qrcode from './vendor/qrcode.cjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
process.chdir(root);
const addresses=Object.values(networkInterfaces()).flat().filter(a=>a&&a.family==='IPv4'&&!a.internal&&/^(192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(a.address));
const host=process.env.SOULINK_HOST||addresses[0]?.address;
if(!host||!addresses.some(a=>a.address===host))throw Error('Conecta la computadora a tu red local. SOULINK_HOST debe ser una IPv4 de esta computadora.');
const url='http://'+host+':3000/';
async function running(){try{const r=await fetch(url,{signal:AbortSignal.timeout(2500)});return r.ok&&/<title>Soulink/i.test(await r.text());}catch{return false;}}
let child;
if(!await running()){
 if(process.argv.includes('--qr-only'))throw Error('Primero inicia SOULINK. No se genera un QR para un servidor apagado.');
 child=spawn(process.execPath,['node_modules/vinext/dist/cli.js','dev','--hostname','0.0.0.0','--port','3000'],{cwd:root,stdio:'inherit',windowsHide:true});
 child.on('error',error=>{console.error(error.message);process.exitCode=1;});
 let ready=false;
 for(let i=0;i<60;i++){if(child.exitCode!==null)break;if(await running()){ready=true;break;}await new Promise(resolve=>setTimeout(resolve,1000));}
 if(!ready){child.kill();throw Error('SOULINK no arranco en el puerto 3000. Revisa los mensajes de la terminal.');}
}
const qr=qrcode(0,'M');qr.addData(url);qr.make();
const svg=qr.createSvgTag({cellSize:8,margin:32,scalable:true});
await mkdir('outputs',{recursive:true});
await writeFile('outputs/SOULINK-Android.svg',svg);
await writeFile('outputs/SOULINK-Android.gif',Buffer.from(qr.createDataURL(8,32).split(',')[1],'base64'));
await writeFile('outputs/SOULINK-Android.url.txt',url+'\n');
const html='<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SOULINK en Android</title><style>body{font:18px system-ui;background:#f8faf9;color:#263d35;margin:0;padding:24px;text-align:center}main{max-width:460px;margin:auto}svg{width:320px;max-width:100%;height:auto;background:white}a{color:#29725b;overflow-wrap:anywhere}p{line-height:1.6}</style><main><h1>SOULINK en Android</h1>'+svg+'<p><a href="'+url+'">'+url+'</a></p><p>Escanea con la camara del telefono y abre en Chrome.</p><p>Conecta el telefono al mismo router que esta computadora y manten SOULINK abierto.</p><p>Este acceso local no requiere Expo Go.</p></main></html>';
await writeFile('outputs/SOULINK-Android.html',html);
console.log('\nSOULINK listo: '+url+'\nQR: '+path.join(root,'outputs','SOULINK-Android.html'));
if(process.argv.includes('--open')&&process.platform==='win32')spawn('explorer.exe',[path.join(root,'outputs','SOULINK-Android.html')],{detached:true,stdio:'ignore'}).unref();
if(child){process.on('SIGINT',()=>{child.kill();process.exit();});process.on('SIGTERM',()=>{child.kill();process.exit();});child.on('exit',code=>{process.exitCode=code??1;});}
