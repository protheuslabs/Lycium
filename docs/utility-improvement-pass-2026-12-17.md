# Utility improvement pass

One focused change per utility.

| Utility | Improvement |
| --- | --- |
| CSV / JSON | Round-trip quoted fields, embedded newlines and quotes; validate row widths and headers. |
| Markdown Table | Transpose table data, resetting alignment for the new columns. |
| Text Diff | Copy the original into the modified pane. |
| Color Contrast | Edit the text used in the live preview. |
| Cron Builder | Copy individual upcoming runs as ISO timestamps. |
| JSON Schema | Minify schema and data independently. |
| Barcode Generator | Adjust the quiet zone in previews and exports. |
| Batch Renamer | Set and validate the starting sequence number. |
| File Checksum | Copy a SHA-256 checksum line for compatible command-line tools. |
| Decision Matrix | Set all criterion weights equally. |
| Dice Simulator | Copy the latest roll calculation. |
| Expense Splitter | Reverse the displayed ledger order. |
| Random Picker | Remove the selected entry and use Fisher–Yates for group shuffling. |
| Priority Matrix | Show open task counts by quadrant. |
| Password Generator | Clear a generated batch from the display. |
| Timezone Overlap | Jump to today's UTC date. |
| Writing Clarity | Estimate reading time at 200 words per minute. |
| SVG Optimizer | Use optimized output as the next input. |
| Text Tools | Reverse line order. |
| Regex Tester | Copy numbered and named capture groups as JSON. |

The CSV, rename and text-transform changes have deterministic regression tests.
