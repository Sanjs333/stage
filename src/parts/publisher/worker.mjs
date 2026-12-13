import page from './popup.html';
import script from './popup.txt';
import { handle } from './service.mjs';
export { PublishPair } from './pair.mjs';
export default { fetch: (req, env) => handle(req, env, { page, script }) };
