#!/bin/bash
# =============================================================================
#  사진 사이트(photo.jochanyang.com) 빌드·배포
#  - 글·사진은 블로그 런타임 데이터(/home/djo/data/blog)를 읽기만 한다 (복사·별도 보관 없음)
#  - 사진 파일은 배포하지 않는다: nginx 가 /images/ 를 블로그 배포본(html/blog/images)에서 응답
#  - 페이지가 쓰는 사진이 블로그 배포본에 모두 있을 때만 배포한다 (블로그 배포 전이면 실패 → 다음 회차에 재시도)
# =============================================================================
set -euo pipefail

NVM_BIN=$(ls -d /home/djo/.nvm/versions/node/*/bin 2>/dev/null | sort -V | tail -n 1 || true)
export PATH="${NVM_BIN:+${NVM_BIN}:}/usr/local/bin:/usr/bin:/bin"
export ASTRO_TELEMETRY_DISABLED=1
export PHOTO_DATA_DIR="${PHOTO_DATA_DIR:-/home/djo/data/blog}"

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEPLOY_DIR="${PHOTO_DEPLOY_DIR:-/home/djo/docker/volumes/nginx/html/photo}"
BLOG_IMAGES_DIR="${BLOG_IMAGES_DIR:-/home/djo/docker/volumes/nginx/html/blog/images}"

cd "$ROOT"

echo "[1/3] Astro build (data: $PHOTO_DATA_DIR)..."
rm -rf dist .photo-images.txt
npm run build
[ -s dist/index.html ] || { echo "dist/index.html 없음" >&2; exit 1; }

# 실제 빌드 결과(HTML)가 참조하는 사진 목록 (데이터를 다시 읽지 않으므로 빌드 중 데이터가 바뀌어도 어긋나지 않는다)
grep -rhoE '/images/[A-Za-z0-9_-]+/[^"'"'"'?#[:space:]<>)]+' dist --include='*.html' \
    | sed 's|^/images/||' | sort -u > .photo-images.txt || true
PHOTO_COUNT=$(grep -c . .photo-images.txt || true)
if [ "${PHOTO_COUNT:-0}" -eq 0 ]; then
    echo "빌드 결과에 사진이 0장 → 배포 중단 (데이터 경로·카테고리 확인)" >&2
    exit 1
fi

echo "[2/3] 블로그 배포본 사진 확인 ($BLOG_IMAGES_DIR)..."
missing=0
while IFS= read -r f; do
    [ -z "$f" ] && continue
    case "$f" in *..*) echo "  잘못된 경로: $f" >&2; missing=$((missing + 1)); continue ;; esac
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

echo "Deploy complete: $DEPLOY_DIR (${PHOTO_COUNT} photos referenced from blog)"
