import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware/auth.js';
import { validate } from '../utils/validate.js';

const router = Router();

const classSchema = z.object({
  body: z.object({
    title: z.string().min(1),
    description: z.string().optional(),
    capacity: z.number().int().positive().default(10)
  })
});

router.get('/', requireAuth, async (_req, res) => {
  const classes = await prisma.class.findMany({ orderBy: { title: 'asc' } });
  res.json({ classes });
});

router.post(
  '/',
  requireAuth,
  requireRole(['ADMIN']),
  validate(classSchema),
  async (req: AuthenticatedRequest, res) => {
    const { title, description, capacity } = req.body as {
      title: string;
      description?: string;
      capacity?: number;
    };
    const created = await prisma.class.create({
      data: { title, description, capacity: capacity ?? 10 }
    });
    res.status(201).json({ class: created });
  }
);

router.put(
  '/:id',
  requireAuth,
  requireRole(['ADMIN']),
  validate(
    classSchema.extend({
      params: z.object({ id: z.string().transform((v) => Number(v)) })
    })
  ),
  async (req: AuthenticatedRequest, res) => {
    const { id } = req.params as unknown as { id: number };
    const { title, description, capacity } = req.body as {
      title: string;
      description?: string;
      capacity?: number;
    };
    const updated = await prisma.class.update({
      where: { id },
      data: { title, description, capacity: capacity ?? 10 }
    });
    res.json({ class: updated });
  }
);

router.delete(
  '/:id',
  requireAuth,
  requireRole(['ADMIN']),
  validate({
    params: z.object({ id: z.string().transform((v) => Number(v)) })
  } as any),
  async (req: AuthenticatedRequest, res) => {
    const { id } = req.params as unknown as { id: number };
    await prisma.class.delete({ where: { id } });
    res.status(204).send();
  }
);

export default router;
