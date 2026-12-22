# 조찬양 사진 (photo.jochanyang.com)

블로그(`blog.jochanyang.com`)의 **'사진' 카테고리** 글만 모아 매슨리(Masonry) 그리드와 페이지 나눔으로 보여주는 정적 사이트입니다. (Astro 5)

## 데이터는 블로그와 같이 쓴다 (별도 수집·보관 없음)

- 글: 빌드할 때 블로그 런타임 데이터 `/home/djo/data/blog`(`posts/`, `categories.json`, `media/images/`)를 **읽기만** 합니다.
  네이버 미러링은 블로그 쪽(`jochanyang-blog`, `[agy]blog_sync_deploy.sh`)이 계속 담당합니다.
- 사진: 빌드 결과에 사진을 넣지 않습니다. nginx `photo.conf`가 `/images/`를 블로그 배포본 `html/blog/images/`로 `alias`합니다.
- 배포 전 `scripts/deploy.sh`가 페이지에 쓰인 사진이 블로그 배포본에 모두 있는지 확인하고, 하나라도 없으면 배포하지 않습니다(블로그 배포 뒤 다시 시도).

환경 변수: `PHOTO_DATA_DIR`(기본 `/home/djo/data/blog`), `PHOTO_CATEGORY_NAME`(기본 `사진`, 하위 카테고리 포함), `PHOTO_DEPLOY_DIR`, `BLOG_IMAGES_DIR`.

## 화면

- `/`, `/page/N/`: 글 24개씩, 글마다 대표 사진 카드(사진 수 배지). 최신순.
- `/p/<logNo>/`: 글의 사진 전체(매슨리) + 본문 글자, 클릭하면 크게 보기(←/→, 스와이프, Esc). 블로그 원문 링크, 이전·다음 글.
- 사진이 없는 글과 짧은 변이 200px 미만인 이미지(아이콘·이모티콘)는 뺍니다.
- 매슨리: 이미지 width/height로 비율을 알고 있으므로 JS가 원래 순서대로 가장 짧은 열에 배치합니다(가로 읽기 순서 유지). JS가 없으면 CSS columns로 표시합니다.

## 명령어

```bash
npm ci
npm run dev                  # 개발 서버 (/images 는 /home/djo/data/blog/media/images 에서 응답)
bash scripts/deploy.sh       # 빌드 → 사진 존재 확인 → html/photo 로 rsync
```

운영 자동 배포는 `homesrv-ops`의 `[claude]auto_deploy_photo.sh`(cron 3분)가 코드(origin/main) 또는 사진 글 데이터가 바뀌면 실행합니다.
