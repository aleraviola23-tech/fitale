import type { ViewDir } from './Motion';

// Direction of the next screen transition, set by whoever triggers navigation.
let dir: ViewDir = 'up';
export const setNavDir = (d: ViewDir) => {
  dir = d;
};
export const takeNavDir = (): ViewDir => {
  const d = dir;
  dir = 'up';
  return d;
};
