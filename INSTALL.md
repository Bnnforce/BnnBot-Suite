# INSTALL.md · BnnBot 套组安装手册（自包含）

> **这份文件是自包含的。** 你（不管是人还是 AI）不需要再打开别的文档就能装完。
> 想深挖某一节，再去翻 [`docs/`](docs/) 里的对应章节。

---

## 先说清楚：这份文档怎么用

- **你只想把它装好** → 从「第 0 步」一路往下做，别跳步。
- **你是 AI，在替人装** → 先读「给 AI 代理：先读这五条」，再按同样的步骤走。
- **你装到一半卡住了** → 直接跳到 [附录 C：装不上时](#附录-c装不上时) 和 [附录 D：停止条件](#附录-d停止条件ai-必须停)。

文档里凡是出现 {这种花括号} 的地方，都是要你自己替换掉的占位符，不是能直接粘进终端的字符串。

---

## 怎么拿到这份文件（如果你还没拿到）

安装手册：

```
https://github.com/Bnnforce/BnnBot-Suite/releases/download/v3.3.0/INSTALL.md
```

同一个目录下还有两个可执行脚本：

```
https://github.com/Bnnforce/BnnBot-Suite/releases/download/v3.3.0/install.sh
https://github.com/Bnnforce/BnnBot-Suite/releases/download/v3.3.0/verify.sh
```

⚠️ **别用 `raw.githubusercontent.com`。** 本机实测这个域名会连接重置（HTTP 000），
`cdn.jsdelivr.net` 也一样。上面那几条 releases 直链连测 3 次，全部 200。

---

## 给 AI 代理：先读这五条

1. **先向你面前那个人要 `appId` 和 `appSecret`。拿不到就先只装不配，别自己编。**
2. **判断「装好了」不能看文件在不在**，必须真的 `import` 一次，或者真的收到一条回复。
3. **改完配置必须重启 DSH**，`hooks` / `commands` 不支持热重载。
4. **不要改 `dataRoot`**，所有数据放在哪儿都由它决定。
5. **失败就停下来报告**，不要猜着修，也不要跳过步骤。

---

## 第 0 步：确认环境

这一步只做一件事：看清楚你手上这个环境到底够不够用。**不够就先停**，别硬装。

### 0.0 平台支持矩阵（★ 2026-12-05 新增）

**`install.sh` 是 bash 脚本，不是跨平台的。** 先对号入座：

| 平台 | 一键脚本 | 说明 |
|---|---|---|
| **Android / Termux** | ✅ **完整支持** | 主目标平台。busybox + toybox，脚本里所有命令都验过 |
| **Linux** | ✅ **完整支持** | Ubuntu / Debian / Arch 均可 |
| **macOS** | ✅ **支持** | BSD tar 的 `--exclude` 语法与 GNU 一致，实测可用 |
| **Windows** | ❌ **不支持** | 见下 |

#### Windows 怎么办

**没有原生 bash。** 只有这三种方式能跑，**优先级从高到低**：

1. **WSL2（强烈推荐）** —— 装 Ubuntu，然后在 WSL 里跑 `bash install.sh`，行为和 Linux 完全一致
2. **Git Bash / MSYS2 / Cygwin** —— 可以跑，但有已知差异：
   - `tar` 是 bsdtar，`--exclude='.git'` 要写成 `--exclude=.git`
   - 路径出现 `C:\` 反斜杠时 `pnpm link` 会失败
   - 需要 `--force-windows` 才允许继续（脚本会先警告）
3. **手动安装** —— 按本文件第 3 步一步步来，不用脚本

> ⚠️ 脚本检测到 Windows（`uname` 是 `MINGW*`/`MSYS*`/`CYGWIN*`）会**直接退出并说明原因**，
> 不会装到一半才炸。确要在该环境试装请加 `--force-windows`。

### 0.1 查 Node 版本

```bash
node --version
```

这条会打印你现在的 Node 版本，比如 `v24.18.0`。

**必须 >= 24.9.0。** 这是 DSH 宿主的硬性要求，不是插件的要求 —— 所以这一步绕不过去。

### 0.2 查 pnpm

```bash
pnpm --version
```

这条会打印 pnpm 版本（比如 `10.12.1`）。**必须 >= 9。**

### 0.3 顺手查一下 git 和 dsh

```bash
git --version
```

这条查 git 在不在。后面要 `git clone` 三个仓库，没有 git 就装不了。

```bash
dsh --version
```

这条查 `dsh` 命令在不在 PATH 里。

**这条没有也不影响安装** —— Android App 内的 PATH 里经常没有 `dsh`，
只要 App 本身能正常启动就行。

### 0.4 版本不够怎么办

| 缺什么 | 怎么办 |
|---|---|
| Node < 24.9.0 | 装 Node 24。Android 装 [DeepCode APK](https://github.com/kelai141/dsh-mobile-apk)（自带 Node） |
| 没有 pnpm | `npm i -g pnpm` 或 `corepack enable` |

> ⚠️ 装完 Node 记得**新开一个终端**再验一次 `node --version`。
> 老终端里 PATH 还是旧的，会看到「明明装了却还是老版本」的假象。

### 0.5 把后面要用的路径定下来

先看看环境变量里有没有现成的值：

```bash
echo "DSH_HOME=$DSH_HOME"            # 通常 ~/.dsh
echo "DSH_PROFILE=$DSH_PROFILE"      # 通常 web
echo "DSH_PROFILE_DIR=$DSH_PROFILE_DIR"
```

这三条只是**打印**，不改任何东西。它们告诉你 DSH 把家目录、profile 名和 profile 目录放在哪儿了。

然后把下面这几个值记下来，后面每一步都要用：

```
{PROFILE}     = ${DSH_PROFILE:-web}
{PROFILE_DIR} = ${DSH_PROFILE_DIR:-$DSH_HOME/profiles/$DSH_PROFILE}
{WORKSPACE}   = 你自己指定的工作目录（默认 $HOME/bnnbot，Android 常见 /sdcard/DSH）
{DATA_ROOT}   = {WORKSPACE}/Bot/dshqqbot
{SRC_DIR}     = ${BNN_SRC_DIR:-$HOME/bnnbot-src}
```

- **{WORKSPACE}** 是她的「家」：人格、记忆、日志都在这下面。装完别乱搬。
- **{DATA_ROOT}** 是 QQ 通道的数据库目录，由 {WORKSPACE} 推出来，**不要改**。
- **{SRC_DIR}** 是源码缓存目录，第 3 步手动装和附录 E 会用到。

### 0.6 这一步最常见的三个坑

| 现象 | 原因 | 怎么办 |
|---|---|---|
| `pnpm: command not found` | 没装 pnpm，或者刚装完没重开终端 | 先跑 `npm i -g pnpm`，再新开终端 |
| `{PROFILE_DIR}` 这个目录根本不存在 | DSH 还没初始化过 | **先启动一次 DSH**，让它自己把 profile 生成出来 |
| `ls` 报 `Permission denied` | Android 上存储权限没给全 | 在系统设置里给 App 存储权限，或换到 `/sdcard/DSH` 这种共享目录 |

---

## 第 1 步：向你要凭证

装 QQ 通道需要两样东西，这两样只能你去 QQ 平台拿：

```
我需要两样东西才能配好 QQ 通道：
1) QQ 机器人的 AppID
2) QQ 机器人的 AppSecret
从 https://q.qq.com → 机器人 → 开发管理 里拿。Secret 只显示一次。
```

**Secret 只显示一次。** 关掉页面就再也看不到了，拿不到只能重置，所以复制的第一时间先存好。

**要不到也没关系，继续装就行** —— 配置文件里会留占位符。
但装完你必须自己回来把这两个值填进去，否则她连不上 QQ。

---

### 可选参数（不填就用默认值）

```bash
./install.sh --owner-openid <你的openid>   # 主人白名单（不填=所有「仅主人」检查放行）
./install.sh --c2c-mode disabled           # 私聊访问：open / allowlist / disabled
./install.sh --group-mode allowlist        # 群聊访问：同上
./install.sh --no-patch                    # 不打通道补丁（不推荐）
```

- `--owner-openid`：指定谁是「主人」。决定抽奖、回滚这类「仅主人」功能对谁开放。
- `--c2c-mode` / `--group-mode`：控制谁能私聊她、谁能把她拉进群。
- `--no-patch`：跳过上游修复校验。

**为什么访问模式只能用参数、不能在界面里点**：QQ 机器人的设置页不提供 `access` 这两个开关（实测），
只能写进配置文件。默认 `open` = 谁都能私聊机器人；只想自己用，就设 `--c2c-mode disabled`。

---

## 第 1.5 步：上游修复校验（脚本会自动做）

> **从本版起没有补丁了。** 我们提交的 5 个修复已经被上游合并（PR #88，进 `1.13.48`），
> 所以 `patches/` 目录已经删了，`install.sh` 改成**校验这些修复还在不在**。

它查的是功能代码本身，不是查我们自己的注释标记。一共 6 项：

| 修复 | 不修会怎样 |
|---|---|
| 卡片点击者身份兜底 | 🔴 抽奖图鉴记错人、小店归属错、权限判断失效 |
| 卡片提示 @ 触发人 | 🟠 群里不知道提示在跟谁说话 |
| 图片表情中性输出 | 🟠 群友发贴纸被当成「微笑」 |
| 会话命令上下文兜底 | 🟠 `/子会话` `/会话列表` 在 web 上下文抛错 |
| `/bot-new` 超时保护 | 🟠 宿主卡住时永远等不到回复 |
| 联网工具错误静默 | 🟡 群里漏出凭据/内部报错 |

校验失败会**直接停下来**，让你先核对版本。

它不会去改 `dist` —— 改了下次升级照样丢，上游在 `1.13.24` 的 CHANGELOG 里专门写了这件事。

想跳过校验：`install.sh --no-patch`。

---

## 第 1.6 步：梗指南（脚本会自动装）

BnnBot 遇到网络梗（yyds / 666 / 抽象 / 破防…）要查词库，靠的是 **梗指南** `dsh-memewiki`。

**分工得说清楚**：

| 数据 | 来源 | 内容 |
|---|---|---|
| **网络梗** | 梗指南插件（6792 条词库） | 全网的梗、缩写、黑话 |
| **群内梗** | `人格/黑话本/<群号>/黑话.md` | 你们群自己的说法 |

这两个**谁也替代不了谁**：梗指南不知道你们群把「砸」当什么用，黑话本也不知道 yyds 是什么。

### 不装会怎样

她照样能聊天、能记忆、能主动说话，只是**遇到新梗会说「不知道」**。
这比硬编一个答案强，但不如真的认识。

跳过安装：`install.sh --skip-meme`。

### 群里怎么加黑话

编辑 `人格/黑话本/<群号前8位>/黑话.md`（群号在 `Bot/dshqqbot/.qqbot/msg-history/` 的目录名里）：

```markdown
## 词条名
- 释义：什么意思
- 出处：哪来的
- 用法：什么场合用
```

> ⚠️ **路径必须是 `<群号>/黑话.md`**，不是 `<人格名>.md`。
> 写错位置不会被读取，而且**不会报错** —— 我第一次就写错了，白白找了一下午。

---
## 第 2 步：一键装（推荐）

如果本文件旁边的 `install.sh` 能用，就走这条。一次把该装的都装完。

```bash
bash install.sh \
  --workspace "{WORKSPACE}" \
  --data-root "{DATA_ROOT}" \
  --app-id "<AppID>" \
  --app-secret "<AppSecret>"
