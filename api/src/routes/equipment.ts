import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware/auth.js';
import { validate } from '../utils/validate.js';

const router = Router();

const equipmentSchema = z.object({
  body: z.object({
    name: z.string().min(1),
    description: z.string().optional(),
    capacity: z.number().int().positive().default(1)
  })
});

router.get('/', requireAuth, async (_req, res) => {
  const equipment = await prisma.equipment.findMany({ orderBy: { name: 'asc' } });
  res.json({ equipment });
});

router.post(
  '/',
  requireAuth,
  requireRole(['ADMIN']),
  validate(equipmentSchema),
  async (req: AuthenticatedRequest, res) => {
    const { name, description, capacity } = req.body as {
      name: string;
      description?: string;
      capacity?: number;
    };
    const created = await prisma.equipment.create({
      data: { name, description, capacity: capacity ?? 1 }
    });
    res.status(201).json({ equipment: created });
  }
);

router.put(
  '/:id',
  requireAuth,
  requireRole(['ADMIN']),
  validate(
    equipmentSchema.extend({
      params: z.object({ id: z.string().transform((v) => Number(v)) })
    })
  ),
  async (req: AuthenticatedRequest, res) => {
    const { id } = req.params as unknown as { id: number };
    const { name, description, capacity } = req.body as {
      name: string;
      description?: string;
      capacity?: number;
    };
    const updated = await prisma.equipment.update({
      where: { id },
      data: { name, description, capacity: capacity ?? 1 }
    });
    res.json({ equipment: updated });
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
    await prisma.equipment.delete({ where: { id } });
    res.status(204).send();
  }
);

export default router;
