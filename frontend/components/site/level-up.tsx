/** Says where Escape leads from this page (escape-key.tsx). Only a mark, so pages need no script of their own for it. */
export function LevelUp({ to }: { to: string }) {
  return <span hidden data-level-up={to} />;
}
