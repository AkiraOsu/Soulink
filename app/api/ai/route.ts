import { env } from 'cloudflare:workers';
import {
  configured,
  generateActivity,
  ollamaStatus,
  type Config,
} from '@/lib/ai';
function config() {
  return env as Config;
}
export async function GET() {
  const settings = config();
  const status = await ollamaStatus(settings);
  return Response.json(
    {
      configured: configured(settings),
      provider: 'Ollama',
      model: settings.OLLAMA_MODEL?.trim() || 'qwen3:4b',
      ...status,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
export async function POST(request: Request) {
  return generateActivity(request, config());
}
