import type { Metadata } from "next";

// Only the PDF maker opens these pages (src/server/pdf/).
export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function PrintPagesLayout({ children }: LayoutProps<"/print">) {
  return (
    <>
      {/* White paper, and without the button of Next's dev tools. */}
      <style>{"html,body{background:#fff}nextjs-portal{display:none}"}</style>
      {children}
    </>
  );
}
