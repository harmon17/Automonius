# AutoTest Report UI Build Tooling

This directory holds the offline Tailwind CSS build configuration and asset bundler for `Resources/Configuration/ReportTemplate/media-ui-v1/`.

The generated HTML reports (`summary.html`, `detailed.html`, `console.html`) remain 100% static and Node-free at runtime and open cleanly from `file://` with zero network requests.

## Commands

```bash
cd tools/report-ui
npm install
npm run build        # copies local woff2 fonts, builds SVG sprite, compiles report-ui.css
npm run build:css    # compiles Tailwind CSS into ../../Resources/Configuration/ReportTemplate/media-ui-v1/css/report-ui.css
```
