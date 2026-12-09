import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NavPendingContent, NavPendingProvider, navClick, useNavPending } from "./nav-pending";

const nav = vi.hoisted(() => ({ pathname: "/panel" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));

function Item({ href }: { href: string }) {
  const { pendingHref, start } = useNavPending();
  return (
    <a href={href} aria-current={pendingHref === href ? "page" : undefined}
      onClick={(e) => { e.preventDefault(); navClick(start, nav.pathname, href)({ ...e, defaultPrevented: false }); }}>
      {href}
    </a>
  );
}

function App() {
  return (
    <NavPendingProvider>
      <Item href="/mostrador" />
      <Item href="/panel" />
      <NavPendingContent><p>Página actual</p></NavPendingContent>
    </NavPendingProvider>
  );
}

afterEach(() => { cleanup(); nav.pathname = "/panel"; vi.useRealTimers(); });

describe("navegación del menú con esqueleto", () => {
  it("al tocar otra sección muestra el esqueleto en el acto y marca el ítem; al llegar, vuelve el contenido", () => {
    const { rerender } = render(<App />);
    expect(screen.queryByLabelText("Cargando…")).toBeNull();

    fireEvent.click(screen.getByText("/mostrador"));
    expect(screen.getByLabelText("Cargando…")).toBeTruthy();
    expect(screen.getByText("Página actual").parentElement?.className).toContain("hidden");
    expect(screen.getByText("/mostrador").getAttribute("aria-current")).toBe("page");

    nav.pathname = "/mostrador";
    rerender(<App />);
    expect(screen.queryByLabelText("Cargando…")).toBeNull();
    expect(screen.getByText("Página actual").parentElement?.className).not.toContain("hidden");
  });

  it("tocar la sección en la que ya estás no muestra esqueleto", () => {
    render(<App />);
    fireEvent.click(screen.getByText("/panel"));
    expect(screen.queryByLabelText("Cargando…")).toBeNull();
  });

  it("si la navegación nunca llega, el esqueleto se va solo", () => {
    vi.useFakeTimers();
    render(<App />);
    fireEvent.click(screen.getByText("/mostrador"));
    expect(screen.getByLabelText("Cargando…")).toBeTruthy();
    act(() => { vi.advanceTimersByTime(12_000); });
    expect(screen.queryByLabelText("Cargando…")).toBeNull();
  });

  it("volver con «atrás» a la ruta de origen no revive el esqueleto viejo", () => {
    const { rerender } = render(<App />);
    fireEvent.click(screen.getByText("/mostrador"));
    nav.pathname = "/mostrador";
    rerender(<App />);
    nav.pathname = "/panel";
    rerender(<App />);
    expect(screen.queryByLabelText("Cargando…")).toBeNull();
  });
});
