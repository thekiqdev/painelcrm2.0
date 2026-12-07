export interface ChecklistItemFields {
  id: string;
  text: string;
  completed: boolean;
  description?: string;
  completionSummary?: string;
}

const DESCRIPTION_MAX = 2000;
const SUMMARY_MAX = 4000;

export function optionalChecklistText(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, max);
}

export function normalizeChecklistItem(item: unknown, index = 0): ChecklistItemFields {
  const row = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
  const text =
    typeof row.text === "string"
      ? row.text
      : typeof row.title === "string"
        ? row.title
        : "";
  const description = optionalChecklistText(row.description, DESCRIPTION_MAX);
  const completionSummary = optionalChecklistText(row.completionSummary, SUMMARY_MAX);
  return {
    id: typeof row.id === "string" && row.id ? row.id : `checklist-${index}`,
    text,
    completed: Boolean(row.completed),
    ...(description ? { description } : {}),
    ...(completionSummary ? { completionSummary } : {}),
  };
}

export function normalizeChecklistItems(items: unknown): ChecklistItemFields[] {
  if (!Array.isArray(items)) return [];
  return items.map((item, index) => normalizeChecklistItem(item, index));
}

export function checklistItemPayload(item: ChecklistItemFields): ChecklistItemFields {
  return normalizeChecklistItem(item);
}
