import dotenv from 'dotenv';
dotenv.config();

import app from './app';
import { initDatabase } from './database/init';

const PORT = process.env.PORT || 5000;

async function main() {
  await initDatabase();
  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
