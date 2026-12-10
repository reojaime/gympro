# GYMPRO

Registro de entrenamientos (PWA en construcción). Estado: **Fase 5 aprobada** — acceso, inicio, biblioteca de ejercicios, rutinas, perfil, registro de entrenamientos en directo, historial, calendario, evolución y récords por ejercicio y exportación de tus datos en CSV o JSON, adaptado a móvil, tableta y PC. La importación de rutinas está definida en [docs/importar-rutinas.md](docs/importar-rutinas.md), sin programar. Se puede instalar y seguir un entrenamiento sin conexión: [docs/sin-conexion.md](docs/sin-conexion.md) (en desarrollo, `npm run dev`, ese modo está desactivado; se prueba con `npm run build` y `npm run start`). Accesibilidad: [docs/accesibilidad.md](docs/accesibilidad.md). Privacidad: [docs/privacidad.md](docs/privacidad.md). Publicada de prueba en https://gympro-livid.vercel.app (Vercel, rama `fase-6`: cada `push` publica).

## Requisitos
- Node.js 22.12 o superior (probado con 24.15) y Git.
- Una cuenta de Supabase. No hace falta Docker.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm install` | Instala las dependencias |
| `npm run dev` | Arranca la app en http://localhost:3000 (parar con `Ctrl+C`) |
| `npm test` | Pruebas de base de datos y de acceso |
| `npm run lint` | Revisión de estilo y errores |
| `npm run typecheck` | Revisión de tipos |
| `npm run build` | Compila la versión de producción |
| `npm run check` | Los cuatro anteriores seguidos |
| `npm run copia` | Copia de seguridad cifrada de tus datos y comprobación de que se restaura ([instrucciones](docs/copias-de-seguridad.md)) |
| `npm run copia:restaurar -- "archivo.copia"` | Comprueba una copia guardada; con `--sql` prepara la recuperación y con `--proyecto-nuevo` la reconstrucción de un Supabase vacío |
| `npm run verify:routines` | Prueba rutinas y ejercicios en Supabase real; no toca tus datos |
| `npm run verify:remote` | Prueba el aislamiento entre dos cuentas en Supabase real (pide sus contraseñas) |
| `npm run verify:concurrency` | Peticiones simultáneas en Supabase real sobre un entrenamiento de prueba que borra al terminar (pide tu contraseña) |

## Conectar con Supabase (una sola vez)

Usa un proyecto **de pruebas**, vacío. Los nombres de los menús de Supabase pueden variar un poco.

### 1. Crear el proyecto
En https://supabase.com/dashboard pulsa **New project**. Región: **Central EU (Frankfurt)**. Plan **Free**. Guarda la contraseña de la base de datos en un gestor de contraseñas (no la pegues en ningún chat).

### 2. Crear las tablas
1. Abre los archivos de `supabase/migrations/` **en orden de nombre**.
2. Por cada uno: en Supabase, **SQL Editor** → **New query** → pega el contenido → **Run**.
3. Cada archivo se ejecuta **una sola vez**. En el proyecto `gympro` ya están aplicados todos: no los repitas.

### Cambios futuros de la base de datos
1. Crear un archivo nuevo en `supabase/migrations/` (nunca editar uno ya aplicado).
2. Probarlo con `npm test`.
3. Aplicarlo en Supabase (conector o SQL Editor), con autorización del propietario.
4. Si Supabase le asigna otro número de versión, renombrar el archivo local para que coincida.
5. Comprobar que `supabase/schema-fingerprint.sql` da el mismo resultado en el SQL Editor y en local.

No ejecutes nunca `supabase/tests/supabase-stub.sql`: es solo para las pruebas locales.

### 3. Cerrar el registro público (imprescindible)
En **Authentication**:
- **Sign In / Providers**: desactiva **Allow new users to sign up**. Deja desactivados los accesos anónimos y cualquier proveedor que no sea **Email**.
- En el proveedor **Email**: longitud mínima de contraseña **12**.
- **URL Configuration**: *Site URL* `http://localhost:3000` y en *Redirect URLs* añade `http://localhost:3000/auth/confirm`.

### 4. Crear las dos cuentas
**Authentication** → **Users** → **Add user** → **Create new user**. Marca **Auto Confirm User**.

### 5. Configurar la app
1. En la carpeta del proyecto, copia `.env.example` y llama a la copia `.env.local`.
2. Rellena la URL del proyecto y la clave **Publishable** (en **Project Settings** → **API Keys**).
3. **No** copies la clave *secret* ni *service_role*: la app no las necesita.
4. Arranca con `npm run dev` y abre http://localhost:3000.

### 6. Comprobar
- [ ] Entras con las dos cuentas y cada una ve su propio correo.
- [ ] **Cerrar sesión** te devuelve al login y http://localhost:3000/inicio ya no se abre.
- [ ] El registro público está cerrado. Ejecuta en PowerShell, sustituyendo los dos valores en mayúsculas; debe responder con un error que indique que los registros están desactivados:

```powershell
Invoke-RestMethod -Method Post -Uri "URL_DEL_PROYECTO/auth/v1/signup" -Headers @{apikey="CLAVE_PUBLISHABLE"} -ContentType "application/json" -Body '{"email":"intruso@example.com","password":"una-clave-de-prueba-larga"}'
```

### Sobre los correos
El servicio de correo incluido en Supabase tiene límites muy bajos y puede que solo entregue a direcciones del equipo del proyecto. Si el correo de recuperación no llega a la segunda cuenta, habrá que configurar un proveedor SMTP propio (decisión pendiente).

## Recuperar una contraseña (administrador)
La recuperación por correo está desactivada. Si alguien olvida su contraseña:

1. En Supabase, abre **SQL Editor** y ejecuta, sustituyendo los dos valores en mayúsculas (la contraseña temporal, de 12 caracteres o más):

```sql
update auth.users
set encrypted_password = extensions.crypt('CONTRASEÑA_TEMPORAL', extensions.gen_salt('bf'))
where email = 'CORREO_DE_LA_PERSONA';

delete from auth.sessions
where user_id = (select id from auth.users where email = 'CORREO_DE_LA_PERSONA');
```

2. La persona entra con la temporal y la cambia enseguida en **Cambiar contraseña**.
3. Borra la consulta del SQL Editor para que la temporal no quede guardada.

No borres y vuelvas a crear el usuario: **se perderían todos sus datos**.

## Estructura

```
src/app/            páginas
src/features/       acceso, ejercicios, rutinas, entrenamientos, estadísticas y perfil
src/components/     piezas de interfaz compartidas
src/lib/            configuración y cliente de Supabase
src/proxy.ts        protege las rutas privadas y renueva la sesión
supabase/migrations/  cambios de base de datos (no editar los ya aplicados)
supabase/tests/     pruebas de aislamiento entre usuarios
tests/              pruebas de la aplicación
```

## Pruebas de base de datos
Se ejecutan sobre PGlite (PostgreSQL dentro de Node) con una imitación mínima de Supabase. No tocan ningún servidor ni datos reales. **No sustituyen** una comprobación en el proyecto Supabase real.
