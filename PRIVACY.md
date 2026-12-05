# 隐私声明

> 最后更新：2026-12-06

## 本仓库是什么

**BnnBot 套组是一个部署总入口**，只包含：

- 📄 安装文档（INSTALL.md / AGENT.md）
- 🔧 安装脚本（install.sh / verify.sh）
- 📋 版本清单（manifest.json）

**它不含任何可执行的实际服务。**

## 本仓库不收集什么

- ❌ 不上传任何数据
- ❌ 不收集用户信息
- ❌ 不包含统计/埋点
- ❌ 安装脚本不上传任何内容

## 安装脚本做什么

| 脚本 | 行为 | 网络 |
|---|---|---|
| `install.sh` | 装依赖、写配置、登记 bundle | 只访问 GitHub / npm（拉包） |
| `verify.sh` | 只读检查，**不改任何东西** | 无 |

**两个脚本都不会把你的 AppID/AppSecret 发到任何地方。**
凭证只写进本机配置文件（`cordis.patch.yml`）。

## 装完之后，数据在谁那里

**全部在本机。** 各组件的隐私声明：

| 组件 | 隐私声明 |
|---|---|
| `dsh-bnnbotbox` | <https://github.com/Bnnforce/dsh-bnnbotbox/blob/main/PRIVACY.md> |
| `dsh-bnnrealme` | <https://github.com/Bnnforce/dsh-bnnrealme/blob/main/PRIVACY.md> |
| `dsh-qqbot-bnn-custom` | <https://github.com/Bnnforce/dsh-qqbot-bnn-custom/blob/main/PRIVACY.md> |
| `dsh-bnntasks-ui` | <https://github.com/Bnnforce/dsh-bnntasks-ui/blob/main/PRIVACY.md> |
| `@zaofan/dsh-qqbot`（第三方） | 见上游仓库 |

## 第三方

本套组装的是**第三方软件**（QQ 通道、DSH 宿主）。它们的隐私行为不由本套组控制。

详见 [THIRD-PARTY.md](THIRD-PARTY.md)。

## 联系

<https://github.com/Bnnforce/BnnBot-Suite/issues>
