import { Router } from 'express';
import { protect } from '../middleware/auth.js';
import {
  archiveApplication, createApplication, deleteApplication, exportCsv, getApplication,
  listApplications, updateApplication, updateStatus,
} from '../controllers/applicationController.js';
import { createInterview } from '../controllers/interviewController.js';
import { createReminder } from '../controllers/reminderController.js';

const router = Router();
router.use(protect); // every route below needs a logged-in user

router.get('/', listApplications);
router.get('/export.csv', exportCsv); // must be declared before '/:id'
router.post('/', createApplication);
router.get('/:id', getApplication);
router.patch('/:id', updateApplication);
router.patch('/:id/status', updateStatus);
router.patch('/:id/archive', archiveApplication);
router.delete('/:id', deleteApplication);
router.post('/:id/interviews', createInterview);
router.post('/:id/reminders', createReminder);
export default router;
