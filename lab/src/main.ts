import '@fontsource/plus-jakarta-sans/400.css'
import '@fontsource/plus-jakarta-sans/500.css'
import '@fontsource/plus-jakarta-sans/600.css'
import '@fontsource/plus-jakarta-sans/700.css'
import './styles.css'

const app = document.querySelector<HTMLDivElement>('#app')!
const workerSrc = '/assets/shield/pdf/pdf.worker.mjs'
const tesseractRoot = '/assets/tesseract'

const examples = {
  text: {
    name: 'Nombre e identificador',
    value: 'La estudiante Ana Pérez prepara una actividad de historia. CI 1234567-2. Ana Pérez presenta una línea de tiempo sobre Artigas.'
  },
  health: {
    name: 'Información que se bloquea',
    value: 'La estudiante tiene diagnóstico de dislexia y necesita apoyos individuales.'
  },
  txt: 'La estudiante Ana Pérez prepara historia. CI 1234567-2.',
  csv: 'Nombre,Actividad\r\nAna Pérez,Historia del Uruguay\r\n',
  grades: 'Estudiante,Nota\r\nEstudiante 1,8\r\n'
}

let activeMode: 'text' | 'documents' | 'photos' = 'text'
let shieldModulePromise: Promise<typeof import('../../dist/index.js')> | undefined
let pseudonyms: ReturnType<typeof import('../../dist/index.js')['createMemoryPseudonymMap']> | undefined
let currentFile: File | undefined
let currentImageUrl: string | undefined
let lastDownload: { bytes: Uint8Array; fileName: string; mimeType: string } | undefined
let busy = false
let operationVersion = 0

app.innerHTML = `
  <div class="lab-shell">
    <header class="topbar">
      <a class="brand" href="#" aria-label="Chispa Shield Lab, inicio">
        <span class="brand-mark"><img src="/assets/branding/chispa-shield-simbolo.svg" alt="" /></span>
        <span><strong>Chispa Shield</strong><small>LABORATORIO LOCAL</small></span>
      </a>
      <div class="top-status" aria-label="Estado de seguridad">
        <span class="status-pill"><i class="dot mint"></i>Procesamiento local</span>
        <span class="status-pill"><i class="dot amber"></i>Protección experimental</span>
        <span class="status-pill lock-pill"><span aria-hidden="true">▣</span> Transmisión bloqueada</span>
      </div>
      <button class="icon-button" id="clear-button" type="button" title="Limpiar el laboratorio" aria-label="Limpiar el laboratorio">↺</button>
    </header>

    <main class="main-layout">
      <aside class="sidebar">
        <div class="sidebar-intro">
          <div class="lab-icon"><img src="/assets/branding/chispa-shield-simbolo.svg" alt="" /></div>
          <p class="eyebrow">CHISPA SHIELD</p>
          <h1>Probá la protección<br />antes de compartir.</h1>
          <p class="sidebar-copy">Un laboratorio local para explorar qué detecta Shield y cuándo decide bloquear.</p>
        </div>
        <nav class="mode-nav" aria-label="Experiencias">
          <button class="mode-button active" data-mode="text" type="button"><span class="mode-icon">T</span><span><b>Texto</b><small>Analizá y compará</small></span><span class="nav-arrow">›</span></button>
          <button class="mode-button" data-mode="documents" type="button"><span class="mode-icon">▤</span><span><b>Documentos</b><small>TXT · CSV · PDF</small></span><span class="nav-arrow">›</span></button>
          <button class="mode-button" data-mode="photos" type="button"><span class="mode-icon">▧</span><span><b>Fotografías</b><small>Bloqueo visual activo</small></span><span class="nav-arrow">›</span></button>
        </nav>
        <div class="sidebar-note"><span class="note-lock">▣</span><div><b>Sin conexiones externas</b><p>El contenido permanece en esta sesión local.</p></div></div>
        <div class="sidebar-footer"><span class="mini-dot"></span> ` + `validated: false` + ` <span class="footer-divider">·</span> sin persistencia</div>
      </aside>

      <section class="workspace" aria-live="polite">
        <div class="workspace-head">
          <div><p class="eyebrow" id="mode-eyebrow">EXPERIENCIA 01</p><h2 id="mode-title">Texto sensible, detectado localmente.</h2><p id="mode-description">Escribí datos ficticios y compará el contenido original con la salida real del motor.</p></div>
          <span class="local-seal"><span>✓</span> SOLO EN ESTE DISPOSITIVO</span>
        </div>

        <div class="examples-row" id="examples-row" aria-label="Ejemplos rápidos"></div>

        <div class="compare-grid" id="compare-grid">
          <article class="compare-card original-card">
            <div class="card-head"><div><span class="step-index">01</span><div><h3 id="original-title">Original</h3><p id="original-meta">Tu contenido, antes del análisis</p></div></div><span class="state-label neutral">LOCAL</span></div>
            <div class="card-content" id="original-content"></div>
          </article>
          <div class="compare-bridge" aria-hidden="true"><span>→</span><small>Shield</small></div>
          <article class="compare-card output-card">
            <div class="card-head"><div><span class="step-index result-step">02</span><div><h3 id="result-title">Resultado Shield</h3><p id="result-meta">Todavía no se analizó</p></div></div><span class="state-label pending" id="result-state">EN ESPERA</span></div>
            <div class="card-content result-content" id="result-content"><div class="empty-result"><span class="empty-shield">✳</span><b>La comparación aparece acá</b><p>Elegí un ejemplo o escribí contenido ficticio.</p></div></div>
          </article>
        </div>

        <div class="action-row" id="action-row">
          <div class="action-hint"><span class="hint-icon">i</span><span id="action-hint">Usá ejemplos ficticios. Nada se guarda ni se envía.</span></div>
          <div class="action-buttons" id="action-buttons"><button class="button secondary" id="clear-content" type="button">Limpiar</button><button class="button primary" id="analyze-button" type="button"><span>Analizar localmente</span><span class="button-arrow">↗</span></button></div>
        </div>

        <section class="detections-panel" id="detections-panel" hidden>
          <div class="detections-heading"><div><p class="eyebrow">LECTURA DEL MOTOR</p><h3>Qué encontró Shield</h3></div><span class="coverage-note">Las detecciones no prueban ausencia de otros datos.</span></div>
          <div id="detections-list" class="detections-list"></div>
        </section>

        <footer class="workspace-footer"><span>Motor local <b>·</b> <span id="engine-state">Sin ejecutar</span></span><span>Sin Firebase <b>·</b> Sin IA externa <b>·</b> Sin analítica</span></footer>
      </section>
    </main>
    <div class="toast" id="toast" role="status" aria-live="polite"></div>
  </div>`

