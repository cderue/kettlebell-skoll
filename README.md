# demo-workspace-cliwrap

> Monorepo managed by **sculpt** — the Angular & NativeScript Workspace CLI.

## Structure

```
demo-workspace-cliwrap/
├── apps/          # Applications (Angular Web, NativeScript Mobile)
├── libs/          # Shared libraries (feature, ui, data, shared)
├── tools/         # Workspace tooling & scripts
├── sculpt.json   # Workspace configuration
└── tsconfig.base.json
```

## Layer Taxonomy

| Layer      | Tag            | Can depend on               |
|------------|----------------|-----------------------------|
| `app`      | `scope:app`    | feature, shared, ui, data   |
| `feature`  | `scope:feature`| shared, ui, data            |
| `data`     | `scope:data`   | shared                      |
| `ui`       | `scope:ui`     | shared                      |
| `shared`   | `scope:shared` | *(none)*                    |

## Commands

```bash
sculpt new <name>                        # Create a workspace
sculpt generate app <name>              # Generate an app
sculpt generate lib <name> --layer=ui   # Generate a library
sculpt generate component <name>        # Generate a component
sculpt generate service <name>          # Generate a service
sculpt generate page <name>             # Generate a NativeScript page
sculpt graph                            # Visualize dependency graph
sculpt lint                             # Check boundary violations
sculpt list                             # List all projects
```
