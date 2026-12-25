import { Input } from "@/components/ui/input";
import { localPart } from "@/lib/phone";
import { cn } from "@/lib/utils";

/** 10-digit mobile number with a fixed +91 in front; opens the number keypad on phones. */
export function PhoneInput({
  defaultValue,
  className,
  ...props
}: Omit<React.ComponentProps<typeof Input>, "type" | "defaultValue"> & { defaultValue?: string | null }) {
  return (
    <div className="relative">
      <span
        className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-base text-muted-foreground md:text-sm"
        aria-hidden
      >
        +91
      </span>
      <Input
        {...props}
        type="tel"
        inputMode="numeric"
        autoComplete={props.autoComplete ?? "tel-national"}
        maxLength={14}
        defaultValue={localPart(defaultValue)}
        className={cn("pl-12 tabular-nums", className)}
      />
    </div>
  );
}
