const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const vendorDir = path.join(root, 'public', 'vendor');

const copies = [
  {
    src: path.join(root, 'node_modules', 'socket.io', 'client-dist', 'socket.io.min.js'),
    dest: path.join(vendorDir, 'socket.io.min.js')
  },
  {
    src: path.join(root, 'node_modules', 'chart.js', 'dist', 'chart.umd.min.js'),
    dest: path.join(vendorDir, 'chart.umd.min.js')
  }
];

fs.mkdirSync(vendorDir, { recursive: true });

for (const { src, dest } of copies) {
  if (!fs.existsSync(src)) {
    console.warn(`[copy-vendor] Skipped missing file: ${src}`);
    continue;
  }
  fs.copyFileSync(src, dest);
  console.log(`[copy-vendor] Copied ${path.basename(dest)}`);
}
