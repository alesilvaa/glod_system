import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NewVisitDialog } from "./new-visit-dialog";

const db = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ rpc: db.rpc }) }));
vi.mock("@/modules/core/customers/client", () => ({ useCustomerSearch: () => ({ data: [] }) }));

afterEach(() => { cleanup(); db.rpc.mockReset(); });

const state = {
  service_date: "2026-12-07", now: new Date().toISOString(), visits: [],
  staff: [{ id: "ana", display_name: "Ana", chair_label: null, status: "available" as const, photo_url: null, user_id: null }],
};

function renderDialog() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <NewVisitDialog open onOpenChange={() => {}} orgId="o1" branch={{ id: "b1", name: "Casa Central" }} orgName="Gus"
        services={[{ id: "corte", name: "Corte", priceGs: 50_000, durationMin: 30 }]} state={state} estimateFor={() => 0} />
    </QueryClientProvider>,
  );
  return screen.getByRole("dialog");
}

describe("Dar número", () => {
  it("nombre + Enter alcanza: sin servicio preelegido ni barbero", async () => {
    db.rpc.mockResolvedValue({ data: { id: "v1", ticket_no: 5, customer_name: "Carlos", status: "waiting", public_token: "t" }, error: null });
    const dialog = renderDialog();
    expect(within(dialog).queryByLabelText("Celular")).toBeNull();
    const name = within(dialog).getByLabelText("Nombre del cliente");
    fireEvent.change(name, { target: { value: "Carlos" } });
    fireEvent.submit(name.closest("form")!);
    await waitFor(() => expect(db.rpc).toHaveBeenCalledWith("create_visit", {
      _branch: "b1", _customer_name: "Carlos", _customer_phone: undefined, _requested_staff: undefined, _service: undefined,
    }));
    expect(await within(dialog).findByLabelText("Número 5")).toBeTruthy();
  });

  it("el celular y el servicio son opcionales y se eligen con un toque", async () => {
    db.rpc.mockResolvedValue({ data: { id: "v1", ticket_no: 6, customer_name: "Ana", status: "waiting", public_token: "t" }, error: null });
    const dialog = renderDialog();
    fireEvent.change(within(dialog).getByLabelText("Nombre del cliente"), { target: { value: "Luis" } });
    fireEvent.click(within(dialog).getByRole("button", { name: /Celular/ }));
    fireEvent.change(within(dialog).getByLabelText(/Celular/), { target: { value: "0981 442 190" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Ana" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Corte" }));
    fireEvent.click(within(dialog).getByRole("button", { name: /Dar número/ }));
    await waitFor(() => expect(db.rpc).toHaveBeenCalledWith("create_visit", expect.objectContaining({
      _customer_name: "Luis", _customer_phone: "0981 442 190", _requested_staff: "ana", _service: "corte",
    })));
  });
});
