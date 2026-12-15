import esbuild from 'esbuild';
import { copyFile, mkdir, readFile, rename, rm, stat } from 'node:fs/promises';
import { builtinModules } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('.', import.meta.url));
const production = process.argv[2] === 'production';
const projectId = path.basename(projectRoot);

async function resolveVaultRoot() {
  if (process.env.OBSIDIAN_VAULT_PATH) return path.resolve(process.env.OBSIDIAN_VAULT_PATH);
  try {
    const configPath = path.resolve(projectRoot, '../../workspace.config.json');
    const configuration = JSON.parse(await readFile(configPath, 'utf8'));
    return path.resolve(configuration.vaultPath);
  } catch {
    return null;
  }
}

async function replaceFile(source, destination) {
  const temporary = destination + '.tmp-' + process.pid;
  try {
    await copyFile(source, temporary);
    await rename(temporary, destination);
  } finally {
    await rm(temporary, { force: true });
  }
}

async function deploy(vaultRoot) {
  const manifest = JSON.parse(await readFile(path.join(projectRoot, 'manifest.json'), 'utf8'));
  if (manifest.id !== projectId) throw new Error('manifest.json 的 id 必须与插件文件夹名一致：' + projectId);
  const destinationRoot = path.join(vaultRoot, '.obsidian', 'plugins', projectId);
  await mkdir(destinationRoot, { recursive: true });
  await replaceFile(path.join(projectRoot, 'main.js'), path.join(destinationRoot, 'main.js'));
  await replaceFile(path.join(projectRoot, 'manifest.json'), path.join(destinationRoot, 'manifest.json'));
  try {
    await stat(path.join(projectRoot, 'styles.css'));
    await replaceFile(path.join(projectRoot, 'styles.css'), path.join(destinationRoot, 'styles.css'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    await rm(path.join(destinationRoot, 'styles.css'), { force: true });
  }
  console.log('[已同步] ' + projectId + ' → ' + destinationRoot);
}

const vaultRoot = await resolveVaultRoot();
let deploymentQueue = Promise.resolve();
const queueDeployment = () => {
  if (!vaultRoot) return;
  deploymentQueue = deploymentQueue.catch(() => {}).then(() => deploy(vaultRoot));
};

const context = await esbuild.context({
  absWorkingDir: projectRoot,
  entryPoints: ['src/main.ts'],
  outfile: 'main.js',
  bundle: true,
  format: 'cjs',
  target: 'es2021',
  sourcemap: production ? false : 'inline',
  minify: production,
  treeShaking: true,
  logLevel: 'info',
  external: [
    'obsidian', 'electron',
    '@codemirror/autocomplete', '@codemirror/collab', '@codemirror/commands',
    '@codemirror/language', '@codemirror/lint', '@codemirror/search',
    '@codemirror/state', '@codemirror/view',
    '@lezer/common', '@lezer/highlight', '@lezer/lr', ...builtinModules,
  ],
  plugins: [{
    name: 'deploy-to-obsidian',
    setup(build) {
      build.onEnd(async result => {
        if (result.errors.length === 0) queueDeployment();
      });
    },
  }],
});

if (production) {
  try {
    await context.rebuild();
  } finally {
    await context.dispose();
  }
} else {
  await context.watch();
  console.log('[开发模式] 保存源码后自动编译；配置笔记库路径后自动同步。');
}
