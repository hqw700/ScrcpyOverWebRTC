<p align="center">
  <a href="https://github.com/hqw700/ScrcpyOverWebRTC">
    <img src="logo.svg" width="130" height="130" alt="ScrcpyOverWebRTC Logo" />
  </a>
</p>

<h1 align="center">Scrcpy over WebRTC (穿云投屏)</h1>

<p align="center">
  <a href="https://hub.docker.com/r/buutuu/scrcpy-over-webrtc"><img src="https://img.shields.io/docker/pulls/buutuu/scrcpy-over-webrtc?style=flat-square&logo=docker" alt="Docker Pulls" /></a>
  <a href="https://hub.docker.com/r/buutuu/scrcpy-over-webrtc"><img src="https://img.shields.io/docker/image-size/buutuu/scrcpy-over-webrtc/latest?style=flat-square&logo=docker" alt="Docker Image Size" /></a>
  <a href="https://hub.docker.com/r/buutuu/scrcpy-over-webrtc"><img src="https://img.shields.io/badge/arch-amd64%20%7C%20arm64-blue?style=flat-square&logo=linux" alt="Architectures" /></a>
  <a href="https://github.com/hqw700/ScrcpyOverWebRTC"><img src="https://img.shields.io/github/stars/hqw700/ScrcpyOverWebRTC?style=flat-square&logo=github" alt="GitHub Stars" /></a>
  <a href="https://github.com/hqw700/ScrcpyOverWebRTC/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-green?style=flat-square" alt="License" /></a>
</p>

<p align="center">
  <b>中文</b> | <a href="README.en.md">English</a>
</p>

- 📖 **官方文档与部署指南**：[https://webrtc-phone.com/docs/](https://webrtc-phone.com/docs/)
- 📱 **Android 原生客户端**：[WebrtcPhone-Android](https://github.com/hqw700/WebrtcPhone-Android)
- ☁️ **PVE 原生云手机镜像**：[redroid-pve](https://github.com/hqw700/redroid-pve)

基于 WebRTC 与 Scrcpy 的低延迟私有云手机与真机远控方案，支持浏览器免客户端访问、桌面客户端与 Android 原生客户端。

<p align="center">
  <img src="screenshot/screenshot-pc.png" width="70%" />
  <img src="screenshot/screenshot-phone.jpg" width="20%" />
</p>

## 1. 核心特性

- **穿云直连（SmartLink）**：无需公网 IP、无需 IPv6，在家庭宽带与跨运营商 4G/5G 网络下也能建立低延迟端到端直连；支持 Wi-Fi ↔ 5G 切网不断线、弱网抗丢包与严苛内网连通（桌面端 & Android 客户端）。
- **全端低延迟直控**：支持现代浏览器免客户端直连，同时提供 Windows / macOS 桌面客户端与 Android 原生 App；支持设备大盘监控、多浮窗直控与多机同步群控。
- **高效交互与运维**：支持多指触控、按键映射、双向剪贴板、快捷文本、文件分发、APK 批量安装、WebADB 终端、UI 布局检查、息屏摄像头监控与免密分享链接。
- **OpenAPI 与 MCP 集成**：内置开发者中心与分级 API Key 权限管理，提供 OpenAPI 与 MCP 服务，支持脚本自动化与 AI Agent 控机。
- **PVE 原生云手机编排**：集成 Proxmox VE 8.x 与 [redroid-pve](https://github.com/hqw700/redroid-pve)，支持非特权 LXC 容器秒级开通、GPU 硬件直通、快照回滚与多节点管理。
- **灵活接入各类设备**：兼容物理真机（Root / 免 Root）、PVE 容器、Redroid Docker 与模拟器；支持 ADB 一键部署、Magisk 模块开机自启及 Android App（Root / Shizuku）脱机接入。

## 2. 快速开始

### 2.1 Docker 部署（推荐）

```bash
docker run -d \
  --pull=always \
  --restart=always \
  --name cp-aio \
  --net=host \
  -v ./data:/app/data \
  -e PUBLIC_IP=<宿主机IP> \
  buutuu/scrcpy-over-webrtc:latest
```

启动后浏览器访问 `https://<宿主机IP>:8443`，默认管理员账号 `admin` / `admin123`（首次登录后请修改密码）。NAT / Bridge 端口映射、环境变量与生产配置见 [官方文档](https://webrtc-phone.com/docs/deploy-cloud.html)。

### 2.2 桌面客户端与单二进制版

前往 [Releases](https://github.com/hqw700/ScrcpyOverWebRTC/releases) 下载对应安装包：

- **Windows / macOS 桌面客户端**：开箱即用，集成内置信令、本机 USB/无线 ADB 部署、穿云直连与多机群控。
- **服务端绿色包 (`cloudphone-vX.Y.Z.zip`)**：解压后运行 `./start_server.sh`（Linux / macOS）或 `bin\windows_amd64\run.bat`（Windows）。

### 2.3 接入 Android 设备

登录管理台进入 **「部署新设备」**，按设备环境任选一种方式入网：

- **电脑 ADB 一键部署（免 Root）**：USB 连接手机后运行部署包中的 `run.sh` / `run.bat`，或直接在桌面端「本机设备」一键部署。
- **Magisk / KernelSU 模块（Root 开机自启）**：刷入 `cloudphone-agent-magisk-*.zip` 并通过 `cpctl` 配置信令地址。
- **Android 原生 App（Root / Shizuku）**：安装 [WebrtcPhone-Android](https://github.com/hqw700/WebrtcPhone-Android)，免电脑进入被控端模式（亦支持本机独立运行信令）。
- **PVE 云手机编排**：在管理台直接创建或接管 PVE Redroid 实例并自动挂载 Agent。

详细部署与排查指南请查阅 [https://webrtc-phone.com/docs/](https://webrtc-phone.com/docs/)。

## 3. 前端二次开发

本仓库托管完整的 Web 管理台前端源码（`web-app/`），可直接连接官方 Docker 容器进行热更新开发：

```bash
cd web-app
npm install
VITE_PROXY_TARGET=https://localhost:8443 npm run dev
```

生产构建运行 `npm run build`（默认输出至 `assets/`）。更多说明见 [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)。

> [!IMPORTANT]
> 本开源仓库仅包含前端 `web-app` 源码；服务端、Agent、Magisk 模块、桌面客户端与 Android APK 请在 [Releases](https://github.com/hqw700/ScrcpyOverWebRTC/releases) 下载。

## 4. 开源许可与免责声明

- **前端源码许可**：`web-app` 遵循 [MIT License](LICENSE) 开源。
- **致谢开源组件**：[scrcpy](https://github.com/Genymobile/scrcpy)（Apache-2.0）、[ya-webadb](https://github.com/yume-chan/ya-webadb)（MIT）、[Pion WebRTC](https://github.com/pion/webrtc)（MIT）、[xterm.js](https://github.com/xtermjs/xterm.js)（MIT）。
- **免责声明**：官方发布的预编译二进制组件仅供个人学习交流、技术研究与合法合规场景使用，严禁用于违法违规或未经授权的用途，开发者不对任何违规使用承担责任。

## Star History

<a href="https://www.star-history.com/?repos=hqw700%2Fscrcpyoverwebrtc&type=date&legend=top-left">
 <picture>
   <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=hqw700/scrcpyoverwebrtc&type=date&theme=dark&legend=top-left" />
   <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=hqw700/scrcpyoverwebrtc&type=date&legend=top-left" />
   <img alt="Star History Chart" src="https://api.star-history.com/chart?repos=hqw700/scrcpyoverwebrtc&type=date&legend=top-left" />
 </picture>
</a>
