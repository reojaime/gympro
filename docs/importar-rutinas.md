# Importar rutinas en GYMPRO

Crea la rutina con Gemini (sirve igual ChatGPT o Claude) y métela en GYMPRO sin escribir cada ejercicio.
GYMPRO no se conecta con ninguna IA: tú copias y pegas.

## Cómo se usa
1. En GYMPRO: **Rutinas → Importar rutina desde IA → Copiar prompt para Gemini**.
2. Pégalo en Gemini, cambia lo que está entre `[corchetes]` y envíalo. Si quieres que tenga en cuenta tus marcas, adjunta tu historial (**Historial → Exportar**).
3. Copia la respuesta entera.
4. En GYMPRO, pégala y pulsa **Revisar rutina** (o elige un archivo JSON o CSV).
5. Resuelve los ejercicios que no reconozca: elige uno existente, crea uno propio o no lo importes.
6. Corrige lo que quieras y pulsa **Guardar rutina**. Hasta entonces no se guarda nada.

## Qué garantiza
- Siempre crea una rutina **nueva**. No cambia otras rutinas ni el historial.
- Si el ejercicio ya existe, usa el mismo: conservas récords, pesos anteriores, notas y evolución.
- La rutina entra completa o no entra. Pulsar dos veces o reintentar no la duplica.
- Si ya tienes una rutina con ese nombre, avisa y pide confirmación.
- Lo que GYMPRO no admite (superseries, drop sets, tempo…) se avisa y, si venía en un campo aparte, se copia en las notas.
- No inventa datos: si faltan series o repeticiones, hay que escribirlas antes de guardar. Si falta el descanso, usa 90 s y lo indica.
- Solo da por reconocido el nombre o un alias exactos («Bench Press», «Lat Pulldown», «Romanian Deadlift»…). Ante la duda, pregunta.
- Si un nombre vale para varios ejercicios («Hip Thrust», «Lateral Raise», «Overhead Press», «Dips», «Cable Kickback», «Crunch»…), te los ofrece todos y eliges tú.

