import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { TeamView, type Member } from "./team-view";
import { SettingsView, type BranchRow } from "./settings-view";

const team = vi.hoisted(() => ({
  inviteMember: vi.fn(), revokeInvitation: vi.fn(), saveMember: vi.fn(), removeMember: vi.fn(),
}));
const settings = vi.hoisted(() => ({
  saveBusiness: vi.fn(), saveSettings: vi.fn(), saveBranch: vi.fn(), regenerateTvLink: vi.fn(),
}));
vi.mock("../team-actions", () => team);
vi.mock("../settings-actions", () => settings);
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

beforeAll(() => {
  // jsdom no trae matchMedia: simulamos pantalla ancha (tabla y ventanas centradas).
  window.matchMedia = (query: string) => ({
    matches: true, media: query, onchange: null, addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  });
});
beforeEach(() => {
  for (const fn of [...Object.values(team), ...Object.values(settings)]) fn.mockReset().mockResolvedValue({ ok: true });
});
afterEach(cleanup);

const branches = [{ id: "b1", name: "Casa Central" }, { id: "b2", name: "Lambaré" }];
const member = (over: Partial<Member>): Member => ({
  id: "m", user_id: "u", role: "barber", branch_ids: null, email: "x@test.local", name: null,
  member_since: "2026-11-01T12:00:00Z", last_sign_in_at: null, staff: null, is_me: false, ...over,
});
const members: Member[] = [
  member({ id: "m1", user_id: "u1", role: "owner", email: "dueno@gus.test", name: "Gustavo", is_me: true }),
  member({ id: "m2", user_id: "u2", role: "reception", email: "cajera@gus.test", name: "Lucía", branch_ids: ["b2"] }),
  member({ id: "m3", user_id: "u3", role: "barber", email: "andres@gus.test", name: "Andrés", branch_ids: ["b1"], staff: { id: "s1", name: "Andrés", branch_id: "b1" } }),
];

function renderTeam(isOwner = true) {
  render(<TeamView orgName="Gus" siteUrl="http://localhost:3000" members={members} invitations={[]} branches={branches} isOwner={isOwner} managerAllowed
    staff={[{ id: "s1", name: "Andrés", branchId: "b1", userId: "u3" }, { id: "s2", name: "Julio", branchId: "b1", userId: null }]} />);
}
const teamTable = () => screen.getByRole("table", { name: "Equipo" });

