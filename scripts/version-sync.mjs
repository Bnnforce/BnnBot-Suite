#!/usr/bin/env node
/**
 * version-sync.mjs —— 单一版本源同步（方案 §10.5 #1）
 *
 * 为什么需要（§2.12 实测）：四个仓库版本号散落在 5 个文件里，实测全部脱节：
 *   bnn-custom 的 package.json 是 2.4.0，CHANGELOG 停在 1.3.0。
 *   后果 = run-all-checks ⑤b 点名踩过的「Release 附件停在旧版」。
 *
 * 用法：
 *   node scripts/version-sync.mjs --check   # 只检查，不改（CI 用）
 *   node scripts/version-sync.mjs --apply   # 把版本推平到所有声明处
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const DEFAULT_REPOS_ROOT = resolve(HERE, "..", "..");

const args = process.argv.slice(2);
const APPLY = args.includes("--apply");

const problems = [];
const fixed = [];

const NL = String.fromCharCode(10);

function readJson(p) { try { return JSON.parse(readFileSync(p, "utf8")); } catch { return null; } }
function writeJson(p, j) { writeFileSync(p, JSON.stringify(j, null, 2) + NL, "utf8"); }

/** 检查/同步扩展包仓库。 */
function syncPack(dir) {
  const packFile = join(dir, "qqbot-pack.json");
  const pkgFile = join(dir, "package.json");
  const clFile = join(dir, "CHANGELOG.md");
  if (!existsSync(packFile)) return { skipped: "no-qqbot-pack.json" };

  const pack = readJson(packFile);
  if (!pack) return { error: "qqbot-pack.json 不是合法 JSON" };
  const version = String(pack.version || "").trim();
  if (!version) return { error: "qqbot-pack.json 缺 version" };

  const out = { version, changes: [] };

  // ① package.json 版本对齐
  const pkg = readJson(pkgFile);
  if (pkg && pkg.version !== version) {
    out.changes.push("package.json: " + pkg.version + " -> " + version);
    if (APPLY) { pkg.version = version; writeJson(pkgFile, pkg); fixed.push(pkgFile); }
    else problems.push(dir + ": package.json " + pkg.version + " ≠ " + version);
  }

  // ② peerDependencies 与 minPluginVersion 对齐
  const minPlugin = String(pack.minPluginVersion || "").trim();
  if (pkg && minPlugin && pkg.peerDependencies && pkg.peerDependencies["@zaofan/dsh-qqbot"]) {
    const want = ">=" + minPlugin;
    if (pkg.peerDependencies["@zaofan/dsh-qqbot"] !== want) {
      out.changes.push("peerDependencies: " + pkg.peerDependencies["@zaofan/dsh-qqbot"] + " -> " + want);
      if (APPLY) { pkg.peerDependencies["@zaofan/dsh-qqbot"] = want; writeJson(pkgFile, pkg); if (!fixed.includes(pkgFile)) fixed.push(pkgFile); }
      else problems.push(dir + ": peer " + pkg.peerDependencies["@zaofan/dsh-qqbot"] + " ≠ " + want);
    }
  }

  // ③ CHANGELOG 顶部版本条目
  if (existsSync(clFile)) {
    const txt = readFileSync(clFile, "utf8");
    const lines = txt.split(NL);
    const head = lines.find(function (l) { return /^##\s*\[[0-9]/.test(l); }) || "";
    if (head.indexOf(version) === -1) {
      out.changes.push("CHANGELOG 顶部缺 [" + version + "]");
      if (APPLY) {
        const today = new Date().toISOString().slice(0, 10);
        const idx = lines.findIndex(function (l) { return /^##\s*\[Unreleased\]/i.test(l); });
        const entry = "## [" + version + "] - " + today + NL + NL + "### 版本同步" + NL + NL + "- 由 version-sync.mjs 自动补齐" + NL;
        if (idx >= 0) lines.splice(idx + 1, 0, "", entry); else lines.unshift(entry, "");
        writeFileSync(clFile, lines.join(NL), "utf8");
        fixed.push(clFile);
      } else {
        problems.push(dir + ": CHANGELOG 顶部不是 " + version);
      }
    }
  }

  return out;
}

/** 检查/同步套组仓库。 */
function syncSuite(dir) {
  const mfFile = join(dir, "manifest.json");
  if (!existsSync(mfFile)) return { skipped: "no-manifest.json" };
  const mf = readJson(mfFile);
  if (!mf) return { error: "manifest.json 不是合法 JSON" };

  const out = { version: mf.version, changes: [] };
  const channel = String(mf.channelPlugin || "").trim();

  // ① channelPlugin 与 versions 对齐
  if (channel && mf.versions) {
    const v = mf.versions["@zaofan/dsh-qqbot"];
    if (v !== channel) {
      out.changes.push("versions[@zaofan/dsh-qqbot]: " + v + " -> " + channel);
      if (APPLY) { mf.versions["@zaofan/dsh-qqbot"] = channel; writeJson(mfFile, mf); fixed.push(mfFile); }
      else problems.push(dir + ": versions " + v + " ≠ channelPlugin " + channel);
    }
  }

  // ② 各组件 install.cmd 里钉的版本
  const comps = Array.isArray(mf.components) ? mf.components : [];
  for (const c of comps) {
    const cmd = (c && c.install && c.install.cmd) ? String(c.install.cmd) : "";
    const m = cmd.match(/@zaofan\/dsh-qqbot@([\d.]+)/);
    if (m && channel && m[1] !== channel) {
      out.changes.push("component[" + c.id + "].install.cmd: " + m[1] + " -> " + channel);
      if (APPLY) {
        c.install.cmd = cmd.replace(/@zaofan\/dsh-qqbot@[\d.]+/, "@zaofan/dsh-qqbot@" + channel);
        writeJson(mfFile, mf);
        if (!fixed.includes(mfFile)) fixed.push(mfFile);
      } else {
        problems.push(dir + ": component[" + c.id + "] 钉死 " + m[1] + " ≠ " + channel);
      }
    }
  }

  return out;
}

// ── 主流程 ──
const root = process.env.BNN_REPOS_ROOT || DEFAULT_REPOS_ROOT;
console.log("版本同步（" + (APPLY ? "APPLY" : "CHECK") + "）");
console.log("仓库根: " + root + NL);

// 扩展包
const packDir = join(root, "dsh-qqbot-bnn-custom");
if (existsSync(packDir)) {
  const r = syncPack(packDir);
  console.log("【扩展包 bnn-custom】" + (r.skipped || r.error || ("v" + r.version)));
  if (r.changes) for (const c of r.changes) console.log("  · " + c);
}

// 套组
const suiteDir = join(root, "BnnBot-Suite");
if (existsSync(suiteDir)) {
  const r = syncSuite(suiteDir);
  console.log("【套组 BnnBot-Suite】" + (r.skipped || r.error || ("v" + r.version)));
  if (r.changes) for (const c of r.changes) console.log("  · " + c);
}

// 插件
const plugins = ["dsh-bnnbotbox", "dsh-bnnrealme"];
for (const name of plugins) {
  const dir = join(root, name);
  if (!existsSync(dir)) continue;
  const pkg = readJson(join(dir, "package.json"));
  if (!pkg) continue;
  const clFile = join(dir, "CHANGELOG.md");
  let okCl = "（无 CHANGELOG）";
  if (existsSync(clFile)) {
    const head = readFileSync(clFile, "utf8").split(NL).find(function (l) { return /^##\s*\[[0-9]/.test(l); }) || "";
    okCl = head.trim();
    if (head.indexOf(pkg.version) === -1) {
      if (APPLY) {
        const lines = readFileSync(clFile, "utf8").split(NL);
        const today = new Date().toISOString().slice(0, 10);
        const entry = "## [" + pkg.version + "] - " + today + NL + NL + "### 版本同步" + NL + NL + "- 由 version-sync.mjs 自动补齐" + NL;
        const idx = lines.findIndex(function (l) { return /^##\s*\[Unreleased\]/i.test(l); });
        if (idx >= 0) lines.splice(idx + 1, 0, "", entry); else lines.unshift(entry, "");
        writeFileSync(clFile, lines.join(NL), "utf8");
        fixed.push(clFile);
        okCl = head.trim() + "（已补）";
      } else {
        problems.push(name + ": CHANGELOG " + (head.trim() || "无") + " ≠ v" + pkg.version);
      }
    }
  }
  console.log("【插件 " + name + "】v" + pkg.version + " | CHANGELOG " + okCl);
}

console.log("");
if (APPLY) {
  console.log(fixed.length ? ("✅ 已同步 " + fixed.length + " 个文件") : "✅ 无需改动");
} else {
  if (problems.length) {
    console.log("❌ 发现 " + problems.length + " 处不一致：");
    for (const p of problems) console.log("   · " + p);
    process.exitCode = 1;
  } else {
    console.log("✅ 版本一致");
  }
}
