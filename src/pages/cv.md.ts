import type { APIRoute } from 'astro';
import { renderCvMarkdown } from '../lib/markdown';

export const GET: APIRoute = () =>
  new Response(renderCvMarkdown(), {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
