import { trackForeground } from "winui-svelte/window/foreground";

import { bridges } from "./bridges/bridges.svelte.ts";
import { isDolphinConfigured } from "./dolphin/config.ts";
import { launchWiiMenu, type Paths } from "./dolphin/launch.ts";
import { watchDolphinConfig } from "./dolphin/watch-config.ts";
import { waitForExit } from "./system/exit-wait.ts";
import { bridgeExe } from "./system/home.ts";
import { Lifecycle, Phase } from "./system/lifecycle.svelte.ts";
import { findProcess, PROCESS, startSteamVr } from "./system/processes.ts";

// What each step checks, and the programs it starts: each start is shown as starting until the
// program is seen running. Once SteamVR is up the bridges can see the controllers, so they start
// then without a click, once.
//
// Events drive it where Windows has one: the config folder is watched, a running program's exit is
// waited on, and a change of the foreground window prompts a look for programs that started. No
// event tells a process without admin rights that a program which takes no foreground
// (vrserver.exe) started, so while one is not running it is also looked for every few seconds.
// The same timer covers a program whose exit Windows refuses to let us wait on.

const FALLBACK_MS = 5000;
const STEAMVR_START_MS = 90_000;
const DOLPHIN_START_MS = 30_000;

class Status {
  readonly steamVr = new Lifecycle();
  readonly dolphin = new Lifecycle();
  isConfigured = $state(false);
  readonly hasBridge = bridgeExe() !== null;
  #hasAutoStarted = false;
  /** Cancels the exit wait of each program that has one, by image name. */
  readonly #exitWaits = new Map<string, () => void>();
  #isWatching = false;
  #isRefreshing = false;
  #isStale = false;

  /** Dolphin is open, or opening or closing: its config must not be touched. */
  get isDolphinOpen() {
    return this.dolphin.phase !== Phase.stopped;
  }

  /** Looks again; a call made while one is looking makes it look once more. */
  async refresh() {
    this.#isStale = true;
    if (this.#isRefreshing) {
      return;
    }

    this.#isRefreshing = true;
    try {
      while (this.#isStale) {
        this.#isStale = false;
        await this.#look();
      }
    } finally {
      this.#isRefreshing = false;
    }
  }

  async #look() {
    const [isSteamVrUp, isDolphinUp, isConfigured] = await Promise.all([
      this.#isUp(PROCESS.steamVr),
      this.#isUp(PROCESS.dolphin),
      isDolphinConfigured()
    ]);
    this.steamVr.observe(isSteamVrUp);
    const shouldAutoStart = this.steamVr.isRunning && this.hasBridge && !this.#hasAutoStarted && !bridges.isAlive;
    if (shouldAutoStart) {
      this.#hasAutoStarted = true;
      bridges.start();
    }

    this.dolphin.observe(isDolphinUp);
    this.isConfigured = isConfigured;
  }

  /** Whether the program runs; one with an exit wait runs until that wait says otherwise. */
  async #isUp(imageName: string) {
    if (this.#exitWaits.has(imageName)) {
      return true;
    }

    const pid = await findProcess(imageName);
    if (pid === null) {
      return false;
    }

    if (this.#isWatching) {
      this.#waitFor(imageName, pid);
    }

    return true;
  }

  #waitFor(imageName: string, pid: number) {
    const cancel = waitForExit({
      pid,
      onExit: () => {
        this.#exitWaits.delete(imageName);
        void this.refresh();
      }
    });
    if (cancel) {
      this.#exitWaits.set(imageName, cancel);
    }
  }

  startSteamVr() {
    this.steamVr.expect(true, STEAMVR_START_MS);
    startSteamVr();
  }

  openWiiMenu(paths: Paths) {
    this.dolphin.expect(true, DOLPHIN_START_MS);
    launchWiiMenu(paths);
  }

  /** Follows the programs and the config until the returned function is called. */
  watch() {
    this.#isWatching = true;
    const refresh = () => void this.refresh();
    const unwatchConfig = watchDolphinConfig(refresh);
    const foreground = trackForeground({ onChanged: refresh });
    const fallback = setInterval(() => {
      const hasUnwaited = Object.values(PROCESS).some(imageName => !this.#exitWaits.has(imageName));
      if (hasUnwaited) {
        refresh();
      }
    }, FALLBACK_MS);
    refresh();
    return () => {
      this.#isWatching = false;
      clearInterval(fallback);
      foreground.stop();
      unwatchConfig();
      for (const cancel of this.#exitWaits.values()) {
        cancel();
      }

      this.#exitWaits.clear();
    };
  }
}

export const status = new Status();
