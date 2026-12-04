/** Animation features of `m.*` elements; the page works (without movement) when they cannot load. */
export const loadMotion = () => import('./motionFeatures').then((m) => m.default);
