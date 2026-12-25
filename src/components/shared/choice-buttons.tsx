import { cn } from "@/lib/utils";

export type Choice = { value: string; label: React.ReactNode };

/** One choice out of a few, as large buttons (radio buttons underneath, so arrow keys work too). */
export function ChoiceButtons({
  id,
  name,
  label,
  choices,
  defaultValue,
  error,
  columns = 2,
  onChoose,
}: {
  id: string;
  name: string;
  label: React.ReactNode;
  choices: Choice[];
  defaultValue?: string;
  error?: string;
  columns?: 1 | 2;
  /** From a client component: told about every choice. */
  onChoose?: (value: string) => void;
}) {
  return (
    <fieldset className="grid gap-1.5" aria-describedby={error ? `${id}-error` : undefined}>
      <legend className="mb-1.5 text-sm font-medium">{label}</legend>
      <div className={cn("grid gap-2", columns === 2 && "grid-cols-2")}>
        {choices.map((choice) => (
          <label
            key={choice.value}
            className={cn(
              "flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border bg-card px-3 py-2 text-[0.9375rem] leading-snug transition-colors",
              "hover:bg-muted/50 has-checked:border-primary has-checked:bg-secondary has-checked:font-medium has-checked:text-secondary-foreground",
              "has-focus-visible:border-ring has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
              error && "border-destructive",
            )}
          >
            <input
              type="radio"
              name={name}
              value={choice.value}
              defaultChecked={choice.value === defaultValue}
              onChange={onChoose && (() => onChoose(choice.value))}
              data-invalid={!!error} // aria-invalid isn't for radio buttons; useFormAction() looks for either
              className="size-4 shrink-0 accent-primary outline-none"
            />
            <span className="min-w-0 break-words">{choice.label}</span>
          </label>
        ))}
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  );
}
