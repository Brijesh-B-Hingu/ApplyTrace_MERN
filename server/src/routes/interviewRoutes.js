import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { deleteInterview, listInterviews, updateInterview } from '../controllers/interviewController.js';

const router = Router();
router.use(protect);
router.get('/', listInterviews);
router.patch('/:id', updateInterview);
router.delete('/:id', deleteInterview);
export default router;
