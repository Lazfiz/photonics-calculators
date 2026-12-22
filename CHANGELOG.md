# Changelog

Changes that alter a number or a statement on the site. Code-only changes are in the git history.

## Unreleased

### Added
- **Lattice** (photonic crystals): a card on the home page links to the Lattice simulator, and its MCP server is served
  at `/lattice/mcp` (thirteen tools: band structures, gap maps, cavity and waveguide modes, isofrequency contours, slab
  transmission, the low-contrast spatial filter, validation cases, `report_problem`). Its problem reports reach the same
  inbox as the site's, marked "Lattice MCP".
- **Continuum** (supercontinuum generation): the simulator's MCP server is served at `/continuum/mcp` (eleven tools:
  fibres and presets, scale analysis, single runs, coherence ensembles, sweeps, validation cases, `report_problem`),
  and its home-page card says so. Its problem reports are marked "Continuum MCP".

### Changed
- **Lattice's MCP server** (`/lattice/mcp`): rebuilt from lattice-sim `d7d1075`. New tool `defect_modes` (a changed rod or
  row in a photonic crystal, TM). `bands` and `gap_map` now test each gap over the whole Brillouin zone, not only on the
  path between its corners, so a gap that closes off the path is no longer listed as complete. TE bands converge faster
  with the plane-wave order, so their last digits change. `slab_transmission` takes TE.
- **Adaptive optics** (`/imaging/adaptive-optics`): the fitting-error coefficient for piston + tip-tilt mirror segments
  is now κ = 0.18 (was 0.134). 0.134 was Noll's Δ₃ for a circular segment; the other two coefficients (continuous 0.28,
  piston-only 1.26) are for square cells, and 0.18 is the square-segment value printed beside them (C. Max, UCSC AY289
  lecture 8, 2016, slide 46). Its fitting variance rises by 34 % (Fable review 2026-11-20, W1). Below ≈ 1.19 segments
  across it is now capped at Noll's Δ₃ (D/r₀)^(5/3), what one piston + tip-tilt segment leaves.
- **Laser safety, pulse trains** (`/laser-safety/pulsed-mpe`, `/laser-safety/ultrafast-laser-safety` and the other
  pulse-train pages): T_i switches from 5 µs to 13 µs at 1050 nm, the same edge as the single-pulse limits (ICNIRP 2013
  Table 4 prints 1,051 nm, Table 5 1,050 nm). Only 1050 ≤ λ < 1051 nm changes (M1).
- **Scintillation** (`/free-space-comms/scintillation`): one sentence says that the weak / moderate-to-strong label
  follows Andrews & Phillips' σ_R² < 1 convention (M4).
