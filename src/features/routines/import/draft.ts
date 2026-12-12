// Borrador de una importación. Sobrevive a una recarga, con su identificador: así no se
// guarda dos veces. Cada cuenta tiene el suyo.
import type { ImportDraft } from "./parse";
import type { Choices } from "./plan";

export type Work = { userId: string; routineId: string; draft: ImportDraft; choices: Choices };

/** La clave de la versión anterior, única para todos; las de ahora añaden la cuenta. */
export const DRAFT_KEY = "gympro:importar";
export const draftKey = (userId: string) => `${DRAFT_KEY}:${userId}`;

export function loadDraft(userId: string, storage?: Storage): Work | null {
  try {
    const box = storage ?? sessionStorage;
    const raw = box.getItem(draftKey(userId)) ?? box.getItem(DRAFT_KEY) ?? "null";
    const work = JSON.parse(raw) as Work | null;
    return work?.userId === userId && Array.isArray(work.draft?.days) ? work : null;
  } catch {
    return null;
  }
}

export function storeDraft(userId: string, work: Work | null, storage?: Storage) {
  try {
    const box = storage ?? sessionStorage;
    if (work) box.setItem(draftKey(userId), JSON.stringify(work));
    else box.removeItem(draftKey(userId));
    // El propio ya está en la clave nueva; el de otra cuenta no se toca.
    const old = JSON.parse(box.getItem(DRAFT_KEY) ?? "null") as { userId?: string } | null;
    if (old?.userId === userId) box.removeItem(DRAFT_KEY);
  } catch {
    // Sin almacenamiento, el borrador solo vive mientras no se recargue.
  }
}
