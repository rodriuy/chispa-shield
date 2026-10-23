import { readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(fileURLToPath(import.meta.url))
const pdfPath = resolve(root, 'results/phase8-pdf-browser.json')
const pdf = JSON.parse(await readFile(pdfPath, 'utf8'))
const lab = JSON.parse(await readFile(resolve(root, 'results/phase8-lab-browser.json'), 'utf8'))
const labWebkit = JSON.parse(await readFile(resolve(root, 'results/phase8-lab-webkit.json'), 'utf8'))
const nodePath = resolve(root, 'results/phase8-node.json')
const node = JSON.parse(await readFile(nodePath, 'utf8'))
const combined = { schemaVersion: 1, benchmark: node.benchmark, dataset: node.dataset, node: node.runtime, labBrowser: lab, labWebkit, pdfBrowser: pdf,
  validation: { validated: false, transmittable: false, imagesRemainBlocked: true } }
await writeFile(resolve(root, 'results/phase8-results.json'), `${JSON.stringify(combined, null, 2)}\n`)
const reportPath = resolve(root, 'PHASE8_REPORT.md')
const report = await readFile(reportPath, 'utf8')
const pdfSection = [
  '', '## PDF y navegador local', '',
  `- Entorno: ${pdf.runtime}; solicitudes externas inesperadas: ${pdf.unexpectedRequests}; intentos WebSocket externos bloqueados: ${pdf.unexpectedWebSockets}; solicitudes locales: ${pdf.localRequests}; errores de página: ${pdf.pageErrors}.`,
  `- PDF de texto sintético sin hallazgos sensibles: ${pdf.safePdf.status}; entrada ${pdf.safePdf.inputBytes} bytes, salida ${pdf.safePdf.outputBytes} bytes. La latencia del caso admitido se midió ${pdf.safePdf.performance.repeats} veces: p50 ${pdf.safePdf.performance.p50Ms.toFixed(2)} ms, p95 ${pdf.safePdf.performance.p95Ms.toFixed(2)} ms, máximo ${pdf.safePdf.performance.maxMs.toFixed(2)} ms.`,
  `- PDF escolar ficticio del Lab: ${lab.pdfSchool}; archivo descargado solo en laboratorio ${lab.pdfSchoolDownloadBytes} bytes; el QDF no contiene la cédula testigo: ${lab.pdfSchoolWitnessAbsentFromDownloadedQdf}. Esta es salida local experimental, no autorización de transmisión.`,
  `- PDF malformado del Lab: ${lab.damagedPdf}. PDF médico del Lab: ${lab.pdfMedical}.`,
  `- PDF sintético con cédula: bloqueado por ${pdf.sensitivePdf.error} tras detectar ${pdf.sensitivePdf.categories.join(', ')}. Es un bloqueo de análisis/política por discrepancia OCR/capa, no una sanitización exitosa.`,
  `- Umbral OCR alto: ${pdf.higherConfidenceThreshold.error}; capa discrepante: ${pdf.mismatchedIdentityLayers.error}; texto médico: ${pdf.health.error}; dibujo/imagen: ${pdf.visualContent.error}; adjunto: ${pdf.attachment.error}; cifrado: ${pdf.encrypted.error}; dañado: ${pdf.damaged.error}.`,
  `- Verificación externa del artefacto de laboratorio: ${pdf.independentChecker}. La geometría OCR desplazada se probó en un harness aislado con verificación de píxeles; no equivale a OCR real integral. La búsqueda QDF confirma que el testigo sintético no permanece en objetos recuperables del PDF descargado, no que se hayan detectado todas las regiones sensibles posibles.`,
  `- Lab en WebKit: ${labWebkit.browser}; solicitudes externas ${labWebkit.outboundRequests}, intentos WebSocket externos bloqueados ${labWebkit.externalWebSockets}, errores de página ${labWebkit.pageErrors}. El PDF escolar sintético tuvo estado ${labWebkit.pdfSchool}; QDF sin cédula testigo: ${labWebkit.pdfSchoolWitnessAbsentFromDownloadedQdf}. La prueba de imagen usó PNG local; no valida la rasterización SVG ilustrativa en WebKit.`,
  '- Se probó WebKit de escritorio, no Safari/iPhone ni Android físico. La medición de PDF detallada del harness de rendimiento es Chromium; Chromium solo expone estimaciones de heap que no representan un pico confiable.',
  '', '## Antecedentes visuales (no comparables)', '',
  '| Método | Conjunto y referencia | Resultado documentado | Lectura válida |', '|---|---|---|---|',
  '| YuNet imagen completa | 8 paneles sintéticos, cajas faciales revisadas en desarrollo | TP 9, FP 9, FN 9; IoU ≥ 0,5; precisión/recall 50 % | Diagnóstico de ese conjunto usado repetidamente; no estima fotos reales. |',
  '| YuNet mosaicos | mismos 8 paneles; 4 tiles solapados | TP 7, FP 16, FN 11; precisión 30,4 %, recall 38,9 % | Empeoró frente a imagen completa en esos paneles; no es evaluación final independiente. |',
  '| MODNet matte | mismos 8 paneles, cajas de cabeza IA no independientes | 1/20 cabezas cubiertas; 53,77 % de área media alterada a matte ≥0,50 | Segmentación de retrato no resultó útil para grupos; geometría y anotaciones no comparables con YuNet. |',
  '| Detector HOG propio | 15 escenas sintéticas procedurales reservadas, etiquetas geométricas automáticas | TP 16, FP 109, FN 31; precisión 12,8 %, recall 34,0 %, F1 18,6 %; 1/9 espaldas | Dominio procedural y etiquetas automáticas; no transferible a fotos naturales. |',
  '', 'Estos resultados usan tareas, conjuntos, anotaciones y verificadores distintos. No deben ordenarse como una clasificación entre modelos ni agregarse en una métrica global.',
  '', '## Privacidad y rutas de salida', '',
  '- Se reejecutó la suite local del Lab: detectores y procesadores reales, estados bloqueados para boletín/foto y solicitudes fuera del origen local interceptadas.',
  `- Resultado E2E del Lab: Chromium ${lab.browser}, solicitudes externas ${lab.outboundRequests}, y WebKit ${labWebkit.browser}, solicitudes externas ${labWebkit.outboundRequests}; ambos sin solicitudes externas permitidas, intentos WebSocket externos ni errores de página. El PDF ficticio descargado en ambos se escaneó con qpdf/QDF; el caso dañado conserva error técnico explícito.`,
  '- Esta corrida no arranca Functions ni captura logs de backend, Firestore WebChannel o Storage. Los testigos inspeccionados son sintéticos y el alcance de almacenamiento/logs queda parcial.',
  '- Se reejecutaron las pruebas existentes de puerta de chat, inventario y transportes de navegador con mutaciones aisladas. Cubren caminos concretos; no constituyen una prueba global de todas las rutas de Chispa.',
  '- Corrector, Portafolio, marketplace, generadores, Aula Viva, otras subidas y rutas heredadas siguen pendientes de integración/validación según el inventario de privacidad. No deben anunciarse como protegidas.',
  '', '## Preparación futura para publicación (sin publicar en esta fase)', '',
  '- Candidatos para revisión de Fase 9: protocolo y scripts reproducibles, fixtures sintéticas con procedencia, resultados agregados y límites metodológicos descritos aquí.',
  '- El paquete npm es `private: true`/`UNLICENSED`; su lista `files` excluye `benchmarks/` y `lab/`. Esta fase no modifica licencias ni el empaquetado ni habilita publicación.',
  '- Antes de exportar, repetir la regeneración desde un checkout limpio y revisar que los JSON de resultados, los ejemplos y las URLs/rutas no contengan información local. Las capturas del Lab quedan fuera de estos artefactos.',
  '- No se deben afirmar recall real, anonimización general, cobertura completa de fotos/documentos ni protección de rutas marcadas pendientes. Los resultados sintéticos necesitan evaluación independiente para sustentar cualquier afirmación de rendimiento.',
  '', 'Resultados estructurados: [phase8-results.json](./results/phase8-results.json), [phase8-node.json](./results/phase8-node.json), [phase8-pdf-browser.json](./results/phase8-pdf-browser.json).', ''
].join('\n')
await writeFile(reportPath, report.replace(/\n*Resultados estructurados:.+\n?$/u, '') + pdfSection)
process.stdout.write(`${JSON.stringify({ combined: resolve(root, 'results/phase8-results.json'), report: reportPath,
  pdf: { safeStatus: pdf.safePdf.status, labSchoolStatus: lab.pdfSchool, damagedStatus: lab.damagedPdf,
    sensitiveStatus: pdf.sensitivePdf.status, error: pdf.sensitivePdf.error,
    externalRequests: pdf.unexpectedRequests, safeP50Ms: pdf.safePdf.performance.p50Ms, safeP95Ms: pdf.safePdf.performance.p95Ms } }, null, 2)}\n`)
