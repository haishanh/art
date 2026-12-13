import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => {
  return {
    theme: locals.theme,
    lightTheme: locals.lightTheme,
    darkTheme: locals.darkTheme,
    articleWidth: locals.articleWidth,
    authenticated: locals.authenticated
  };
};
