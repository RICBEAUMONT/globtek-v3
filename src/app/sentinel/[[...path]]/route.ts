import { NextRequest } from 'next/server';
import { handleSentinel } from '@/lib/sentinelHub';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type Context = { params: Promise<{ path?: string[] }> };

async function handle(request: NextRequest, context: Context) {
  const { path } = await context.params;
  return handleSentinel(request, path);
}

export const GET = handle;
export const POST = handle;
export const HEAD = handle;
