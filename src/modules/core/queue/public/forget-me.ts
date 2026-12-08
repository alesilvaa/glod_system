"use server";

import { cookies } from "next/headers";
import { CUSTOMER_COOKIE } from "./customer-cookie";

/** "No soy yo": olvida el nombre y el celular guardados en este celular. */
export async function forgetMe(): Promise<void> {
  (await cookies()).delete(CUSTOMER_COOKIE);
}
