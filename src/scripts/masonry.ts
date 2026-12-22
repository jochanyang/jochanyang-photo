// 매슨리 배치: 항목을 원래 순서대로 가장 짧은 열에 넣는다 (가로 읽기 순서 유지).
// 이미지 width/height 속성으로 비율이 정해져 있어 이미지 로딩 전에도 높이가 정확하다.
// 스크립트가 없으면 CSS columns 로 대체 표시된다.
function columnsFor(el: HTMLElement): number {
  const w = el.clientWidth;
  const max = Number(el.dataset.maxCols || 4);
  const n = w >= 1100 ? 4 : w >= 760 ? 3 : w >= 360 ? 2 : 1;
  return Math.min(n, max);
}

function layout(el: HTMLElement, items: HTMLElement[]) {
  const n = columnsFor(el);
  if (Number(el.dataset.cols) === n) return;
  el.dataset.cols = String(n);
  const cols: HTMLElement[] = [];
  const frag = document.createDocumentFragment();
  for (let i = 0; i < n; i++) {
    const c = document.createElement("div");
    c.className = "masonry-col";
    cols.push(c);
    frag.appendChild(c);
  }
  el.replaceChildren(frag);
  el.classList.add("is-js");
  for (const item of items) {
    let target = cols[0];
    for (const c of cols) if (c.offsetHeight < target.offsetHeight) target = c;
    target.appendChild(item);
  }
}

function init() {
  document.querySelectorAll<HTMLElement>("[data-masonry]").forEach((el) => {
    const items = Array.from(el.children) as HTMLElement[];
    layout(el, items);
    let t = 0;
    new ResizeObserver(() => {
      cancelAnimationFrame(t);
      t = requestAnimationFrame(() => layout(el, items));
    }).observe(el);
  });
}

init();
