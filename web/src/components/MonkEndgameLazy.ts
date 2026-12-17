import { lazy } from "react";

/** The endgame view (tree, purchases, tests) is fetched only when its tab opens. */
export const MonkEndgameView = lazy(() => import("./MonkEndgame"));
