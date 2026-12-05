/**
 * patches/apply-contextless-smart.mjs — 修上游 contextlessSmart 全局开关被遮蔽
 *
 * ══════════════════════════════════════════════════════════════════════════
 * 为什么需要这个补丁
 *
 *   上游 @zaofan/dsh-qqbot 的智能上下文（contextlessSmart）有 **三处** 缺陷，
 *   任一处存在都会让全局 `contextlessSmart: true` 完全不生效。
 *
 *   ① 读端 `contextlessSmartOf()` 用 getContextless()，它对未配置会话返回
 *      DEFAULT_SETTING（smart:false）⇒ `s.smart !== undefined` 恒成立 ⇒ 全局被遮蔽。
 *
 *   ② `setContextless()` 在 patch 没给 smart 时写 `cur.smart === true`，
 *      ⇒ 用户只点了「启用」也会顺手把 smart 钉成 false。
 *
 *   ③ `loadFrom()` 把磁盘记录里缺失的 smart 转成 `o?.smart === true`（=false），
 *      ⇒ 老记录一读就把全局开关盖掉。
 *
 *   ②③ 是 CodeRabbit 在 PR 复审时指出的（我只改了①，被它抓出来）。
 *   三处必须同时修，否则补丁会被绕过 —— 实测：只修①时，用户在面板点一次
 *   「启用」就把 smart 写成 false，全局配置立刻失效。
 *
 * ══════════════════════════════════════════════════════════════════════════
 * 上游状态
 *
 *   PR #123：https://github.com/zaofan-make/dsh-qqbot/pull/123
 *   **上游合并后本补丁自动失效**（检测到已修就不打）。
 *
 * ══════════════════════════════════════════════════════════════════════════
 * 用法
 *
 *   node patches/apply-contextless-smart.mjs              # 打补丁
 *   node patches/apply-contextless-smart.mjs --check      # 只检查
 *   node patches/apply-contextless-smart.mjs --revert     # 撤销
 *
 *   幂等：打过的跳过；上游已修的自动识别。
 */
import { existsSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));

function qqbotDistDir() {
  const envDir = String(process.env.QQBOT_PLUGIN_DIR || '').trim();
  if (envDir) return envDir;
  const home = String(process.env.DSH_HOME || '').trim() || join(process.env.HOME || '', '.dsh');
  const prof = String(process.env.DSH_PROFILE || 'web').trim() || 'web';
  return join(home, 'profiles', prof, 'node_modules', '@zaofan', 'dsh-qqbot');
}

const TARGET = join(qqbotDistDir(), 'dist', 'features', 'contextless-store.js');
const BACKUP = TARGET + '.bnn-patch-bak';

/** 三处待修点：{ name, from, to } —— from 是上游原文，to 是修复后。 */
const PATCHES = [
  {
    name: '① 读端：contextlessSmartOf 读 table 而非 getContextless',
    // 用「函数头 + 关键行」做特征，不要求逐字匹配整个函数体
    from: 'const s = getContextless(sessionKey);\n        if (s.smart !== undefined)\n            return s.smart === true;',
    to: 'ensurePath();\n        load();\n        const rec = table.get(sessionKey);\n        if (rec && rec.smart !== undefined)\n            return rec.smart === true;',
    // 判定已打：函数体里有 table.get
    appliedMark: 'const rec = table.get(sessionKey);',
  },
  {
    name: '② 写端：setContextless 不给 smart 时保留 undefined',
    from: 'smart: patch.smart === undefined ? (cur.smart === true) : patch.smart === true,',
    to: 'smart: patch.smart === undefined ? cur.smart : patch.smart === true,',
    appliedMark: 'smart: patch.smart === undefined ? cur.smart : patch.smart === true,',
  },
  {
    name: '③ 装载：loadFrom 缺失 smart 保留 undefined',
    from: 'smart: o?.smart === true,',
    to: 'smart: o?.smart === undefined ? undefined : o.smart === true,',
    appliedMark: 'smart: o?.smart === undefined ? undefined : o.smart === true,',
  },
  {
    name: '④ 默认值：DEFAULT_SETTING.smart 改 undefined',
    from: 'const DEFAULT_SETTING = { enabled: false, window: 5, smart: false };',
    to: 'const DEFAULT_SETTING = { enabled: false, window: 5, smart: undefined };',
    appliedMark: 'const DEFAULT_SETTING = { enabled: false, window: 5, smart: undefined };',
  },
];

const args = new Set(process.argv.slice(2));
const CHECK = args.has('--check');
const REVERT = args.has('--revert');

if (!existsSync(TARGET)) {
  console.error('❌ 找不到上游文件：' + TARGET);
  console.error('   先装 @zaofan/dsh-qqbot，或设置 QQBOT_PLUGIN_DIR。');
  process.exit(1);
}

const src = readFileSync(TARGET, 'utf8');

/** 已修的点（按 appliedMark 判定，不要求注释一致） */
const applied = PATCHES.filter((p) => src.indexOf(p.appliedMark) >= 0);
/** 还能修的点（原代码在、且没被修过） */
const pending = PATCHES.filter((p) => src.indexOf(p.from) >= 0 && src.indexOf(p.appliedMark) < 0);

if (REVERT) {
  if (!applied.length) {
    console.log('ℹ️  没有打过补丁，无需撤销。');
    process.exit(0);
  }
  if (existsSync(BACKUP)) {
    copyFileSync(BACKUP, TARGET);
    console.log('✅ 已从备份恢复：' + BACKUP);
  } else {
    let out = src;
    for (const p of applied) out = out.split(p.to).join(p.from);
    writeFileSync(TARGET, out);
    console.log('✅ 已按内容还原 ' + applied.length + ' 处（无备份）');
  }
  process.exit(0);
}

if (CHECK) {
  if (pending.length === 0) {
    if (applied.length === PATCHES.length) {
      console.log('✅ 补丁完整在位（' + applied.length + '/' + PATCHES.length + ' 处）');
    } else if (applied.length > 0) {
      console.log('⚠️  补丁部分在位（' + applied.length + '/' + PATCHES.length + '），但找不到剩余待修点 —— 上游可能已改版');
    } else {
      console.log('⚠️  上游实现已变，找不到待修点。可能上游已修复（PR #123 合并）→ 不需要本补丁。');
    }
    console.log('   如仍怀疑有 bug，请人工核对 ' + TARGET);
    process.exit(0);
  }
  console.log('❌ 补丁未打全：还有 ' + pending.length + ' 处待修');
  for (const p of pending) console.log('   · ' + p.name);
  console.log('   修法：node patches/apply-contextless-smart.mjs');
  process.exit(1);
}

if (pending.length === 0) {
  console.log('✅ 补丁已在位（' + applied.length + '/' + PATCHES.length + ' 处），无需重打。');
  process.exit(0);
}

try { copyFileSync(TARGET, BACKUP); } catch { /* 备份失败不阻塞 */ }

let out = src;
for (const p of pending) {
  out = out.split(p.from).join(p.to);
  console.log('   ✅ ' + p.name);
}
writeFileSync(TARGET, out);

console.log('');
console.log('✅ 已打补丁：' + TARGET);
console.log('   修复 ' + pending.length + ' 处，累计在位 ' + (applied.length + pending.length) + '/' + PATCHES.length);
console.log('   备份：' + BACKUP);
console.log('   验证：node patches/apply-contextless-smart.mjs --check');
console.log('');
console.log('   上游 PR：https://github.com/zaofan-make/dsh-qqbot/pull/123');
console.log('   合并后本补丁不再需要（脚本会自动检测跳过）。');