import * as THREE from 'three';
import { MeshoptSimplifier } from 'meshoptimizer';
import type { ArrangeRun, Model3D, RealSize } from '../types';
import type { SceneAnalysis } from '../services/sceneAnalysis';

/**
 * Export of the 3D scene for XR glasses (the Rehere viewer in Unity).
 *
 * The GLB holds one root node "RehereScene" whose transform turns scene units into
 * meters and puts the floor at y = 0; the photo's camera is then above the origin at
 * the camera height, looking along -z (glTF). Its child "objects" holds one node per
 * model, as placed in the scene. The root node's extras carry the metadata
 * (`rehere`, see XrSceneMeta), which the viewer reads from the GLB's JSON chunk.
 */

export const XR_FORMAT = 'one-image-to-3d-scene/xr';
export const XR_VERSION = 1;
/** Textures are re-encoded by the exporter; larger ones are resized to keep the file small for the glasses */
export const XR_MAX_TEXTURE_SIZE = 1024;
/** Triangles per model after simplification (generated models have about 280k; glasses draw a few 100k in all) */
export const XR_TRIANGLES_PER_MODEL = 40_000;
/** Largest simplification error, relative to the model's size */
const XR_SIMPLIFY_MAX_ERROR = 0.01;

export interface XrSceneMeta {
    format: typeof XR_FORMAT;
    version: typeof XR_VERSION;
    scene: string;
    /** Meters per scene unit (the scale of the root node) */
    metersPerUnit: number;
    /** Where the scale comes from: the last Arrange run's analysis, or a height the user entered */
    scaleSource: 'arrange-analysis' | 'user-height';
    /** Height of the photo's camera above the floor (meters) */
    cameraHeightM: number;
    /** The photo's camera: downward tilt and horizontal field of view (degrees) */
    photoCamera: { pitchDeg: number; hfovDeg: number };
    /** The models in the order of the nodes under "objects" */
    objects: { node: string; id: string; label: string; type: 'person' | 'object' }[];
}

const cleanLabel = (label: string) => label.replace(/\s*\(Completed\)\s*$/i, '').trim();

const median = (v: number[]) => {
    const s = [...v].sort((a, b) => a - b);
    return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};

/** Real sizes of an Arrange run's analysis by model id (the analysis uses the run's short ids) */
export const realSizesOf = (analysis: SceneAnalysis, modelIdOf: (shortId: string) => string | undefined): RealSize[] =>
    analysis.objects.flatMap(o => {
        const modelId = modelIdOf(o.id);
        if (!modelId || !(o.height_m > 0)) return [];
        return [{
            modelId,
            heightM: o.height_m,
            widthM: o.width_m,
            ...(analysis.scale_reference.ids.includes(o.id) ? { scaleReference: true } : {}),
        }];
    });

/** World bounds from the vertices (precise: the axis-aligned box of a turned model's own box would be too large) */
const boundsOf = (o: THREE.Object3D) => {
    o.updateMatrixWorld(true);
    return new THREE.Box3().setFromObject(o, true);
};

const heightOf = (o: THREE.Object3D) => boundsOf(o).getSize(new THREE.Vector3()).y;

/** Meters per scene unit from real heights: the median over the scale references, else over all objects */
export const metersPerUnitFrom = (sizes: RealSize[], heightById: Map<string, number>): number | undefined => {
    const ratios = (list: RealSize[]) => list.flatMap(s => {
        const h = heightById.get(s.modelId);
        return h && h > 0 ? [s.heightM / h] : [];
    });
    const ref = ratios(sizes.filter(s => s.scaleReference));
    const all = ref.length ? ref : ratios(sizes);
    return all.length ? median(all) : undefined;
};

/** Typical real height for the question when there is no analysis (seated or standing person, furniture) */
const suggestedHeightM = (model: Model3D | undefined) => model?.type === 'person' ? 1.6 : 0.75;

interface BuildXrSceneOptions {
    /** The model containers in the scene (direct children of the models group) */
    containers: THREE.Object3D[];
    models: Model3D[];
    arrangeRuns: ArrangeRun[];
    photoCamera: { pitchDeg: number; hfovDeg: number };
    sceneName: string;
    /** Asks the real height (m) of an object when no Arrange run has real sizes; null = cancelled */
    askHeightM: (label: string, suggested: number) => number | null;
}

type AnyAttribute = THREE.BufferAttribute | THREE.InterleavedBufferAttribute;

