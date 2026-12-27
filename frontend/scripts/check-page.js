/*
 * Runs inside an open page (scripts/check-site.mjs) and returns what is wrong with it at the
 * window's current size, one text per finding. It looks at visible elements only: Next.js
 * keeps the pages visited before this one in the document, hidden.
 *
 * The site marks what a plain look at the boxes can't know:
 *   data-clips   what is inside may be cut off by its edge (screenshots, the line of skills)
 *   data-view    a window onto text that turns pages: only the page in view counts
 *   data-scrolls code or a table that moves sideways inside its own box
 *   data-mosaic  a collage; data-folder on a tile whose cover may be cropped
 */
(() => {
  const PHONE = matchMedia("(max-width: 40em), (max-height: 37.5em) and (max-width: 62.5em)").matches;
  // Below this height the board keeps its size and the page scrolls (V3.md, section 13).
  const LOWEST = 35 * parseFloat(getComputedStyle(document.documentElement).fontSize);
  const TEXT_MINIMUM = 13;
  const TAP_MINIMUM = 44;
  const width = document.documentElement.clientWidth;
  const height = window.innerHeight;
  const root = document.scrollingElement;
  const scrolls = root.scrollHeight > height + 1;
  const findings = new Set();

  const isVisible = (element) => element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const name = (element) => {
    const words = (element.getAttribute("aria-label") ?? element.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 28);
    return `${element.tagName.toLowerCase()} "${words}"`;
  };
  // Text cut on purpose, with "…" at its end.
  const isShortened = (style) => style.textOverflow === "ellipsis" || !["none", ""].includes(style.webkitLineClamp);
  /** The box that shortens this text or lets it scroll: its rectangle counts then, not the lines it hides. */
  function shortenedBy(element) {
    for (let box = element; box && box !== document.body; box = box.parentElement) {
      if (box.matches("[data-scrolls]") || isShortened(getComputedStyle(box))) {
        return box.getBoundingClientRect();
      }
    }
    return null;
  }

  const isPainted = (style) => style.backgroundImage !== "none" || !/^rgba\(.*, 0\)$|^transparent$/.test(style.backgroundColor);
  const inView = (rect, element) => {
    const view = element.closest("[data-view]")?.getBoundingClientRect();
    return !view || (rect.left < view.right - 2 && rect.right > view.left + 2);
  };

  /** Whether a rectangle leaves the window or a box around it that cuts or shows its edge. */
  function lookAtEdges(rect, element, slack) {
    // Next to nothing, or beside the window: hidden from the eye on purpose.
    if (rect.width <= 1 || rect.height <= 1 || rect.right < 0 || !inView(rect, element)) {
      return;
    }
    const outside = [rect.left + 1, width + 1 - rect.right, ...(scrolls ? [] : [rect.top + 1 + slack, height + 1 + slack - rect.bottom])];
    if (Math.min(...outside) < 0 && !element.closest("[data-clips]")) {
      findings.add(`OUT ${name(element)} by ${Math.round(-Math.min(...outside))}`);
      return;
    }
    for (let box = element; box && box !== document.body; box = box.parentElement) {
      const style = getComputedStyle(box);
      if (box.matches("[data-clips], textarea, select")) {
        return;
      }
      const cuts = style.overflowX !== "visible" || style.overflowY !== "visible";
      if (style.display === "inline" || (!cuts && !isPainted(style)) || (box === element && !cuts)) {
        continue;
      }
      const edge = box.getBoundingClientRect();
      const over = Math.max(rect.bottom - edge.bottom - slack, edge.top - rect.top - slack, ...(box.matches("[data-view]") ? [] : [rect.right - edge.right, edge.left - rect.left]));
      if (over > 1.5) {
        findings.add(`${cuts ? "CUT" : "SPILL"} ${name(element)} by ${Math.round(over)} in ${name(box).slice(0, 24)}`);
        return;
      }
    }
  }

  function lookAtText() {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    while (walker.nextNode()) {
      const element = walker.currentNode.parentElement;
      if (!walker.currentNode.data.trim() || element.closest("script, style, noscript, option, .sr-only") || !isVisible(element)) {
        continue;
      }
      const size = parseFloat(getComputedStyle(element).fontSize);
      if (size < TEXT_MINIMUM - 0.05) {
        findings.add(`SMALL TEXT ${name(element)} ${size.toFixed(1)}px`);
      }
      range.selectNodeContents(walker.currentNode);
      const shortened = shortenedBy(element);
      // A line's rectangle is taller than its letters: a quarter of their size is empty.
      for (const rect of shortened ? [shortened] : range.getClientRects()) {
        lookAtEdges(rect, element, size * 0.25);
      }
    }
  }

  function lookAtControls() {
    for (const element of document.querySelectorAll("a[href], button, input, textarea, select, summary")) {
      if (!isVisible(element) || element.closest(".sr-only") || element.type === "radio") {
        continue;
      }
      const rect = element.getBoundingClientRect();
      const inline = getComputedStyle(element).display === "inline";
      if (!inline) {
        lookAtEdges(rect, element, 0);
      }
      // Its middle has to be its own, or something else takes the click. A link over two lines: the first one's.
      const [line] = element.getClientRects();
      const [x, y] = [line.left + line.width / 2, line.top + line.height / 2];
      const onTop = x > 0 && x < width && y > 0 && y < height && inView(rect, element) ? document.elementFromPoint(x, y) : null;
      if (onTop && !element.contains(onTop) && !onTop.contains(element) && !onTop.closest("label")?.contains(element)) {
        findings.add(`COVERED ${name(element)} by ${name(onTop)}`);
      }
      if (PHONE && !inline && rect.width > 1 && rect.right > 0 && rect.height < TAP_MINIMUM - 0.5) {
        findings.add(`SMALL TAP ${name(element)} ${Math.round(rect.height)}px`);
      }
    }
  }

  function lookAtPictures() {
    for (const image of document.querySelectorAll("img")) {
      if (isVisible(image) && image.complete && !image.naturalWidth) {
        findings.add(`NO PICTURE ${image.currentSrc.split("?")[0].slice(-40)}`);
      }
    }
    for (const mosaic of document.querySelectorAll("[data-mosaic]")) {
      if (!isVisible(mosaic)) {
        continue;
      }
      const tiles = [...mosaic.children];
      const covered = tiles.reduce((sum, tile) => sum + tile.offsetWidth * tile.offsetHeight, 0);
      const filled = covered / (mosaic.offsetWidth * mosaic.offsetHeight);
      if (tiles.length > 3 && filled < 0.8) {
        findings.add(`LOOSE COLLAGE ${Math.round(filled * 100)}% filled`);
      }
      for (const tile of tiles) {
        const image = tile.querySelector("img");
        if (Math.min(tile.offsetWidth, tile.offsetHeight) < TAP_MINIMUM - 0.5) {
          findings.add(`SMALL TILE ${name(tile)} ${tile.offsetWidth}x${tile.offsetHeight}`);
        }
        if (image?.naturalWidth && !image.closest("[data-folder]")) {
          const shape = image.naturalWidth / image.naturalHeight / (tile.offsetWidth / tile.offsetHeight);
          if (getComputedStyle(image).objectFit === "cover" && (shape > 1.06 || shape < 0.94)) {
            findings.add(`CROPPED ${image.currentSrc.split("?")[0].slice(-30)} ${shape.toFixed(2)}`);
          }
        }
      }
    }
  }

  if (!PHONE && height >= LOWEST && scrolls) {
    findings.add(`PAGE SCROLLS ${root.scrollHeight - height}`);
  }
  if (root.scrollWidth > width + 1) {
    findings.add(`SIDEWAYS ${root.scrollWidth - width}`);
  }
  lookAtText();
  lookAtControls();
  lookAtPictures();
  const headings = [...document.querySelectorAll("h1")].filter(isVisible).length;
  if (headings !== 1) {
    findings.add(`${headings} H1`);
  }
  return [...findings];
})();
