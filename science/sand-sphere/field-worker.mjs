// Works out the sound away from the page's main thread, so sliders and sand stay smooth.
import { forceGrid, soundSlice } from './cavity.mjs';
self.onmessage = ({ data }) => {
  const { id, spec, size, slice } = data, grid = forceGrid(spec, size), cut = slice ? soundSlice(spec) : null;
  self.postMessage({ id, grid, slice: cut }, cut ? [grid.force.buffer, cut.values.buffer] : [grid.force.buffer]);
};
