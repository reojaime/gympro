/**
 * Convierte lo que pega el usuario (JSON o CSV, escrito por una IA o a mano) en un
 * borrador editable. Es contenido no fiable: solo se leen los campos conocidos, se
 * trata siempre como texto y nunca decide propietarios, identificadores ni permisos.
 * Los valores se guardan como texto y se validan igual que en la edición manual.
 */
import { EQUIPMENT, MUSCLES, normalize } from "../../exercises/catalog.ts";
import type { Equipment, LoadType, Muscle } from "../../exercises/catalog.ts";

export const MAX_BYTES = 200 * 1024;
export const MAX_DAYS = 14;
export const MAX_PER_DAY = 40;

export type Targets = {
  target_sets: string;
  target_reps_min: string;
  target_reps_max: string;
  target_weight_kg: string;
  rest_seconds: string;
  target_rir: string;
  target_rpe: string;
  notes: string;
};
export type ImportExercise = {
  name: string;
  targets: Targets;
  load_type: LoadType | null;
  muscle: Muscle | null;
  equipment: Equipment | null;
  warnings: string[];
};
export type ImportDay = { name: string; exercises: ImportExercise[] };
export type ImportDraft = { name: string; notes: string; days: ImportDay[]; warnings: string[] };
export type ParseResult = { ok: true; draft: ImportDraft } | { ok: false; error: string };

class ImportError extends Error {}
const fail = (message: string): never => {
  throw new ImportError(message);
};

type Raw = Record<string, unknown>;
const isObject = (value: unknown): value is Raw =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function clean(text: string) {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, "")
    .trim();
}

function toText(value: unknown): string {
  if (value === null || value === undefined) return "";
  return clean(typeof value === "object" ? JSON.stringify(value) : String(value));
}

const ROOT_FIELDS = ["format", "version", "name", "notes", "days"];
const DAY_FIELDS = ["name", "notes", "exercises"];
const EXERCISE_FIELDS = [
  "name", "sets", "reps", "reps_min", "reps_max", "weight_kg", "rest_seconds",
  "rir", "rpe", "notes", "load_type", "muscle", "equipment",
];
/** Campos que un archivo no puede decidir: se ignoran siempre. */
const FORBIDDEN =
  /^(id|uuid|slug|position|owner\w*|user\w*|\w+_id|\w+Id|roles?|permissions?|password|contrase\w*|token|secret|key|api_?key|is_\w+|created_at|updated_at)$/i;

/** Lo desconocido no se pierde: se devuelve como líneas de nota, con su aviso. */
function extras(source: Raw, known: string[], warnings: string[]) {
  const lines: string[] = [];
  const kept: string[] = [];
  for (const [key, value] of Object.entries(source)) {
    if (known.includes(key)) continue;
    const name = toText(key).slice(0, 40);
    if (FORBIDDEN.test(key)) {
      warnings.push(`Se ha ignorado «${name}»: los identificadores y permisos los decide GYMPRO.`);
      continue;
    }
    const text = toText(value);
    if (!text) continue;
    kept.push(name);
    lines.push(`${name}: ${text}`);
  }
  if (kept.length) {
    warnings.push(`GYMPRO no tiene un campo para «${kept.join("», «")}». Lo he copiado en las notas.`);
  }
  return lines;
}

const TECHNIQUES =
  /super ?series?|superset|bi ?series?|tri ?series?|drop ?sets?|series? descendentes?|rest[- ]?pause|al fallo|amrap|\btempo\b|cluster|circuito|pir[aá]mide/i;

const LOAD_WORDS: Record<string, LoadType> = {
  external: "external",
  "carga externa": "external",
  bodyweight: "bodyweight",
  "peso corporal": "bodyweight",
  lastre: "bodyweight",
  "lastre adicional": "bodyweight",
  assisted: "assisted",
  asistido: "assisted",
  asistencia: "assisted",
};

/** Admite el código ("back") o el nombre en español ("Espalda"). */
function code<T extends string>(value: unknown, labels: Record<T, string>): T | null {
  const wanted = normalize(toText(value));
  const found = (Object.keys(labels) as T[]).find(
    (key) => key === wanted || normalize(labels[key]) === wanted,
  );
  return found ?? null;
}

