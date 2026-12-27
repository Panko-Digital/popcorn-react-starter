import { previewSnapshot } from "../lib/api";
import type { ReactNode } from "react";

export function inlineText(id: string, field: string, text: ReactNode, type = "element") {
  const key = `${type}:${id}:${field}`;
  const version = previewSnapshot?.fieldVersions?.[key];
  return version == null ? text : <span data-edit-field={key} data-field-version={version}>{text}</span>;
}

export function itemText(id: string, field: string, text: ReactNode) {
  return inlineText(id, field, text, "item");
}

export function sharedText(field: string, text: string) {
  return previewSnapshot ? <span data-edit-shared={field}>{text}</span> : text;
}
