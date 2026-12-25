// Vite: «import x from "…?url"» gives the address of the file (pdf.js worker, PdfThumb.tsx)
declare module "*?url" {
  const url: string;
  export default url;
}

// Vite: true only while developing (the label «test window» of StatusBar.tsx)
interface ImportMeta {
  readonly env: { readonly DEV: boolean };
}