const $ = <T extends Element>(selector: string) => document.querySelector<T>(selector)!
const originalContent = $('#original-content')
const resultContent = $('#result-content')
const resultState = $('#result-state')
const resultMeta = $('#result-meta')
const analyzeButton = $('#analyze-button') as HTMLButtonElement
const downloadButton = document.createElement('button')
downloadButton.className = 'button download-button'
downloadButton.type = 'button'
downloadButton.textContent = '↓ Descargar copia local'
downloadButton.hidden = true
$('#action-buttons')?.append(downloadButton)

function setMode(mode: typeof activeMode) {
  activeMode = mode
  document.querySelectorAll<HTMLButtonElement>('.mode-button').forEach((button) => button.classList.toggle('active', button.dataset.mode === mode))
  const labels = {
    text: ['EXPERIENCIA 01', 'Texto sensible, detectado localmente.', 'Escribí datos ficticios y compará el contenido original con la salida real del motor.'],
    documents: ['EXPERIENCIA 02', 'Documentos, procesados antes de salir.', 'Cargá un TXT, CSV o PDF ficticio. Shield analiza el archivo con los procesadores locales disponibles.'],
    photos: ['EXPERIENCIA 03', 'Imágenes que Shield todavía bloquea.', 'La protección de fotografías sigue sin validar. El motor real bloquea las imágenes sin generar una copia alternativa.']
  }[mode]
  $('#mode-eyebrow').textContent = labels[0]
  $('#mode-title').textContent = labels[1]
  $('#mode-description').textContent = labels[2]
  resetComparison()
  renderExamples()
  renderInput()
}

