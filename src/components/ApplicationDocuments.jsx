import { useRef } from 'react'
import { CheckCircle2, ChevronDown, Clock3, Eye, FileText, UploadCloud, X } from 'lucide-react'
import {
  MAX_DOCUMENT_IMAGE_SIZE, computerCourseDocumentTypes, educationCertificateDocumentTypes,
  standaloneCandidateDocumentTypes
} from '../constants/candidateDocuments'
import { formatFileSize } from '../utils/applicationFiles'

const standalone = (...keys) => standaloneCandidateDocumentTypes.filter(type => keys.includes(type.key))
const groups = [
  ['Resume', standalone('updatedResume')],
  ['Identity & photo', standalone('aadharCard', 'panCard', 'passportSizePhoto')],
  ['Education', educationCertificateDocumentTypes],
  ['Employment & medical', standalone('experienceLetter', 'salarySlip', 'bankStatement', 'medicalFitnessCertificate')],
  ['Computer courses & certifications', computerCourseDocumentTypes]
]
const visibleKeys = new Set(groups.flatMap(([, types]) => types.map(type => type.key)))

function FileRow({ doc, onPreview, onRemove }) {
  const pending = Boolean(doc.file)
  const name = doc.fileName || doc.file?.name || doc.documentLabel || 'Document'
  const size = doc.size || doc.file?.size
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg bg-white p-2 ring-1 ring-slate-200">
      <FileText size={18} className="shrink-0 text-slate-500" aria-hidden="true" />
      <div className="min-w-0 flex-1 basis-28">
        <div className="break-all text-sm font-semibold text-slate-900">{name}</div>
        <div className={'mt-1 flex items-center gap-1 text-xs font-semibold ' + (pending ? 'text-amber-800' : 'text-emerald-800')}>
          {pending ? <Clock3 size={14} /> : <CheckCircle2 size={14} />}
          {pending ? 'Ready to submit' : 'Uploaded'}{size ? ' · ' + formatFileSize(size) : ''}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <button type="button" disabled={!pending && !doc._id} onClick={() => onPreview(doc)}
          aria-label={'Preview ' + name} className="inline-flex min-h-10 items-center gap-1 rounded-md px-2 text-xs font-bold text-sky-800 hover:bg-sky-50 disabled:text-slate-500">
          <Eye size={16} />{pending || doc._id ? 'Preview' : 'Preview unavailable'}
        </button>
        {onRemove && <button type="button" onClick={onRemove} aria-label={'Remove ' + name}
          className="inline-flex min-h-10 items-center gap-1 rounded-md px-2 text-xs font-bold text-rose-700 hover:bg-rose-50">
          <X size={15} />Remove
        </button>}
      </div>
    </div>
  )
}

function UploadRow({ type, saved, pending, issues, onAdd, onRemove, onPreview, onDismiss }) {
  const input = useRef(null)
  const hasFiles = saved.length + pending.length > 0
  return (
    <div className="min-w-0 space-y-2 border-t border-slate-200 p-3" data-document={type.key}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1 basis-40">
          <h4 className="text-sm font-bold text-slate-900">{type.label}</h4>
          <p className="mt-0.5 text-xs text-slate-600">
            {type.allowedTypes?.includes('application/pdf') ? 'PDF, JPG, PNG' : 'JPG, PNG'} · Up to {(type.maxSize || MAX_DOCUMENT_IMAGE_SIZE) / 1048576} MB each
          </p>
          {type.description && <p className="text-xs text-slate-600">{type.description}</p>}
        </div>
        <input hidden ref={input} type="file" multiple accept={type.accept} aria-label={type.label}
          onChange={event => {
            onAdd(type, Array.from(event.target.files || []))
            event.target.value = ''
          }} />
        <button type="button" aria-label={'Add files for ' + type.label} onClick={() => input.current?.click()}
          className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3 text-sm font-bold text-sky-800 hover:bg-sky-100">
          <UploadCloud size={17} />{hasFiles ? 'Add more' : 'Choose files'}
        </button>
      </div>
      {saved.map((doc, i) => <FileRow key={doc._id || i} doc={doc} onPreview={onPreview} />)}
      {pending.map((file, i) => (
        <FileRow key={i} doc={{ file, documentLabel: type.label }} onPreview={onPreview} onRemove={() => onRemove(type.key, i)} />
      ))}
      {issues.length > 0 && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900" role="alert">
          {issues.map((issue, i) => <p key={i} className="break-words"><b>{issue.name}</b> was not added. {issue.message}</p>)}
          <button type="button" className="mt-1 min-h-9 font-bold underline" onClick={() => onDismiss(type.key)}>Dismiss and skip these files</button>
        </div>
      )}
    </div>
  )
}

export default function ApplicationDocuments({ uploaded, documents, issues, ...actions }) {
  const other = uploaded.filter(doc => !visibleKeys.has(doc.documentType))
  return (
    <div className="min-w-0 space-y-3">
      {groups.map(([title, types], index) => {
        const rows = types.map(type => ({
          type,
          saved: uploaded.filter(doc => doc.documentType === type.key),
          pending: documents[type.key] || [],
          issues: issues[type.key] || []
        }))
        const saved = rows.reduce((n, row) => n + row.saved.length, 0)
        const pending = rows.reduce((n, row) => n + row.pending.length, 0)
        const hasIssues = rows.some(row => row.issues.length)
        return (
          <details key={title} className="group rounded-xl border border-slate-200 bg-slate-50"
            open={index === 0 || saved > 0 || pending > 0 || hasIssues}>
            <summary className="flex min-h-12 cursor-pointer list-none flex-wrap items-center gap-2 rounded-xl px-3 py-3">
              <ChevronDown size={17} className="-rotate-90 text-sky-800 group-open:rotate-0" />
              <h3 className="min-w-0 flex-1 basis-32 text-sm font-bold text-slate-900">{title}</h3>
              {saved > 0 && <span className="text-xs font-bold text-emerald-800">{saved} uploaded</span>}
              {pending > 0 && <span className="text-xs font-bold text-amber-800">{pending} ready</span>}
              {hasIssues && <span className="text-xs font-bold text-rose-700">Check files</span>}
              {!saved && !pending && !hasIssues && <span className="text-xs text-slate-500">Optional</span>}
            </summary>
            {rows.map(row => <UploadRow key={row.type.key} {...row} {...actions} />)}
          </details>
        )
      })}
      {other.length > 0 && <section className="space-y-2">
        <h3 className="text-sm font-bold">Other uploaded documents</h3>
        {other.map((doc, i) => <FileRow key={doc._id || i} doc={doc} onPreview={actions.onPreview} />)}
      </section>}
    </div>
  )
}
