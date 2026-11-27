import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";

// Questions about the PC: which programs run. Programs are only ever looked up by name here,
// never stopped by name (the user has other copies running).

const run = promisify(execFile);
const STEAMVR_URI = "steam://rungameid/250820";

export const PROCESS = {
  steamVr: "vrserver.exe",
  dolphin: "Dolphin.exe"
} as const;

/** The PID of a process with this image name, or null when none runs. */
export async function findProcess(imageName: string) {
  try {
    const filter = ["/FI", `IMAGENAME eq ${imageName}`, "/NH", "/FO", "CSV"];
    const { stdout } = await run("tasklist", filter, { windowsHide: true });
    const row = /^"[^"]*","(\d+)"/m.exec(stdout);
    return row ? Number(row[1]) : null;
  } catch {
    return null;
  }
}

/** Opens a URI (steam://, https://) the way Explorer would. */
function openUri(uri: string) {
  spawn("cmd", ["/c", "start", "", uri], { windowsHide: true, detached: true, stdio: "ignore" }).unref();
}

export function startSteamVr() {
  openUri(STEAMVR_URI);
}
