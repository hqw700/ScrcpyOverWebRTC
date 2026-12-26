<p align="center">
  <a href="https://github.com/hqw700/ScrcpyOverWebRTC">
    <img src="logo.svg" width="130" height="130" alt="ScrcpyOverWebRTC Logo" />
  </a>
</p>

<h1 align="center">Scrcpy over WebRTC (CloudPhone)</h1>

<p align="center">
  <a href="https://hub.docker.com/r/buutuu/scrcpy-over-webrtc"><img src="https://img.shields.io/docker/pulls/buutuu/scrcpy-over-webrtc?style=flat-square&logo=docker" alt="Docker Pulls" /></a>
  <a href="https://hub.docker.com/r/buutuu/scrcpy-over-webrtc"><img src="https://img.shields.io/docker/image-size/buutuu/scrcpy-over-webrtc/latest?style=flat-square&logo=docker" alt="Docker Image Size" /></a>
  <a href="https://hub.docker.com/r/buutuu/scrcpy-over-webrtc"><img src="https://img.shields.io/badge/arch-amd64%20%7C%20arm64-blue?style=flat-square&logo=linux" alt="Architectures" /></a>
  <a href="https://github.com/hqw700/ScrcpyOverWebRTC"><img src="https://img.shields.io/github/stars/hqw700/ScrcpyOverWebRTC?style=flat-square&logo=github" alt="GitHub Stars" /></a>
  <a href="https://github.com/hqw700/ScrcpyOverWebRTC/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-green?style=flat-square" alt="License" /></a>
</p>

<p align="center">
  <a href="README.md">中文</a> | <b>English</b>
</p>

- 📖 **Official Documentation & Guides**: [https://webrtc-phone.com/docs/](https://webrtc-phone.com/docs/)
- 📱 **Native Android Client App**: [WebrtcPhone-Android](https://github.com/hqw700/WebrtcPhone-Android)
- ☁️ **PVE Native Cloud Phone Image**: [redroid-pve](https://github.com/hqw700/redroid-pve)

A low-latency private cloud phone and remote Android control platform built on WebRTC and Scrcpy, supporting clientless browser access, native desktop clients, and a native Android app.

<p align="center">
  <img src="screenshot/screenshot-pc.png" width="70%" />
  <img src="screenshot/screenshot-phone.jpg" width="20%" />
</p>

## 1. Core Features

- **SmartLink Direct Connection**: Establish low-latency end-to-end direct connections across home broadband and cross-carrier 4G/5G networks with **no public IP and no IPv6** required, featuring uninterrupted Wi-Fi ↔ 5G roaming, packet-loss recovery, and strict-network traversal (Desktop & Android clients).
- **Multi-Platform Low-Latency Control**: Instant browser access with no client required, plus native Windows / macOS desktop and Android apps; includes live device walls, multi-window control, and synchronized group control.
- **Rich Interaction & Operations**: Multi-touch, keymapping, bidirectional clipboard, quick text, file transfer, batch APK installation, WebADB terminal, UI layout inspector, screen-off camera monitoring, and guest share links.
- **OpenAPI & MCP Integration**: Built-in Developer Center with scoped API keys, OpenAPI endpoints, and MCP server support for automation and AI Agent control.
- **Proxmox VE (PVE) Cloud Phone Orchestration**: Native integration with Proxmox VE 8.x and [redroid-pve](https://github.com/hqw700/redroid-pve) for unprivileged LXC provisioning, GPU passthrough, fast snapshot rollback, and multi-node management.
- **Flexible Device Onboarding**: Works with physical Android phones (Root / Non-Root), PVE containers, Redroid Docker, and emulators via one-click ADB, Magisk auto-start module, or the Android App (Root / Shizuku).

## 2. Quick Start

### 2.1 Docker Deployment (Recommended)

```bash
docker run -d \
  --pull=always \
  --restart=always \
  --name cp-aio \
  --net=host \
  -v ./data:/app/data \
  -e PUBLIC_IP=<HOST_IP> \
  buutuu/scrcpy-over-webrtc:latest
```

Open `https://<HOST_IP>:8443` in your browser and sign in with `admin` / `admin123` (change the default password after first login). For NAT/Bridge port mapping, environment variables, and production guides, see the [Official Docs](https://webrtc-phone.com/docs/deploy-cloud.html).

### 2.2 Desktop Client & Standalone Binary

Download prebuilt packages from [Releases](https://github.com/hqw700/ScrcpyOverWebRTC/releases):

- **Windows / macOS Desktop Client**: Ready-to-use app with built-in signaling, local USB/wireless ADB onboarding, SmartLink direct connection, and group control.
- **Standalone Server (`cloudphone-vX.Y.Z.zip`)**: Extract and run `./start_server.sh` (Linux / macOS) or `bin\windows_amd64\run.bat` (Windows).

### 2.3 Onboard Android Devices

Open **"Deploy New Device"** in the web console and pick any onboarding method:

- **One-Click ADB (No Root)**: Connect via USB and run `run.sh` / `run.bat`, or deploy directly from the desktop client.
- **Magisk / KernelSU Module (Root, Auto-Start)**: Flash `cloudphone-agent-magisk-*.zip` and configure via `cpctl`.
- **Native Android App (Root / Shizuku)**: Install [WebrtcPhone-Android](https://github.com/hqw700/WebrtcPhone-Android) and start Controlled Mode without a computer (standalone on-device signaling is also supported).
- **PVE Orchestration**: Provision or adopt PVE Redroid instances directly from the console.

See [https://webrtc-phone.com/docs/](https://webrtc-phone.com/docs/) for detailed deployment and troubleshooting guides.

## 3. Frontend Secondary Development

This repository hosts the complete open-source Web Console frontend (`web-app/`). Develop with live hot-reloading against the official Docker AIO backend:

```bash
cd web-app
npm install
VITE_PROXY_TARGET=https://localhost:8443 npm run dev
```

Build for production with `npm run build` (outputs to `assets/`). See [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) for details.

> [!IMPORTANT]
> This repository only contains the frontend `web-app` source code. Download prebuilt server, Agent, Magisk, Desktop, and Android packages from [Releases](https://github.com/hqw700/ScrcpyOverWebRTC/releases).

## 4. License & Disclaimer

- **Frontend License**: The `web-app` source code is licensed under the [MIT License](LICENSE).
- **Acknowledgements**: [scrcpy](https://github.com/Genymobile/scrcpy) (Apache-2.0), [ya-webadb](https://github.com/yume-chan/ya-webadb) (MIT), [Pion WebRTC](https://github.com/pion/webrtc) (MIT), and [xterm.js](https://github.com/xtermjs/xterm.js) (MIT).
- **Disclaimer**: Official precompiled binaries are provided for personal learning, research, and lawful use only. Do not use this project for unlawful or unauthorized purposes.

## Star History

<a href="https://www.star-history.com/?repos=hqw700%2Fscrcpyoverwebrtc&type=date&legend=top-left">
 <picture>
   <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=hqw700/scrcpyoverwebrtc&type=date&theme=dark&legend=top-left" />
   <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=hqw700/scrcpyoverwebrtc&type=date&legend=top-left" />
   <img alt="Star History Chart" src="https://api.star-history.com/chart?repos=hqw700/scrcpyoverwebrtc&type=date&legend=top-left" />
 </picture>
</a>
