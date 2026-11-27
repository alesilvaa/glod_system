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

export type CatalogData = {
  services: ServiceRow[];
  products: ProductRow[];
  staff: StaffRow[];
};

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };
