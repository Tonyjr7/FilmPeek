import { EventEmitter } from 'events';
import { setTimeout as sleep } from 'timers/promises';

import RemoteSession from '../models/remoteSession.js';

const COMMANDS = ['up', 'down', 'left', 'right', 'ok', 'back', 'home', 'text'];
const MAX_TEXT = 100;
const MAX_STORED = 20;

const WAIT_MS = 20000; // how long a TV's request is held open
const CHECK_MS = 300;
const STALE_MS = 10000; // presses older than this are dropped, not replayed
const TV_GONE_MS = WAIT_MS + 10000;

// Wakes a waiting TV at once when the phone reaches the same Fly machine.
// The regular check in pollCommands covers the case where it doesn't.
const presses = new EventEmitter();
presses.setMaxListeners(0);

// The phone sends a button press
export const sendCommand = async (req, res) => {
  try {
    const { type, text } = req.body ?? {};
    if (!COMMANDS.includes(type)) {
      return res.status(400).json({ message: 'Unknown command' });
    }
    if (type === 'text' && (typeof text !== 'string' || text.length > MAX_TEXT)) {
      return res.status(400).json({ message: 'Invalid text' });
    }

    const now = new Date();
    const command = type === 'text' ? { type, text, at: now } : { type, at: now };
    const save = () =>
      RemoteSession.findOneAndUpdate(
        { userId: req.userId },
        {
          $inc: { seq: 1 },
          $push: { commands: { $each: [command], $slice: -MAX_STORED } },
          $set: { updatedAt: now },
        },
        { upsert: true, new: true }
      );
    // 11000: two first presses raced to create the document, so it exists now
    const session = await save().catch((error) => {
      if (error.code === 11000) return save();
      throw error;
    });

    presses.emit(String(req.userId));
    return res.status(200).json({ tvConnected: !!session.tvSeenAt && now - session.tvSeenAt < TV_GONE_MS });
  } catch (error) {
    return res.status(500).json({ message: 'Could not reach the TV' });
  }
};

// The TV waits for presses after number `after`. Without it, returns where to start from.
export const pollCommands = async (req, res) => {
  const closed = new AbortController();
  res.on('close', () => closed.abort());

  try {
    const now = new Date();
    let session = await RemoteSession.findOneAndUpdate(
      { userId: req.userId },
      { $set: { tvSeenAt: now, updatedAt: now } },
      { upsert: true, new: true }
    );

    const after = Number.parseInt(req.query.after, 10);
    // A number ahead of ours means the document was removed and started again
    if (Number.isNaN(after) || after > session.seq) {
      return res.status(200).json({ seq: session.seq, commands: [] });
    }

    const deadline = Date.now() + WAIT_MS;
    while (session && session.seq <= after && Date.now() < deadline && !closed.signal.aborted) {
      await waitForPress(String(req.userId), closed.signal);
      session = await RemoteSession.findOne({ userId: req.userId });
    }
    if (closed.signal.aborted) return undefined;
    if (!session || session.seq <= after) {
      return res.status(200).json({ seq: session?.seq ?? 0, commands: [] });
    }

    const commands = session.commands
      .slice(-(session.seq - after))
      .filter(({ at }) => Date.now() - at < STALE_MS)
      .map(({ type, text }) => (type === 'text' ? { type, text } : { type }));
    return res.status(200).json({ seq: session.seq, commands });
  } catch (error) {
    if (closed.signal.aborted) return undefined;
    return res.status(500).json({ message: 'Could not check the remote' });
  }
};

// Resolves on a press, after CHECK_MS, or when the TV disconnects
async function waitForPress(userId, closed) {
  const done = new AbortController();
  const finish = () => done.abort();
  presses.once(userId, finish);
  closed.addEventListener('abort', finish);
  try {
    await sleep(CHECK_MS, undefined, { signal: done.signal });
  } catch {
    // Woken early
  } finally {
    presses.off(userId, finish);
    closed.removeEventListener('abort', finish);
  }
}
