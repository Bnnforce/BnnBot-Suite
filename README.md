# BnnBot 套组

![version](https://img.shields.io/badge/version-3.0.0-blue)
![license](https://img.shields.io/badge/license-MIT-green)
![components](https://img.shields.io/badge/components-5-blueviolet)


> 一个能被 AI 读懂、也能照着一步步做完的**部署总入口**。
>
> 想把 BnnBot 装到自己手机上跑起来？**从这里开始，按顺序读四篇文档就行。**
> 想直接丢给 DSH 让它自己装？把 [`AGENT.md`](AGENT.md) 给它。

---

## 这个套组是什么

BnnBot 不是一个包，是**三个仓库**配合跑起来的：

```
        ┌─────────────────────────────┐
        │  DeepSeek Harness (DSH)     │  ← 宿主：提供 AI 回合、工具、插件体系
        └──────────────┬──────────────┘
                       │
        ┌──────────────▼──────────────┐
        │  @zaofan/dsh-qqbot          │  ← QQ 通道插件（第三方，AFL-3.0）
        │  收发消息 / 卡片 / 命令      │     不在本套组，需另外装
        └──────────────┬──────────────┘
                       │
        ┌──────────────▼──────────────┐
        │  dsh-bnnbotbox              │  ← ① 人格 + 记忆插件（本套组）
        │  人格 / 情绪 / 记忆 / 心跳    │
        └──────────────┬──────────────┘
                       │
        ┌──────────────▼──────────────┐
        │  dsh-qqbot-bnn-custom       │  ← ② 群聊玩法扩展包（本套组）
        │  签到 / 抽签 / 结缘 / 场景    │
        └──────────────┬──────────────┘
                       │
        ┌──────────────▼──────────────┐
        │  dsh-bnnrealme              │  ← ③ 自治调度器（本套组，可选）
        │  自检 / 日报 / 自主建议      │
        └──────────────┬──────────────┘
                       │
        ┌──────────────▼──────────────┐
        │  dsh-bnntasks-ui            │  ← ④ 任务中心面板（本套组，可选）
        │  三层开关可视化 / 即时生效    │
        └──────────────┬──────────────┘
                       │
        ┌──────────────▼──────────────┐
        │  dsh-bnnstatus-ui           │  ← ⑤ 状态中心（本套组，可选）
        │  跨插件状态 / 维护排障        │
        └─────────────────────────────┘
```

| # | 仓库 | 是什么 | 必须装吗 |
|---|---|---|---|
| ① | [dsh-bnnbotbox](https://github.com/Bnnforce/dsh-bnnbotbox) | **人格 + 记忆**。有性格、记得住人、会主动说话 | ✅ **核心** |
| ② | [dsh-qqbot-bnn-custom](https://github.com/Bnnforce/dsh-qqbot-bnn-custom) | **群聊玩法**。11 张卡片：签到 / 抽签 / 猜拳 / 骰子 / 排行榜 / 抽奖 / 结缘 / 日历 / 来张图 / 人格切换 / 玩法总览 | 可选 |
| ③ | [dsh-bnnrealme](https://github.com/Bnnforce/dsh-bnnrealme) | **自治调度器**。每天自检、查上游更新、写日报、给 ② 提「该做什么」的建议 | 可选 |
| ④ | [dsh-bnntasks-ui](https://github.com/Bnnforce/dsh-bnntasks-ui) | **任务中心面板**。37 个任务的三层开关做成可视化界面，改完即时生效 | 可选 |
| ⑤ | [dsh-bnnstatus-ui](https://github.com/Bnnforce/dsh-bnnstatus-ui) | **状态中心**。跨插件汇总任务状态 / 钩子健康 / 诊断日志，附受限维护中心（8 个页签） | 可选 |
| — | **BnnBot 套组**（本仓库） | 部署文档 + 校验脚本 + 版本清单 | — |

**三件套一句话说清：**

- ① 是**她这个人**——性格、记忆、情绪、会自己开口
- ② 是**她玩什么**——群友能用的指令和卡片
- ③ 是**她怎么活下去**——自己发现坏了、自己查更新、自己提建议（③ 决策，② 执行）

> 只想要「会聊天、有性格」→ **只装 ①** 就够。
> 想让群友有东西玩 → 再装 ②。
> 想让她长期不用你管 → 再装 ③。

---

## 装完长什么样

<p align="center">
  <img src="docs/screenshots/03-chat.jpg" width="30%" alt="群聊对话：@她之后的自然回复">
  <img src="docs/screenshots/04-status.jpg" width="30%" alt="~ 状态：她的八维情绪">
</p>
<p align="center">
  <img src="docs/screenshots/02-play.jpg" width="26%" alt="~ 玩法：积分与工具卡片">
  <img src="docs/screenshots/01-diary.jpg" width="30%" alt="~ 日记：每天 22:30 自动写">
</p>

> 左上：自然对话 ｜ 右上：`/状态` 看情绪 ｜ 左下：`/玩法` 卡片 ｜ 右下：`/日记`

---

## ⚡ 想一句话装完

把下面这行丢给 DSH（或其他能跑命令的 AI）：

```
下载并读完 https://github.com/Bnnforce/BnnBot-Suite/releases/download/v3.5.0/INSTALL.md ，按它把 BnnBot 装好。装之前先问我要 QQ 机器人的 AppID 和 AppSecret；装完跑 verify.sh 验收，然后告诉我哪些验证过、哪些需要我自己做。
```

> 📌 **为什么用 `releases/download/v3.5.0/` 而不是 raw 链接**：
> 本机实测 `raw.githubusercontent.com` 和 `cdn.jsdelivr.net` 会连接重置（HTTP 000），
> 而 `releases/download/v3.5.0/` 连测 3 次全部 200。国内网络优先用这个。

| 文件 | 用途 |
|---|---|
| [`INSTALL.md`](INSTALL.md) | **自包含安装手册**（不依赖其他文档，人和 AI 都能照做） |
| [`install.sh`](install.sh) | 一键安装脚本（装通道 / 插件 / 扩展包 / 写配置 / 验收） |
| [`verify.sh`](verify.sh) | 只读验收脚本，随时可跑 |
| [`PROMPT.txt`](PROMPT.txt) | 现成的一行指令（含 5 种变体） |
| [`AGENT.md`](AGENT.md) | 给 AI 的严格执行规范（铁律 / 停止条件 / 回报格式） |
| [`manifest.json`](manifest.json) | 机器可读的版本与检查项 |
| [`checklist.md`](checklist.md) | 可勾选验收清单 |
| [`docs/07-文档同步待办.md`](docs/07-文档同步待办.md) | 文档之间还没对上的版本/路径（维护者账本） |

### 脚本用法

```bash
# 一键装（会问你要路径和凭证）
bash install.sh

# 非交互指定
bash install.sh --workspace /sdcard/DSH \
                --app-id <AppID> --app-secret <Secret>

# 只验收，不改任何东西
bash verify.sh --workspace /sdcard/DSH
```

---

## 从哪开始


按顺序读，每篇读完都有「怎么确认这步成功」：

| 顺序 | 文档 | 大概要多久 | 你会得到 |
|---|---|---|---|
| 1 | [环境准备](docs/01-环境准备.md) | 10 分钟 | DSH + Node + pnpm 就绪 |
| 2 | [安装](docs/02-安装.md) | 15 分钟 | 三个包挂进 DSH |
| 3 | [QQ 机器人平台](docs/04-QQ机器人平台.md) | 20 分钟 | 拿到 appId / appSecret，机器人能连上 |
| 4 | [配置](docs/03-配置.md) | 20 分钟 | 她真的会说话、记得人 |
| 5 | [测试验收](docs/05-测试验收.md) | 15 分钟 | 确认每一块都真的在工作 |

**排障**：[常见问题](docs/06-排障.md) —— 先查这里，90% 的问题都在。

**文档自己出问题**（版本对不上、路径不一致）：[文档同步待办](docs/07-文档同步待办.md)。

**想直接开干**：[验收清单](checklist.md) —— 可勾选，装一步划一步。

---

## 三句话说明白

1. **BnnBot = 一个住在 DSH 里的 AI 角色，通过 QQ 跟你群里的人聊天。**
2. **人格决定她是谁**（说话风格、记不记得事、会不会主动开口）。
3. **玩法扩展决定她能干什么**（签到、抽签、结缘、抽奖、发卡片）。

配置到位的话，装完之后你在群里 @ 她，她会用自己的性格回你，而且记得你上次说过什么。

---

## 装之前先想清楚（重要）

| 事项 | 说明 |
|---|---|
| **隐私** | 这个套组会记录群聊内容、群友昵称、生日、人物画像。**聊天内容会发给模型服务商**。详见 [dsh-bnnbotbox/PRIVACY.md](https://github.com/Bnnforce/dsh-bnnbotbox/blob/main/PRIVACY.md) |
| **素材要自备** | 曲库（mp3）、美图库、角色卡**都不在仓库里**（版权原因）。没有也能跑，只是对应玩法不可用 |
| **一个 QQ 号** | 需要去 [QQ 开放平台](https://q.qq.com) 注册一个机器人应用，个人开发者可申请 |
| **一台常开的机器** | 手机 / NAS / 小主机都行。**这台机器得一直开着**，关了她就不在线 |
| **要花钱** | 模型调用按 token 计费。用便宜模型一天几毛到几块 |
| **通道插件别乱升** | `@zaofan/dsh-qqbot` 钉在 `1.13.50`。5 个修复已从 1.13.25 起陆续合并进上游（PR #88），自那以后不再需要本地补丁 |

---

## 版本对应表

装之前对一下号，版本差太多会出各种诡异问题。

| 组件 | 本套组验证过的版本 | 说明 |
|---|---|---|
| **DSH** | `0.2.2-rc.3` | 插件要求 `>= 0.2.0-rc.2`。安卓装 [DeepCode APK](https://github.com/kelai141/dsh-mobile-apk) |
| **Node.js** | `>= 20`（实测 v24） | 必须 |
| **pnpm** | `>= 9` | 必须（npm 装 link 依赖会出问题） |
| `@zaofan/dsh-qqbot` | **`1.13.50`（钉死）** | ⚠️ 必须精确版本。上游只给下限没上限；1.13.25 起我们的修复已进上游，不再需要补丁 |
| 上游修复校验 | **6 项**（查功能代码） | install.sh / verify.sh 校验它们没被上游回退 |
| `dsh-bnnbotbox` | `3.22.0` | 含设置面板 5 处修复 + L1 总开关 |
| `dsh-qqbot-bnn-custom` | `2.23.0` | 含日记/编年史落盘修复 + 收流剔除思考块 + B站卡片降级 |
| `dsh-bnnrealme`（可选） | `0.9.1` | 自治调度器，默认不装（已归档，功能并入 bnnbotbox） |
| `dsh-bnntasks-ui`（可选） | `1.1.0` | **任务中心管理面板**。可视化调三层开关，独立插件不受业务开关影响 |
| `dsh-bnnstatus-ui`（可选） | `1.1.1` | **状态中心**。跨插件观测面板 + 维护中心，只读，不碰业务数据 |
| `silk-wasm`（可选） | `3.7.1` | 只有发语音条要用 |

---

## 所有仓库链接

| 仓库 | 地址 | 许可 |
|---|---|---|
| **BnnBot 套组**（本仓库） | <https://github.com/Bnnforce/BnnBot-Suite> | MIT |
| **dsh-bnnbotbox**（人格 + 记忆插件） | <https://github.com/Bnnforce/dsh-bnnbotbox> | MIT |
| **dsh-qqbot-bnn-custom**（群聊玩法扩展包） | <https://github.com/Bnnforce/dsh-qqbot-bnn-custom> | MIT |
| **dsh-bnntasks-ui**（任务中心管理面板） | <https://github.com/Bnnforce/dsh-bnntasks-ui> | MIT |
| **dsh-bnnstatus-ui**（状态中心） | <https://github.com/Bnnforce/dsh-bnnstatus-ui> | MIT |
| **dsh-bnnrealme**（自治调度器） | <https://github.com/Bnnforce/dsh-bnnrealme> | MIT |
| `@zaofan/dsh-qqbot`（宿主 QQ 插件，**第三方**） | <https://github.com/zaofan-make/dsh-qqbot> | AFL-3.0 |
| DeepSeek Harness 安卓壳 **DeepCode**（**第三方**） | <https://github.com/kelai141/dsh-mobile-apk> | MIT |
| DeepSeek Harness 本体（**第三方**） | <https://github.com/deepseek-ai/deepseek-harness> | MIT |

> ⚠️ `@zaofan/dsh-qqbot` 和 DSH 都是第三方作品，**不由本套组维护**。
> 本套组只负责「怎么把它们和 BnnBot 配到一起」。

---


## 发布怎么做（维护者）

**不要用 GitHub 网页手工建 release、手工传附件。** 已固化成脚本：

```bash
# 1. 改版本（manifest.json 是唯一真相，其余由脚本同步）
node scripts/sync-version.mjs --set 3.5.0

# 2. 预览会做什么
node scripts/release.mjs --dry-run

# 3. 真发布（建 release + 传 8 个必备附件）
node scripts/release.mjs --body 发布说明.md

# 4. 只补/重传附件（release 已存在时）
node scripts/release.mjs --assets-only --overwrite
```

**为什么必须用脚本**：v3.2.0 就是手工走 API 建的，**附件一个都没传**，
而 README / INSTALL 里的下载直链已指向它 ⇒ 三个链接全 404 ⇒
照文档装的人必然卡在第一步。

脚本有两道防线：

1. **发之前**：8 个必备附件缺一个 → 直接拒绝发布
2. **发之后**：重新拉一次 release 核对附件数，少一个就报「残的」

## 开发文档

| 文档 | 讲什么 |
|---|---|
| [架构职责边界](docs/架构职责边界.md) | 插件 vs 扩展包的职责划分 |
| [功能落地决策树](docs/功能落地决策树.md) | 新功能该放哪的 30 秒判断 |
## 许可

本仓库文档以 [MIT](LICENSE) 发布，随便用、随便改。
三个 BnnBot 相关仓库同样是 MIT。

---

## 一句话常见误解

| 你可能以为 | 实际 |
|---|---|
| 「这是个 QQ 机器人程序」 | 不是。它是个**插件**，跑在 DSH 里 |
| 「装完就能用」 | 还得去 QQ 开放平台建应用、拿 appId/appSecret |
| 「会自己找素材」 | 不会。曲库/美图库要你自己放 |
| 「装上就有很多人格」 | 只自带**一个最小人格**（小忆）。想要别人格要自己写 |
| 「它是免费云服务」 | 不是。你自己部署、自己付模型费 |

## 问题反馈

发现 bug 或有建议，请提 Issue：

<https://github.com/Bnnforce/BnnBot-Suite/issues>
