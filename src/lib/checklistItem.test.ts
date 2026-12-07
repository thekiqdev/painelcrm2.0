import { describe, expect, it } from "vitest";
import { checklistItemPayload, normalizeChecklistItems } from "./checklistItem";

describe("checklistItem", () => {
  it("mantém descrição e resumo e descarta texto vazio", () => {
    const [item] = normalizeChecklistItems([
      {
        id: "1",
        text: "Publicar correção",
        completed: true,
        description: "  Ajustar o cálculo  ",
        completionSummary: "  Testei o fluxo de pagamento.  ",
      },
      { id: "2", text: "Revisar", completed: false, description: "   ", completionSummary: "" },
    ]);
    expect(item).toEqual({
      id: "1",
      text: "Publicar correção",
      completed: true,
      description: "Ajustar o cálculo",
      completionSummary: "Testei o fluxo de pagamento.",
    });
    expect(checklistItemPayload({ id: "2", text: "Revisar", completed: false, description: "  " })).toEqual({
      id: "2",
      text: "Revisar",
      completed: false,
    });
  });
});
