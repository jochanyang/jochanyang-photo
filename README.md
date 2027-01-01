# 개발자 조찬양 💻 | 사진 (photo.jochanyang.com)

블로그([blog.jochanyang.com](https://blog.jochanyang.com))의 **'사진'·'인스타그램' 카테고리** 글만 모아 매슨리(Masonry) 그리드와 페이지 나눔으로 보여주는 정적 사이트입니다. (Astro 5)

## 데이터는 블로그와 같이 쓴다 (별도 수집·보관 없음)

- **글**: 빌드할 때 블로그 런타임 데이터 폴더(`PHOTO_DATA_DIR`: `posts/`, `categories.json`, `media/images/`)를 **읽기만** 합니다. 네이버 미러링은 블로그 저장소(`jochanyang-blog`)가 담당합니다.
- **사진**: 빌드 결과에 사진을 넣지 않습니다. 웹 서버가 `/images/`를 블로그 배포본의 `images/` 폴더로 연결(alias)합니다.
- 배포 전 `scripts/deploy.sh`가 페이지에 쓰인 사진이 블로그 배포본에 모두 있는지 확인하고, 하나라도 없으면 배포하지 않습니다(종료 코드 3, 블로그 배포 뒤 다시 시도).

## 환경 변수

| 이름 | 설명 |
|---|---|
| `PHOTO_DATA_DIR` | 블로그 런타임 데이터 폴더. 기본 `./blog-data` (심볼릭 링크로 연결해 두면 편함, `.gitignore` 제외) |
| `PHOTO_CATEGORY_NAME` | 모을 카테고리 이름(쉼표로 여러 개). 기본 `사진,인스타그램` (하위 카테고리 포함) |
| `PHOTO_DEPLOY_DIR` | 배포할 웹 루트 폴더 (`deploy.sh` 필수) |
| `BLOG_IMAGES_DIR` | 블로그 배포본의 `images/` 폴더 (`deploy.sh` 필수) |

## 화면

- `/`: 사진 전체를 글 없이 사진만 보여줍니다.
  - 위쪽에서 정렬을 고릅니다: 랜덤(기본, 방문할 때마다 브라우저에서 섞음) / 최신순. 고른 값은 탭을 닫을 때까지 유지합니다(sessionStorage). 팝업의 ←/→ 순서도 화면 순서를 따릅니다.
  - 30장씩 무한 스크롤로 이어 붙입니다.
  - 사진을 누르면 팝업으로 크게 보고(←/→, 스와이프, Esc), 하단에는 글 제목이 나옵니다. 인스타그램·페이스북에서 온 글은 제목 밑에 본문(해시태그 포함)도 나옵니다. 해시태그만 있는 인스타그램 글은 해시태그를 제목으로 쓰고 본문은 비웁니다.
- `/p/<logNo>/`: 글별 사진 전체(매슨리) + 본문 글자, 블로그 원문 링크, 이전·다음 글 (사이트맵용).
- 사진이 없는 글과 짧은 변이 200px 미만인 이미지(아이콘·이모티콘)는 뺍니다.
- 매슨리: 이미지 width/height로 비율을 알고 있으므로 로딩 전에도 가장 짧은 열에 배치합니다. JS가 없으면 CSS columns로 전체를 표시합니다.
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

## 숨기기

블로그 데이터의 `data/hidden.json`을 읽어 `posts`(블로그에서도 숨긴 글)·`photoPosts`(사진 사이트에서만 뺄 글)에 있는 글과 `photos`(`<logNo>/<파일>`)에 있는 사진을 뺍니다. 운영 서버에서는 관리 콘솔이 이 파일을 고칩니다. `categories`(`<logNo>=<categoryNo>`)로 카테고리를 바꾼 글은 바꾼 카테고리를 기준으로 넣거나 뺍니다.
