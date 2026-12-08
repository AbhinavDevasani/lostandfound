import express from 'express';
import {
  getVerificationByMatch,
  submitVerificationAnswers,
} from '../controllers/matchController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);
router.get('/:matchId', getVerificationByMatch);
router.post('/:matchId/submit', submitVerificationAnswers);

export default router;
