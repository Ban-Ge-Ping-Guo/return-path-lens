# Return Path Lens

After downloading and extracting the repository, open the [new workspace](studio/index.html) in your browser. Switch to the disconnected example and check whether a return path exists. The [original interface](index.html) and [architecture diagram](studio/architecture.html) also open locally.

[中文说明](README.zh-CN.md)

![return-path-lens in the browser](docs/preview.jpg)

Check what lies under a signal trace before moving it across a split plane. This offline geometry viewer highlights uncovered projection intervals and compares two grid searches for a path in the selected copper. Useful for PCB review, lab discussions and teaching the limits of raster approximations.

## First inspection

Open **index.html** directly in a modern browser. No service, build or library is required. Controls are in Chinese.

- The slot example projects a 20 mm signal across a 2 mm gap. The dashed line is a path between the first and final projected points. Its length depends on grid resolution. **贯穿槽** cuts the entire plane, **整面铜** restores it, and **窄桥** shows the default grids disagreeing.
- Drag the yellow endpoints. Use **插入中点** to add a bend, or set precise coordinates with **更新位置**. Toggle coarse results in blue. The small grid texture is decorative. Numerical spacings appear under the view.
- **打开 PCB / JSON** accepts local files up to 8 MiB. Refill zones before saving a KiCad board. Choose the correct reference layer/net and one straight segment, then press **分析所选组合**. Inspect the selected geometry before interpreting a result.
- **保存分析** writes geometry and both results as JSON. On reopening, results are recomputed. **导出 SVG** captures the current geometry. Keep a saved copy before switching datasets.

## Geometry and architecture

[example.json](example.json) defines `planes` as a union of polygons and `holes` as polygons removed from that union. `signal` is an ordered polyline. Coordinates are [x,y] in mm, right/down positive. Use simple polygons. Keep the total at 450 points or fewer, including up to 80 signal vertices. The in-page editor accepts the same shape.

- **pcb.js** reads a bounded KiCad S-expression subset. **model.js** groups saved `filled_polygon` point lists by copper layer and net. It ignores raw zone outlines, arcs, pad/via copper, other traces and other layers. The selected straight segment is the starting polyline. Verify that the saved fill represents the expected copper. For large layouts, prepare a local region as JSON instead.
- **model.js** splits each projected segment at polygon crossings and classifies the open intervals using even-odd membership. It checks the straight connection first. Otherwise an eight-neighbour A* search uses Euclidean distances, checking full edges against boundaries rather than sampling just their endpoints. The endpoints connect to visible centres within two grid spacings. A short line-of-sight pass removes redundant bends. Boundary-only connections are rejected conservatively.
- **app.js** owns SVG and interactions. **ui.js** handles local files. A connectivity disagreement or a length difference above 5% of the larger value prompts a review.

## KiCad import checks

The copper selector puts groups eligible for analysis first. Select a group to see its point count or rejection reason. The full list shows original and reduced counts when they differ. A straight signal consumes two of the 450 points, leaving 448 for the whole layer/net group. The importer drops duplicate consecutive points, repeated closing points and interior points of strictly monotonic axis-aligned runs. It preserves reversals, diagonal detail and separate contours. A group containing an unsupported vertex is unavailable, even if the total is small.

The optional checkbox lists straight segments on a different layer and net with both endpoints inside the selected fill. A gap may still lie between the endpoints. Confirm the actual reference net and layer yourself. This filter is a convenience, not a stack-up inference. Changing a selection takes effect with **分析所选组合**. If every group is unavailable, the previous canvas remains visible with a warning. Prepare a verified local JSON region before continuing.

The parser accepts one narrow form of malformed teardrop metadata. It infers an opening delimiter only for a numeric `filter_ratio` immediately following `curved_edges` inside `teardrops`, and reports the count. It does not rewrite the PCB. Other mismatched parentheses are rejected.

Read-only checks used demo files supplied with KiCad 9.0.9 and 10.0.3. The UI size limit excluded one and two files respectively. Fill and segment lists were extracted from 16/19 and 15/17 remaining files. Only 5/19 and 5/17 had at least one group eligible for analysis. The sets overlap. A readable file does not guarantee an appropriate reference layer or a usable route.

## Verification and scope

Run `node --test` with Node 20+. Cases include a known slot lower bound, subcell gaps, a resolution-dependent bridge, overlapping areas, corner contact, a synthetic KiCad excerpt and invalid input.

Both searches can miss a narrow bridge. Contour bridges, floating-point tolerance, overlapping edges and stale fills need manual checking. A missing route does not establish electrical disconnection. The result is an endpoint geometry estimate, not a prediction of current density, impedance, EMI or signal integrity. No field solver or production board validation is included. Future extensions could track a selected net across segments, support via stitching and compare simplified geometry against field-solver data.
