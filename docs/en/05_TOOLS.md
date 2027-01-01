# 05. Tools

## Programs
| Tool | For | Who |
|---|---|---|
| Git and GitHub | Shared repo, pull requests, CI | A, B, H |
| Node 24, npm | Run everything. Support for Node 22 ends on 2027-04-30 | A, B |
| Vite, TypeScript, three.js | The game | A |
| Vitest | Tests | A, B |
| `proj4`, `geotiff` | Convert coordinates, read LiDAR files | A |
| glTF Transform | Compress models | A |
| Blender (free) | Landmarks | H, A |
| No physics library | Walking and driving use `heightAt` and the building outlines. Look at this again only if the car in B2.1 feels wrong | A |

Add a library only when the task needs it. Ask first.

## Agents in `.claude/agents/`
| Agent | Model | Can edit | Use |
|---|---|---|---|
| `Explore` | Haiku | No | Search. Replaces the built-in agent with a cheaper one |
| `builder` | Sonnet | Given files only | One small piece |
| `tester` | Haiku | No | Run checks, report failures |
| `reviewer` | Opus | No | Contract and gate pull requests |

Example of a good order:

> Use two builder agents in parallel. Builder 1: minimap, only `src/ui/minimap.ts` and `tests/play/minimap.test.ts`. Builder 2: performance meter, only `src/ui/perf.ts` and `tests/play/perf.test.ts`. Each runs its own test file and answers in 15 lines.

## Claude Code commands
| Command | For |
|---|---|
| `/usage` | Limits and what is using them |
| `/context` | What fills the context |
| `/clear` | Start the next task clean |
| `/compact` | Summarise a long session |
| `/model`, `/effort` | Change model or depth of thinking |
| `/rewind` | Go back to an earlier point |
| `/mcp` | Turn off connectors you do not use |

## Local or cloud
| Use | When |
|---|---|
| **Local Claude Code** | Default. Cheapest, `.claude/settings.json` applies, sees `data/raw/` and your browser |
| **Cloud Project thread** | You are away from the computer, or the task needs no local files. One thread at a time |

A Project uses more of your plan than a single session, because the coordinator and every thread use tokens.
