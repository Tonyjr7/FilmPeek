import express from 'express';
import { signupUsers, signinUsers } from '../controllers/auth.js';
import { fetchUserProfile } from '../controllers/auth.js';
import {
  startDeviceLogin,
  approveDeviceLogin,
  pollDeviceLogin,
} from '../controllers/deviceAuth.js';

import verifyToken from '../services/verifyToken.js';

const router = express.Router();

router.post('/signup', signupUsers);

router.post('/signin', signinUsers);

router.get('/user/profile', verifyToken, fetchUserProfile);

// QR code login for TVs
router.post('/device/start', startDeviceLogin);
router.post('/device/poll', pollDeviceLogin);
router.post('/device/approve', verifyToken, approveDeviceLogin);

export default router;
