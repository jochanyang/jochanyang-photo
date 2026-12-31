// 무작위(기본) 또는 최신순 + 무한 스크롤 매슨리.
// 정렬 버튼(#sort-bar, 랜덤/최신순)을 누르면 그 순서로 처음부터 다시 그린다. 고른 값은 이 탭에서만 기억한다(sessionStorage).
// 이미지 width/height 로 비율을 알고 있으므로 로딩 전에도 가장 짧은 열을 계산할 수 있다.
type Item = [string, number, number, string]; // [src, width, height, 제목]

const root = document.getElementById("gallery");
const sentinel = document.getElementById("gallery-sentinel");
const dataEl = document.getElementById("gallery-data");

if (root && sentinel && dataEl) {
  // 빌드 데이터는 최신 글부터 (글 안에서는 본문 순서)
  const latest: Item[] = JSON.parse(dataEl.textContent || "[]");
  let all: Item[] = latest;
  const texts: Record<string, string> = JSON.parse(document.getElementById("gallery-texts")?.textContent || "{}");
  const dates: Record<string, string> = JSON.parse(document.getElementById("gallery-dates")?.textContent || "{}");
  const shuffled = () => {
    const a = latest.slice();
    // Fisher–Yates 섞기
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const setOrder = (sort: string) => {
    all = sort === "latest" ? latest : shuffled();
    // 팝업은 화면과 같은 순서로 전체 사진을 넘긴다 (lightbox.ts 가 읽는다)
    (window as unknown as { __lbItems: unknown }).__lbItems = all.map(([src, , , t]) => ({
      src,
      alt: t,
      title: t,
      text: texts[src.split("/")[2]], // /images/<logNo>/<파일>
      date: dates[src.split("/")[2]],
      href: `/p/${src.split("/")[2]}/`, // 팝업 머리 줄 "글 보기"
    }));
  };

  const BATCH = 30;
  const els: HTMLElement[] = [];
  let cols: HTMLElement[] = [];
  let heights: number[] = [];

  const colsFor = (w: number) => (w >= 1100 ? 4 : w >= 760 ? 3 : w >= 300 ? 2 : 1);
  // 열 너비를 1 로 본 높이 (+ 간격 몫)
  const ratio = (k: number) => all[k][2] / all[k][1] + 0.06;

  const place = (el: HTMLElement) => {
    let c = 0;
    for (let i = 1; i < cols.length; i++) if (heights[i] < heights[c] - 1e-6) c = i;
    cols[c].appendChild(el);
    heights[c] += ratio(Number(el.dataset.lbIndex));
  };

  const build = () => {
    const n = colsFor(root.clientWidth);
    if (n === cols.length) return;
    cols = Array.from({ length: n }, () => {
      const c = document.createElement("div");
      c.className = "masonry-col";
      return c;
    });
    heights = new Array(n).fill(0);
    root.replaceChildren(...cols);
    els.forEach(place);
  };

  // 불러오기에 실패한 사진(요청 제한·일시적인 끊김)은 간격을 늘려 가며 몇 번 다시 불러온다
  const RETRY_MS = [1500, 4000, 10000];
  const retryOnError = (img: HTMLImageElement, src: string) => {
    let tries = 0;
    img.addEventListener("error", () => {
      if (tries >= RETRY_MS.length) return;
      // 한꺼번에 다시 몰리지 않게 조금씩 흩어 놓는다
      const wait = RETRY_MS[tries++] * (1 + Math.random());
      setTimeout(() => (img.src = src), wait);
    });
  };

  const make = (k: number) => {
    const [src, w, h, t] = all[k];
    const a = document.createElement("a");
    a.className = "shot";
    a.href = src;
    a.dataset.lbIndex = String(k);
    const img = document.createElement("img");
    retryOnError(img, src);
    img.src = src;
    img.width = w;
    img.height = h;
    img.alt = t;
    img.loading = k < 8 ? "eager" : "lazy";
    img.decoding = "async";
    a.appendChild(img);
    return a;
  };

  const nearBottom = () => sentinel.getBoundingClientRect().top < window.innerHeight + 1500;

  let pending = 0; // 예약된 rAF (중복 예약 방지)
  const more = () => {
    pending = 0;
    const end = Math.min(els.length + BATCH, all.length);
    for (let k = els.length; k < end; k++) {
      const el = make(k);
      els.push(el);
      place(el);
    }
    if (els.length >= all.length) {
      io.unobserve(sentinel);
    } else if (nearBottom() && !pending) {
      // 화면이 커서 한 번에 다 차지 않으면 다음 프레임에 이어서 더 붙인다
      pending = requestAnimationFrame(more);
    }
  };

  const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && !pending && more(), {
    rootMargin: "0px 0px 1500px 0px",
  });

  // 처음부터 다시 그리기 (정렬을 바꿀 때)
  const start = (sort: string) => {
    setOrder(sort);
    cancelAnimationFrame(pending);
    pending = 0;
    io.unobserve(sentinel);
    els.length = 0;
    cols = [];
    build();
    more();
    if (els.length < all.length) io.observe(sentinel);
  };

  root.classList.add("is-js");
  const KEY = "photo-sort";
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>("#sort-bar [data-sort]"));
  const mark = (sort: string) => buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.sort === sort)));
  let current = "random";
  try {
    if (sessionStorage.getItem(KEY) === "latest") current = "latest";
  } catch {
    /* 저장소를 못 쓰면 기본값(랜덤) */
  }
  mark(current);
  const bar = document.getElementById("sort-bar");
  if (bar) bar.hidden = false;
  buttons.forEach((b) =>
    b.addEventListener("click", () => {
      const sort = b.dataset.sort === "latest" ? "latest" : "random";
      // 랜덤은 다시 눌러도 새로 섞는다
      if (sort === current && sort === "latest") return;
      current = sort;
      mark(sort);
      try {
        sessionStorage.setItem(KEY, sort);
      } catch {
        /* 무시 */
      }
      start(sort);
    }),
  );
  start(current);

  let t = 0;
  new ResizeObserver(() => {
    cancelAnimationFrame(t);
    t = requestAnimationFrame(build);
  }).observe(root);
}
