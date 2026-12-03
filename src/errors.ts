const CODES = [
  'E_PERMISSION_DENIED',
  'E_PERMISSION_RESTRICTED',
  'E_UNSUPPORTED',
  'E_NOT_FOUND',
  'E_READ_ONLY',
  'E_INVALID_INPUT',
  'E_NO_ACTIVITY',
  'E_BUSY',
  'E_NATIVE',
] as const

export type ContactsErrorCode = (typeof CODES)[number]

export class ContactsError extends Error {
  override readonly name = 'ContactsError'
  constructor(readonly code: ContactsErrorCode, message: string) {
    super(message)
  }
}

/** Native code throws messages containing `[E_CODE] text`. */
export function toContactsError(error: unknown): ContactsError {
  if (error instanceof ContactsError) return error
  const message = error instanceof Error ? error.message : String(error)
  const match = /\[(E_[A-Z_]+)\]\s*([^\n]*)/.exec(message)
  const code = CODES.find((c) => c === match?.[1])
  return code ? new ContactsError(code, match?.[2] ?? code) : new ContactsError('E_NATIVE', message)
}
