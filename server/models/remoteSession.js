import mongoose from 'mongoose';

// Button presses sent from a user's phone to their TV. One document per user.
const RemoteSessionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  // Total presses so far. The last entry in `commands` is press number `seq`.
  seq: { type: Number, default: 0 },
  commands: [
    {
      _id: false,
      type: { type: String, required: true },
      text: String,
      at: { type: Date, required: true },
    },
  ],
  // Last time a TV asked for presses
  tvSeenAt: Date,
  // MongoDB removes the document after a day without use
  updatedAt: { type: Date, default: Date.now, index: { expires: '1d' } },
});

const RemoteSession = mongoose.model('RemoteSession', RemoteSessionSchema);

export default RemoteSession;
