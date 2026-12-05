/**
 * patches/apply-contextless-smart.mjs — 修上游 contextlessSmart 全局开关被遮蔽
 *
 * ── 为什么需要这个补丁 ────────────────────────────────────────────────────
 *
 *   上游 @zaofan/dsh-qqbot 的 `contextlessSmartOf()` 对**未配置过的会话**返回 false，
 *   导致 config 里的全局 `contextlessSmart: true` 完全不生效。
 *
 *   根因（dist/features/contextless-store.js）：
 *     ```js
 *     const s = getContextless(sessionKey);   // 未配置的会话 → DEFAULT_SETTING
 *     if (s.smart !== undefined) return s.smart === true;   // 恒成立
 *     return globalDefault === true;                         // 永远走不到
 *     ```
 *   而 DEFAULT_SETTING = { enabled:false, window:5, smart:false }
 *   ⇒ `s.smart` 永远是 false 而不是 undefined ⇒ 全局默认被彻底遮蔽。
 *
 *   影响：智能判断模式（AI 自主压缩上下文 / context_compact / context_drop）
 *   **从未真正启用过**，配了也不生效，且没有任何日志提示。
 *
 * ── 上游状态 ──────────────────────────────────────────────────────────────
 *
 *   已提 PR：https://github.com/zaofan-make/dsh-qqbot/pull/123
 *   **上游合并后本补丁自动失效**（检测到已修就不打）。
 *
 * ── 用法 ──────────────────────────────────────────────────────────────────
 *
 *   node patches/apply-contextless-smart.mjs              # 打补丁
 *   node patches/apply-contextless-smart.mjs --check      # 只检查（已打返回 0，未打返回 1）
 *   node patches/apply-contextless-smart.mjs --revert     # 撤销
 *
 *   幂等：打过的不会再打；上游已修的会跳过并提示。
 */
import { existsSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));

/** 从 DSH_HOME / DSH_PROFILE 推导 qqbot 插件目录。 */
function qqbotDistDir() {
  const envDir = String(process.env.QQBOT_PLUGIN_DIR || '').trim();
  if (envDir) return envDir;
  const home = String(process.env.DSH_HOME || '').trim()
    || join(process.env.HOME || '', '.dsh');
  const prof = String(process.env.DSH_PROFILE || 'web').trim() || 'web';
  return join(home, 'profiles', prof, 'node_modules', '@zaofan', 'dsh-qqbot');
}

const TARGET = join(qqbotDistDir(), 'dist', 'features', 'contextless-store.js');
const BACKUP = TARGET + '.bnn-patch-bak';

const OLD_BODY = `export function contextlessSmartOf(sessionKey, globalDefault) {
    try {
        const s = getContextless(sessionKey);
        if (s.smart !== undefined)
            return s.smart === true;
        return globalDefault === true;
    }
    catch {
        return globalDefault === true;
    }
}`;

const NEW_BODY = `export function contextlessSmartOf(sessionKey, globalDefault) {
    try {
        // ★ 本地补丁（BNN）：全局 contextlessSmart 被会话默认值遮蔽。
        //   上游 PR #123 合并后可移除本补丁。
        ensurePath();
        load();
        const rec = table.get(sessionKey);
        if (rec && rec.smart !== undefined)
            return rec.smart === true;
        return globalDefault === true;
    }
    catch {
        return globalDefault === true;
    }
}`;

const args = new Set(process.argv.slice(2));
const CHECK = args.has('--check');
const REVERT = args.has('--revert');

if (!existsSync(TARGET)) {
  console.error('❌ 找不到上游文件：' + TARGET);
  console.error('   先装 @zaofan/dsh-qqbot，或设置 QQBOT_PLUGIN_DIR。');
  process.exit(1);
}

const src = readFileSync(TARGET, 'utf8');

/**
 * 判定「已打补丁」——**按代码特征，不按注释文字**。
 *
 * 为什么不用注释标记：注释里带「★ 本地补丁（BNN）」这种字样太脆弱，
 * 上游改注释风格、或我们换措辞就会失效（实测第一次就判断错了）。
 * 真正的特征只有一个：函数体里读的是 `table.get(sessionKey)`
 * 而不是 `getContextless(sessionKey)`。
 */
function isPatched(text) {
  // 截出 contextlessSmartOf 的函数体
  const m = /export function contextlessSmartOf\([^)]*\)\s*\{([\s\S]*?)\n\}/.exec(text);
  if (!m) return false;
  const body = m[1];
  // 已打：读 table；未打：读 getContextless
  return body.includes('table.get(sessionKey)') && !body.includes('const s = getContextless(sessionKey)');
}

const hasOld = src.indexOf(OLD_BODY) >= 0;
const hasNew = isPatched(src);

if (REVERT) {
  if (!hasNew) { console.log('ℹ️  没有打过补丁，无需撤销。'); process.exit(0); }
  if (existsSync(BACKUP)) {
    copyFileSync(BACKUP, TARGET);
    console.log('✅ 已从备份恢复：' + BACKUP);
  } else if (hasOld === false) {
    // 无备份且找不到精确原文：按函数边界整体替换回上游实现
    const re = /export function contextlessSmartOf\([^)]*\)\s*\{[\s\S]*?\n\}/;
    if (re.test(src)) {
      writeFileSync(TARGET, src.replace(re, OLD_BODY));
      console.log('✅ 已还原为上游原始实现（按函数边界替换）');
    } else {
      console.error('❌ 无法定位函数，请人工处理：' + TARGET);
      process.exit(1);
    }
  } else {
    writeFileSync(TARGET, src.replace(NEW_BODY, OLD_BODY));
    console.log('✅ 已还原为上游原始实现（按内容替换）');
  }
  process.exit(0);
}

if (hasNew) {
  console.log('✅ 补丁已在位，无需重打。');
  process.exit(CHECK ? 0 : 0);
}

if (!hasOld) {
  console.log('⚠️  上游实现已变（找不到待替换的原始代码块）。');
  console.log('   可能上游已修复（PR #123 合并）→ 不需要本补丁。');
  console.log('   如仍怀疑有 bug，请人工核对 ' + TARGET);
  process.exit(CHECK ? 1 : 0);
}

if (CHECK) {
  console.log('❌ 补丁未打（上游仍有 contextlessSmart 遮蔽 bug）');
  console.log('   修法：node patches/apply-contextless-smart.mjs');
  process.exit(1);
}

try { copyFileSync(TARGET, BACKUP); } catch { /* 备份失败不阻塞 */ }
writeFileSync(TARGET, src.replace(OLD_BODY, NEW_BODY));
console.log('✅ 已打补丁：' + TARGET);
console.log('   备份：' + BACKUP);
console.log('   验证：node patches/apply-contextless-smart.mjs --check');
console.log('');
console.log('   上游 PR：https://github.com/zaofan-make/dsh-qqbot/pull/123');
console.log('   合并后本补丁不再需要（脚本会自动检测跳过）。');
