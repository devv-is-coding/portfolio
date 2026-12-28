import type { ReactNode } from "react";
import { Eyebrow } from "@/components/ui/eyebrow";

/** The pages before signing in: a title and one form in the middle of the screen. */
export function LoginFrame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main id="main" className="flex flex-1 items-center justify-center px-5 py-16">
      <div className="flex w-full max-w-sm flex-col gap-8">
        <div className="flex flex-col gap-4">
          <Eyebrow>Admin</Eyebrow>
          <h1 className="font-display text-headline">{title}</h1>
        </div>
        {children}
      </div>
    </main>
  );
}
