import { makePerson } from './actors/motion.js';
export { gait, customizeAvatar } from './actors/motion.js';

export function person(profile = {}) {
  return makePerson(profile, 3.08);
}
