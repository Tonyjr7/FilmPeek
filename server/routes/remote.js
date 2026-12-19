import express from 'express';
import { sendCommand, pollCommands } from '../controllers/remote.js';

import verifyToken from '../services/verifyToken.js';

const router = express.Router();

// Phone and TV are paired by being signed in to the same account
router.post('/send', verifyToken, sendCommand);
router.get('/poll', verifyToken, pollCommands);

export default router;
