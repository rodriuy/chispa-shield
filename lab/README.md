# Chispa Shield Lab

The Lab uses the selected Chispa Shield symbol in its header, sidebar, and browser favicon. See the project's [branding assets](../branding/ASSETS.md) for provenance and permissions status.

Interfaz experimental local para observar las salidas reales del paquete. No es una aplicación de producción y no habilita transmisiones.

## Ejecutar

Desde la raíz de esta carpeta de proyecto (`open-source/chispa-shield` en el monorepositorio):

```sh
npm ci
npm run lab
```

Abrir `http://127.0.0.1:4179`. El servidor se enlaza solo a loopback. El comando compila el paquete y prepara en `lab/public/assets` los recursos locales de PDF.js y Tesseract con un manifiesto SHA-256. Esos artefactos generados se ignoran en Git y el paquete publicable los excluye.

El servidor escucha únicamente en loopback. El Lab no realiza persistencia ni transmisión. Para comprobar el build aislado:

```sh
npm run lab:build
```

La prueba de navegador requiere Chromium instalado para Playwright:

```sh
npm run lab:test
```

La suite registra el tráfico HTTP/WebSocket, comprueba los resultados reales de la API y escribe sus capturas en el directorio temporal. Para conservar capturas en otra ubicación, definí `SHIELD_LAB_SCREENSHOT_DIR`.

## Alcance

- Texto: `analyzeText` y `sanitize` reales; el mapa de seudónimos vive en memoria y se destruye al reiniciar la sesión.
- TXT, CSV y PDF: `analyzeFile` real. La descarga aparece solo si el resultado contiene una copia sanitizada generada por el motor.
- Fotografías: `analyzeImage` real; la política actual las bloquea. La ilustración de aula es un SVG sintético local y no una salida del detector.
- El laboratorio no importa Firebase ni proveedores de IA y no persiste los archivos ni el texto.
- Los resultados experimentales no son una autorización para compartir datos sensibles y no prueban cobertura completa.

El laboratorio vive fuera de la lista `files` del paquete y no forma parte de la API pública.
