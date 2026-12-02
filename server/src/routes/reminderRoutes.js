import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import { deleteReminder, listReminders, updateReminder } from '../controllers/reminderController.js';

const router = Router();
router.use(protect);
router.get('/', listReminders);
router.patch('/:id', updateReminder);
router.delete('/:id', deleteReminder);
export default router;
