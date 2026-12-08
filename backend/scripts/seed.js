import '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { seedDatabase } from './seedData.js';

async function runSeed() {
  try {
    await connectDB();
    const res = await seedDatabase({ clearExisting: true });
    console.log('[Seed] Successfully seeded database:', res);
    await disconnectDB();
    process.exit(0);
  } catch (error) {
    console.error('[Seed] Error seeding database:', error);
    process.exit(1);
  }
}

runSeed();
