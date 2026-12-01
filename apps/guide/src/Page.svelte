<script lang="ts">
  import Bridges from "./steps/Bridges.svelte";
  import Controls from "./steps/Controls.svelte";
  import DolphinSetup from "./steps/DolphinSetup.svelte";
  import Headset from "./steps/Headset.svelte";
  import Play from "./steps/Play.svelte";
  import Troubleshooting from "./steps/Troubleshooting.svelte";
  import UpdateBar from "./steps/UpdateBar.svelte";
  import type { ScrollViewer as ScrollViewerControl } from "#winui/microsoft/ui/xaml/controls/ScrollViewer";
  import type { ElementRef } from "winui-svelte";
  import type { WindowHandle } from "winui-svelte/components";
  import { Button, ScrollViewer, StackPanel, TextBlock } from "winui-svelte/components";

  // Everything inside the window: the steps in order, then Quit. Apart from App so the
  // accessibility audit (src/audit) can put the same page in a window of its own.

  interface Props {
    handle: WindowHandle | undefined;
    quit: () => void;
    root?: ElementRef<ScrollViewerControl>;
  }

  const { handle, quit, root }: Props = $props();
</script>

<ScrollViewer {@attach root?.attach}>
  <StackPanel class="page">
    <TextBlock class="heading">Play Wii games with Quest Touch controllers</TextBlock>
    <UpdateBar onInstalled={quit} />
    <Headset />
    <DolphinSetup />
    <Bridges />
    <Play {handle} />
    <Controls />
    <Troubleshooting />
    <TextBlock class="lead">Closing the window keeps the bridges running in the tray.</TextBlock>
    <Button automationId="quit" onclick={quit}>Quit (stops the bridges)</Button>
  </StackPanel>
</ScrollViewer>

<style>
  .page {
    gap: 16px;
    padding: 24px;
  }

  .heading {
    font-size: 24px;
    font-weight: 600;
  }

  .lead {
    opacity: 0.8;
  }
</style>
