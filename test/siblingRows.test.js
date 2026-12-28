import test from 'node:test'
import assert from 'node:assert/strict'
import { createEmptySibling, normalizeSiblingRows, restoreSiblingFields, sanitizedSiblingRows } from '../src/utils/siblingRows.js'

test('restoring drafts and resubmitting filters duplicates, not distinct siblings', () => {
  const row = { siblingName: 'Sample', siblingDateOfBirth: '2000-05-01T00:00:00.000Z', siblingAge: 26 }
  const sibling = { ...row, siblingGender: 'Male' }
  const draft = restoreSiblingFields({ siblings: [...Array(976).fill(row), sibling, { _id: 'metadata' }] })
  assert.equal(draft.siblings.length, 2)
  assert.equal(draft.siblingDateOfBirth, '2000-05-01')
  assert.deepEqual(sanitizedSiblingRows([...draft.siblings, row]), draft.siblings)
  assert.deepEqual(restoreSiblingFields(draft), draft)
})

test('typing preserves added rows and an explicit removal clears legacy data', () => {
  const blank = createEmptySibling()
  assert.equal(normalizeSiblingRows([blank, blank]).length, 2)
  assert.deepEqual(sanitizedSiblingRows([blank, blank]), [])
  assert.equal(restoreSiblingFields({ siblingName: 'Old' }).siblings[0].siblingName, 'Old')
  assert.equal(restoreSiblingFields({ siblingName: 'Old', siblings: [] }).siblingName, '')
})
