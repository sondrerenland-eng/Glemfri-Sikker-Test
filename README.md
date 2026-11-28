# Glemfri Learning Lab — secure educational software pilot

Glemfri is an independent Norwegian educational technology initiative. This pilot explores how interactive learning, written responses, clinical case workflows, synthetic ECG signals and adaptive repetition can be combined with server-side content delivery. The aim is to support students, educators and healthcare professionals, with longer-term international ambitions.

## What is included

- A responsive Norwegian-language web interface.
- A server-side quiz, written-answer and case-session engine.
- Synthetic ECG signal generation and PNG rendering.
- Spaced repetition, progress tracking and access-control examples.
- Database schemas and a smoke test for ECG image generation.

The original question bank, exam content, answer keys and patient case datasets are **not included**. The source is a development pilot, not a clinical decision-support tool, and is not clinically validated. It requires independently supplied learning content and a new backend. No live Glemfri services are bundled or authorized for use.

## Development

See [setup instructions](secure-test/README.md). Run the existing ECG smoke test with Node.js 22+ from the repository root:

```sh
node secure-test/scripts/test_ecg_png.mjs
```

This branch is a staging snapshot for publication review. Licensing and full security/functional verification remain pending. Do not deploy it against an existing Glemfri database.
