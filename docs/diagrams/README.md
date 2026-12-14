# Diagrams

## Client diagrams

| Diagram | Editable source | SVG |
|---|---|---|
| Clean Architecture layers | [`client-layers.d2`](./client-layers.d2) | [`client-layers.svg`](./client-layers.svg) |
| Engine extensibility | [`client-extensibility.d2`](./client-extensibility.d2) | [`client-extensibility.svg`](./client-extensibility.svg) |
| Generic engine classes | [`client-classes-engine.d2`](./client-classes-engine.d2) | [`client-classes-engine.svg`](./client-classes-engine.svg) |
| Variant classes | [`client-classes-variants.d2`](./client-classes-variants.d2) | [`client-classes-variants.svg`](./client-classes-variants.svg) |
| Application classes | [`client-classes-application.d2`](./client-classes-application.d2) | [`client-classes-application.svg`](./client-classes-application.svg) |
| Adapter classes | [`client-classes-adapters.d2`](./client-classes-adapters.d2) | [`client-classes-adapters.svg`](./client-classes-adapters.svg) |

The diagrams are written in [D2](https://d2lang.com) with UML notation and
embedded in the [client README](../../README.md). Regenerate an SVG from this
directory after changing its source:

```sh
d2 --layout=elk --pad=40 <file>.d2 <file>.svg
```

The diagrams are drawn by hand, so update them in the same pull request as
the classes they show. The earlier Mermaid sources (`client-layers.mmd`,
`client-extensibility.mmd`) are kept for reference only; the SVGs come from
the D2 sources.

The written [RNF-12](../requirements.md) asks for editable sources: the
`.d2` files are those sources. The backend diagrams live in the backend
repository.
