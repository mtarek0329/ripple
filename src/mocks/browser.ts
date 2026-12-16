// Browser-side MSW worker (src/mocks/server.ts is the Node variant used by tests).
import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';

export const worker = setupWorker(...handlers);