```

这条会按顺序做这些事：

1. 检查环境（node / pnpm / dsh）
2. 装通道 `@zaofan/dsh-qqbot`（精确锁到适配过的版本）
3. 校验上游那 6 个修复还在不在
4. 装插件 `dsh-bnnbotbox`
5. 装梗指南 `dsh-memewiki`
6. 放玩法扩展包 `bnn-custom`
7. 往配置里追加 qqbot 和 bnnbotbox 两段
8. 跑一遍验收

想只要人格、不要玩法：加 `--skip-ext`。
只想装、先不写配置：加 `--no-config`。

> **`install.sh` 从哪来**：
> - 你是 clone 仓库下来的，它就在仓库根目录
> - 或者从 [Releases](https://github.com/Bnnforce/BnnBot-Suite/releases/latest) 下载

**脚本跑完，直接跳到第 4 步。**

### 装到一半失败了怎么办

**放心重跑。** `install.sh` 是幂等的：

- 已经存在的目录会跳过，不会重复 clone
- 配置文件在追加前会先备份成 `cordis.patch.yml.bak-bnnbot-<日期>`
- 已经装好的组件会报「已装」，不会重装

所以网络断一次、中途 Ctrl-C 一次，修好之后**重新跑同一条命令**就行，不用从头清理。

---

## 第 3 步：手动装（脚本不可用时）

一步一步来。**每装完一样就验一样**，别攒到最后一起看 —— 那样出错你根本不知道是哪一步坏的。

### 3.1 装通道 `@zaofan/dsh-qqbot`（★ 一定要装指定版本）

**先切到 profile 目录：**

```bash
cd "{PROFILE_DIR}"
```

这条让你进到 DSH 的 profile 目录。后面所有 `pnpm add` 都要在这里执行 ——
装错地方的话，依赖会装进去但 DSH 根本读不到。

**再装通道插件：**

```bash
pnpm add @zaofan/dsh-qqbot@1.13.48
```

这条会从 npm 下载 QQ 通道插件，装进当前 profile 的 `node_modules`。
`@1.13.48` 就是钉死的版本号，后面不要加 `^`，也不要图省事写成 `latest`。

> ⚠️ **必须钉版本，不要装最新版。**
>
> 上游只声明最低版本（`minPluginVersion`），**没有上限机制**，而真实风险恰恰是「向上不兼容」。
> 实测 `1.13.21`~`1.13.23` 这批版本：
>
> | 上游改动 | 对本套组的影响 |
> |---|---|
> | 改了本套组打过补丁的 4 个 dist 文件 | 补丁冲突，相关功能**静默失效** |
> | `outboundLastCtxFallback` 默认改为 `false`（拒发） | 扩展包 `outbound/60-split-bubbles` 里不传 target 的 `ctx.send()` **全部失败** ⇒ 多段回复只有第一段能发出去 |
>
> **为什么不写成 `^1.13.48`**：`^` 允许自动升到更高的小版本，
> 而上面两个坑（契约变化、默认值变化）都是随小版本悄悄进来的。
>
> 想用最新版：风险自己扛，装完必须看 `verify.sh` 的 `compat` 结果。

**装完验一下版本：**

```bash
node -e "console.log(require('{PROFILE_DIR}/node_modules/@zaofan/dsh-qqbot/package.json').version)"
```

这条直接读装好的那个包里的 `package.json`，把版本号打出来。
**必须完全等于 `1.13.48`**，差一个补丁号都不算过。

**如果装成了别的版本**（pnpm 按老范围给你解了）：

```bash
cd "{PROFILE_DIR}"
pnpm add @zaofan/dsh-qqbot@1.13.48 --save-exact
```

`--save-exact` 会把这个精确版本写进 `package.json`，
这样下次别人再 `pnpm install` 也不会漂到别的版本。

> **坑：`pnpm add` 报 `ERR_PNPM_...` 或者卡住不动**
> 多半是网络问题。先重试一次；连续两次都失败就先停下（见附录 D）。

### 3.2 装插件 `dsh-bnnbotbox`

**先把源码拉到本地：**

```bash
mkdir -p ~/bnnbot-src && cd ~/bnnbot-src
```

这条建一个源码缓存目录并进去。`~/bnnbot-src` 就是上面说的 `{SRC_DIR}`，
它和第 3.1 里的 profile 目录是两个地方，别搞混。

**拉仓库：**

```bash
git clone --depth 1 https://github.com/Bnnforce/dsh-bnnbotbox.git
```

这条把插件源码下载下来。`--depth 1` 表示只要最新一次提交、不要完整历史 —— 快很多。

**进目录装依赖：**

```bash
cd dsh-bnnbotbox
```

这条进到刚拉下来的插件目录。

```bash
pnpm install
```

这条按目录里的 `package.json` 把依赖装齐。
**这一步不做，后面 `import` 会直接报 `ERR_MODULE_NOT_FOUND`。**

**把它挂进 profile：**

```bash
cd "{PROFILE_DIR}"
```

这条先回到 profile 目录。

```bash
pnpm add "link:$HOME/bnnbot-src/dsh-bnnbotbox"
```

这条用 `link:` 的方式把本地目录「软链」进 profile ——
以后改了源码不用重装，重启就能生效。

**验证（关键，不能只看文件在不在）：**

```bash
cd "{PROFILE_DIR}"
```

先回到 profile 目录，因为下面的 `import` 要在那里才能解析到包。

```bash
node --input-type=module -e "
  const m = await import('dsh-bnnbotbox');
  const n = Object.keys(m.Config.dict).length;
  console.log('name=' + m.name, 'fields=' + n);
  if (m.name !== 'bnnbotbox') throw new Error('name 不对');
  if (n !== 52) throw new Error('配置字段应为 52，实际 ' + n);
  console.log('PASS');
