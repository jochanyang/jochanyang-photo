import type { APIRoute } from "astro";
import { getPhotoPosts } from "../lib/photos";

// 이미지 사이트맵: 글 페이지마다 사진 주소·제목을 함께 적어 이미지 검색에 잡히게 한다
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

export const GET: APIRoute = ({ site }) => {
  const base = site!.toString().replace(/\/$/, "");
  const posts = getPhotoPosts();
  const day = (iso: string) => (/^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10) : "");
  const latest = posts.map((p) => day(p.date)).filter(Boolean).sort().pop();
  const entries = [
    `  <url><loc>${base}/</loc>${latest ? `<lastmod>${latest}</lastmod>` : ""}</url>`,
    `  <url><loc>${base}/archive/</loc>${latest ? `<lastmod>${latest}</lastmod>` : ""}</url>`,
    `  <url><loc>${base}/tags/</loc></url>`,
    ...posts.map((p) => {
      const lm = day(p.date);
      const imgs = p.photos
        .map((ph) => `<image:image><image:loc>${esc(new URL(ph.src, base + "/").toString())}</image:loc><image:title>${esc(p.title)}</image:title></image:image>`)
        .join("");
      return `  <url><loc>${base}/p/${p.logNo}/</loc>${lm ? `<lastmod>${lm}</lastmod>` : ""}${imgs}</url>`;
    }),
  ];
  const body =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n` +
    entries.join("\n") +
    `\n</urlset>\n`;
  return new Response(body, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
};
