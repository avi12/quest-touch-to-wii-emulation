<script lang="ts">
  import Page from "../Page.svelte";
  import type { ScrollViewer as ScrollViewerControl } from "#winui/microsoft/ui/xaml/controls/ScrollViewer";
  import { elementRef } from "winui-svelte";
  import { onMount } from "svelte";
  import { auditAccessibility } from "winui-svelte/accessibility/audit";
  import { Window } from "winui-svelte/components";
  import { exitApplication } from "winui-svelte/window";

  // Development and test only (window.ts loads it when GUIDE_AUDIT is set; no built entry
  // reaches it): the real page in an off-screen window, audited once it has laid out. Prints the
  // findings as one JSON line on stdout, then quits.

  const SETTLE_MS = 4000;
  const OFF_SCREEN_X = -8000;
  const root = elementRef<ScrollViewerControl>();

  onMount(() => {
    const timer = setTimeout(() => {
      const findings = root.current ? auditAccessibility(root.current) : [];
      process.stdout.write(`${JSON.stringify({ findings })}\n`);
      exitApplication();
    }, SETTLE_MS);
    return () => clearTimeout(timer);
  });
</script>

<Window height={920} onclosed={exitApplication} placement={{ x: OFF_SCREEN_X, y: 0 }} title="Audit" width={600}>
  <Page handle={undefined} quit={exitApplication} {root} />
</Window>
