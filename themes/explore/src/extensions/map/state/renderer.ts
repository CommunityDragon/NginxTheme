// Draws a map: what is solid first, then what has holes, then what is laid over the rest, the farthest
// first. The card reads the vertices as the file has them, in the game's left-handed space, so the view
// mirrors them. A mesh is grey until its picture is there.
import {
  colorTexture,
  createShader,
  createVertices,
  dropMesh,
  imageTexture,
  type MeshBuffers,
  type Shader,
} from "../../../lib/scene/graphics.ts";
import { MIRROR, multiply } from "../../../lib/scene/matrix.ts";
import { nameHash } from "../../../lib/scene/name-hash.ts";
import type { View } from "../../../lib/scene/view.ts";
import { type Attendance, createCrowd } from "./crowd.ts";
import type { Group } from "./group.ts";
import type { MapGeometry, MapMesh, Use, VertexInput } from "./mapgeo.ts";
import { type MapMaterial, picturePath } from "./materials.ts";
import type { Bounds, Light } from "./settings.ts";
import { type IsSeen, sightOf } from "./sight.ts";
import { valueReader, vertexCount } from "./vertices.ts";

/** a mesh's flags: a decal lies on another mesh; the last one shows only with fewer effects on */
export const Flag = { decal: 1, distortion: 2, plain: 8 };
/** the bit of the best graphics setting */
const BEST_QUALITY = 16;
/** canvas pixels for a CSS pixel, at most: more costs time and shows little */
const MAX_DENSITY = 2;
const ANISOTROPY = 8;
/** how far past its edge a picture may go and still count as ending there */
const EDGE = 0.002;

/** how what is laid over the solid pieces mixes with them */
const LAID = new Set<MapMaterial["blend"]>(["alpha", "add", "multiply"]);

/** the shaders' inputs that are not among the shared ones by name */
const PLACES: Partial<Record<Use, number>> = { position: 0, normal: 1, uv: 2, lightUv: 6 };

const VERTEX = `
layout(location = 0) in vec3 position;
layout(location = 1) in vec3 normal;
layout(location = 2) in vec2 uv;
layout(location = 6) in vec2 lightUv;
uniform mat4 view;
uniform mat4 world;
uniform vec4 lightPlace;
uniform vec4 bounds;
out vec2 at;
out vec2 mapAt;
out vec2 lightAt;
out vec3 facing;
void main() {
  at = uv;
  lightAt = lightUv * lightPlace.xy + lightPlace.zw;
  facing = mat3(world) * normal;
  vec4 place = world * vec4(position, 1.0);
  // on a picture of the whole map, seen from above with the north up
  mapAt = (place.xz - bounds.xy) / (bounds.zw - bounds.xy);
  mapAt.y = 1.0 - mapAt.y;
  gl_Position = view * place;
}`;

const FRAGMENT = `
precision highp float;
uniform sampler2D picture;
uniform sampler2D lightMap;
uniform sampler2D grassMap;
uniform vec4 tint;
uniform vec3 overlay;
uniform float cut;
uniform float lightScale;
uniform vec3 sun;
uniform vec3 sunDirection;
uniform bool hasPicture;
uniform bool isSolid;
uniform bool isGrass;
in vec2 at;
in vec2 mapAt;
in vec2 lightAt;
in vec3 facing;
out vec4 color;
void main() {
  if (!hasPicture) {
    float shade = 0.24 + 0.16 * normalize(facing + vec3(0.0, 0.001, 0.0)).y;
    color = vec4(vec3(shade, shade, shade * 1.08), 1.0);
    return;
  }
  vec4 base = texture(picture, at);
  vec3 dark = 2.0 * base.rgb * overlay;
  vec3 bright = 1.0 - 2.0 * (1.0 - base.rgb) * (1.0 - overlay);
  base.rgb = mix(dark, bright, step(0.5, base.rgb));
  base *= tint;
  if (base.a < cut) discard;
  if (isGrass) base.rgb *= texture(grassMap, mapAt).rgb * 2.0;
  if (lightScale > 0.0) {
    vec4 light = texture(lightMap, lightAt);
    float slant = max(0.0, dot(normalize(facing), sunDirection));
    base.rgb *= light.rgb * lightScale + sun * slant * light.a;
  }
  color = vec4(base.rgb, isSolid ? 1.0 : base.a);
}`;

