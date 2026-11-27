import { existsSync, type FSWatcher, watch } from "node:fs";
import { dirname } from "node:path";

import { dolphinConfigFolder } from "./config.ts";

// Watches Dolphin's config folder. Before Dolphin's first run the folder does not exist, so the
// nearest folder that does is watched, and the watch moves down as the missing ones appear.

function nearestExisting(folder: string): string {
  const parent = dirname(folder);
  return existsSync(folder) || parent === folder ? folder : nearestExisting(parent);
}

/** Calls `onChange` when Dolphin's config may have changed, until the returned function is called. */
export function watchDolphinConfig(onChange: () => void) {
  let watcher: FSWatcher | undefined;
  let watched = "";
  function follow() {
    const folder = nearestExisting(dolphinConfigFolder);
    if (folder === watched) {
      return;
    }

    watcher?.close();
    watched = folder;
    watcher = watch(folder, () => {
      follow();
      onChange();
    });
    // Windows reports a deleted watched folder as an error.
    watcher.on("error", () => {
      watched = "";
      follow();
      onChange();
    });
  }

  follow();
  return () => watcher?.close();
}
