type ErrorCode =
  | 'email_taken'
  | 'file_too_large'
  | 'forbidden'
  | 'invalid_credentials'
  | 'invalid_transition'
  | 'not_found'
  | 'unauthorized'
  | 'unsupported_type'
  | 'validation_error'

export class ApplicationError extends Error {
  constructor(readonly code: ErrorCode, message: string) {
    super(message)
  }
}