/** some triangles in one material, ready to draw */
export interface Piece {
  mesh: MapMesh;
  material: MapMaterial;
  /** the material's name */
  name: string;
  firstIndex: number;
  indexCount: number;
  /** the picture goes on past its edges here, across and up */
  repeats: [boolean, boolean];
}

/** what is drawn now */
export interface Scene {
  view: View;
  isShown(piece: Piece): boolean;
  light: Light;
  /** where the game is played, which the grass's colours are a picture of */
  bounds: Bounds;
  /** the path of that picture, undefined for a map without */
  grass: string | undefined;
  /** who stands on it, undefined to leave them all out */
  figures: Attendance | undefined;
  /** draws what plays on it, over all the rest; undefined to leave it out */
  effects: ((isSeen: IsSeen) => void) | undefined;
}

export type MapRenderer = NonNullable<ReturnType<typeof createMapRenderer>>;

/** the pieces of a map that this can draw */
export function piecesOf(geometry: MapGeometry, materials: Map<number, MapMaterial>): Piece[] {
  return geometry.meshes
    .filter(
      ({ flags, quality }) =>
        (flags & (Flag.distortion | Flag.plain)) === 0 && (quality & BEST_QUALITY) !== 0,
    )
    .flatMap((mesh) => {
      const goesOn = passesEdges(geometry, mesh);
      return mesh.draws.flatMap(({ material: name, firstIndex, indexCount }) => {
        const material = materials.get(nameHash(name));
        if (!material || indexCount === 0) {
          return [];
        }
        const repeats: Piece["repeats"] = [
          material.repeats[0] && goesOn[0],
          material.repeats[1] && goesOn[1],
        ];
        return [{ mesh, material, name, firstIndex, indexCount, repeats }];
      });
    });
}

/** whether a mesh's picture goes past its edges, across and up. One that ends there must not repeat: its
 *  last dots would mix with those of the other side, and a line would show between two tiles of ground */
function passesEdges(geometry: MapGeometry, mesh: MapMesh): [boolean, boolean] {
  const read = valueReader(geometry, mesh, "uv");
  const passes: [boolean, boolean] = [false, false];
  const count = read ? vertexCount(geometry, mesh) : 0;
  for (let vertex = 0; read && vertex < count && !(passes[0] && passes[1]); vertex += 1) {
    for (const part of [0, 1]) {
      const value = read(vertex, part);
      passes[part] ||= value < -EDGE || value > 1 + EDGE;
    }
  }
  return passes;
}

