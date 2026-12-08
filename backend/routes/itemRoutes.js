import express from 'express';
import {
  createFoundReport,
  createLostReport,
  flagItemReport,
  getItemById,
  getItems,
  getMyReports,
  getPublicStats,
} from '../controllers/itemController.js';
import { optionalAuth, protect } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';

const router = express.Router();

router.get('/stats/public', getPublicStats);
router.get('/my-reports', protect, getMyReports);
router.post('/lost', protect, upload.array('images', 4), createLostReport);
router.post('/found', protect, upload.array('images', 4), createFoundReport);
router.get('/', optionalAuth, getItems);
router.post('/:id/flag', protect, flagItemReport);
router.get('/:id', optionalAuth, getItemById);

export default router;
