// 블로그 런타임 데이터(/home/djo/data/blog)에서 '사진' 카테고리 글만 읽어 사진 목록을 만든다.
import fs from "node:fs";
import path from "node:path";
import yaml from "js-yaml";
import { imageSize } from "image-size";

export const DATA_DIR = path.resolve(process.env.PHOTO_DATA_DIR || "/home/djo/data/blog");
export const POSTS_DIR = path.join(DATA_DIR, "posts");
export const MEDIA_DIR = path.join(DATA_DIR, "media", "images");
export const CATEGORY_NAME = process.env.PHOTO_CATEGORY_NAME || "사진";
export const PAGE_SIZE = 24;
// 이모티콘·아이콘 같은 작은 이미지는 사진에서 뺀다
const MIN_SIDE = 200;

export interface Photo {
  src: string; // /images/<logNo>/<file>
  file: string; // <logNo>/<file>
  width: number;
  height: number;
}

export interface PhotoPost {
  logNo: string;
  title: string;
  date: string;
  tags: string[];
  texts: string[];
  naverUrl: string | null;
  blogUrl: string;
  photos: Photo[];
}

interface Category {
  categoryNo: string;
  parentCategoryNo: string;
  categoryName: string;
}

function categoryNos(): Set<string> {
  const nos = new Set<string>();
  try {
    const cats: Category[] = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "categories.json"), "utf-8"));
    const root = cats.filter((c) => c.categoryName === CATEGORY_NAME).map((c) => c.categoryNo);
    root.forEach((n) => nos.add(n));
    // 하위 카테고리도 포함
    cats.filter((c) => root.includes(c.parentCategoryNo)).forEach((c) => nos.add(c.categoryNo));
  } catch {
    /* categories.json 이 없으면 이름으로만 거른다 */
  }
  return nos;
}

function parse(file: string): { data: Record<string, any>; body: string } | null {
  const raw = fs.readFileSync(file, "utf-8");
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return null;
  let data: unknown;
  try {
    data = yaml.load(m[1]);
  } catch {
    return null; // 프론트매터가 깨진 글 하나 때문에 전체 빌드가 멈추지 않게 건너뛴다
  }
  if (!data || typeof data !== "object") return null;
  return { data: data as Record<string, any>, body: m[2] };
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", apos: "'", nbsp: " " };
function codePoint(cp: number, all: string): string {
  return Number.isInteger(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : all;
}
function decode(s: string): string {
  return s
    .replace(/&#(\d+);/g, (all, n) => codePoint(Number(n), all))
    .replace(/&#x([0-9a-f]+);/gi, (all, n) => codePoint(parseInt(n, 16), all))
    .replace(/&([a-z#0-9]+);/gi, (all, k) => ENTITIES[k.toLowerCase()] ?? all);
}

function extractTexts(body: string): string[] {
  const html = body
    .replace(/<div class="naver-fallback">[\s\S]*?<\/div>/g, "\n")
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|td|tr|li|h\d|figure|blockquote)>/gi, "\n")
    .replace(/<[^>]+>/g, "");
  const out: string[] = [];
  for (let line of decode(html).split(/\r?\n/)) {
    line = line
      .replace(/!\[[^\]]*\]\([^)]*\)/g, "") // 마크다운 이미지
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // 마크다운 링크 → 글자만
      .replace(/\*\*|__/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!line || /^-{3,}$/.test(line) || /^#+$/.test(line)) continue;
    if (out[out.length - 1] === line) continue;
    out.push(line);
  }
  return out.slice(0, 40);
}

function extractPhotos(logNo: string, body: string): Photo[] {
  const files: string[] = [];
  const re = new RegExp(`/images/(${logNo}/[^"'\\s)?#]+)`, "g");
  for (const m of body.matchAll(re)) {
    if (!files.includes(m[1])) files.push(m[1]);
  }
  // 본문에 경로가 없으면 이미지 폴더 순서대로
  if (files.length === 0) {
    const dir = path.join(MEDIA_DIR, logNo);
    if (fs.existsSync(dir)) {
      fs.readdirSync(dir)
        .filter((f) => /\.(jpe?g|png|gif|webp)$/i.test(f))
        .sort()
        .forEach((f) => files.push(`${logNo}/${f}`));
    }
  }
  const photos: Photo[] = [];
  for (const file of files) {
    const abs = path.resolve(MEDIA_DIR, file);
    if (!abs.startsWith(MEDIA_DIR + path.sep) || !fs.existsSync(abs)) continue;
    try {
      const dim = imageSize(fs.readFileSync(abs));
      // EXIF 방향 5~8 은 브라우저가 90° 돌려 보여주므로 가로·세로를 바꾼다
      const rotated = (dim.orientation ?? 1) >= 5;
      const width = rotated ? dim.height : dim.width;
      const height = rotated ? dim.width : dim.height;
      if (!width || !height || Math.min(width, height) < MIN_SIDE) continue;
      photos.push({ src: `/images/${file}`, file, width, height });
    } catch {
      /* 깨진 이미지는 건너뛴다 */
    }
  }
  return photos;
}

// 따옴표 없는 날짜는 js-yaml 이 Date 로 읽으므로 문자열로 되돌린다
function toIsoDate(v: unknown): string {
  if (v instanceof Date) return isNaN(v.getTime()) ? "" : v.toISOString();
  return v == null ? "" : String(v);
}

let cache: PhotoPost[] | null = null;

export function getPhotoPosts(): PhotoPost[] {
  if (cache) return cache;
  const nos = categoryNos();
  const posts: PhotoPost[] = [];
  if (!fs.existsSync(POSTS_DIR)) {
    throw new Error(`글 폴더가 없습니다: ${POSTS_DIR} (PHOTO_DATA_DIR 확인)`);
  }
  for (const name of fs.readdirSync(POSTS_DIR)) {
    if (!name.endsWith(".md")) continue;
    const parsed = parse(path.join(POSTS_DIR, name));
    if (!parsed) continue;
    const { data, body } = parsed;
    const catNo = String(data.categoryNo ?? "");
    if (!(nos.has(catNo) || data.categoryName === CATEGORY_NAME)) continue;
    const logNo = String(data.logNo ?? name.replace(/\.md$/, ""));
    if (!/^[A-Za-z0-9_-]+$/.test(logNo)) continue;
    const photos = extractPhotos(logNo, body);
    if (photos.length === 0) continue;
    posts.push({
      logNo,
      title: String(data.title ?? "").trim() || "(제목 없음)",
      date: toIsoDate(data.date),
      tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
      texts: extractTexts(body),
      naverUrl: data.naverUrl ? String(data.naverUrl) : null,
      blogUrl: `https://blog.jochanyang.com/posts/${logNo}/`,
      photos,
    });
  }
  posts.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  cache = posts;
  return posts;
}

export function pageCount(): number {
  return Math.max(1, Math.ceil(getPhotoPosts().length / PAGE_SIZE));
}

export function getPage(page: number): PhotoPost[] {
  return getPhotoPosts().slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
}

export function formatDate(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[1]}.${m[2]}.${m[3]}` : iso;
}
