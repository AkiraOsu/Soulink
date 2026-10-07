import { env } from 'cloudflare:workers';
import { configured, generateActivity, type Config } from '@/lib/ai';
function config() {
  return env as Config;
}
export async function GET() {
  return Response.json(
    { configured: configured(config()), provider: 'DeepSeek' },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
export async function POST(request: Request) {
  return generateActivity(request, config());
}
