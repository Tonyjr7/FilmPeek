import { jest } from '@jest/globals';
import request from 'supertest';
import express from 'express';

process.env.JWT_SECRET = 'test-secret';

// In-memory stand-in for the model, covering only the updates the controller makes
const sessions = new Map();
const mockModel = {
  findOne: jest.fn(async ({ userId }) => sessions.get(userId) ?? null),
  findOneAndUpdate: jest.fn(async ({ userId }, { $inc, $push, $set }) => {
    const session = sessions.get(userId) ?? { userId, seq: 0, commands: [] };
    sessions.set(userId, session);
    if ($inc) session.seq += $inc.seq;
    if ($push) {
      session.commands = [...session.commands, ...$push.commands.$each].slice($push.commands.$slice);
    }
    return Object.assign(session, $set);
  }),
};
jest.unstable_mockModule('../models/remoteSession.js', () => ({ default: mockModel }));

const { default: remoteRoutes } = await import('../routes/remote.js');
const { default: jwt } = await import('jsonwebtoken');

const app = express();
app.use(express.json());
app.use('/api/remote', remoteRoutes);

const auth = (id) => `Bearer ${jwt.sign({ id }, 'test-secret')}`;
const send = (body, user = 'user-1') =>
  request(app).post('/api/remote/send').set('Authorization', auth(user)).send(body);
const poll = (after, user = 'user-1') =>
  request(app)
    .get('/api/remote/poll')
    .query(after === undefined ? {} : { after })
    .set('Authorization', auth(user));

describe('phone remote', () => {
  beforeEach(() => sessions.clear());

  it('delivers presses in order, starting from when the TV connected', async () => {
    await send({ type: 'up' });
    const { body: start } = await poll();
    expect(start).toEqual({ seq: 1, commands: [] });

    await send({ type: 'down' });
    await send({ type: 'text', text: 'batman' });
    expect((await poll(1)).body).toEqual({
      seq: 3,
      commands: [{ type: 'down' }, { type: 'text', text: 'batman' }],
    });
  });

  it('answers a waiting TV as soon as a button is pressed', async () => {
    await poll();
    const waiting = poll(0).then((res) => res.body);
    await new Promise((resolve) => setTimeout(resolve, 100));
    await send({ type: 'ok' });
    expect(await waiting).toEqual({ seq: 1, commands: [{ type: 'ok' }] });
  });

  it('tells the phone whether a TV is connected', async () => {
    expect((await send({ type: 'ok' })).body.tvConnected).toBe(false);
    await poll();
    expect((await send({ type: 'ok' })).body.tvConnected).toBe(true);
    sessions.get('user-1').tvSeenAt = new Date(0);
    expect((await send({ type: 'ok' })).body.tvConnected).toBe(false);
  });

  it('keeps accounts separate and requires login', async () => {
    await send({ type: 'ok' }, 'user-2');
    expect((await poll(undefined, 'user-1')).body.seq).toBe(0);
    expect((await request(app).get('/api/remote/poll')).status).toBe(401);
    expect((await request(app).post('/api/remote/send').send({ type: 'ok' })).status).toBe(401);
  });

  it('does not replay old presses', async () => {
    await send({ type: 'ok' });
    sessions.get('user-1').commands[0].at = new Date(0);
    expect((await poll(0)).body).toEqual({ seq: 1, commands: [] });
  });

  it('recovers when the stored count has been reset', async () => {
    expect((await poll(50)).body).toEqual({ seq: 0, commands: [] });
  });

  it('rejects unknown commands and bad text', async () => {
    expect((await send({ type: 'explode' })).status).toBe(400);
    expect((await send({ type: 'text', text: { $ne: 1 } })).status).toBe(400);
    expect((await send({ type: 'text', text: 'x'.repeat(101) })).status).toBe(400);
  });
});
