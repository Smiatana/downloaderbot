export const APP_BASE_PATH = import.meta.env.BASE_URL.replace(/\/$/, '');

export function appPath(path: string): string {
  const suffix = path.startsWith('/') ? path : `/${path}`;
  return `${APP_BASE_PATH}${suffix}` || '/';
}
