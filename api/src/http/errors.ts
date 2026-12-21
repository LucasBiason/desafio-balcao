import type { ErrorRequestHandler, NextFunction, Request, Response } from 'express'
import { ApplicationError } from '../domain/application-error'
import type { AuthLocals } from './middlewares/auth'

const statusByCode: Record<ApplicationError['code'], number> = {
  email_taken: 409,
  file_too_large: 413,
  forbidden: 403,
  invalid_credentials: 401,
  invalid_transition: 409,
  not_found: 404,
  unauthorized: 401,
  unsupported_type: 415,
  validation_error: 422,
}

export function asyncHandler(handler: (req: Request, res: Response<unknown, AuthLocals>) => Promise<void>) {
  return (req: Request, res: Response<unknown, AuthLocals>, next: NextFunction) => {
    handler(req, res).catch(next)
  }
}

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ error: 'not_found', message: 'Rota não encontrada' })
}

export const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, _next) => {
  if (err instanceof ApplicationError) {
    res.status(statusByCode[err.code]).json({ error: err.code, message: err.message })
    return
  }
  if (err instanceof Error && err.name === 'MulterError') {
    res.status(422).json({ error: 'validation_error', message: err.message })
    return
  }
  if (typeof err === 'object' && err !== null && 'type' in err && err.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'bad_request', message: 'JSON inválido' })
    return
  }
  console.log('erro inesperado', err)
  res.status(500).json({ error: 'internal_error', message: 'Erro interno' })
}
