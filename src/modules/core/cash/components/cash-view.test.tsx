import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MovementDialog } from "./cash-view";

const db = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ rpc: db.rpc }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {}, push: () => {} }) }));

beforeAll(() => {
  window.matchMedia = (query: string) => ({
    matches: true, media: query, onchange: null, addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  });
});
afterEach(() => { cleanup(); db.rpc.mockReset(); });

function renderDialog(stockProducts = [{ id: "pomada", name: "Pomada", stock: 2 }]) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MovementDialog sessionId="caja" stockProducts={stockProducts} onClose={() => {}} />
    </QueryClientProvider>,
  );
  return screen.getByRole("dialog");
}

describe("Caja: registrar movimiento", () => {
  it("un egreso puede ser compra de mercadería: suma stock sin pedir motivo", async () => {
    db.rpc.mockResolvedValue({ data: { id: "m1" }, error: null });
    const dialog = renderDialog();
    fireEvent.click(within(dialog).getByRole("switch", { name: "Es compra de mercadería" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Una Pomada más" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Una Pomada más" }));
    fireEvent.change(within(dialog).getByLabelText("Cuánto pagaste"), { target: { value: "50.000" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Guardar compra" }));
    await waitFor(() => expect(db.rpc).toHaveBeenCalledWith("register_stock_purchase", {
      _session: "caja", _amount_gs: 50_000, _note: "", _items: [{ product_id: "pomada", qty: 2 }],
    }));
  });

  it("sin productos con stock (plan Inicial), es un egreso común con motivo", async () => {
    db.rpc.mockResolvedValue({ data: { id: "m1" }, error: null });
    const dialog = renderDialog([]);
    expect(within(dialog).queryByRole("switch")).toBeNull();
    fireEvent.change(within(dialog).getByLabelText("Monto"), { target: { value: "20.000" } });
    fireEvent.change(within(dialog).getByLabelText("Motivo"), { target: { value: "Cuchillas" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(db.rpc).toHaveBeenCalledWith("add_cash_movement", {
      _session: "caja", _kind: "expense", _amount_gs: 20_000, _note: "Cuchillas",
    }));
  });
});
