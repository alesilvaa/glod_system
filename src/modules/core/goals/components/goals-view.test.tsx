import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { GoalsView, type GoalRow } from "./goals-view";

const actions = vi.hoisted(() => ({ saveGoals: vi.fn() }));
vi.mock("../actions", () => actions);

beforeAll(() => {
  window.matchMedia = (query: string) => ({
    matches: true, media: query, onchange: null, addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  });
});
afterEach(() => { cleanup(); actions.saveGoals.mockReset(); });

const rows: GoalRow[] = [
  { staffId: null, name: "Sucursal Casa Central", targets: { day: 500_000, week: null, month: null } },
  { staffId: "s1", name: "Andrés", targets: { day: null, week: null, month: null } },
];

describe("Metas", () => {
  it("muestra las metas en tabla y las edita en una ventana, con sugerencia a partir de la diaria", async () => {
    actions.saveGoals.mockResolvedValue({ ok: true });
    render(<GoalsView rows={rows} branchName="Casa Central" canWrite />);
    const table = screen.getByRole("table", { name: "Metas" });
    expect(within(table).getAllByRole("row")[1].textContent).toContain("Gs. 500.000");
    expect(within(table).getAllByRole("row")[2].textContent).toContain("Sin meta");

    fireEvent.click(within(table).getByRole("button", { name: "Editar metas de Andrés" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Meta diaria de Andrés"), { target: { value: "100.000" } });
    fireEvent.click(within(dialog).getByRole("button", { name: /Usar Gs\. 600\.000/ }));
    expect((within(dialog).getByLabelText("Meta semanal de Andrés") as HTMLInputElement).value).toBe("600.000");
    fireEvent.click(within(dialog).getByRole("button", { name: "Guardar metas" }));
    await waitFor(() => expect(actions.saveGoals).toHaveBeenCalledWith([
      { staffId: "s1", period: "day", targetGs: 100_000 },
      { staffId: "s1", period: "week", targetGs: 600_000 },
      { staffId: "s1", period: "month", targetGs: null },
    ]));
  });

  it("sin permiso de escritura no abre la edición", () => {
    render(<GoalsView rows={rows} branchName="Casa Central" canWrite={false} />);
    expect(screen.queryByRole("button", { name: "Editar metas de Andrés" })).toBeNull();
  });
});