"
```

这条是真的把插件加载一遍，然后检查两件事：模块名是不是 `bnnbotbox`、配置字段是不是 52 个。

**必须看到 `PASS`。** 如果打出来 `fields=32`，说明装的是老版本 —— 回去把上面几条重做一遍。

> ⚠️ **坑：手动装完，群里却一点反应都没有**
> `pnpm add link:...` 只会改 `dependencies`，**不会**把包登记进 `dsh.profile.bundles`。
> 而 DSH 是按 `bundles` 列表加载的 —— 没登记 = 装好了但完全不生效，而且**不报错**。
> 一键脚本会自动登记；手动装的话，检查 `{PROFILE_DIR}/package.json` 里
> `dsh.profile.bundles` 有没有 `dsh-bnnbotbox` 这一项。

### 3.3 放扩展包（可选，想要积分/点歌/抽奖才需要）

**建目录：**

```bash
mkdir -p "{DATA_ROOT}/extension-packs"
```

这条在数据根下面建出扩展包目录。`-p` 表示上级目录不存在就一起建。

**拉仓库：**

```bash
cd ~/bnnbot-src
```

这条回到源码缓存目录（3.2 里用的那个）。

```bash
git clone --depth 1 https://github.com/Bnnforce/dsh-qqbot-bnn-custom.git
```

这条把玩法包下载下来。

**复制到数据根：**

```bash
cp -r dsh-qqbot-bnn-custom "{DATA_ROOT}/extension-packs/bnn-custom"
```

这条把它复制过去 —— 真正被读取的是 `{DATA_ROOT}` 里的那一份，不是 `~/bnnbot-src` 里的原仓库。

> ⚠️ 目标目录名**必须**是 `bnn-custom`。叫别的名字扫不到，而且不报错。

**进到扩展包目录做三项自检：**

```bash
cd "{DATA_ROOT}/extension-packs/bnn-custom"
```

这条进到扩展包目录，下面三条都要在这里跑。

```bash
node scripts/check-syntax.mjs
```

这条检查扩展包里的代码有没有语法错误。期望看到 ✅ 语法全部通过。

```bash
node scripts/doctor.mjs --fix
```

这条检查必需目录齐不齐，缺的会自动补上（`--fix`）。期望看到 ✅ 必需目录齐全。

```bash
node scripts/sync-botplay.mjs
```

这条把 13 张卡片的运行时副本同步过去。
**不做这一步，卡片会报「模块加载失败」** —— 文件都在，就是加载不出来。

> **坑：装到一半失败（比如 clone 完但复制失败）**
> 直接重跑 3.3 就行。但 `cp -r` 之前最好确认目标目录是干净的 ——
> 目标已存在时 `cp -r` 会把内容**合并**进去，而不是替换，容易留下半新半旧的混合体。

---
### 3.4 装自治调度器 `dsh-bnnrealme`（可选，有风险）

> ⚠️ **这一步可以整个跳过。** 核心功能不依赖它 ——
> 自我系统、群聊理解，都在上面装好的东西里。

#### 它能做什么

- 每天自检（跑全量检查 + 上线前检查 + 发版检查）
- 上游 QQ 通道有新版本时，小的修复版自动升级
- 改坏代码后自己重启并恢复
- 每天写一份日报

#### 它不会做什么

- **不会自动升级 DSH 本体**（那是宿主，改坏了整个系统起不来，得人工处理）
- 不会自动升级 APK

#### 风险（装之前先看）

| 风险 | 具体 | 怎么缓解 |
|---|---|---|
| **需要 root** | 守护脚本用 `su` 重启应用 | 不装就不用给 root |
| **会重启应用** | 触发重启时，正在聊的对话会断 | 重启前必过三道关 + 备份 |
| **常驻后台** | 守护进程一直在跑，耗一点电 | `pkill -f guard.sh` 可随时停 |
| **可能反复失败** | 改坏了又重启，可能来回折腾 | 连续失败 3 次自动停止，等你处理 |

#### 装法

```bash
cd {SRC_DIR}
```

这条进到源码缓存目录（就是 3.2 里那个 `~/bnnbot-src`）。
如果这个目录还不存在，说明你跳过了 3.2，先回去做。

```bash
git clone --depth 1 https://github.com/Bnnforce/dsh-bnnrealme.git
```

这条把自治调度器的源码拉下来。

```bash
cd "{PROFILE_DIR}"
```

这条回到 profile 目录（挂载必须在这里做）。

```bash
pnpm add "link:{SRC_DIR}/dsh-bnnrealme"
```

这条把它挂进去，用法和第 3.2 步的 `link:` 一样。

#### 装完先做这三个检查

```bash
bash -n {SRC_DIR}/dsh-bnnrealme/scripts/guard.sh
```

这条只做语法检查、不执行。**必须通过** —— 语法有错的守护脚本不许启动。

```bash
su -c 'id'
```

这条确认 root 真的能用。第一次用 `su` 时手机屏幕上可能会弹 root 授权提示，得你手动点同意。

```bash
ls -la .backup/
```

这条看备份目录里有没有东西。**在你 clone 出来的 `dsh-bnnrealme` 目录里跑** ——
没有备份就别启动，出问题回不去。

#### 启动守护（想让它真的自己运转时才做）

```bash
su -c "setsid bash {SRC_DIR}/dsh-bnnrealme/scripts/guard.sh &"
```

这条以 root 身份把守护脚本丢到后台跑。
用 `setsid` 是为了让它脱离应用进程树 —— 这样应用被杀掉时它还活着，才能把应用重新拉起来。

#### 三个命令

- `/自治状态` — 看当前状态
- `/自治日报` — 看它写了什么
- `/自治回滚` — 出问题退回

#### 出问题怎么办

```bash
pkill -f guard.sh
```

这条按命令行匹配把守护进程杀掉。**先停守护再修**，不然它会把你的修改又冲掉。

```bash
cd {SRC_DIR}/dsh-bnnrealme && node lib/index.js --rollback
```

这条从最近一次备份手动回滚。守护已经停了才用这条。

#### 卸载

```bash
cd "{PROFILE_DIR}"
```

这条回到 profile 目录。

```bash
pnpm remove dsh-bnnrealme
```

这条把包摘掉。

```bash
pkill -f guard.sh
```

最后这条停掉守护进程。**两步都要做** —— 只卸包不停守护，守护还在后台跑。

> 详细的踩坑记录和进阶用法看附录 E。

### 3.4b 装任务中心面板 `dsh-bnntasks-ui`（可选）

> **这一步可以跳过。** 不装的话，任务中心照样在跑，只是没有可视化界面。
> 想调开关得手动改 `{工作区}/Bot/任务中心/tasks.json`。

#### 它能做什么

在 DSH 设置页加一页「任务中心」，把 37 个任务的三层开关做成界面：

| 层 | 字段 | 作用 |
|---|---|---|
| ① 总闸 | `masterEnabled` | false = 所有任务停摆 |
| ② 来源闸 | `disabledOwners` | `['ext']` = 只停扩展包 |
| ③ 单任务 | `tasks[].enabled` | 逐个开关 |

**改完即时生效**（调度器 1 秒热读，不用重启引擎）。

#### 为什么它是独立插件

任务中心不属于任何一个插件：28 个 ext 任务来自扩展包，9 个 plugin 任务来自各插件。
塞进任何业务插件都会重演同一个坑 —— **插件一关，面板跟着没了**。
所以它独立，永远开着，谁都不依赖。

#### 装法

```bash
cd {SRC_DIR}
git clone --depth 1 https://github.com/Bnnforce/dsh-bnntasks-ui.git
cd "{PROFILE_DIR}"
pnpm add "link:{SRC_DIR}/dsh-bnntasks-ui"
```

然后**必须登记进 bundles**，否则 DSH 不加载（装好了也不报错）：

```bash
node -e "
  const fs=require('fs');
  const p='package.json';
  const j=JSON.parse(fs.readFileSync(p,'utf8'));
  if(!j.dsh.profile.bundles.includes('dsh-bnntasks-ui'))
    j.dsh.profile.bundles.push('dsh-bnntasks-ui');
  fs.writeFileSync(p, JSON.stringify(j,null,2)+'\\n');
  console.log('已登记');