function renderExamples() {
  const row = $('#examples-row')
  if (activeMode === 'text') {
    row.innerHTML = `<span class="examples-label">PROBÁ UN EJEMPLO</span><button class="example-chip" data-example="text">Nombre + cédula <span>↗</span></button><button class="example-chip" data-example="health">Dato médico <span>↗</span></button>`
  } else if (activeMode === 'documents') {
    row.innerHTML = `<span class="examples-label">DOCUMENTOS SINTÉTICOS</span><button class="example-chip" data-example="txt">TXT <span>↗</span></button><button class="example-chip" data-example="csv">CSV <span>↗</span></button><button class="example-chip" data-example="grades">Boletín CSV <span>↗</span></button><button class="example-chip" data-example="pdf">PDF escolar <span>↗</span></button><button class="example-chip" data-example="pdf-health">PDF médico <span>↗</span></button>`
  } else {
    row.innerHTML = `<span class="examples-label">IMAGEN FICTICIA</span><button class="example-chip" data-example="illustration">Escena de aula ilustrada <span>↗</span></button><label class="example-chip upload-chip">Elegir imagen local <input id="image-file" type="file" accept="image/png,image/jpeg" hidden /></label>`
  }
  row.querySelectorAll<HTMLButtonElement>('[data-example]').forEach((button) => button.addEventListener('click', () => void activateExample(button.dataset.example ?? '')))
  row.querySelector<HTMLInputElement>('#image-file')?.addEventListener('change', (event) => {
    const file = (event.currentTarget as HTMLInputElement).files?.[0]
    if (file) void analyzePhoto(file)
  })
}

function renderInput() {
  originalContent.innerHTML = ''
  if (activeMode === 'text') {
    originalContent.innerHTML = `<textarea id="text-input" class="text-input" aria-label="Texto ficticio para analizar" spellcheck="false"></textarea><div class="input-foot"><span>El análisis ocurre en esta pestaña</span><span id="char-count">0 caracteres</span></div>`
    const input = $('#text-input') as HTMLTextAreaElement
    input.value = examples.text.value
    input.addEventListener('input', () => {
      $('#char-count').textContent = `${input.value.length.toLocaleString('es-UY')} caracteres`
      if (busy) cancelOperation()
    })
    input.dispatchEvent(new Event('input'))
  } else if (activeMode === 'documents') {
    originalContent.innerHTML = `<div class="file-drop" id="file-drop"><div class="file-icon">▤</div><b>Elegí un documento ficticio</b><p>TXT, CSV o PDF · hasta 20 MB<br />No se transmite ni persiste.</p><label class="button secondary file-pick">Seleccionar archivo<input id="document-file" type="file" accept=".txt,.csv,.pdf,text/plain,text/csv,application/pdf" hidden /></label><span class="file-name" id="file-name">o activá uno de los ejemplos de arriba</span></div>`
    $('#document-file')?.addEventListener('change', (event) => {
      const file = (event.currentTarget as HTMLInputElement).files?.[0]
      if (!file) return
      currentFile = file
      $('#file-name').textContent = file.name
      $('#original-meta').textContent = `${file.name} · ${formatBytes(file.size)} · local`
      void processDocument(file)
    })
  } else {
    originalContent.innerHTML = `<div class="photo-empty" id="photo-empty"><div class="illustration-frame"><img src="/classroom-illustration.svg" alt="Ilustración ficticia de un aula; no es una fotografía" /></div><div class="illustration-caption"><span class="illustration-tag">ILUSTRACIÓN · NO ES UN RESULTADO DEL DETECTOR</span><p>Escena de aula creada para mostrar el estado visual. No representa una foto procesada por Shield.</p></div></div>`
  }
  $('#original-title').textContent = activeMode === 'photos' ? 'Vista ilustrativa' : activeMode === 'documents' ? 'Documento original' : 'Contenido original'
  $('#original-meta').textContent = activeMode === 'text' ? 'Editable · se mantiene en memoria' : activeMode === 'documents' ? 'Esperando archivo' : 'Arte local · contenido ficticio'
  analyzeButton.querySelector('span')!.textContent = activeMode === 'text' ? 'Analizar localmente' : activeMode === 'documents' ? 'Analizar documento' : 'Verificar bloqueo'
  $('#action-hint').textContent = activeMode === 'photos' ? 'Las imágenes no generan una copia sanitizada mientras la protección visual siga sin validar.' : 'Usá ejemplos ficticios. Nada se guarda ni se envía.'
}

