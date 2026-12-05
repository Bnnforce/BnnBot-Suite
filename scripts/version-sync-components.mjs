/**
 * version-sync-components — 组件版本的单一来源同步
 *
 * ★ 2026-12-05 新增。为什么要单独一个模块：
 *
 *   原有的 sync-version.mjs **只同步套组版本链接**（releases/download/vX.Y.Z/），
 *   **完全不管组件版本**（qqbot 1.13.47 / box 3.15.0 / custom 2.11.0 / realme 0.8.0）。
 *
 *   实测事故：manifest 写 1.13.39，README 写 1.13.42，install.sh 写 1.13.45，
 *   真机跑的是 1.13.47 —— **四个数字各不相同**。
 *   照文档手动装的人，和跑 install.sh 的人，装出来的版本不一样。
 *
 * ── 设计 ──────────────────────────────────────────────────────────────────
 *
 *   唯一真相：manifest.json 的 components[].version
 *   同步目标：五份文档里的版本位（PROMPT / README / INSTALL / AGENT / checklist）
 *
 *   替换分四类，**从最确定到最保守**：
 *     ① `@zaofan/dsh-qqbot@1.2.3`        命令里的钉死版本 —— 最明确
 *     ② `| \`dsh-bnnbotbox\` | \`1.2.3\` |`   版本表行 —— 明确
 *     ③ `钉在 \`1.2.3\`` / `== 1.2.3`        说明性引用 —— 有守卫
 *     ④ 裸版本号                            —— **只在附近有组件包名时才改**
 *
 *   ⚠️ 绝不改动「历史叙述」：
 *       `1.13.25 起我们的修复已进上游`
 *       `1.13.21+ 改了 4 个补丁目标文件`
 *     这些版本号描述的是**过去**，改了就是篡改历史。判定靠 next 字符 + 上下文。
 */

/** 包名 → manifest 里的组件 id。 */
export const PKG_TO_ID = Object.freeze({
  '@zaofan/dsh-qqbot': 'qqbot-channel',
  'dsh-bnnbotbox': 'bnnbotbox',
  'dsh-bnnrealme': 'bnnrealme',
  'dsh-qqbot-bnn-custom': 'bnn-custom',
});

/** 正则转义。 */
function esc(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * 从 manifest 抽出「组件 id → 版本」映射。
 *
 * @param {object} manifest
 * @returns {Record<string,string>}
 */
export function componentVersionsOf(manifest) {
  const out = {};
  for (const c of (manifest && Array.isArray(manifest.components) ? manifest.components : [])) {
    const id = String(c && c.id ? c.id : '').trim();
    const v = String((c && (c.version || c.pinnedVersion)) || '').trim();
    if (!id || !/^\d+\.\d+\.\d+$/.test(v)) continue;
    out[id] = v;
  }
  return out;
}

/**
 * 把文档里的组件版本同步到 manifest 的当前值。
 *
 * @param {string} text  文档全文
 * @param {Record<string,string>} want  组件 id → 目标版本
 * @param {string[]} oldPool  已知旧版本号池（守卫式替换用）
 * @returns {{text:string, changes:Array<{from:string,to:string,kind:string}>}}
 */
export function syncComponents(text, want, oldPool) {
  let out = String(text || '');
  const changes = [];

  // ① 包名@版本（最明确）
  for (const [pkg, id] of Object.entries(PKG_TO_ID)) {
    const v = want[id];
    if (!v) continue;
    const re = new RegExp(esc(pkg) + '@(\\d+\\.\\d+\\.\\d+)', 'g');
    out = out.replace(re, function (m, oldV) {
      if (oldV === v) return m;
      changes.push({ from: pkg + '@' + oldV, to: pkg + '@' + v, kind: 'pkg' });
      return pkg + '@' + v;
    });
  }

  // ② 版本表行：| `pkg` | `1.2.3` |
  for (const [pkg, id] of Object.entries(PKG_TO_ID)) {
    const v = want[id];
    if (!v) continue;
    const re = new RegExp('(\\|\\s*`' + esc(pkg) + '`\\s*\\|\\s*`)(\\d+\\.\\d+\\.\\d+)(`\\s*\\|)', 'g');
    out = out.replace(re, function (m, pre, oldV, post) {
      if (oldV === v) return m;
      changes.push({ from: pkg + '→' + oldV, to: pkg + '→' + v, kind: 'table' });
      return pre + v + post;
    });
  }

  // ③④ 守卫式替换：裸版本号，只在附近有组件包名时改
  const wantValues = new Set(Object.values(want));
  const pkgNames = Object.keys(PKG_TO_ID);
  for (const oldV of oldPool) {
    if (!oldV || wantValues.has(oldV)) continue;
    // ── 守卫（四道，缺一不可）──────────────────────────────────────────────
    //
    //   ① **前后不能是 `v` 前缀** —— 这是最关键的一道。
    //      `v2.9.0` / `v2.8.0` 是**套组版本**（在 releases/download/vX.Y.Z/ 里），
    //      不是组件版本。不加这道会在 `<releases>/v2.9.0/` 里把 2.9.0 当成
    //      realme 的版本改成 0.8.0（实测踩过：`<releases>/v0.8.0/verify.sh`）。
    //
    //   ② 后面不能跟「起 / 以前 / 之前 / 时代 / +数字」—— 历史叙述
    //   ③ 后面不能跟 ` -> ` / `→` —— 版本变化对照表（`2.9.0 -> 2.11.0`）
    //   ④ 前面不能是 ` -> ` —— 同上（对照表左值）
    const re = new RegExp(
      '(?<![vV])'                                              // ① 前面不是 v
      + esc(oldV)
      + '(?!\\d)'                                             // ① 后面不是数字（防前缀匹配）
      + '(?!\\s*(?:起|以前|之前|时代|\\+\\d|->|\\u2192))' // ②③
      + '(?<!->\\s*)(?<!\\u2192\\s*)'                      // ④
      + '(?!\\s*/)',                                          // 后面不是 /（路径片段）
      'g',
    );
    out = out.replace(re, function (m, offset) {
      const ctx = out.slice(Math.max(0, offset - 80), offset + 30);
      // 附近必须有组件包名，或处于「钉在/钉死/==/等于」这类版本位表述
      const nearPkg = pkgNames.some(function (p) { return ctx.indexOf(p) >= 0; });
      const versionSlot = /(?:钉在|钉死|==|等于|必须)\s*`?$/.test(ctx);
      if (!nearPkg && !versionSlot) return m;
      // 选目标：**离版本号最近的那个包名**对应的版本。
      //   ⚠️ 不能取「上下文里第一个出现的包名」—— 表格一行有多个包名，
      //   取第一个会把 3.12.0（box 的）错误映射成 qqbot 的 1.13.47（实测踩过）。
      let target = '';
      let bestDist = Infinity;
      for (const [pkg, id] of Object.entries(PKG_TO_ID)) {
        if (!want[id]) continue;
        const at = ctx.lastIndexOf(pkg);
        if (at < 0) continue;
        const dist = ctx.length - (at + pkg.length);
        if (dist < bestDist) { bestDist = dist; target = want[id]; }
      }
      if (!target || target === oldV) return m;
      changes.push({ from: oldV, to: target, kind: 'bare' });
      return target;
    });
  }

  return { text: out, changes: changes };
}

export default { PKG_TO_ID, componentVersionsOf, syncComponents };
