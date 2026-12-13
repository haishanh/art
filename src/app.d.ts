// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
import type { AppearanceMode, DarkThemeId, LightThemeId } from '#lib/themes.ts';

declare global {
  namespace App {
    // interface Error {}
    interface Locals {
      theme: AppearanceMode;
      lightTheme: LightThemeId;
      darkTheme: DarkThemeId;
      authenticated: boolean;
    }
    // interface PageData {}
    // interface PageState {}
    interface Platform {
      env: Env;
      cf: CfProperties;
      ctx: ExecutionContext;
    }
  }
}

export {};