describe("Usuarios", () => {
  it("una invitación pendiente se comparte por WhatsApp con su enlace (el correo puede no llegar)", () => {
    render(<TeamView orgName="Gus" siteUrl="https://glod.app" members={members} branches={branches} isOwner managerAllowed staff={[]}
      invitations={[{ id: "i1", email: "nueva@gus.test", role: "reception", created_at: "2026-12-01T12:00:00Z",
        expires_at: "2026-12-08T12:00:00Z", branch_ids: null, staff_id: null, token: "tok123" }]} />);
    const link = screen.getByRole("link", { name: /WhatsApp/ });
    const text = decodeURIComponent(link.getAttribute("href")!.split("text=")[1]);
    expect(text).toContain("https://glod.app/invitacion/tok123");
    expect(text).toContain("nueva@gus.test");
    expect(screen.getByText("¿Qué puede hacer cada rol?")).toBeTruthy();
  });

  it("lista el equipo en tabla y filtra por rol", () => {
    renderTeam();
    expect(within(teamTable()).getAllByRole("row")).toHaveLength(4);
    fireEvent.change(screen.getByLabelText("Filtrar por rol"), { target: { value: "barber" } });
    expect(within(teamTable()).getAllByRole("row")).toHaveLength(2);
    expect(teamTable().textContent).toContain("Andrés");
    expect(screen.getByRole("status").textContent).toBe("1 de 3");
  });

  it("la ficha se abre en una ventana; sumar todas las sucursales guarda «todas»", async () => {
    renderTeam();
    fireEvent.click(within(teamTable()).getByRole("button", { name: "Ver ficha de Lucía" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("checkbox", { name: "Lambaré" })).toHaveProperty("checked", true);
    expect(within(dialog).getByRole("button", { name: "Guardar cambios" })).toHaveProperty("disabled", true);
    fireEvent.click(within(dialog).getByRole("checkbox", { name: "Casa Central" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(team.saveMember).toHaveBeenCalledWith({ membershipId: "m2", role: "reception", branchIds: null }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("al dueño (o a uno mismo) no se lo puede quitar; a los demás sí, con confirmación", async () => {
    renderTeam();
    fireEvent.click(within(teamTable()).getByRole("button", { name: "Ver ficha de Gustavo" }));
    expect(screen.getByLabelText("Rol")).toHaveProperty("disabled", true);
    expect(screen.queryByRole("button", { name: /Quitar del equipo/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));

    fireEvent.click(within(teamTable()).getByRole("button", { name: "Ver ficha de Andrés" }));
    fireEvent.click(screen.getByRole("button", { name: /Quitar del equipo/ }));
    expect(screen.getByRole("dialog").textContent).toContain("¿Quitar a Andrés?");
    fireEvent.click(screen.getByRole("button", { name: "Sí, quitar" }));
    await waitFor(() => expect(team.removeMember).toHaveBeenCalledWith("m3"));
  });

  it("invitar: correo, rol y sucursales en una ventana", async () => {
    renderTeam();
    fireEvent.click(screen.getByRole("button", { name: /Invitar persona/ }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("button", { name: "Mandar invitación" })).toHaveProperty("disabled", true);
    fireEvent.change(within(dialog).getByLabelText("Correo"), { target: { value: "nueva@test.local" } });
    fireEvent.change(within(dialog).getByLabelText("Rol"), { target: { value: "reception" } });
    fireEvent.click(within(dialog).getByRole("checkbox", { name: "Casa Central" }));
    fireEvent.click(within(dialog).getByRole("checkbox", { name: "Lambaré" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Mandar invitación" }));
    await waitFor(() => expect(team.inviteMember).toHaveBeenCalledWith({ email: "nueva@test.local", role: "reception", branchIds: ["b2"], staffId: null }));
  });

  it("el encargado no invita ni cambia roles", () => {
    renderTeam(false);
    expect(screen.queryByRole("button", { name: /Invitar persona/ })).toBeNull();
    fireEvent.click(within(teamTable()).getByRole("button", { name: "Ver ficha de Lucía" }));
    expect(screen.getByLabelText("Rol")).toHaveProperty("disabled", true);
    expect(screen.getByText("Solo el dueño cambia rol y sucursales.")).toBeTruthy();
  });
});

const branchRows: BranchRow[] = [
  { id: "b1", name: "Casa Central", address: "Av. España 1234", active: true, qrCheckinEnabled: true, displayToken: "tok1" },
  { id: "b2", name: "Lambaré", address: null, active: false, qrCheckinEnabled: false, displayToken: "tok2" },
];
function renderSettings(maxBranches = 1) {
  render(<SettingsView orgName="Gus Peluquería" contactPhone={null} slug="gus" siteUrl="https://glod.test" maxBranches={maxBranches}
    features={{ commissions: true }} branches={branchRows}
    settings={{ commissionMode: "none", barberCanCharge: false, maxActiveTicketsPerPhone: 2 }} />);
}

describe("Configuración", () => {
  it("«Guardar ajustes» se habilita con un cambio y guarda el modo de comisión", async () => {
    renderSettings();
    const save = screen.getByRole("button", { name: "Guardar ajustes" });
    expect(save).toHaveProperty("disabled", true);
    fireEvent.click(screen.getByRole("switch", { name: "Usar comisiones (porcentaje)" }));
    expect(save).toHaveProperty("disabled", false);
    fireEvent.click(save);
    await waitFor(() => expect(settings.saveSettings).toHaveBeenCalledWith({ commissionMode: "percentage", barberCanCharge: false, maxActiveTicketsPerPhone: 2 }));
  });

  it("sucursales en tabla: tocar una abre su ventana; en el límite del plan no se agrega otra", async () => {
    renderSettings(1);
    const table = screen.getByRole("table", { name: "Sucursales" });
    expect(within(table).getAllByRole("row")).toHaveLength(3);
    expect(screen.getByRole("button", { name: /Agregar sucursal/ })).toHaveProperty("disabled", true);
    expect(screen.getByText(/Cambiá de plan para sumar más/)).toBeTruthy();

    fireEvent.click(within(table).getByRole("button", { name: "Editar Casa Central" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Dirección (opcional)"), { target: { value: "Mcal. López 100" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Guardar cambios" }));
    await waitFor(() => expect(settings.saveBranch).toHaveBeenCalledWith({ id: "b1", name: "Casa Central", address: "Mcal. López 100", active: true, qrCheckinEnabled: true }));
  });

  it("renovar el enlace de TV pide confirmación", async () => {
    renderSettings(3);
    fireEvent.click(within(screen.getByRole("table", { name: "Sucursales" })).getByRole("button", { name: "Acciones: Casa Central" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Renovar enlace de TV" }));
    fireEvent.click(await screen.findByRole("button", { name: "Renovar enlace" }));
    await waitFor(() => expect(settings.regenerateTvLink).toHaveBeenCalledWith("b1"));
  });
});
