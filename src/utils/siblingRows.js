export function createEmptySibling() {
  return {
    siblingName: '',
    siblingEducation: '',
    siblingMobileNumber: '',
    siblingDateOfBirth: '',
    siblingAge: '',
    siblingGender: '',
    siblingCareerProfile: '',
    siblingStudyStandard: '',
    siblingStudyStandardOther: '',
    siblingCareerProfileOther: ''
  }
}

const fields = Object.keys(createEmptySibling())

// Keep blank rows and in-progress edits intact while typing.
export const normalizeSiblingRows = (siblings) => {
  const rows = Array.isArray(siblings) && siblings.length ? siblings : [createEmptySibling()]
  return rows.map((row) => ({
    ...createEmptySibling(),
    ...row,
    siblingMobileNumber: String(row?.siblingMobileNumber ?? ''),
    siblingDateOfBirth: String(row?.siblingDateOfBirth ?? '').slice(0, 10)
  }))
}

// Only remove duplicate or empty rows when restoring a snapshot or submitting.
export const sanitizedSiblingRows = (siblings) => {
  const seen = new Set()
  const result = []
  for (const row of normalizeSiblingRows(siblings)) {
    const sibling = Object.fromEntries(fields.map((key) => [key, String(row[key] ?? '').trim()]))
    sibling.siblingEducation ||= String(row.siblingEducationOccupation ?? '').trim()
    sibling.siblingMobileNumber = sibling.siblingMobileNumber.replace(/\D/g, '')
    if (sibling.siblingCareerProfile !== 'Studying') sibling.siblingStudyStandard = ''
    if (sibling.siblingStudyStandard !== 'Other') sibling.siblingStudyStandardOther = ''
    if (sibling.siblingCareerProfile !== 'Other') sibling.siblingCareerProfileOther = ''
    if (!Object.values(sibling).some(Boolean)) continue
    const key = JSON.stringify(sibling)
    if (seen.has(key)) continue
    seen.add(key)
    result.push(sibling)
  }
  return result
}

export const firstSiblingFields = (siblings) => sanitizedSiblingRows(siblings)[0] || createEmptySibling()

export const restoreSiblingFields = (family) => {
  const rows = sanitizedSiblingRows(Array.isArray(family.siblings) ? family.siblings : [family])
  return {
    ...(rows[0] || createEmptySibling()),
    siblings: rows.length ? rows : [createEmptySibling()]
  }
}