function resetComparison() {
  operationVersion += 1
  setBusy(false)
  downloadButton.hidden = true
  lastDownload = undefined
  $('#detections-panel').hidden = true
  $('#engine-state').textContent = 'Sin ejecutar'
  resultState.className = 'state-label pending'
  resultState.textContent = 'EN ESPERA'
  resultMeta.textContent = 'Todavía no se analizó'
  resultContent.innerHTML = `<div class="empty-result"><span class="empty-shield">✳</span><b>La comparación aparece acá</b><p>Elegí un ejemplo o escribí contenido ficticio.</p></div>`
  if (currentImageUrl) URL.revokeObjectURL(currentImageUrl)
  currentImageUrl = undefined
  if (activeMode !== 'documents') currentFile = undefined
}

async function activateExample(example: string) {
  const activation = ++operationVersion
  setBusy(false)
  lastDownload = undefined
  downloadButton.hidden = true
  if (activeMode === 'text') {
    const value = example === 'health' ? examples.health.value : examples.text.value
    const input = $('#text-input') as HTMLTextAreaElement
    input.value = value
    input.dispatchEvent(new Event('input'))
    return void analyzeTextInput()
  }
  if (activeMode === 'photos') {
    if (example !== 'illustration') return
    const file = await illustrationFile()
    if (!isCurrentOperation(activation)) return
    return void analyzePhoto(file)
  }
  let file: File
  if (example === 'txt') file = new File([examples.txt], 'informe-ficticio.txt', { type: 'text/plain' })
  else if (example === 'csv') file = new File([examples.csv], 'actividades-ficticias.csv', { type: 'text/csv' })
  else if (example === 'grades') file = new File([examples.grades], 'boletin-ficticio.csv', { type: 'text/csv' })
  else if (example === 'pdf' || example === 'pdf-health') {
    const bytes = await createPdfExample(example === 'pdf-health')
    if (!isCurrentOperation(activation)) return
    file = new File([bytes], example === 'pdf' ? 'informe-escolar-ficticio.pdf' : 'informe-medico-ficticio.pdf', { type: 'application/pdf' })
  }
  else return
  if (!isCurrentOperation(activation)) return
  currentFile = file
  const fileNameLabel = document.querySelector<HTMLElement>('#file-name')
  if (fileNameLabel) fileNameLabel.textContent = `${file.name} · ${formatBytes(file.size)}`
  $('#original-meta').textContent = `${file.name} · ${formatBytes(file.size)} · sintético local`
  await processDocument(file)
}

async function analyzeTextInput() {
  const operation = beginOperation()
  const input = $('#text-input') as HTMLTextAreaElement
  const source = input.value
  resetResult()
  setBusy(true)
  $('#engine-state').textContent = 'Analizando texto local'
  try {
    const { analyzeText, sanitize, createPolicy, createMemoryPseudonymMap } = await getShield()
    if (!isCurrentOperation(operation)) return
    pseudonyms ??= createMemoryPseudonymMap()
    const analysis = await analyzeText(source, { context: { purpose: 'education' } })
    if (!isCurrentOperation(operation)) return
    showDetections(analysis.detections)
    if (!analysis.supported || !analysis.analyzed || analysis.status === 'failed') {
      showBlocked(analysis.error?.code ?? 'ANALYSIS_FAILED', 'Shield no pudo completar el análisis del texto.')
      return
    }
    if (analysis.status === 'blocked') {
      showBlocked('POLICY_BLOCK', 'La política requiere bloquear este texto por la información y el contexto detectados.')
      return
    }
    if (analysis.detections.length === 0) {
      showStatus('analyzed', 'Sin detecciones', 'No se detectaron coincidencias con las reglas actuales. Esto no demuestra que el texto esté libre de datos sensibles.')
      resultContent.innerHTML = `<div class="safe-preview"><span class="safe-check">✓</span><b>No hubo detecciones</b><p>El motor no encontró coincidencias en este ejemplo. La cobertura no está validada.</p></div>`
      return
    }
    const sanitized = await sanitize(source, analysis.detections, createPolicy(), { mode: 'pseudonym', pseudonyms, context: { purpose: 'education' } })
    if (!isCurrentOperation(operation)) return
    if (sanitized.status !== 'sanitized' || sanitized.text === undefined) {
      showBlocked('SANITIZATION_FAILED', 'La salida no superó el reanálisis del motor; el contenido permanece bloqueado.')
      return
    }
    showStatus('sanitized', `${analysis.detections.length} detecciones`, 'Salida real de sanitize(); no es aprobación para compartir.')
    resultContent.innerHTML = `<div class="text-result-wrap"><div class="result-banner"><span class="redaction-symbol">✳</span><div><b>Contenido procesado localmente</b><small>Se aplicaron las reglas reales de Shield.</small></div></div><div class="result-text" id="sanitized-text"></div><div class="result-foot"><span>Reanálisis: sin categorías críticas restantes</span><span class="tiny-lock">▣ No transmisible</span></div></div>`
    $('#sanitized-text').textContent = sanitized.text
    lastDownload = { bytes: new TextEncoder().encode(sanitized.text), fileName: 'texto-sanitizado.txt', mimeType: 'text/plain;charset=utf-8' }
    downloadButton.hidden = false
  } catch {
    if (isCurrentOperation(operation)) showBlocked('ANALYSIS_FAILED', 'Ocurrió un error local. No se muestra ni registra el contenido como resultado.')
  } finally { if (isCurrentOperation(operation)) setBusy(false) }
}

