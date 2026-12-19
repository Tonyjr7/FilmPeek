import { jest } from '@jest/globals';
import request from 'supertest';
import express from 'express';

process.env.JWT_SECRET = 'test-secret';

// In-memory stand-in for the model, covering only the queries the controller makes
let docs = [];
const matches = (doc, query) =>
  Object.entries(query).every(([key, want]) => {
    if (want && typeof want === 'object') {
      if ('$gt' in want) return doc[key] > want.$gt;
      if ('$ne' in want) return doc[key] !== want.$ne;
    }
    return doc[key] === want;
  });
const mockModel = {
  create: jest.fn(async (doc) => docs.push({ userId: null, ...doc })),
  findOneAndUpdate: jest.fn(async (query, update) => {
    const doc = docs.find((d) => matches(d, query));
    return doc ? Object.assign(doc, update) : null;
  }),
  findOneAndDelete: jest.fn(async (query) => {
    const doc = docs.find((d) => matches(d, query));
    docs = docs.filter((d) => d !== doc);
    return doc ?? null;
  }),
  exists: jest.fn(async (query) => docs.find((d) => matches(d, query)) ?? null),
};

jest.unstable_mockModule('../models/deviceLogin.js', () => ({ default: mockModel }));
jest.unstable_mockModule('../models/user.js', () => ({ default: {} }));

const { default: authRoutes } = await import('../routes/auth.js');
const { default: jwt } = await import('jsonwebtoken');

const app = express();
app.use(express.json());
app.use('/api/auth', authRoutes);

const phoneToken = jwt.sign({ id: 'user-1' }, 'test-secret');
const start = () => request(app).post('/api/auth/device/start');
const poll = (deviceCode) => request(app).post('/api/auth/device/poll').send({ deviceCode });
const approve = (userCode, token = phoneToken) =>
  request(app).post('/api/auth/device/approve').set('Authorization', `Bearer ${token}`).send({ userCode });

describe('TV QR login', () => {
  beforeEach(() => {
    docs = [];
  });

  it('signs the TV in as the user who approved it, once only', async () => {
    const { body, status } = await start();
    expect(status).toBe(201);
    expect(body.userCode).toMatch(/^[A-Z]{6}$/);
    expect(docs[0].deviceCodeHash).not.toBe(body.deviceCode);

    expect((await poll(body.deviceCode)).body).toEqual({ status: 'pending' });
    expect((await approve(body.userCode)).status).toBe(200);

    const approved = await poll(body.deviceCode);
    expect(approved.body.status).toBe('approved');
    expect(jwt.verify(approved.body.token, 'test-secret').id).toBe('user-1');

    expect((await poll(body.deviceCode)).body).toEqual({ status: 'expired' });
  });

  it('accepts a code typed in lower case with a dash', async () => {
    const { body } = await start();
    const typed = `${body.userCode.slice(0, 3)}-${body.userCode.slice(3)}`.toLowerCase();
    expect((await approve(typed)).status).toBe(200);
  });

  it('requires the phone to be signed in', async () => {
    const { body } = await start();
    const res = await request(app).post('/api/auth/device/approve').send({ userCode: body.userCode });
    expect(res.status).toBe(401);
    expect((await approve(body.userCode, 'bad-token')).status).toBe(403);
    expect((await poll(body.deviceCode)).body.status).toBe('pending');
  });

  it('rejects unknown, expired and already approved codes', async () => {
    expect((await approve('BBBBBB')).status).toBe(404);

    const { body } = await start();
    await approve(body.userCode);
    expect((await approve(body.userCode)).status).toBe(404);

    docs[0].expiresAt = new Date(0);
    expect((await poll(body.deviceCode)).body.status).toBe('expired');
  });

  it('rejects objects in place of codes', async () => {
    expect((await approve({ $ne: null })).status).toBe(400);
    expect((await poll({ $ne: null })).status).toBe(400);
  });

  it('tries another short code when one is taken', async () => {
    mockModel.create.mockRejectedValueOnce(Object.assign(new Error('dup'), { code: 11000 }));
    expect((await start()).status).toBe(201);
  });
});
