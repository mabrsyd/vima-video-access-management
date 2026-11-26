import { Router } from 'express';
import { StreamController } from './stream.controller';
import { requireAuth } from '../../middleware/auth';

const router = Router();

// Streaming requires authentication via cookie or token
router.get('/:videoId', requireAuth, StreamController.stream);

export default router;
