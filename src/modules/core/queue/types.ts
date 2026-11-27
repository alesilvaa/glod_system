import { z } from "zod";

export const VISIT_STATUSES = ["waiting", "called", "in_service", "pending_payment", "done", "cancelled", "no_show"] as const;
export type VisitStatus = (typeof VISIT_STATUSES)[number];
export type StaffStatus = "available" | "busy" | "break" | "off";

const visitSchema = z.object({
  id: z.string(),
  ticket_no: z.number(),
  customer_name: z.string(),
  status: z.enum(VISIT_STATUSES),
  requested_staff_id: z.string().nullable(),
  served_by_staff_id: z.string().nullable(),
  estimated_service_id: z.string().nullable(),
  created_at: z.string(),
  called_at: z.string().nullable(),
  started_at: z.string().nullable(),
  finished_at: z.string().nullable(),
  cancelled_at: z.string().nullable(),
  items: z.array(z.object({ service_id: z.string().nullable(), product_id: z.string().nullable(), qty: z.number() })),
});

const staffSchema = z.object({
  id: z.string(),
  display_name: z.string(),
  chair_label: z.string().nullable(),
  status: z.enum(["available", "busy", "break", "off"]),
  photo_url: z.string().nullable(),
  user_id: z.string().nullable(),
});

export const queueStateSchema = z.object({
  service_date: z.string(),
  now: z.string(),
  visits: z.array(visitSchema),
  staff: z.array(staffSchema),
});

export type QueueVisit = z.infer<typeof visitSchema>;
export type QueueStaff = z.infer<typeof staffSchema>;
export type QueueState = z.infer<typeof queueStateSchema>;

export type ServiceOption = { id: string; name: string; priceGs: number; durationMin: number };
