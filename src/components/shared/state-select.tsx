import { useTranslations } from "next-intl";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { isStateCode, STATE_CODES } from "@/lib/states";

/** GST state picker. An old code (from an old GSTIN) still shows when it is the saved value. */
export function StateSelect({
  currentCode,
  ...props
}: React.ComponentProps<typeof NativeSelect> & { currentCode?: string | null }) {
  const t = useTranslations("states");
  const codes: readonly string[] =
    isStateCode(currentCode) && !(STATE_CODES as readonly string[]).includes(currentCode)
      ? [...STATE_CODES, currentCode]
      : STATE_CODES;
  return (
    <NativeSelect {...props}>
      {codes.map((code) => (
        <NativeSelectOption key={code} value={code}>
          {t(code as (typeof STATE_CODES)[number])}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}
