import express from 'express';
import {
  confirmRecoveryHandover,
  scheduleRecoveryHandover,
} from '../controllers/recoveryController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);
router.post('/:matchId/schedule', scheduleRecoveryHandover);
router.patch('/:matchId/confirm', confirmRecoveryHandover);

export default router;
