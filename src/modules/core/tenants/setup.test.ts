import { expect, it } from "vitest";
import { nextStep } from "./setup";

it("el próximo paso es el primero que falta, en orden", () => {
  const none = { staff: false, visit: false, cash: false, sale: false, qr: false };
  expect(nextStep(none)?.key).toBe("staff");
  expect(nextStep({ ...none, staff: true })?.key).toBe("visit");
  expect(nextStep({ ...none, staff: true, visit: true, sale: true })?.key).toBe("cash");
  expect(nextStep({ staff: true, visit: true, cash: true, sale: true, qr: true })).toBeNull();
});
