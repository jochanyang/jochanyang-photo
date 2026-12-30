// 블로그 런타임 데이터(PHOTO_DATA_DIR, 기본 ./blog-data)에서 '사진'·'인스타그램' 카테고리 글만 읽어 사진 목록을 만든다.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import yaml from "js-yaml";
import { imageSize } from "image-size";

export const DATA_DIR = path.resolve(process.env.PHOTO_DATA_DIR || "blog-data");
export const POSTS_DIR = path.join(DATA_DIR, "posts");
export const MEDIA_DIR = path.join(DATA_DIR, "media", "images");
// 쉼표로 여러 개. '인스타그램'은 블로그의 인스타그램 동기화(sync-instagram.mjs)가 만드는 카테고리다.
export const CATEGORY_NAMES = (process.env.PHOTO_CATEGORY_NAME || "사진,인스타그램")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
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
  /** 글 파일의 제목 (관리 콘솔에서 제목을 바꿨으면 title 과 다르다) */
  sourceTitle: string;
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

/** nos: 사진 사이트에 나올 카테고리 번호, all: 네이버에 있는 전체 카테고리 번호 */
function categoryNos(): { nos: Set<string>; all: Set<string> } {
  const nos = new Set<string>();
  const all = new Set<string>();
  try {
    const cats: Category[] = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "categories.json"), "utf-8"));
    cats.forEach((c) => all.add(c.categoryNo));
    const root = cats.filter((c) => CATEGORY_NAMES.includes(c.categoryName)).map((c) => c.categoryNo);
    root.forEach((n) => nos.add(n));
    // 하위 카테고리도 포함
    cats.filter((c) => root.includes(c.parentCategoryNo)).forEach((c) => nos.add(c.categoryNo));
  } catch {
    /* categories.json 이 없으면 이름으로만 거른다 */
  }
  return { nos, all };
}

/**
 * 숨김 목록 (블로그 데이터 data/hidden.json, 관리 도구가 쓴다)
 *   posts: 블로그·사진 사이트 모두에서 뺄 글, photoPosts: 사진 사이트에서만 뺄 글, photos: 뺄 사진 "<logNo>/<파일>"
 *   categories: 글별로 지정한 카테고리 "<logNo>=<categoryNo>" (글 파일의 카테고리보다 우선)
 *   photoInclude: 카테고리와 관계없이 사진 사이트에 넣을 글 (photoPosts·posts 빼기가 우선)
 *   titles: 글별로 바꾼 제목 "<logNo>=<제목>" (글 파일의 제목보다 우선, 제목에 = 가 있을 수 있어 첫 = 에서만 나눈다)
 */
interface Hidden {
  posts: Set<string>;
  photoPosts: Set<string>;
  photoInclude: Set<string>;
  photos: Set<string>;
  categories: Map<string, string>;
  titles: Map<string, string>;
}

/** "<키>=<값>" 목록 → Map. 값에 = 가 있어도 첫 = 에서만 나눈다 */
function pairs(items: Set<string>): Map<string, string> {
  const out = new Map<string, string>();
  for (const s of items) {
    const i = s.indexOf("=");
    if (i > 0) out.set(s.slice(0, i), s.slice(i + 1));
  }
  return out;
}

function readHidden(): Hidden {
  const empty = {
    posts: new Set<string>(),
    photoPosts: new Set<string>(),
    photoInclude: new Set<string>(),
    photos: new Set<string>(),
    categories: new Map<string, string>(),
    titles: new Map<string, string>(),
  };
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "data", "hidden.json"), "utf-8"));
    const set = (v: unknown) => new Set<string>(Array.isArray(v) ? v.map(String) : []);
    return {
      posts: set(raw?.posts),
      photoPosts: set(raw?.photoPosts),
      photoInclude: set(raw?.photoInclude),
      photos: set(raw?.photos),
      categories: pairs(set(raw?.categories)),
      titles: pairs(set(raw?.titles)),
    };
  } catch {
    return empty;
  }
}

