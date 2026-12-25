import Form from "next/form";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/**
 * A search box for a server-rendered list: it puts `q` in the URL (GET), keeps the other
 * filters in `keep`, and starts again from page 1.
 */
export function SearchBar({
  action,
  defaultValue,
  label,
  placeholder,
  submitLabel,
  keep = {},
}: {
  action: string;
  defaultValue?: string;
  label: string;
  placeholder: string;
  submitLabel: string;
  keep?: Record<string, string | undefined>;
}) {
  return (
    // A new key when the search changes: the field shows the search in the URL, also when an
    // older copy of this page is shown again.
    <Form key={defaultValue ?? ""} action={action} role="search" className="flex gap-2">
      {Object.entries(keep).map(([name, value]) =>
        value ? <input key={name} type="hidden" name={name} value={value} /> : null,
      )}
      <div className="relative min-w-0 flex-1">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          type="search"
          name="q"
          defaultValue={defaultValue}
          aria-label={label}
          placeholder={placeholder}
          enterKeyHint="search"
          autoComplete="off"
          maxLength={100}
          className="pl-9"
        />
      </div>
      <Button type="submit" variant="outline" className="shrink-0">
        {submitLabel}
      </Button>
    </Form>
  );
}
