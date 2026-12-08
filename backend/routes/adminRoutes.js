import express from 'express';
import {
  dismissReportFlagAdmin,
  getAdminActivityLogs,
  getAdminAgentLogs,
  getAdminAttention,
  getAdminDashboard,
  getAdminDisputes,
  getAdminReports,
  getAdminUsers,
  reactivateUserAdmin,
  removeReportAdmin,
  resolveDisputeAdmin,
  suspendUserAdmin,
  updateMatchStatusAdmin,
} from '../controllers/adminController.js';
import { protect, requireAdmin } from '../middleware/auth.js';

const router = express.Router();

router.use(protect, requireAdmin);
router.get('/dashboard', getAdminDashboard);
router.get('/attention', getAdminAttention);
router.get('/reports', getAdminReports);
router.patch('/reports/:id/remove', removeReportAdmin);
router.patch('/reports/:id/dismiss-flag', dismissReportFlagAdmin);
router.get('/users', getAdminUsers);
router.patch('/users/:id/suspend', suspendUserAdmin);
router.patch('/users/:id/reactivate', reactivateUserAdmin);
router.get('/disputes', getAdminDisputes);
router.patch('/disputes/:id/resolve', resolveDisputeAdmin);
router.get('/agent-logs', getAdminAgentLogs);
router.get('/activity-logs', getAdminActivityLogs);
router.patch('/matches/:id/status', updateMatchStatusAdmin);

export default router;
