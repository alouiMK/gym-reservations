import { Router, NextFunction, Request, Response } from 'express';
import { Prisma, TargetType, Reservation as ReservationModel } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth, AuthenticatedRequest } from '../middleware/auth.js';
import { validate } from '../utils/validate.js';

const router = Router();

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const reservationSchema = z.object({
  body: z.object({
    targetType: z.enum(['session', 'equipment']),
    targetId: z.number().int().positive()
  })
});

const idParamSchema = {
  params: z.object({ id: z.string().transform((v) => Number(v)).pipe(z.number().int().positive()) })
} as const;

type EnrichedReservation = {
  id: number;
  status: ReservationModel['status'];
  targetType: TargetType;
  targetId: number;
  startsAt: Date;
  endsAt: Date;
  title: string;
  areaOrCoach: string | null;
};

type ReservationWithTargets = ReservationModel & {
  session: { start: Date; end: Date; classId: number; class: { title: string }; coach?: { name: string | null } } | null;
  equipmentSlot: { start: Date; end: Date; equipmentId: number; equipment: { name: string } } | null;
};

// Map a reservation to the shape the app expects, fetching the target if the relation is missing.
async function mapReservation(reservation: ReservationWithTargets): Promise<EnrichedReservation | null> {
  if (reservation.targetType === TargetType.SESSION) {
    const session =
      reservation.session ??
      (await prisma.session.findUnique({
        where: { id: reservation.targetId },
        include: { class: true, coach: true }
      }));

    if (!session) return null;

    return {
      id: reservation.id,
      status: reservation.status,
      targetType: reservation.targetType,
      targetId: reservation.targetId,
      startsAt: session.start,
      endsAt: session.end,
      title: session.class.title,
      areaOrCoach: session.coach?.name ?? null
    };
  }

  if (reservation.targetType === TargetType.EQUIPMENT) {
    const slot =
      reservation.equipmentSlot ??
      (await prisma.equipmentSlot.findUnique({
        where: { id: reservation.targetId },
        include: { equipment: true }
      }));

    if (!slot) return null;

    return {
      id: reservation.id,
      status: reservation.status,
      targetType: reservation.targetType,
      targetId: reservation.targetId,
      startsAt: slot.start,
      endsAt: slot.end,
      title: slot.equipment.name,
      areaOrCoach: slot.equipment.name
    };
  }

  return null;
}

router.get('/', requireAuth, async (req: AuthenticatedRequest, res, next: NextFunction) => {
  try {
    const reservations = await prisma.reservation.findMany({
      where: { userId: req.user!.id },
      include: {
        session: { include: { class: true, coach: true } },
        equipmentSlot: { include: { equipment: true } }
      },
      orderBy: { createdAt: 'desc' }
    });
    const enriched = (await Promise.all(reservations.map(mapReservation))).filter(
      (r): r is EnrichedReservation => !!r
    );
    res.json({ reservations: enriched });
  } catch (err) {
    next(err);
  }
});

router.get('/mine', requireAuth, async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const reservations = await prisma.reservation.findMany({
      where: { userId: req.user!.id },
      include: {
        session: { include: { class: true, coach: true } },
        equipmentSlot: { include: { equipment: true } }
      }
    });

    const enriched = (await Promise.all(reservations.map(mapReservation))).filter(
      (r): r is EnrichedReservation => !!r
    );
    const now = new Date();
    const future = enriched
      .filter((r) => r.startsAt >= now)
      .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
    const past = enriched
      .filter((r) => r.startsAt < now)
      .sort((a, b) => b.startsAt.getTime() - a.startsAt.getTime());

    res.json({ future, past });
  } catch (err) {
    next(err);
  }
});

