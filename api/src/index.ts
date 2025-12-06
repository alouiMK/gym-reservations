import { Router } from 'express';
import authRouter from './routes/auth.js';
import meRouter from './routes/me.js';
import equipmentRouter from './routes/equipment.js';
import classesRouter from './routes/classes.js';
import sessionsRouter from './routes/sessions.js';
import equipmentSlotsRouter from './routes/equipmentSlots.js';
import reservationsRouter from './routes/reservations.js';
import notificationsRouter from './routes/notifications.js';
import calendarRouter from './routes/calendar.js';
import statsRouter from './routes/stats.js';
import aiRouter from './routes/ai.js';

const router = Router();

router.use('/auth', authRouter);
router.use('/me', meRouter);
router.use('/equipment', equipmentRouter);
router.use('/classes', classesRouter);
router.use('/sessions', sessionsRouter);
router.use('/equipment-slots', equipmentSlotsRouter);
router.use('/reservations', reservationsRouter);
router.use('/notifications', notificationsRouter);
router.use('/calendar', calendarRouter);
router.use('/stats', statsRouter);
router.use('/ai', aiRouter);

export default router;
