import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth, AuthenticatedRequest } from '../middleware/auth.js';
import { validate } from '../utils/validate.js';

const router = Router();

const deviceSchema = z.object({
  body: z.object({ token: z.string().min(5) })
});

router.post(
  '/me/device-token',
  requireAuth,
  validate(deviceSchema),
  async (req: AuthenticatedRequest, res) => {
    const { token } = req.body as { token: string };
    const user = await prisma.user.update({
      where: { id: req.user!.id },
      data: { deviceToken: token }
    });
    res.json({ deviceToken: user.deviceToken });
  }
);

router.post('/notify/test', requireAuth, async (req: AuthenticatedRequest, res) => {
  // Stub endpoint that pretends to send a push notification
  await prisma.notification.create({
    data: { userId: req.user!.id, message: 'Test notification queued' }
  });
  res.json({ status: 'queued' });
});

export default router;
