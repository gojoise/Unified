/// <reference types="vite/client" />

/** Version de package.json, injectée au build par vite.config.ts. */
declare const __APP_VERSION__: string;
/** Hash court du commit buildé, vide hors d'un dépôt git. */
declare const __APP_COMMIT__: string;
declare module '*.vue' {
  import { DefineComponent } from 'vue';
  const component: DefineComponent<{}, {}, any>;
  export default component;
}
