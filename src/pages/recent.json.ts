import type { APIRoute } from "astro";
import { getPhotoPosts, popupTitle } from "../lib/photos";

// www 첫 화면 'Photo' 카드의 최근 사진 글 3개 (www 가 /recent/photo.json 으로 같은 파일을 읽는다)
export const GET: APIRoute = ({ site }) => {
  const base = site!.toString().replace(/\/$/, "");
  const items = getPhotoPosts()
    .filter((p) => p.photos.length > 0)
    .slice(0, 3)
    .map((p) => ({
      title: popupTitle(p),
      url: `${base}/p/${p.logNo}/`,
      image: new URL(p.photos[0].src, base + "/").toString(),
      date: p.date,
    }));
  return new Response(JSON.stringify({ items }), { headers: { "Content-Type": "application/json; charset=utf-8" } });
};
