import assert from "node:assert/strict";

// Inspect the single VP8 track produced by the Motion Lab generator.
// Both the earlier MediaRecorder files and the new fixed-step clips use
// millisecond timestamps. Accept BlockGroup/Block and SimpleBlock layouts.
export function checkTiming(buffer, name) {
  function numberAt(offset, tag = false) {
    const length = Math.clz32(buffer[offset]) - 23;
    assert(length >= 1 && length <= 8 && offset + length <= buffer.length, name);
    let value = tag ? buffer[offset] : buffer[offset] & (255 >> length);
    for (let i = 1; i < length; i++) value = value * 256 + buffer[offset + i];
    return [value, length];
  }
  let offset = 0, cluster = 0, frames = 0, previous = 0, gap = 0;
  while (offset < buffer.length) {
    const [id, header] = numberAt(offset, true);
    offset += header;
    const [size, width] = numberAt(offset);
    offset += width;
    // Enter Segment, Cluster and BlockGroup containers, skip unrelated elements.
    if ([0x18538067, 0x1f43b675, 0xa0].includes(id)) continue;
    assert(offset + size <= buffer.length, name + " truncated element");
    if (id === 0xe7) cluster = buffer.readUIntBE(offset, size);
    if ((id === 0xa1 || id === 0xa3) && buffer[offset] === 129) {
      const time = cluster + buffer.readInt16BE(offset + 1);
      assert(time >= previous, name + " non-monotonic playback");
      gap = Math.max(gap, time - previous);
      previous = time;
      frames++;
    }
    offset += size;
  }
  assert(gap <= 200, name + " frame gap " + gap + " ms");
  assert(frames >= 190 && previous >= 9700 && previous <= 10100, name + " incomplete clip");
  return { frames, gap };
}
