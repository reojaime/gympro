-- Amplía la biblioteca común con más ejercicios habituales.
-- Lista propia: nombres genéricos, sin imágenes ni textos de terceros.
-- Solo añade filas. Repetible: "on conflict" no duplica ni sobrescribe.
insert into public.exercises (slug, name, primary_muscle, secondary_muscles, equipment, load_type) values
  -- Pecho
  ('press-inclinado-maquina', 'Press inclinado en máquina', 'chest', '{shoulders,triceps}', 'machine', 'external'),
  ('press-banca-multipower', 'Press de banca en multipower', 'chest', '{triceps,shoulders}', 'machine', 'external'),
  ('press-inclinado-multipower', 'Press inclinado en multipower', 'chest', '{shoulders,triceps}', 'machine', 'external'),
  ('aperturas-inclinadas-mancuernas', 'Aperturas inclinadas con mancuernas', 'chest', '{shoulders}', 'dumbbell', 'external'),
  ('cruce-poleas-bajas', 'Cruce de poleas desde abajo', 'chest', '{shoulders}', 'cable', 'external'),
  ('pullover-mancuerna', 'Pullover con mancuerna', 'chest', '{back,triceps}', 'dumbbell', 'external'),
  ('flexiones-inclinadas', 'Flexiones con manos elevadas', 'chest', '{triceps,shoulders}', 'bodyweight', 'bodyweight'),
  ('fondos-asistidos', 'Fondos asistidos en máquina', 'chest', '{triceps,shoulders}', 'machine', 'assisted'),
  -- Espalda
  ('dominadas-supinas', 'Dominadas supinas', 'back', '{biceps,forearms}', 'bodyweight', 'bodyweight'),
  ('jalon-agarre-supino', 'Jalón con agarre supino', 'back', '{biceps}', 'cable', 'external'),
  ('jalon-una-mano', 'Jalón a una mano en polea', 'back', '{biceps}', 'cable', 'external'),
  ('jalon-maquina', 'Jalón en máquina', 'back', '{biceps}', 'machine', 'external'),
  ('remo-apoyo-pecho', 'Remo con mancuernas y pecho apoyado', 'back', '{biceps}', 'dumbbell', 'external'),
  ('remo-pendlay', 'Remo Pendlay', 'back', '{biceps,forearms}', 'barbell', 'external'),
  ('remo-invertido', 'Remo invertido', 'back', '{biceps}', 'bodyweight', 'bodyweight'),
  ('remo-maquina-una-mano', 'Remo en máquina a una mano', 'back', '{biceps}', 'machine', 'external'),
  ('extension-lumbar-maquina', 'Extensión lumbar en máquina', 'back', '{glutes}', 'machine', 'external'),
  ('encogimientos-barra', 'Encogimientos con barra', 'back', '{forearms}', 'barbell', 'external'),
  ('rack-pull', 'Peso muerto parcial (rack pull)', 'back', '{glutes,forearms}', 'barbell', 'external'),
  -- Hombros
  ('press-hombro-multipower', 'Press de hombro en multipower', 'shoulders', '{triceps}', 'machine', 'external'),
  ('elevaciones-laterales-maquina', 'Elevaciones laterales en máquina', 'shoulders', '{}', 'machine', 'external'),
  ('pajaros-polea', 'Pájaros en polea', 'shoulders', '{back}', 'cable', 'external'),
  ('elevaciones-frontales-polea', 'Elevaciones frontales en polea', 'shoulders', '{chest}', 'cable', 'external'),
  ('elevaciones-frontales-disco', 'Elevaciones frontales con disco', 'shoulders', '{chest}', 'other', 'external'),
  ('rotacion-externa-polea', 'Rotación externa en polea', 'shoulders', '{}', 'cable', 'external'),
  -- Bíceps
  ('curl-barra-z', 'Curl con barra Z', 'biceps', '{forearms}', 'barbell', 'external'),
  ('curl-concentrado', 'Curl concentrado', 'biceps', '{}', 'dumbbell', 'external'),
  ('curl-arana', 'Curl araña', 'biceps', '{}', 'dumbbell', 'external'),
  ('curl-scott-mancuerna', 'Curl en banco Scott con mancuerna', 'biceps', '{forearms}', 'dumbbell', 'external'),
  ('curl-banda', 'Curl de bíceps con banda elástica', 'biceps', '{forearms}', 'band', 'external'),
  -- Tríceps
  ('extension-polea-sobre-cabeza', 'Extensión de tríceps en polea sobre la cabeza', 'triceps', '{}', 'cable', 'external'),
  ('extension-triceps-una-mano', 'Extensión de tríceps a una mano en polea', 'triceps', '{}', 'cable', 'external'),
  ('extension-triceps-maquina', 'Extensión de tríceps en máquina', 'triceps', '{}', 'machine', 'external'),
  ('press-frances-mancuernas', 'Press francés con mancuernas', 'triceps', '{}', 'dumbbell', 'external'),
  ('flexiones-diamante', 'Flexiones diamante', 'triceps', '{chest,shoulders}', 'bodyweight', 'bodyweight'),
  ('fondos-maquina', 'Fondos en máquina', 'triceps', '{chest,shoulders}', 'machine', 'external'),
  -- Antebrazos
  ('curl-muneca-inverso', 'Curl de muñeca inverso', 'forearms', '{}', 'barbell', 'external'),
  ('curl-inverso', 'Curl inverso con barra', 'forearms', '{biceps}', 'barbell', 'external'),
  -- Abdomen
  ('elevacion-piernas-tumbado', 'Elevación de piernas tumbado', 'abs', '{}', 'bodyweight', 'bodyweight'),
  ('elevacion-rodillas-colgado', 'Elevación de rodillas colgado', 'abs', '{forearms}', 'bodyweight', 'bodyweight'),
  ('crunch-declinado', 'Crunch en banco declinado', 'abs', '{}', 'bodyweight', 'bodyweight'),
  ('crunch-bicicleta', 'Crunch bicicleta', 'abs', '{}', 'bodyweight', 'bodyweight'),
  ('crunch-inverso', 'Crunch inverso', 'abs', '{}', 'bodyweight', 'bodyweight'),
  ('lenador-polea', 'Leñador en polea', 'abs', '{shoulders}', 'cable', 'external'),
  ('dead-bug', 'Bicho muerto (dead bug)', 'abs', '{}', 'bodyweight', 'bodyweight'),
  ('flexion-lateral-mancuerna', 'Flexión lateral con mancuerna', 'abs', '{}', 'dumbbell', 'external'),
  -- Cuádriceps
  ('sentadilla-pendulo', 'Sentadilla péndulo', 'quadriceps', '{glutes}', 'machine', 'external'),
  ('sentadilla-cinturon', 'Sentadilla con cinturón (belt squat)', 'quadriceps', '{glutes}', 'machine', 'external'),
  ('sentadilla-sin-peso', 'Sentadilla sin peso', 'quadriceps', '{glutes}', 'bodyweight', 'bodyweight'),
  ('zancadas-caminando', 'Zancadas caminando', 'quadriceps', '{glutes,hamstrings}', 'dumbbell', 'external'),
  ('zancada-atras', 'Zancada hacia atrás', 'quadriceps', '{glutes,hamstrings}', 'dumbbell', 'external'),
  ('zancadas-multipower', 'Zancadas en multipower', 'quadriceps', '{glutes}', 'machine', 'external'),
  ('prensa-una-pierna', 'Prensa a una pierna', 'quadriceps', '{glutes}', 'machine', 'external'),
  ('extension-cuadriceps-una-pierna', 'Extensión de cuádriceps a una pierna', 'quadriceps', '{}', 'machine', 'external'),
  -- Isquiosurales
  ('curl-femoral-de-pie', 'Curl femoral de pie', 'hamstrings', '{}', 'machine', 'external'),
  ('peso-muerto-una-pierna', 'Peso muerto a una pierna con mancuerna', 'hamstrings', '{glutes,back}', 'dumbbell', 'external'),
  ('peso-muerto-piernas-rigidas', 'Peso muerto con piernas rígidas', 'hamstrings', '{glutes,back}', 'barbell', 'external'),
  -- Glúteos y cadera
  ('patada-gluteo-maquina', 'Patada de glúteo en máquina', 'glutes', '{hamstrings}', 'machine', 'external'),
  ('pull-through', 'Pull through en polea', 'glutes', '{hamstrings}', 'cable', 'external'),
  ('puente-gluteos-una-pierna', 'Puente de glúteos a una pierna', 'glutes', '{hamstrings}', 'bodyweight', 'bodyweight'),
  ('hip-thrust-multipower', 'Hip thrust en multipower', 'glutes', '{hamstrings}', 'machine', 'external'),
  ('sentadilla-sumo-mancuerna', 'Sentadilla sumo con mancuerna', 'glutes', '{quadriceps}', 'dumbbell', 'external'),
  ('abduccion-cadera-polea', 'Abducción de cadera en polea', 'glutes', '{}', 'cable', 'external'),
  ('aduccion-cadera-polea', 'Aducción de cadera en polea', 'other', '{}', 'cable', 'external'),
  -- Gemelos
  ('gemelo-multipower', 'Elevación de talones en multipower', 'calves', '{}', 'machine', 'external'),
  ('gemelo-una-pierna', 'Elevación de talones a una pierna', 'calves', '{}', 'bodyweight', 'bodyweight'),
  -- Varios grupos
  ('peso-muerto-hexagonal', 'Peso muerto con barra hexagonal', 'quadriceps', '{glutes,hamstrings,back}', 'barbell', 'external'),
  ('cargada-y-press', 'Cargada y press', 'full_body', '{shoulders,back,quadriceps}', 'barbell', 'external'),
  ('salto-al-cajon', 'Salto al cajón', 'quadriceps', '{glutes,calves}', 'bodyweight', 'bodyweight')
on conflict (slug) do nothing;
