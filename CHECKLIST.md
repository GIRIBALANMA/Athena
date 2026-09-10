# CHECKLIST — Remaining Gaps

## Gap 1: Swap jsdom capture for real CDP

- [ ] Launch a real Chrome instance with remote debugging enabled
      (`chrome --remote-debugging-port=9222` or via Playwright/Puppeteer's
      CDP session)
- [ ] Connect a CDP client (`chrome-remote-interface`, Playwright's
      `page.context().newCDPSession()`, or Puppeteer's `page.target().createCDPSession()`)
- [ ] Enable required domains: `DOM`, `Accessibility`, `Page`
- [ ] Call `Accessibility.getFullAXTree()` → replaces the DOM-walk in
      `capture.js`'s `captureMap()` for role/label/attributes
- [ ] For each AX node, resolve its backend `DOM` node and call
      `DOM.getBoxModel({ backendNodeId })` → replaces the placeholder
      `box: { x, y, w, h }` values in `capture.js`
- [ ] Map CDP's AX node fields (`role.value`, `name.value`, `ignored`,
      `disabled`) onto the existing `UIElement` shape so `hash.js`,
      `store.js`, `watcher.js`, `planner.js`, `graph.js`, `recorder.js` all
      keep working unchanged
- [ ] Replace `MutationObserver` (currently simulated in-process in
      `watcher.js`) with `DOM.setChildNodes` / `DOM.childNodeInserted` /
      `DOM.childNodeRemoved` CDP events for live incremental patching
- [ ] Replace `node.click()` in `planner.js`'s `execute()` with
      `Input.dispatchMouseEvent` (mousePressed + mouseReleased) at the
      element's real box coordinates
- [ ] Re-run `demo.js`, `demo-graph.js`, `demo-persistent.js`,
      `demo-recorder.js` against a real page to confirm behavior holds with
      real coordinates and real mutations
- [ ] Handle iframes and shadow DOM explicitly — CDP requires walking into
      each frame's execution context / shadow root separately, they don't
      appear in the top-level AX tree automatically

## Gap 2: Swap mocked vision classifier for a real vision model

- [ ] Pick a vision-capable model/API (e.g. a multimodal LLM endpoint)
- [ ] In `vision.js`, replace the `mockVisionClassifier` call site with:
  - [ ] Screenshot capture scoped to the surface's box only
        (`Page.captureScreenshot` with `clip` set to the canvas's
        real box model from Gap 1 — not a full-page screenshot)
  - [ ] Send the cropped image + `intent.labelContains` (or a fuller intent
        description) to the vision model
  - [ ] Parse the model's response into `{ label, x, y, w, h }` relative to
        the crop, matching what `resolveViaVision()` already expects
- [ ] Decide a confidence threshold — reject/retry low-confidence matches
      instead of returning a bad coordinate
- [ ] Cache vision results the same way `store.js` caches DOM maps (keyed by
      surface `domPath` + a hash of the crop, e.g. a pixel hash) so a static
      canvas isn't re-classified on every step
- [ ] Add a re-classification trigger for canvases that visibly change
      (e.g. compare crop hash between steps; only call the model again if
      it differs)
- [ ] Re-run `demo-vision.js` against a real canvas-based page (game,
      chart, drawing tool) to confirm the merged element still resolves
      and executes correctly through `planner.js`
- [ ] Decide fallback behavior if the vision model finds nothing —
      currently `resolveViaVision()` returns `null` and the caller must
      handle that (e.g. report "element not found" rather than guessing)
