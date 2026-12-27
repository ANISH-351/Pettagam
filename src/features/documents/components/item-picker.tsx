"use client";

import { useState } from "react";
import { Loader2, PackagePlus, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { BottomPanel, PanelBody } from "@/components/shared/bottom-panel";
import { useLiveSearch } from "@/components/shared/use-live-search";
import { useServerCall } from "@/components/shared/use-server-call";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ItemForm } from "@/features/items/components/item-form";
import { formatMoney } from "@/lib/money";
import { docItemAction, searchDocItemsAction } from "../actions";
import type { DocItem } from "../queries";

export type ItemList = { items: DocItem[]; more: boolean };

/**
 * The Items list in a panel: a tap puts one on the document. "New item" adds one without leaving, for
 * those who may (`canAdd`). The Supervisor gets neither that nor the rates.
 */
export function ItemPicker({
  open,
  onClose,
  onPick,
  returnFocus,
  firstItems,
  categories,
  hsnCodes,
  canAdd = true,
  prices = true,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (item: DocItem) => void;
  returnFocus: () => HTMLElement | null;
  /** The start of the list, so it is there without waiting. */
  firstItems: ItemList;
  categories: string[];
  hsnCodes: string[];
  canAdd?: boolean;
  prices?: boolean;
}) {
  const t = useTranslations("documents");
  const te = useTranslations("errors");
  const [adding, setAdding] = useState(false);
  const [taking, startTaking] = useServerCall();
  const close = () => {
    setAdding(false);
    onClose();
  };
  const pick = (item: DocItem) => {
    onPick(item);
    close();
  };
  const takeById = (id: string) =>
    startTaking(async () => {
      const item = await docItemAction(id);
      if (item) pick(item);
      else toast.error(te("generic"));
    });

  return (
    <BottomPanel
      open={open}
      onClose={close}
      title={adding ? t("newItem") : t("addItem")}
      returnFocus={returnFocus}
      startTyping
    >
      <PanelBody>
        {adding ? (
          <ItemForm
            categories={categories}
            hsnCodes={hsnCodes}
            onSaved={takeById}
            onUse={takeById}
            onCancel={() => setAdding(false)}
          />
        ) : (
          <FindItem
            firstItems={firstItems}
            taking={taking}
            prices={prices}
            onPick={pick}
            onNew={canAdd ? () => setAdding(true) : undefined}
          />
        )}
      </PanelBody>
    </BottomPanel>
  );
}

function FindItem({
  firstItems,
  taking,
  prices,
  onPick,
  onNew,
}: {
  firstItems: ItemList;
  taking: boolean;
  prices: boolean;
  onPick: (item: DocItem) => void;
  onNew?: () => void;
}) {
  const t = useTranslations("documents");
  const ti = useTranslations("items");
  const tu = useTranslations("units");
  const { text, setText, searching, shown, shownText, failed } = useLiveSearch(searchDocItemsAction, 0, firstItems);

  return (
    <>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          type="search"
          value={text}
          onChange={(event) => setText(event.target.value)}
          aria-label={t("itemSearch")}
          placeholder={t("itemPlaceholder")}
          autoComplete="off"
          enterKeyHint="search"
          maxLength={100}
          className="pl-9"
        />
        {(searching || taking) && (
          <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground" aria-hidden />
        )}
      </div>
      {onNew && (
        <Button type="button" variant="outline" className="justify-self-start" onClick={onNew}>
          <PackagePlus aria-hidden />
          {t("newItem")}
        </Button>
      )}
      {/* The height keeps the search box in its place while the list gets shorter. */}
      <div className="grid min-h-[50dvh] content-start gap-2" aria-live="polite">
        {shown && shown.items.length > 0 && (
          <ul className="divide-y rounded-lg border bg-card">
            {shown.items.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className="flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left transition-colors outline-none hover:bg-muted focus-visible:bg-secondary"
                  onClick={() => onPick(item)}
                >
                  <span className="min-w-0 flex-1 wrap-anywhere">
                    <span className="block font-medium">{item.name}</span>
                    <span className="block text-sm text-muted-foreground">
                      {[item.hsnCode && t("hsnLine", { code: item.hsnCode }), prices && ti("gst", { rate: item.gstRate })]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-sm tabular-nums">
                    {!prices
                      ? tu(item.unit)
                      : item.rate
                        ? ti("perUnit", { amount: formatMoney(item.rate), unit: tu(item.unit) })
                        : ti("noRate")}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {!searching && shown?.items.length === 0 && (
          <p className="text-sm text-muted-foreground">{shownText ? t("itemNone", { q: shownText }) : t("itemListEmpty")}</p>
        )}
        {failed && <p className="text-sm text-muted-foreground">{t("searchFailed")}</p>}
        {shown?.more && <p className="text-sm text-muted-foreground">{t("itemMore")}</p>}
      </div>
    </>
  );
}
