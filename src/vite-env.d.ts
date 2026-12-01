/// <reference types="vite/client" />

declare const __CORTEX_SUPABASE_URL__: string | undefined;
declare const __CORTEX_SUPABASE_PUBLIC_KEY__: string | undefined;

declare module 'virtual:stylex:runtime' {
  const content: Record<string, unknown>;
  export default content;
}
