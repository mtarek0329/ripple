// src/mocks/server.ts — MSW server setup
// Enabled only when VITE_USE_MOCKS=true. Switching it off is the only step
// needed to hit a real backend at VITE_API_BASE_URL.

import { setupServer } from 'msw/node';
import { handlers } from './handlers';

export const server = setupServer(...handlers);