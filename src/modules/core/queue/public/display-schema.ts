import { z } from "zod";

/** Estado de la TV (get_display_state). Compartido entre el servidor y el cliente. */
const person = z.object({ ticket_no: z.number(), name: z.string(), staff: z.string().nullable(), chair: z.string().nullable(), photo_url: z.string().nullable() });
export const displaySchema = z.object({
  org_name: z.string(), branch_name: z.string(), slug: z.string(), qr_enabled: z.boolean(), now: z.string(),
  calling: z.array(person), in_service: z.array(person), waiting_count: z.number(),
  next: z.array(z.object({ ticket_no: z.number(), name: z.string(), staff: z.string().nullable(), wait_min: z.number() })),
});
export type DisplayState = z.infer<typeof displaySchema>;
