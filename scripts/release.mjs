#!/usr/bin/env node
/**
 * release — 建 GitHub Release 并把「必备附件」一起传上去
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * 为什么需要这个脚本（2026-12-08 真事故）
 *
 *   v3.2.0 是走 GitHub API 手工建的，**附件一个都没传**。
 *   而 README / INSTALL 里的下载直链是：
 *
 *     releases/download/v3.2.0/INSTALL.md
 *     releases/download/v3.2.0/install.sh
 *     releases/download/v3.2.0/verify.sh
 *
 *   ⇒ 全部 404 ⇒ 照文档装的新人必然卡在第一步。
 *
 *   人手动传附件、或者写一次性小脚本，都会漏。所以固化成脚本：
 *   附件清单写死在这里，缺一个就**直接中止**，不可能发出去一个空 release。
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * 用法：
 *   node scripts/release.mjs --dry-run              # 只看会做什么
 *   node scripts/release.mjs --body notes.md        # 建 release + 传附件
 *   node scripts/release.mjs --tag v3.3.0           # 覆盖版本（默认读 manifest）
 *   node scripts/release.mjs --assets-only          # release 已存在，只补附件
 *   node scripts/release.mjs --overwrite            # 附件同名时先删再传
 *
 * 前置：
 *   · ~/.git-credentials 里有 https://<user>:<token>@github.com
 *   · 工作区干净（有未提交改动会警告，不中止）
 *
 * 退出码：0 成功 / 1 失败 / 2 参数或前置错误
 */
