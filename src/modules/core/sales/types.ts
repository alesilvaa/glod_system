export type CatalogItem = {
  type: "service" | "product";
  id: string;
  name: string;
  priceGs: number;
  /** Solo productos con control de stock: unidades en la sucursal. null = no controla. */
  stock: number | null;
};

export type CartLine = {
  key: string;
  type: "service" | "product";
  id: string;
  name: string;
  unitPriceGs: number;
  qty: number;
  staffId: string | null;
};

export type PaymentRow = { method: "cash" | "transfer" | "qr" | "card"; amountGs: number | null; tenderedGs: number | null };
