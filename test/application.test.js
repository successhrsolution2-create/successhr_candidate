import test from 'node:test'
import assert from 'node:assert/strict'
import { resumeDraft, draftId } from '../src/utils/applicationDraft.js'
import { batchBytes, checkSelection } from '../src/utils/applicationFiles.js'
import { candidateDocumentTypes } from '../src/constants/candidateDocuments.js'

const resume = candidateDocumentTypes.find(type => type.key === 'updatedResume')
const photo = candidateDocumentTypes.find(type => type.key === 'passportSizePhoto')
const pdf = { name: 'CV.pdf', type: 'application/pdf', size: 1200, lastModified: 20 }

test('only a current draft from the same candidate and login can resume the Documents step', () => {
  const candidate = { id: 'abc', updatedAt: 'today', publicApplyState: { currentStep: 4 } }
  const draft = { id: draftId('abc'), sessionId: 'now', currentStep: 4, baseUpdatedAt: 'today', form: {} }
  assert.equal(resumeDraft(draft, candidate, 'now', 5).currentStep, 4)
  assert.equal(resumeDraft(draft, candidate, 'next', 5), null)
  assert.equal(resumeDraft(draft, { ...candidate, id: 'other' }, 'now', 5), null)
  assert.equal(resumeDraft({ ...draft, baseUpdatedAt: 'old' }, candidate, 'now', 5), null)
  assert.equal(resumeDraft(candidate.publicApplyState, candidate, 'now', 5), null)
  assert.equal(resumeDraft({ ...draft, currentStep: 999 }, candidate, 'now', 5).currentStep, 0)
})

test('valid selections survive duplicates, wrong types and empty files', () => {
  const { accepted, issues } = checkSelection(resume, [pdf, pdf, { ...pdf, size: 0 }, { ...pdf, name: 'wrong.exe' }], {}, [])
  assert.deepEqual(accepted, [pdf])
  assert.equal(issues.length, 3)
  assert.equal(checkSelection(photo, [pdf], {}, []).accepted.length, 0)
  assert.equal(checkSelection(resume, [pdf], { updatedResume: [pdf] }, []).accepted.length, 0)
  assert.equal(checkSelection(resume, [pdf], {}, [{ documentType: resume.key, fileName: pdf.name, size: pdf.size }]).accepted.length, 0)
})

test('selection observes file, category, count and aggregate limits', () => {
  const rejected = (pending, file = pdf) => assert.equal(checkSelection(resume, [file], pending, []).accepted.length, 0)
  rejected({}, { ...pdf, size: 21 * 1024 * 1024 })
  rejected({ other: [{ size: batchBytes }] })
  rejected({ other: Array(40).fill({ size: 1 }) })
  rejected({ updatedResume: Array(10).fill({ name: 'a', size: 1 }) })
  assert.equal(checkSelection(resume, [pdf], { other: [{ size: batchBytes - pdf.size }] }, []).accepted.length, 1)
})
