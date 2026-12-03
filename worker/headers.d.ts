// public/_headers entra no Worker como texto (regra "Text" no wrangler.jsonc).
declare module '*/_headers' {
  const texto: string;
  export default texto;
}
