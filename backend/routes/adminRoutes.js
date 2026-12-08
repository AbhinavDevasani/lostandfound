import express from 'express';
import {
  getAdminAgentLogs,
  getAdminDashboard,
  getAdminReports,
  updateMatchStatusAdmin,
} from '../controllers/adminController.js';
import { protect, requireAdmin } from '../middleware/auth.js';

const router = express.Router();

router.use(protect, requireAdmin);
router.get('/dashboard', getAdminDashboard);
router.get('/reports', getAdminReports);
router.get('/agent-logs', getAdminAgentLogs);
router.patch('/matches/:id/status', updateMatchStatusAdmin);

export default router;