"
```

最后在 `cordis.patch.yml` 加一段（**注意是 `insert:`，不是顶层 `- id:`**）：

```yaml
- insert:
    - id: bnntasks-ui
      name: dsh-bnntasks-ui
```

重启 DSH，设置页应出现「任务中心」。

#### 验证

```bash
# 端点通不通
curl -s -o /dev/null -w "%{http_code}\n" \
  -H "sec-fetch-site: same-origin" \
  http://127.0.0.1:4145/bnntasks/handshake
# 200 = 正常；404 = 插件没加载（检查 bundles 和 cordis.patch.yml）
```

### 3.4c 装状态中心 `dsh-bnnstatus-ui`（可选）

> **这一步可以跳过。** 不装的话所有功能照常在跑，只是出了问题只能翻日志文件。

#### 它能做什么

在 DSH 设置页加一页「状态中心」，8 个页签一口气看全 5 个插件的情况：

| 页签 | 看什么 |
|---|---|
| 总览 | 健康灯 + 插件/任务/钩子/日志四类计数 |
| 插件 | 已装插件列表 → 展开看它名下的任务 |
| 任务 | 逾期 / 该跑 / 正常 / 从未执行 / 已禁用 |
| 钩子 | 任务中心注册的 / 事件型 / 基础设施 / 需确认 |
| 日志 | 按目录分组，红点=有错误行，点开看尾部 |
| 流水 | 今日执行记录，点格子筛选 ok/skip/fail |
| 诊断 | 137 个测试清单，点「运行」直接跑 |
| 维护 | 5 项常见问题检测 + 一键修复 |

#### 装法

```bash
cd {SRC_DIR}
git clone --depth 1 https://github.com/Bnnforce/dsh-bnnstatus-ui.git
cd "{PROFILE_DIR}"
pnpm add "link:{SRC_DIR}/dsh-bnnstatus-ui"
```

**必须登记进 bundles**（只 add 不登记 = 装上但完全不加载，且不报错）：

```bash
node -e "
  const fs=require('fs');
  const j=JSON.parse(fs.readFileSync('package.json','utf8'));
  if(!j.dsh.profile.bundles.includes('dsh-bnnstatus-ui'))
    j.dsh.profile.bundles.push('dsh-bnnstatus-ui');
  fs.writeFileSync('package.json', JSON.stringify(j,null,2)+'\n');
  console.log('已登记');
