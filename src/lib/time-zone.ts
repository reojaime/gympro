import { cookies } from "next/headers";
import { safeTimeZone } from "./dates";

/** La zona horaria del dispositivo, que el navegador deja en una cookie. */
export async function getTimeZone() {
  return safeTimeZone((await cookies()).get("tz")?.value);
}