function readExercise(raw: unknown, where: string): ImportExercise {
  if (!isObject(raw)) return fail(`${where} no tiene el formato correcto.`);
  const warnings: string[] = [];
  const name = toText(raw.name);
  const notes = toText(raw.notes);

  let min = toText(raw.reps_min);
  let max = toText(raw.reps_max);
  const reps = toText(raw.reps);
  if (!min && !max && reps) {
    const range = /^(\d+)\s*(?:-|–|a)\s*(\d+)$/.exec(reps);
    [min, max] = range ? [range[1], range[2]] : [reps, reps];
  }

  const loadWord = normalize(toText(raw.load_type));
  const load_type = Object.hasOwn(LOAD_WORDS, loadWord) ? LOAD_WORDS[loadWord] : null;
  if (loadWord && !load_type) {
    warnings.push(`No entiendo el tipo de carga «${toText(raw.load_type).slice(0, 40)}».`);
  }

  const technique = TECHNIQUES.exec(`${name} ${notes}`);
  if (technique) {
    warnings.push(
      `GYMPRO no gestiona «${technique[0]}» automáticamente: tendrás que seguirlo por tu cuenta.`,
    );
  }
  const extra = extras(raw, EXERCISE_FIELDS, warnings);

  return {
    name,
    targets: {
      target_sets: toText(raw.sets),
      target_reps_min: min,
      target_reps_max: max,
      target_weight_kg: toText(raw.weight_kg),
      rest_seconds: toText(raw.rest_seconds),
      target_rir: toText(raw.rir),
      target_rpe: toText(raw.rpe),
      notes: [notes, ...extra].filter(Boolean).join("\n"),
    },
    load_type,
    muscle: code(raw.muscle, MUSCLES),
    equipment: code(raw.equipment, EQUIPMENT),
    warnings,
  };
}

function readRoutine(raw: unknown): ImportDraft {
  if (!isObject(raw) || raw.format !== "gympro.routine") {
    return fail(
      'Esto no es una rutina de GYMPRO: falta "format": "gympro.routine". Pídela con el prompt de GYMPRO.',
    );
  }
  if (Number(raw.version) !== 1) return fail("GYMPRO solo entiende la versión 1 del formato.");
  if (!Array.isArray(raw.days) || !raw.days.length) {
    return fail("La rutina no tiene días de entrenamiento.");
  }
  if (raw.days.length > MAX_DAYS) return fail(`Una rutina admite como máximo ${MAX_DAYS} días.`);

  const warnings: string[] = [];
  const dayNotes: string[] = [];
  const days = raw.days.map((day: unknown, index): ImportDay => {
    const where = `El día ${index + 1}`;
    if (!isObject(day)) return fail(`${where} no tiene el formato correcto.`);
    if (!Array.isArray(day.exercises)) return fail(`${where} no tiene una lista de ejercicios.`);
    if (day.exercises.length > MAX_PER_DAY) {
      return fail(`${where} tiene más de ${MAX_PER_DAY} ejercicios.`);
    }
    const name = toText(day.name) || `Día ${index + 1}`;
    const notes = [toText(day.notes), ...extras(day, DAY_FIELDS, warnings)].filter(Boolean);
    if (notes.length) dayNotes.push(`${name}: ${notes.join("\n")}`);
    return {
      name,
      exercises: day.exercises.map((item: unknown, position) =>
        readExercise(item, `El ejercicio ${position + 1} del día ${index + 1}`),
      ),
    };
  });
  if (!days.some((day) => day.exercises.length)) return fail("La rutina no tiene ningún ejercicio.");
  if (dayNotes.length) {
    warnings.push("Las notas de cada día se guardan en las notas de la rutina.");
  }
  const rootExtra = extras(raw, ROOT_FIELDS, warnings);

  return {
    name: toText(raw.name),
    notes: [[toText(raw.notes), ...rootExtra].filter(Boolean).join("\n"), ...dayNotes]
      .filter(Boolean)
      .join("\n\n"),
    days,
    warnings,
  };
}

// ------------------------------------------------------------------ CSV

