import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => {
  return {
    theme: locals.theme,
    authenticated: locals.authenticated
  };
};
