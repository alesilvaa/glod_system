import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { StepShell } from "./auth-shell";
import { BusinessStep, ConfirmCodeForm, StarterTeamForm, toSlug } from "./onboarding-forms";

const actions = vi.hoisted(() => ({
  signUp: vi.fn(), verifySignupCode: vi.fn(), resendSignupCode: vi.fn(), restartSignup: vi.fn(),
  createBusiness: vi.fn(), checkSlug: vi.fn(), saveStarterTeam: vi.fn(),
}));
const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("../onboarding-actions", () => actions);
vi.mock("next/navigation", () => ({ useRouter: () => router }));

beforeEach(() => {
  for (const fn of Object.values(actions)) fn.mockReset();
  router.push.mockReset();
  actions.checkSlug.mockResolvedValue(true);
  actions.saveStarterTeam.mockResolvedValue({ ok: true });
  actions.resendSignupCode.mockResolvedValue({ ok: true });
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("Marco del registro", () => {
  it("marca el paso actual y dice «Paso N de 4» con su nombre", () => {
    render(<StepShell step={2} title="Tu barbería"><p>contenido</p></StepShell>);
    expect(screen.getByText("Paso 2 de 4 · Tu barbería")).toBeTruthy();
    const steps = within(screen.getByRole("list", { name: "Pasos del registro" })).getAllByRole("listitem");
    expect(steps).toHaveLength(4);
    expect(steps[1].getAttribute("aria-current")).toBe("step");
    expect(steps[0].textContent).toContain("(hecho)");
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("2");
  });
});

describe("Paso 2 · Tu barbería", () => {
  it("arma el enlace solo, sin acentos, y avisa si está libre", async () => {
    render(<BusinessStep siteHost="glod.test" />);
    fireEvent.change(screen.getByLabelText("Nombre de tu barbería"), { target: { value: "Barbería Ñandú" } });
    expect(screen.getAllByText("barberia-nandu").length).toBeGreaterThan(0);
    await waitFor(() => expect(actions.checkSlug).toHaveBeenCalledWith("barberia-nandu"));
    expect(await screen.findByText("Disponible")).toBeTruthy();
    // La vista previa del cliente muestra el nombre
    expect(screen.getByText("Así te ven tus clientes al escanear el QR").closest("figure")!.textContent).toContain("Barbería Ñandú");
  });

  it("el nombre del local solo se pide con más de un local", () => {
    render(<BusinessStep siteHost="glod.test" />);
    expect(screen.queryByLabelText("¿Cómo se llama este local?")).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: /Más de uno/ }));
    expect(screen.getByLabelText("¿Cómo se llama este local?")).toBeTruthy();
    expect((document.querySelector('input[name="locales"]') as HTMLInputElement).value).toBe("varios");
  });

  it("«Cambiar» deja editar el enlace y lo limpia", () => {
    render(<BusinessStep siteHost="glod.test" />);
    fireEvent.change(screen.getByLabelText("Nombre de tu barbería"), { target: { value: "Gus" } });
    fireEvent.click(screen.getByRole("button", { name: "Cambiar" }));
    fireEvent.change(screen.getByLabelText("Enlace"), { target: { value: "Gus Peluquería Centro" } });
    expect((screen.getByLabelText("Enlace") as HTMLInputElement).value).toBe("gus-peluqueria-centro");
  });

  it("toSlug saca acentos, espacios y símbolos", () => {
    expect(toSlug("  Peluquería Ñandú & Co. ")).toBe("peluqueria-nandu-co");
  });
});

describe("Paso 3 · Tu equipo", () => {
  it("sugiere al dueño como barbero; sin nadie no deja seguir; guarda y va a «Cómo se usa»", async () => {
    render(<StarterTeamForm maxStaff={3} ownerName="Gustavo" />);
    expect((screen.getByLabelText("Tu nombre como barbero") as HTMLInputElement).value).toBe("Gustavo");
    const next = screen.getByRole("button", { name: "Guardar y seguir" });
    expect(next).toHaveProperty("disabled", false);

    fireEvent.click(screen.getByLabelText("Yo también corto"));
    expect(next).toHaveProperty("disabled", true);
    expect(screen.getByRole("status").textContent).toContain("Sumá al menos un barbero");

    fireEvent.click(screen.getByRole("button", { name: /Agregar barbero/ }));
    fireEvent.change(screen.getByLabelText("Nombre del barbero 1"), { target: { value: "Lito" } });
    fireEvent.click(screen.getByLabelText("Incluir Barba"));
    fireEvent.click(next);
    await waitFor(() => expect(actions.saveStarterTeam).toHaveBeenCalledWith({
      barbers: ["Lito"],
      services: [{ name: "Corte", priceGs: 50_000, durationMin: 30 }, { name: "Corte + barba", priceGs: 70_000, durationMin: 45 }],
    }));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/empezar/listo"));
  });

  it("respeta el límite de barberos del plan", () => {
    render(<StarterTeamForm maxStaff={2} ownerName="Gustavo" />);
    fireEvent.click(screen.getByRole("button", { name: /Agregar barbero/ }));
    expect(screen.queryByRole("button", { name: /Agregar barbero/ })).toBeNull();
  });
});

describe("Paso 1 · Código del correo", () => {
  it("deja solo números y habilita «Mandar otro código» después de 60 s", async () => {
    vi.useFakeTimers();
    render(<ConfirmCodeForm email="gus@test.local" />);
    const input = screen.getByLabelText("Código") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "12a 34-56" } });
    expect(input.value).toBe("123456");
    expect(screen.getByRole("button", { name: "Pedir otro en 60 s" })).toHaveProperty("disabled", true);
    for (let i = 0; i < 60; i++) await act(async () => { vi.advanceTimersByTime(1000); });
    const resend = screen.getByRole("button", { name: "Mandar otro código" });
    expect(resend).toHaveProperty("disabled", false);
    vi.useRealTimers();
    fireEvent.click(resend);
    await waitFor(() => expect(actions.resendSignupCode).toHaveBeenCalledTimes(1));
  });
});
