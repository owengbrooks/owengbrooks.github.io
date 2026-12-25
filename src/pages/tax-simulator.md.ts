import type { APIRoute } from 'astro';
import { renderTaxMarkdown } from '../lib/markdown';

export const GET: APIRoute = () =>
  new Response(renderTaxMarkdown(), {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
