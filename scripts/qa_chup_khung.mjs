// QA: chụp danh sách khung hình (scale 1) từ nhiều tệp props, bundle MỘT lần.
// node scripts/qa_chup_khung.mjs out/qa_sankhaudong/viec.json   (viec = [{props, frame, ra}])
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition} from '@remotion/renderer';
import fs from 'fs';
import path from 'path';

const viec = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const serveUrl = await bundle({entryPoint: path.resolve('src/index.ts'), publicDir: path.resolve('public')});
const comps = new Map();
for (const v of viec) {
  const inputProps = JSON.parse(fs.readFileSync(v.props, 'utf8'));
  if (!comps.has(v.props)) comps.set(v.props, await selectComposition({serveUrl, id: 'Video', inputProps}));
  fs.mkdirSync(path.dirname(v.ra), {recursive: true});
  await renderStill({composition: comps.get(v.props), serveUrl, output: v.ra, frame: v.frame, inputProps, scale: 1});
  console.log('chụp', v.frame, '->', v.ra);
}
