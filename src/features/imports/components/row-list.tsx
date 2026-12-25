import Link from "next/link";
import { getTranslations } from "next-intl/server";

const SHOWN = 50;

/** Rows of the file with what is wrong or will change: "Row 12 · Kumaran Textiles", then the messages. */
export async function RowList({
  rows,
  all,
  allHref,
}: {
  rows: { row: number; name: string; messages: string[] }[];
  /** Every row, not only the first 50. */
  all: boolean;
  /** This screen with every row. */
  allHref: string;
}) {
  const t = await getTranslations("imports");
  return (
    <>
      <ul className="divide-y">
        {(all ? rows : rows.slice(0, SHOWN)).map(({ row, name, messages }) => (
          <li key={row} className="grid gap-0.5 px-4 py-3 sm:px-5">
            <p className="break-words">
              <span className="text-muted-foreground tabular-nums">{t("row", { row })}</span>
              {name && <span className="font-medium"> · {name}</span>}
            </p>
            {messages.map((message) => (
              <p key={message} className="text-sm break-words text-muted-foreground">
                {message}
              </p>
            ))}
          </li>
        ))}
      </ul>
      {!all && rows.length > SHOWN && (
        <div className="flex flex-wrap items-center gap-x-4 border-t px-4 py-1.5 text-sm sm:px-5">
          <span className="text-muted-foreground">{t("moreRows", { count: rows.length - SHOWN })}</span>
          <Link
            href={allHref}
            scroll={false}
            className="inline-flex min-h-11 items-center font-medium text-primary underline-offset-4 hover:underline"
          >
            {t("showAll", { count: rows.length })}
          </Link>
        </div>
      )}
    </>
  );
}