import { readFileSync, statSync } from 'node:fs';
import { dirname, join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { spawnSync } from 'node:child_process';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const REPO = 'Bnnforce/BnnBot-Suite';

/**
 * ★ 必备附件清单 —— 这就是「漏传」的防线。
 *
 * 任何一项缺失 → 脚本中止。加新附件就加这里，别只改文档。
 */
const REQUIRED_ASSETS = [
  'AGENT.md',
  'checklist.md',
  'INSTALL.md',
  'install.sh',
  'manifest.json',
  'PRIVACY.md',
  'PROMPT.txt',
  'verify.sh',
];

const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const val = (f) => {
  const i = args.indexOf(f);
  return i >= 0 ? String(args[i + 1] ?? '') : '';
};

const DRY = has('--dry-run');
const OVERWRITE = has('--overwrite');
const ASSETS_ONLY = has('--assets-only');
const TAG_OVERRIDE = val('--tag');
const BODY_FILE = val('--body');

// ── ① 读版本 ────────────────────────────────────────────────────────────
function manifest() {
  try {
    return JSON.parse(readFileSync(join(ROOT, 'manifest.json'), 'utf8'));
  } catch (e) {
    die('读不到 manifest.json：' + msg(e));
  }
}

const m = manifest();
const version = TAG_OVERRIDE || ('v' + String(m.version || '').trim());
if (!/^v\d+\.\d+\.\d+$/.test(version)) {
  die('版本号不合法：' + version + '（要 vX.Y.Z，或检查 manifest.version）');
}

// ── ② 前置检查 ──────────────────────────────────────────────────────────
function checkAssets() {
  const missing = [];
  const sizes = [];
  for (const name of REQUIRED_ASSETS) {
    const p = join(ROOT, name);
    try {
      const st = statSync(p);
      if (!st.isFile() || st.size === 0) { missing.push(name + '（空文件）'); continue; }
      sizes.push([name, st.size]);
    } catch { missing.push(name); }
  }
  return { missing, sizes };
}

/**
 * 调 node 的路径。
 *
 * ⚠️ 2026-12-08 真机踩到：Android 上 `process.execPath` = `/apex/com.android.runtime/bin/linker64`，
 * **不是 node**。直接拿它 spawn `.mjs` 会报 `bad ELF magic`（把脚本当成二进制去 exec）。
 * 所以优先用 PATH 里的 `node`，允许 NODE_BIN 覆盖。
 */
function nodeBin() {
  return String(process.env.NODE_BIN || '').trim() || 'node';
}

function checkVersionConsistency() {
  // 复用 sync-version.mjs 的检查能力，不重复实现
  const r = spawnSync(nodeBin(), [join(HERE, 'sync-version.mjs'), '--check'], {
    cwd: ROOT, encoding: 'utf8',
  });
  if (r.error) {
    return { ok: false, out: '调不起 ' + nodeBin() + '：' + msg(r.error) };
  }
  return { ok: r.status === 0, out: (r.stdout || '') + (r.stderr || '') };
}

function checkGitClean() {
  const r = spawnSync('git', ['status', '--porcelain'], { cwd: ROOT, encoding: 'utf8' });
  return { clean: !String(r.stdout || '').trim(), out: String(r.stdout || '').trim() };
}

// ── ③ 凭据 ──────────────────────────────────────────────────────────────
function token() {
  try {
    const raw = readFileSync(join(homedir(), '.git-credentials'), 'utf8');
    const line = raw.split('\n').find((l) => l.includes('github.com')) || '';
    const u = line.replace(/^https?:\/\//, '');
    const cred = u.slice(0, u.lastIndexOf('@'));
    const t = cred.slice(cred.indexOf(':') + 1).trim();
    if (!t) die('~/.git-credentials 里 github.com 那行没有 token');
    return t;
  } catch (e) {
    die('读不到 ~/.git-credentials：' + msg(e));
  }
}

// ── ④ API ───────────────────────────────────────────────────────────────
async function api(path, opts = {}) {
  const r = await fetch('https://api.github.com/repos/' + REPO + path, {
    ...opts,
    headers: {
      authorization: 'token ' + TOKEN,
      accept: 'application/vnd.github+json',
      'user-agent': 'bnnbot-release',
      ...(opts.body && typeof opts.body === 'string' ? { 'content-type': 'application/json' } : {}),
      ...(opts.headers || {}),
    },
  });
  const text = await r.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* 非 JSON（HEAD 之类） */ }
  return { status: r.status, ok: r.ok, json, text };
}

async function uploadAsset(releaseId, name) {
  const buf = readFileSync(join(ROOT, name));

  // 同名附件先删（GitHub 不允许覆盖，只能删了重传）
  if (OVERWRITE) {
    const cur = await api('/releases/' + releaseId + '/assets?per_page=100');
    const hit = (cur.json || []).find((a) => a.name === name);
    if (hit) await api('/releases/assets/' + hit.id, { method: 'DELETE' });
  }

  const r = await fetch(
    'https://uploads.github.com/repos/' + REPO + '/releases/' + releaseId
      + '/assets?name=' + encodeURIComponent(name),
    {
      method: 'POST',
      headers: {
        authorization: 'token ' + TOKEN,
        accept: 'application/vnd.github+json',
        'user-agent': 'bnnbot-release',
        'content-type': 'application/octet-stream',
      },
      body: buf,
    },
  );
  return { status: r.status, ok: r.status === 201, size: buf.length };
}

// ── 主流程 ──────────────────────────────────────────────────────────────
// ⚠️ TOKEN 必须在这里就初始化好 —— 它是 `let`，写在文件末尾会被 TDZ 挡住：
//    main() 在上面就执行了，而 `let TOKEN` 的初始化语句还没走到
//    ⇒ 报 "Cannot access 'TOKEN' before initialization"（2026-12-08 实测踩到）。
let TOKEN = '';

main().catch((e) => die(msg(e)));

async function main() {
  hr();
  console.log('BnnBot 套组 · 发布 ' + version + (DRY ? '  [DRY-RUN]' : ''));
  hr();

  // ① 附件完整性 —— 第一道防线
  const { missing, sizes } = checkAssets();
  if (missing.length) {
    console.error('❌ 必备附件缺失，**拒绝发布**：');
    for (const x of missing) console.error('   · ' + x);
    console.error('');
    console.error('   附件清单写在 scripts/release.mjs 的 REQUIRED_ASSETS 里。');
    process.exit(1);
  }
  console.log('✅ 附件齐全（' + sizes.length + ' 个）');
  for (const [n, s] of sizes) console.log('   · ' + n.padEnd(14) + Math.round(s / 1024) + 'KB');

  // ② 版本一致性
  const vc = checkVersionConsistency();
  if (vc.ok) console.log('✅ 文档版本号与 manifest 一致');
  else {
    console.warn('⚠️  文档版本号不一致（manifest=' + m.version + '）：');
    console.warn('    ' + vc.out.trim().split('\n').slice(0, 6).join('\n    '));
    console.warn('    修法：node scripts/sync-version.mjs');
    console.warn('    （不中止 —— 但要确认这不是又一次「发出去的版本号是旧的」）');
  }

  // ③ git 干净度
  const gc = checkGitClean();
  if (gc.clean) console.log('✅ 工作区干净');
  else {
    console.warn('⚠️  有未提交改动：');
    console.warn('    ' + gc.out.split('\n').slice(0, 6).join('\n    '));
    console.warn('    （附件取的是**磁盘当前内容**，可能与仓库 HEAD 不一致）');
  }

  if (DRY) {
    hr();
    console.log('DRY-RUN：不会创建 release、不会上传附件。');
    console.log('真正执行：去掉 --dry-run');
    return;
  }

  TOKEN = token();

  // ④ 取或建 release
  let rel = (await api('/releases/tags/' + version)).json;
  if (rel && rel.id) {
    console.log('→ release ' + version + ' 已存在（id=' + rel.id + '），复用');
    if (ASSETS_ONLY || !BODY_FILE) {
      // 不动正文
    } else {
      const body = readFileSync(BODY_FILE, 'utf8');
      const p = await api('/releases/' + rel.id, { method: 'PATCH', body: JSON.stringify({ body }) });
      console.log(p.ok ? '  ✅ 正文已更新' : '  ❌ 正文更新失败 ' + p.status);
    }
  } else {
    if (ASSETS_ONLY) die('--assets-only 需要 release 已存在，但没有 ' + version);
    let body = '<发布说明占位：用 --body <file> 指定>';
    if (BODY_FILE) body = readFileSync(BODY_FILE, 'utf8');
    const r = await api('/releases', {
      method: 'POST',
      body: JSON.stringify({
        tag_name: version,
        target_commitish: 'main',
        name: 'BnnBot 套组 ' + version,
        body,
        draft: false,
        prerelease: false,
      }),
    });
    if (!r.ok) die('建 release 失败 ' + r.status + ' ' + (r.text || '').slice(0, 200));
    rel = r.json;
    console.log('✅ 建 release ' + version + '（id=' + rel.id + '）');
  }

  // ⑤ 传附件 —— 第二道防线：传完再核对一遍数量
  console.log('→ 上传附件…');
  const failed = [];
  for (const name of REQUIRED_ASSETS) {
    const u = await uploadAsset(rel.id, name);
    if (u.ok) console.log('   ✅ ' + name.padEnd(14) + Math.round(u.size / 1024) + 'KB');
    else { console.log('   ❌ ' + name + ' → ' + u.status); failed.push(name); }
  }

  const after = await api('/releases/' + rel.id);
  const have = new Set((after.json?.assets || []).map((a) => a.name));
  const stillMissing = REQUIRED_ASSETS.filter((n) => !have.has(n));

  hr();
  if (failed.length || stillMissing.length) {
    console.error('❌ 附件没传全，这个 release 现在是**残的**。');
    if (stillMissing.length) console.error('   缺：' + stillMissing.join(', '));
    console.error('   补传：node scripts/release.mjs --assets-only --overwrite');
    process.exit(1);
  }

  console.log('✅ 发布完成：' + REQUIRED_ASSETS.length + ' 个附件全部就位');
  console.log('   ' + (rel.html_url || 'https://github.com/' + REPO + '/releases/tag/' + version));
  console.log('');
  console.log('自查两条链接（应返回 200）：');
  console.log('   https://github.com/' + REPO + '/releases/download/' + version + '/INSTALL.md');
  console.log('   https://github.com/' + REPO + '/releases/download/' + version + '/install.sh');
}

// ── 小工具 ──────────────────────────────────────────────────────────────
function msg(e) { return e instanceof Error ? e.message : String(e); }
function die(s) { console.error('❌ ' + s); process.exit(2); }
function hr() { console.log('──────────────────────────────────────────'); }
