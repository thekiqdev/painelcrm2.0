import React, { useState } from "react";
import { AlignLeft, Plus, ScrollText, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { ChecklistItem } from "@/services/tasks";

export interface TaskChecklistEditorProps {
  items: ChecklistItem[];
  onChange: (items: ChecklistItem[]) => void;
  className?: string;
  disabled?: boolean;
  /** Descrição do item e resumo opcional ao concluir. Usado nas tarefas de projeto. */
  allowDetails?: boolean;
  label?: string;
}

export function TaskChecklistEditor({
  items,
  onChange,
  className,
  disabled = false,
  allowDetails = false,
  label = "Checklist",
}: TaskChecklistEditorProps) {
  const [draft, setDraft] = useState("");
  const [draftDescription, setDraftDescription] = useState("");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [summaryDraft, setSummaryDraft] = useState("");
  const [viewId, setViewId] = useState<string | null>(null);
  const [editingDescriptionId, setEditingDescriptionId] = useState<string | null>(null);
  const [descriptionDraft, setDescriptionDraft] = useState("");

  const completed = items.filter((i) => i.completed).length;
  const total = items.length;
  const progress = total > 0 ? Math.round((completed / total) * 100) : 0;

  const addItem = () => {
    const text = draft.trim();
    if (!text || disabled) return;
    const description = draftDescription.trim();
    onChange([
      ...items,
      {
        id: `cl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        text,
        completed: false,
        ...(allowDetails && description ? { description } : {}),
      },
    ]);
    setDraft("");
    setDraftDescription("");
  };

  const setCompleted = (itemId: string, nextCompleted: boolean, completionSummary?: string) => {
    onChange(
      items.map((item) => {
        if (item.id !== itemId) return item;
        const summary = completionSummary?.trim();
        return {
          ...item,
          completed: nextCompleted,
          ...(summary ? { completionSummary: summary } : nextCompleted ? { completionSummary: undefined } : {}),
        };
      }),
    );
  };

  const saveDescription = (itemId: string) => {
    const description = descriptionDraft.trim();
    onChange(
      items.map((item) =>
        item.id === itemId
          ? { ...item, description: description || undefined }
          : item,
      ),
    );
    setEditingDescriptionId(null);
  };

  const saveViewedSummary = (itemId: string) => {
    const summary = summaryDraft.trim();
    onChange(
      items.map((item) =>
        item.id === itemId
          ? { ...item, completionSummary: summary || undefined }
          : item,
      ),
    );
    setViewId(null);
  };

  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-center justify-between gap-2">
        <Label className="text-sm font-semibold">{label}</Label>
        {total > 0 ? (
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {completed}/{total} concluídos ({progress}%)
          </span>
        ) : null}
      </div>
      {total > 0 ? (
        <div className="h-2 w-full rounded-full bg-muted">
          <div className="h-2 rounded-full bg-primary" style={{ width: `${progress}%` }} />
        </div>
      ) : null}
      <div className="space-y-2">
        <div className="flex gap-2">
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Adicionar item"
            disabled={disabled}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addItem();
              }
            }}
          />
          <Button
            type="button"
            variant="secondary"
            size="icon"
            onClick={addItem}
            disabled={disabled || !draft.trim()}
            aria-label="Adicionar item ao checklist"
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        {allowDetails ? (
          <Textarea
            value={draftDescription}
            onChange={(e) => setDraftDescription(e.target.value)}
            placeholder="Descrição do item (opcional)"
            disabled={disabled}
            rows={2}
            className="text-sm"
          />
        ) : null}
      </div>
      <ul className="space-y-1 text-sm">
        {items.map((item) => {
          const summary = item.completionSummary?.trim() ?? "";
          const showingSummary = viewId === item.id;
          const locked = item.completed;
          const editingDescription = !locked && editingDescriptionId === item.id;
          const confirming = pendingId === item.id;
          return (
            <li key={item.id} className="rounded-md py-1 pr-1">
              <div className="flex items-start gap-2">
                <Checkbox
                  checked={item.completed}
                  disabled={disabled || confirming}
                  className="mt-0.5"
                  onCheckedChange={(checked) => {
                    const next = Boolean(checked);
                    if (allowDetails && next && !item.completed) {
                      setViewId(null);
                      setEditingDescriptionId(null);
                      setPendingId(item.id);
                      setSummaryDraft(item.completionSummary ?? "");
                      return;
                    }
                    setCompleted(item.id, next);
                  }}
                />
                <div className="min-w-0 flex-1">
                  <span className={cn(item.completed && "text-muted-foreground line-through")}>
                    {item.text}
                  </span>
                  {allowDetails && item.description && !editingDescription ? (
                    <p className="mt-0.5 whitespace-pre-wrap text-xs text-muted-foreground">
                      {item.description}
                    </p>
                  ) : null}
                </div>
                {allowDetails && !locked ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 shrink-0"
                    disabled={disabled}
                    aria-label="Descrição do item"
                    onClick={() => {
                      setEditingDescriptionId(editingDescription ? null : item.id);
                      setDescriptionDraft(item.description ?? "");
                    }}
                  >
                    <AlignLeft className="h-3.5 w-3.5" />
                  </Button>
                ) : null}
                {allowDetails && summary ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 shrink-0 text-primary"
                    disabled={disabled}
                    aria-label="Ver resumo da conclusão"
                    onClick={() => {
                      setPendingId(null);
                      setViewId(showingSummary ? null : item.id);
                      setSummaryDraft(item.completionSummary ?? "");
                    }}
                  >
                    <ScrollText className="h-3.5 w-3.5" />
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 shrink-0"
                  disabled={disabled || locked}
                  onClick={() => onChange(items.filter((x) => x.id !== item.id))}
                  aria-label="Remover item"
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
              {allowDetails && editingDescription ? (
                <div className="ml-6 mt-2 space-y-2">
                  <Textarea
                    value={descriptionDraft}
                    onChange={(e) => setDescriptionDraft(e.target.value)}
                    placeholder="Descrição do item (opcional)"
                    rows={2}
                    disabled={disabled}
                  />
                  <div className="flex gap-2">
                    <Button type="button" size="sm" disabled={disabled} onClick={() => saveDescription(item.id)}>
                      Salvar descrição
                    </Button>
                    <Button type="button" size="sm" variant="ghost" onClick={() => setEditingDescriptionId(null)}>
                      Cancelar
                    </Button>
                  </div>
                </div>
              ) : null}
              {allowDetails && confirming ? (
                <div className="ml-6 mt-2 space-y-2 rounded-md border bg-muted/30 p-3">
                  <Label htmlFor={`summary-${item.id}`}>Resumo da conclusão (opcional)</Label>
                  <Textarea
                    id={`summary-${item.id}`}
                    value={summaryDraft}
                    onChange={(e) => setSummaryDraft(e.target.value)}
                    placeholder="Solução implantada e os testes realizados"
                    rows={3}
                    disabled={disabled}
                  />
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={disabled}
                      onClick={() => {
                        setCompleted(item.id, true, summaryDraft);
                        setPendingId(null);
                      }}
                    >
                      Concluir
                    </Button>
                    <Button type="button" size="sm" variant="ghost" onClick={() => setPendingId(null)}>
                      Cancelar
                    </Button>
                  </div>
                </div>
              ) : null}
              {allowDetails && showingSummary ? (
                <div className="ml-6 mt-2 space-y-2 rounded-md border bg-muted/30 p-3">
                  <p className="text-xs font-medium text-muted-foreground">Solução implantada</p>
                  {locked ? (
                    <p className="whitespace-pre-wrap text-sm">{summary}</p>
                  ) : (
                    <Textarea
                      value={summaryDraft}
                      onChange={(e) => setSummaryDraft(e.target.value)}
                      rows={4}
                      disabled={disabled}
                    />
                  )}
                  <div className="flex gap-2">
                    {locked ? null : (
                      <Button type="button" size="sm" disabled={disabled} onClick={() => saveViewedSummary(item.id)}>
                        Salvar
                      </Button>
                    )}
                    <Button type="button" size="sm" variant="ghost" onClick={() => setViewId(null)}>
                      Fechar
                    </Button>
                  </div>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
