// Run: node scripts/migrate-roles.js --admin=admin@example.com
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import connectDB from '../src/config/db.js';
import User from '../src/models/User.js';

dotenv.config();

async function run() {
  const args = process.argv.slice(2);
  const adminArg = args.find((a) => a.startsWith('--admin='));
  const adminEmail = adminArg ? adminArg.split('=')[1] : null;

  try {
    await connectDB();

    // Backfill: set role: 'user' where missing or null
    const backfillRes = await User.updateMany(
      { $or: [{ role: { $exists: false } }, { role: null }] },
      { $set: { role: 'user' } }
    );

    const matched = backfillRes.matchedCount ?? backfillRes.n ?? 0;
    const modified = backfillRes.modifiedCount ?? backfillRes.nModified ?? 0;
    console.log(`Backfill complete. Matched: ${matched}, Modified: ${modified}`);

    if (adminEmail) {
      const email = adminEmail.toLowerCase();
      const promoteRes = await User.updateOne({ email }, { $set: { role: 'admin' } });
      const pMod = promoteRes.modifiedCount ?? promoteRes.nModified ?? 0;
      if (pMod > 0) {
        console.log(`Promoted ${email} to admin.`);
      } else {
        const exists = await User.findOne({ email }).select('_id email role');
        if (!exists) console.log(`No user found with email: ${email}`);
        else console.log(`User ${email} already has role: ${exists.role}`);
      }
    } else {
      console.log('No --admin=<email> specified. Skipping admin promotion.');
    }
  } catch (err) {
    console.error('Migration error:', err);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
}

run();
