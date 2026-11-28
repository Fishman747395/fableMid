// Turns the parkour on (config/core.js PARKOUR.on: off in the game) for a test or a bot of it. Imported before the
// island is built (tools/lib/isle.js builds it as it is imported): the course is laid only with the parkour on.
import { PARKOUR } from '../../shared/config/core.js';

PARKOUR.on = true;
