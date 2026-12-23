// Web sürümünü derler. Kullanım: npm run build:web
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
fs.rmSync(path.join(root, 'dist'), { recursive: true, force: true });
execSync('npx expo export --platform web --output-dir dist', { cwd: root, stdio: 'inherit' });
console.log('Web sürümü dist/ altında hazır');
