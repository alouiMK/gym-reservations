import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth, AuthenticatedRequest } from '../middleware/auth.js';
import { validate } from '../utils/validate.js';

const router = Router();

router.get('/', requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    select: { id: true, email: true, name: true, role: true, deviceToken: true }
  });
  res.json({ user });
});

const updateSchema = z.object({
  body: z.object({
    name: z.string().min(1).optional()
  })
});

router.put('/', requireAuth, validate(updateSchema), async (req: AuthenticatedRequest, res) => {
  const { name } = req.body as { name?: string };
  const user = await prisma.user.update({
    where: { id: req.user!.id },
    data: { name }
  });
  res.json({ user: { id: user.id, email: user.email, name: user.name, role: user.role } });
});

export default router;
