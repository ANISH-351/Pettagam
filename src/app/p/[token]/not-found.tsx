import en from "../../../../messages/en.json";
import ta from "../../../../messages/ta.json";

/** A wrong or switched-off link. Nobody knows the reader's language here, so both are shown. */
export default function LinkNotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-6 text-center">
      <div className="grid gap-1">
        <h1 className="text-xl font-semibold">{en.publicPage.goneTitle}</h1>
        <p className="text-muted-foreground">{en.publicPage.goneText}</p>
      </div>
      <div lang="ta" className="grid gap-1">
        <p className="text-xl font-semibold">{ta.publicPage.goneTitle}</p>
        <p className="text-muted-foreground">{ta.publicPage.goneText}</p>
      </div>
    </main>
  );
}
