import type { APIRoute } from 'astro';
import { renderLlmsTxt } from '../lib/markdown';

export const GET: APIRoute = () =>
  new Response(renderLlmsTxt(), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
