import crypto from 'crypto';
import jwt from 'jsonwebtoken';

import DeviceLogin from '../models/deviceLogin.js';

const EXPIRES_IN_SECONDS = 10 * 60;
const POLL_INTERVAL_SECONDS = 3;
// No vowels or look-alike characters, so it is easy to read across a room
const CODE_ALPHABET = 'BCDFGHJKLMNPQRSTVWXZ';
const CODE_LENGTH = 6;

const hash = (value) => crypto.createHash('sha256').update(value).digest('hex');

const createUserCode = () =>
  Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)]).join('');

// "abc-def" and "ABC DEF" are both accepted
const normalizeUserCode = (value) =>
  typeof value === 'string' ? value.toUpperCase().replace(/[^A-Z]/g, '') : '';

// The TV asks for a code to display
export const startDeviceLogin = async (req, res) => {
  try {
    const deviceCode = crypto.randomBytes(32).toString('hex');

    for (let attempt = 0; attempt < 3; attempt++) {
      const userCode = createUserCode();
      try {
        await DeviceLogin.create({
          deviceCodeHash: hash(deviceCode),
          userCode,
          expiresAt: new Date(Date.now() + EXPIRES_IN_SECONDS * 1000),
        });
        return res.status(201).json({
          deviceCode,
          userCode,
          expiresIn: EXPIRES_IN_SECONDS,
          interval: POLL_INTERVAL_SECONDS,
        });
      } catch (error) {
        // 11000: the short code is already in use, so try another
        if (error.code !== 11000) throw error;
      }
    }
    return res.status(503).json({ message: 'Could not create a code. Please try again.' });
  } catch (error) {
    return res.status(500).json({ message: 'Could not start TV login' });
  }
};

// The signed-in phone approves the code shown on the TV
export const approveDeviceLogin = async (req, res) => {
  try {
    const userCode = normalizeUserCode(req.body?.userCode);
    if (userCode.length !== CODE_LENGTH) {
      return res.status(400).json({ message: 'Enter the 6-letter code shown on your TV' });
    }

    const login = await DeviceLogin.findOneAndUpdate(
      { userCode, userId: null, expiresAt: { $gt: new Date() } },
      { userId: req.userId }
    );
    if (!login) {
      return res.status(404).json({ message: 'That code is wrong or has expired' });
    }
    return res.status(200).json({ message: 'TV signed in' });
  } catch (error) {
    return res.status(500).json({ message: 'Could not sign in the TV' });
  }
};

// The TV checks whether its code has been approved yet
export const pollDeviceLogin = async (req, res) => {
  try {
    const { deviceCode } = req.body ?? {};
    if (typeof deviceCode !== 'string' || !deviceCode) {
      return res.status(400).json({ message: 'deviceCode is required' });
    }

    const request = { deviceCodeHash: hash(deviceCode), expiresAt: { $gt: new Date() } };

    // Deleting on read means an approval can only be exchanged for a token once
    const approved = await DeviceLogin.findOneAndDelete({ ...request, userId: { $ne: null } });
    if (approved) {
      // Longer than a normal login, as signing in on a TV is more work
      const token = jwt.sign({ id: approved.userId }, process.env.JWT_SECRET, { expiresIn: '30d' });
      return res.status(200).json({ status: 'approved', token });
    }

    const pending = await DeviceLogin.exists(request);
    return res.status(200).json({ status: pending ? 'pending' : 'expired' });
  } catch (error) {
    return res.status(500).json({ message: 'Could not check TV login' });
  }
};