## Formato JSON (versión 1)
Codificación UTF-8, máximo 200 KB, una rutina por archivo. Se admite dentro de un bloque ``` y con texto alrededor.
Ejemplo completo: [rutina-ejemplo.json](ejemplos/rutina-ejemplo.json).

| Campo | Obligatorio | Valores | Si falta |
|---|---|---|---|
| `format` | sí | `"gympro.routine"` | |
| `version` | sí | `1` | |
| `name` | sí | 1–80 caracteres | se escribe en la vista previa |
| `notes` | no | hasta 2000 caracteres | vacío |
| `days` | sí | 1–14 | |
| `days[].name` | no | 1–80 caracteres | «Día 1», «Día 2»… |
| `days[].notes` | no | texto | se añade a las notas de la rutina |
| `days[].exercises` | sí | 0–40, en orden | |
| `…name` | sí | nombre del ejercicio | se elige a mano |
| `…sets` | sí | entero 1–20 | se escribe a mano |
| `…reps_min`, `…reps_max` | sí | enteros 1–1000, máx. ≥ mín. (o `"reps": "8-12"`) | se escriben a mano |
| `…weight_kg` | no | 0–1000, en kilos | sin peso objetivo |
| `…rest_seconds` | no | entero 0–3600 | 90 |
| `…rir` | no | 0–10 | sin dato |
| `…rpe` | no | 1–10 | sin dato |
| `…notes` | no | hasta 2000 caracteres | vacío |
| `…load_type` | no | `external` (carga externa), `bodyweight` (peso corporal o lastre), `assisted` (asistencia) | el del ejercicio elegido |
| `…muscle`, `…equipment` | no | códigos de la lista del prompt | se piden al crear el ejercicio |

El archivo no puede decidir el propietario, identificadores ni permisos: esos campos se ignoran con un aviso.

## Formato CSV
Una fila por ejercicio, en orden; las filas con el mismo `dia` forman un día. Separador `,` o `;` (el de Excel en español, con coma decimal).
Los textos que contengan el separador van entre comillas. Ejemplo: [rutina-ejemplo.csv](ejemplos/rutina-ejemplo.csv).

Obligatorias: `rutina`, `dia`, `ejercicio`, `series`, `reps_min`, `reps_max`. Opcionales: `peso_kg`, `descanso_s`, `rir`, `rpe`, `notas`, `tipo_carga`, `musculo`, `material`.

## Prompt para Gemini
Es el que copia el botón de la aplicación. Dentro de GYMPRO incluye además tus ejercicios propios.

````text
Eres mi entrenador personal. Crea una rutina de gimnasio para mí.

Mi objetivo: [por ejemplo, ganar músculo]
Días por semana: [por ejemplo, 4]
Nivel: [principiante / intermedio / avanzado]
Duración de cada sesión: [por ejemplo, 60 minutos]
Material disponible: [por ejemplo, gimnasio completo]
Lesiones o ejercicios que quiero evitar: [ninguno]

Si te adjunto mi historial exportado de GYMPRO, tenlo en cuenta.

Voy a importar tu respuesta en la aplicación GYMPRO, así que responde ÚNICAMENTE con un bloque de código JSON, sin texto antes ni después, con esta estructura:

```json
{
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
}
```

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
  "muscle": chest (pecho), back (espalda), shoulders (hombros), biceps (bíceps), triceps (tríceps), forearms (antebrazos), abs (abdomen), quadriceps (cuádriceps), hamstrings (isquiosurales), glutes (glúteos), calves (gemelos), full_body (cuerpo completo), other (otros)
  "equipment": barbell (barra), dumbbell (mancuernas), machine (máquina), cable (polea), bodyweight (peso corporal), kettlebell (kettlebell), band (banda elástica), other (otro)
  "load_type": external (peso levantado), bodyweight (peso corporal (con lastre opcional)), assisted (asistido (el peso es la ayuda))

Lista de ejercicios de GYMPRO:
- Abducción con banda elástica
- Abducción de cadera en máquina
- Abducción de cadera en polea
- Aducción de cadera en máquina
- Aducción de cadera en polea
- Aperturas con mancuernas
- Aperturas en máquina (contractora)
- Aperturas inclinadas con mancuernas
- Aperturas invertidas en máquina
- Bicho muerto (dead bug)
- Buenos días
- Burpees
- Cargada de potencia
- Cargada y press
- Cruce de poleas
- Cruce de poleas desde abajo
- Crunch abdominal
- Crunch bicicleta
- Crunch en banco declinado
- Crunch en máquina
- Crunch en polea
- Crunch inverso
- Curl araña
- Curl con barra Z
- Curl concentrado
- Curl de bíceps con banda elástica
- Curl de bíceps con barra
- Curl de bíceps con mancuernas
- Curl de bíceps en máquina
- Curl de bíceps en polea
- Curl de muñeca
- Curl de muñeca inverso
- Curl en banco inclinado
- Curl en banco Scott
- Curl en banco Scott con mancuerna
- Curl femoral de pie
- Curl femoral sentado
- Curl femoral tumbado
- Curl inverso con barra
- Curl martillo
- Curl nórdico
- Dominadas
- Dominadas asistidas en máquina
- Dominadas supinas
- Elevación de piernas colgado
- Elevación de piernas tumbado
- Elevación de rodillas colgado
- Elevación de talones a una pierna
- Elevación de talones de pie
- Elevación de talones en multipower
- Elevación de talones sentado
- Elevaciones frontales
- Elevaciones frontales con disco
- Elevaciones frontales en polea
- Elevaciones laterales con mancuernas
- Elevaciones laterales en máquina
- Elevaciones laterales en polea
- Encogimientos con barra
- Encogimientos con mancuernas
- Extensión de cuádriceps
- Extensión de cuádriceps a una pierna
- Extensión de tríceps a una mano en polea
- Extensión de tríceps con cuerda
- Extensión de tríceps en máquina
- Extensión de tríceps en polea
- Extensión de tríceps en polea sobre la cabeza
- Extensión de tríceps sobre la cabeza
- Extensión lumbar en máquina
- Face pull
- Flexión lateral con mancuerna
- Flexiones
- Flexiones con manos elevadas
- Flexiones diamante
- Fondos asistidos en máquina
- Fondos en banco
- Fondos en máquina
- Fondos en paralelas
- Gemelos en prensa
- Giro ruso
- Hip thrust con barra
- Hip thrust en máquina
- Hip thrust en multipower
- Hiperextensiones lumbares
- Jalón a una mano en polea
- Jalón al pecho
- Jalón con agarre cerrado
- Jalón con agarre supino
- Jalón en máquina
- Leñador en polea
- Pájaros con mancuernas
- Pájaros en polea
- Paseo del granjero
- Patada de glúteo en máquina
- Patada de glúteo en polea
- Patada de tríceps
- Peso muerto
- Peso muerto a una pierna con mancuerna
- Peso muerto con barra hexagonal
- Peso muerto con piernas rígidas
- Peso muerto parcial (rack pull)
- Peso muerto rumano
- Peso muerto rumano con mancuernas
- Peso muerto sumo
- Prensa a una pierna
- Prensa de piernas
- Press Arnold
- Press de banca agarre cerrado
- Press de banca con barra
- Press de banca con mancuernas
- Press de banca en multipower
- Press de hombro con mancuernas
- Press de hombro en máquina
- Press de hombro en multipower
- Press de pecho en máquina
- Press declinado con barra
- Press francés
- Press francés con mancuernas
- Press inclinado con barra
- Press inclinado con mancuernas
- Press inclinado en máquina
- Press inclinado en multipower
- Press militar con barra
- Press Pallof
- Puente de glúteos
- Puente de glúteos a una pierna
- Pull through en polea
- Pullover con mancuerna
- Pullover en polea alta
- Remo al mentón
- Remo con barra
- Remo con mancuerna a una mano
- Remo con mancuernas y pecho apoyado
- Remo en barra T
- Remo en máquina
- Remo en máquina a una mano
- Remo en polea baja
- Remo invertido
- Remo Pendlay
- Rotación externa en polea
- Rueda abdominal
- Salto al cajón
- Sentadilla búlgara
- Sentadilla con barra
- Sentadilla con cinturón (belt squat)
- Sentadilla en multipower
- Sentadilla frontal
- Sentadilla goblet
- Sentadilla hack
- Sentadilla péndulo
- Sentadilla sin peso
- Sentadilla sumo con mancuerna
- Subida al cajón
- Swing con kettlebell
- Thruster
- Zancada hacia atrás
- Zancadas caminando
- Zancadas con mancuernas
- Zancadas en multipower
````
