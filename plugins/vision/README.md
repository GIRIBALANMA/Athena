# Athena Pluggable Vision System

Athena's core philosophy is **Deterministic DOM/AX First**. For 99% of web applications, Athena operates with **Zero GPU requirements, 0 tokens, and ~1ms latency** by navigating the precomputed Accessibility and DOM tree.

Vision models are treated as an **independent, pluggable extension** ("plugged in when available"). This ensures Athena runs out of the box on **literally any system** (laptops without GPUs, CI/CD runners, Raspberry Pis, cloud containers).

---

## Architecture: Core vs. Vision Plugin

```
┌────────────────────────────────────────────────────────────────┐
│                       Athena Core Engine                       │
│    (Zero GPU • Pure DOM/AX Tree • State Graph • Deterministic) │
└────────────────────────────────────────────────────────────────┘
                               ▲
                               │ Optional Plug
                               ▼
┌────────────────────────────────────────────────────────────────┐
│                    Athena Pluggable Vision                     │
├─────────────────┬──────────────────┬───────────────────────────┤
│ Null Provider   │ Ollama Provider  │ Gemini Provider           │
│ (Default / 0MB) │ (Local RTX/GPU)  │ (Cloud API / Zero GPU)    │
└─────────────────┴──────────────────┴───────────────────────────┘
```

---

## Vision Providers

### 1. `NullVisionProvider` (Default)
- **Requirements**: None. 0 MB VRAM, 0 tokens, 0 network.
- **Behavior**: Used by default when no vision backend is configured. Safely returns `null` if a canvas/WebGL surface is queried, with clear diagnostic hints.
- **Activation**: Default, or `ATHENA_VISION_PROVIDER=none`.

### 2. `OllamaVisionProvider` (Local GPU)
- **Requirements**: Local Ollama daemon running with a Vision Language Model (e.g. `qwen3-vl:2b`).
- **Behavior**: 100% offline, privacy-first, executes on local GPU (e.g. RTX 2050/3060/4090 or Apple Silicon M-series).
- **Activation**:
  ```bash
  npm run model:download    # Pulls qwen3-vl:2b via Ollama
  export ATHENA_VISION_PROVIDER=ollama
  ```

### 3. `GeminiVisionProvider` (Cloud Multimodal API)
- **Requirements**: Google Gemini API key. Zero local GPU required.
- **Behavior**: Calls Google's Gemini multimodal models (e.g. `gemini-2.5-flash`) to detect and ground elements inside opaque canvas regions.
- **Activation**:
  ```bash
  export GEMINI_API_KEY="your-api-key"
  export ATHENA_VISION_PROVIDER=gemini
  ```

### 4. `CustomVisionProvider`
- **Requirements**: User-provided async classifier function.
- **Usage**:
  ```javascript
  const { CustomVisionProvider } = require('athena/plugins/vision');
  const provider = new CustomVisionProvider(async (crop, intent) => {
    // Custom bounding box inference
    return { label: 'Submit', x: 100, y: 50, w: 80, h: 30 };
  });
  ```

---

## Programmatic Usage

```javascript
const { createVisionPlugin, resolveViaVision, findOpaqueSurfaces } = require('athena/plugins/vision');

// Auto-detects local Ollama or Cloud Gemini, falls back to NullVisionProvider:
const vision = await createVisionPlugin({ provider: 'auto' });

// Check provider status:
console.log(vision.getStatus());

// Resolve an element inside an opaque canvas:
const surfaces = findOpaqueSurfaces(document);
if (surfaces.length > 0) {
  const element = await resolveViaVision(surfaces[0], { labelContains: 'Play' }, vision);
}
```