async function processDocument(file: File) {
  const operation = beginOperation()
  resetResult()
  setBusy(true)
  $('#engine-state').textContent = 'Analizando documento local'
  resultContent.innerHTML = `<div class="loading-preview"><span class="spinner"></span><b>Procesando en este dispositivo</b><p>El contenido no sale de esta pestaña.</p></div>`
  try {
    const { analyzeFile } = await getShield()
    if (!isCurrentOperation(operation)) return
    const bytes = new Uint8Array(await file.arrayBuffer())
    if (!isCurrentOperation(operation)) return
    const format = formatFromName(file.name)
    const result = await analyzeFile(file, {
      format,
      fileName: file.name,
      mimeType: file.type,
      sanitizationMode: 'marker',
      pdf: { workerSrc, tesseractRoot }
    })
    if (!isCurrentOperation(operation)) return
    showDetections(result.detections)
    if (result.status === 'blocked' || result.status === 'failed' || result.status === 'unsupported' || !result.supported || !result.analyzed) {
      if (format !== 'pdf' && !await renderPreviewOrBlock(originalContent, bytes, file.type || mimeFromName(file.name), operation)) return
      showBlocked(result.error?.code ?? 'UNSUPPORTED_CONTENT', result.error?.message ?? 'Este archivo no se puede procesar con seguridad.')
      return
    }
    if (!await renderPreviewOrBlock(originalContent, bytes, file.type || mimeFromName(file.name), operation)) return
    if (!isCurrentOperation(operation)) return
    if (result.status === 'sanitized' && result.sanitizedBytes?.byteLength) {
      showStatus('sanitized', `${result.detections.length} detecciones`, 'Copia nueva generada por Shield · sigue siendo experimental.')
      if (format === 'pdf') {
        if (!await renderPreviewOrBlock(resultContent, result.sanitizedBytes, 'application/pdf', operation)) return
      } else renderTextDocumentResult(resultContent, result.sanitizedBytes, format, file.name)
      if (!isCurrentOperation(operation)) return
      lastDownload = { bytes: result.sanitizedBytes, fileName: `sanitizado-${file.name}`, mimeType: file.type || mimeFromName(file.name) }
      downloadButton.hidden = false
      return
    }
    showStatus('analyzed', 'Sin cambios generados', 'No se encontraron datos para sustituir; no se ofrece descarga como archivo sanitizado.')
    resultContent.innerHTML = `<div class="safe-preview"><span class="safe-check">✓</span><b>Documento analizado</b><p>No hubo sustituciones que habiliten una descarga experimental. La cobertura del motor no está validada.</p></div>`
  } catch {
    if (isCurrentOperation(operation)) showBlocked('LOCAL_PROCESSING_FAILED', 'No se pudo procesar el archivo en este dispositivo. El archivo permanece bloqueado.')
  } finally { if (isCurrentOperation(operation)) setBusy(false) }
}

