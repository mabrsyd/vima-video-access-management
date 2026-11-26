import { Router } from 'express';
import { RequestsController } from './requests.controller';
import { requireAuth } from '../../middleware/auth';
import { requireRole } from '../../middleware/role';

const router = Router();

router.use(requireAuth);

// List: both admin and customer (filtered in service)
router.get('/', RequestsController.list);

// Customer actions
router.post('/', requireRole('customer'), RequestsController.create);
router.patch('/:id/cancel', requireRole('customer'), RequestsController.cancel);

// Admin actions
router.patch('/:id/approve', requireRole('admin'), RequestsController.approve);
router.patch('/:id/reject', requireRole('admin'), RequestsController.reject);

export default router;
