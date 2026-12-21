import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { env } from '../../config/env'
import type { CurrentUser, Role } from '../../domain/ticket'

export type AuthLocals = { user: CurrentUser }

export function signToken(user: CurrentUser) {
  return jwt.sign({ sub: user.id, role: user.role }, env.jwtSecret, { expiresIn: '8h' })
}

export function requireAuth(req: Request, res: Response<unknown, AuthLocals>, next: NextFunction) {
  const header = req.headers.authorization
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'unauthorized', message: 'Token ausente' })
  }
  try {
    const claims = jwt.verify(header.slice(7), env.jwtSecret) as { sub: string; role: Role }
    res.locals.user = { id: claims.sub, role: claims.role }
    next()
  } catch {
    return res.status(401).json({ error: 'unauthorized', message: 'Token inválido' })
  }
}

export function requireRole(...roles: Role[]) {
  return (_req: Request, res: Response<unknown, AuthLocals>, next: NextFunction) => {
    if (!res.locals.user || !roles.includes(res.locals.user.role)) {
      return res.status(403).json({ error: 'forbidden', message: 'Sem permissão' })
    }
    next()
  }
}