async function analyzePhoto(file: File) {
  const operation = beginOperation()
  resetResult()
  setBusy(true)
  currentFile = file
  if (currentImageUrl) URL.revokeObjectURL(currentImageUrl)
  currentImageUrl = URL.createObjectURL(file)
  const isIllustration = file.name === 'ilustracion-aula-ficticia.png'
  const illustrationLabel = isIllustration ? '<span class="local-photo-tag illustration-photo-tag">ILUSTRACIÓN FICTICIA · NO ES UNA FOTO NI UNA SALIDA DEL DETECTOR</span>' : ''
  originalContent.innerHTML = `<div class="photo-preview"><img src="${currentImageUrl}" alt="Vista local de imagen ficticia" /><span class="local-photo-tag">VISTA LOCAL · NO ENVIADA</span>${illustrationLabel}</div>`
  $('#original-title').textContent = 'Imagen original'
  $('#original-meta').textContent = `${file.name} · ${formatBytes(file.size)}`
  $('#engine-state').textContent = 'Aplicando política de imágenes'
  try {
    const { analyzeImage } = await getShield()
    if (!isCurrentOperation(operation)) return
    const result = await analyzeImage(file)
    if (!isCurrentOperation(operation)) return
    showDetections(result.detections)
    showBlocked(result.error?.code ?? 'IMAGE_PROTECTION_UNVALIDATED', 'Shield bloquea todas las imágenes: la detección visual todavía no está validada.')
  } catch {
    if (isCurrentOperation(operation)) showBlocked('IMAGE_PROTECTION_UNVALIDATED', 'No hay un procesador visual validado. La imagen permanece bloqueada.')
  } finally { if (isCurrentOperation(operation)) setBusy(false) }
}

function showDetections(detections: Array<{ category: string; start: number; end: number; severity: string; subject: string }>) {
  const panel = $('#detections-panel')
  const list = $('#detections-list')
  panel.hidden = false
  if (detections.length === 0) {
    list.innerHTML = `<span class="no-detections">Sin coincidencias encontradas por esta ejecución.</span>`
    return
  }
  list.innerHTML = ''
  for (const detection of detections) {
    const chip = document.createElement('span')
    chip.className = `detection-chip ${detection.severity === 'critical' ? 'critical' : ''}`
    chip.textContent = `${categoryLabel(detection.category)} · ${detection.subject}`
    chip.title = `Posición ${detection.start}–${detection.end}; se omite el valor detectado.`
    list.append(chip)
  }
}

async function renderPreviewOrBlock(container: Element, bytes: Uint8Array, mime: string, operation: number): Promise<boolean> {
  try {
    await renderDocumentPreview(container, bytes, mime, operation)
    return isCurrentOperation(operation)
  } catch {
    if (isCurrentOperation(operation)) showBlocked('LOCAL_PREVIEW_FAILED', 'No se pudo mostrar una vista previa local. El archivo permanece bloqueado y no se habilitó la descarga.')
    return false
  }
}

function renderTextDocumentResult(container: Element, bytes: Uint8Array, format: string, fileName: string) {
  const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes)
  container.innerHTML = `<div class="text-doc-result"><div class="file-result-header"><span class="file-icon small">${format === 'csv' ? '▦' : 'T'}</span><div><b>${escapeHtml(fileName)}</b><small>Salida nueva de Shield · ${format.toUpperCase()}</small></div><span class="state-label sanitized-label">SANITIZADO</span></div><pre class="document-text"></pre><div class="result-foot"><span>Bytes reanalizados por el motor textual</span><span class="tiny-lock">▣ No transmisible</span></div></div>`
  container.querySelector('pre')!.textContent = text
}

async function renderDocumentPreview(container: Element, bytes: Uint8Array, mime: string, operation: number) {
  if (!isCurrentOperation(operation)) return
  if (mime !== 'application/pdf') {
    const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes)
    container.innerHTML = `<div class="document-text-preview"><span class="state-label sanitized-label">${mime === 'text/csv' ? 'CSV LOCAL' : 'TXT LOCAL'}</span><pre class="document-text"></pre></div>`
    container.querySelector('pre')!.textContent = text
    return
  }
  const pdfjs = await import('pdfjs-dist')
  if (!isCurrentOperation(operation)) return
  pdfjs.GlobalWorkerOptions.workerSrc = workerSrc
  const loadingTask = pdfjs.getDocument({ data: bytes.slice(), stopAtErrors: true, disableAutoFetch: true, disableStream: true })
  try {
    const pdf = await loadingTask.promise
    const page = await pdf.getPage(1)
    const scale = 0.9
    const viewport = page.getViewport({ scale })
    const canvas = document.createElement('canvas')
    canvas.className = 'pdf-canvas'
    canvas.width = Math.ceil(viewport.width)
    canvas.height = Math.ceil(viewport.height)
    const context = canvas.getContext('2d', { alpha: false })
    if (!context) throw new Error('CANVAS_UNAVAILABLE')
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    await page.render({ canvas, canvasContext: context, viewport, background: '#ffffff' }).promise
    if (!isCurrentOperation(operation)) return
    container.innerHTML = `<div class="pdf-document"><div class="pdf-document-head"><span class="pdf-badge">PDF</span><span>Vista renderizada localmente · página 1 de ${pdf.numPages}</span></div><div class="pdf-page-slot"></div></div>`
    container.querySelector('.pdf-page-slot')!.append(canvas)
    page.cleanup()
  } finally { await loadingTask.destroy() }
}

