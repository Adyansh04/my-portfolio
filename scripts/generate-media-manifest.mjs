/**
 * Pre-build script: Scans public/projects/ and generates a static JSON manifest
 * at public/projects/media-manifest.json so client components can discover
 * project media without a server-side API route.
 *
 * Run before `next build`: node scripts/generate-media-manifest.mjs
 */

import { readdir, readFile, stat, writeFile } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectsDir = join(__dirname, '..', 'public', 'projects');

const IMAGE_EXTS = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'];
const VIDEO_EXTS = ['mp4', 'webm', 'mov', 'avi', 'mkv'];

/**
 * A video that stays in a GitHub README instead of being copied here: a text file `NN-caption.github`
 * holding the repo's address and the video's link as the README has it. GitHub only hands out links
 * to it that last five minutes, so the gallery asks for a fresh one when it opens (media-carousel).
 */
const README_VIDEO = /\.github$/;

function readmeVideo(text, file) {
  const repo = /github\.com\/([\w.-]+\/[\w.-]+)/.exec(text)?.[1];
  const asset = /user-attachments\/assets\/([0-9a-f-]{36})/.exec(text)?.[1];
  if (!repo || !asset) throw new Error(`${file}: expected a repo address and a user-attachments video link`);
  return { repo, asset };
}

function getMediaType(filename) {
  const ext = filename.toLowerCase().split('.').pop();
  if (IMAGE_EXTS.includes(ext)) return 'image';
  if (VIDEO_EXTS.includes(ext)) return 'video';
  return null;
}

// names and acronyms a lowercase filename cannot carry in their own case
const CASED = [
  'G1', 'B2', 'Go2', 'R1', 'R2', 'Nav2', 'MoveIt', 'NervROS', 'WhyCode', 'WhyCon', 'AprilTag', 'AprilTags',
  'ArUco', 'YOLO', 'SLAM', 'CPU', 'PDF', 'QGIS', 'CAD', '2D', '3D', '4A', 'UC1', 'UC2', 'UC3', 'Isaac Sim',
];

// "02-moveit-from-chat.mp4" -> "MoveIt from chat": the filename is the caption
function generateTitle(filename) {
  const words = filename.replace(/^\d+-/, '').replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
  const cased = CASED.reduce((t, w) => t.replace(new RegExp(`\\b${w}\\b`, 'gi'), w), words);
  return cased[0].toUpperCase() + cased.slice(1);
}

async function main() {
  const manifest = {};

  const projects = await readdir(projectsDir);
  for (const project of projects) {
    const projectPath = join(projectsDir, project);
    const s = await stat(projectPath);
    if (!s.isDirectory()) continue;

    const files = (await readdir(projectPath)).sort();
    const mediaItems = [];

    for (const filename of files) {
      const filePath = join(projectPath, filename);
      if (README_VIDEO.test(filename)) {
        const title = generateTitle(filename);
        const remote = readmeVideo(await readFile(filePath, 'utf8'), `${project}/${filename}`);
        mediaItems.push({ type: 'video', src: '', alt: title, title, filename, size: 0, remote });
        continue;
      }
      const mediaType = getMediaType(filename);
      if (!mediaType) continue;

      const fileStats = await stat(filePath);

      mediaItems.push({
        type: mediaType,
        src: `/my-portfolio/projects/${project}/${filename}`,
        alt: generateTitle(filename),
        title: generateTitle(filename),
        filename,
        size: fileStats.size,
      });
    }

    if (mediaItems.length > 0) {
      manifest[project] = { project, total: mediaItems.length, media: mediaItems };
    }
  }

  const outPath = join(projectsDir, 'media-manifest.json');
  await writeFile(outPath, JSON.stringify(manifest, null, 2));
  console.log(`✓ Generated media manifest with ${Object.keys(manifest).length} projects → ${outPath}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
