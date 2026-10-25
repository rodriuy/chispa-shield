# Chispa Shield Lab

El Lab usa el símbolo de Chispa Shield elegido por el equipo en el encabezado, la barra lateral y el favicon del navegador. Consultá la [documentación de los recursos gráficos](../branding/ASSETS.md) para conocer su procedencia y el estado de los permisos.

Interfaz experimental local para observar las salidas reales del paquete. No es una aplicación de producción y no habilita transmisiones.

## Ejecutar

Desde la raíz del repositorio independiente:

```sh
npm ci
npm run lab
```

Abrí `http://127.0.0.1:4179`. El servidor se enlaza solo a loopback. El comando compila el paquete y prepara en `lab/public/assets` los recursos locales de PDF.js y Tesseract con un manifiesto SHA-256. Esos artefactos generados se ignoran en Git y el paquete publicable los excluye.

El servidor escucha únicamente en loopback. El Lab no guarda ni transmite contenido. Para comprobar la compilación aislada:

```sh
npm run lab:build
```

La prueba de navegador requiere que Playwright tenga Chromium instalado:

```sh
npm run lab:test
```

La suite registra el tráfico HTTP y WebSocket, comprueba los resultados reales de la API y escribe capturas en un directorio temporal. Para guardar las capturas en otra ubicación, definí `SHIELD_LAB_SCREENSHOT_DIR`.

## Alcance

- Texto: usa `analyzeText` y `sanitize` reales; el mapa de seudónimos queda en memoria y se destruye al reiniciar la sesión.
- TXT, CSV y PDF: usa `analyzeFile` real. La descarga aparece solo si el resultado contiene una copia sanitizada que generó el motor.
- Fotografías: usa `analyzeImage` real; la política actual las bloquea. El ejemplo del aula es una imagen generada con IA, confirmada por el equipo como no representativa de personas reales. Se copia localmente desde `screenshots/classroom-ai-generated.png` a `lab/public/assets` al preparar el Lab. No es una salida de un detector visual.
- El laboratorio no importa Firebase ni proveedores de IA, y no guarda archivos ni texto.
- Los resultados experimentales no autorizan a compartir datos sensibles ni demuestran cobertura completa.

El laboratorio está fuera de la lista `files` del paquete y no forma parte de la API pública.