function showStatus(status: 'sanitized' | 'analyzed', label: string, meta: string) {
  resultState.className = `state-label ${status === 'sanitized' ? 'sanitized-label' : 'analyzed-label'}`
  resultState.textContent = status === 'sanitized' ? 'SALIDA EXPERIMENTAL' : 'ANALIZADO'
  resultMeta.textContent = meta
  $('#engine-state').textContent = label
  downloadButton.hidden = !lastDownload || activeMode === 'text'
  if (activeMode === 'text' && status === 'sanitized') downloadButton.hidden = false
}

function showBlocked(code: string, message: string) {
  lastDownload = undefined
  downloadButton.hidden = true
  resultState.className = 'state-label blocked-label'
  resultState.textContent = 'BLOQUEADO'
  resultMeta.textContent = code
  $('#engine-state').textContent = `Bloqueo · ${code}`
  resultContent.innerHTML = `<div class="blocked-result"><div class="blocked-icon">▣</div><div><span class="blocked-kicker">SHIELD NO APRUEBA ESTE CONTENIDO</span><h4>Se detuvo el procesamiento</h4><p></p><small>No hay copia sanitizada para descargar. No se realizó ninguna transmisión.</small></div></div>`
  resultContent.querySelector('p')!.textContent = message
}

function resetResult() {
  lastDownload = undefined
  downloadButton.hidden = true
  $('#detections-panel').hidden = true
  resultState.className = 'state-label pending'
  resultState.textContent = 'PROCESANDO'
  resultMeta.textContent = 'Análisis local en curso'
}

function setBusy(value: boolean) {
  busy = value
  analyzeButton.disabled = value
  analyzeButton.innerHTML = value ? `<span class="spinner"></span><span>Analizando localmente</span>` : `<span>${activeMode === 'text' ? 'Analizar localmente' : activeMode === 'documents' ? 'Analizar documento' : 'Verificar bloqueo'}</span><span class="button-arrow">↗</span>`
}

function beginOperation(): number {
  operationVersion += 1
  setBusy(true)
  return operationVersion
}

function isCurrentOperation(operation: number): boolean {
  return operation === operationVersion
}

function cancelOperation(): void {
  operationVersion += 1
  setBusy(false)
  lastDownload = undefined
  downloadButton.hidden = true
  $('#detections-panel').hidden = true
  resultState.className = 'state-label pending'
  resultState.textContent = 'EN ESPERA'
  resultMeta.textContent = 'El contenido cambió; volvé a analizarlo'
  $('#engine-state').textContent = 'Análisis anterior descartado'
  resultContent.innerHTML = `<div class="empty-result"><span class="empty-shield">✳</span><b>La comparación necesita actualizarse</b><p>El contenido cambió durante el análisis. Ejecutalo de nuevo.</p></div>`
}

