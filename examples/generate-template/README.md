# Generate Template Example

Generates a cardboard visor `TemplateDocument` from the sample phone fixture and renders it to an SVG preview using `renderTemplateSvg`.

## Usage

Print SVG to stdout (A4 by default):

```bash
pnpm dlx tsx examples/generate-template/index.ts
```

Write an SVG file for previewing in a browser (supports `A4` or `LETTER`):

```bash
pnpm dlx tsx examples/generate-template/index.ts --page-size LETTER --out /tmp/template-preview.svg
```
