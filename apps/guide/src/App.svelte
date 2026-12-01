<script lang="ts">
  import { bridges } from "./lib/bridges/bridges.svelte.ts";
  import { status } from "./lib/status.svelte.ts";
  import { iconFile } from "./lib/system/home.ts";
  import Page from "./Page.svelte";
  import { onMount } from "svelte";
  import type { WindowHandle } from "winui-svelte/components";
  import { Window } from "winui-svelte/components";
  import { hideToTray, restoreFromTray, toggleInTray, TrayIcon } from "winui-svelte/tray";
  import { exitApplication } from "winui-svelte/window";

  // The window and tray around the steps. While the bridges run, closing the window keeps them
  // going in the tray; Quit stops everything.

  const WINDOW_WIDTH = 600;
  const WINDOW_HEIGHT = 920;
  const TRAY_GUID = "3b6f0d8e-5a41-4c2b-9e7d-1f6a2c8b9d04";

  let handle: WindowHandle | undefined = $state();

  let stopWatching: (() => void) | undefined;

  onMount(() => {
    stopWatching = status.watch();
    return stopWatching;
  });

  /** The window's close button: keep playing in the tray while the bridges run. */
  function onclosing() {
    if (!bridges.isAlive || !handle) {
      return false;
    }

    hideToTray(handle);
    return true;
  }

  function quit() {
    // A thread still waiting for a program to exit would keep the app open.
    stopWatching?.();
    bridges.stop();
    exitApplication();
  }
</script>

<Window
  backdrop="acrylic"
  height={WINDOW_HEIGHT}
  icon={iconFile()}
  isMaximizable={false}
  maxWidth={WINDOW_WIDTH}
  minWidth={WINDOW_WIDTH}
  {onclosing}
  onclosed={quit}
  title="Touch → Dolphin"
  width={WINDOW_WIDTH}
  bind:handle
>
  <Page {handle} {quit} />
</Window>
<TrayIcon
  guid={TRAY_GUID}
  icon={iconFile()}
  onclick={() => handle && toggleInTray(handle)}
  oncontextmenu={() => handle && restoreFromTray(handle)}
  tooltip={`Touch → Dolphin: bridges ${bridges.lifecycle.phase}`}
/>