function formatFromName(name: string): 'txt' | 'csv' | 'pdf' | undefined {
  const ext = name.split('.').pop()?.toLowerCase()
  return ext === 'txt' || ext === 'csv' || ext === 'pdf' ? ext : undefined
}
function mimeFromName(name: string): string { return name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : name.toLowerCase().endsWith('.csv') ? 'text/csv' : 'text/plain' }
function categoryLabel(category: string): string { return ({ uruguay_id: 'Cédula uruguaya', person_name: 'Nombre personal', phone: 'Teléfono', email: 'Correo', birth_date: 'Fecha de nacimiento', configured_id: 'Identificador', student_record: 'Registro escolar', health: 'Información de salud', family_relation: 'Relación familiar', indirect_identifier: 'Identificación indirecta', address: 'Dirección' } as Record<string, string>)[category] ?? 'Dato sensible' }
function formatBytes(bytes: number): string { return bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB` }
function escapeHtml(value: string): string { return value.replace(/[&<>"']/gu, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char) }

async function createPdfExample(health: boolean): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib')
  const pdf = await PDFDocument.create({ updateMetadata: false })
  const page = pdf.addPage([595, 842])
  const font = await pdf.embedFont(StandardFonts.Helvetica)
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  page.drawText('INFORME ESCOLAR FICTICIO', { x: 54, y: 770, size: 22, font: bold, color: rgb(0.12, 0.25, 0.25) })
  page.drawText('Muestra local de Chispa Shield Lab', { x: 54, y: 735, size: 12, font })
  page.drawText('Unidad: Historia · Material de demostración', { x: 54, y: 690, size: 13, font })
  if (health) {
    page.drawText('La estudiante ficticia tiene diagnóstico de dislexia.', { x: 54, y: 625, size: 16, font })
  } else {
    page.drawText('Identificador de prueba: CI 1234567-2', { x: 54, y: 625, size: 21, font: bold })
  }
  page.drawText('Documento sintético; no pertenece a ninguna institución real.', { x: 54, y: 560, size: 11, font })
  return new Uint8Array(await pdf.save({ useObjectStreams: false }))
}

async function illustrationFile(): Promise<File> {
  const response = await fetch('/classroom-illustration.svg', { cache: 'no-store' })
  if (!response.ok) throw new Error('LOCAL_ILLUSTRATION_UNAVAILABLE')
  const imageUrl = URL.createObjectURL(await response.blob())
  try {
    const image = new Image()
    image.src = imageUrl
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.naturalWidth
    canvas.height = image.naturalHeight
    const context = canvas.getContext('2d')
    if (!context) throw new Error('CANVAS_UNAVAILABLE')
    context.drawImage(image, 0, 0)
    const png = await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('IMAGE_ENCODE_FAILED')), 'image/png'))
    canvas.width = 0
    canvas.height = 0
    return new File([png], 'ilustracion-aula-ficticia.png', { type: 'image/png' })
  } finally { URL.revokeObjectURL(imageUrl) }
}

$('#analyze-button').addEventListener('click', () => {
  if (busy) return
  if (activeMode === 'text') void analyzeTextInput()
  else if (activeMode === 'documents' && currentFile) void processDocument(currentFile)
  else if (activeMode === 'photos') void analyzePhoto(currentFile ?? new File([], 'sin-imagen.png', { type: 'image/png' }))
  else showToast('Elegí un ejemplo o un archivo local primero.')
})

downloadButton.addEventListener('click', () => {
  if (!lastDownload || resultState.textContent !== 'SALIDA EXPERIMENTAL') return
  const blob = new Blob([lastDownload.bytes], { type: lastDownload.mimeType })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = lastDownload.fileName
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  showToast('Copia descargada localmente. Es experimental y no está validada para compartir datos sensibles.')
})

$('#clear-content').addEventListener('click', () => {
  if (activeMode === 'text') {
    const input = $('#text-input') as HTMLTextAreaElement
    input.value = ''
    input.dispatchEvent(new Event('input'))
  }
  currentFile = undefined
  resetComparison()
  if (activeMode === 'documents') renderInput()
  showToast('La comparación se limpió de esta sesión.')
})
$('#clear-button').addEventListener('click', () => {
  pseudonyms?.destroy()
  pseudonyms = undefined
  if (currentImageUrl) URL.revokeObjectURL(currentImageUrl)
  currentImageUrl = undefined
  currentFile = undefined
  resetComparison()
  setMode('text')
  showToast('Sesión de laboratorio reiniciada.')
})
document.querySelectorAll<HTMLButtonElement>('.mode-button').forEach((button) => button.addEventListener('click', () => setMode(button.dataset.mode as typeof activeMode)))
function getShield(): Promise<typeof import('../../dist/index.js')> {
  shieldModulePromise ??= import('@shield-engine') as Promise<typeof import('../../dist/index.js')>
  return shieldModulePromise
}
function showToast(message: string) {
  const toast = $('#toast')
  toast.textContent = message
  toast.classList.add('visible')
  window.setTimeout(() => toast.classList.remove('visible'), 3300)
}
window.addEventListener('pagehide', () => {
  operationVersion += 1
  pseudonyms?.destroy()
  if (currentImageUrl) URL.revokeObjectURL(currentImageUrl)
})

renderExamples()
renderInput()
