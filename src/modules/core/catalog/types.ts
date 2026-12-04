export type ServiceRow = {
  id: string;
  name: string;
  priceGs: number;
  durationMin: number;
  commissionPct: number | null;
  active: boolean;
};

export type ProductRow = {
  id: string;
  name: string;
  priceGs: number;
  costGs: number;
  commissionPct: number | null;
  trackStock: boolean;
  minStock: number;
  active: boolean;
  /** Stock en la sucursal actual. */
  qty: number;
};

export type StaffRow = {
  id: string;
  displayName: string;
  chairLabel: string | null;
  branchId: string;
  branchName: string;
  commissionPct: number;
  active: boolean;
  photoPath: string | null;
  photoUrl: string | null;
  hasLogin: boolean;
};

/** Un movimiento del historial de stock (list_stock_movements). */
export type StockMovement = {
  id: number;
  created_at: string;
  qty_delta: number;
  reason: "purchase" | "adjust" | "sale" | "void";
  note: string | null;
  by: string | null;
  qty_after: number;
  ticket_no: number | null;
};

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };
