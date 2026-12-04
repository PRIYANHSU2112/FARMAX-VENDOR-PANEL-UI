import { type ComponentType, lazy } from 'react';

const FLAG = 'farmx.reloaded';
const flag = {
  get: () => {
    try {
      return sessionStorage.getItem(FLAG) !== null;
    } catch {
      return true;
    }
  },
  set: (on: boolean) => {
    try {
      if (on) sessionStorage.setItem(FLAG, '1');
      else sessionStorage.removeItem(FLAG);
    } catch {
      /* storage is blocked */
    }
  },
};

/**
 * `lazy` that survives a new release: the old page asks for files that are gone, so it is loaded
 * again once.
 */
export const lazyPage = <P extends object>(load: () => Promise<ComponentType<P>>) =>
  lazy(async () => {
    try {
      const component = await load();
      flag.set(false);
      return { default: component };
    } catch (error) {
      if (flag.get()) throw error;
      flag.set(true);
      location.reload();
      // Nothing is drawn while the browser reloads.
      return new Promise<never>(() => undefined);
    }
  });
