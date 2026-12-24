#!/bin/bash
# =============================================================================
#  사진 사이트(photo.jochanyang.com) 빌드·배포
#  - 글·사진은 블로그 런타임 데이터(PHOTO_DATA_DIR)를 읽기만 한다 (복사·별도 보관 없음)
#  - 사진 파일은 배포하지 않는다: 웹 서버가 /images/ 를 블로그 배포본의 images/ 에서 응답
#  - 페이지가 쓰는 사진이 블로그 배포본에 모두 있을 때만 배포한다 (블로그 배포 전이면 종료 코드 3 → 다음 회차에 재시도)
#
#  환경 변수
#    PHOTO_DATA_DIR    블로그 런타임 데이터 폴더 (posts/, categories.json, media/images/). 기본 ./blog-data
#    PHOTO_DEPLOY_DIR  (필수) 사진 사이트를 배포할 웹 루트 폴더
#    BLOG_IMAGES_DIR   (필수) 블로그 배포본의 images/ 폴더 (사진 존재 확인용)
# =============================================================================
set -euo pipefail

# nvm 으로 설치한 node 가 있으면 가장 최신 버전을 쓴다 (cron 처럼 PATH 가 짧은 환경 대비)
NVM_BIN=$(ls -d "${NVM_DIR:-$HOME/.nvm}"/versions/node/*/bin 2>/dev/null | sort -V | tail -n 1 || true)
export PATH="${NVM_BIN:+${NVM_BIN}:}${PATH:-/usr/local/bin:/usr/bin:/bin}"
export ASTRO_TELEMETRY_DISABLED=1
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export PHOTO_DATA_DIR="${PHOTO_DATA_DIR:-$ROOT/blog-data}"

DEPLOY_DIR="${PHOTO_DEPLOY_DIR:?PHOTO_DEPLOY_DIR(배포할 웹 루트 폴더)를 지정하세요}"
BLOG_IMAGES_DIR="${BLOG_IMAGES_DIR:?BLOG_IMAGES_DIR(블로그 배포본의 images 폴더)를 지정하세요}"

cd "$ROOT"

echo "[1/3] Astro build (data: $PHOTO_DATA_DIR)..."
rm -rf dist .photo-images.txt
npm run build
# 검색 색인 (블로그와 같은 Pagefind): dist/pagefind/
npm run index
[ -s dist/pagefind/pagefind-ui.js ] || { echo "검색 색인(dist/pagefind) 없음" >&2; exit 1; }
[ -s dist/index.html ] || { echo "dist/index.html 없음" >&2; exit 1; }
[ -s .photo-images.txt ] || { echo ".photo-images.txt 없음 (사진 0장?)" >&2; exit 1; }

echo "[2/3] 블로그 배포본 사진 확인 ($BLOG_IMAGES_DIR)..."
missing=0
while IFS= read -r f; do
    [ -z "$f" ] && continue
    if [ ! -f "$BLOG_IMAGES_DIR/$f" ]; then
        echo "  없음: $f" >&2
        missing=$((missing + 1))
    fi
done < .photo-images.txt
if [ "$missing" -gt 0 ]; then
    echo "블로그 배포본에 없는 사진 ${missing}장 → 배포 중단 (블로그 배포 후 재시도)" >&2
    exit 3
fi

echo "[3/3] Syncing site files to $DEPLOY_DIR ..."
mkdir -p "$DEPLOY_DIR"
rsync -rlt --delete dist/ "$DEPLOY_DIR/"
chmod -R a+rX "$DEPLOY_DIR"

echo "Deploy complete: $DEPLOY_DIR ($(wc -l < .photo-images.txt) photos referenced from blog)"
