import { MAX_DOCUMENT_IMAGE_SIZE, allowedDocumentImageTypes } from '../constants/candidateDocuments.js'

// The API accepts 40 files per request and 10 per category. Leave room for
// multipart headers and the application data within the 50 MiB proxy limit.
export const batchBytes = 49 * 1024 * 1024
export const batchCount = 40
export const categoryCount = 10

export function formatFileSize(bytes = 0) {
  if (!bytes) return '0 KB'
  if (bytes < 1048576) return Math.ceil(bytes / 1024) + ' KB'
  return (bytes / 1048576).toFixed(1) + ' MB'
}

export function checkSelection(type, files, pending, uploaded) {
  const accepted = []
  const issues = []
  const all = Object.values(pending).flat()
  let size = all.reduce((n, file) => n + file.size, 0)
  const previous = pending[type.key] || []
  const stored = uploaded.filter(doc => doc.documentType === type.key)
  const limit = type.maxSize || MAX_DOCUMENT_IMAGE_SIZE
  const allowed = new Set(type.allowedTypes || allowedDocumentImageTypes)
  const extensions = { 'image/jpeg': /\.jpe?g$/i, 'image/png': /\.png$/i, 'application/pdf': /\.pdf$/i }
  for (const file of files) {
    let message
    if (!file.size) message = 'This file is empty. Choose another file.'
    else if (!allowed.has(file.type) || !extensions[file.type]?.test(file.name)) {
      message = 'The file ' + (type.typeMessage || 'must be a JPG, PNG or PDF file') + '.'
    } else if (file.size > limit) message = 'Choose a file under ' + formatFileSize(limit) + '.'
    else if ([...previous, ...accepted].some(item => item.name === file.name && item.size === file.size && item.lastModified === file.lastModified)) {
      message = 'Already selected. Only one copy will be sent.'
    } else if (stored.some(doc => doc.fileName === file.name && doc.size === file.size)) {
      message = 'A file with the same name and size is uploaded. Preview it first. Rename a different file to add it.'
    } else if (previous.length + accepted.length >= categoryCount) message = 'Add up to 10 files per category at a time.'
    else if (all.length + accepted.length >= batchCount || size + file.size > batchBytes) {
      message = 'Submit this batch first, then open Update submitted application to add more files.'
    }
    if (message) issues.push({ name: file.name, message })
    else {
      size += file.size
      accepted.push(file)
    }
  }
  return { accepted, issues }
}
