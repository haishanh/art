import { env } from 'cloudflare:workers';

export interface AppEnv extends Env {
  ADMIN_PASSWORD?: string;
}

export function getEnv(): AppEnv {
  return env as AppEnv;
}
