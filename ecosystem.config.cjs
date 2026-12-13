// ============================================================================
// Creative Imaging Labs™ — PM2 Production Process Manager (VPS Deployment)
// Runs the Web/API Server (cil-web) alongside the Dedicated BullMQ Worker
// (cil-formula-worker) with isolated memory ceilings and graceful shutdown.
//
// TODO(ANTIGRAVITY): Inject production environment secrets via VPS systemd/env
// file or CI/CD vault — never commit real API keys or DB credentials here.
// ============================================================================

module.exports = {
  apps: [
    {
      name: 'cil-web',
      // TODO(ANTIGRAVITY): Switch to Next.js standalone (`node .next/standalone/server.js`)
      // once migrated from Vite/Express preview runtime to Next.js App Router production build.
      script: 'npx',
      args: 'tsx server.ts',
      cwd: __dirname,
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '768M',
      kill_timeout: 10000,
      exp_backoff_restart_delay: 500,
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
        // TODO(ANTIGRAVITY): Provide APP_URL, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY,
        // REDIS_URL, CLOUDFLARE_R2_*, and GEMINI_API_KEY via server environment file.
      },
      out_file: '/var/log/cil/web-out.log',
      error_file: '/var/log/cil/web-error.log',
      merge_logs: true,
      time: true,
    },
    {
      name: 'cil-formula-worker',
      script: 'npx',
      args: 'tsx src/workers/formula-worker.ts',
      cwd: __dirname,
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '1024M',
      kill_timeout: 30000,
      exp_backoff_restart_delay: 1000,
      env: {
        NODE_ENV: 'production',
        // TODO(ANTIGRAVITY): Configure REDIS_URL, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY,
        // CLOUDFLARE_R2_*, and multi-modal provider keys via protected VPS env file.
      },
      out_file: '/var/log/cil/worker-out.log',
      error_file: '/var/log/cil/worker-error.log',
      merge_logs: true,
      time: true,
    },
  ],
};
