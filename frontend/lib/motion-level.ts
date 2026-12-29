/*
 * How much the public site moves, chosen by the device (V3.md, section 24): `data-level` on
 * <html>, read by the style sheets. LEVEL_SCRIPT guesses it before the first paint;
 * lib/motion-watch.ts then measures real movement and corrects the guess.
 */

export type MotionLevel = "low" | "medium" | "high";

/**
 * In localStorage a level that was measured and when, "low 1767000000000": only a change is
 * kept there. In sessionStorage the level the address asked for (`?motion=low`), to try one out.
 */
export const LEVEL_KEY = "site:motion";

/** On `window` when the visitor goes to another page, before it changes (instrumentation-client.ts). */
export const PAGE_CHANGE_EVENT = "site:page-change";

/** A device with a mouse or a touchpad. */
export const MOUSE_QUERY = "(hover: hover) and (pointer: fine)";

// The phone may only have been busy: after a week the guess counts again.
const KEPT_MS = 7 * 86_400_000;

/**
 * Inline in the page, so short: it runs before anything is painted. `data-level-from` says why
 * this level: a `guess`, `kept` from the last days, or `asked` for in the address.
 */
export const LEVEL_SCRIPT = `(function(){
var n=navigator,m=n.deviceMemory,mouse=matchMedia("${MOUSE_QUERY}").matches,from="guess",
l=n.connection&&n.connection.saveData?"low":m<=4?mouse?"medium":"low":mouse?"high":"medium",
a=/[?&]motion=(low|medium|high)(?:&|$)/.exec(location.search);
a=a&&a[1];
try{
var k=/^(low|medium|high) (\\d+)$/.exec(localStorage.getItem("${LEVEL_KEY}")),t=k?Date.now()-k[2]:-1;
if(t>=0&&t<${KEPT_MS}){l=k[1];from="kept"}
if(a)sessionStorage.setItem("${LEVEL_KEY}",a);
a=sessionStorage.getItem("${LEVEL_KEY}")
}catch(e){}
if(a){l=a;from="asked"}
var d=document.documentElement.dataset;d.level=l;d.levelFrom=from
})()`;
