import { existsSync } from "node:fs";
import { join } from "node:path";
import { Worker } from "node:worker_threads";

import { bindDll } from "winui-svelte/win32";

// Tells the app when a program it did not start exits, with no polling and no admin rights.

const SYNCHRONIZE = 0x00_10_00_00;
const NO_HANDLE = 0n;
const MANUAL_RESET = 1;
const NOT_SIGNALLED = 0;

function bindKernel32() {
  return bindDll({
    dll: "kernel32.dll",
    functions: {
      openProcess: ["OpenProcess", ["u32", "i32", "u32"], "pointer"],
      createEvent: ["CreateEventW", ["pointer", "i32", "i32", "pointer"], "pointer"],
      setEvent: ["SetEvent", ["pointer"], "i32"],
      closeHandle: ["CloseHandle", ["pointer"], "i32"]
    }
  });
}

/** The worker beside the built app, or its source when run from source. */
function workerFile() {
  const built = join(import.meta.dirname, "exit-wait.js");
  return existsSync(built) ? built : join(import.meta.dirname, "exit-wait.worker.ts");
}

/**
 * Calls `onExit` once when the process ends. Returns the way to cancel, which must run before the
 * app quits: a thread still waiting would keep it open. Null when Windows refuses the wait (an
 * elevated process), or the process is already gone.
 */
export function waitForExit({ pid, onExit }: { pid: number; onExit: () => void }) {
  const kernel32 = bindKernel32();
  const processHandle = kernel32.openProcess(SYNCHRONIZE, 0, pid);
  if (processHandle === NO_HANDLE) {
    return null;
  }

  const cancelHandle = kernel32.createEvent(null, MANUAL_RESET, NOT_SIGNALLED, null);
  const worker = new Worker(workerFile(), { workerData: { processHandle, cancelHandle } });
  let isCancelled = false;
  worker.on("message", (hasExited: unknown) => {
    if (hasExited === true && !isCancelled) {
      onExit();
    }
  });
  worker.on("error", error => process.stderr.write(`exit wait: ${error.message}\n`));
  worker.once("exit", () => {
    isCancelled = true;
    kernel32.closeHandle(processHandle);
    kernel32.closeHandle(cancelHandle);
  });
  return () => {
    if (!isCancelled) {
      isCancelled = true;
      kernel32.setEvent(cancelHandle);
    }
  };
}
