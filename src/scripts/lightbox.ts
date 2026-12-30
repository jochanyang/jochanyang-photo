// 사진 팝업: [data-lb-index] 클릭으로 열기 (나중에 추가된 요소도 됨)
//  - Unsplash 처럼 흐린 배경 위 가운데 패널 (위: 제목·날짜·글 보기, 가운데: 사진, 아래: 본문)
//  - 이전/다음: ‹ ›·←/→·스와이프, 패널 안 사진 높이 범위의 왼쪽/오른쪽 절반 클릭
//  - 닫기: ×·Esc·패널 밖 배경 클릭 (사진이 1장뿐이면 사진 클릭으로도 닫는다)
interface LbItem {
  src: string;
  alt: string;
  title?: string;
  text?: string;
  date?: string;
  href?: string;
}

const box = document.querySelector<HTMLElement>(".lightbox");
const dataEl = document.getElementById("lb-data");

if (box && dataEl) {
  const initial: LbItem[] = JSON.parse(dataEl.textContent || "[]");
  // 무작위 갤러리처럼 화면에서 순서를 정하는 경우 window.__lbItems 를 우선 쓴다
  const list = (): LbItem[] => (window as unknown as { __lbItems?: LbItem[] }).__lbItems ?? initial;
  const img = box.querySelector<HTMLImageElement>(".lb-img")!;
  const count = box.querySelector<HTMLElement>(".lb-count")!;
  const panel = box.querySelector<HTMLElement>(".lb-panel")!;
  const caption = box.querySelector<HTMLElement>(".lb-caption")!;
  const title = box.querySelector<HTMLElement>(".lb-title")!;
  const date = box.querySelector<HTMLElement>(".lb-date")!;
  const link = box.querySelector<HTMLAnchorElement>(".lb-link")!;
  const text = box.querySelector<HTMLElement>(".lb-text")!;
  let idx = 0;
  let lastFocus: Element | null = null;

  const preload = (i: number) => {
    const items = list();
    const it = items[(i + items.length) % items.length];
    if (it) new Image().src = it.src;
  };

  // 사진 아래 본문 높이만큼 사진을 줄여 한 화면에 함께 들어오게 한다 (CSS --lb-text-h)
  const fit = () => box.style.setProperty("--lb-text-h", `${caption.hidden ? 0 : caption.offsetHeight}px`);

  // 방문 통계: 사진 보기는 게시글 기준으로 센다 (같은 글의 사진을 여러 장 넘겨도 한 화면에 1건, t.js 가 중복 제거)
  //  - 글 id 는 사진 주소 /images/<글 id>/<파일> 에서 읽는다
  const track = (it: LbItem) => {
    const m = /^\/images\/([A-Za-z0-9_-]{1,64})\//.exec(it.src);
    const jca = (window as unknown as { jca?: (t: string, p: object) => void }).jca;
    if (m && typeof jca === "function") jca("photo", { post: m[1], title: it.title || box.dataset.postTitle || "" });
  };

  const show = (i: number) => {
    const items = list();
    idx = (i + items.length) % items.length;
    const it = items[idx];
    track(it);
    img.src = it.src;
    img.alt = it.alt;
    const t = it.title || box.dataset.postTitle || ""; // 글 상세에서는 사진마다 제목이 없어 글 제목을 쓴다
    title.textContent = t;
    date.textContent = it.date || "";
    text.textContent = it.text || "";
    text.hidden = !it.text;
    text.scrollTop = 0;
    title.hidden = !t;
    date.hidden = !it.date;
    link.hidden = !it.href;
    if (it.href) link.href = it.href;
    caption.hidden = !it.text;
    fit();
    count.textContent = `${idx + 1} / ${items.length}`;
    box.classList.toggle("single", items.length < 2);
    if (items.length > 1) {
      preload(idx + 1);
      preload(idx - 1);
    }
  };
  const step = (d: number) => {
    if (list().length > 1) show(idx + d);
  };
  // 처음 열 때는 사진이 뜰 때까지 이전/다음 버튼을 숨긴다 (CSS .loading). 넘길 때는 이전 사진이 남아 있어 필요 없다
  const loaded = () => box.classList.remove("loading");
  img.addEventListener("load", loaded);
  img.addEventListener("error", loaded);
  const open = (i: number) => {
    lastFocus = document.activeElement;
    box.hidden = false; // 본문 높이를 재려면 먼저 보여야 한다
    box.classList.add("loading");
    box.scrollTop = 0;
    show(i);
    if (img.complete && img.naturalWidth) loaded();
    box.setAttribute("aria-hidden", "false");
    document.documentElement.classList.add("no-scroll");
    box.querySelector<HTMLButtonElement>(".lb-close")?.focus();
  };
  const close = () => {
    box.hidden = true;
    box.setAttribute("aria-hidden", "true");
    document.documentElement.classList.remove("no-scroll");
    img.removeAttribute("src");
    delete box.dataset.side;
    (lastFocus as HTMLElement | null)?.focus?.();
  };

  window.addEventListener("resize", () => !box.hidden && fit());
  document.addEventListener("click", (e) => {
    const el = (e.target as Element | null)?.closest?.<HTMLElement>("[data-lb-index]");
    if (!el) return;
    // 새 탭으로 열기(Ctrl/Cmd/Shift/가운데 버튼)는 링크 그대로 둔다
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    const i = Number(el.dataset.lbIndex);
    if (!Number.isInteger(i) || !list()[i]) return;
    e.preventDefault();
    open(i);
  });
  box.querySelector(".lb-close")!.addEventListener("click", close);
  box.querySelector(".lb-prev")!.addEventListener("click", (e) => (e.stopPropagation(), step(-1)));
  box.querySelector(".lb-next")!.addEventListener("click", (e) => (e.stopPropagation(), step(1)));
  // 왼쪽/오른쪽 절반 클릭으로 넘기기. 캡션(본문 스크롤·글 보기 링크)과 버튼은 제외.
  // 사진 높이 범위(사진과 그 좌우 여백)만 넘기기로 치고, 사진 위·아래 빈 곳은 무시한다
  const sideOf = (e: MouseEvent): -1 | 1 | 0 => {
    const t = e.target as Element | null;
    if (!t || !t.closest(".lb-figure")) return 0; // 사진 칸(패널 가운데)만. 머리 줄·본문·배경·버튼 제외
    const r = img.getBoundingClientRect();
    if (!r.height || e.clientY < r.top || e.clientY > r.bottom) return 0;
    return e.clientX < r.left + r.width / 2 ? -1 : 1;
  };
  // 빠른 연속 클릭(더블·트리플 클릭)이 글자·사진 선택이 되지 않게, 사진을 끌어 옮기지 않게 한다 (캡션 제외)
  img.draggable = false;
  // 누른 채 끌었다 놓으면(사진 드래그 시도) 넘기기 클릭으로 치지 않는다
  let down: { x: number; y: number } | null = null;
  box.addEventListener("mousedown", (e) => {
    down = { x: e.clientX, y: e.clientY };
    if (e.detail > 1 && sideOf(e)) e.preventDefault();
  });
  box.addEventListener("dragstart", (e) => {
    if (!(e.target as Element | null)?.closest?.(".lb-caption, .lb-head-info")) e.preventDefault();
  });
  let swipedAt = 0;
  box.addEventListener("click", (e) => {
    if (Date.now() - swipedAt < 400) return; // 스와이프 직후 클릭 무시
    if (zoomed()) return; // 화면을 확대한 채 사진을 옮기려고 누른 것은 넘기기로 치지 않는다 (‹ › 버튼은 그대로)
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10) return; // 끌기
    down = null;
    // 패널 밖 배경(‹ › 버튼 제외)을 누르면 닫는다
    if (!panel.contains(e.target as Node) && !(e.target as Element | null)?.closest?.("button")) return close();
    const s = sideOf(e);
    if (!s) return;
    if (list().length < 2) close();
    else step(s);
  });
  // 마우스가 있는 쪽 버튼을 진하게 (CSS [data-side], 마우스일 때만)
  box.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return; // 터치는 강조하지 않는다
    const s = list().length > 1 ? sideOf(e) : 0;
    const v = s < 0 ? "prev" : s > 0 ? "next" : "";
    if ((box.dataset.side || "") !== v) {
      if (v) box.dataset.side = v;
      else delete box.dataset.side;
    }
  });
  box.addEventListener("mouseleave", () => delete box.dataset.side);
  document.addEventListener("keydown", (e) => {
    if (box.hidden) return;
    if (e.key === "Escape") close();
    else if (e.key === "ArrowLeft") step(-1);
    else if (e.key === "ArrowRight") step(1);
    else if (e.key === "Tab") {
      // 포커스를 팝업 안 버튼·링크에만 머물게 한다 (aria-modal)
      const f = Array.from(box.querySelectorAll<HTMLElement>("button, a[href]")).filter(
        (el) => !el.hidden && el.offsetParent !== null
      );
      if (f.length === 0) return;
      const i = f.indexOf(document.activeElement as HTMLElement);
      const next = e.shiftKey ? (i <= 0 ? f.length - 1 : i - 1) : i === f.length - 1 ? 0 : i + 1;
      e.preventDefault();
      f[next].focus();
    }
  });
  // 터치 넘기기: 한 손가락으로 가로로 50px 넘게 밀 때만. 두 손가락 확대(핀치)·확대한 채 끌기는 넘기지 않는다
  //  - 핀치 중에는 손가락마다 touchstart/touchend 가 따로 와서, 막지 않으면 한 손가락을 뗄 때 스와이프로 잘못 읽힌다
  const zoomed = () => (window.visualViewport?.scale ?? 1) > 1.01;
  let x0: number | null = null;
  let y0 = 0;
  let multi = false; // 이번 터치 동작에 손가락이 두 개 이상 닿았는지 (모든 손가락을 뗄 때까지 유지)
  box.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length === 1) {
        multi = false;
        x0 = e.touches[0].clientX;
        y0 = e.touches[0].clientY;
      } else {
        multi = true;
        x0 = null;
      }
      delete box.dataset.side; // 터치 화면에서는 마지막으로 누른 쪽 강조가 남지 않게
    },
    { passive: true }
  );
  box.addEventListener("touchend", (e) => {
    if (multi || zoomed()) {
      swipedAt = Date.now(); // 핀치·확대 끌기 뒤에 따라오는 클릭으로 넘어가지 않게
      if (e.touches.length === 0) multi = false;
      x0 = null;
      return;
    }
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    const dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      swipedAt = Date.now();
      step(dx < 0 ? 1 : -1);
    }
    x0 = null;
  });
  box.addEventListener("touchcancel", () => {
    x0 = null;
    multi = false;
  });
}
