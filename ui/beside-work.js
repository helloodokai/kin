// The thread beside the page's (beside.js): files opened, surfaces made of them, and motes laid on those. It is given
// what it needs and gives back what is to be drawn; it knows nothing of the page. The ground of a place stays here for
// what is stood on it after.
"use strict";
importScripts("solids.js", "opened.js");

const S = Solids;
let opener = null, land = null;
const unpack = () => { if (!opener) { importScripts("lib/draco.js"); opener = DracoDecoderModule().then((D) => S.opens(D)); } return opener; };
const read = (bytes) => JSON.parse(new TextDecoder().decode(bytes));
// a picture as its bytes of colour, no larger than motes can show
async function picture(bytes, type) {
  const b = await createImageBitmap(new Blob([bytes], { type }), { colorSpaceConversion: "none", premultiplyAlpha: "none" }), k = Math.min(1, 1024 / Math.max(b.width, b.height)), c = new OffscreenCanvas(Math.round(b.width * k), Math.round(b.height * k)), x = c.getContext("2d", { willReadFrequently: true });
  x.drawImage(b, 0, 0, c.width, c.height);
  return x.getImageData(0, 0, c.width, c.height);
}
const written = async (c) => new FileReaderSync().readAsDataURL(await c.convertToBlob({ type: "image/jpeg", quality: 0.88 })).split(",")[1];
// each with its motes laid, knowing how much there is beside it: room is {amount, beside} (S.spread)
function laid(list, { amount, beside }) { return list.map((b) => { const lies = S.spread(b, { amount, beside }); beside += lies.area; return { ...b, lies, hides: b.clear ? [] : S.blocks(b.mesh) }; }); }

const WORK = {
  bytes: (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer,
  spread: ({ list, room }) => ({ bodies: laid(list, room) }),
  jpeg: (image) => { const c = new OffscreenCanvas(image.width, image.height); c.getContext("2d").drawImage(image, 0, 0); return written(c); },
  // a file someone made. whose: what an atlas's names begin with, which is no part of them; fine: how many motes what is painted on it needs
  async model({ bytes, part, clear, whose, amount, fine }) {
    const mesh = await S.glb(bytes, picture, unpack);
    // an atlas names every piece truly; what else is in the names of a model someone made is only their own notes
    mesh.names = clear ? mesh.names.map(([from, n]) => [from, n.replace(whose, "")]) : [];
    const pieces = clear ? S.apart(mesh, part) : [[part, mesh]], least = clear ? S.clamp(Math.round(300000 / pieces.length), 500, 3000) : 0;
    return { painted: !!mesh.painted, half: S.extent(mesh).half, yaw: clear ? 0 : S.side(mesh), bodies: laid(pieces.map(([part, mesh]) => ({ part, mesh, clear, least })), { amount: mesh.painted ? fine : amount, beside: 0 }) };
  },
  // one piece a museum's scan was taken in, stood as its curators have it. ways: which way is right, up and toward them
  async scan({ bytes, part, stands, ways, room }) {
    const mesh = await S.glb(bytes, picture, unpack);
    for (const { rotation, translation } of stands) if (rotation || translation) S.stood(mesh, rotation, translation);
    for (const v of [mesh.pos, mesh.nor]) for (let k = 0; k < v.length; k += 3) { const q = [v[k], v[k + 1], v[k + 2]]; for (let h = 0; h < 3; h++) v[k + h] = S.dot(q, ways[h]); }
    return { bodies: laid([{ part, mesh }], room) };
  },
  // tiles: [[which, its picture of heights]], 256 dots each, n of them round the world. Land as flat as `flat` of how wide
  // it is shows nothing from far off: when it is, and that far off, only that is told
  async ground({ tiles, n, at, across, country, far, flat, b, amount }) {
    const had = new Map(await Promise.all(tiles.map(async ([k, bytes]) => [k, await picture(bytes, "image/png")])));
    const X = (lon) => (lon + 180) / 360 * n, Y = (lat) => (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * n;
    const one = (a, b) => { const p = had.get(`${Math.floor(a / 256)},${Math.floor(b / 256)}`); if (!p) return 0; const o = ((((b % 256) + 256) % 256) * 256 + (((a % 256) + 256) % 256)) * 4; return p.data[o] * 256 + p.data[o + 1] + p.data[o + 2] / 256 - 32768; };
    const heights = (lat, lon) => { const a = X(lon) * 256 - 0.5, b = Y(lat) * 256 - 0.5, i = Math.floor(a), j = Math.floor(b), p = a - i, q = b - j; return S.mix(S.mix(one(i, j), one(i + 1, j), p), S.mix(one(i, j + 1), one(i + 1, j + 1), p), q); };
    const { high, mesh } = S.ground(at, across, heights, country), { half } = S.extent(mesh), plain = half[1] * 2 < across * flat;
    if (plain && far) return { plain, bodies: [] };
    land = { at, across, high }; mesh.wild = true;
    return { plain, heights: S.gridded(high, across), bodies: laid([{ ...b, mesh }], { amount, beside: 0 }) };
  },
  towns({ map, b, room }) { const mesh = S.towns(read(map), land.at, land.across, land.high); return mesh && { named: mesh.named, bodies: laid([{ ...b, mesh }], room) }; },
  streets({ map, roads, buildings, room }) {
    const t = S.town(read(map), land.at, land.across, land.high); if (t.roads) t.roads.wild = true;
    return { named: t.named.map((x) => x.name), bodies: laid([t.roads && { ...roads, mesh: t.roads }, t.buildings && { ...buildings, mesh: t.buildings }].filter(Boolean), room) };
  },
  // a photo as kin is shown it, and as its lights and darks
  async photo({ image, most }) {
    const k = Math.min(1, most / Math.max(image.width, image.height)), c = new OffscreenCanvas(Math.round(image.width * k), Math.round(image.height * k)), x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(image, 0, 0, c.width, c.height);
    const { data } = x.getImageData(0, 0, c.width, c.height);
    return { jpeg: await written(c), picture: { width: c.width, height: c.height, light: Float32Array.from({ length: c.width * c.height }, (_, o) => S.lightness(data[o * 4], data[o * 4 + 1], data[o * 4 + 2]) / 255) } };
  },
  // that photo opened up to stand in. near: how near each place in it is, two bytes each
  opened({ b, deep: { w, h, near }, inside, wide, high, picture, dark, room }) {
    const raw = atob(near), mesh = Opened.surface({ w, h, near: Float32Array.from({ length: w * h }, (_, o) => (raw.charCodeAt(o * 2) + raw.charCodeAt(o * 2 + 1) * 256) / 65535) }, inside, wide, high);
    return { bodies: laid([{ ...b, mesh, on: Opened.lies(mesh, picture, dark) }], room) };
  },
  // the motes a box in a picture of it is round, and where those are
  boxed({ pos, of, from, box, deep }) {
    const lit = S.ringed({ ...S.seenFrom(pos, from), of }, box, deep); if (!lit) return null;
    const at = []; lit.forEach((v, k) => { if (v > 127) at.push(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]); });
    return { lit, pos: Float32Array.from(at) };
  },
};

// all the numbers in it, to be handed over rather than copied
const numbers = (it) => (it instanceof ArrayBuffer ? [it] : ArrayBuffer.isView(it) ? [it.buffer] : it && typeof it === "object" ? Object.values(it).flatMap(numbers) : []);
onmessage = async ({ data: { n, what, given } }) => {
  try { const out = await WORK[what](given); postMessage({ n, out }, [...new Set(numbers(out))]); }
  catch (e) { postMessage({ n, wrong: String(e && e.message || e) }); }
};
