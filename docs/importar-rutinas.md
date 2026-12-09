# Importar rutinas en GYMPRO

> **Todavía no está programado.** Este documento define el formato (versión 1) y el prompt.
> Puedes generar y guardar tus rutinas ya; la app podrá importarlas cuando se implemente.

## Prompt para Gemini, ChatGPT o Claude

Copia todo el bloque, cambia lo que está entre `[corchetes]` y pégalo en el chat.

```text
Crea una rutina de gimnasio para mí.

Mi objetivo: [por ejemplo, ganar músculo]
Días por semana: [por ejemplo, 4]
Nivel: [principiante / intermedio / avanzado]
Duración de cada sesión: [por ejemplo, 60 minutos]
Material disponible: [por ejemplo, gimnasio completo]
Lesiones o ejercicios que quiero evitar: [ninguno]

Responde ÚNICAMENTE con un bloque de código JSON, sin texto antes ni después, con esta estructura:

{
  "format": "gympro.routine",
  "version": 1,
  "name": "Torso y pierna",
  "notes": "",
  "days": [
    {
      "name": "Día 1 - Torso",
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

Reglas:
- "name" de la rutina, de cada día y de cada ejercicio: máximo 80 caracteres.
- Como máximo 14 días y 40 ejercicios por día, en el orden en que se hacen.
- "sets": entero de 1 a 20.
- "reps_min" y "reps_max": enteros de 1 a 1000; reps_max igual o mayor que reps_min. Si son repeticiones fijas, pon el mismo número en los dos.
- "weight_kg": en kilos, de 0 a 1000, o null si no lo sabes. No inventes mis pesos.
- "rest_seconds": segundos, de 0 a 3600.
- "rir" (0 a 10) y "rpe" (1 a 10): usa solo uno de los dos y pon null en el otro.
- "notes": texto breve en español, o "".
- No añadas campos distintos de los del ejemplo, salvo "muscle" y "equipment" en el caso siguiente.
- Usa los nombres de ejercicios EXACTAMENTE como aparecen en la lista de abajo.
- Solo si necesitas un ejercicio que no está en la lista, escribe su nombre en español y añade
  "muscle" (chest, back, shoulders, biceps, triceps, forearms, abs, quadriceps, hamstrings, glutes, calves, full_body u other)
  y "equipment" (barbell, dumbbell, machine, cable, bodyweight, kettlebell, band u other).

Lista de ejercicios:
- Press de banca con barra
- Press de banca con mancuernas
- Press inclinado con barra
- Press inclinado con mancuernas
- Press declinado con barra
- Press de pecho en máquina
- Aperturas con mancuernas
- Aperturas en máquina (contractora)
- Cruce de poleas
- Flexiones
- Fondos en paralelas
- Dominadas
- Dominadas asistidas en máquina
- Jalón al pecho
- Jalón con agarre cerrado
- Remo con barra
- Remo con mancuerna a una mano
- Remo en polea baja
- Remo en máquina
- Remo en barra T
- Pullover en polea alta
- Peso muerto
- Hiperextensiones lumbares
- Encogimientos con mancuernas
- Press militar con barra
- Press de hombro con mancuernas
- Press de hombro en máquina
- Press Arnold
- Elevaciones laterales con mancuernas
- Elevaciones laterales en polea
- Elevaciones frontales
- Pájaros con mancuernas
- Aperturas invertidas en máquina
- Face pull
- Remo al mentón
- Curl de bíceps con barra
- Curl de bíceps con mancuernas
- Curl martillo
- Curl en banco inclinado
- Curl en banco Scott
- Curl de bíceps en polea
- Curl de bíceps en máquina
- Extensión de tríceps en polea
- Extensión de tríceps con cuerda
- Extensión de tríceps sobre la cabeza
- Press francés
- Press de banca agarre cerrado
- Fondos en banco
- Patada de tríceps
- Curl de muñeca
- Paseo del granjero
- Crunch abdominal
- Crunch en polea
- Crunch en máquina
- Elevación de piernas colgado
- Rueda abdominal
- Giro ruso
- Press Pallof
- Sentadilla con barra
- Sentadilla frontal
- Sentadilla en multipower
- Sentadilla goblet
- Sentadilla hack
- Prensa de piernas
- Extensión de cuádriceps
- Zancadas con mancuernas
- Sentadilla búlgara
- Subida al cajón
- Peso muerto rumano
- Peso muerto rumano con mancuernas
- Curl femoral tumbado
- Curl femoral sentado
- Buenos días
- Curl nórdico
- Hip thrust con barra
- Hip thrust en máquina
- Puente de glúteos
- Patada de glúteo en polea
- Abducción de cadera en máquina
- Aducción de cadera en máquina
- Peso muerto sumo
- Abducción con banda elástica
- Elevación de talones de pie
- Elevación de talones sentado
- Gemelos en prensa
- Swing con kettlebell
- Cargada de potencia
- Thruster
- Burpees
```

Guarda la respuesta en un archivo de texto terminado en `.json`.

## Formato JSON (versión 1)

La estructura es la del ejemplo del prompt. Codificación UTF-8, máximo 200 KB, una rutina por archivo.

| Campo | Obligatorio | Valores | Si falta |
|---|---|---|---|
| `format` | sí | `"gympro.routine"` | |
| `version` | sí | `1` | |
| `name` | sí | 1–80 caracteres | |
| `notes` | no | hasta 2000 caracteres | vacío |
| `days` | sí | 1–14 | |
| `days[].name` | sí | 1–80 caracteres | |
| `days[].exercises` | sí | 0–40, en orden | |
| `…name` | sí | 1–80 caracteres | |
| `…sets` | sí | entero 1–20 | |
| `…reps_min`, `…reps_max` | sí | enteros 1–1000, máx. ≥ mín. | |
| `…weight_kg` | no | 0–1000 | sin peso |
| `…rest_seconds` | no | entero 0–3600 | 90 |
| `…rir` | no | 0–10 | sin dato |
| `…rpe` | no | 1–10 | sin dato |
| `…notes` | no | hasta 2000 caracteres | vacío |
| `…muscle`, `…equipment` | no | códigos de la lista del prompt | se piden al crear el ejercicio |

## Formato CSV

Una fila por ejercicio; el orden de las filas es el orden en la rutina. Las filas con el mismo
`dia` forman un día. Separador `,` o `;` (el de Excel en español); con `;` se admite coma decimal.
Los textos que contengan el separador van entre comillas.

```csv
rutina,dia,ejercicio,series,reps_min,reps_max,peso_kg,descanso_s,rir,rpe,notas
Torso y pierna,Día 1 - Torso,Press de banca con barra,4,6,10,60,120,2,,
Torso y pierna,Día 1 - Torso,Dominadas,3,6,10,,120,2,,"Agarre ancho, sin impulso"
```

`rutina`, `dia`, `ejercicio`, `series`, `reps_min` y `reps_max` son obligatorios. El resto puede ir vacío.

## Cómo se comportará la importación

1. Eliges el archivo (o pegas el JSON).
2. La app valida y reconoce cada ejercicio por nombre o alias, sin distinguir mayúsculas ni tildes.
3. Para lo no reconocido eliges: un ejercicio existente, crear uno propio u omitirlo.
4. Ves una vista previa. No se guarda nada hasta que confirmas.
5. Se crea una rutina **nueva**, completa o nada. No cambia tus otras rutinas ni tu historial.
