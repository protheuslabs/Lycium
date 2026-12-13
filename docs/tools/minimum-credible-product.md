# Minimum Credible Product Standard

When developing a new Lycium application, distinguish between **incomplete polish** and **incomplete fundamental functionality**.

An application does not need to achieve competitive parity in its initial implementation. However, it must meaningfully fulfill the expectations established by its name and intended product category.

## Core Rule

Before implementation, inspect relevant established software and identify the essential workflows that define that category of application. Implement those fundamental workflows before considering the initial prototype sufficiently developed:

- **Code Editor / Sandbox**: Must provide a credible multi-file code editing, execution, and console experience.
- **Website Studio**: Must enable flexible nested website creation, visual + code editing, and standalone export — not merely configuration of predetermined sections.
- **Spreadsheet Studio**: Must support actual formulas (`=SUM()`, `=AVG()`, arithmetic) and cell references across sheets.
- **Vector Studio**: Must support actual vector shape manipulation, layers/inspector, and SVG export.
- **Database Studio**: Must support genuine SQL queries, schema inspection, and results grids.

Do not substitute static demonstrations, generic forms, predefined templates, or decorative interfaces for the functionality that defines a product category.

## Scope & Publication

- Record application-specific minimum credible product requirements in the existing metadata and quality assessment framework.
- If an application falls below this threshold, retain it as an internal prototype or accurately narrow its name and advertised scope.
- Once the fundamental product experience is established, subsequent autonomous improvement passes can progressively address feature completeness, visual polish, reliability, accessibility, performance, and competitive differentiation.