function parse(file: string): { data: Record<string, any>; body: string } | null {
  const raw = fs.readFileSync(file, "utf-8");
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return null;
  const data = yaml.load(m[1]);
  if (!data || typeof data !== "object") return null;
  return { data: data as Record<string, any>, body: m[2] };
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", apos: "'", nbsp: " " };
function decode(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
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

function extractPhotos(logNo: string, body: string, hiddenPhotos: Set<string> = new Set()): Photo[] {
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
    if (hiddenPhotos.has(file)) continue;
    const abs = path.resolve(MEDIA_DIR, file);
    if (!abs.startsWith(MEDIA_DIR + path.sep) || !fs.existsSync(abs)) continue;
    try {
      const { width, height } = imageSize(fs.readFileSync(abs));
      if (!width || !height || Math.min(width, height) < MIN_SIDE) continue;
      photos.push({ src: `/images/${file}`, file, width, height });
    } catch {
      /* 깨진 이미지는 건너뛴다 */
    }
  }
  return photos;
}

let cache: PhotoPost[] | null = null;

export function getPhotoPosts(): PhotoPost[] {
  if (cache) return cache;
  const { nos, all } = categoryNos();
  const hidden = readHidden();
  const posts: PhotoPost[] = [];
  if (!fs.existsSync(POSTS_DIR)) {
    throw new Error(`글 폴더가 없습니다: ${POSTS_DIR} (PHOTO_DATA_DIR 확인)`);
  }
  for (const name of fs.readdirSync(POSTS_DIR)) {
    if (!name.endsWith(".md")) continue;
    const parsed = parse(path.join(POSTS_DIR, name));
    if (!parsed) continue;
    const { data, body } = parsed;
    const logNo = String(data.logNo ?? name.replace(/\.md$/, ""));
    const override = hidden.categories.get(logNo) ?? "";
    const inCategory = all.has(override)
      ? nos.has(override)
      : nos.has(String(data.categoryNo ?? "")) || CATEGORY_NAMES.includes(String(data.categoryName ?? ""));
    const wanted = inCategory || hidden.photoInclude.has(logNo);
    if (!wanted) continue;
    if (!/^[A-Za-z0-9_-]+$/.test(logNo)) continue;
    if (hidden.posts.has(logNo) || hidden.photoPosts.has(logNo)) continue;
    const photos = extractPhotos(logNo, body, hidden.photos);
    if (photos.length === 0) continue;
    const sourceTitle = String(data.title ?? "").trim();
    posts.push({
      logNo,
      title: hidden.titles.get(logNo)?.trim() || sourceTitle || "(제목 없음)",
      sourceTitle,
      date: String(data.date ?? ""),
      tags: Array.isArray(data.tags) ? data.tags.map((t: unknown) => String(t).trim()).filter(Boolean) : [],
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

/** 해시태그만 있어 제목이 "인스타그램 날짜"로 만들어진 글인지 */
function isTagOnlyInstagram(post: PhotoPost): boolean {
  return /^ig-/.test(post.logNo) && /^인스타그램 \d{4}\.\d{2}\.\d{2}$/.test(post.title) && post.tags.length > 0;
}

/** 팝업 제목: 해시태그만 있는 인스타그램 글은 "인스타그램 날짜" 대신 해시태그를 쓴다 */
export function popupTitle(post: PhotoPost): string {
  return isTagOnlyInstagram(post) ? post.tags.map((t) => `#${t}`).join(" ") : post.title;
}

/**
 * 팝업 제목 밑에 보여줄 본문: 인스타그램(ig-)·페이스북(fb-)에서 온 글만.
 * 제목은 본문 첫 문장에서 만들어지므로 (글 파일의) 제목과 같은 글자는 빼고, 그 줄의 해시태그는 남긴다.
 * 해시태그를 제목으로 쓴 글은 본문을 비운다.
 */
export function popupText(post: PhotoPost): string {
  if (!/^(ig|fb)-/.test(post.logNo) || isTagOnlyInstagram(post)) return "";
  const TAG = /#[\p{L}\p{N}_]+/gu;
  let titleSeen = false;
  return post.texts
    .map((line) => {
      if (titleSeen || line.replace(TAG, "").replace(/\s+/g, " ").trim() !== post.sourceTitle) return line;
      titleSeen = true;
      return (line.match(TAG) ?? []).join(" ");
    })
    .filter(Boolean)
    .join("\n");
}

export function formatDate(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[1]}.${m[2]}.${m[3]}` : iso;
}

/** 연도 (날짜가 없으면 "기타") — 블로그 getYear 와 같다 */
export function getYear(iso: string): string {
  const m = iso.match(/^(\d{4})/);
  return m ? m[1] : "기타";
}

/** 태그 주소: 블로그(tagToSlug)와 같은 규칙이라 같은 태그는 두 사이트에서 같은 주소 조각을 쓴다 */
export function tagToSlug(tag: string): string {
  const normalized = tag.trim().toLowerCase();
  const safe = normalized
    .replace(/[\s/\\?%*:|"<>#&+=.~]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  const hash = crypto.createHash("sha1").update(normalized).digest("hex").slice(0, 8);
  return safe ? `${safe}-${hash}` : `tag-${hash}`;
}

export interface TagBucket {
  tag: string;
  slug: string;
  posts: PhotoPost[];
}

/** 태그 페이지 검색 노출 기준: 글이 이만큼 이상인 태그만 색인(나머지는 noindex), 사이트맵에도 같은 기준 */
export const TAG_INDEX_MIN = 3;

/** 태그별 글 목록 (글 많은 순 → 이름 순) — 블로그 buildTagBuckets 와 같다 */
export function buildTagBuckets(posts: PhotoPost[]): TagBucket[] {
  const map = new Map<string, TagBucket>();
  for (const p of posts) {
    for (const raw of p.tags) {
      const tag = raw.trim();
      if (!tag) continue;
      const slug = tagToSlug(tag);
      let bucket = map.get(slug);
      if (!bucket) {
        bucket = { tag, slug, posts: [] };
        map.set(slug, bucket);
      }
      if (!bucket.posts.includes(p)) bucket.posts.push(p);
    }
  }
  return Array.from(map.values()).sort((a, b) => {
    if (b.posts.length !== a.posts.length) return b.posts.length - a.posts.length;
    return a.tag.localeCompare(b.tag, "ko");
  });
}

export const PAGE_SIZE = 20;
