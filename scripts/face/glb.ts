// Minimal GLB reader for the face pipeline (P1.FACE.03). three's GLTFLoader needs browser image
// APIs to load the texture, so the sampler reads the binary glTF itself: one triangle mesh with
// POSITION, TEXCOORD_0 and indices, as scripts/face/prepare.py exports it. Anything else (several
// textures, node transforms, sparse or normalized accessors) is refused with a clear error rather
// than guessed at.

const GLB_MAGIC = 0x46546c67; // "glTF"
const CHUNK_JSON = 0x4e4f534a;
const CHUNK_BIN = 0x004e4942;
const MODE_TRIANGLES = 4;

const COMPONENTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 } as const;
const COMPONENT_BYTES: Record<number, number> = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 };

interface Accessor {
  bufferView?: number;
  byteOffset?: number;
  componentType: number;
  count: number;
  type: keyof typeof COMPONENTS;
  normalized?: boolean;
  sparse?: unknown;
}
interface BufferView {
  byteOffset?: number;
  byteLength: number;
  byteStride?: number;
}
interface Primitive {
  attributes: Record<string, number | undefined>;
  indices?: number;
  mode?: number;
}
interface Node {
  mesh?: number;
  matrix?: number[];
  translation?: number[];
  rotation?: number[];
  scale?: number[];
}
interface GltfJson {
  accessors?: Accessor[];
  bufferViews?: BufferView[];
  meshes?: { primitives: Primitive[] }[];
  nodes?: Node[];
}

export interface GlbMesh {
  positions: Float32Array;
  uvs: Float32Array;
  indices: Uint32Array;
}

function isIdentity(node: Node): boolean {
  const close = (a: number[] | undefined, b: number[]) =>
    a === undefined || a.every((v, i) => Math.abs(v - (b[i] ?? 0)) < 1e-6);
  const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  return (
    close(node.matrix, identity) &&
    close(node.translation, [0, 0, 0]) &&
    close(node.rotation, [0, 0, 0, 1]) &&
    close(node.scale, [1, 1, 1])
  );
}

function chunks(bytes: Uint8Array): { json: GltfJson; bin: DataView } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.byteLength < 20 || view.getUint32(0, true) !== GLB_MAGIC) {
    throw new Error('GLB: not a binary glTF file.');
  }
  if (view.getUint32(4, true) !== 2) throw new Error('GLB: only glTF 2.0 is supported.');

  let json: GltfJson | undefined;
  let bin: DataView | undefined;
  let offset = 12;
  while (offset + 8 <= bytes.byteLength) {
    const length = view.getUint32(offset, true);
    const type = view.getUint32(offset + 4, true);
    const start = offset + 8;
    if (start + length > bytes.byteLength) throw new Error('GLB: truncated chunk.');
    if (type === CHUNK_JSON) {
      json = JSON.parse(
        new TextDecoder().decode(bytes.subarray(start, start + length)),
      ) as GltfJson;
    } else if (type === CHUNK_BIN) {
      bin = new DataView(bytes.buffer, bytes.byteOffset + start, length);
    }
    offset = start + length;
  }
  if (!json || !bin) throw new Error('GLB: missing JSON or BIN chunk.');
  return { json, bin };
}

function readAccessor(json: GltfJson, bin: DataView, index: number): number[] {
  const accessor = json.accessors?.[index];
  if (!accessor) throw new Error(`GLB: accessor ${index} not found.`);
  if (accessor.sparse || accessor.normalized) {
    throw new Error('GLB: sparse or normalized accessors are not supported.');
  }
  const view =
    accessor.bufferView === undefined ? undefined : json.bufferViews?.[accessor.bufferView];
  const size = COMPONENT_BYTES[accessor.componentType];
  const components = COMPONENTS[accessor.type];
  if (!view || !size) throw new Error(`GLB: accessor ${index} has no supported buffer data.`);

  const stride = view.byteStride ?? size * components;
  const base = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  if (base + stride * (accessor.count - 1) + size * components > bin.byteLength) {
    throw new Error(`GLB: accessor ${index} reads past the end of the buffer.`);
  }
  const out = new Array<number>(accessor.count * components);
  for (let i = 0; i < accessor.count; i += 1) {
    for (let c = 0; c < components; c += 1) {
      const at = base + i * stride + c * size;
      let v: number;
      switch (accessor.componentType) {
        case 5121:
          v = bin.getUint8(at);
          break;
        case 5123:
          v = bin.getUint16(at, true);
          break;
        case 5125:
          v = bin.getUint32(at, true);
          break;
        default:
          v = bin.getFloat32(at, true);
      }
      out[i * components + c] = v;
    }
  }
  return out;
}

/** Reads every triangle primitive of the file into one mesh. */
export function readGlbMesh(bytes: Uint8Array): GlbMesh {
  const { json, bin } = chunks(bytes);
  for (const node of json.nodes ?? []) {
    if (node.mesh !== undefined && !isIdentity(node)) {
      throw new Error(
        'GLB: mesh nodes must not carry a transform (export with transforms applied).',
      );
    }
  }

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (const mesh of json.meshes ?? []) {
    for (const primitive of mesh.primitives) {
      if ((primitive.mode ?? MODE_TRIANGLES) !== MODE_TRIANGLES) {
        throw new Error('GLB: only triangle primitives are supported.');
      }
      const position = primitive.attributes.POSITION;
      const uv = primitive.attributes.TEXCOORD_0;
      if (position === undefined || uv === undefined) {
        throw new Error('GLB: every primitive needs POSITION and TEXCOORD_0.');
      }
      const first = positions.length / 3;
      const p = readAccessor(json, bin, position);
      const t = readAccessor(json, bin, uv);
      if (t.length / 2 !== p.length / 3) throw new Error('GLB: POSITION and UV counts differ.');
      const local =
        primitive.indices === undefined
          ? Array.from({ length: p.length / 3 }, (_, i) => i)
          : readAccessor(json, bin, primitive.indices);
      if (local.length % 3 !== 0) throw new Error('GLB: index count is not a multiple of 3.');
      // Element by element: spreading ~500k values into push() overflows the call stack.
      for (const v of p) positions.push(v);
      for (const v of t) uvs.push(v);
      for (const i of local) indices.push(first + i);
    }
  }
  if (indices.length === 0) throw new Error('GLB: no triangles found.');
  return {
    positions: Float32Array.from(positions),
    uvs: Float32Array.from(uvs),
    indices: Uint32Array.from(indices),
  };
}