/** Raw stored value (not denormalized) of one component of a vertex, also for interleaved attributes */
const rawComponent = (a: AnyAttribute, vertex: number, k: number): number =>
    (a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute
        ? (a as THREE.InterleavedBufferAttribute).data.array[vertex * (a as THREE.InterleavedBufferAttribute).data.stride + (a as THREE.InterleavedBufferAttribute).offset + k]
        : (a.array as ArrayLike<number>)[vertex * a.itemSize + k];

/** A copy of the geometry with only the vertices that the indices use (stored types and normalization kept) */
const compactGeometry = (geometry: THREE.BufferGeometry, indices: Uint32Array): THREE.BufferGeometry => {
    const remap = new Map<number, number>();
    const used: number[] = [];
    const newIndices = new Uint32Array(indices.length);
    indices.forEach((v, i) => {
        let n = remap.get(v);
        if (n === undefined) { n = used.length; remap.set(v, n); used.push(v); }
        newIndices[i] = n;
    });
    const out = new THREE.BufferGeometry();
    for (const [name, attr] of Object.entries(geometry.attributes)) {
        const a = attr as AnyAttribute;
        const source = (a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute ? (a as THREE.InterleavedBufferAttribute).data.array : a.array;
        const array = new (source.constructor as Float32ArrayConstructor)(used.length * a.itemSize);
        used.forEach((v, i) => { for (let k = 0; k < a.itemSize; k++) array[i * a.itemSize + k] = rawComponent(a, v, k); });
        out.setAttribute(name, new THREE.BufferAttribute(array, a.itemSize, a.normalized));
    }
    out.setIndex(new THREE.BufferAttribute(newIndices, 1));
    return out;
};

/** Float copy of an attribute's values (denormalized), as the simplifier needs them */
const floatsOf = (a: AnyAttribute, components: number): Float32Array => {
    const out = new Float32Array(a.count * components);
    for (let v = 0; v < a.count; v++) for (let k = 0; k < components; k++) out[v * components + k] = a.getComponent(v, k);
    return out;
};

/** Normals and texture coordinates for the simplifier, with their weights (seams and shading are kept) */
const simplifierAttributes = (geometry: THREE.BufferGeometry): { values: Float32Array; stride: number; weights: number[] } | null => {
    const parts = [
        { attr: geometry.getAttribute('normal') as AnyAttribute | undefined, size: 3, weight: 0.5 },
        { attr: geometry.getAttribute('uv') as AnyAttribute | undefined, size: 2, weight: 1 },
    ].filter(p => p.attr);
    if (parts.length === 0) return null;
    const stride = parts.reduce((n, p) => n + p.size, 0);
    const count = geometry.getAttribute('position').count;
    const values = new Float32Array(count * stride);
    let offset = 0;
    for (const p of parts) {
        const f = floatsOf(p.attr!, p.size);
        for (let v = 0; v < count; v++) for (let k = 0; k < p.size; k++) values[v * stride + offset + k] = f[v * p.size + k];
        offset += p.size;
    }
    return { values, stride, weights: parts.flatMap(p => Array(p.size).fill(p.weight)) };
};

/**
 * Simplified copy of a mesh geometry (the original stays as it is in the scene). Geometries the
 * simplifier would break are kept: several material groups (it mixes their triangles) and morph targets.
 */
const simplifyGeometry = (geometry: THREE.BufferGeometry, targetTriangles: number, name: string): THREE.BufferGeometry => {
    const position = geometry.getAttribute('position') as AnyAttribute | undefined;
    if (!position) return geometry;
    const indices = geometry.index
        ? Uint32Array.from(geometry.index.array as ArrayLike<number>)
        : Uint32Array.from({ length: position.count }, (_, i) => i);
    if (indices.length / 3 <= targetTriangles || indices.length % 3 !== 0) return geometry;
    if (geometry.groups.length > 1 || Object.keys(geometry.morphAttributes).length > 0) {
        console.warn(`XR export: ${name} is not simplified (several materials or morph targets)`);
        return geometry;
    }
    const positions = floatsOf(position, 3);
    const attributes = simplifierAttributes(geometry);
    // LockBorder keeps open borders (holes, cut edges) in place; seams are handled by the simplifier and the attributes
    const [simplified] = attributes
        ? MeshoptSimplifier.simplifyWithAttributes(indices, positions, 3, attributes.values, attributes.stride, attributes.weights, null, targetTriangles * 3, XR_SIMPLIFY_MAX_ERROR, ['LockBorder'])
        : MeshoptSimplifier.simplify(indices, positions, 3, targetTriangles * 3, XR_SIMPLIFY_MAX_ERROR, ['LockBorder']);
    return compactGeometry(geometry, simplified);
};

/** Opaque textures as JPEG (much smaller than the exporter's default PNG) on copies of the materials */
const useJpegTextures = (material: THREE.Material): THREE.Material => {
    const copy = material.clone();
    if (copy.transparent || copy.alphaTest > 0) return copy;
    const slots = copy as unknown as Record<string, unknown>;
    for (const [key, value] of Object.entries(slots)) {
        if (!(value instanceof THREE.Texture) || (value as THREE.CompressedTexture).isCompressedTexture) continue;
        // A copy of the texture (sharing its image), so the scene's own textures keep exporting as before
        const texture = (value as THREE.Texture).clone();
        texture.userData = { ...texture.userData, mimeType: 'image/jpeg' };
        slots[key] = texture;
    }
    return copy;
};

/** Simplifies the meshes of an exported model and makes its textures JPEG (in place, on the copy) */
const lightenForXr = (model: THREE.Object3D) => {
    const meshes: THREE.Mesh[] = [];
    model.traverse(child => { if ((child as THREE.Mesh).isMesh) meshes.push(child as THREE.Mesh); });
    const total = meshes.reduce((n, m) => n + (m.geometry.index ? m.geometry.index.count : m.geometry.getAttribute('position').count) / 3, 0);
    for (const mesh of meshes) {
        const tris = (mesh.geometry.index ? mesh.geometry.index.count : mesh.geometry.getAttribute('position').count) / 3;
        // Skinned meshes are exported as they are (their bones refer to the original vertices)
        if (!(mesh as THREE.SkinnedMesh).isSkinnedMesh) {
            mesh.geometry = simplifyGeometry(mesh.geometry, Math.max(100, Math.round(XR_TRIANGLES_PER_MODEL * tris / total)), model.name);
        }
        const material: THREE.Material | THREE.Material[] = mesh.material;
        mesh.material = Array.isArray(material) ? material.map(useJpegTextures) : useJpegTextures(material);
    }
};

/** Builds the object to export; `error` is empty when the user cancelled */
export const buildXrScene = async (o: BuildXrSceneOptions): Promise<{ root: THREE.Group; meta: XrSceneMeta } | { error: string }> => {
    await MeshoptSimplifier.ready;
    const byId = new Map(o.models.map(m => [m.id, m]));
    const heightById = new Map(o.containers.map(c => [c.userData.modelId as string, heightOf(c)]));
    // The floor is the bottom of the lowest model, as in Arrange. World and model-group coordinates are
    // the same here (the models group has no transform), so the clones below keep their places.
    const floorY = Math.min(...o.containers.map(c => boundsOf(c).min.y));

    const sizes = [...o.arrangeRuns].reverse().find(r => r.realSizes?.length)?.realSizes;
    let metersPerUnit = sizes ? metersPerUnitFrom(sizes, heightById) : undefined;
    let scaleSource: XrSceneMeta['scaleSource'] = 'arrange-analysis';
    if (metersPerUnit === undefined) {
        // Ask for a person (the most reliable size), else the tallest model
        const pick = o.containers.find(c => byId.get(c.userData.modelId)?.type === 'person')
            ?? [...o.containers].sort((a, b) => (heightById.get(b.userData.modelId) ?? 0) - (heightById.get(a.userData.modelId) ?? 0))[0];
        const model = byId.get(pick.userData.modelId);
        const heightM = o.askHeightM(cleanLabel(model?.label ?? 'the tallest object'), suggestedHeightM(model));
        if (heightM === null) return { error: '' };
        const h = heightById.get(pick.userData.modelId) ?? 0;
        if (!(heightM > 0 && heightM < 100) || !(h > 0)) return { error: 'Enter a real height in meters (for example 1.6).' };
        metersPerUnit = heightM / h;
        scaleSource = 'user-height';
    }

    const objectsGroup = new THREE.Group();
    objectsGroup.name = 'objects';
    const objects = o.containers.map((c, i) => {
        const id = c.userData.modelId as string;
        const model = byId.get(id);
        const label = cleanLabel(model?.label ?? `object ${i + 1}`);
        const clone = c.clone(true);
        // Node names are unique (two chairs) and start with the short id used in Arrange
        clone.name = `o${i + 1} ${label}`;
        clone.userData = { rehereObject: { id, label } };
        clone.traverse(child => { if (child !== clone) child.userData = {}; });
        lightenForXr(clone);
        objectsGroup.add(clone);
        return { node: clone.name, id, label, type: model?.type ?? 'object' };
    });

    const meta: XrSceneMeta = {
        format: XR_FORMAT,
        version: XR_VERSION,
        scene: o.sceneName,
        metersPerUnit,
        scaleSource,
        cameraHeightM: -floorY * metersPerUnit,
        photoCamera: o.photoCamera,
        objects,
    };
    const root = new THREE.Group();
    root.name = 'RehereScene';
    root.scale.setScalar(metersPerUnit);
    root.position.set(0, -floorY * metersPerUnit, 0);
    root.userData = { rehere: meta };
    root.add(objectsGroup);
    return { root, meta };
};
