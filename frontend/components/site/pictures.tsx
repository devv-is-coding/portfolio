"use client";

import { type ComponentProps, useEffect } from "react";

const loaded = () => {};

/**
 * An image that loads at once, with the page. React shows a new page's empty boxes until its
 * images are there, unless somebody listens for them: with this the page itself comes first,
 * and the picture fades in (PicturesFadeIn). `avif` is a srcset for browsers that know AVIF.
 */
export function EagerImage({ alt, avif, ...props }: ComponentProps<"img"> & { alt: string; avif?: string }) {
  return (
    <picture className="contents">
      {avif && <source type="image/avif" srcSet={avif} sizes={props.sizes} />}
      <img {...props} alt={alt} onLoad={loaded} />
    </picture>
  );
}

/** From the visitor's second page on, pictures that aren't there yet fade in when they come. Once, in the frame. */
export function PicturesFadeIn() {
  useEffect(() => {
    const { dataset } = document.documentElement;
    const observer = new MutationObserver((changes) => {
      // Set when the visitor first goes to another page (instrumentation-client.ts).
      if (dataset.moved === undefined || matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return;
      }
      for (const node of changes.flatMap(({ addedNodes }) => [...addedNodes])) {
        const pictures = node instanceof Element ? node.querySelectorAll("img") : [];
        pictures.forEach(hideUntilThere);
      }
    });
    const site = document.querySelector("[data-site]");
    if (site) {
      observer.observe(site, { childList: true, subtree: true });
    }
    return () => observer.disconnect();
  }, []);
  return null;
}

function hideUntilThere(picture: HTMLImageElement) {
  if (picture.complete) {
    return;
  }
  const show = () => {
    picture.style.opacity = "";
    picture.animate({ opacity: [0, 1] }, { duration: 300, easing: "ease-out" });
  };
  picture.style.opacity = "0";
  picture.addEventListener("load", show, { once: true });
  picture.addEventListener("error", show, { once: true });
}