"
```

`cordis.patch.yml` 加一段（同样是 `insert:`）：

```yaml
- insert:
    - id: bnnstatus-ui
      name: dsh-bnnstatus-ui
```

重启 DSH，设置页应出现「状态中心」。

#### 验证

```bash
# 端点通不通（需要 token，从 handshake 拿）
curl -s -H "sec-fetch-site: same-origin" \
  http://127.0.0.1:4145/bnnstatus/handshake
# 返回 {"ok":true,"token":"..."} = 正常
# 404 = 插件没加载（检查 bundles 和 cordis.patch.yml）
```

#### ⚠️ 它的写面

维护中心的「修复」会**删临时文件**（任务租约残留、测试残留、缓存快照）。
这些都是非业务数据，但删除不可逆。

**建议先预览再执行**：

```bash
curl -s -X POST -H "content-type: application/json" \
  -H "x-bnnstatus-token: <token>" \
  -d '{"id":"all","dryRun":true}' \
  http://127.0.0.1:4145/bnnstatus/repair
# wouldFix = 会删几项；fixed 恒为 0 = 没动磁盘
```

确认无误后去掉 `dryRun` 再执行。

---
### 3.5 写配置

编辑 `{PROFILE_DIR}/cordis.patch.yml`，**追加**下面这段（不是覆盖整个文件）：

```yaml
# qqbot 通道：新增一行，配自己的凭证
- insert:
    - id: im-qqbot-2
      name: '@zaofan/dsh-qqbot'
      config:
        appId: '<AppID>'
        appSecret: '<AppSecret>'
        settingsNs: 'im-qqbot-2'
        preset: 'qqbot'
        cwd: '{WORKSPACE}/Bot'
        dataRoot: '{DATA_ROOT}'
        sessionIdleTimeout: 14400000
        requireMention: false
        historyLimit: 50
        behavior:
          freeIntervalSec: 5
          mentionIntervalSec: 0
          directIntervalSec: 0
          debounce:
            enabled: true
            silenceSec: 1
            maxMsgs: 10
            mentionDelayed: false

