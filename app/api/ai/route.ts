import { env } from 'cloudflare:workers';
import { configured, generateActivity } from '@/lib/ai';
function config(){return env as {OPENAI_API_KEY?:string;OPENAI_MODEL?:string}}
export async function GET(){return Response.json({configured:configured(config())},{headers:{'Cache-Control':'no-store'}})}
export async function POST(request:Request){return generateActivity(request,config())}
