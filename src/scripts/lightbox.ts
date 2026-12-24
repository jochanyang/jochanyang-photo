// 사진 팝업: [data-lb-index] 클릭으로 열기 (나중에 추가된 요소도 됨), ‹ ›·←/→·스와이프로 이전/다음, Esc·배경 클릭으로 닫기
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

  // 제목 한 줄(약 24px)을 넘는 캡션 높이만큼 사진을 줄여 화면 안에 함께 들어오게 한다 (CSS --lb-text-h)
  const fit = () => box.style.setProperty("--lb-text-h", `${Math.max(0, caption.offsetHeight - 24)}px`);

  const show = (i: number) => {
    const items = list();
    idx = (i + items.length) % items.length;
    const it = items[idx];
    img.src = it.src;
    img.alt = it.alt;
    title.textContent = it.title || "";
    date.textContent = it.date || "";
    text.textContent = it.text || "";
    text.hidden = !it.text;
    text.scrollTop = 0;
    title.hidden = !it.title;
    date.hidden = !it.date;
    link.hidden = !it.href;
    if (it.href) link.href = it.href;
    caption.hidden = !it.title && !it.date && !it.href && !it.text;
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
  box.addEventListener("click", (e) => {
    if (e.target === box || e.target === box.querySelector(".lb-figure")) close();
  });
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
  let x0: number | null = null;
  box.addEventListener("touchstart", (e) => (x0 = e.touches[0].clientX), { passive: true });
  box.addEventListener("touchend", (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
    x0 = null;
  });
}
