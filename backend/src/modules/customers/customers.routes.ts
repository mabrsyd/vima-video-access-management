import { Router } from 'express';
import { CustomersController } from './customers.controller';
import { requireAuth } from '../../middleware/auth';
import { requireRole } from '../../middleware/role';

const router = Router();

// All customer management endpoints require Admin role
router.use(requireAuth, requireRole('admin'));

router.get('/', CustomersController.list);
router.post('/', CustomersController.create);
router.get('/:id', CustomersController.getById);
router.patch('/:id', CustomersController.update);
router.delete('/:id', CustomersController.delete);

export default router;
