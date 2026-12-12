import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import {
  accountCookieOptions,
  ACCOUNT_COOKIE,
  markOwner,
  newAccountMark,
} from "@/features/auth/account-mark";
import { getUser } from "@/features/auth/session";

/**
 * Pone la marca de cuenta de acuerdo con la sesión de verdad y sigue. Es la salida
 * de la pantalla «Esta sesión ya no está abierta» si ambas se descuadraran.
 */
export async function GET(request: NextRequest) {
  const user = await getUser();
  const store = await cookies();
  const mark = store.get(ACCOUNT_COOKIE)?.value;
  // Si ya está bien se deja: cambiarla haría descartar las páginas en camino.
  const right = user ? Boolean(mark) && markOwner(mark!) === user.id : mark === "";
  if (!right) store.set(ACCOUNT_COOKIE, user ? newAccountMark(user.id) : "", accountCookieOptions);
  const response = NextResponse.redirect(new URL(user ? "/inicio" : "/login", request.url), 303);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
