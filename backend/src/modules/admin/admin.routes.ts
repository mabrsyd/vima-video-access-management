import { Router } from 'express';
import { AdminController } from './admin.controller';
import { requireAuth } from '../../middleware/auth';
import { requireRole } from '../../middleware/role';

const router = Router();

// All admin dashboard and log endpoints require Admin role
router.use(requireAuth, requireRole('admin'));

router.get('/stats', AdminController.getStats);
router.get('/audit-logs', AdminController.getAuditLogs);
router.get('/watch-logs', AdminController.getWatchLogs);

export default router;
