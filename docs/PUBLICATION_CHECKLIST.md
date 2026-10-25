# Checklist de publicación del código fuente — Chispa Shield

**Propósito:** publicar el repositorio como software experimental abierto, **no habilitar un producto de privacidad para datos reales**.

## Preparado en el candidato de publicación

- [x] Los tres creadores confirmaron por igual la decisión de publicar el software original bajo Apache License 2.0.
- [x] `LICENSE` y `NOTICE` preparados con copyright conjunto. Código original y marcas diferenciados.
- [x] Documentación en español e inglés; resultados positivos y falsos negativos visibles.
- [x] `package.json` conserva `private: true`: no publicar en npm.
- [x] Shield conserva `validated: false`, `transmittable: false` y las fotografías bloqueadas.
- [x] CI del código candidato base [aprobada](https://github.com/rodriuy/chispa-shield/actions/runs/40212913512): tests, Lab, inventario de dependencias, escaneo del árbol y del historial de Git. Una ejecución verde no garantiza privacidad ni descarta todos los secretos.

## Comprobaciones del commit definitivo

- [ ] Esperar a que la CI del **commit que incorpora la licencia** termine correctamente y revisar que Gitleaks no emita hallazgos.
- [ ] Confirmar que en el árbol final no aparezcan credenciales, material privado, fotos reales de menores ni modelos/pesos con derechos no resueltos.
- [ ] Confirmar que los archivos y la procedencia de terceros cumplen las condiciones consignadas en `LICENSES.md`.
- [ ] Cambiar manualmente la visibilidad de GitHub a **Public**; esa acción hace visible el historial y los registros de GitHub Actions.
- [ ] Una vez público, habilitar **Settings → Security and quality → Advanced Security → Private vulnerability reporting** y comprobar **Security → Advisories → Report a vulnerability**.
- [ ] Si es posible, designar otra persona del equipo para gestionar reportes de seguridad cuando el responsable principal no esté disponible. Es una recomendación operativa, no un requisito de GitHub para publicar.
- [ ] Si se anuncia públicamente, describirlo como investigación experimental, sin afirmar que está validado ni listo para proteger datos de estudiantes.

## Limitaciones técnicas que no deben esconderse

El último sprint cubrió **69/80** casos sensibles sintéticos frente a **24/80** del baseline según el criterio evaluado, pero no bloqueó **5/30** casos críticos. Las etiquetas no fueron revisadas de manera independiente y no se evaluó el comportamiento con datos personales reales. Las pruebas de rostros son exploratorias y **no están integradas para autorizar imágenes**. La sanitización PDF solo admite subconjuntos restringidos y bloquea situaciones inciertas.

[Historia de mediciones](PROGRESO.md) · [Limitaciones](../LIMITATIONS.md) · [Modelo de amenazas](../THREAT_MODEL.md).
