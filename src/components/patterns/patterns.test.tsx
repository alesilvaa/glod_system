import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { DataTable, normalizeSearch, type DataColumn } from "./data-table";
import { FormDialog } from "./form-dialog";

beforeAll(() => {
  // jsdom no trae matchMedia: simulamos pantalla ancha.
  window.matchMedia = (query: string) => ({
    matches: true, media: query, onchange: null, addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  });
});
afterEach(cleanup);

type Service = { id: string; name: string; price: number };
const data: Service[] = [
  { id: "1", name: "Corte clásico", price: 50_000 },
  { id: "2", name: "Barba completa", price: 30_000 },
  { id: "3", name: "Perfilado de ceja", price: 15_000 },
];
const columns: DataColumn<Service>[] = [
  { accessorKey: "name", header: "Nombre", sortFn: "text" },
  { accessorKey: "price", header: "Precio", meta: { align: "right" } },
];
const table = () => screen.getByRole("table", { name: "Servicios" });
const names = () => within(table()).getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell")[0].textContent);

function renderTable(onRowClick = vi.fn()) {
  render(
    <DataTable data={data} columns={columns} getRowId={(r) => r.id} label="Servicios" onRowClick={onRowClick}
      rowLabel={(r) => `Editar ${r.name}`} mobileRow={(r) => r.name}
      search={{ placeholder: "Buscar servicio", text: (r) => r.name }} initialSort={[{ id: "name", desc: false }]}
      empty={{ title: "Todavía no cargaste servicios" }} />,
  );
  return onRowClick;
}

describe("DataTable", () => {
  it("ordena por la columna pedida y cambia de sentido al volver a tocarla", () => {
    renderTable();
    expect(names()).toEqual(["Barba completa", "Corte clásico", "Perfilado de ceja"]);
    fireEvent.click(within(table()).getByRole("button", { name: /Precio/ }));
    const header = within(table()).getByRole("columnheader", { name: /Precio/ });
    const firstOrder = names();
    fireEvent.click(within(table()).getByRole("button", { name: /Precio/ }));
    expect(names()).toEqual([...firstOrder].reverse());
    expect(["ascending", "descending"]).toContain(header.getAttribute("aria-sort"));
  });

  it("busca sin importar acentos ni mayúsculas, muestra cuántos quedan y limpia", () => {
    renderTable();
    fireEvent.change(screen.getByPlaceholderText("Buscar servicio"), { target: { value: "CLASICO" } });
    expect(names()).toEqual(["Corte clásico"]);
    expect(screen.getByRole("status").textContent).toBe("1 de 3");
    fireEvent.change(screen.getByPlaceholderText("Buscar servicio"), { target: { value: "tintura" } });
    expect(screen.getByText("Nada coincide con la búsqueda")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Limpiar" })[0]);
    expect(names()).toHaveLength(3);
  });

  it("abre la fila con su botón o tocando la fila, pero no al usar el menú de acciones", () => {
    const onRowClick = renderTable();
    fireEvent.click(within(table()).getByRole("button", { name: "Editar Barba completa" }));
    expect(onRowClick).toHaveBeenLastCalledWith(data[1]);
    fireEvent.click(within(table()).getAllByRole("cell")[3]); // precio de la segunda fila
    expect(onRowClick).toHaveBeenLastCalledWith(data[0]);
    expect(onRowClick).toHaveBeenCalledTimes(2);
  });

  it("sin datos muestra el estado vacío con su texto", () => {
    render(<DataTable data={[]} columns={columns} getRowId={(r) => r.id} label="Servicios" mobileRow={(r) => r.name}
      empty={{ title: "Todavía no cargaste servicios" }} />);
    expect(screen.getByText("Todavía no cargaste servicios")).toBeTruthy();
  });

  it("normalizeSearch saca acentos y mayúsculas", () => {
    expect(normalizeSearch("  Andrés ÑANDÚ ")).toBe("andres nandu");
  });
});

describe("FormDialog", () => {
  it("guarda con Enter y, con cambios sin guardar, pide confirmar antes de cerrar", () => {
    const onSubmit = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <FormDialog open onOpenChange={onOpenChange} title="Editar servicio" onSubmit={onSubmit} dirty>
        <input aria-label="Nombre" defaultValue="Corte" />
      </FormDialog>,
    );
    fireEvent.submit(screen.getByLabelText("Nombre").closest("form")!);
    expect(onSubmit).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("Tenés cambios sin guardar");
    fireEvent.click(screen.getByRole("button", { name: "Seguir editando" }));
    expect(screen.queryByRole("alert")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    fireEvent.click(screen.getByRole("button", { name: "Descartar" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("sin cambios cierra directo", () => {
    const onOpenChange = vi.fn();
    render(<FormDialog open onOpenChange={onOpenChange} title="Nuevo servicio" onSubmit={() => {}}><span>campos</span></FormDialog>);
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
