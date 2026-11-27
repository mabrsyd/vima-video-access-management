import { Router } from 'express';
import { VideosController } from './videos.controller';
import { requireAuth } from '../../middleware/auth';
import { requireRole } from '../../middleware/role';
import { uploadVideo } from '../../middleware/upload';

const router = Router();

router.use(requireAuth);

// Both Admin and Customer can list and view videos
router.get('/', VideosController.list);
router.get('/:id/thumbnail', VideosController.thumbnail);
router.get('/:id', VideosController.getById);

// Admin only actions
router.post('/', requireRole('admin'), uploadVideo.single('file'), VideosController.create);
router.patch('/:id', requireRole('admin'), uploadVideo.single('file'), VideosController.update);
router.delete('/:id', requireRole('admin'), VideosController.delete);

export default router;
