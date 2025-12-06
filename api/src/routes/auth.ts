import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../lib/jwt.js';
import { validate } from '../utils/validate.js';

const router = Router();

const credentialsSchema = z.object({
  body: z.object({
    email: z.string().email(),
    password: z.string().min(6),
    name: z.string().min(1).optional()
  })
});

router.post('/register', validate(credentialsSchema), async (req, res) => {
  const { email, password, name } = req.body as { email: string; password: string; name?: string };
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return res.status(409).json({ error: 'Email already registered' });

  const hashed = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: { email, password: hashed, name: name ?? email.split('@')[0] }
  });

  const payload = { userId: user.id, role: user.role };
  res.json({
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
    accessToken: signAccessToken(payload),
    refreshToken: signRefreshToken(payload)
  });
});

router.post('/login', validate(credentialsSchema), async (req, res) => {
  const { email, password } = req.body as { email: string; password: string };
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

  const payload = { userId: user.id, role: user.role };
  res.json({
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
    accessToken: signAccessToken(payload),
    refreshToken: signRefreshToken(payload)
  });
});

const refreshSchema = z.object({
  body: z.object({ refreshToken: z.string().min(10) })
});

router.post('/refresh', validate(refreshSchema), async (req, res) => {
  const { refreshToken } = req.body as { refreshToken: string };
  try {
    const payload = verifyRefreshToken(refreshToken);
    const user = await prisma.user.findUnique({ where: { id: payload.userId } });
    if (!user) return res.status(401).json({ error: 'Invalid token' });
    const newPayload = { userId: user.id, role: user.role };
    res.json({
      accessToken: signAccessToken(newPayload),
      refreshToken: signRefreshToken(newPayload)
    });
  } catch (err) {
    res.status(401).json({ error: 'Invalid token' });
  }
});

export default router;
