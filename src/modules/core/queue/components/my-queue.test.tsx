import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MyQueue } from "./my-queue";
import type { QueueVisit } from "../types";

const db = vi.hoisted(() => ({ rpc: vi.fn(), queue: null as unknown }));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    rpc: (fn: string, args: unknown) => (fn === "get_queue" ? Promise.resolve({ data: db.queue, error: null }) : db.rpc(fn, args)),
  }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {}, push: () => {} }) }));

beforeAll(() => {
  window.matchMedia = (query: string) => ({
    matches: true, media: query, onchange: null, addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  });
});
afterEach(() => { cleanup(); db.rpc.mockReset(); window.localStorage.clear(); });

const now = new Date().toISOString();
const visit = (v: Partial<QueueVisit>): QueueVisit => ({
  id: "v1", ticket_no: 12, customer_name: "Carlos", status: "waiting", requested_staff_id: null, served_by_staff_id: null,
  estimated_service_id: "corte", created_at: now, called_at: null, started_at: null, finished_at: null, cancelled_at: null, items: [], ...v,
});
const state = (visits: QueueVisit[]) => ({
  service_date: now.slice(0, 10), now, visits,
  staff: [{ id: "ana", display_name: "Ana", chair_label: "Sillón 1", status: "available", photo_url: null, user_id: "u-ana" }],
});
const services = [{ id: "corte", name: "Corte", priceGs: 50_000, durationMin: 30 }];

function renderQueue(canCharge: boolean) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MyQueue branchId="b1" orgId="o1" staffId="ana" services={services} catalog={[]} canCharge={canCharge} showDaySummary={false} />
    </QueryClientProvider>,
  );
}

describe("Mi fila del barbero", () => {
  it("atiende al siguiente de un toque (llama y empieza)", async () => {
    db.queue = state([visit({})]);
    db.rpc.mockResolvedValue({ data: { id: "v1", ticket_no: 12, customer_name: "Carlos", status: "in_service" }, error: null });
    renderQueue(true);
    fireEvent.click(await screen.findByRole("button", { name: /Atender #12 · Carlos/ }));
    await waitFor(() => expect(db.rpc).toHaveBeenCalledWith("call_next", { _staff: "ana", _start: true }));
  });

  it("con la fila vacía, atiende a un cliente sin número", async () => {
    db.queue = state([]);
    db.rpc.mockResolvedValue({ data: { id: "w1", ticket_no: 3, customer_name: "Cliente", status: "in_service" }, error: null });
    renderQueue(false);
    fireEvent.click(await screen.findByRole("button", { name: /Atender cliente/ }));
    await waitFor(() => expect(db.rpc).toHaveBeenCalledWith("start_walk_in", { _staff: "ana" }));
    expect(screen.queryByRole("button", { name: /Registrar atención/ })).toBeNull();
  });

  it("al terminar elige: enviar a caja (como siempre) o cobrar él", async () => {
    db.queue = state([visit({ status: "in_service", served_by_staff_id: "ana", called_at: now, started_at: now })]);
    db.rpc.mockResolvedValue({ data: { id: "v1", ticket_no: 12, customer_name: "Carlos", status: "pending_payment" }, error: null });
    renderQueue(true);
    const card = await screen.findByRole("article", { name: "Turno actual" });
    expect(within(card).getByRole("button", { name: /Cobrar Gs\. 50\.000/ })).toBeTruthy();
    fireEvent.click(within(card).getByRole("button", { name: /Enviar a caja/ }));
    await waitFor(() => expect(db.rpc).toHaveBeenCalledWith("finish_visit", { _visit: "v1", _items: [{ service_id: "corte" }] }));
    expect(window.localStorage.getItem("glod:barber-finish")).toBe("send");
  });

  it("cobrar desde el celular termina y cobra en un paso", async () => {
    db.queue = state([visit({ status: "in_service", served_by_staff_id: "ana", called_at: now, started_at: now })]);
    db.rpc.mockResolvedValue({ data: { sale_id: "s1", total_gs: 50_000, change_gs: 0, repeated: false }, error: null });
    renderQueue(true);
    fireEvent.click(await screen.findByRole("button", { name: /Cobrar Gs\. 50\.000/ }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Cobrar Gs. 50.000 · Efectivo" }));
    await waitFor(() => expect(db.rpc).toHaveBeenCalledWith("finish_and_charge", expect.objectContaining({
      _visit: "v1", _items: [{ service_id: "corte" }], _payments: [{ method: "cash", amount: 50_000, tendered: null }],
    })));
    await waitFor(() => expect(window.localStorage.getItem("glod:barber-finish")).toBe("charge"));
  });

  it("si el dueño no permite cobrar, solo envía a caja", async () => {
    db.queue = state([visit({ status: "in_service", served_by_staff_id: "ana", called_at: now, started_at: now })]);
    renderQueue(false);
    const card = await screen.findByRole("article", { name: "Turno actual" });
    expect(within(card).queryByRole("button", { name: /Cobrar/ })).toBeNull();
    expect(within(card).getByRole("button", { name: /Enviar a caja/ })).toBeTruthy();
  });
});
