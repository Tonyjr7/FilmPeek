import mongoose from 'mongoose';

// A short-lived request from a TV (or any device without a keyboard) to be signed in.
// Stored in Mongo, not memory, so it survives Fly machines stopping and starting.
const DeviceLoginSchema = new mongoose.Schema({
  // SHA-256 of the secret only the TV knows
  deviceCodeHash: { type: String, required: true, unique: true },
  // Short code shown on the TV and confirmed on the phone
  userCode: { type: String, required: true, unique: true },
  // Set once a signed-in user approves the request
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  // MongoDB removes the document once this time passes
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
});

const DeviceLogin = mongoose.model('DeviceLogin', DeviceLoginSchema);

export default DeviceLogin;
