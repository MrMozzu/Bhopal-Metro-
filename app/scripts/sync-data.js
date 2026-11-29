// Copies the verified Stage 1 data from ../data into the app bundle (src/data).
// Run after regenerating data with tools/build_stage1_data.py.
const fs = require('fs');
const path = require('path');

const from = path.resolve(__dirname, '..', '..', 'data');
const to = path.resolve(__dirname, '..', 'src', 'data');
const files = ['stations.json', 'timetable.json', 'fares.json', 'coordinates.geojson', 'notices.json'];

fs.mkdirSync(to, { recursive: true });
for (const f of files) {
  const target = f.endsWith('.geojson') ? f.replace('.geojson', '.json') : f;
  fs.copyFileSync(path.join(from, f), path.join(to, target));
  console.log(`copied ${f} -> src/data/${target}`);
}
