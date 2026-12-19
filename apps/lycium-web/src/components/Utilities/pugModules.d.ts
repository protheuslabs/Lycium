declare module "pug-parser" {
  const parse: (tokens: unknown[], options?: { src?: string }) => unknown;
  export default parse;
}
declare module "pug-code-gen" {
  const generate: (ast: unknown, options: { compileDebug: boolean; inlineRuntimeFunctions: boolean }) => string;
  export default generate;
}
