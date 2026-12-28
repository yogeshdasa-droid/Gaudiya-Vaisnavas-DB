// (for the tests that read a font: the types of Node are not installed)
declare module "node:fs" {
  export function existsSync(path: string): boolean;
  export function readFileSync(path: string): Uint8Array;
}
