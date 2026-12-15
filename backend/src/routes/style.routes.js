import { Router } from 'express';
import * as styleController from '../controllers/style.controller.js';

const router = Router();

// Public: no authenticate middleware
router.get('/', styleController.list);

export default router;