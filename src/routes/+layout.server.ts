import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => {
  return {
    theme: locals.theme,
    lightTheme: locals.lightTheme,
    darkTheme: locals.darkTheme,
    articleWidth: locals.articleWidth,
    articleFont: locals.articleFont,
    timeZone: locals.timeZone,
    authenticated: locals.authenticated
  };
};