router.get(
  '/:id',
  requireAuth,
  validate(idParamSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const { id } = req.params as unknown as { id: number };
    try {
      const reservation = await prisma.reservation.findUnique({
        where: { id },
        include: {
          session: { include: { class: true, coach: true } },
          equipmentSlot: { include: { equipment: true } }
        }
      });

      if (!reservation || reservation.userId !== req.user!.id) {
        throw new HttpError(404, 'Reservation not found');
      }

      const enriched = await mapReservation(reservation as ReservationWithTargets);
      if (!enriched) {
        throw new HttpError(404, 'Reservation target not found');
      }
      res.json({ reservation: enriched });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/',
  requireAuth,
  validate(reservationSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const { targetType, targetId } = req.body as { targetType: 'session' | 'equipment'; targetId: number };
    const normalizedType = targetType === 'session' ? TargetType.SESSION : TargetType.EQUIPMENT;

    try {
      const { reservation, remaining } = await prisma.$transaction(
        async (tx) => {
          const existing = await tx.reservation.findFirst({
            where: {
              userId: req.user!.id,
              targetType: normalizedType,
              targetId,
              status: 'reserved'
            }
          });
          if (existing) throw new HttpError(409, 'You already reserved this slot');

          const target =
            normalizedType === TargetType.SESSION
              ? await tx.session.findUnique({
                  where: { id: targetId },
                  select: { id: true, capacity: true, status: true }
                })
              : await tx.equipmentSlot.findUnique({
                  where: { id: targetId },
                  select: { id: true, capacity: true, status: true }
                });

          if (!target) throw new HttpError(404, 'Target not found');

          const current = await tx.reservation.count({
            where: { targetType: normalizedType, targetId, status: 'reserved' }
          });

          if (current >= target.capacity) throw new HttpError(409, 'Target is full');

          const created = await tx.reservation.create({
            data: {
              userId: req.user!.id,
              targetType: normalizedType,
              targetId,
              status: 'reserved',
              sessionId: normalizedType === TargetType.SESSION ? targetId : undefined,
              equipmentSlotId: normalizedType === TargetType.EQUIPMENT ? targetId : undefined
            }
          });

          if (current + 1 === target.capacity) {
            if (normalizedType === TargetType.SESSION) {
              await tx.session.update({ where: { id: targetId }, data: { status: 'full' } });
            } else {
              await tx.equipmentSlot.update({ where: { id: targetId }, data: { status: 'full' } });
            }
          }

          return { reservation: created, remaining: target.capacity - (current + 1) };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
      );

      res.status(201).json({
        id: reservation.id,
        targetType: normalizedType,
        targetId,
        remaining
      });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/:id',
  requireAuth,
  validate(idParamSchema as any),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const { id } = req.params as unknown as { id: number };

    try {
      await prisma.$transaction(
        async (tx) => {
          const reservation = await tx.reservation.findUnique({ where: { id } });
          if (!reservation || reservation.userId !== req.user!.id) {
            throw new HttpError(404, 'Reservation not found');
          }

          if (reservation.status === 'cancelled') {
            return;
          }

          await tx.reservation.update({
            where: { id },
            data: { status: 'cancelled' }
          });

          const normalizedType = reservation.targetType;
          const target =
            normalizedType === TargetType.SESSION
              ? await tx.session.findUnique({ where: { id: reservation.targetId }, select: { capacity: true, status: true } })
              : await tx.equipmentSlot.findUnique({
                  where: { id: reservation.targetId },
                  select: { capacity: true, status: true }
                });

          if (!target) return;

          const current = await tx.reservation.count({
            where: {
              targetType: normalizedType,
              targetId: reservation.targetId,
              status: 'reserved'
            }
          });

          if (target.status === 'full' && current < target.capacity) {
            if (normalizedType === TargetType.SESSION) {
              await tx.session.update({ where: { id: reservation.targetId }, data: { status: 'open' } });
            } else {
              await tx.equipmentSlot.update({ where: { id: reservation.targetId }, data: { status: 'open' } });
            }
          }
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
      );

      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }
);

export default router;
