# En Ruta UTM – App base (Expo + Supabase)

## 1. Requisitos
- Node.js LTS y Android Studio (con un emulador/AVD creado en Device Manager).
- Variable de entorno ANDROID_HOME apuntando al SDK de Android.
- Proyecto en Supabase con `en_ruta_utm_schema.sql` ejecutado y confirmación de correo activada.

## 2. Configurar
1. `npm install`
2. Copia `.env.example` a `.env` y pega la URL y la clave anónima de Supabase.

## 3. Correr en el emulador de Android Studio
1. Abre el emulador desde Android Studio > Device Manager.
2. En esta carpeta: `npx expo start` y presiona `a`.
   (Alternativa con compilación nativa: `npx expo run:android`.)

## 4. Más adelante: APK
`npx expo prebuild --platform android` genera la carpeta `android/`, que se abre en Android Studio (Build > Build APK).

## 5. Acceso sin contraseña (código por correo) – configuración en Supabase
1. Authentication > Email Templates: en **Magic Link** y en **Confirm signup** pega un cuerpo que muestre el código:
   `<h2>Tu código de En Ruta UTM</h2><p>Escríbelo en la app: <b>{{ .Token }}</b></p>`
   (sin `{{ .Token }}` el correo solo trae un enlace y la app no puede verificarlo).
2. Authentication > Providers > Email: deja activado "Confirm email" y reduce la expiración del código (por ejemplo, 10 minutos).
3. El correo integrado de Supabase está pensado para pruebas y tiene un límite de envíos muy bajo.
   Para uso real configura un SMTP propio en Authentication > SMTP (hay proveedores con plan gratuito).
