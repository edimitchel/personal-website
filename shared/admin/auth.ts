export function isAllowedAdminEmail(email: string, allowed: string) {
  const expected = allowed.trim().toLowerCase()
  const actual = email.trim().toLowerCase()
  return expected.length > 0 && actual === expected
}

export function sessionIsAdmin(email: string | null | undefined, allowed: string) {
  return isAllowedAdminEmail(String(email ?? ''), allowed)
}

export function bootstrapMatches(provided: string, expected: string) {
  const actual = provided.trim()
  const secret = expected.trim()
  if (!secret || actual.length !== secret.length) {
    return false
  }
  let diff = 0
  for (let index = 0; index < actual.length; index += 1) {
    diff |= actual.charCodeAt(index) ^ secret.charCodeAt(index)
  }
  return diff === 0
}
