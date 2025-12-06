import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requireRole, AuthenticatedRequest } from '../middleware/auth.js';
import { validate } from '../utils/validate.js';

const router = Router();

const sessionSchema = z.object({
  body: z.object({
    classId: z.number().int().positive(),
    coachId: z.number().int().positive(),
    start: z.string().datetime(),
    end: z.string().datetime(),
    capacity: z.number().int().positive().default(10)
  })
});

router.get('/', requireAuth, async (_req, res) => {
  const sessions = await prisma.session.findMany({
    include: { class: true, coach: { select: { id: true, name: true } } },
    orderBy: { start: 'asc' }
  });
  res.json({ sessions });
});

router.post(
  '/',
  requireAuth,
  requireRole(['ADMIN', 'COACH']),
  validate(sessionSchema),
  async (req: AuthenticatedRequest, res) => {
    const { classId, coachId, start, end, capacity } = req.body as {
      classId: number;
      coachId: number;
      start: string;
      end: string;
      capacity?: number;
    };
    const created = await prisma.session.create({
      data: {
        classId,
        coachId,
        start: new Date(start),
        end: new Date(end),
        capacity: capacity ?? 10
      }
    });
    res.status(201).json({ session: created });
  }
);

router.put(
  '/:id',
  requireAuth,
  requireRole(['ADMIN', 'COACH']),
  validate(
    sessionSchema.extend({
      params: z.object({ id: z.string().transform((v) => Number(v)) })
    })
  ),
  async (req: AuthenticatedRequest, res) => {
    const { id } = req.params as unknown as { id: number };
    const { classId, coachId, start, end, capacity } = req.body as {
      classId: number;
      coachId: number;
      start: string;
      end: string;
      capacity?: number;
    };
    const updated = await prisma.session.update({
      where: { id },
      data: {
        classId,
        coachId,
        start: new Date(start),
        end: new Date(end),
        capacity: capacity ?? 10
      }
    });
    res.json({ session: updated });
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
    await prisma.session.delete({ where: { id } });
    res.status(204).send();
  }
);

export default router;
