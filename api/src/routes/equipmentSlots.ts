import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware/auth.js';
import { validate } from '../utils/validate.js';

const router = Router();

const slotSchema = z.object({
  body: z.object({
    equipmentId: z.number().int().positive(),
    start: z.string().datetime(),
    end: z.string().datetime(),
    capacity: z.number().int().positive().default(1)
  })
});

router.get('/', requireAuth, async (_req, res) => {
  const slots = await prisma.equipmentSlot.findMany({
    include: { equipment: true },
    orderBy: { start: 'asc' }
  });
  res.json({ slots });
});

router.post(
  '/',
  requireAuth,
  requireRole(['ADMIN']),
  validate(slotSchema),
  async (req: AuthenticatedRequest, res) => {
    const { equipmentId, start, end, capacity } = req.body as {
      equipmentId: number;
      start: string;
      end: string;
      capacity?: number;
    };
    const created = await prisma.equipmentSlot.create({
      data: {
        equipmentId,
        start: new Date(start),
        end: new Date(end),
        capacity: capacity ?? 1
      }
    });
    res.status(201).json({ slot: created });
  }
);

router.put(
  '/:id',
  requireAuth,
  requireRole(['ADMIN']),
  validate(
    slotSchema.extend({
      params: z.object({ id: z.string().transform((v) => Number(v)) })
    })
  ),
  async (req: AuthenticatedRequest, res) => {
    const { id } = req.params as unknown as { id: number };
    const { equipmentId, start, end, capacity } = req.body as {
      equipmentId: number;
      start: string;
      end: string;
      capacity?: number;
    };
    const updated = await prisma.equipmentSlot.update({
      where: { id },
      data: { equipmentId, start: new Date(start), end: new Date(end), capacity: capacity ?? 1 }
    });
    res.json({ slot: updated });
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
    await prisma.equipmentSlot.delete({ where: { id } });
    res.status(204).send();
  }
);

export default router;
