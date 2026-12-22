import { defineConfig } from "astro/config";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DATA_DIR = path.resolve(process.env.PHOTO_DATA_DIR || "/home/djo/data/blog");
const MEDIA_DIR = path.join(DATA_DIR, "media", "images");
const MIME = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".gif": "image/gif", ".webp": "image/webp" };

function safeTarget(rel) {
  const target = path.resolve(MEDIA_DIR, "." + rel);
  return target.startsWith(MEDIA_DIR + path.sep) ? target : null;
}

// 사진·글은 블로그 런타임 데이터(/home/djo/data/blog)를 같이 쓰고 따로 보관하지 않는다.
// - 개발 서버: /images/* 를 블로그 미디어 폴더에서 바로 응답
// - 운영: nginx 가 /images/ 를 블로그 배포본(html/blog/images)으로 alias
function photoMedia() {
  return {
    name: "photo-media",
    hooks: {
      "astro:server:setup": ({ server }) => {
        server.middlewares.use("/images", (req, res, next) => {
          let target = null;
          try {
            target = safeTarget(decodeURIComponent((req.url || "").split("?")[0]));
          } catch {
            target = null; // 잘못된 퍼센트 인코딩
          }
          if (target && fs.existsSync(target) && fs.statSync(target).isFile()) {
            res.setHeader("Content-Type", MIME[path.extname(target).toLowerCase()] || "application/octet-stream");
            fs.createReadStream(target)
              .on("error", () => {
                res.statusCode = 500;
                res.end();
              })
              .pipe(res);
            return;
          }
          next();
        });
      },
    },
  };
}

export default defineConfig({
  site: "https://photo.jochanyang.com",
  output: "static",
  trailingSlash: "always",
  integrations: [photoMedia()],
});