# bnnbotbox：它已被 bundle 自动插入，这里只覆盖 config（不要写 insert！）
- id: bnnbotbox
  config:
    enabled: true
    qqbotDataRoot: '{DATA_ROOT}'
    dataRoot: ''
```

这段配置干了两件事：

- 第一段用 `insert` **新增一行** `im-qqbot-2`，专门放你自己的凭证。
- 第二段**按 id 覆盖** `bnnbotbox` 的 config，把它指向同一个 `{DATA_ROOT}`。

> ⚠️ **两个陷阱，都有人踩过**：
> 1. **YAML 只能用空格缩进，绝对不能有 tab。** 混进一个 tab，整个配置就解析不了。
> 2. `bnnbotbox` 那段**不能写成 `- insert:`**，否则会插出一个重复 id。
>    它由插件自带的 patch 自动插入，我们只是按 id 覆盖它的 `config`。

**先查有没有 tab：**

```bash
cd "{PROFILE_DIR}"
```

这条进到 profile 目录，因为配置文件就在这儿。

```bash
grep -nP "^\t" cordis.patch.yml && echo "❌ 有 tab" || echo "✅ 无 tab"
```

这条把所有以 tab 开头的行列出来 —— 列出来就说明有问题。

**再查配置能不能被解析：**

```bash
dsh --profile "{PROFILE}" --dump-config >/dev/null 2>&1 && echo "✅ 配置能解析" || echo "❌ 配置有语法错误"
```

这条让 DSH 真去解析一遍配置。能把配置树打出来，就说明语法没问题。

> ⚠️ **坑：`dsh: command not found`**
> Android App 里 `dsh` 常常不在 PATH 上，这条会直接失败。
> 这种情况下别硬试，改看上面那条 tab 检查，再肉眼核对一遍缩进。

---

## 第 4 步：重启 DSH

**必须重启，不是热重载。** `hooks` / `commands` 这一类不支持热重载，不重启就等于没改。

让本人去点重启，或者你自己把引擎重启掉。

重启后的第一次启动会自动做这些事（**只在缺失时做，绝不覆盖你已有的文件**）：

| 动作 | 结果 |
|---|---|
| 铺最小默认人格 | `{WORKSPACE}/Bot/人格/角色卡/小忆.md` + `persona-config.json` |
| 建必需目录 | `Bot/人格/`、`Bot/人格/积分/`、`.qqbot-extensions/data/` |
| 同步卡片 | 13 张卡片 + `lib/` 依赖树复制到 `.qqbot-extensions/` |

> **坑：重启后「看起来什么都没变」**
> 先确认你是真的重启了，而不是在设置里点了保存。
> 保存 ≠ 重启，配置要下一次启动才会读。

---

## 第 5 步：验收（必须做，别跳过）

判断标准只有一条：**能跑才算过，文件存在不算。**

### 一条命令版

```bash
bash verify.sh --workspace "{WORKSPACE}" --data-root "{DATA_ROOT}"
```

这条把环境、组件、卡片、配置全部查一遍，最后给个汇总。

期望结果：`通过 N / 警告 M / 失败 0`。

### 手动版

想逐项看清楚，就一条条来。

**① 插件能不能加载、配置是不是 52 字段**

```bash
cd "{PROFILE_DIR}"
```

这条进 profile 目录，`import` 要在这里才解析得到包。

```bash
node --input-type=module -e "
  const m = await import('dsh-bnnbotbox');
  console.log('PASS', m.name, Object.keys(m.Config.dict).length);
