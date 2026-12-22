import type { ReactNode } from "react";
export const PageTitle = ({ title, text, children }: { title: string; text?: string; children?: ReactNode }) => (
  <header className="mb-6 flex flex-wrap items-end justify-between gap-4"><div><h1 className="titular text-[2rem]">{title}</h1>{text && <p className="mt-1.5 max-w-[65ch] text-gris">{text}</p>}</div>{children && <div className="flex flex-wrap gap-2">{children}</div>}</header>
);
