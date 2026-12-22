# 조찬양 사진 (photo.jochanyang.com)

블로그([blog.jochanyang.com](https://blog.jochanyang.com))의 **'사진' 카테고리** 글만 모아 매슨리(Masonry) 그리드와 페이지 나눔으로 보여주는 정적 사이트입니다. (Astro 5)

## 데이터는 블로그와 같이 쓴다 (별도 수집·보관 없음)

- **글**: 빌드할 때 블로그 런타임 데이터 폴더(`PHOTO_DATA_DIR`: `posts/`, `categories.json`, `media/images/`)를 **읽기만** 합니다. 네이버 미러링은 블로그 저장소(`jochanyang-blog`)가 담당합니다.
- **사진**: 빌드 결과에 사진을 넣지 않습니다. 웹 서버가 `/images/`를 블로그 배포본의 `images/` 폴더로 연결(alias)합니다.
- 배포 전 `scripts/deploy.sh`가 페이지에 쓰인 사진이 블로그 배포본에 모두 있는지 확인하고, 하나라도 없으면 배포하지 않습니다(종료 코드 3, 블로그 배포 뒤 다시 시도).

## 환경 변수

| 이름 | 설명 |
|---|---|
| `PHOTO_DATA_DIR` | 블로그 런타임 데이터 폴더. 기본 `./blog-data` (심볼릭 링크로 연결해 두면 편함, `.gitignore` 제외) |
| `PHOTO_CATEGORY_NAME` | 모을 카테고리 이름. 기본 `사진` (하위 카테고리 포함) |
| `PHOTO_DEPLOY_DIR` | 배포할 웹 루트 폴더 (`deploy.sh` 필수) |
| `BLOG_IMAGES_DIR` | 블로그 배포본의 `images/` 폴더 (`deploy.sh` 필수) |

## 화면

- `/`, `/page/N/`: 글 24개씩, 글마다 대표 사진 카드(사진 수 배지). 최신순. 사진이 1장인 글은 클릭하면 팝업으로 크게 보기.
- `/p/<logNo>/`: 글의 사진 전체(매슨리) + 본문 글자, 클릭하면 크게 보기(←/→, 스와이프, Esc). 블로그 원문 링크, 이전·다음 글.
- 사진이 없는 글과 짧은 변이 200px 미만인 이미지(아이콘·이모티콘)는 뺍니다.
- 매슨리: 이미지 width/height로 비율을 알고 있으므로 JS가 원래 순서대로 가장 짧은 열에 배치합니다(가로 읽기 순서 유지). JS가 없으면 CSS columns로 표시합니다.
- 라이트/다크/시스템 테마 (www.jochanyang.com 과 같은 디자인).

## 명령어

```bash
npm ci
ln -s /path/to/blog-data blog-data   # 또는 PHOTO_DATA_DIR 지정
npm run dev                          # 개발 서버 (/images 는 blog-data/media/images 에서 응답)

# 빌드 → 사진 존재 확인 → 웹 루트로 rsync
PHOTO_DEPLOY_DIR=/path/to/webroot/photo BLOG_IMAGES_DIR=/path/to/webroot/blog/images bash scripts/deploy.sh
```

운영 서버에서는 별도의 운영 저장소에 있는 스크립트가 코드 또는 사진 글 데이터가 바뀌면 위 환경 변수를 넘겨 배포합니다.
