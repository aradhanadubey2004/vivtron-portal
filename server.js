// Entry point for Hostinger Node.js Application (hPanel / CloudLinux / Phusion Passenger / PM2)
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Pre-load .env from root and server directory
dotenv.config({ path: path.resolve(__dirname, '.env') });
dotenv.config({ path: path.resolve(__dirname, 'server/.env') });

// Launch unified backend server
import './server/src/server.js';
