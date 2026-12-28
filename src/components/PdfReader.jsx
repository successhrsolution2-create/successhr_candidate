import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Minus, Plus, Scaling } from 'lucide-react'
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs'
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'

GlobalWorkerOptions.workerSrc = workerUrl

// Keep the worker, fonts and scanned-page decoders on the app's own origin.
// Vite emits hashed assets. PDF.js asks for each one only if the document needs it.
const assets = import.meta.glob('/node_modules/pdfjs-dist/{standard_fonts/*.{ttf,pfb},cmaps/*.bcmap,wasm/*.wasm}', {
  query: '?url&no-inline', import: 'default'
})
const folders = { cMapUrl: 'cmaps', standardFontDataUrl: 'standard_fonts', wasmUrl: 'wasm' }
class PdfAssets {
  async fetch({ kind, filename }) {
    const resolveUrl = assets['/node_modules/pdfjs-dist/' + folders[kind] + '/' + filename]
    if (!resolveUrl) throw new Error('Missing PDF asset')
    const response = await fetch(await resolveUrl())
    if (!response.ok) throw new Error('Could not load PDF asset')
    return new Uint8Array(await response.arrayBuffer())
  }
}

export default function PdfReader({ blob }) {
  const [pdf, setPdf] = useState(null)
  const [page, setPage] = useState(1)
  const [zoom, setZoom] = useState(100)
  const [width, setWidth] = useState(0)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const viewport = useRef(null)
  const sheet = useRef(null)

  useEffect(() => {
    let disposed = false, task
    async function open() {
      const data = await blob.arrayBuffer()
      if (disposed) return
      task = getDocument({ data, BinaryDataFactory: PdfAssets, isEvalSupported: false })
      const result = await task.promise
      if (!disposed) setPdf(result)
    }
    open().catch(err => {
      if (!disposed) setError(err.name === 'PasswordException'
        ? 'This PDF is password protected. Download it to unlock it.'
        : 'Could not display this PDF. You can still download the file.')
    })
    return () => {
      disposed = true
      task?.destroy()
    }
  }, [blob])

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)))
    observer.observe(viewport.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!pdf || !width) return
    let disposed = false, render, current
    const host = sheet.current
    async function draw() {
      setBusy(true)
      setError('')
      current = await pdf.getPage(page)
      if (disposed) return
      const base = current.getViewport({ scale: 1 })
      const view = current.getViewport({ scale: width * zoom / 100 / base.width })
      // Cap the bitmap on large displays and high zoom. Only the active page is rendered.
      const density = Math.min(window.devicePixelRatio || 1, Math.sqrt(10000000 / (view.width * view.height)),
        8192 / Math.max(view.width, view.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.ceil(view.width * density)
      canvas.height = Math.ceil(view.height * density)
      canvas.style.width = Math.round(view.width) + 'px'
      canvas.style.height = Math.round(view.height) + 'px'
      canvas.setAttribute('aria-label', 'PDF page ' + page + ' of ' + pdf.numPages)
      render = current.render({ canvas, viewport: view, transform: [density, 0, 0, density, 0, 0] })
      await render.promise
      if (disposed) return
      host.replaceChildren(canvas)
      setBusy(false)
    }
    draw().catch(() => {
      if (disposed) return
      setBusy(false)
      setError('Could not display this page. Try another page or download the PDF.')
    })
    return () => {
      disposed = true
      render?.cancel()
      current?.cleanup()
      host.replaceChildren()
    }
  }, [pdf, page, zoom, width])

  const changePage = value => {
    if (value < 1 || value > pdf.numPages) return
    viewport.current.scrollTo(0, 0)
    setPage(value)
  }

  return <>
    {pdf && (
      <div className="document-viewer-tools">
        <div>
          <button type="button" aria-label="Previous page" title="Previous page" disabled={page === 1}
            onClick={() => changePage(page - 1)}><ChevronLeft size={18} /></button>
          <span aria-live="polite">{page} / {pdf.numPages}</span>
          <button type="button" aria-label="Next page" title="Next page" disabled={page === pdf.numPages}
            onClick={() => changePage(page + 1)}><ChevronRight size={18} /></button>
        </div>
        <div>
          <button type="button" aria-label="Zoom out" title="Zoom out" disabled={zoom <= 50}
            onClick={() => setZoom(zoom - 25)}><Minus size={16} /></button>
          <span>{zoom}%</span>
          <button type="button" aria-label="Zoom in" title="Zoom in" disabled={zoom >= 300}
            onClick={() => setZoom(zoom + 25)}><Plus size={16} /></button>
          <button type="button" aria-label="Fit to width" title="Fit to width"
            onClick={() => setZoom(100)}><Scaling size={16} /></button>
        </div>
      </div>
    )}
    <div className="document-viewer-pages" ref={viewport} tabIndex={0} aria-label="PDF pages">
      {error ? <p role="alert">{error}</p> : busy && <p role="status">Opening page…</p>}
      <div ref={sheet} />
    </div>
  </>
}
