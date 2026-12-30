import type { APIRoute } from "astro";
import { getPhotoPosts, popupTitle, popupText } from "../lib/photos";

// RSS 피드: 최근 사진 글 50개 (blog.jochanyang.com/rss.xml 과 같은 형식, 첫 사진을 본문에 넣는다)
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

const SITE_TITLE = "개발자 조찬양 💻 | 사진";

export const GET: APIRoute = ({ site }) => {
  const base = site!.toString().replace(/\/$/, "");
  const posts = getPhotoPosts().slice(0, 50);
  const items = posts.map((p) => {
    const link = `${base}/p/${p.logNo}/`;
    const t = Date.parse(p.date);
    const text = popupText(p) || p.title;
    const first = p.photos[0];
    const html =
      (first ? `<p><img src="${esc(new URL(first.src, base + "/").toString())}" alt="${esc(p.title)}" /></p>` : "") +
      `<p>${esc(text).replace(/\n/g, "<br />")}</p>` +
      (p.photos.length > 1 ? `<p>사진 ${p.photos.length}장</p>` : "");
    return (
      `    <item><title>${esc(popupTitle(p))}</title><link>${link}</link><guid isPermaLink="true">${link}</guid>` +
      (Number.isNaN(t) ? "" : `<pubDate>${new Date(t).toUTCString()}</pubDate>`) +
      `<description>${esc(html)}</description></item>`
    );
  });
  const body =
    `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0">\n  <channel>\n` +
    `    <title>${esc(SITE_TITLE)}</title>\n    <description>개발자 조찬양의 사진 기록</description>\n` +
    `    <link>${base}/</link>\n    <language>ko-KR</language>\n` +
    items.join("\n") +
    `\n  </channel>\n</rss>\n`;
  return new Response(body, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
};