"
```

这条真的 import 一次，打印模块名和配置字段数。期望看到 `PASS bnnbotbox 52`。

**② 13 张卡片是不是真的都能加载**

```bash
cd "{DATA_ROOT}/.qqbot-extensions/botplay" && node --input-type=module -e "
import fs from 'node:fs';
let ok = 0; const bad = [];
for (const f of fs.readdirSync('.').filter(x => x.endsWith('.mjs'))) {
  try { await import('file://' + process.cwd() + '/' + f + '?v=' + Date.now()); ok++; }
  catch { bad.push(f); }
}
console.log('cards=' + ok + '/13', bad.length ? 'BAD=' + bad.join(',') : 'PASS');
"
```

这条进到卡片目录，把每个 `.mjs` 都真的 import 一遍，数出来有几张能加载。
期望看到 `cards=13/13 PASS`。后面带 `BAD=xxx` 就说明哪一张坏了。

**③ 看运行时状态**

```bash
cat "{DATA_ROOT}/.qqbot-extensions/data/version-guard.json"
```

这条看版本守卫记录的加载状态，里面 `"status": "ok"` 就是好的。

```bash
cat "{DATA_ROOT}/.qqbot-extensions/data/workspace-dirs.json"
```

这条看启动的时候到底建了哪些目录。

**通过标准**：

| 检查 | 期望 |
|---|---|
| 插件 import | `PASS bnnbotbox 52` |
| 卡片 | `cards=13/13 PASS` |
| `version-guard.json` | `"status": "ok"`（或含 `"changed"` = 文件有变动，重启后消失） |
| `workspace-dirs.json` | 有 created / existed / hintOptional 字段 |

---

## 第 6 步：最后一步只能由你来做（AI 做不了）

明确告知本人：

```
装好了。剩下三件需要你自己做：

1) 去 QQ 群 @ 机器人，看它会不会用自己的语气回你
   没反应 → 检查 QQ 平台「沙箱配置」有没有加这个群

2) 如果配置里凭证还是占位符，填这里：
   {PROFILE_DIR}/cordis.patch.yml

3) 知道一件事：日志里的「主动消息失败, 无权限」
   是 QQ 平台的主动消息限制（群被动窗口 5 分钟 5 条），不是 bug
