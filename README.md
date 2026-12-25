# Return Path Lens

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

## Verification and scope

Run `node --test` with Node 20+. Cases include a known slot lower bound, subcell gaps, a resolution-dependent bridge, overlapping areas, corner contact, a synthetic KiCad excerpt and invalid input.

Both searches can miss a narrow bridge. Contour bridges, floating-point tolerance, overlapping edges and stale fills need manual checking. A missing route does not establish electrical disconnection. The result is an endpoint geometry estimate, not a prediction of current density, impedance, EMI or signal integrity. No field solver or production board validation is included. Future extensions could track a selected net across segments, support via stitching and compare simplified geometry against field-solver data.