const COLUMNS: Record<string, string> = {
  rutina: "_routine",
  dia: "_day",
  ejercicio: "name",
  series: "sets",
  reps: "reps",
  repeticiones: "reps",
  reps_min: "reps_min",
  reps_max: "reps_max",
  peso_kg: "weight_kg",
  descanso_s: "rest_seconds",
  rir: "rir",
  rpe: "rpe",
  notas: "notes",
  tipo_carga: "load_type",
  musculo: "muscle",
  material: "equipment",
};

function splitCsv(text: string, separator: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (text[i + 1] === '"') cell += text[++i];
      else quoted = false;
    } else if (char === '"' && !cell.trim()) {
      quoted = true;
      cell = "";
    } else if (char === separator) {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (char !== "\r") {
      cell += char;
    }
  }
  if (quoted) return fail("El CSV tiene unas comillas sin cerrar.");
  row.push(cell);
  rows.push(row);
  return rows.filter((cells) => cells.some((value) => value.trim()));
}

const firstLine = (text: string) => normalize(text.split("\n", 1)[0] ?? "");
const looksLikeCsv = (text: string) => /rutina.*[,;].*ejercicio/.test(firstLine(text));

function readCsv(text: string): ImportDraft {
  const header = firstLine(text);
  const separator = header.split(";").length > header.split(",").length ? ";" : ",";
  const [titles, ...rows] = splitCsv(text, separator);
  const keys = titles.map((title) => {
    const name = normalize(title);
    return Object.hasOwn(COLUMNS, name) ? COLUMNS[name] : name;
  });
  const missing = [
    ["_routine", "rutina"],
    ["_day", "dia"],
    ["name", "ejercicio"],
    ["sets", "series"],
    ...(keys.includes("reps") ? [] : [["reps_min", "reps_min"], ["reps_max", "reps_max"]]),
  ].filter(([key]) => !keys.includes(key));
  if (missing.length) {
    return fail(`Al CSV le faltan estas columnas: ${missing.map(([, title]) => title).join(", ")}.`);
  }
  if (!rows.length) return fail("El CSV no tiene ningún ejercicio.");

  const days = new Map<string, Raw[]>();
  let routine = "";
  for (const cells of rows) {
    const values: Raw = Object.fromEntries(
      keys.map((key, i) => [key, (cells[i] ?? "").trim()]).filter(([key, value]) => key && value),
    );
    const { _routine, _day, ...exercise } = values;
    const name = toText(_routine);
    if (name && routine && name !== routine) {
      return fail("El archivo debe contener una sola rutina.");
    }
    routine ||= name;
    const day = toText(_day) || "Día 1";
    days.set(day, [...(days.get(day) ?? []), exercise]);
  }
  return readRoutine({
    format: "gympro.routine",
    version: 1,
    name: routine,
    days: [...days].map(([name, exercises]) => ({ name, exercises })),
  });
}

// ------------------------------------------------------------------ Entrada

/** Las IA suelen responder con un bloque ``` y alguna frase alrededor. */
function extract(text: string) {
  const blocks = [...text.matchAll(/```[a-z]*[^\S\n]*\n([\s\S]*?)```/gi)].map((m) => m[1].trim());
  const block =
    blocks.find((b) => b.includes("gympro.routine")) ??
    blocks.find((b) => b.startsWith("{") || looksLikeCsv(b));
  if (block) return block;
  if (!text.startsWith("{") && text.includes('"gympro.routine"')) {
    return text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
  }
  return text;
}

export function parseImport(input: string): ParseResult {
  try {
    if (input.length > MAX_BYTES || new TextEncoder().encode(input).length > MAX_BYTES) {
      return fail("El contenido es demasiado grande (máximo 200 KB).");
    }
    const text = extract(input.replace(/^﻿/, "").replace(/\r\n?/g, "\n").trim());
    if (!text) return fail("Pega primero el contenido de la rutina.");
    if (looksLikeCsv(text)) return { ok: true, draft: readCsv(text) };
    if (!text.startsWith("{") && !text.startsWith("[")) {
      return fail("No reconozco el contenido. Pega el JSON que te ha dado la IA o elige un CSV.");
    }
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      return fail(
        "El JSON está incompleto o tiene un error. Cópialo entero con el botón de copiar de la respuesta.",
      );
    }
    return { ok: true, draft: readRoutine(raw) };
  } catch (error) {
    if (error instanceof ImportError) return { ok: false, error: error.message };
    throw error;
  }
}

