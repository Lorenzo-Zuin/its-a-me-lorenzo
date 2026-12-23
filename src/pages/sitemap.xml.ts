import type { APIRoute } from 'astro';
import { INDIRIZZI, LINGUE } from '@/testi/lingua';

/** Le due pagine del sito, ognuna con l'indirizzo dell'altra lingua. */
export const GET: APIRoute = ({ site }) => {
  const a = (l: keyof typeof INDIRIZZI) => new URL(INDIRIZZI[l], site).href;
  const altre = LINGUE.map((x) => `<xhtml:link rel="alternate" hreflang="${x.id}" href="${a(x.id)}"/>`).join('') + `<xhtml:link rel="alternate" hreflang="x-default" href="${a('en')}"/>`;
  const pagine = LINGUE.map((x) => `<url><loc>${a(x.id)}</loc>${altre}</url>`).join('');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${pagine}</urlset>`, { headers: { 'content-type': 'application/xml' } });
};
