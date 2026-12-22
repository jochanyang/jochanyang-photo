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
          const target = safeTarget(decodeURIComponent((req.url || "").split("?")[0]));
          if (target && fs.existsSync(target) && fs.statSync(target).isFile()) {
            res.setHeader("Content-Type", MIME[path.extname(target).toLowerCase()] || "application/octet-stream");
            fs.createReadStream(target).pipe(res);
            return;
          }
          next();
        });
      },
      // 사진은 복사하지 않는다. 배포 스크립트가 블로그 배포본에 모두 있는지 확인할 수 있게 목록만 남긴다.
      "astro:build:done": async ({ logger }) => {
        const { getPhotoPosts } = await import("./src/lib/photos.ts");
        const files = getPhotoPosts().flatMap((post) => post.photos.map((p) => p.file));
        fs.writeFileSync(".photo-images.txt", files.join("\n") + "\n");
        logger.info(`사용 사진 ${files.length}장 (복사 안 함, /images/ 는 블로그 이미지를 그대로 사용)`);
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
