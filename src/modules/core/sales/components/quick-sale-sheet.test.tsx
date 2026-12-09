import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { QuickSaleSheet } from "./quick-sale-sheet";
import type { CatalogItem } from "../types";

const db = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ rpc: db.rpc }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {}, push: () => {} }) }));
vi.mock("@/modules/core/customers/client", () => ({ useCustomerSearch: () => ({ data: [] }) }));

beforeAll(() => {
  window.matchMedia = (query: string) => ({
    matches: true, media: query, onchange: null, addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  });
});
afterEach(() => { cleanup(); db.rpc.mockReset(); window.localStorage.clear(); });

const catalog: CatalogItem[] = [
  { type: "service", id: "corte", name: "Corte", priceGs: 50_000, stock: null },
  { type: "service", id: "barba", name: "Barba", priceGs: 30_000, stock: null },
  { type: "product", id: "pomada", name: "Pomada", priceGs: 45_000, stock: 1 },
];
const staff = [{ id: "ana", name: "Ana" }, { id: "beto", name: "Beto" }];

function renderSheet(props: Partial<React.ComponentProps<typeof QuickSaleSheet>> = {}) {
  const onOpenChange = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <QuickSaleSheet open onOpenChange={onOpenChange} branchId="b1" orgId="o1" catalog={catalog} staff={staff} canOpenCash {...props} />
    </QueryClientProvider>,
  );
  return { dialog: screen.getByRole("dialog"), onOpenChange };
}

describe("Registrar atención (sin fila)", () => {
  it("barbero + servicio + efectivo justo: registra y cobra en un paso, con el monto y el medio en el botón", async () => {
    db.rpc.mockResolvedValue({ data: { sale_id: "s1", total_gs: 50_000, change_gs: 0, repeated: false, ticket_no: 7 }, error: null });
    const { dialog, onOpenChange } = renderSheet();
    expect(within(dialog).getByRole("button", { name: "Tocá lo que le hiciste" })).toHaveProperty("disabled", true);

    fireEvent.click(within(dialog).getByRole("button", { name: /Corte/ }));
    expect(within(dialog).getByRole("button", { name: "Elegí quién lo atendió" })).toHaveProperty("disabled", true);
    fireEvent.click(within(dialog).getByRole("button", { name: "Ana" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Justo" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Cobrar Gs. 50.000 · Efectivo" }));

    await waitFor(() => expect(db.rpc).toHaveBeenCalledWith("register_service", expect.objectContaining({
      _branch: "b1", _staff: "ana",
      _items: [{ type: "service", id: "corte", qty: 1 }],
      _payments: [{ method: "cash", amount: 50_000, tendered: 50_000 }],
      _client_request_id: expect.any(String),
    })));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });

  it("no deja vender más productos que el stock", () => {
    const { dialog } = renderSheet();
    fireEvent.click(within(dialog).getByRole("button", { name: /Sumar un producto/ }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Sumar una Pomada" }));
    expect(within(dialog).getByRole("button", { name: "Sumar una Pomada" })).toHaveProperty("disabled", true);
  });

  it("con la caja cerrada, la abre desde la misma ventana y sigue con el cobro", async () => {
    db.rpc
      .mockResolvedValueOnce({ data: null, error: { code: "P0001", message: "Abrí la caja para poder cobrar", hint: "cash_closed" } })
      .mockResolvedValueOnce({ data: { id: "caja" }, error: null })
      .mockResolvedValueOnce({ data: { sale_id: "s1", total_gs: 30_000, change_gs: 0, repeated: false }, error: null });
    const { dialog } = renderSheet({ preselectedStaffId: "beto" });
    fireEvent.click(within(dialog).getByRole("button", { name: /Barba/ }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Cobrar Gs. 30.000 · Efectivo" }));

    const alert = await within(dialog).findByRole("alert");
    expect(alert.textContent).toContain("La caja está cerrada");
    fireEvent.change(within(alert).getByLabelText("Efectivo para cambio al abrir"), { target: { value: "100.000" } });
    fireEvent.click(within(alert).getByRole("button", { name: "Abrir caja y cobrar" }));

    await waitFor(() => expect(db.rpc).toHaveBeenCalledWith("open_cash", { _branch: "b1", _opening_gs: 100_000 }));
    await waitFor(() => expect(db.rpc).toHaveBeenLastCalledWith("register_service", expect.objectContaining({ _staff: "beto" })));
    // El reintento usa el mismo pedido: si el primero hubiera entrado, no se cobra dos veces.
    const reqs = db.rpc.mock.calls.filter(([fn]) => fn === "register_service").map(([, a]) => a._client_request_id);
    expect(new Set(reqs).size).toBe(1);
  });

  it("el barbero desde su celular no elige barbero: queda a su nombre", async () => {
    db.rpc.mockResolvedValue({ data: { sale_id: "s1", total_gs: 50_000, change_gs: 0, repeated: false }, error: null });
    const { dialog } = renderSheet({ me: "ana", staff: [{ id: "ana", name: "Ana" }], canOpenCash: false });
    expect(within(dialog).queryByText("¿Quién lo atendió?")).toBeNull();
    fireEvent.click(within(dialog).getByRole("button", { name: /Corte/ }));
    fireEvent.click(within(dialog).getByRole("radio", { name: /Transferencia/ }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Cobrar Gs. 50.000 · Transferencia" }));
    await waitFor(() => expect(db.rpc).toHaveBeenCalledWith("register_service", expect.objectContaining({
      _staff: "ana", _payments: [{ method: "transfer", amount: 50_000, tendered: null }],
    })));
  });

  it("Vender producto: sin barbero, es una venta de productos", async () => {
    db.rpc.mockResolvedValue({ data: { sale_id: "s1", total_gs: 45_000, change_gs: 5_000, repeated: false }, error: null });
    // Aunque la sucursal tenga un solo barbero, vender producto no crea un turno a su nombre.
    const { dialog } = renderSheet({ mode: "product", staff: [{ id: "ana", name: "Ana" }] });
    fireEvent.click(within(dialog).getByRole("button", { name: "Sumar una Pomada" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "50.000" }));
    expect(within(dialog).getByRole("status").textContent).toContain("Gs. 5.000");
    fireEvent.click(within(dialog).getByRole("button", { name: "Cobrar Gs. 45.000 · Efectivo" }));
    await waitFor(() => expect(db.rpc).toHaveBeenCalledWith("complete_sale", expect.objectContaining({
      _items: [{ type: "product", id: "pomada", qty: 1, staff_id: null }],
    })));
  });
});
