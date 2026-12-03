// CLI: node scripts/e2e/cleanup-ports.mjs [--frontend=4295] [--backend=8095]
import { cleanupPorts } from './port-utils.mjs';

const values = new Map(
  process.argv.slice(2).map((arg) => {
    const [key, value] = arg.replace(/^--/, '').split('=');
    return [key, value];
  }),
);
const frontend = Number(values.get('frontend') ?? process.env.E2E_FRONTEND_PORT) || 4295;
const backend = Number(values.get('backend') ?? process.env.E2E_BACKEND_PORT) || 8095;
cleanupPorts([frontend, backend], { label: 'E2E' });
