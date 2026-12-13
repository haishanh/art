import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => {
  return {
    theme: locals.theme,
    lightTheme: locals.lightTheme,
    darkTheme: locals.darkTheme,
    authenticated: locals.authenticated
  };
};
