/*
 * Plerdy: click maps and replays of visits. Its own snippet, unchanged;
 * the two ids are public. Its addresses are in the CSP (next.config.ts), what it does with
 * visitors' data in /privacy, and it stays off for browsers with "Do Not Track".
 */
const SNIPPET = `(function(w,d){
  if(w.__plerdyCode)return;
  w.__plerdyCode=1;
  w._protocol=w.location.protocol=="https:"?"https://":"http://";
  w._site_hash_code="f3373b3d6836510d569c1b597245ae0b";
  w._suid=85503;
  var s=d.createElement("script");
  s.async=true;
  s.referrerPolicy="strict-origin-when-cross-origin";
  s.src="https://a.plerdy.com/public/js/click/main.js?v="+Math.floor(Date.now()/300000);
  d.head.appendChild(s);
})(window,document);`;

export function Plerdy() {
  return <script data-plerdy_code="1" dangerouslySetInnerHTML={{ __html: SNIPPET }} />;
}
