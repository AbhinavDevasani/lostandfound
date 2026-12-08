import express from 'express';
import {
  getMatchById,
  getMatches,
  initiateVerification,
} from '../controllers/matchController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

router.use(protect);
router.get('/', getMatches);
router.get('/:id', getMatchById);
router.post('/:id/verify', initiateVerification);

export default router;