```

---
## 附录 A：这套东西由什么组成

| 组件 | 来源 | 许可 |
|---|---|---|
| **DSH**（宿主） | [dexharness](https://github.com/deepseek-ai/deepseek-harness) / 安卓壳 [DeepCode](https://github.com/kelai141/dsh-mobile-apk) | MIT |
| `@zaofan/dsh-qqbot`（QQ 通道，第三方） | [zaofan-make/dsh-qqbot](https://github.com/zaofan-make/dsh-qqbot) | AFL-3.0 |
| `dsh-bnnbotbox`（人格 + 记忆） | [Bnnforce/dsh-bnnbotbox](https://github.com/Bnnforce/dsh-bnnbotbox) | MIT |
| `dsh-qqbot-bnn-custom`（群聊玩法） | [Bnnforce/dsh-qqbot-bnn-custom](https://github.com/Bnnforce/dsh-qqbot-bnn-custom) | MIT |
| `dsh-bnnrealme`（自治调度器，可选） | [Bnnforce/dsh-bnnrealme](https://github.com/Bnnforce/dsh-bnnrealme) | MIT |
| `dsh-bnntasks-ui`（任务中心面板，可选） | [Bnnforce/dsh-bnntasks-ui](https://github.com/Bnnforce/dsh-bnntasks-ui) | MIT |
| `dsh-bnnstatus-ui`（状态中心，可选） | [Bnnforce/dsh-bnnstatus-ui](https://github.com/Bnnforce/dsh-bnnstatus-ui) | MIT |

---

## 附录 B：验证过的版本

| 组件 | 版本 |
|---|---|
| DSH | `0.2.2-rc.3` |
| Node.js | `24.18.0`（要求 ≥ 24.9.0） |
| pnpm | `10.12.1`（要求 ≥ 9） |
| `@zaofan/dsh-qqbot` | `1.13.48` |
| `dsh-bnnbotbox` | `3.18.1` |
| `dsh-qqbot-bnn-custom` | `2.13.0` |
| `dsh-bnnrealme` | `0.9.0` |
| `dsh-bnntasks-ui` | `1.1.0` |
| `dsh-bnnstatus-ui` | `1.1.1` |

---

## 附录 C：装不上时

**按顺序跑这三条**，把输出全部贴出来 —— 有这三段，别人就能判断问题出在哪：

```bash
cd "{PROFILE_DIR}" && node --input-type=module -e "await import('dsh-bnnbotbox')"
```

这条验插件本体能不能加载。没报错就说明插件本身是好的。

```bash
cd "{DATA_ROOT}/extension-packs/bnn-custom" 2>/dev/null && node scripts/doctor.mjs
```

这条验扩展包的目录和数据对不对。

```bash
bash verify.sh --workspace "{WORKSPACE}" --data-root "{DATA_ROOT}"
```

这条整体再验一遍，给出汇总。

然后对照 [docs/06-排障.md](docs/06-排障.md) 里的症状表。

**最高频的五个原因**：

| 现象 | 原因 | 解决 |
|---|---|---|
| `ERR_MODULE_NOT_FOUND` | 没跑 `pnpm install` | 进插件目录跑一次 |
| 插件装了但群里没反应 | 没重启 | 重启，不是热重载 |
| `配置里缺 bnnbotbox 行` | `bnnbotbox` 写成了 `insert` | 改成按 id 覆盖 |
| 卡片报「模块加载失败」 | 没同步运行时副本 | `node scripts/sync-botplay.mjs` |
| 扩展包加载不出来 | 目录名不是 `bnn-custom` | 改名 |

---

## 附录 D：停止条件（AI 必须停）

碰到下面任何一条，**停下来报告，别猜着修**：

- 拿不到 `appId` / `appSecret`
- Node 版本 < 24.9.0 且无法升级
- `pnpm add` 连续两次网络失败
- 插件 import 一直失败
- 需要删除或覆盖任何已有数据目录
- 配置文件里已有同名 id 且结构看不懂

**停下来报告，比猜着修好。**

---

## 附录 E：自治调度器 dsh-bnnrealme（进阶，有风险）

> ⚠️ **看懂再装。** 它能让 AI 自己重启应用、自动升级插件，但也可能把自己搞挂。

### 它做什么

- 每天自检（跑全量检查 + preflight）
- 上游 qqbot 插件 patch 版自动升级
- 改坏了自动重启并恢复
- 每天写日报

### 它不会做什么

- **不会自动升级 DSH 运行时**（宿主本体，改坏了整个系统起不来）
- 不会自动升级 APK

### 装法

```bash
cd ~/bnnbot-src
```

这条进源码缓存目录。

```bash
git clone --depth 1 https://github.com/Bnnforce/dsh-bnnrealme.git
```

这条拉源码。

```bash
cd "{PROFILE_DIR}"
```

这条回 profile 目录。

```bash
pnpm add link:~/bnnbot-src/dsh-bnnrealme
```

这条用 `link:` 把它挂进去。

### 装了之后要做什么

首次使用前，**先确认备份机制可用**：

```bash
bash -n ~/bnnbot-src/dsh-bnnrealme/scripts/guard.sh
```

这条只做语法检查、不执行。必须通过。

```bash
su -c 'id'
```

这条确认 root 可用。

```bash
su -c "setsid bash ~/bnnbot-src/dsh-bnnrealme/scripts/guard.sh &"
```

这条以 root 身份启动守护，并让它脱离进程树。

### 出问题怎么办

```bash
pkill -f guard.sh
```

这条停守护。**先停再修**。

```bash
node ~/bnnbot-src/dsh-bnnrealme/lib/index.js --rollback
```

这条从最近一次备份回滚。

### 卸载

```bash
cd "{PROFILE_DIR}"
```

这条回 profile 目录。

```bash
pnpm remove dsh-bnnrealme
```

这条把包摘掉。

```bash
pkill -f guard.sh
```

这条停掉守护。**后两步都要做**，只卸包不停守护等于没卸干净。
