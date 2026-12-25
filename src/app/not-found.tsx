import Link from "next/link";
import { LogoMark } from "@/components/layout/logo";
import { buttonVariants } from "@/components/ui/button";
import en from "../../messages/en.json";
import ta from "../../messages/ta.json";

// Unknown addresses. This page is static (no cookies), so it shows both languages.
export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-6 text-center">
      <LogoMark className="size-12" />
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">{en.notFound.title}</h1>
        <p className="text-muted-foreground">{en.notFound.text}</p>
      </div>
      <div lang="ta" className="space-y-1">
        <p className="text-xl font-semibold">{ta.notFound.title}</p>
        <p className="text-muted-foreground">{ta.notFound.text}</p>
      </div>
      <Link href="/" className={buttonVariants({ size: "lg" })}>
        {en.notFound.home} · <span lang="ta">{ta.notFound.home}</span>
      </Link>
    </main>
  );
}
