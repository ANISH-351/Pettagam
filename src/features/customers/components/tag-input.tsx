"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { MAX_TAGS, splitTags, TAG_MAX_LENGTH } from "../schemas";

/**
 * Tags as removable chips plus a field to type a new one (Enter or comma adds it).
 * The form receives them as one comma-separated text in a hidden `name` field.
 */
export function TagInput({
  id,
  name,
  defaultValue,
  suggestions,
  placeholder,
  addLabel,
  removeLabel,
  invalid,
  describedBy,
}: {
  id: string;
  name: string;
  defaultValue: string;
  suggestions: string[];
  placeholder: string;
  addLabel: string;
  /** "Remove tag {tag}", already translated for each tag. */
  removeLabel: (tag: string) => string;
  invalid?: boolean;
  describedBy?: string;
}) {
  const [tags, setTags] = useState(() => splitTags(defaultValue));
  const [text, setText] = useState("");
  const listId = `${id}-suggestions`;
  const full = tags.length >= MAX_TAGS;

  const add = (value: string) => {
    const next = splitTags([...tags, value].join(","));
    setTags(next.slice(0, Math.max(MAX_TAGS, tags.length)));
    setText("");
  };
  const remove = (tag: string) => setTags(tags.filter((t) => t !== tag));
  const chosen = new Set(tags.map((tag) => tag.toLocaleLowerCase("en-IN")));
  const offered = suggestions.filter((tag) => !chosen.has(tag.toLocaleLowerCase("en-IN")));

  return (
    <div className="grid gap-2">
      {/* What is still typed in the box is sent too, so a tag isn't lost when Save is pressed first. */}
      <input type="hidden" name={name} value={[...tags, text].filter(Boolean).join(", ")} />
      {tags.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {tags.map((tag) => (
            <li
              key={tag}
              className="inline-flex h-11 items-center gap-1 rounded-full bg-secondary pl-4 text-sm font-medium text-secondary-foreground"
            >
              {tag}
              <button
                type="button"
                onClick={() => remove(tag)}
                aria-label={removeLabel(tag)}
                className="inline-flex size-11 items-center justify-center rounded-full hover:bg-black/5"
              >
                <X className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      {!full && (
        <div className="flex gap-2">
          <Input
            id={id}
            value={text}
            onChange={(event) => {
              const value = event.target.value;
              if (value.includes(",")) add(value);
              else setText(value);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault(); // add the tag instead of saving the form
                if (text.trim()) add(text);
              } else if (event.key === "Backspace" && text === "" && tags.length > 0) {
                remove(tags[tags.length - 1]);
              }
            }}
            onBlur={() => text.trim() && add(text)}
            list={offered.length > 0 ? listId : undefined}
            placeholder={placeholder}
            maxLength={TAG_MAX_LENGTH}
            autoComplete="off"
            enterKeyHint="done"
            aria-invalid={invalid}
            aria-describedby={describedBy}
          />
          <button
            type="button"
            onClick={() => text.trim() && add(text)}
            className="inline-flex h-11 shrink-0 items-center rounded-lg border px-3 text-sm font-medium hover:bg-muted"
          >
            {addLabel}
          </button>
        </div>
      )}
      {offered.length > 0 && (
        <datalist id={listId}>
          {offered.map((tag) => (
            <option key={tag} value={tag} />
          ))}
        </datalist>
      )}
    </div>
  );
}
