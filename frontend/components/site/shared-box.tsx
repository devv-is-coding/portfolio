import { type ReactNode, ViewTransition } from "react";

type SharedBoxProps = {
  /** The same on both pages: `project-<id>`, `about`, `post-<id>` or `contact`. */
  name: string;
  children: ReactNode;
};

/** A box that grows into its page, and shrinks back into its box (`tile` in globals.css). */
export function SharedBox({ name, children }: SharedBoxProps) {
  return (
    <ViewTransition name={name} share="tile" default="none">
      {children}
    </ViewTransition>
  );
}
