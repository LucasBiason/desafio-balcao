import { Router } from 'express'
import { ApplicationError } from '../../domain/application-error'
import { loginSchema, registerSchema } from '../../services/auth-service'
import type { AuthService } from '../../services/auth-service'
import { asyncHandler } from '../errors'
import { requireAuth, signToken } from '../middlewares/auth'

export function createAuthRoutes(authService: AuthService) {
  const router = Router()

  router.post(
    '/register',
    asyncHandler(async (req, res) => {
      const parsed = registerSchema.safeParse(req.body)
      if (!parsed.success) {
        throw new ApplicationError('validation_error', parsed.error.issues[0].message)
      }
      const user = await authService.register(parsed.data)
      res.status(201).json(user)
    }),
  )

  router.post(
    '/login',
    asyncHandler(async (req, res) => {
      const parsed = loginSchema.safeParse(req.body)
      if (!parsed.success) {
        throw new ApplicationError('validation_error', parsed.error.issues[0].message)
      }
      const user = await authService.login(parsed.data)
      res.json({ token: signToken(user), user })
    }),
  )

  router.get(
    '/me',
    requireAuth,
    asyncHandler(async (_req, res) => {
      res.json(await authService.getCurrentUser(res.locals.user.id))
    }),
  )

  return router
}
