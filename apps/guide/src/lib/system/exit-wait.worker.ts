import { parentPort, workerData } from "node:worker_threads";

import { bindDll, withMemory } from "winui-svelte/win32";
import { z } from "zod";

// Blocks this thread until a process exits or the app cancels the wait, then says which. Windows
// calls back no JavaScript, so a thread of its own is what waits; it uses no CPU meanwhile.

const HANDLE_BYTES = 8;
const INFINITE = 0xff_ff_ff_ff;
const WAIT_ANY = 0;
const FIRST_SIGNALLED = 0;

const { processHandle, cancelHandle } = z
  .object({ processHandle: z.bigint(), cancelHandle: z.bigint() })
  .parse(workerData);
const handles = [processHandle, cancelHandle];
const { waitForAny } = bindDll({
  dll: "kernel32.dll",
  functions: { waitForAny: ["WaitForMultipleObjects", ["u32", "pointer", "i32", "u32"], "u32"] }
});

const signalled = withMemory({
  size: handles.length * HANDLE_BYTES,
  alignment: HANDLE_BYTES,
  use(memory) {
    const bytes = Buffer.alloc(handles.length * HANDLE_BYTES);
    for (const [index, handle] of handles.entries()) {
      bytes.writeBigUInt64LE(handle, index * HANDLE_BYTES);
    }

    memory.writeBytes(0, bytes);
    return waitForAny(handles.length, memory, WAIT_ANY, INFINITE);
  }
});
parentPort?.postMessage(signalled === FIRST_SIGNALLED);
