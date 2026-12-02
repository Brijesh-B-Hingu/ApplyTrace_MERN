import { Router } from 'express';
import { protect, restrictTo } from '../middleware/auth.js';
import { overview } from '../controllers/adminController.js';

const router = Router();
router.get('/overview', protect, restrictTo('admin'), overview);
export default router;
