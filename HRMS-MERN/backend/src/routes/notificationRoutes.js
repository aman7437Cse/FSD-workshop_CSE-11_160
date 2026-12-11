import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../config/constants.js';
import {
  listMyNotifications,
  markAllRead,
  markRead,
  postAnnouncement,
  removeNotification,
} from '../controllers/notificationController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';
import { validateRequest } from '../middleware/validateMiddleware.js';

const router = Router();
const objectIdRegex = /^[0-9a-fA-F]{24}$/;

router.use(protect);

router.get('/', listMyNotifications);
router.patch('/read-all', markAllRead);
router.put('/read-all', markAllRead);

router.post(
  '/announcements',
  authorize(ROLES.ADMIN),
  validateRequest({
    body: z.object({
      title: z.string().trim().min(3, 'Title is required').max(120),
      message: z.string().trim().min(5, 'Announcement message is required').max(500),
    }),
  }),
  postAnnouncement
);

router.patch(
  '/:id/read',
  validateRequest({ params: z.object({ id: z.string().regex(objectIdRegex, 'Invalid ID') }) }),
  markRead
);
router.put(
  '/:id/read',
  validateRequest({ params: z.object({ id: z.string().regex(objectIdRegex, 'Invalid ID') }) }),
  markRead
);
router.delete(
  '/:id',
  validateRequest({ params: z.object({ id: z.string().regex(objectIdRegex, 'Invalid ID') }) }),
  removeNotification
);

export default router;

