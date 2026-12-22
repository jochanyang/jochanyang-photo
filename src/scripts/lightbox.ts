// 상세 페이지 사진 크게 보기: 클릭으로 열기, ←/→·스와이프로 이동, Esc·배경 클릭으로 닫기
const box = document.querySelector<HTMLElement>(".lightbox");
const gallery = document.querySelector<HTMLElement>("[data-lightbox]");

if (box && gallery) {
  const shots = Array.from(gallery.querySelectorAll<HTMLAnchorElement>("a.shot")).sort(
    (a, b) => Number(a.dataset.index) - Number(b.dataset.index)
  );
  const img = box.querySelector<HTMLImageElement>(".lb-img")!;
  const count = box.querySelector<HTMLElement>(".lb-count")!;
  let idx = 0;
  let lastFocus: Element | null = null;

  const show = (i: number) => {
    idx = (i + shots.length) % shots.length;
    const a = shots[idx];
    img.src = a.href;
    img.alt = a.querySelector("img")?.alt || "";
    count.textContent = `${idx + 1} / ${shots.length}`;
    box.classList.toggle("single", shots.length < 2);
  };
  const open = (i: number) => {
    lastFocus = document.activeElement;
    show(i);
    box.hidden = false;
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

  shots.forEach((a, i) =>
    a.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      open(i);
    })
  );
  box.querySelector(".lb-close")!.addEventListener("click", close);
  box.querySelector(".lb-prev")!.addEventListener("click", (e) => (e.stopPropagation(), show(idx - 1)));
  box.querySelector(".lb-next")!.addEventListener("click", (e) => (e.stopPropagation(), show(idx + 1)));
  box.addEventListener("click", (e) => {
    if (e.target === box) close();
  });
  document.addEventListener("keydown", (e) => {
    if (box.hidden) return;
    if (e.key === "Escape") close();
    else if (e.key === "ArrowLeft") show(idx - 1);
    else if (e.key === "ArrowRight") show(idx + 1);
  });
  let x0: number | null = null;
  box.addEventListener("touchstart", (e) => (x0 = e.touches[0].clientX), { passive: true });
  box.addEventListener("touchend", (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 50) show(idx + (dx < 0 ? 1 : -1));
    x0 = null;
  });
}
