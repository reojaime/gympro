import { redirect } from "next/navigation";
import { userDb } from "@/lib/user-db";
import { OTHER_ACCOUNT_PATH, OWNER_FIELD } from "./owner";

/**
 * Como `userDb`, pero solo si la pantalla que lo pide es de la cuenta abierta. null:
 * no hay que hacer nada. Sin dueño (código antiguo) tampoco se hace nada.
 */
export async function ownerDb(owner: unknown) {
  const db = await userDb();
  return db.user.id === owner ? db : null;
}

/** Para formularios: si la pantalla es de otra cuenta, lleva a la de ahora con un aviso. */
export async function formDb(formData: FormData) {
  return (await ownerDb(formData.get(OWNER_FIELD))) ?? redirect(OTHER_ACCOUNT_PATH);
}