/** undefined where the browser has no WebGL 2 */
export function createMapRenderer(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true, stencil: true });
  if (!context) {
    return undefined;
  }
  const gl = context;
  const shader = createShader(gl, VERTEX, FRAGMENT);
  const white = colorTexture(gl, [255, 255, 255, 255]);
  const sharpen = gl.getExtension("EXT_texture_filter_anisotropic");
  const pictures = new Map<string, WebGLTexture>();
  const samplers = new Map<string, WebGLSampler>();
  /** pictures that are not there: what wears one is left out, as nobody knows how it looks */
  const missing = new Set<string>();

  const crowd = createCrowd(gl);
  let meshes = new Map<MapMesh, MeshBuffers>();
  let buffers: WebGLBuffer[] = [];
  let solid: Piece[] = [];
  let laid: Piece[] = [];

  /** puts a map on the card, in place of the one before */
  function setMap(geometry: MapGeometry, pieces: Piece[]) {
    clear();
    const upload = (target: number) => (bytes: Uint8Array) => {
      const buffer = gl.createBuffer();
      gl.bindBuffer(target, buffer);
      gl.bufferData(target, bytes, gl.STATIC_DRAW);
      buffers.push(buffer);
      return buffer;
    };
    gl.bindVertexArray(null);
    const vertices = geometry.vertexBuffers.map(upload(gl.ARRAY_BUFFER));
    const indices = geometry.indexBuffers.map(upload(gl.ELEMENT_ARRAY_BUFFER));

    for (const { mesh } of pieces) {
      if (!meshes.has(mesh)) {
        const collected = createVertices(gl);
        for (const input of mesh.inputs) {
          connect(gl, input, vertices[input.buffer]);
        }
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices[mesh.indices]);
        meshes.set(mesh, collected.done());
      }
    }
    // the same picture one after another: changing it takes the card longer than drawing
    solid = pieces
      .filter(({ material }) => material.blend === "solid")
      .sort((one, other) => orderOf(one).localeCompare(orderOf(other)));
    laid = pieces.filter(({ material }) => LAID.has(material.blend));
  }

  function clear() {
    for (const mesh of meshes.values()) {
      dropMesh(gl, mesh);
    }
    for (const buffer of buffers) {
      gl.deleteBuffer(buffer);
    }
    for (const texture of pictures.values()) {
      gl.deleteTexture(texture);
    }
    crowd.clear();
    meshes = new Map();
    buffers = [];
    pictures.clear();
    missing.clear();
  }

  function setPicture(path: string, image: ImageBitmap | undefined) {
    if (!image) {
      missing.add(path);
      return;
    }
    gl.activeTexture(gl.TEXTURE0);
    const before = pictures.get(path);
    pictures.set(path, imageTexture(gl, image));
    if (before) {
      gl.deleteTexture(before);
    }
  }

  /** how a picture goes on past its edges */
  function samplerOf([across, up]: Piece["repeats"]) {
    const key = `${across} ${up}`;
    let sampler = samplers.get(key);
    if (!sampler) {
      sampler = gl.createSampler();
      gl.samplerParameteri(sampler, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.samplerParameteri(sampler, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.samplerParameteri(sampler, gl.TEXTURE_WRAP_S, across ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.samplerParameteri(sampler, gl.TEXTURE_WRAP_T, up ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      if (sharpen) {
        gl.samplerParameterf(sampler, sharpen.TEXTURE_MAX_ANISOTROPY_EXT, ANISOTROPY);
      }
      samplers.set(key, sampler);
    }
    return sampler;
  }

  function bindGrass(picture: WebGLTexture | undefined) {
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, picture ?? white);
    gl.bindSampler(2, samplerOf([false, false]));
  }

  function draw({ view, isShown, light, bounds, grass, figures, effects }: Scene) {
    const matrix = multiply(view.viewProjection, MIRROR);
    const isSeen = sightOf(matrix);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    // mirrored triangles go round the other way
    gl.frontFace(gl.CW);

    gl.useProgram(shader.program);
    gl.uniform1i(shader.uniform("picture"), 0);
    gl.uniform1i(shader.uniform("lightMap"), 1);
    gl.uniform1i(shader.uniform("grassMap"), 2);
    gl.uniformMatrix4fv(shader.uniform("view"), false, matrix);
    gl.uniform3fv(shader.uniform("sun"), light.sun);
    gl.uniform3fv(shader.uniform("sunDirection"), light.direction);
    // for a mesh without normals: it lies flat
    gl.vertexAttrib3f(PLACES.normal ?? 1, 0, 1, 0);
    gl.uniform4fv(shader.uniform("bounds"), [...bounds.low, ...bounds.high]);
    const grassMap = grass === undefined ? undefined : pictures.get(grass);
    bindGrass(grassMap);

    const drawPiece = drawer(gl, shader, {
      buffersOf: (mesh) => meshes.get(mesh),
      picture: (path) => pictures.get(path),
      white,
      samplerOf,
      lightScale: light.scale,
      hasGrass: grassMap !== undefined,
    });
    const shown = (piece: Piece) => isShown(piece) && isSeen(piece.mesh);
    // a wall whose picture is missing stays grey, but leaves would be grey squares
    const isSquare = ({ material }: Piece) => material.cut > 0 && missing.has(material.picture);
    gl.disable(gl.BLEND);
    for (const piece of solid.filter((one) => shown(one) && !isSquare(one))) {
      drawPiece(piece);
    }

    if (figures) {
      // their pictures say themselves how they go on past their edges
      for (const unit of [0, 1, 2]) {
        gl.bindSampler(unit, null);
      }
      crowd.draw(view, isSeen, figures);
      gl.useProgram(shader.program);
      gl.depthFunc(gl.LEQUAL);
      gl.frontFace(gl.CW);
      bindGrass(grassMap);
    }

    // laid over what is there, so it hides nothing; without its picture it would be a grey sheet
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    const { eye } = view;
    const distances = new Map(laid.map((piece) => [piece, rankOf(piece, eye)]));
    const rank = (piece: Piece) => distances.get(piece) ?? 0;
    const over = laid.filter((piece) => shown(piece) && pictures.has(piece.material.picture));
    for (const piece of over.sort((one, other) => rank(other) - rank(one))) {
      setBlend(gl, piece.material.blend);
      drawPiece(piece);
    }
    gl.depthMask(true);
    gl.bindVertexArray(null);
    effects?.(isSeen);
  }

  return {
    context: gl,
    setMap,
    setPicture,
    addFigures: (group: Group) => crowd.add(group),
    /** whether any of the figures moves */
    isLively: () => crowd.isMoving(),
    draw,
    /** fits the canvas to its box; how wide it is for its height */
    resize() {
      const density = Math.min(MAX_DENSITY, devicePixelRatio || 1);
      const width = Math.max(1, Math.round(canvas.clientWidth * density));
      const height = Math.max(1, Math.round(canvas.clientHeight * density));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      return width / height;
    },
    dispose() {
      clear();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}

function setBlend(gl: WebGL2RenderingContext, blend: MapMaterial["blend"]) {
  if (blend === "multiply") {
    // where nothing is behind it there is nothing to darken
    gl.blendFuncSeparate(gl.DST_COLOR, gl.ZERO, gl.ZERO, gl.ONE);
  } else {
    const target = blend === "add" ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA;
    gl.blendFuncSeparate(gl.SRC_ALPHA, target, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
}

/** tells the card where a value of the vertices is */
function connect(
  gl: WebGL2RenderingContext,
  { use, format, offset, stride }: VertexInput,
  buffer: WebGLBuffer,
) {
  const place = PLACES[use];
  if (place === undefined) {
    return;
  }
  const size = format === "float3" ? 3 : 2;
  const type = format.startsWith("half") ? gl.HALF_FLOAT : gl.FLOAT;
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.enableVertexAttribArray(place);
  gl.vertexAttribPointer(place, size, type, false, stride, offset);
}

/** what drawing a piece needs of the renderer */
interface Supplies {
  buffersOf(mesh: MapMesh): MeshBuffers | undefined;
  picture(path: string): WebGLTexture | undefined;
  white: WebGLTexture;
  samplerOf(repeats: Piece["repeats"]): WebGLSampler;
  lightScale: number;
  hasGrass: boolean;
}

const NOT_LIT = [1, 1, 0, 0];

function drawer(gl: WebGL2RenderingContext, shader: Shader, supplies: Supplies) {
  return ({ mesh, material, firstIndex, indexCount, repeats }: Piece) => {
    const picture = supplies.picture(material.picture);
    const light = mesh.light && material.isLit ? mesh.light : undefined;
    const lightMap = light && supplies.picture(picturePath(light.file));
    gl.bindVertexArray(supplies.buffersOf(mesh)?.vertices ?? null);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, lightMap ?? supplies.white);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, picture ?? supplies.white);
    gl.bindSampler(0, supplies.samplerOf(repeats));
    gl.bindSampler(1, supplies.samplerOf([false, false]));

    gl.uniformMatrix4fv(shader.uniform("world"), false, mesh.world);
    gl.uniform4fv(shader.uniform("tint"), material.tint);
    gl.uniform3fv(shader.uniform("overlay"), material.overlay);
    gl.uniform1f(shader.uniform("cut"), material.cut);
    gl.uniform1i(shader.uniform("hasPicture"), Number(picture !== undefined));
    gl.uniform1i(shader.uniform("isSolid"), Number(material.blend === "solid"));
    gl.uniform1i(shader.uniform("isGrass"), Number(material.isGrass && supplies.hasGrass));
    gl.uniform1f(shader.uniform("lightScale"), lightMap ? supplies.lightScale : 0);
    gl.uniform4fv(shader.uniform("lightPlace"), light ? [...light.scale, ...light.shift] : NOT_LIT);
    if (mesh.isTwoSided || material.isTwoSided) {
      gl.disable(gl.CULL_FACE);
    } else {
      gl.enable(gl.CULL_FACE);
    }
    gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, firstIndex * 2);
  };
}

const orderOf = ({ material }: Piece) =>
  `${material.cut > 0 ? 1 : 0} ${material.picture} ${material.isTwoSided}`;

/** how early a see-through piece is drawn: decals first, as they lie on the ground, then from far */
function rankOf({ mesh: { low, high, flags } }: Piece, eye: number[]) {
  // the eye is in the mirrored space
  const place = low.map((value, k) => (value + high[k]) / 2);
  const away = Math.hypot(place[0] + eye[0], place[1] - eye[1], place[2] - eye[2]);
  return (flags & Flag.decal) !== 0 ? away + 1e9 : away;
}
