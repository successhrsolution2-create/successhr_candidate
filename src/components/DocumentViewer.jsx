import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Download, FileText, X } from 'lucide-react'
import { API_ROOT } from '../api/axios'
import './documentViewer.css'

const PdfReader = lazy(() => import('./PdfReader').catch(() => ({
  default: () => (
    <p className="document-viewer-message" role="alert">
      The PDF reader could not load. Download the file or refresh the page and try again.
    </p>
  )
})))

async function loadFile(src, token, signal) {
  const api = new URL(API_ROOT || '/', window.location.origin)
  const url = new URL(src, api)
  const trusted = url.origin === api.origin
  if (token && !trusted) throw new Error('Invalid document URL')
  const response = await fetch(url, {
    credentials: trusted ? 'include' : 'omit',
    headers: token ? { Authorization: 'Bearer ' + token } : {},
    redirect: 'error',
    signal
  })
  if (!response.ok) throw new Error(String(response.status))
  return response.blob()
}

function fileKind(blob, doc) {
  const type = blob.type || doc.mimeType || ''
  const name = doc.fileName || doc.file?.name || doc.fileUrl || ''
  if (type === 'application/pdf' || doc.mimeType === 'application/pdf' || /\.pdf(?:[?#]|$)/i.test(name)) return 'pdf'
  if (type.startsWith('image/') || /\.(jpe?g|png|gif|webp|bmp)$/i.test(name)) return 'image'
  if (type.startsWith('video/') || /\.(mp4|mov|webm)$/i.test(name)) return 'video'
  return 'other'
}

export default function DocumentViewer({ doc, onClose, src = doc.fileUrl, token }) {
  const dialog = useRef(null)
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const name = doc.fileName || doc.file?.name
  const title = doc.documentLabel || name || 'Document'

  useLayoutEffect(() => {
    const node = dialog.current
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    node.showModal()
    return () => {
      node.close()
      document.body.style.overflow = overflow
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    let url
    setError('')
    setFile(null)
    async function open() {
      // Avoid starting a second download if the dialog immediately unmounts.
      await Promise.resolve()
      if (controller.signal.aborted) return
      const blob = doc.file || await loadFile(src, token, controller.signal)
      if (controller.signal.aborted) return
      if (!blob.size || /^(text\/html|application\/json)/i.test(blob.type)) throw new Error('Invalid document')
      let kind = fileKind(blob, doc)
      if (kind === 'other' && (await blob.slice(0, 5).text()) === '%PDF-') kind = 'pdf'
      if (controller.signal.aborted) return
      url = URL.createObjectURL(blob)
      setFile({ blob, url, kind })
    }
    open().catch(err => {
      if (controller.signal.aborted) return
      setError(err.message === '404' ? 'File not found in storage.'
        : ['401', '403'].includes(err.message) ? 'You do not have access to this file. Check your sign-in.'
        : 'Could not load this document. Please try again.')
    })
    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [doc, src, token, attempt])

  return (
    <dialog ref={dialog} className="document-viewer" aria-label={title + ' preview'}
      onCancel={event => { event.preventDefault(); onClose() }}
      onClick={event => { event.stopPropagation(); if (event.target === dialog.current) onClose() }}>
      <div className="document-viewer-inner">
        <div className="document-viewer-bar">
          <FileText size={21} aria-hidden="true" />
          <div className="document-viewer-title">
            <strong>{title}</strong>
            {name && name !== title && <span>{name}</span>}
          </div>
          {file && (
            <a href={file.url} download={name || (file.kind === 'pdf' ? title + '.pdf' : title)}
              title="Download" aria-label="Download">
              <Download size={17} /><span>Download</span>
            </a>
          )}
          <button type="button" onClick={onClose} aria-label="Close preview" title="Close preview (Esc)">
            <X size={21} />
          </button>
        </div>
        {error ? (
          <div className="document-viewer-message" role="alert">
            {error}
            <button type="button" onClick={() => setAttempt(n => n + 1)}>Try again</button>
          </div>
        ) : !file ? <p className="document-viewer-message" role="status">Loading document…</p>
          : file.kind === 'pdf' ? (
            <Suspense fallback={<p className="document-viewer-message" role="status">Opening PDF…</p>}>
              <PdfReader blob={file.blob} />
            </Suspense>
          ) : file.kind === 'image' ? (
            <img src={file.url} alt={title} onError={() => setError('Could not display this image.')} />
          ) : file.kind === 'video' ? (
            <video src={file.url} controls playsInline onError={() => setError('Could not play this video.')} />
          ) : <p className="document-viewer-message">Download this file to view it.</p>}
      </div>
    </dialog>
  )
}
