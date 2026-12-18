import path from 'node:path';

export const LOGO_ASPECT_RATIO = 831 / 113;
export const LOGO_PNG_PATH = path.join(process.cwd(), 'public/logo.png');

export function resolveFontPath(file: string) {
  return path.join(process.cwd(), 'src/assets/fonts', file);
}
