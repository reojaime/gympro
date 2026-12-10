/** El texto que la persona copia y envía a Gemini (sirve igual en ChatGPT o Claude). */
import { EQUIPMENT, LOAD_TYPES, MUSCLES, type Exercise } from "../../exercises/catalog.ts";

const codes = (labels: Record<string, string>) =>
  Object.entries(labels)
    .map(([code, label]) => `${code} (${label.toLowerCase()})`)
    .join(", ");

const EXAMPLE = `{
  "format": "gympro.routine",
  "version": 1,
  "name": "Torso y pierna",
  "notes": "",
  "days": [
    {
      "name": "Día 1 - Torso",
      "notes": "",
      "exercises": [
        {
          "name": "Press de banca con barra",
          "sets": 4,
          "reps_min": 6,
          "reps_max": 10,
          "weight_kg": null,
          "rest_seconds": 120,
          "rir": 2,
          "rpe": null,
          "notes": ""
        }
      ]
    }
  ]
}`;

export function buildPrompt(exercises: Exercise[]) {
  const list = exercises
    .map((exercise) => `- ${exercise.name}`)
    .sort((a, b) => a.localeCompare(b, "es"))
    .join("\n");
  return `Eres mi entrenador personal. Crea una rutina de gimnasio para mí.

Mi objetivo: [por ejemplo, ganar músculo]
Días por semana: [por ejemplo, 4]
Nivel: [principiante / intermedio / avanzado]
Duración de cada sesión: [por ejemplo, 60 minutos]
Material disponible: [por ejemplo, gimnasio completo]
Lesiones o ejercicios que quiero evitar: [ninguno]

Si te adjunto mi historial exportado de GYMPRO, tenlo en cuenta.

Voy a importar tu respuesta en la aplicación GYMPRO, así que responde ÚNICAMENTE con un bloque de código JSON, sin texto antes ni después, con esta estructura:

\`\`\`json
${EXAMPLE}
\`\`\`

Reglas del formato:
- "format" es siempre "gympro.routine" y "version" siempre 1.
- Como máximo 14 días y 40 ejercicios por día. El orden de las listas es el orden de entrenamiento.
- "name" (rutina, día y ejercicio): máximo 80 caracteres. "notes": texto breve en español, o "".
- "sets": número entero de series, de 1 a 20.
- "reps_min" y "reps_max": enteros de 1 a 1000. Para repeticiones fijas, el mismo número en los dos.
- "weight_kg": siempre en kilos (0 a 1000). En ejercicios de peso corporal es el lastre añadido; en ejercicios asistidos es la ayuda de la máquina.
- "rest_seconds": descanso en segundos (0 a 3600).
- "rir" (0 a 10, repeticiones en reserva) o "rpe" (1 a 10, esfuerzo percibido). Usa uno y deja el otro en null.
- No inventes datos. Si un valor no lo has decidido o no sale de mi historial, pon null. En particular, no inventes mis pesos.
- Superseries, drop sets, series al fallo, tempo y otras técnicas: explícalas en "notes". No añadas campos nuevos.

Nombres de los ejercicios:
- Usa EXACTAMENTE los nombres de la lista de abajo siempre que el ejercicio esté en ella.
- No sustituyas uno por otro parecido: barra, mancuernas, máquina, polea y asistido son ejercicios distintos.
- Solo si necesitas uno que no está, escribe su nombre en español y añade estos tres campos:
  "muscle": ${codes(MUSCLES)}
  "equipment": ${codes(EQUIPMENT)}
  "load_type": ${codes(LOAD_TYPES)}

Lista de ejercicios de GYMPRO:
${list}
`;
}
