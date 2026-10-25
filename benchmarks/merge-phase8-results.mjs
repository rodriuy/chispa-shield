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
const currentPdfPath = resolve(root, 'results/phase8-pdf-browser-current.json')
const currentPdf = await readFile(currentPdfPath, 'utf8').then(JSON.parse).catch(() => null)
const combined = { schemaVersion: 1, benchmark: node.benchmark, dataset: node.dataset, node: node.runtime, labBrowser: lab, labWebkit, pdfBrowser: pdf,
  validation: { validated: false, transmittable: false, imagesRemainBlocked: true } }
await writeFile(resolve(root, 'results/phase8-results.json'), `${JSON.stringify(combined, null, 2)}\n`)
const reportPath = resolve(root, 'PHASE8_REPORT.md')
const report = await readFile(reportPath, 'utf8')
const reportWithoutGeneratedAppendix = report.replace(/\n## PDF y navegador local[\s\S]*$/u, '')
const historicalReport = reportWithoutGeneratedAppendix
  .replace(
    /Reproducir: `npm run benchmark:[^`]+`\. JSON: \[phase8-node\.json\]\(\.\/results\/phase8-node\.json\)\./u,
    'Este resultado conserva la corrida histórica del 22 de octubre de 2026, con una versión anterior del motor. La [repetición actual](./PHASE8_CURRENT_REPORT.md) ejecuta los mismos fixtures con el código vigente; las diferencias entre ambas no son una comparación controlada del rendimiento.'
  )
  .replace('- Esto es un diagnóstico nuevo y reproducible, pero no una evaluación humana independiente ni una certificación de cobertura.', '- Este informe conserva un diagnóstico histórico sintético; sus etiquetas no tuvieron revisión humana independiente y no certifican cobertura.')
const pdfSection = [
  '', '## PDF y navegador local', '',
  `- Entorno: Chromium local; solicitudes externas inesperadas: ${pdf.unexpectedRequests}; intentos de WebSocket externo bloqueados: ${pdf.unexpectedWebSockets}; solicitudes locales: ${pdf.localRequests}; errores de página: ${pdf.pageErrors}.`,
  `- PDF de texto sintético sin hallazgos sensibles: estado ${pdf.safePdf.status}; entrada de ${pdf.safePdf.inputBytes} bytes y salida de ${pdf.safePdf.outputBytes} bytes. La latencia del caso admitido se midió ${pdf.safePdf.performance.repeats} veces: p50 ${pdf.safePdf.performance.p50Ms.toFixed(2).replace('.', ',')} ms, p95 ${pdf.safePdf.performance.p95Ms.toFixed(2).replace('.', ',')} ms, máximo ${pdf.safePdf.performance.maxMs.toFixed(2).replace('.', ',')} ms.`,
  `- PDF escolar ficticio del Lab: ${lab.pdfSchool}; archivo descargado solo en laboratorio: ${lab.pdfSchoolDownloadBytes} bytes; el QDF no contiene la cédula testigo: ${lab.pdfSchoolWitnessAbsentFromDownloadedQdf}. Esta es una salida local experimental, no una autorización para transmitir.`,
  `- PDF malformado del Lab: ${lab.damagedPdf.replace('; no download', '; sin descarga')}; PDF médico del Lab: ${lab.pdfMedical.replace('blocked', 'bloqueado')}.`,
  `- PDF sintético con cédula: bloqueado por ${pdf.sensitivePdf.error} tras detectar ${pdf.sensitivePdf.categories.join(', ')}. Es un bloqueo ante una discrepancia entre el OCR y la capa de texto, no una sanitización exitosa.`,
  `- Umbral OCR alto: ${pdf.higherConfidenceThreshold.error}; capa discrepante: ${pdf.mismatchedIdentityLayers.error}; texto médico: ${pdf.health.error}; dibujo/imagen: ${pdf.visualContent.error}; adjunto: ${pdf.attachment.error}; cifrado: ${pdf.encrypted.error}; dañado: ${pdf.damaged.error}.`,
  '- Verificación externa del archivo de laboratorio: `qpdf --check` y búsquedas de testigos/metadatos en QDF pasaron. La geometría OCR desplazada se probó en un harness aislado con verificación de píxeles; no equivale a una prueba integral del OCR. La búsqueda QDF confirma que el testigo sintético no permanece en objetos recuperables del PDF descargado, no que se hayan detectado todas las regiones sensibles posibles.',
  `- Lab en WebKit de escritorio (${labWebkit.browser.replace(/^WebKit, /u, '').replaceAll(' and ', ' y ')}): solicitudes externas: ${labWebkit.outboundRequests}; intentos de WebSocket externo bloqueados: ${labWebkit.externalWebSockets}; errores de página: ${labWebkit.pageErrors}. El PDF escolar sintético tuvo estado ${labWebkit.pdfSchool}; el QDF no contiene la cédula testigo: ${labWebkit.pdfSchoolWitnessAbsentFromDownloadedQdf}. La prueba de imagen usó un PNG local; no valida la rasterización SVG ilustrativa en WebKit.`,
  '- Se probó WebKit de escritorio, no Safari en iPhone ni Android físico. La medición detallada de PDF se hizo en Chromium; su estimación de heap no representa un pico de memoria confiable.',
  '', '## Antecedentes visuales históricos (no reproducibles desde este repositorio)', '',
  'Las cifras siguientes se conservaron de los registros de desarrollo. El árbol actual no incluye las imágenes, las distintas versiones de anotaciones, las predicciones ni los scripts de evaluación. No se pueden recalcular desde aquí; son observaciones históricas, no evidencia de cobertura en fotografías reales. Los conjuntos se reutilizaron durante el desarrollo y sus etiquetas no tuvieron revisión humana independiente.', '',
  '| Método | Conjunto y referencia | Resultado documentado | Lectura válida |', '|---|---|---|---|',
  '| YuNet imagen completa | 8 paneles sintéticos; anotaciones faciales asistidas por IA | TP 9, FP 9, FN 9; IoU ≥ 0,5; precisión/recall 50 % | Diagnóstico de un conjunto reutilizado; no estima fotos reales. |',
  '| YuNet mosaicos | mismos 8 paneles; 4 tiles solapados | TP 7, FP 16, FN 11; precisión 30,4 %, recall 38,9 % | Empeoró frente a imagen completa en esos paneles; no es evaluación final independiente. |',
  '| MODNet matte | mismos 8 paneles; cajas de cabeza asistidas por IA | 1/20 cabezas cubiertas; 53,77 % de área media alterada a matte ≥0,50 | Diagnóstico de segmentación en grupo; referencias y tarea distintas de YuNet. |',
  '| Detector HOG propio | 15 escenas sintéticas procedurales; etiquetas geométricas automáticas | TP 16, FP 109, FN 31; precisión 12,8 %, recall 34,0 %, F1 18,6 %; 1/9 espaldas | Anotaciones derivadas de geometría; no transferible a fotos naturales. |',
  '', 'Estos resultados usan tareas, conjuntos, anotaciones y verificadores distintos. No deben ordenarse como una clasificación entre modelos ni agregarse en una métrica global.',
  '', '## Privacidad y rutas de salida', '',
  '- Se reejecutó la suite local del Lab: detectores y procesadores reales, estados bloqueados para boletín/foto y solicitudes fuera del origen local interceptadas.',
  `- Recorrido de extremo a extremo del Lab: ${lab.browser}, solicitudes externas ${lab.outboundRequests}; ${labWebkit.browser}, solicitudes externas ${labWebkit.outboundRequests}. En ambos no se observaron solicitudes externas permitidas ni errores de página. El PDF sintético descargado se inspeccionó con qpdf/QDF; el archivo dañado mantuvo un error técnico explícito.`,
  '- Esta corrida no arranca Functions ni captura logs de backend, Firestore WebChannel o Storage. Los testigos inspeccionados son sintéticos y el alcance de almacenamiento/logs queda parcial.',
  '- Se reejecutaron las pruebas existentes de puerta de chat, inventario y transportes de navegador con mutaciones aisladas. Cubren caminos concretos; no constituyen una prueba global de todas las rutas de Chispa.',
  '- Corrector, Portafolio, marketplace, generadores, Aula Viva, otras subidas y rutas heredadas siguen pendientes de integración/validación según el inventario de privacidad. No deben anunciarse como protegidas.',
  '', '## Alcance de distribución', '',
  '- El código original está bajo Apache License 2.0; el paquete conserva `private: true` y no se publica en npm por este flujo. El informe no concede derechos sobre marcas ni recursos de terceros.',
  '- `benchmarks/` y `lab/` no forman parte del tarball de npm. Las capturas del Lab están en el repositorio para documentar recorridos concretos, no como prueba de cobertura.',
  '- Estos datos no permiten afirmar recall real, anonimización general, cobertura completa de fotos/documentos ni protección integral de rutas de Chispa.',
  '', 'Resultados estructurados: [phase8-results.json](./results/phase8-results.json), [phase8-node.json](./results/phase8-node.json), [phase8-pdf-browser.json](./results/phase8-pdf-browser.json).', ''
].join('\n')
await writeFile(reportPath, historicalReport.replace(/\n*Resultados estructurados:.+\n?$/u, '') + pdfSection)
if (currentPdf) {
  const currentReportPath = resolve(root, 'PHASE8_CURRENT_REPORT.md')
  const currentReport = await readFile(currentReportPath, 'utf8')
  const currentPdfSection = [
    '', '## PDF en navegador — repetición actual', '',
    `La prueba local de navegador midió el PDF sintético de texto ${currentPdf.safePdf.status}: entrada de ${currentPdf.safePdf.inputBytes} bytes y salida de ${currentPdf.safePdf.outputBytes} bytes. En cinco ejecuciones, p50 ${currentPdf.safePdf.performance.p50Ms.toFixed(2).replace('.', ',')} ms, p95 ${currentPdf.safePdf.performance.p95Ms.toFixed(2).replace('.', ',')} ms y máximo ${currentPdf.safePdf.performance.maxMs.toFixed(2).replace('.', ',')} ms.`,
    'El informe histórico registra que un PDF sintético con cédula se bloqueó por una diferencia entre OCR y capa de texto. Esta repetición con el código actual sanitizó la entrada sintética y verificó la caja emitida, sus píxeles y la ausencia del testigo en QDF. Los resultados corresponden a versiones distintas del motor y no demuestran cobertura general.',
    `- PDF sintético con cédula: ${currentPdf.sensitivePdf.status}${currentPdf.sensitivePdf.error ? ` (${currentPdf.sensitivePdf.error})` : ''}; detecciones: ${currentPdf.sensitivePdf.categories.join(', ') || 'ninguna'}. Cuando se sanitiza, la prueba exige al menos una caja OCR de cédula, comprueba sus píxeles en negro opaco y busca el testigo en los objetos QDF.`,
    `- PDF con OCR de umbral alto: ${currentPdf.higherConfidenceThreshold.status} (${currentPdf.higherConfidenceThreshold.error}). Identificador: ${currentPdf.identifierPdf.status}${currentPdf.identifierPdf.error ? ` (${currentPdf.identifierPdf.error})` : ''}. PDF médico: ${currentPdf.health.status} (${currentPdf.health.error}).`,
    `- Contenido gráfico y adjuntos: ${currentPdf.visualContent.error} y ${currentPdf.attachment.error}; cifrados: ${currentPdf.encrypted.error} y ${currentPdf.encryptedWithoutUserPassword.error}; dañado: ${currentPdf.damaged.error}. Solicitudes externas observadas: ${currentPdf.unexpectedRequests}; WebSockets externos observados: ${currentPdf.unexpectedWebSockets}; errores de página: ${currentPdf.pageErrors}.`,
    `- El harness geométrico aislado comprobó la caja desplazada conocida y sus píxeles: ${currentPdf.shiftedOcrGeometry.pixelVerification.passed}. No es una evaluación de cobertura OCR. El QDF y las cajas verifican este fixture sintético, no todas las regiones de documentos reales.`,
    `- Para repetir este recorrido y guardar su salida: \`SHIELD_PHASE8_PDF_RESULT=benchmarks/results/phase8-pdf-browser-current.json npm run test:files-browser\`. JSON: [phase8-pdf-browser-current.json](./results/phase8-pdf-browser-current.json).`, ''
  ].join('\n')
  await writeFile(currentReportPath, currentReport.replace(/\n## PDF en navegador — repetición actual[\s\S]*$/u, '').replace(/\n*$/u, '\n') + currentPdfSection)
}
process.stdout.write(`${JSON.stringify({ combined: resolve(root, 'results/phase8-results.json'), report: reportPath,
  pdf: { safeStatus: pdf.safePdf.status, labSchoolStatus: lab.pdfSchool, damagedStatus: lab.damagedPdf,
    sensitiveStatus: pdf.sensitivePdf.status, error: pdf.sensitivePdf.error,
    externalRequests: pdf.unexpectedRequests, safeP50Ms: pdf.safePdf.performance.p50Ms, safeP95Ms: pdf.safePdf.performance.p95Ms } }, null, 2)}\n`)
