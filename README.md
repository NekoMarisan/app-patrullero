# Sistema Distribuido de Botón de Pánico - App Patrullero

Esta aplicación móvil fue desarrollada con **React Native y Expo** como parte del Sistema Distribuido de Botón de Pánico para la Policía Departamental de Cochabamba.

Su objetivo es permitir que los patrulleros reciban alertas asignadas por el centro de despacho, gestionen su estado operativo en tiempo real y registren reportes de intervención con evidencia multimedia.

---

## Funcionalidades principales

### Gestión de alertas

* Recepción de alertas asignadas por el Centro de Despacho.
* Visualización de información detallada de cada incidente.
* Consulta de ubicación exacta de la emergencia.
* Actualización automática del estado de atención.

### Estados operativos

El patrullero puede actualizar su estado durante la atención de una alerta:

* Disponible
* Notificado
* En camino
* En el lugar

Estos estados son sincronizados en tiempo real con el sistema central.

### Geolocalización

* Obtención automática de la ubicación actual del patrullero.
* Actualización de coordenadas en tiempo real.
* Visualización de rutas y puntos de intervención.

### Reportes de intervención

* Registro de reportes posteriores a la atención de una alerta.
* Descripción detallada de las acciones realizadas.
* Envío de información al centro de despacho.

### Evidencias multimedia

* Captura y envío de fotografías.
* Captura y envío de videos.
* Grabación y envío de audios.
* Asociación de evidencias a una alerta específica.

### Comunicación en tiempo real

* Integración con Supabase Realtime.
* Actualización instantánea de asignaciones.
* Sincronización de estados entre patrulleros, operadores y despachadores.

---

## Tecnologías utilizadas

### Frontend

* React Native
* Expo
* Expo Router
* TypeScript

### Backend y servicios

* Supabase
* PostgreSQL
* Supabase Realtime
* Supabase Storage

### Geolocalización

* Expo Location
* React Native Maps

### Multimedia

* Expo Image Picker
* Expo Audio
* Expo File System

### Almacenamiento local

* AsyncStorage

---

## Instalación y ejecución

### 1. Clonar el repositorio

```bash
git clone https://github.com/tuUsuario/app-patrullero.git
cd app-patrullero
```

### 2. Instalar dependencias

```bash
npm install
```

### 3. Iniciar el proyecto

```bash
npx expo start
```

### 4. Ejecutar la aplicación

* Escanear el código QR mediante Expo Go.
* Ejecutar en un dispositivo Android físico.
* Ejecutar en un emulador Android.
* Ejecutar en un simulador iOS.

---

## Estructura del proyecto

```text
app/
│
├── login/
├── dashboard/
├── alertas/
├── reportes/
├── perfil/
└── components/

assets/
│
├── images/
├── icons/
└── fonts/

services/
│
└── supabase.ts

styles/
│
├── colors.ts
└── theme.ts

README.md
```

---

## Requisitos del sistema

* Node.js 18 o superior
* Expo SDK 54
* Android 8.0 o superior
* Conexión a Internet
* Acceso a GPS
* Acceso a cámara
* Acceso a micrófono
* Cuenta configurada en Supabase

---

## Seguridad

* Autenticación mediante credenciales institucionales.
* Control de acceso por roles.
* Comunicación segura con Supabase.
* Almacenamiento controlado de evidencias multimedia.

---

## Objetivo del proyecto

La aplicación forma parte del proyecto de investigación:

**"Diseño e Implementación de un Sistema Distribuido de Botón de Pánico para Mejorar la Atención de Emergencias Ciudadanas en la Policía Departamental de Cochabamba"**

Su propósito es optimizar los tiempos de respuesta, mejorar la coordinación operativa y facilitar el seguimiento de incidentes mediante herramientas móviles y tecnologías de geolocalización.

---

## Autores

Proyecto desarrollado por:

* Marisol — Desarrollo y documentación
* Equipo de desarrollo del Sistema Distribuido de Botón de Pánico

---

## Licencia

Este proyecto fue desarrollado con fines académicos y de investigación para la carrera de Ingeniería de Sistemas.
