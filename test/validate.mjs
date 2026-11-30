// Validate every exported .GLB with the Khronos glTF validator.
import fs from 'fs';
import validator from 'gltf-validator';
let bad = 0;
for (const f of fs.readdirSync('test/out').filter((n) => n.endsWith('.glb'))) {
  const buf = fs.readFileSync('test/out/' + f);
  const r = await validator.validateBytes(new Uint8Array(buf));
  const i = r.issues;
  console.log(`${f}: errors=${i.numErrors} warnings=${i.numWarnings} infos=${i.numInfos} tris=${r.info.totalTriangleCount} verts=${r.info.totalVertexCount} draws=${r.info.drawCallCount} ${buf.length}B`);
  if (i.numErrors) { bad++; console.log(JSON.stringify(i.messages.filter((m) => m.severity === 0).slice(0, 5), null, 1)); }
  i.messages.filter((m) => m.severity === 1).slice(0, 3).forEach((m) => console.log('   warn', m.code, m.message));
}
process.exit(bad ? 1 : 0);
