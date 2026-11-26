import { Router } from 'express';
import { GrantsController } from './grants.controller';
import { requireAuth } from '../../middleware/auth';
import { requireRole } from '../../middleware/role';

const router = Router();

router.use(requireAuth);

// Customer view own grants
router.get('/my', requireRole('customer'), GrantsController.listMyGrants);

// Admin endpoints
router.get('/', requireRole('admin'), GrantsController.list);
router.patch('/:id/revoke', requireRole('admin'), GrantsController.revoke);
router.patch('/:id/extend', requireRole('admin'), GrantsController.extend);

export default router;
