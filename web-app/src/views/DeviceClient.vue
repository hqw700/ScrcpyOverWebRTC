<template>
  <div class="device-panel-view" :class="{ 'is-mobile': isMobile, 'mobile-landscape': !windowMode && isMobile && isVideoLandscape && !isScreenLandscape, 'is-web-fullscreen': isWebFullscreen, 'is-camera-surveillance': isCameraMode }" @mousemove="onFsUiActivity" @touchstart.passive="onFsUiActivity">
    <!-- 主内容区 (视频部分) -->
    <div class="device-client-main">
      <!-- 主视频容器 -->
      <div class="video-wrapper" ref="containerRef">
        <div v-if="windowMode" class="window-controls">
          <button @click="showWindowApps = !showWindowApps">{{ $t('deviceClient.windowApps') }}</button>
          <span v-if="webrtc.windowDeviceLocked?.value">{{ $t('deviceClient.windowLocked') }}</span>
          <span v-if="webrtc.appWindowError?.value">{{ webrtc.appWindowError.value }}</span>
        </div>
        <section v-if="windowMode && showWindowApps && webrtc.appWindowReady?.value" class="window-apps">
          <input v-model="windowSearch" type="search" :placeholder="$t('deviceClient.searchApps')" :aria-label="$t('deviceClient.searchApps')" />
          <div><button v-for="app in filteredWindowApps" :key="app.package" :title="app.package" @click="openWindowApp(app.package)">
            <img v-if="app.png" :src="'data:image/png;base64,' + app.png" width="36" height="36" alt="" />{{ app.name || app.package }}
          </button><p v-if="!filteredWindowApps.length">{{ $t('deviceClient.noApps') }}</p></div>
        </section>
        <!-- 监控专属 OSD 水印状态栏 -->
        <div v-if="isCameraMode" class="camera-osd-bar">
          <div class="osd-left">
            <span class="osd-badge live-dot">{{ $t('deviceClient.liveSurveillance') }}</span>
            <span class="osd-item osd-title" :title="currentId">{{ currentDevice?.displayName || currentId }}</span>
            <span class="osd-divider">|</span>
            <span class="osd-item osd-lens">📷 {{ currentLensName }}</span>
            <span class="osd-divider">|</span>
            <span class="osd-item osd-res">{{ currentResText }}</span>
            <span class="osd-badge eco-dot" v-if="localSettings.cameraLowPower">{{ $t('deviceClient.ecoMode') }}</span>
            <span class="osd-item osd-fps" v-if="videoStats" :title="videoStats.fpsLabel ? $t('deviceClient.fpsLabelHint') : $t('deviceClient.realtimeFps')">{{ videoStats.fpsLabel || (videoStats.fps + 'fps') }}</span>
            <span class="osd-divider" v-if="videoStats">|</span>
            <span class="osd-item osd-bitrate" v-if="videoStats" :title="$t('deviceClient.bitrateTitle', { target: videoStats.targetBitrate || localSettings.bitrate || 4 })">
              {{ videoStats.bitrate > 1000 ? (videoStats.bitrate / 1000).toFixed(1) + ' Mbps' : videoStats.bitrate + ' kbps' }}
              <span v-if="isWebSocketMode" class="osd-sub">{{ $t('deviceClient.targetBitrateSuffix', { target: videoStats.targetBitrate || localSettings.bitrate || 4 }) }}</span>
            </span>
          </div>

          <div class="osd-center" v-if="isRecording">
            <span class="osd-rec-badge">
              <span class="rec-blink-dot"></span>
              REC {{ formattedRecordingTime }}
            </span>
          </div>

          <div class="osd-right">
            <span class="osd-item osd-battery" v-if="deviceBatteryText" :class="{ 'temp-warn': isBatteryTempHigh }">
              {{ deviceBatteryText }}
            </span>
            <span class="osd-item osd-clock">{{ cameraClock }}</span>
          </div>
        </div>

        <!-- 移动端退出按钮 (右上角，全屏时自动隐藏让画面更纯净) -->
        <button v-if="isMobile && !isFullscreen && !isWebFullscreen" class="mobile-close-fab" @click="goBackToList" :title="$t('deviceClient.closeConn')">
          ✕
        </button>

        <!-- 全屏状态下的专属退出全屏悬浮按钮（平时在标题栏显示，仅在全屏/网页全屏时右上角呈现，支持自动淡隐） -->
        <button 
          v-if="isFullscreen || isWebFullscreen" 
          class="fs-exit-fab" 
          :class="{ 'fs-ui-visible': fsUiVisible }"
          @click="toggleFullscreen" 
          :title="$t('deviceClient.exitFullscreen')"
        >
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>

        <!-- 解码器用首帧设置画布尺寸，避免连接时按浏览器默认的 300 × 150 切到横屏布局。 -->
        <canvas
          v-show="isCanvasRendering"
          ref="canvasElement"
          width="0"
          height="0"
          class="video-stream"
          :style="videoStreamStyle"
          @mousedown="onMouseDown"
          @mousemove="onMouseMove"
          @mouseup="onMouseUp"
          @mouseleave="onMouseLeave"
          @wheel="onWheel"
          @dblclick="onCameraDblClick"
          @contextmenu.prevent
          @touchstart.prevent="onTouchStart"
          @touchmove.prevent="onTouchMove"
          @touchend.prevent="onTouchEnd"
          @touchcancel.prevent="onTouchEnd"
        />

        <!-- HTML5 <video> 兼容渲染器 (WebRTC 回退/画中画) -->
        <video
          v-show="!isCanvasRendering"
          ref="videoElement"
          autoplay
          playsinline
          webkit-playsinline
          disableremoteplayback
          controlslist="nodownload nofullscreen noremoteplayback noplaybackrate"
          x-webkit-airplay="deny"
          muted
          class="video-stream"
          :style="videoStreamStyle"
          @mousedown="onMouseDown"
          @mousemove="onMouseMove"
          @mouseup="onMouseUp"
          @mouseleave="onMouseLeave"
          @wheel="onWheel"
          @dblclick="onCameraDblClick"
          @contextmenu.prevent
          @touchstart.prevent="onTouchStart"
          @touchmove.prevent="onTouchMove"
          @touchend.prevent="onTouchEnd"
          @touchcancel.prevent="onTouchEnd"
          @loadedmetadata="onVideoLoaded"
          @resize="onVideoResize"
        />

        <textarea
          v-if="!isCameraMode"
          ref="hiddenInput"
          class="hidden-keyboard-input"
          autocomplete="off"
          autocorrect="off"
          autocapitalize="off"
          spellcheck="false"
          @input="onKeyboardInput"
          @keydown="onKeyboardKeyDown"
          @keyup="onKeyboardKeyUp"
          @paste="onKeyboardPaste"
          @compositionstart="onCompositionStart"
          @compositionend="onCompositionEnd"
        ></textarea>

        <!-- 画中画播放中占位提示覆盖层 (选中进入画中画时显示，杜绝主视窗黑屏无感知) -->
        <div v-if="isPiP" class="pip-active-overlay" @click="togglePictureInPicture">
          <div class="pip-active-card">
            <div class="pip-active-icon">
              <svg viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="14" rx="2" ry="2" fill="none" stroke="currentColor" stroke-width="2"></rect><rect x="11" y="9" width="9" height="7" rx="1" ry="1" fill="currentColor"></rect></svg>
            </div>
            <div class="pip-active-title">{{ $t('deviceClient.pipActiveTitle') }}</div>
            <div class="pip-active-desc">{{ $t('deviceClient.pipActiveDesc') }}</div>
            <button class="pip-active-restore-btn" @click.stop="togglePictureInPicture">
              {{ $t('deviceClient.exitPip') }}
            </button>
          </div>
        </div>


        <!-- 视频流状态面板 (常规模式左上角) -->
        <div v-if="videoStats && !!localSettings.showStats && !isCameraMode" class="stats-badge">
          <span v-if="isWebSocketMode" class="stat-conn-type ws-pill" :title="$t('deviceClient.wsTcpStream')">{{ $t('deviceClient.wsStreamBadge') }}</span>
          <span v-if="videoStats.codec">{{ videoStats.codec }}</span>
          <span class="stat-fps" :title="videoStats.fpsLabel ? $t('deviceClient.fpsLabelHint') : $t('deviceClient.realtimeFps')">{{ videoStats.fpsLabel || (videoStats.fps + 'fps') }}</span>
          <span class="stat-delimiter">|</span>
          <template v-if="!isWebSocketMode">
            <span class="stat-delay" :title="$t('deviceClient.e2eDelay')">E2E ~{{ videoStats.e2eDelay }}ms</span>
            <span class="stat-delimiter">|</span>
            <span class="stat-delay" title="Jitter Buffer">JB {{ videoStats.jbDelay }}ms</span>
            <span class="stat-delimiter">|</span>
            <span class="stat-delay" :title="$t('deviceClient.rttDelay')">RTT {{ videoStats.rtt }}ms</span>
            <span class="stat-delimiter">|</span>
          </template>
          <span class="stat-bitrate" :title="$t('deviceClient.bitrateTitle', { target: videoStats.targetBitrate || localSettings.bitrate || 4 })">
            {{ videoStats.bitrate > 1000 ? (videoStats.bitrate / 1000).toFixed(1) + ' Mbps' : videoStats.bitrate + ' kbps' }}
            <span v-if="isWebSocketMode" class="stat-sub">{{ $t('deviceClient.targetBitrateSuffix', { target: videoStats.targetBitrate || localSettings.bitrate || 4 }) }}</span>
          </span>
          <span class="stat-delimiter">|</span>
          <span class="stat-conn-type" :title="isWebSocketMode ? $t('deviceClient.wsConnTypeTitle') : $t('deviceClient.connTypeTitle')">{{ isWebSocketMode ? 'TCP (WebSocket)' : (videoStats.connectionType || 'UDP p2p') }}</span>
          <template v-if="!isWebSocketMode">
            <span class="stat-delimiter">|</span>
            <span :class="['stat-lost', { 'stat-warn': videoStats.lostCount > 0 }]">Lost {{ videoStats.lostCount }}</span>
          </template>
        </div>

        <!-- 加载/错误覆盖层 -->
        <div v-if="showOverlay" class="panel-overlay">
          <div class="overlay-box">
            <div v-if="connMetaText" class="conn-meta">{{ connMetaText }}</div>
            <template v-if="['connecting', 'signaling', 'waiting_offer', 'waiting_projection', 'connecting_webrtc'].includes(currentWebRTC.status.value)">
              <ConnectionLogo class="conn-logo" />
              <p class="loading-label">{{ loadingText }}</p>
            </template>
            <template v-else-if="currentWebRTC.error.value">
              <p class="error-msg">❌ {{ $t('deviceClient.connectFailed') }}</p>
              <p class="error-tip">{{ currentWebRTC.error.value }}</p>
              <button class="retry-btn" @click="retry">{{ $t('deviceClient.retry') }}</button>
              <template v-if="!windowMode && !isCameraMode && !isWebSocketMode">
                <p class="error-tip ws-fallback-hint">{{ $t('deviceClient.wsFallbackHint') }}</p>
                <button class="retry-btn ws-fallback-btn" @click="toggleStreamMode">⚡ {{ $t('deviceClient.switchToWs') }}</button>
              </template>
            </template>
            <template v-else-if="currentWebRTC.status.value === 'disconnected'">
              <p class="error-msg">{{ $t('deviceClient.connectionLost') }}</p>
              <button class="retry-btn" @click="retry">{{ $t('deviceClient.reconnect') }}</button>
              <template v-if="!windowMode && !isCameraMode && !isWebSocketMode">
                <p class="error-tip ws-fallback-hint">{{ $t('deviceClient.wsFallbackTimeout') }}</p>
                <button class="retry-btn ws-fallback-btn" @click="toggleStreamMode">⚡ {{ $t('deviceClient.switchToWs') }}</button>
              </template>
            </template>
          </div>
        </div>

        <!-- 悬浮菜单展开时的全屏点击遮罩 -->
        <div v-if="(isMobile || isFullscreen || isWebFullscreen) && showMobileMenu" class="fab-overlay" @mousedown.stop.prevent="showMobileMenu = false" @touchstart.stop.prevent="showMobileMenu = false"></div>

        <!-- 手机端悬浮菜单 (移入视频容器内，保证全屏时可见，支持全屏下淡出联动) -->
        <div v-if="isMobile || isFullscreen || isWebFullscreen" class="mobile-fab-container" :class="{ 'fs-ui-visible': fsUiVisible }" :style="fabStyle">
          <button class="mobile-fab-main" :class="{ 'active': showMobileMenu }"
            @mousedown="onFabStart" @mousemove="onFabMove" @mouseup="onFabEnd" @mouseleave="onFabEnd"
            @touchstart.prevent="onFabStart" @touchmove.prevent="onFabMove" @touchend.prevent="onFabEnd">
            <svg v-if="showMobileMenu" class="icon" viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            <svg v-else class="icon" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>
          </button>
          
          <div class="mobile-fab-menu" :class="{ 'show': showMobileMenu, 'align-left': isFabOnLeft, 'align-top': isFabOnTop }">
            <!-- 监控模式下的快捷悬浮菜单 -->
            <template v-if="isCameraMode">
              <div class="fab-section-title">{{ $t('deviceClient.lensSelect') }}</div>
              <button 
                v-for="lens in availableLenses" 
                :key="lens.key" 
                class="fab-item" 
                :class="{ 'cam-active': isLensActive(lens) }" 
                @click="selectLens(lens); showMobileMenu=false"
              >
                {{ lens.icon }} {{ lens.shortName || lens.name }}
              </button>
              <div class="fab-divider"></div>
              <template v-if="webrtc.cameraControlsReady?.value">
                <CameraZoomSlider @step="webrtc.sendCameraControl($event)" />
                <template v-if="availableLenses.find(isLensActive)?.torch">
                  <button class="fab-item" @click="webrtc.sendCameraControl('torch_on')">{{ $t('deviceClient.cameraTorchOn') }}</button>
                  <button class="fab-item" @click="webrtc.sendCameraControl('torch_off')">{{ $t('deviceClient.cameraTorchOff') }}</button>
                </template>
              </template>
              <div class="fab-section-title">{{ $t('deviceClient.hardwareRes') }}</div>
              <div class="fab-res-row">
                <button 
                  v-for="res in ['3840x2160', '1920x1080', '1280x720', '640x480']" 
                  :key="res" 
                  class="fab-item mini-res" 
                  :class="{ 'cam-active': (localSettings.cameraSize === res) || (!localSettings.cameraSize && res === '1920x1080') }" 
                  @click="selectResolution(res); showMobileMenu=false"
                >
                  {{ res === '3840x2160' ? '4K' : (res === '1920x1080' ? '1080P' : (res === '1280x720' ? '720P' : '480P')) }}
                </button>
              </div>
              <div class="fab-divider"></div>
              <button class="fab-item" :class="{ 'cam-active': localSettings.cameraLowPower }" @click="toggleCameraLowPower(); showMobileMenu=false">
                {{ localSettings.cameraLowPower ? '🌿 ' + $t('deviceClient.lowPowerMode') : '⚡ ' + $t('deviceClient.lowPowerMode') }}
              </button>
              <div class="fab-divider"></div>
              <button class="fab-item" @click="rotateCamera(); showMobileMenu=false">
                🔄 {{ $t('deviceClient.rotate90') }} ({{ cameraRotation }}°)
              </button>
              <button class="fab-item" :class="{ 'cam-active': cameraMirrored }" @click="toggleMirror(); showMobileMenu=false">
                ↔️ {{ $t('deviceClient.mirror') }}
              </button>
              <button class="fab-item" @click="takeCameraSnapshot(); showMobileMenu=false">
                📸 {{ $t('deviceClient.snapshot') }}
              </button>
              <button class="fab-item" :class="{ 'recording': isRecording }" @click="toggleCameraRecording(); showMobileMenu=false">
                <span class="rec-dot" v-if="isRecording"></span>
                🔴 {{ isRecording ? `${$t('deviceClient.stopRecord')} (${formattedRecordingTime})` : $t('deviceClient.localRecord') }}
              </button>
              <button 
                class="fab-item" 
                :class="{ disabled: isWebSocketMode }" 
                :disabled="isWebSocketMode"
                @click="togglePageMute(); showMobileMenu=false"
                :title="isWebSocketMode ? $t('deviceClient.wsAudioDisabled') : ''"
              >
                {{ pageAudioMuted ? '🔊 ' + $t('deviceClient.audioListen') : '🔇 ' + $t('deviceClient.mute') }}
              </button>
              <button class="fab-item" :class="{ 'group-active': isFullscreen || isWebFullscreen }" @click="toggleFullscreen(); showMobileMenu=false">
                <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path v-if="!(isFullscreen || isWebFullscreen)" d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"></path>
                  <template v-else>
                    <polyline points="4 14 10 14 10 20"></polyline>
                    <polyline points="20 10 14 10 14 4"></polyline>
                    <line x1="14" y1="10" x2="21" y2="3"></line>
                    <line x1="3" y1="21" x2="10" y2="14"></line>
                  </template>
                </svg>
                {{ (isFullscreen || isWebFullscreen) ? $t('deviceClient.exitFullscreen') : $t('deviceClient.fullscreen') }}
              </button>
              <div class="fab-divider"></div>
              <button class="fab-item" @click="switchToDisplayMode(); showMobileMenu=false">
                <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"></rect><line x1="12" y1="18" x2="12.01" y2="18"></line></svg> {{ $t('deviceClient.switchToDisplay') }}
              </button>
              <button class="fab-item" @click="showSettingsModal = true; showMobileMenu=false">
                <svg class="icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg> {{ $t('deviceClient.settings') }}
              </button>
              <button class="fab-item danger" @click="goBackToList(); showMobileMenu=false">
                <svg class="icon" viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg> {{ $t('deviceClient.disconnectCamera') }}
              </button>
            </template>

            <!-- 常规云手机快捷菜单 -->
            <template v-else>
              <button v-if="authStore.isAdmin || deviceStore.devices.length > 1" class="fab-item" :class="{ 'group-active': groupControlStore.isGroupControlActive }" @click="toggleGroupControl(); showMobileMenu=false">
                <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="9" rx="1"></rect><rect x="14" y="3" width="7" height="5" rx="1"></rect><rect x="14" y="12" width="7" height="9" rx="1"></rect><rect x="3" y="16" width="7" height="5" rx="1"></rect></svg>
                {{ groupControlStore.isGroupControlActive ? $t('deviceClient.cancelGroupControl') : $t('deviceClient.groupControl') }}
              </button>
              <button v-if="!windowMode" class="fab-item" :class="{ 'group-active': isWebSocketMode }" @click="toggleStreamMode(); showMobileMenu=false">
                <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>
                {{ isWebSocketMode ? $t('deviceClient.switchToWebRTC') : $t('deviceClient.switchToWs') }}
              </button>
              <button class="fab-item" :class="{ 'group-active': isFullscreen || isWebFullscreen }" @click="toggleFullscreen(); showMobileMenu=false">
                <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path v-if="!(isFullscreen || isWebFullscreen)" d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"></path>
                  <template v-else>
                    <polyline points="4 14 10 14 10 20"></polyline>
                    <polyline points="20 10 14 10 14 4"></polyline>
                    <line x1="14" y1="10" x2="21" y2="3"></line>
                    <line x1="3" y1="21" x2="10" y2="14"></line>
                  </template>
                </svg>
                {{ (isFullscreen || isWebFullscreen) ? $t('deviceClient.exitFullscreen') : $t('deviceClient.fullscreen') }}
              </button>
              <div class="fab-divider"></div>
              <template v-if="!forbidTerminal">
              <button class="fab-item" @click="quickKey('input keyevent 26'); showMobileMenu=false">
                <svg class="icon" viewBox="0 0 24 24"><path d="M18.36 6.64a9 9 0 1 1-12.73 0"></path><line x1="12" y1="2" x2="12" y2="12"></line></svg> {{ $t('deviceClient.power') }}
              </button>
              <button class="fab-item" @click="quickKey('input keyevent 3'); showMobileMenu=false">
                <svg class="icon" viewBox="0 0 24 24"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg> {{ $t('deviceClient.home') }}
              </button>
              <button class="fab-item" @click="quickKey('input keyevent 4'); showMobileMenu=false">
                <svg class="icon" viewBox="0 0 24 24"><path d="M19 12H5M12 19l-7-7 7-7"></path></svg> {{ $t('deviceClient.back') }}
              </button>
              <button class="fab-item" @click="quickKey('input keyevent 24'); showMobileMenu=false">
                <svg class="icon" viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="19" y1="9" x2="19" y2="15"></line><line x1="16" y1="12" x2="22" y2="12"></line></svg> {{ $t('deviceClient.volumeUp') }}
              </button>
              <button class="fab-item" @click="quickKey('input keyevent 25'); showMobileMenu=false">
                <svg class="icon" viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="19" y1="12" x2="15" y2="12"></line></svg> {{ $t('deviceClient.volumeDown') }}
              </button>
              </template>
              <button 
                class="fab-item" 
                :class="{ disabled: isWebSocketMode }" 
                :disabled="isWebSocketMode"
                @click="togglePageMute(); showMobileMenu=false"
                :title="isWebSocketMode ? $t('deviceClient.wsAudioDisabled') : ''"
              >
                <svg v-if="pageAudioMuted" class="icon" viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>
                <svg v-else class="icon" viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15 9a5 5 0 0 1 0 6"></path><path d="M17.7 6.3a9 9 0 0 1 0 11.4"></path></svg>
                {{ pageAudioMuted ? $t('deviceClient.unmute') : $t('deviceClient.mute') }}
              </button>
              <button 
                class="fab-item" 
                :class="{ disabled: isWebSocketMode }" 
                :disabled="isWebSocketMode"
                @click="toggleConsole(); showMobileMenu=false"
                :title="isWebSocketMode ? $t('deviceClient.wsTerminalDisabled') : ''"
              >
                <svg class="icon" viewBox="0 0 24 24"><polyline points="4 17 10 11 4 5"></polyline><line x1="12" y1="19" x2="20" y2="19"></line></svg> {{ $t('deviceClient.terminal') }}
              </button>
              <button class="fab-item" @click="isKeymapEditing = true; showMobileMenu=false">
                <svg class="icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><circle cx="12" cy="12" r="3"></circle></svg> {{ $t('deviceClient.keymap') }}
              </button>
              <button class="fab-item" @click="keymapStore.toggleKeyHints(); showMobileMenu=false">
                <svg v-if="keymapStore.showKeyHints" class="icon" viewBox="0 0 24 24"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                <svg v-else class="icon" viewBox="0 0 24 24"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>
                {{ keymapStore.showKeyHints ? $t('deviceClient.hideKeyHints') : $t('deviceClient.showKeyHints') }}
              </button>
              <button class="fab-item" @click="showSettingsModal = true; showMobileMenu=false">
                <svg class="icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg> {{ $t('deviceClient.settings') }}
              </button>
              <button class="fab-item" @click="sendClipboardToDevice(); showMobileMenu=false">
                <svg class="icon" viewBox="0 0 24 24"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect></svg> {{ $t('deviceClient.sendClipboard') }}
              </button>
              <button class="fab-item" @click="getClipboardFromDevice(); showMobileMenu=false">
                <svg class="icon" viewBox="0 0 24 24">
                  <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path>
                  <rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect>
                  <path d="M12 11v6M9 14l3 3 3-3" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"></path>
                </svg> {{ $t('deviceClient.getClipboard') }}
              </button>
              <button class="fab-item" @click="showMobileQuickTextModal = true; showMobileMenu = false">
                <svg class="icon" viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg> {{ $t('deviceClient.quickText') }}
              </button>
              <button class="fab-item" @click="showLayoutInspector = true; showMobileMenu = false">
                <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <rect x="3" y="3" width="18" height="18" rx="2"></rect>
                  <path d="M3 9h18M9 21V9"></path>
                </svg> {{ $t('deviceClient.showLayout') }}
              </button>
              
              <template v-if="!forbidTerminal">
              <div class="fab-divider" v-if="customButtons.length > 0"></div>
              <div v-for="(btn, idx) in customButtons" :key="idx" class="fab-item-wrapper">
                <button class="fab-item custom-item" @click="quickKey(btn.cmd); showMobileMenu=false" :title="btn.cmd">
                  <svg class="icon" viewBox="0 0 24 24"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path></svg> {{ btn.name }}
                </button>
                <button class="fab-item-delete" @click.stop="removeCustomButton(idx)" :title="$t('deviceClient.deleteBtnHint')">×</button>
              </div>
              <button class="fab-item add-btn" @click="addCustomButton">
                <svg class="icon" viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg> {{ $t('deviceClient.addKey') }}
              </button>
              </template>
              
              <div class="fab-divider"></div>
              <button class="fab-item danger" @click="goBackToList(); showMobileMenu=false">
                <svg class="icon" viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg> {{ $t('deviceClient.disconnect') }}
              </button>
              <button v-if="authStore.isAdmin" class="fab-item danger" @click="quitAgent(); showMobileMenu=false">
                <svg class="icon" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><line x1="9" y1="9" x2="15" y2="15"></line><line x1="15" y1="9" x2="9" y2="15"></line></svg> {{ $t('deviceClient.quitAgent') }}
              </button>
            </template>
            <div class="fab-agent-version" :title="$t('deviceClient.agentVersionTitle', { version: agentVersion })">
              Agent {{ agentVersion.split('-')[0] }}
            </div>
          </div>
        </div>

        <!-- 按键映射编辑器 (仅常规模式) -->
        <KeymapEditor
          v-if="!isCameraMode && inputEnabled && (isKeymapEditing || keymapStore.showKeyHints)"
          :is-editing="isKeymapEditing"
          :media-element="activeMedia"
          :video-size="videoNaturalSize"
          :rotated="needRotateCoords"
          @close="isKeymapEditing = false"
        />
      </div>
    </div>

    <!-- PC 右侧控制栏 (常规云手机模式) -->
    <div 
      v-if="!isMobile && !isMini && !isCameraMode" 
      class="control-sidebar" 
      :class="{ 
        'fs-ui-visible': fsUiVisible,
        'is-collapsed': isWebFullscreen && isWebFsSidebarCollapsed 
      }"
    >
      <!-- 网页全屏下的收起/展开切换把手 -->
      <button 
        v-if="isWebFullscreen" 
        class="fs-sidebar-toggle-btn" 
        @click.stop="toggleWebFsSidebar" 
        :title="isWebFsSidebarCollapsed ? $t('deviceClient.expandSidebar') : $t('deviceClient.collapseSidebar')"
      >
        <svg class="toggle-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
          <polyline v-if="isWebFsSidebarCollapsed" points="15 18 9 12 15 6"></polyline>
          <polyline v-else points="9 18 15 12 9 6"></polyline>
        </svg>
      </button>

      <div class="sidebar-group">
        <button v-if="authStore.isAdmin || deviceStore.devices.length > 1" class="sidebar-btn group-control-btn" :class="{ active: groupControlStore.isGroupControlActive }" @click="toggleGroupControl" :title="groupControlStore.isGroupControlActive ? $t('deviceClient.cancelGroupControl') : $t('deviceClient.groupControl')">
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="3" y="3" width="7" height="9" rx="1"></rect>
            <rect x="14" y="3" width="7" height="5" rx="1"></rect>
            <rect x="14" y="12" width="7" height="9" rx="1"></rect>
            <rect x="3" y="16" width="7" height="5" rx="1"></rect>
          </svg>
          <span class="btn-text">{{ groupControlStore.isGroupControlActive ? $t('deviceClient.cancelGroupControl') : $t('deviceClient.groupControl') }}</span>
        </button>
        <button v-if="!windowMode" class="sidebar-btn" :class="{ active: isWebSocketMode }" @click="toggleStreamMode" :title="isWebSocketMode ? $t('deviceClient.switchToWebRTC') : $t('deviceClient.switchToWs')">
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
          </svg>
          <span class="btn-text">{{ isWebSocketMode ? $t('deviceClient.wsStream') : 'WebRTC' }}</span>
        </button>
        <button class="sidebar-btn" :class="{ active: isFullscreen || isWebFullscreen }" @click="toggleWebFullscreen" :title="isWebFullscreen ? $t('deviceClient.exitWebFullscreen') : $t('deviceClient.enterWebFullscreen')">
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="15 3 21 3 21 9"></polyline>
            <polyline points="9 21 3 21 3 15"></polyline>
            <line x1="21" y1="3" x2="14" y2="10"></line>
            <line x1="3" y1="21" x2="10" y2="14"></line>
          </svg>
          <span class="btn-text">{{ isWebFullscreen ? $t('deviceClient.exitWebFullscreenShort') : $t('deviceClient.webFullscreenShort') }}</span>
        </button>
        <div class="sidebar-divider"></div>
        <template v-if="!forbidTerminal">
        <button class="sidebar-btn" @click="quickKey('input keyevent 26')" :title="$t('deviceClient.power')">
          <svg class="icon" viewBox="0 0 24 24"><path d="M18.36 6.64a9 9 0 1 1-12.73 0"></path><line x1="12" y1="2" x2="12" y2="12"></line></svg>
          <span class="btn-text">{{ $t('deviceClient.power') }}</span>
        </button>
        <button class="sidebar-btn" @click="quickKey('input keyevent 3')" :title="$t('deviceClient.home')">
          <svg class="icon" viewBox="0 0 24 24"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>
          <span class="btn-text">{{ $t('deviceClient.home') }}</span>
        </button>
        <button class="sidebar-btn" @click="quickKey('input keyevent 4')" :title="$t('deviceClient.back')">
          <svg class="icon" viewBox="0 0 24 24"><path d="M19 12H5M12 19l-7-7 7-7"></path></svg>
          <span class="btn-text">{{ $t('deviceClient.back') }}</span>
        </button>
        <button class="sidebar-btn" @click="quickKey('input keyevent 24')" :title="$t('deviceClient.volumeUp')">
          <svg class="icon" viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="19" y1="9" x2="19" y2="15"></line><line x1="16" y1="12" x2="22" y2="12"></line></svg>
          <span class="btn-text">{{ $t('deviceClient.volumeUp') }}</span>
        </button>
        <button class="sidebar-btn" @click="quickKey('input keyevent 25')" :title="$t('deviceClient.volumeDown')">
          <svg class="icon" viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="19" y1="12" x2="15" y2="12"></line></svg>
          <span class="btn-text">{{ $t('deviceClient.volumeDown') }}</span>
        </button>
        </template>
        <button 
          class="sidebar-btn" 
          :class="{ active: pageAudioMuted, disabled: isWebSocketMode }" 
          :disabled="isWebSocketMode"
          @click="togglePageMute" 
          :title="isWebSocketMode ? $t('deviceClient.wsAudioDisabled') : (pageAudioMuted ? $t('deviceClient.unmute') : $t('deviceClient.mute'))"
        >
          <svg v-if="pageAudioMuted" class="icon" viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>
          <svg v-else class="icon" viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15 9a5 5 0 0 1 0 6"></path><path d="M17.7 6.3a9 9 0 0 1 0 11.4"></path></svg>
          <span class="btn-text">{{ pageAudioMuted ? $t('deviceClient.unmute') : $t('deviceClient.mute') }}</span>
        </button>
        <button 
          class="sidebar-btn" 
          :class="{ 
            active: deviceStore.showGlobalConsole && deviceStore.consoleDeviceId === currentId && deviceStore.activeTopLayer === 'console',
            'is-behind': deviceStore.showGlobalConsole && deviceStore.consoleDeviceId === currentId && deviceStore.activeTopLayer !== 'console',
            disabled: isWebSocketMode
          }" 
          :disabled="isWebSocketMode"
          @click="toggleConsole" 
          :title="isWebSocketMode ? $t('deviceClient.wsTerminalDisabled') : (deviceStore.showGlobalConsole && deviceStore.consoleDeviceId === currentId && deviceStore.activeTopLayer !== 'console' ? $t('deviceClient.terminalOpenHint') : $t('deviceClient.terminal'))"
        >
          <svg class="icon" viewBox="0 0 24 24"><polyline points="4 17 10 11 4 5"></polyline><line x1="12" y1="19" x2="20" y2="19"></line></svg>
          <span class="btn-text">{{ $t('deviceClient.terminal') }}</span>
        </button>
        <button class="sidebar-btn" @click="isKeymapEditing = true" :title="$t('deviceClient.keymap')">
          <svg class="icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><circle cx="12" cy="12" r="3"></circle></svg>
          <span class="btn-text">{{ $t('deviceClient.keymapShort') }}</span>
        </button>
        <button class="sidebar-btn" @click="keymapStore.toggleKeyHints()" :title="keymapStore.showKeyHints ? $t('deviceClient.hideKeyHints') : $t('deviceClient.showKeyHints')">
          <svg v-if="keymapStore.showKeyHints" class="icon" viewBox="0 0 24 24"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
          <svg v-else class="icon" viewBox="0 0 24 24"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>
          <span class="btn-text">{{ $t('deviceClient.keyHints') }}</span>
        </button>
        <button class="sidebar-btn" @click="sendClipboardToDevice" :title="$t('deviceClient.sendClipboard')">
          <svg class="icon" viewBox="0 0 24 24"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect></svg>
          <span class="btn-text">{{ $t('deviceClient.sendClipboard') }}</span>
        </button>
        <button class="sidebar-btn" @click="getClipboardFromDevice" :title="$t('deviceClient.getClipboard')">
          <svg class="icon" viewBox="0 0 24 24">
            <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path>
            <rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect>
            <path d="M12 11v6M9 14l3 3 3-3" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"></path>
          </svg>
          <span class="btn-text">{{ $t('deviceClient.getClipboard') }}</span>
        </button>

        <!-- 快捷文本触发按键 -->
        <button 
          class="sidebar-btn quick-text-sidebar-btn" 
          :class="{ active: showQuickTextDropdown }" 
          @click.stop="toggleQuickTextDropdown" 
          :title="$t('deviceClient.quickText')"
        >
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
          </svg>
          <span class="btn-text">{{ $t('deviceClient.quickText') }}</span>
        </button>

        <!-- UI 布局远程重绘按键 -->
        <button 
          class="sidebar-btn layout-sidebar-btn" 
          :class="{ active: showLayoutInspector }" 
          @click="toggleLayoutInspector" 
          :title="$t('deviceClient.showLayout')"
        >
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="3" y="3" width="18" height="18" rx="2"></rect>
            <path d="M3 9h18M9 21V9"></path>
          </svg>
          <span class="btn-text">{{ $t('deviceClient.layout') }}</span>
        </button>
      </div>
      
      <div class="sidebar-divider"></div>
      
      <div class="sidebar-group custom-group" v-if="!forbidTerminal">
        <div v-for="(btn, idx) in customButtons" :key="idx" class="sidebar-btn-wrapper">
          <button class="sidebar-btn custom-btn" @click="quickKey(btn.cmd)" :title="btn.cmd">
            <svg class="icon" viewBox="0 0 24 24"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path></svg>
            <span class="btn-text">{{ btn.name }}</span>
          </button>
          <button class="sidebar-btn-delete" @click.stop="removeCustomButton(idx)" :title="$t('deviceClient.deleteBtnHint')">×</button>
        </div>
        <button class="sidebar-btn add-btn" @click="addCustomButton" :title="$t('deviceClient.addKey')">
          <svg class="icon" viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
          <span class="btn-text">{{ $t('deviceClient.addKey') }}</span>
        </button>
      </div>
      
      <div style="flex: 1"></div>
      
      <button v-if="authStore.isAdmin" class="sidebar-btn danger" @click="quitAgent" :title="$t('deviceClient.quitAgent')">
        <svg class="icon" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><line x1="9" y1="9" x2="15" y2="15"></line><line x1="15" y1="9" x2="9" y2="15"></line></svg>
        <span class="btn-text">{{ $t('deviceClient.quitAgent') }}</span>
      </button>

      <button class="sidebar-btn" @click="showSettingsModal = true" :title="$t('deviceClient.settings')">
        <svg class="icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>
        <span class="btn-text">{{ $t('deviceClient.settings') }}</span>
      </button>

      <!-- 底部微小 Agent 版本号展示 -->
      <div class="sidebar-agent-version" :title="$t('deviceClient.agentVersionTitle', { version: agentVersion })">
        {{ agentVersion.split('-')[0] }}
      </div>
    </div>

    <!-- 快捷文本独立弹出面板 (脱离 sidebar 的 overflow 裁剪，确保 100% 正常弹出) -->
    <div v-if="showQuickTextDropdown && !isMobile" class="quick-text-popover-menu" @click.stop>
      <div class="popover-header">
        <span class="popover-title">⚡ {{ $t('deviceClient.quickText') }}</span>
        <div class="popover-header-tools">
          <button class="popover-manage-link" @click="goToConsoleQuickText" :title="$t('deviceClient.manageQuickTextsHint')">
            {{ $t('deviceClient.manageQuickTexts') }}
          </button>
          <button class="popover-close-btn" @click="showQuickTextDropdown = false" :title="$t('common.close')">✕</button>
        </div>
      </div>

      <!-- 自定义即时输入发送区 -->
      <div class="popover-input-section">
        <div class="popover-input-wrapper">
          <textarea
            ref="quickTextInputRef"
            v-model="quickTextCustomInput"
            class="popover-textarea custom-scrollbar"
            :placeholder="$t('deviceClient.customTextPlaceholder')"
            rows="2"
            @keydown.enter.exact.prevent="onQuickTextInputEnter"
            @keydown.esc="showQuickTextDropdown = false"
            @compositionstart="isComposingQuickText = true"
            @compositionend="isComposingQuickText = false"
          ></textarea>
        </div>
        <div class="popover-input-actions">
          <label class="popover-auto-enter-label" :title="$t('deviceClient.autoEnterHint')">
            <input type="checkbox" v-model="quickTextAutoEnter" />
            <span>{{ $t('deviceClient.enterAfterSend') }}</span>
          </label>
          <div class="popover-action-btns">
            <button 
              v-if="quickTextCustomInput.trim()" 
              class="popover-save-btn" 
              @click="saveCustomTextAsPhrase" 
              :title="$t('deviceClient.saveAsPhrase')"
            >
              {{ $t('deviceClient.saveAsPhraseBtn') }}
            </button>
            <button 
              class="popover-send-btn" 
              :disabled="!quickTextCustomInput.trim()" 
              @click="sendCustomQuickText" 
              :title="$t('deviceClient.sendToDeviceHint')"
            >
              <svg class="send-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="22" y1="2" x2="11" y2="13"></line>
                <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
              </svg>
              <span>{{ $t('deviceClient.send') }}</span>
            </button>
          </div>
        </div>
      </div>

      <div class="popover-section-divider">
        <span>{{ $t('deviceClient.savedPhrases') }}</span>
      </div>

      <div class="popover-items-list custom-scrollbar">
        <div 
          v-for="qt in quickTextStore.quickTexts" 
          :key="qt.id" 
          class="popover-item"
          @click="injectQuickTextToCurrent(qt)"
          :title="getQuickTextContent(qt)"
        >
          <div class="item-title-row">
            <span class="item-title">{{ getQuickTextTitle(qt) }}</span>
            <span class="item-enter-tag" v-if="qt.autoEnter">{{ $t('deviceClient.enterKey') }}</span>
          </div>
          <div class="item-snippet">{{ getQuickTextContent(qt) }}</div>
        </div>
        <div v-if="quickTextStore.quickTexts.length === 0" class="popover-empty">
          {{ $t('deviceClient.noQuickTexts') }}<br/>
          <a href="javascript:void(0)" @click="goToConsoleQuickText">{{ $t('deviceClient.goAddQuickTexts') }}</a>
        </div>
      </div>
    </div>

    <!-- PC 右侧监控专属控制栏 (摄像头监控模式) -->
    <div v-if="!isMobile && !isMini && isCameraMode" class="camera-sidebar">
      <div class="camera-sidebar-title">
        <svg viewBox="0 0 24 24" class="sidebar-title-icon" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path>
          <circle cx="12" cy="13" r="4"></circle>
        </svg>
        <span>{{ $t('deviceClient.cameraConsole') }}</span>
      </div>

      <div class="camera-sidebar-scroll">
        <!-- 1. 镜头切换 -->
        <div class="cam-section">
          <div class="cam-section-header">
            <span>{{ $t('deviceClient.cameraLens') }}</span>
            <span class="cam-badge">{{ currentLensName }}</span>
          </div>
          <div class="cam-btn-grid">
            <button 
              v-for="lens in availableLenses" 
              :key="lens.key" 
              class="cam-btn" 
              :class="{ active: isLensActive(lens) }"
              @click="selectLens(lens)"
              :title="lens.name"
            >
              <span class="cam-btn-icon">{{ lens.icon }}</span>
              <span class="cam-btn-label">{{ lens.shortName || lens.name }}</span>
            </button>
          </div>
        </div>

        <!-- 2. 硬件分辨率 -->
        <div class="cam-section">
          <div class="cam-section-header">
            <span>{{ $t('deviceClient.cameraResolution') }}</span>
            <span class="cam-badge">{{ currentResText }}</span>
          </div>
          <div class="cam-btn-grid res-grid">
            <button 
              v-for="res in ['3840x2160', '1920x1080', '1280x720', '640x480']" 
              :key="res" 
              class="cam-btn res-btn" 
              :class="{ active: (localSettings.cameraSize === res) || (!localSettings.cameraSize && res === '1920x1080') }"
              @click="selectResolution(res)"
            >
              {{ res === '3840x2160' ? '4K' : (res === '1920x1080' ? '1080P' : (res === '1280x720' ? '720P' : '480P')) }}
            </button>
          </div>
        </div>

        <div v-if="webrtc.cameraControlsReady?.value" class="cam-section">
          <CameraZoomSlider @step="webrtc.sendCameraControl($event)" />
          <div v-if="availableLenses.find(isLensActive)?.torch" class="cam-btn-grid">
            <button class="cam-btn" @click="webrtc.sendCameraControl('torch_on')">{{ $t('deviceClient.cameraTorchOn') }}</button>
            <button class="cam-btn" @click="webrtc.sendCameraControl('torch_off')">{{ $t('deviceClient.cameraTorchOff') }}</button>
          </div>
        </div>

        <!-- 3. PTZ 数字变焦 -->
        <div class="cam-section">
          <div class="cam-section-header">
            <span>{{ $t('deviceClient.cameraPtz') }}</span>
            <span class="cam-badge zoom-val">{{ cameraZoom.toFixed(1) }}x</span>
          </div>
          <div class="zoom-slider-row">
            <input 
              type="range" 
              min="1.0" 
              max="10.0" 
              step="0.1" 
              v-model.number="cameraZoom" 
              class="zoom-range" 
              @input="onZoomSliderChange"
            />
          </div>
          <div class="cam-btn-grid zoom-presets">
            <button class="cam-btn preset-btn" :class="{ active: cameraZoom === 1.0 }" @click="setZoom(1.0)">1.0x</button>
            <button class="cam-btn preset-btn" :class="{ active: cameraZoom === 2.0 }" @click="setZoom(2.0)">2.0x</button>
            <button class="cam-btn preset-btn" :class="{ active: cameraZoom === 3.0 }" @click="setZoom(3.0)">3.0x</button>
            <button class="cam-btn preset-btn" :class="{ active: cameraZoom === 5.0 }" @click="setZoom(5.0)">5.0x</button>
            <button class="cam-btn reset-btn" @click="resetPTZ" :title="$t('deviceClient.resetPtzHint')">{{ $t('deviceClient.resetPtz') }}</button>
          </div>
        </div>

        <!-- 功耗与发热控制 -->
        <div class="cam-section">
          <div class="cam-section-header">
            <span>{{ $t('deviceClient.cameraPowerControl') }}</span>
            <span class="cam-badge" :class="{ 'eco-badge': localSettings.cameraLowPower }">
              {{ localSettings.cameraLowPower ? $t('deviceClient.cameraEcoRunning') : $t('deviceClient.cameraFullSpec') }}
            </span>
          </div>
          <div class="audio-control-row">
            <button 
              class="cam-btn eco-toggle-btn" 
              :class="{ active: localSettings.cameraLowPower }" 
              @click="toggleCameraLowPower"
              :title="$t('deviceClient.ecoTooltip')"
            >
              <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M12 2a10 10 0 0 1 10 10c0 5.523-4.477 10-10 10S2 17.523 2 12a10 10 0 0 1 10-10z"></path>
                <path d="M12 6v6l4 2"></path>
              </svg>
              <span>{{ localSettings.cameraLowPower ? $t('deviceClient.ecoBtnActive') : $t('deviceClient.ecoBtnInactive') }}</span>
            </button>
          </div>
        </div>

        <!-- 4. 画面方向与校正 -->
        <div class="cam-section">
          <div class="cam-section-header">
            <span>{{ $t('deviceClient.screenCorrection') }}</span>
            <span class="cam-badge">{{ cameraRotation }}° {{ cameraMirrored ? $t('deviceClient.mirroredBadge') : '' }}</span>
          </div>
          <div class="cam-btn-grid">
            <button class="cam-btn" @click="rotateCamera" :title="$t('deviceClient.rotateHint')">
              <svg class="icon" viewBox="0 0 24 24"><polyline points="23 4 23 10 17 10"></polyline><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path></svg>
              <span>{{ $t('deviceClient.cameraRotate') }}</span>
            </button>
            <button class="cam-btn" :class="{ active: cameraMirrored }" @click="toggleMirror" :title="$t('deviceClient.mirrorHint')">
              <svg class="icon" viewBox="0 0 24 24"><path d="M12 2v20M7 8l-4 4 4 4M17 8l4 4-4 4"></path></svg>
              <span>{{ $t('deviceClient.cameraMirror') }}</span>
            </button>
          </div>
        </div>

        <!-- 5. 环境音监听 -->
        <div class="cam-section">
          <div class="cam-section-header">
            <span>{{ $t('deviceClient.audioMonitor') }}</span>
            <span class="cam-badge" :class="{ 'audio-on': !pageAudioMuted }">{{ pageAudioMuted ? $t('deviceClient.muted') : $t('deviceClient.monitoring') }}</span>
          </div>
          <div class="audio-control-row">
            <button class="cam-btn audio-toggle-btn" :class="{ active: !pageAudioMuted }" @click="togglePageMute">
              <svg v-if="!pageAudioMuted" class="icon" viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15 9a5 5 0 0 1 0 6"></path><path d="M17.7 6.3a9 9 0 0 1 0 11.4"></path></svg>
              <svg v-else class="icon" viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>
              <span>{{ pageAudioMuted ? $t('deviceClient.enableAudioMonitor') : $t('deviceClient.disableAudioMonitor') }}</span>
            </button>
          </div>
        </div>

        <!-- 6. 抓拍与即时录像 -->
        <div class="cam-section">
          <div class="cam-section-header">
            <span>{{ $t('deviceClient.securityEvidence') }}</span>
          </div>
          <div class="cam-btn-grid">
            <button class="cam-btn snapshot-btn" @click="takeCameraSnapshot" :title="$t('deviceClient.snapshotHint')">
              <svg class="icon" viewBox="0 0 24 24"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg>
              <span>{{ $t('deviceClient.hdSnapshot') }}</span>
            </button>
            <button 
              class="cam-btn record-btn" 
              :class="{ recording: isRecording }" 
              @click="toggleCameraRecording"
              :title="isRecording ? $t('deviceClient.stopRecordingHint') : $t('deviceClient.startRecordingHint')"
            >
              <span class="rec-dot"></span>
              <span>{{ isRecording ? $t('deviceClient.stopRecordingTime', { time: formattedRecordingTime }) : $t('deviceClient.localRecording') }}</span>
            </button>
          </div>
        </div>

        <!-- 7. 系统设置与退出 -->
        <div class="cam-section bottom-section">
          <div class="cam-btn-grid" style="grid-template-columns: repeat(3, 1fr);">
            <button class="cam-btn" @click="switchToDisplayMode" :title="$t('deviceClient.switchToDisplayHint')">
              <svg class="icon" viewBox="0 0 24 24"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"></rect><line x1="12" y1="18" x2="12.01" y2="18"></line></svg>
              <span>{{ $t('deviceClient.switchToDisplay') }}</span>
            </button>
            <button class="cam-btn" @click="showSettingsModal = true" :title="$t('deviceClient.cameraSettingsHint')">
              <svg class="icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>
              <span>{{ $t('settings.title') }}</span>
            </button>
            <button class="cam-btn danger-btn" @click="goBackToList" :title="$t('deviceClient.disconnectHint')">
              <svg class="icon" viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>
              <span>{{ $t('deviceClient.disconnect') }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 截图预览弹窗 -->
    <ScreenshotModal 
      v-if="showScreenshot" 
      :image-data="screenshotData" 
      @close="showScreenshot = false" 
    />

    <!-- UI 布局远程重绘抽屉 -->
    <LayoutInspector
      v-model:visible="showLayoutInspector"
      :webrtc="currentWebRTC"
      :device-id="currentId"
      :device-name="currentDevice?.displayName || currentId"
      :is-mobile="isMobile"
    />

    <!-- 连接设置弹窗 -->
    <SettingsModal configuration-status :agent-keys="currentDevice?.info?.settings_keys"
      v-if="showSettingsModal" 
      :settings="localSettings" 
      :is-connected="true"
      :ws-codec="isWebSocketMode"
      :available-video-codecs="currentDevice?.info?.video_codecs || ['h264']"
      :camera-support="cameraSupport"
      :is-custom="hasCustomSettings(currentId)"
      :locked-sections="policyLocked"
      :show-preview-tab="authStore.isAdmin"
      @close="showSettingsModal = false" 
      @save="saveSettings" 
      @reset="resetSettings"
    />

    <!-- 移动端快捷文本弹窗 -->
    <div v-if="showMobileQuickTextModal" class="modal-overlay" @click.self="showMobileQuickTextModal = false">
      <div class="modal-card mobile-quick-text-card">
        <div class="modal-header">
          <h3>{{ $t('deviceClient.quickTextTitle') }}</h3>
          <button class="close-btn" @click="showMobileQuickTextModal = false">✕</button>
        </div>
        <div class="modal-body custom-scrollbar">
          <!-- 移动端即时输入发送区 -->
          <div class="mobile-qt-input-section">
            <textarea
              ref="mobileQuickTextInputRef"
              v-model="quickTextCustomInput"
              class="mobile-qt-textarea custom-scrollbar"
              :placeholder="$t('deviceClient.customTextPlaceholder')"
              rows="2"
            ></textarea>
            <div class="mobile-qt-input-actions">
              <label class="popover-auto-enter-label">
                <input type="checkbox" v-model="quickTextAutoEnter" />
                <span>{{ $t('deviceClient.enterAfterSend') }}</span>
              </label>
              <div class="popover-action-btns">
                <button 
                  v-if="quickTextCustomInput.trim()" 
                  class="popover-save-btn" 
                  @click="saveCustomTextAsPhrase"
                >
                  {{ $t('deviceClient.saveAsPhraseBtn') }}
                </button>
                <button 
                  class="popover-send-btn" 
                  :disabled="!quickTextCustomInput.trim()" 
                  @click="sendCustomQuickText(); showMobileQuickTextModal = false"
                >
                  <span>{{ $t('deviceClient.send') }}</span>
                </button>
              </div>
            </div>
          </div>

          <div class="popover-section-divider">
            <span>{{ $t('deviceClient.savedPhrases') }}</span>
          </div>

          <div class="mobile-quick-text-list">
            <div 
              v-for="qt in quickTextStore.quickTexts" 
              :key="qt.id" 
              class="mobile-qt-item"
              @click="injectQuickTextToCurrent(qt); showMobileQuickTextModal = false"
            >
              <div class="mobile-qt-header">
                <span class="mobile-qt-title">{{ getQuickTextTitle(qt) }}</span>
                <span class="mobile-qt-enter" v-if="qt.autoEnter">{{ $t('deviceClient.enterKey') }}</span>
              </div>
              <div class="mobile-qt-content">{{ getQuickTextContent(qt) }}</div>
            </div>
            <div v-if="quickTextStore.quickTexts.length === 0" class="no-shortcuts">
              {{ $t('console.noQuickPhrases') }}
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 快速文本操作轻提示 Toast -->
    <transition name="fade">
      <div v-if="quickTextToastMessage" class="quick-text-toast">
        {{ quickTextToastMessage }}
      </div>
    </transition>

  </div>
</template>

<script setup>
import { agentOptions } from '@/utils/streamSync'
import CameraZoomSlider from '../components/CameraZoomSlider.vue'
import { ref, shallowRef, computed, onBeforeUnmount, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { debugLog, debugWarn } from '@/utils/debug'
import { useDeviceStore } from '@/stores/devices'
import { useWebRTC } from '@/composables/useWebRTC'
import { useWebSocketStream } from '@/composables/useWebSocketStream'
import { useKeymapStore } from '@/stores/keymap'
import { KeymapEngine } from '@/utils/keymapEngine'
import { getRenderedVideoRect } from '@/utils/renderedVideo'
import { TouchSlots } from '@/utils/touchSlots'
import { availableRtcVideoCodecs } from '@/utils/videoCodecs'
import { getDeviceSettings, saveDeviceSettings, hasCustomSettings, deleteDeviceSettings, applyPolicyToSettings, policyLockedSections, getCameraPreferences, saveCameraPreferences } from '@/utils/settings'
import { useAuthStore } from '@/stores/auth'
import { useGroupControlStore } from '@/stores/groupControl'
import { useQuickTextStore, getQuickTextTitle, getQuickTextContent } from '@/stores/quickTexts'
import ConnectionStatus from '@/components/ConnectionStatus.vue'
import ConnectionLogo from '@/components/ConnectionLogo.vue'
import ScreenshotModal from '@/components/ScreenshotModal.vue'
import SettingsModal from '@/components/SettingsModal.vue'
import KeymapEditor from '@/components/KeymapEditor.vue'
import LayoutInspector from '@/components/LayoutInspector.vue'

const { t } = useI18n()

const props = defineProps({
  deviceId: {
    type: String,
    default: null
  },
  isMini: {
    type: Boolean,
    default: false
  },
  isFocused: {
    type: Boolean,
    default: false
  },
  inputEnabled: {
    type: Boolean,
    default: true
  },
  audioMuted: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['recommend-layout', 'close'])

const deviceStore = useDeviceStore()
const currentId = computed(() => props.deviceId)
const groupControlStore = useGroupControlStore()
const quickTextStore = useQuickTextStore()

// --- 快捷文本下拉、即时输入与 Toast 状态 ---
const showQuickTextDropdown = ref(false)
const showMobileQuickTextModal = ref(false)
const quickTextCustomInput = ref('')
const quickTextAutoEnter = ref(false)
const isComposingQuickText = ref(false)
const quickTextInputRef = ref(null)
const mobileQuickTextInputRef = ref(null)
const quickTextToastMessage = ref('')
let quickTextToastTimer = null

function triggerQuickTextToast(msg) {
  quickTextToastMessage.value = msg
  if (quickTextToastTimer) clearTimeout(quickTextToastTimer)
  quickTextToastTimer = setTimeout(() => {
    quickTextToastMessage.value = ''
  }, 2000)
}

function toggleQuickTextDropdown() {
  showQuickTextDropdown.value = !showQuickTextDropdown.value
}

watch(showQuickTextDropdown, (val) => {
  if (val) {
    nextTick(() => {
      quickTextInputRef.value?.focus()
    })
  }
})

watch(showMobileQuickTextModal, (val) => {
  if (val) {
    nextTick(() => {
      mobileQuickTextInputRef.value?.focus()
    })
  }
})

function onQuickTextInputEnter(e) {
  if (isComposingQuickText.value || e?.isComposing) {
    return
  }
  sendCustomQuickText()
}

function sendCustomQuickText() {
  const text = quickTextCustomInput.value
  if (!text || !text.trim() || !currentId.value) return

  const autoEnter = quickTextAutoEnter.value

  let injected = false
  if (typeof webrtc.sendInjectText === 'function') {
    injected = webrtc.sendInjectText(text)
  }

  if (!injected) {
    quickTextStore.injectToDevice(currentId.value, text, autoEnter)
  } else if (autoEnter) {
    setTimeout(() => {
      if (typeof webrtc.sendInjectKeycode === 'function') {
        webrtc.sendInjectKeycode(0, 66)
        setTimeout(() => webrtc.sendInjectKeycode(1, 66), 30)
      }
    }, 80)
  }

  triggerQuickTextToast(t('deviceClient.textSentToast'))
  quickTextCustomInput.value = ''
}

function saveCustomTextAsPhrase() {
  const text = quickTextCustomInput.value.trim()
  if (!text) return
  const firstLine = text.split('\n')[0].trim()
  const title = firstLine.length > 15 ? firstLine.slice(0, 15) + '...' : firstLine
  quickTextStore.addQuickText({
    title: title || t('quickTexts.untitledPhrase'),
    content: text,
    autoEnter: quickTextAutoEnter.value
  })
  triggerQuickTextToast(t('deviceClient.phraseSavedToast'))
}

function injectQuickTextToCurrent(qt) {
  if (!qt || !currentId.value) return
  
  // 优先尝试当前直连实例的 sendInjectText (WebRTC/WebSocket 纯流零中转)
  let injected = false
  if (typeof webrtc.sendInjectText === 'function') {
    injected = webrtc.sendInjectText(qt.content)
  }
  
  // 未建连或通道未就绪则使用信令群控广播通道兜底
  if (!injected) {
    quickTextStore.injectToDevice(currentId.value, qt.content, qt.autoEnter)
  } else if (qt.autoEnter) {
    setTimeout(() => {
      if (typeof webrtc.sendInjectKeycode === 'function') {
        webrtc.sendInjectKeycode(0, 66)
        setTimeout(() => webrtc.sendInjectKeycode(1, 66), 30)
      }
    }, 80)
  }

  triggerQuickTextToast(t('deviceClient.injectedToast', { title: getQuickTextTitle(qt) }))
  showQuickTextDropdown.value = false
}

function goToConsoleQuickText() {
  showQuickTextDropdown.value = false
  deviceStore.openGlobalConsole(currentId.value, 'text')
}

function onGlobalClick(e) {
  if (showQuickTextDropdown.value && !e.target.closest('.quick-text-popover-menu') && !e.target.closest('.quick-text-sidebar-btn')) {
    showQuickTextDropdown.value = false
  }
}

// 多机直连环境下的焦点判定与音频判定
const effectiveFocused = computed(() => 
  props.isFocused || 
  deviceStore.focusedDeviceId === currentId.value || 
  deviceStore.activeDeviceIds.length <= 1 ||
  Boolean(!props.deviceId)
)
const effectiveAudioMuted = computed(() => {
  if (props.audioMuted) return true
  return pageAudioMuted.value
})

// --- Demo 模式动态仿真 Canvas 驱动 ---
const demoRipples = ref([])
let demoAnimationId = null

function runDemoLoop() {
  if (import.meta.env.VITE_DEMO_MODE !== 'true') return
  import('@/mock/demoEngine').then(({ renderMockScreenCanvas }) => {
    function loop() {
      const cvs = canvasElement.value
      if (cvs) {
        if (!cvs.width || cvs.width < 300) cvs.width = 360
        if (!cvs.height || cvs.height < 500) cvs.height = 640
        
        demoRipples.value.forEach(r => {
          r.radius += 2.5
          r.alpha -= 0.04
        })
        demoRipples.value = demoRipples.value.filter(r => r.alpha > 0)
        
        renderMockScreenCanvas(cvs, currentId.value, demoRipples.value)
      }
      demoAnimationId = requestAnimationFrame(loop)
    }
    loop()
  })
}

// --- 群控从机渲染与事件分发逻辑 ---
const lastSentMoveTime = {} // pointerId -> timestamp
const lastSentMoveCoords = {} // pointerId -> { x, y }
const THROTTLE_INTERVAL_MS = 25 // 40fps 
const MOVE_DISTANCE_THRESHOLD = 4 // 4px

// 群控广播发送处理 (包含滑动限流)
function handleGroupControlBroadcast(evt) {
  if (!groupControlStore.isGroupControlActive || groupControlStore.selectedSlaveIds.length === 0) return
  
  if (evt.type === 'touch' && evt.action === 2) { // Action 2 is MOVE
    const ptrId = evt.id
    const now = Date.now()
    const lastTime = lastSentMoveTime[ptrId] || 0
    const lastCoords = lastSentMoveCoords[ptrId]
    
    let shouldSend = false
    if (now - lastTime >= THROTTLE_INTERVAL_MS) {
      shouldSend = true
    } else if (lastCoords) {
      const dx = evt.x - lastCoords.x
      const dy = evt.y - lastCoords.y
      if (dx * dx + dy * dy >= MOVE_DISTANCE_THRESHOLD * MOVE_DISTANCE_THRESHOLD) {
        shouldSend = true
      }
    } else {
      shouldSend = true
    }
    
    if (!shouldSend) return
    
    lastSentMoveTime[ptrId] = now
    lastSentMoveCoords[ptrId] = { x: evt.x, y: evt.y }
  }
  
  deviceStore.sendGroupControlEvent(groupControlStore.selectedSlaveIds, evt)
}

function bindWebRTCEvents(webrtcInstance) {
  if (!webrtcInstance) return
  webrtcInstance.onControlEvent((evt) => {
    handleGroupControlBroadcast(evt)
  })
}

function toggleGroupControl() {
  const active = !groupControlStore.isGroupControlActive
  groupControlStore.toggleGroupControl(active, currentId.value)
}

const goBackToList = () => deviceStore.requestCloseAllDevices()

const switchToDisplayMode = () => {
  deviceStore.setDeviceMode(currentId.value, 'display')
}

const videoElement = ref(null)
const canvasElement = ref(null)
const hiddenInput = ref(null)
const containerRef = ref(null)
const isFullscreen = ref(false)
const isWebFullscreen = ref(false)
// 网页全屏下侧边栏折叠状态：默认折叠收起 (true)，避免全屏时遮挡触控和画面
const isWebFsSidebarCollapsed = ref(localStorage.getItem('cloudphone_webfs_sidebar_collapsed') !== 'false')
function toggleWebFsSidebar() {
  isWebFsSidebarCollapsed.value = !isWebFsSidebarCollapsed.value
  localStorage.setItem('cloudphone_webfs_sidebar_collapsed', String(isWebFsSidebarCollapsed.value))
}
const CLIPBOARD_SOURCE_LOCAL = 'local'
const CLIPBOARD_SOURCE_DEVICE = 'device'
const CLIPBOARD_SOURCE_KEYBOARD = 'keyboard'
const CLIPBOARD_ECHO_TTL_MS = 5000
let lastLocalClipboardText = ''
let lastDeviceClipboardText = ''
const pendingClipboardWrites = []
const showScreenshot = ref(false)
const screenshotData = ref(null)
const showSettingsModal = ref(false)
const showLayoutInspector = ref(false)
function toggleLayoutInspector() {
  showLayoutInspector.value = !showLayoutInspector.value
}
const cameraSupport = ref(true)

// 用户级设置管控：管理员配置的锁定项（码率/帧率/分辨率/音频）在 UI 置灰，服务端同步强制
const authStore = useAuthStore()
const policyLocked = computed(() => policyLockedSections(authStore.userPolicy))
// forbid_terminal：快捷键命令按钮（电源/HOME/BACK/音量/自定义按键）均经信令 command 通道下发，
// 后端已拦截，前端同步隐藏入口避免无效点击
const forbidTerminal = computed(() => authStore.forbidTerminal)

const currentSessionMode = deviceStore.getDeviceMode(currentId.value)
const windowMode = currentSessionMode === 'secondary-display'
const showWindowApps = ref(windowMode)
const windowSearch = ref('')
function sessionSettings() {
  const initialSettings = getDeviceSettings(currentId.value)

  if (currentSessionMode === 'camera') {
    initialSettings.videoSource = 'camera'
    const camPref = getCameraPreferences(currentId.value)
    initialSettings.cameraFacing = camPref.cameraFacing
    initialSettings.cameraId = camPref.cameraId
    initialSettings.cameraSize = camPref.cameraSize
    initialSettings.cameraFps = camPref.cameraFps
    initialSettings.cameraZoomRatio = camPref.cameraZoomRatio || 1.0
    initialSettings.cameraOrientation = camPref.cameraOrientation || 'auto'
    initialSettings.audioSource = camPref.audioSource || 'mic'
    initialSettings.cameraLowPower = Boolean(camPref.cameraLowPower)
    if (initialSettings.cameraLowPower) {
      initialSettings.audio = false
      initialSettings.pageAudioMuted = true
    }
  } else {
    initialSettings.videoSource = 'display'
  }

  return applyPolicyToSettings(initialSettings, authStore.userPolicy)
}
const localSettings = ref(sessionSettings())
const pageAudioMuted = ref(Boolean(localSettings.value.pageAudioMuted))

if (!authStore.userPolicy && authStore.token) {
  authStore.fetchMe().then(() => {
    localSettings.value = applyPolicyToSettings(localSettings.value, authStore.userPolicy)
  })
}

const scrcpyOptions = computed(() => {
  return agentOptions({
    ...(windowMode ? { appWindow: { width: 640, height: 960, secondary_display: true, icons: true } } : {}),
    max_fps: localSettings.value.fps,
    max_size: localSettings.value.size,
    bitrate: localSettings.value.bitrate * 1000000,
    min_bitrate: localSettings.value.minBitrate * 1000000,
    max_bitrate: localSettings.value.maxBitrate * 1000000,
    bwe: localSettings.value.bwe,
    audio: localSettings.value.audio,
    audio_gain: localSettings.value.audioGain,
    audio_source: localSettings.value.audioSource,
    audio_dup: localSettings.value.audioDup,
    audio_low_latency: localSettings.value.audioLowLatency,
    debug: localSettings.value.debug,
    snapshot_interval: localSettings.value.snapshotInterval,
    power_off: localSettings.value.powerOff,
    video_codec: availableRtcVideoCodecs(currentDevice.value?.info?.video_codecs || ['h264']).includes(localSettings.value.videoCodec)
      ? localSettings.value.videoCodec : 'h264',
    video_codec_options: localSettings.value.videoCodecOptions,
    camera: localSettings.value.camera,
    stay_awake: localSettings.value.stayAwake,
    video_source: localSettings.value.videoSource,
    camera_facing: localSettings.value.cameraFacing,
    camera_id: localSettings.value.cameraId,
    camera_size: localSettings.value.cameraSize,
    camera_fps: localSettings.value.cameraFps,
    camera_high_speed: localSettings.value.cameraHighSpeed,
    camera_ar: localSettings.value.cameraAr,
    camera_zoom: Number(localSettings.value.cameraZoomRatio) > 0 ? Number(localSettings.value.cameraZoomRatio) : 1.0,
    camera_orientation: localSettings.value.cameraOrientation || 'auto',
    camera_low_power: Boolean(localSettings.value.cameraLowPower)
  }, currentDevice.value?.info)
})

// --- 📷 摄像头监控专属状态与控制 ---
function sendDeviceKey(code) {
  webrtc.sendInjectKeycode(0, code)
  webrtc.sendInjectKeycode(1, code)
}
const isCameraMode = computed(() => localSettings.value?.videoSource === 'camera')

const currentDevice = computed(() => {
  return deviceStore.devices.find(d => d.id === currentId.value)
})

const availableLenses = computed(() => {
  const detected = webrtc.cameraLenses?.value?.length ? webrtc.cameraLenses.value : currentDevice.value?.info?.cameras
  if (Array.isArray(detected) && detected.length > 0) {
    return detected.map(cam => {
      let icon = '📷'
      let shortName = cam.name || `镜头 ${cam.id}`
      const zoom = cam.zoom || (cam.type === 'ultra_wide' ? 0.5 : (cam.type === 'telephoto' ? 5.0 : 1.0))
      if (cam.type === 'ultra_wide' || (cam.focal_length && cam.focal_length < 2.8) || zoom < 0.9) {
        icon = '🌐'
        shortName = `${Number(zoom.toPrecision(2))}x 广角`
      } else if (cam.type === 'telephoto' || (cam.focal_length && cam.focal_length >= 7.0) || zoom >= 2.5) {
        icon = '🔭'
        shortName = `${zoom.toFixed(1)}x 长焦`
      } else if (cam.facing === 'front') {
        icon = '🤳'
        shortName = '前置自拍'
      } else if (cam.facing === 'external') {
        icon = '🔌'
        shortName = '外接镜头'
      } else if (cam.id === '0' || cam.type === 'main') {
        icon = '📷'
        shortName = '1.0x 主摄'
      }
      return {
        key: `${cam.facing}_${cam.id}_${zoom}`,
        id: cam.id || '0',
        facing: cam.facing || 'back',
        zoom,
        name: cam.name || `${cam.facing} camera`,
        shortName,
        icon,
        torch: cam.torch === true
      }
    })
  }

  // 默认物理/虚拟镜头预设（后置所有多摄统一走 Camera 0 + 硬件 zoomRatio，绝不传递不存在的 2/3 导致崩溃）
  return [
    { key: 'back_main', id: '0', facing: 'back', zoom: 1.0, name: '后置主摄 (1.0x)', shortName: '1.0x 主摄', icon: '📷' },
    { key: 'back_wide', id: '0', facing: 'back', zoom: 0.5, name: '后置超广角 (0.5x)', shortName: '0.5x 广角', icon: '🌐' },
    { key: 'back_tele', id: '0', facing: 'back', zoom: 5.0, name: '后置长焦镜头', shortName: '长焦镜头', icon: '🔭' },
    { key: 'front_1', id: '1', facing: 'front', zoom: 1.0, name: '前置自拍镜头', shortName: '前置自拍', icon: '🤳' },
    { key: 'external', id: '', facing: 'external', zoom: 1.0, name: '外接摄像头', shortName: '外接镜头', icon: '🔌' }
  ]
})

function isLensActive(lens) {
  if (localSettings.value.cameraFacing !== lens.facing) return false
  if (lens.facing === 'back') {
    const currentZoom = localSettings.value.cameraZoomRatio || 1.0
    const targetZoom = lens.zoom || 1.0
    return (!localSettings.value.cameraId || localSettings.value.cameraId === lens.id) && Math.abs(currentZoom - targetZoom) < 0.001
  }
  return !localSettings.value.cameraId || localSettings.value.cameraId === lens.id
}

const currentLensName = computed(() => {
  const matched = availableLenses.value.find(l => isLensActive(l))
  if (matched) return matched.shortName || matched.name
  if (localSettings.value.cameraFacing === 'front') return '前置自拍'
  if (localSettings.value.cameraFacing === 'external') return '外接镜头'
  return '后置主摄'
})

const currentResText = computed(() => {
  const s = localSettings.value.cameraSize
  if (!s) return '1080P'
  if (s === '3840x2160') return '4K'
  if (s === '1920x1080') return '1080P'
  if (s === '1280x720') return '720P'
  if (s === '640x480') return '480P'
  return s
})

function selectLens(lens) {
  if (isLensActive(lens)) return
  localSettings.value.cameraFacing = lens.facing
  localSettings.value.cameraId = lens.id || ''
  cameraMirrored.value = (lens.facing === 'front')
  const targetZoom = Number(lens.zoom) > 0 ? Number(lens.zoom) : 1.0
  localSettings.value.cameraZoomRatio = targetZoom
  cameraZoom.value = 1.0
  saveCameraPreferences(currentId.value, {
    cameraFacing: lens.facing,
    cameraId: lens.id || '',
    cameraZoomRatio: targetZoom
  })
  reconnectStream(`正在切换至 [${lens.shortName || lens.name}]...`)
}

function selectResolution(res) {
  if (localSettings.value.cameraSize === res) return
  localSettings.value.cameraSize = res
  saveCameraPreferences(currentId.value, {
    cameraSize: res
  })
  const label = res === '3840x2160' ? '4K' : (res === '1920x1080' ? '1080P' : (res === '1280x720' ? '720P' : '480P'))
  reconnectStream(`正在切换分辨率至 [${label}]...`)
}

function toggleCameraLowPower() {
  const nextVal = !localSettings.value.cameraLowPower
  localSettings.value.cameraLowPower = nextVal
  if (nextVal) {
    localSettings.value.audio = false
    pageAudioMuted.value = true
    if (!localSettings.value.cameraFps || localSettings.value.cameraFps > 15) {
      localSettings.value.cameraFps = 15
    }
  } else {
    localSettings.value.audio = true
    localSettings.value.cameraFps = 30
  }
  saveCameraPreferences(currentId.value, {
    cameraLowPower: nextVal,
    cameraFps: localSettings.value.cameraFps
  })
  reconnectStream(nextVal ? '正在启动低功耗节能安防模式 (15FPS/关马达/关降噪/关声音)...' : '正在恢复常规监控模式...')
}

function reconnectStream(msg = '正在切换参数并重新建连...') {
  if (msg) {
    triggerQuickTextToast(msg)
  }
  if (isCameraMode.value) {
    saveCameraPreferences(currentId.value, {
      cameraFacing: localSettings.value.cameraFacing,
      cameraId: localSettings.value.cameraId,
      cameraSize: localSettings.value.cameraSize,
      cameraFps: localSettings.value.cameraFps,
      cameraZoomRatio: Number(localSettings.value.cameraZoomRatio) > 0 ? Number(localSettings.value.cameraZoomRatio) : 1.0,
      cameraOrientation: localSettings.value.cameraOrientation || 'auto',
      cameraLowPower: Boolean(localSettings.value.cameraLowPower),
      audioSource: localSettings.value.audioSource
    })
  }

  if (currentId.value) {
    disconnectStream()
    if (reconnectStreamTimer) {
      clearTimeout(reconnectStreamTimer)
      reconnectStreamTimer = null
    }
    reconnectStreamTimer = setTimeout(() => {
      reconnectStreamTimer = null
      currentWebRTC.value = createStreamInstance(currentId.value, scrcpyOptions.value)
      deviceStore.registerWebRTC(currentId.value, webrtc)
      setupWebRTC()
    }, 800)
  }
}

let reconnectStreamTimer = null

// PTZ 数字变焦与视口平移漫游
const cameraZoom = ref(1.0)
const cameraPanX = ref(0)
const cameraPanY = ref(0)
const isCameraPanning = ref(false)
const panStartPoint = { x: 0, y: 0 }
const panStartOffset = { x: 0, y: 0 }
const cameraRotation = ref(0) // 0, 90, 180, 270
const cameraMirrored = ref(localSettings.value.cameraFacing === 'front')

const videoStreamStyle = computed(() => {
  if (!isCameraMode.value) {
    return {}
  }
  return {
    transform: `rotate(${cameraRotation.value}deg) scaleX(${cameraMirrored.value ? -1 : 1}) translate(${cameraPanX.value}px, ${cameraPanY.value}px) scale(${cameraZoom.value})`,
    transformOrigin: 'center center',
    transition: isCameraPanning.value ? 'none' : 'transform 0.15s ease-out',
    cursor: cameraZoom.value > 1.0 ? (isCameraPanning.value ? 'grabbing' : 'grab') : 'default'
  }
})

function setZoom(val) {
  cameraZoom.value = val
  if (val <= 1.0) {
    cameraPanX.value = 0
    cameraPanY.value = 0
  }
}

function onZoomSliderChange() {
  if (cameraZoom.value <= 1.0) {
    cameraPanX.value = 0
    cameraPanY.value = 0
  }
}

function resetPTZ() {
  cameraZoom.value = 1.0
  cameraPanX.value = 0
  cameraPanY.value = 0
  cameraRotation.value = 0
  cameraMirrored.value = false
}

function rotateCamera() {
  cameraRotation.value = (cameraRotation.value + 90) % 360
}

function toggleMirror() {
  cameraMirrored.value = !cameraMirrored.value
}

function onCameraDblClick() {
  if (!isCameraMode.value) return
  if (cameraZoom.value > 1.0) {
    cameraZoom.value = 1.0
    cameraPanX.value = 0
    cameraPanY.value = 0
  } else {
    cameraZoom.value = 2.0
  }
}

// 实时时钟水印
const cameraClock = ref('')
let cameraClockTimer = null

function updateCameraClock() {
  const now = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  cameraClock.value = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
}

// 电池与温度告警
const deviceBatteryText = computed(() => {
  const stats = currentDevice.value?.stats
  if (!stats) return ''
  let text = ''
  if (stats.battery_level !== undefined && stats.battery_level >= 0) {
    text += `🔋 ${stats.battery_level}%`
  }
  if (stats.temperature !== undefined && stats.temperature > 0) {
    text += ` (${stats.temperature.toFixed(1)}°C)`
  }
  return text
})

const isBatteryTempHigh = computed(() => {
  const stats = currentDevice.value?.stats
  return Boolean(stats?.temperature && stats.temperature >= 45)
})

// 安防高清抓拍
function takeCameraSnapshot() {
  const video = videoElement.value
  const canvas = canvasElement.value
  const target = isWebCodecs.value ? canvas : video
  if (!target) return
  const offscreen = document.createElement('canvas')
  const w = target.videoWidth || target.width || 1920
  const h = target.videoHeight || target.height || 1080
  offscreen.width = w
  offscreen.height = h
  const ctx = offscreen.getContext('2d')
  ctx.drawImage(target, 0, 0, w, h)
  const dataUrl = offscreen.toDataURL('image/jpeg', 0.95)
  const a = document.createElement('a')
  const now = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  const timeStr = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
  a.download = `监控抓拍_${currentId.value}_${timeStr}.jpg`
  a.href = dataUrl
  a.click()
}

// 本地录像 (MediaRecorder)
const isRecording = ref(false)
const recordingDuration = ref(0)
let recordingTimer = null
let mediaRecorder = null
let recordedChunks = []

const formattedRecordingTime = computed(() => {
  const m = String(Math.floor(recordingDuration.value / 60)).padStart(2, '0')
  const s = String(recordingDuration.value % 60).padStart(2, '0')
  return `${m}:${s}`
})

function toggleCameraRecording() {
  if (isRecording.value) {
    stopRecording()
  } else {
    startRecording()
  }
}

function startRecording() {
  const stream = currentWebRTC.value?.stream?.value || videoElement.value?.srcObject || (canvasElement.value?.captureStream ? canvasElement.value.captureStream(30) : null)
  if (!stream) {
    alert(t('deviceClient.streamNotReady'))
    return
  }
  recordedChunks = []
  try {
    const mimeType = (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus'))
      ? 'video/webm;codecs=vp8,opus'
      : ((typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported('video/webm')) ? 'video/webm' : 'video/mp4')
    mediaRecorder = new MediaRecorder(stream, { mimeType })
    mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        recordedChunks.push(e.data)
      }
    }
    mediaRecorder.onstop = () => {
      const blob = new Blob(recordedChunks, { type: mimeType })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      const now = new Date()
      const pad = (n) => String(n).padStart(2, '0')
      const timeStr = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
      a.download = `监控录像_${currentId.value}_${timeStr}.${mimeType.includes('mp4') ? 'mp4' : 'webm'}`
      a.href = url
      a.click()
      URL.revokeObjectURL(url)
      recordedChunks = []
    }
    mediaRecorder.start(1000)
    isRecording.value = true
    recordingDuration.value = 0
    recordingTimer = setInterval(() => {
      recordingDuration.value++
    }, 1000)
  } catch (err) {
    console.error('Recording start failed:', err)
    alert(t('deviceClient.recordStartFailed') + err.message)
  }
}

function stopRecording() {
  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    try { mediaRecorder.stop() } catch (e) {}
  }
  isRecording.value = false
  if (recordingTimer) {
    clearInterval(recordingTimer)
    recordingTimer = null
  }
}

async function saveSettings(newSettings, original) {
  const savingId = currentId.value
  isSavingSettingsSelf = true
  try {
    await saveDeviceSettings(currentId.value, newSettings, original)
  } catch { window.alert(t('streamSettingsError')); return } finally {
    isSavingSettingsSelf = false
  }

  if (savingId !== currentId.value) return
  localSettings.value = newSettings
  pageAudioMuted.value = Boolean(newSettings.pageAudioMuted)
  // WebSocket 投屏直控模式：直接下发动态参数（支持码率热调 / 分辨率帧率平滑重置），无需卸载重载页面
  if (isWebSocketMode.value && currentId.value) {
    const fps = newSettings.fps || 30
    const maxSize = newSettings.size || 1080
    const bitrate = newSettings.bitrate || newSettings.previewBitrate || 4
    const stayAwake = newSettings.stayAwake !== false
    if (currentWebRTC.value && currentWebRTC.value.targetBitrate) {
      currentWebRTC.value.targetBitrate.value = bitrate
    }
    currentWebRTC.value?.requestPreview?.(fps, maxSize, bitrate, stayAwake, localSettings.value.videoCodec)
    return
  }
  
  // 在线协助可用当前授权重建连接，保留投屏面板和单设备设置。
  if (currentDevice.value?.info?.projection_on_demand) {
    reconnectStream()
    return
  }

  // WebRTC 模式与手动“关闭面板再点连接”同效：先卸载面板触发完整断开清理（onUnmounted → disconnect），
  // 等待 Agent 完成 scrcpy 停服/重启后再自动重开。
  // 原地断开即连会撞上 Agent 侧停服/重启窗口，导致新推流会话起不来。
  if (currentId.value) {
    const id = currentId.value
    const prevMode = deviceStore.getDeviceMode(id)
    deviceStore.clearActiveDevice()
    setTimeout(() => {
      deviceStore.setDeviceMode(id, prevMode)
      deviceStore.setActiveDevice(id)
    }, 1000)
  }
}

async function resetSettings() {
  isSavingSettingsSelf = true
  try {
    await deleteDeviceSettings(currentId.value)
  } catch { window.alert(t('streamSettingsError')); return } finally {
    isSavingSettingsSelf = false
  }
  localSettings.value = sessionSettings()
  pageAudioMuted.value = Boolean(localSettings.value.pageAudioMuted)

  if (isWebSocketMode.value && currentId.value) {
    const fps = localSettings.value.fps || 30
    const maxSize = localSettings.value.size || 1080
    const bitrate = localSettings.value.bitrate || 4
    const stayAwake = localSettings.value.stayAwake !== false
    currentWebRTC.value?.requestPreview?.(fps, maxSize, bitrate, stayAwake, localSettings.value.videoCodec)
    return
  }

  if (currentId.value) {
    disconnectStream()
    currentWebRTC.value = createStreamInstance(currentId.value, scrcpyOptions.value)
    deviceStore.registerWebRTC(currentId.value, webrtc)
    setupWebRTC()
  }
}

const toggleConsole = () => {
  if (deviceStore.showGlobalConsole && deviceStore.consoleDeviceId === currentId.value) {
    // 若控制台已开但处于底层（被连接界面遮挡），点击按钮优先将其提升至最前置顶，而非直接关闭
    if (deviceStore.activeTopLayer !== 'console') {
      deviceStore.setActiveTopLayer('console')
      return
    }
    deviceStore.closeGlobalConsole()
  } else {
    deviceStore.openGlobalConsole(currentId.value)
  }
}

// 手机悬浮菜单状态及拖拽
const showMobileMenu = ref(false)
const fabStyle = ref({ right: '24px', bottom: '24px' })
const isFabOnLeft = ref(false)
const isFabOnTop = ref(false)
let isDragging = false
let dragStartTime = 0
let startX = 0
let startY = 0

function onFabStart(e) {
  isDragging = false
  dragStartTime = Date.now()
  const ev = e.touches ? e.touches[0] : e
  startX = ev.clientX
  startY = ev.clientY
}

function onFabMove(e) {
  if (!dragStartTime) return
  const ev = e.touches ? e.touches[0] : e
  const dx = ev.clientX - startX
  const dy = ev.clientY - startY
  if (!isDragging && (Math.abs(dx) > 5 || Math.abs(dy) > 5)) {
    isDragging = true
  }
  if (isDragging) {
    let left = ev.clientX - 28 // 56/2 = 28 (center)
    let top = ev.clientY - 28
    
    if (left < 0) left = 0
    if (top < 0) top = 0
    if (left > window.innerWidth - 56) left = window.innerWidth - 56
    if (top > window.innerHeight - 56) top = window.innerHeight - 56
    
    isFabOnLeft.value = left < window.innerWidth / 2
    isFabOnTop.value = top < window.innerHeight / 2

    fabStyle.value = {
      left: left + 'px',
      top: top + 'px',
      right: 'auto',
      bottom: 'auto'
    }
  }
}

function onFabEnd(e) {
  if (dragStartTime && !isDragging && (Date.now() - dragStartTime < 500)) {
    showMobileMenu.value = !showMobileMenu.value
  }
  isDragging = false
  dragStartTime = 0
}

// 自定义按键
const customButtons = ref(JSON.parse(localStorage.getItem('cloudphone_custom_btns') || '[]'))

function addCustomButton() {
  const name = prompt(t('deviceClient.btnNamePrompt'))
  if (!name) return
  const cmd = prompt(t('deviceClient.adbCmdPrompt'))
  if (!cmd) return
  customButtons.value.push({ name: name.substring(0, 4), cmd })
  localStorage.setItem('cloudphone_custom_btns', JSON.stringify(customButtons.value))
}

function removeCustomButton(index) {
  if (confirm(t('deviceClient.confirmDeleteBtn'))) {
    customButtons.value.splice(index, 1)
    localStorage.setItem('cloudphone_custom_btns', JSON.stringify(customButtons.value))
  }
}

// 视频流统计信息
const videoStats = ref(null)
let statsInterval = null
const agentVersion = ref('unknown')
let stopAgentVersionWatch = null
let isSavingSettingsSelf = false

function createStreamInstance(deviceId, options) {
  const mode = deviceStore.getDeviceMode(deviceId)
  if (mode === 'websocket') {
    return useWebSocketStream(deviceId, { ...options, video_codec: localSettings.value.videoCodec })
  }
  return useWebRTC(deviceId, options)
}

const currentWebRTC = shallowRef(createStreamInstance(currentId.value, scrcpyOptions.value))
const webrtc = new Proxy({}, {
  get(target, prop) {
    const inst = currentWebRTC.value
    if (!inst) return undefined
    const val = inst[prop]
    if (typeof val === 'function') {
      return (...args) => val.apply(inst, args)
    }
    return val
  },
  set(target, prop, value) {
    if (currentWebRTC.value) {
      currentWebRTC.value[prop] = value
    }
    return true
  }
})

const isWebSocketMode = computed(() => {
  return deviceStore.getDeviceMode(currentId.value) === 'websocket' || Boolean(currentWebRTC.value?.isWebSocketStream)
})
const isWebCodecs = computed(() => Boolean(currentWebRTC.value?.isWebCodecsActive?.value))
const isCanvasRendering = computed(() => isWebSocketMode.value || isWebCodecs.value)
const filteredWindowApps = computed(() => {
  const q = windowSearch.value.trim().toLowerCase()
  return (webrtc.windowApps?.value || []).filter(a => [a.package, a.name].some(v => v?.toLowerCase().includes(q)))
})
function openWindowApp(pkg) {
  if (webrtc.sendAppWindow({ package: pkg })) {
    showWindowApps.value = false
    windowSearch.value = ''
  }
}
watch(() => webrtc.appWindowReady?.value, (ready, _, cleanup) => {
  if (!windowMode) return
  showWindowApps.value = true
  if (!ready || !containerRef.value) return
  let timer
  let lastSize = ''
  const box = containerRef.value
  const observer = new ResizeObserver(() => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      if (!box.clientWidth || !box.clientHeight) return
      const scale = Math.min(1, 4096 / Math.max(box.clientWidth, box.clientHeight))
      const width = Math.max(128, Math.round(box.clientWidth * scale))
      const height = Math.max(128, Math.round(box.clientHeight * scale))
      const key = width + 'x' + height
      if (key !== lastSize && webrtc.sendAppWindow({ width, height })) lastSize = key
    }, 220)
  })
  observer.observe(box)
  cleanup(() => { clearTimeout(timer); observer.disconnect() })
})
const activeMedia = computed(() => isCanvasRendering.value ? canvasElement.value : videoElement.value)

function toggleStreamMode() {
  // 只改 store 的连接模式：MultiDeviceItem 的 :key="deviceId_mode" 会驱动组件重挂载，
  // 由新实例 setup 时按新模式建连（旧实例 onUnmounted 里 disconnect）。不要再原地重连，
  // 原地重连 + watch 重连 + key 重挂载三套机制叠加会造成 2~3 次断连风暴与模式回弹竞态。
  const nextMode = isWebSocketMode.value ? 'display' : 'websocket'
  deviceStore.setDeviceMode(currentId.value, nextMode)
}

if (currentId.value) {
  deviceStore.registerWebRTC(currentId.value, webrtc)
  if (deviceStore.showGlobalConsole && !deviceStore.consoleDeviceId) {
    deviceStore.consoleDeviceId = currentId.value
  }
}

const keymapStore = useKeymapStore()
const isKeymapEditing = ref(false)
const touchSlots = new TouchSlots()
const activeScreenTouches = new Map()
const keymapEngine = new KeymapEngine(
  (action, cx, cy, id, coord) => webrtc.sendTouch(action, cx, cy, id, coord),
  (cmd) => webrtc.sendCommand(cmd),
  touchSlots
)

watch(() => keymapStore.activeProfile?.mappings, () => {
  keymapEngine.updateProfile(keymapStore.activeProfile)
}, { immediate: true, deep: true, flush: 'sync' })

const canUseKeymap = computed(() => props.inputEnabled && effectiveFocused.value &&
  !isCameraMode.value && !isKeymapEditing.value && currentWebRTC.value?.status.value === 'connected')

watch(canUseKeymap, (enabled) => {
  if (!enabled) releaseMappedInput()
}, { flush: 'sync' })

watch([() => props.inputEnabled, effectiveFocused], ([enabled, focused]) => {
  if (!enabled || !focused) isKeymapEditing.value = false
})

watch([showLayoutInspector, showScreenshot, showSettingsModal, showMobileQuickTextModal], (overlays) => {
  if (overlays.some(Boolean)) releaseMappedInput()
})

function releaseMappedInput() {
  keymapEngine.releaseAll()
}

function disconnectStream() {
  releaseMappedInput()
  for (const [identifier, { x, y }] of activeScreenTouches) {
    finishScreenTouch(identifier, x, y)
  }
  webrtc.disconnect()
}

function hasInputOverlay() {
  return showLayoutInspector.value || showScreenshot.value ||
    Boolean(document.querySelector('.modal-overlay, .modal, .settings-modal, .card-menu, .dialog'))
}

function isEditableTarget(target) {
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

function handleMappedKeyDown(e) {
  if (!canUseKeymap.value || e.defaultPrevented || e.isComposing || hasInputOverlay()) return false
  if (e.target !== hiddenInput.value && isEditableTarget(e.target)) return false
  if (e.ctrlKey || e.metaKey || e.altKey) return false
  const { width, height } = videoNaturalSize.value
  if (!getRenderedVideoRect(activeMedia.value, width, height, needRotateCoords.value)) return false

  if (!keymapEngine.handleKeyDown(e, width, height)) return false
  e.preventDefault()
  e.stopPropagation()
  return true
}

function handleMappedKeyUp(e) {
  const { width, height } = videoNaturalSize.value
  if (keymapEngine.handleKeyUp(e, width, height)) {
    e.preventDefault()
    e.stopPropagation()
  }
}

function onGlobalKeyDown(e) {
  if (e.target?.closest?.('.window-apps')) return
  if (!props.inputEnabled || !effectiveFocused.value || e.defaultPrevented || isKeymapEditing.value) return
  if ((e.key === 'Escape' || e.key === 'Esc') && isWebFullscreen.value) {
    toggleWebFullscreen()
    e.preventDefault()
    e.stopPropagation()
    return
  }
  if (e.target !== hiddenInput.value) handleMappedKeyDown(e)
}

function onGlobalPaste(e) {
  // 多机直连隔离：非焦点设备不处理全局粘贴
  if (!props.inputEnabled || !effectiveFocused.value) return

  if (isKeymapEditing.value) return
  const tag = e.target.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target.isContentEditable) return
  if (!videoNaturalSize.value.width) return
  const text = e.clipboardData?.getData('text')
  if (!text) return
  e.preventDefault()
  setDeviceClipboard(text, { paste: true, source: CLIPBOARD_SOURCE_LOCAL })
  debugLog('[Clipboard] Global paste routed to device')
}

function prunePendingClipboardWrites() {
  const now = Date.now()
  while (pendingClipboardWrites.length > 0 && pendingClipboardWrites[0].expiresAt <= now) {
    pendingClipboardWrites.shift()
  }
}

function rememberClipboardWrite(text, source, suppressBroadcast = false) {
  if (!text) return
  prunePendingClipboardWrites()
  pendingClipboardWrites.push({
    text,
    source,
    suppressBroadcast,
    expiresAt: Date.now() + CLIPBOARD_ECHO_TTL_MS
  })
}

function consumeClipboardWrite(text) {
  prunePendingClipboardWrites()
  const index = pendingClipboardWrites.findIndex(entry => entry.text === text)
  if (index === -1) return null
  const [entry] = pendingClipboardWrites.splice(index, 1)
  return entry
}

function setDeviceClipboard(text, { paste = false, source = CLIPBOARD_SOURCE_LOCAL, suppressBroadcast = false } = {}) {
  if (!text) return false
  const ok = webrtc.setClipboard(text, { paste, source, suppressBroadcast })
  if (ok) {
    rememberClipboardWrite(text, source, suppressBroadcast)
    if (source === CLIPBOARD_SOURCE_LOCAL) {
      lastLocalClipboardText = text
    }
  }
  return ok
}

function onGlobalWheel(e) {
  if (!e.defaultPrevented && e.target !== activeMedia.value && containerRef.value?.contains(e.target)) {
    handleWheel(e)
  }
}

function onWheel(e) {
  if (isCameraMode.value) {
    e.preventDefault()
    const delta = e.deltaY < 0 ? 0.2 : -0.2
    const newZoom = Math.min(10.0, Math.max(1.0, parseFloat((cameraZoom.value + delta).toFixed(1))))
    cameraZoom.value = newZoom
    if (cameraZoom.value === 1.0) {
      cameraPanX.value = 0
      cameraPanY.value = 0
    }
    return
  }
  handleWheel(e)
}

function wheelDeltaToScroll(delta) {
  if (!delta) return 0
  const magnitude = Math.max(1, Math.min(16, Math.round(Math.abs(delta) / 8)))
  return -Math.sign(delta) * magnitude
}

function handleWheel(e) {
  if (windowMode && showWindowApps.value) return
  if (!canUseKeymap.value || hasInputOverlay() || isEditableTarget(e.target)) return

  const { width, height } = videoNaturalSize.value
  const rotated = needRotateCoords.value
  const rect = getRenderedVideoRect(activeMedia.value, width, height, rotated)
  if (!rect) return
  const x = (e.clientX - rect.left) / rect.width
  const y = (e.clientY - rect.top) / rect.height
  if (x < 0 || x > 1 || y < 0 || y > 1) return

  if (keymapEngine.handleWheelEvent(e, width, height)) {
    e.preventDefault()
    return
  }

  const scrollV = wheelDeltaToScroll(e.deltaY)
  const scrollH = wheelDeltaToScroll(e.deltaX)
  if (scrollV || scrollH) {
    const coord = rotated ? rotateCoords(e.clientX, e.clientY) : null
    if (webrtc.sendScroll(e.clientX, e.clientY, scrollH, scrollV, coord)) e.preventDefault()
  }
}

// 布局推荐相关
let layoutInterval = null

// 手机端和视频方向检测
const isMobile = ref(window.innerWidth <= 1024)
const isVideoLandscape = ref(false)
const isScreenLandscape = ref(window.innerWidth > window.innerHeight)

function updateMobileState() {
  isMobile.value = window.innerWidth <= 1024
  isScreenLandscape.value = window.innerWidth > window.innerHeight
}

function onVideoLoaded() { checkAndRecommendLayout() }
function onVideoResize() { checkAndRecommendLayout() }

// 响应式重新连接
watch(currentId, (newId, oldId) => {
  if (newId) {
    if (deviceStore.showGlobalConsole) {
      deviceStore.consoleDeviceId = newId
    }
    disconnectStream()
    const sessionMode = deviceStore.getDeviceMode(newId)
    const st = getDeviceSettings(newId)
    st.videoSource = sessionMode
    if (sessionMode === 'camera') {
      const camPref = getCameraPreferences(newId)
      st.cameraFacing = camPref.cameraFacing
      st.cameraId = camPref.cameraId
      st.cameraSize = camPref.cameraSize
      st.cameraFps = camPref.cameraFps
      st.audioSource = camPref.audioSource || 'mic'
    }
    localSettings.value = applyPolicyToSettings(st, authStore.userPolicy)
    pageAudioMuted.value = Boolean(localSettings.value.pageAudioMuted)
    currentWebRTC.value = createStreamInstance(newId, scrcpyOptions.value)
    deviceStore.registerWebRTC(newId, webrtc)
    setupWebRTC()
  }
})

// 连接模式变化的重连由 MultiDeviceItem 的 :key="deviceId_mode" 重挂载统一承担，
// 此处不要再 watch 模式做原地重连（与 key 重挂载叠加会双重断连）。

function setupWebRTC() {
  bindWebRTCEvents(currentWebRTC.value)
  if (stopAgentVersionWatch) {
    stopAgentVersionWatch()
    stopAgentVersionWatch = null
  }
  agentVersion.value = webrtc.agentVersion.value
  stopAgentVersionWatch = watch(webrtc.agentVersion, (val) => {
    agentVersion.value = val || 'unknown'
  })

  if (webrtc && webrtc.cameraSupport) {
    cameraSupport.value = webrtc.cameraSupport.value
    watch(webrtc.cameraSupport, (val) => {
      cameraSupport.value = val
    })
  } else {
    cameraSupport.value = true
  }

  webrtc.setVideoGetter(() => videoElement.value)
  webrtc.setCanvasGetter(() => canvasElement.value)
  if (webrtc && webrtc.onFrameSize) {
    webrtc.onFrameSize((w, h) => {
      videoNaturalSize.value = { width: w, height: h }
      checkAndRecommendLayout()
    })
  }
  webrtc.setAudioMuted(effectiveAudioMuted.value)
  webrtc.connect()
  
  // 设置截图回调
  webrtc.onScreenshot((data) => {
    screenshotData.value = data
    showScreenshot.value = true
  })

  // 命令结果在共用组件 DeviceConsole 内处理，此处无需配置

let manualGetClipboardRequested = false
let manualGetClipboardTimer = null

// 设置剪切板回调
  webrtc.onClipboard((event) => {
    // 多机直连隔离：非焦点设备剪切板变动不冲刷覆盖宿主机本地剪切板
    if (!effectiveFocused.value) return

    const text = typeof event === 'string' ? event : (event?.text || '')
    if (!text) {
      return
    }
    const isManual = manualGetClipboardRequested
    manualGetClipboardRequested = false

    const source = event?.source || CLIPBOARD_SOURCE_DEVICE
    const echo = consumeClipboardWrite(text)
    if (!isManual) {
      if (source === CLIPBOARD_SOURCE_KEYBOARD || echo?.suppressBroadcast) {
        debugLog('[Clipboard] Ignored keyboard/temporary clipboard echo')
        return
      }
      if (echo) {
        lastDeviceClipboardText = text
        debugLog('[Clipboard] Ignored local clipboard echo from device')
        return
      }
      if (text === lastDeviceClipboardText && text === lastLocalClipboardText) {
        return
      }
    }

    lastDeviceClipboardText = text
    copyTextToLocal(text).then(ok => {
      lastLocalClipboardText = text
      debugLog('[Clipboard] Auto synced from device, ok:', ok)
      if (ok) {
        triggerQuickTextToast(t('deviceClient.clipboardSyncedToast'))
      } else if (isManual) {
        prompt(t('deviceClient.copyManualPrompt'), text)
      }
    }).catch(err => {
      debugWarn('[Clipboard] Failed to auto sync to local:', err)
      if (isManual) {
        prompt(t('deviceClient.copyManualPrompt'), text)
      }
    })
  })

  // 启动视频流统计轮询
  videoStats.value = null
  webrtc.resetStats()
  if (statsInterval) clearInterval(statsInterval)
  statsInterval = setInterval(async () => {
    const stats = await webrtc.getVideoStats()
    if (stats) videoStats.value = stats
  }, 1000)
}

const handlePopState = (e) => {
  // 当用户按下物理返回键，或者浏览器后退时
  // 多机直连下每个 DeviceClient 实例都会收到 popstate 广播：
  // 只让当前聚焦的实例响应，且只关闭自己，避免一次返回键把 N 台设备全部断开
  if (!effectiveFocused.value) return
  deviceStore.requestCloseDevice(currentId.value)
}

function onWindowFocus() {
  if (isComposingText.value) return
  // 多机直连隔离：仅当前聚焦的直控视口响应切屏剪切板自动同步
  if (!effectiveFocused.value) return

  if (navigator.clipboard && navigator.clipboard.readText) {
    navigator.clipboard.readText().then(text => {
      if (text && text !== lastLocalClipboardText) {
        setDeviceClipboard(text, { paste: false, source: CLIPBOARD_SOURCE_LOCAL })
        debugLog('[Clipboard] Auto synced local clipboard to device')
      }
    }).catch(() => {
      // 静默失败，不打扰用户
    })
  }
}

function handleSettingsUpdated(event) {
  if (isSavingSettingsSelf) {
    return
  }
  const updatedId = event.detail?.deviceId
  if (!updatedId || updatedId === currentId.value) {
    const next = sessionSettings()
    if (Object.keys(next).every(k => next[k] === localSettings.value[k])) return
    localSettings.value = next
    pageAudioMuted.value = Boolean(localSettings.value.pageAudioMuted)
    if (currentId.value) {
      if (isWebSocketMode.value) {
        const fps = localSettings.value.fps || 30
        const maxSize = localSettings.value.size || 1080
        const bitrate = localSettings.value.bitrate || 4
        const stayAwake = localSettings.value.stayAwake !== false
        currentWebRTC.value?.requestPreview?.(fps, maxSize, bitrate, stayAwake, localSettings.value.videoCodec)
        return
      }
      disconnectStream()
      currentWebRTC.value = createStreamInstance(currentId.value, scrcpyOptions.value)
      deviceStore.registerWebRTC(currentId.value, webrtc)
      setupWebRTC()
    }
  }
}

// 监听音频静音状态动态同步
watch(effectiveAudioMuted, (val) => {
  if (webrtc && typeof webrtc.setAudioMuted === 'function') {
    webrtc.setAudioMuted(val)
  }
})

onMounted(() => {
  window.history.pushState({ panel: 'open' }, '')
  window.addEventListener('popstate', handlePopState)
  window.addEventListener('cloudphone-settings-updated', handleSettingsUpdated)
  
  setupWebRTC()
  runDemoLoop()
  updateCameraClock()
  cameraClockTimer = setInterval(updateCameraClock, 1000)

  quickTextStore.fetchQuickTexts()
  document.addEventListener('click', onGlobalClick)

  document.addEventListener('fullscreenchange', handleFullscreenChange)
  document.addEventListener('keydown', onGlobalKeyDown)
  document.addEventListener('keyup', handleMappedKeyUp, true)
  window.addEventListener('blur', releaseMappedInput)
  document.addEventListener('paste', onGlobalPaste)
  document.addEventListener('wheel', onGlobalWheel, { passive: false })
  layoutInterval = setInterval(checkAndRecommendLayout, 2000)
  nowTickTimer = setInterval(() => { nowTick.value = Date.now() }, 30000)
  window.addEventListener('resize', updateMobileState)
  window.addEventListener('focus', onWindowFocus)
})

function handleFullscreenChange() {
  const nowFs = !!document.fullscreenElement
  if (nowFs !== isFullscreen.value) {
    if (nowFs) {
      triggerQuickTextToast(t('deviceClient.sysFsEnterToast'))
    } else {
      triggerQuickTextToast(t('deviceClient.sysFsExitToast'))
    }
  }
  isFullscreen.value = nowFs
  if (isFullscreen.value) {
    if (isWebFullscreen.value) {
      document.body.classList.remove('web-fullscreen')
      document.body.classList.remove('has-web-fullscreen')
      isWebFullscreen.value = false
    }
  }
}

onBeforeUnmount(disconnectStream)

onUnmounted(() => {
  document.removeEventListener('click', onGlobalClick)
  if (cameraClockTimer) clearInterval(cameraClockTimer)
  if (fsUiHideTimer) { clearTimeout(fsUiHideTimer); fsUiHideTimer = null }
  if (recordingTimer) clearInterval(recordingTimer)
  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    try { mediaRecorder.stop() } catch (e) {}
  }
  if (demoAnimationId) {
    cancelAnimationFrame(demoAnimationId)
    demoAnimationId = null
  }
  if (stopAgentVersionWatch) {
    stopAgentVersionWatch()
    stopAgentVersionWatch = null
  }
  // 退出群控主控模式
  if (groupControlStore.masterId === currentId.value) {
    groupControlStore.toggleGroupControl(false)
  }
  // Close PiP window if open
  if (pipWindow) {
    pipWindow.close()
    pipWindow = null
  }
  // Remove web-fullscreen class
  document.body.classList.remove('web-fullscreen')
  document.body.classList.remove('has-web-fullscreen')
  isWebFullscreen.value = false
  window.removeEventListener('popstate', handlePopState)
  window.removeEventListener('cloudphone-settings-updated', handleSettingsUpdated)
  // 注意：卸载时不要重置连接模式（setDeviceMode 'display'）——
  // 模式切换(:key 重挂载)和网格最大化(v-if 互斥)都会经过卸载，重置会把 websocket/camera 模式偷改回 display。
  // 模式的清理由 store 的 closeDevice/closeAllDevices 负责。
  if (currentId.value && deviceStore.getWebRTC(currentId.value) === webrtc) {
    deviceStore.unregisterWebRTC(currentId.value)
  }
  if (reconnectStreamTimer) {
    clearTimeout(reconnectStreamTimer)
    reconnectStreamTimer = null
  }
  document.removeEventListener('fullscreenchange', handleFullscreenChange)
  document.removeEventListener('keydown', onGlobalKeyDown)
  document.removeEventListener('keyup', handleMappedKeyUp, true)
  window.removeEventListener('blur', releaseMappedInput)
  document.removeEventListener('paste', onGlobalPaste)
  document.removeEventListener('wheel', onGlobalWheel)
  if (layoutInterval) clearInterval(layoutInterval)
  if (statsInterval) clearInterval(statsInterval)
  if (nowTickTimer) clearInterval(nowTickTimer)
  window.removeEventListener('resize', updateMobileState)
  window.removeEventListener('focus', onWindowFocus)
})

async function copyTextToLocal(text) {
  if (!text) return false
  if (navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch (e) {
      // 降级使用 textarea + execCommand
    }
  }
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const success = document.execCommand('copy')
    document.body.removeChild(ta)
    return success
  } catch (err) {
    debugWarn('[Clipboard] copyTextToLocal fallback failed:', err)
    return false
  }
}

function sendClipboardToDevice() {
  if (navigator.clipboard && navigator.clipboard.readText) {
    navigator.clipboard.readText().then(text => {
      if (text) {
        const ok = setDeviceClipboard(text, { paste: true, source: CLIPBOARD_SOURCE_LOCAL })
        if (ok) {
          debugLog('[Clipboard] Sent to device')
          triggerQuickTextToast(t('deviceClient.clipboardSentToast'))
        }
      } else {
        alert(t('deviceClient.clipboardEmpty'))
      }
    }).catch(err => {
      const text = prompt(t('deviceClient.enterClipboardText'), lastLocalClipboardText)
      if (text) {
        const ok = setDeviceClipboard(text, { paste: true, source: CLIPBOARD_SOURCE_LOCAL })
        if (ok) {
          triggerQuickTextToast(t('deviceClient.clipboardSentToast'))
        }
      }
    })
  } else {
    const text = prompt(t('deviceClient.enterClipboardText'), lastLocalClipboardText)
    if (text) {
      const ok = setDeviceClipboard(text, { paste: true, source: CLIPBOARD_SOURCE_LOCAL })
      if (ok) {
        triggerQuickTextToast(t('deviceClient.clipboardSentToast'))
      }
    }
  }
}

function getClipboardFromDevice() {
  manualGetClipboardRequested = true
  if (manualGetClipboardTimer) clearTimeout(manualGetClipboardTimer)
  manualGetClipboardTimer = setTimeout(() => {
    manualGetClipboardRequested = false
  }, 3000)

  const ok = webrtc.getClipboard()
  if (ok) {
    debugLog('[Clipboard] Requested clipboard from device')
    triggerQuickTextToast(t('deviceClient.clipboardRequestedToast'))
  } else {
    debugWarn('[Clipboard] Failed to request clipboard from device')
  }
}

const statusText = computed(() => {
  const map = {
    'connected': t('deviceClient.statusConnected'),
    'connecting': t('deviceClient.statusConnecting'),
    'signaling': t('deviceClient.statusSignaling'),
    'waiting_projection': t('deviceClient.projectionWaiting'),
    'disconnected': t('deviceClient.statusDisconnected'),
    'error': t('deviceClient.statusError')
  }
  return map[currentWebRTC.value.status.value] || currentWebRTC.value.status.value
})

const loadingText = computed(() => {
  if (currentWebRTC.value.status.value === 'waiting_projection') return t('deviceClient.projectionWaiting')
  if (currentWebRTC.value.status.value === 'waiting_offer') return t('deviceClient.waitingDevice')
  return t('deviceClient.establishingConn')
})

// 蒙板上方：当前连接用户 + 账号剩余有效期（每 30s 刷新一次显示）
const nowTick = ref(Date.now())
let nowTickTimer = null

function formatDuration(ms) {
  const d = Math.floor(ms / 86400000)
  const h = Math.floor((ms % 86400000) / 3600000)
  const m = Math.floor((ms % 3600000) / 60000)
  if (d > 0) return t('common.remainDaysHours', { d, h })
  if (h > 0) return t('common.remainHoursMins', { h, m })
  return t('common.remainMins', { m: Math.max(1, m) })
}

const connMetaText = computed(() => {
  const name = authStore.username
  if (!name) return ''
  // 显示当前设备的租约剩余时长（而非账号截止日）；无租约或永久租约时只显示用户名
  const p = authStore.userPolicy
  const leases = p && Array.isArray(p.leases) ? p.leases : []
  const lease = leases.find(l => l && l.device_id === currentId.value)
  const expDate = lease && lease.expires_at ? new Date(lease.expires_at) : null
  if (!expDate || Number.isNaN(expDate.getTime()) || expDate.getFullYear() <= 1) return `👤 ${name}`
  const ms = expDate.getTime() - nowTick.value
  if (ms <= 0) return t('deviceClient.leaseExpiredUser', { name })
  return t('deviceClient.leaseRemainingUser', { name, duration: formatDuration(ms) })
})

const showOverlay = computed(() => currentWebRTC.value.status.value !== 'connected')

// 是否需要旋转坐标（手机端竖屏握持且视频横屏）
const needRotateCoords = computed(() => !windowMode && isMobile.value && isVideoLandscape.value && !isScreenLandscape.value)

// 存储视频实际尺寸用于坐标转换
const videoNaturalSize = ref({ width: 0, height: 0 })

watch([() => videoNaturalSize.value.width, () => videoNaturalSize.value.height], releaseMappedInput)

function checkAndRecommendLayout() {
  const media = activeMedia.value
  if (!media) return
  const videoW = media.videoWidth || media.width || videoNaturalSize.value.width || 0
  const videoH = media.videoHeight || media.height || videoNaturalSize.value.height || 0
  if (!videoW || !videoH) return
  const isPhysical = videoW > videoH
  const rot = webrtc.deviceRotation ? webrtc.deviceRotation.value : 0
  const isHwc = (rot === 90 || rot === 270) && !isPhysical
  const landscape = isPhysical || isHwc
  const ratio = isHwc ? (videoH / videoW) : (videoW / videoH)
  isVideoLandscape.value = landscape
  if (videoW !== videoNaturalSize.value.width || videoH !== videoNaturalSize.value.height) {
    videoNaturalSize.value = { width: videoW, height: videoH }
  }
  if (windowMode) return
  emit('recommend-layout', { isLandscape: landscape, ratio: ratio })
}

// 旋转坐标转换
function rotateCoords(clientX, clientY) {
  if (!needRotateCoords.value) return { x: clientX, y: clientY }
  const { width, height } = videoNaturalSize.value
  const rect = getRenderedVideoRect(activeMedia.value, width, height, true)
  if (!rect) return { x: clientX, y: clientY }
  return {
    x: (clientY - rect.top) / rect.height * width,
    y: (1 - (clientX - rect.left) / rect.width) * height,
    isRotated: true
  }
}

function retry() {
  disconnectStream()
  webrtc.connect()
}

// iOS Safari（及所有 iOS 浏览器内核）不支持任意 HTML 容器的 Fullscreen API，
// 此时"全屏"按钮自动退化为 CSS 页面全屏
const nativeFullscreenSupported = ref(!!document.fullscreenEnabled)

const isIOS = computed(() => {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || 
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
})

const isStandalonePWA = computed(() => {
  return window.navigator?.standalone === true || 
    window.matchMedia?.('(display-mode: standalone)').matches
})

function toggleFullscreen() {
  // 1. 若当前已处于系统全屏，退出系统全屏
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {})
    return
  }
  // 2. 若当前已处于网页全屏，退出网页全屏
  if (isWebFullscreen.value) {
    toggleWebFullscreen()
    return
  }
  // 3. 优先尝试原生系统全屏（如 Android / 桌面端）
  if (nativeFullscreenSupported.value && containerRef.value?.requestFullscreen) {
    containerRef.value.requestFullscreen().catch(() => {
      // 降级为网页全屏（如 iPhone iOS Safari/Chrome）
      toggleWebFullscreen()
    })
  } else {
    // 原生不支持（如 iPhone），直接启用网页全屏
    toggleWebFullscreen()
  }
}

// 页面全屏下的悬浮 UI（右侧工具栏、全屏退出按键、移动端浮动操作球）自动隐藏：鼠标/触摸活动时显示，静止 2.5s 后淡出
const fsUiVisible = ref(true)
let fsUiHideTimer = null
function onFsUiActivity() {
  if (!isWebFullscreen.value && !isFullscreen.value) return
  fsUiVisible.value = true
  if (fsUiHideTimer) clearTimeout(fsUiHideTimer)
  fsUiHideTimer = setTimeout(() => { fsUiVisible.value = false }, 2500)
}

function toggleWebFullscreen() {
  if (!isWebFullscreen.value) {
    // 如果处于系统全屏，先退出系统全屏
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {})
    }
    document.body.classList.add('has-web-fullscreen')
    isWebFullscreen.value = true
    onFsUiActivity()
    triggerQuickTextToast(t('deviceClient.webFsEnterToast'))

    // 若是 iOS 设备且当前不是独立的 PWA 模式，弹出友好提示
    if (isIOS.value && !isStandalonePWA.value) {
      setTimeout(() => {
        triggerQuickTextToast(t('deviceClient.iosPwaTip'))
      }, 1500)
    }
  } else {
    document.body.classList.remove('has-web-fullscreen')
    document.body.classList.remove('web-fullscreen')
    isWebFullscreen.value = false
    if (fsUiHideTimer) { clearTimeout(fsUiHideTimer); fsUiHideTimer = null }
    fsUiVisible.value = true
    triggerQuickTextToast(t('deviceClient.webFsExitToast'))
  }
}

const pictureInPictureSupported = computed(() => {
  return !!('documentPictureInPicture' in window) || !!document.pictureInPictureEnabled
})
const isPiP = ref(false)
let pipWindow = null

async function togglePictureInPicture() {
  if (!videoElement.value) return

  // If already in PiP, exit
  if (isPiP.value) {
    if (pipWindow) {
      pipWindow.close()
      // cleanup handled by pagehide listener
    } else if (document.pictureInPictureElement) {
      await document.exitPictureInPicture()
    }
    isPiP.value = false
    triggerQuickTextToast(t('deviceClient.pipExitToast'))
    return
  }

  // Try Document PiP first (supports interaction)
  if ('documentPictureInPicture' in window) {
    try {
      const video = videoElement.value
      const vw = video.videoWidth || 480
      const vh = video.videoHeight || 854
      // Scale down to reasonable PiP size
      const scale = Math.min(400 / vw, 700 / vh, 1)
      const pipW = Math.round(vw * scale)
      const pipH = Math.round(vh * scale)

      pipWindow = await window.documentPictureInPicture.requestWindow({
        width: pipW,
        height: pipH,
      })

      // Copy stylesheets into PiP window
      const styles = document.querySelectorAll('style, link[rel="stylesheet"]')
      styles.forEach(s => {
        pipWindow.document.head.appendChild(s.cloneNode(true))
      })

      // Add PiP-specific styles
      const pipStyle = pipWindow.document.createElement('style')
      pipStyle.textContent = `
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { background: #000; overflow: hidden; width: 100%; height: 100vh; display: flex; align-items: center; justify-content: center; }
        .pip-video-container { width: 100%; height: 100%; position: relative; display: flex; align-items: center; justify-content: center; }
        video { width: 100%; height: 100%; object-fit: contain; display: block; }
      `
      pipWindow.document.head.appendChild(pipStyle)

      // Create container and move video into PiP window
      const container = pipWindow.document.createElement('div')
      container.className = 'pip-video-container'
      container.appendChild(video)
      pipWindow.document.body.appendChild(container)

      isPiP.value = true
      triggerQuickTextToast(t('deviceClient.pipEnterToast'))

      // When PiP window closes, move video back
      pipWindow.addEventListener('pagehide', () => {
        const mainContainer = containerRef.value
        if (mainContainer && video) {
          // Re-insert video before the textarea (hidden-keyboard-input)
          const textarea = mainContainer.querySelector('.hidden-keyboard-input')
          if (textarea) {
            mainContainer.insertBefore(video, textarea)
          } else {
            mainContainer.appendChild(video)
          }
        }
        isPiP.value = false
        pipWindow = null
        triggerQuickTextToast(t('deviceClient.pipExitToast'))
      })

      return
    } catch (err) {
      console.warn('Document PiP failed, falling back to standard PiP:', err)
      pipWindow = null
    }
  }

  // Fallback: standard PiP (view-only, no interaction)
  try {
    await videoElement.value.requestPictureInPicture()
    isPiP.value = true
    triggerQuickTextToast(t('deviceClient.pipEnterToast'))
    videoElement.value.addEventListener('leavepictureinpicture', () => {
      isPiP.value = false
      triggerQuickTextToast(t('deviceClient.pipExitToast'))
    }, { once: true })
  } catch (err) {
    console.error('PiP error:', err)
  }
}


function takeScreenshot() {
  webrtc.requestScreenshot()
}


function quickKey(cmd) {
  if (windowMode && cmd === 'input keyevent 3') { showWindowApps.value = true; return }
  if (windowMode && /^input keyevent [0-9]+$/.test(cmd)) {
    const code = Number(cmd.split(' ').pop())
    sendDeviceKey(code)
    return
  }
  webrtc.sendCommand(cmd)
}

function togglePageMute() {
  if (props.audioMuted) {
    deviceStore.focusDevice(currentId.value)
  }
  pageAudioMuted.value = webrtc.toggleAudioMuted()
}

function quitAgent() {
  if (confirm(t('deviceClient.confirmStopAgent', { id: currentId.value }))) {
    deviceStore.quitAgent(currentId.value)
  }
}

const CONTROL_KEY_MAP = {
  'Enter': 66,
  'Backspace': 67,
  'Delete': 112,
  'Tab': 61,
  'Escape': 111,
  'ArrowUp': 19,
  'ArrowDown': 20,
  'ArrowLeft': 21,
  'ArrowRight': 22,
  'Space': 62,
  ' ': 62
}

function onKeyboardKeyDown(e) {
  debugLog('[Keyboard] KeyDown:', e.key, e.code, 'isComposing:', e.isComposing)
  if (e.isComposing) return
  if (!props.inputEnabled || !effectiveFocused.value || isKeymapEditing.value) return
  if (!videoNaturalSize.value.width) return

  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
    return
  }

  if (handleMappedKeyDown(e)) return

  // 2. 处理控制键 (Inject Keycode)
  const androidCode = CONTROL_KEY_MAP[e.key]
  if (androidCode !== undefined) {
    debugLog('[Keyboard] Injecting keycode DOWN:', androidCode, e.key)
    webrtc.sendInjectKeycode(0, androidCode) // Action Down
    e.preventDefault()
    e.stopPropagation()
  }
}

function onKeyboardKeyUp(e) {
  debugLog('[Keyboard] KeyUp:', e.key, e.code, 'isComposing:', e.isComposing)
  if (e.isComposing) return
  if (!props.inputEnabled || !effectiveFocused.value || isKeymapEditing.value) return
  if (!videoNaturalSize.value.width) return

  const androidCode = CONTROL_KEY_MAP[e.key]
  if (androidCode !== undefined) {
    debugLog('[Keyboard] Injecting keycode UP:', androidCode, e.key)
    webrtc.sendInjectKeycode(1, androidCode) // Action Up
    e.preventDefault()
    e.stopPropagation()
  }
}

const isComposingText = ref(false)

function onCompositionStart(e) {
  isComposingText.value = true
  debugLog('[Keyboard] IME Composition started')
}

function onCompositionEnd(e) {
  isComposingText.value = false
  debugLog('[Keyboard] IME Composition ended. data:', e.data)
  if (e.data) {
    webrtc.sendInjectText(e.data)
  }
  if (hiddenInput.value) {
    hiddenInput.value.value = ''
  }
}

function onKeyboardInput(e) {
  if (isComposingText.value) {
    debugLog('[Keyboard] input ignored (IME composing in progress)')
    return
  }
  const text = e.target.value
  debugLog('[Keyboard] Input event text (direct):', text)
  if (text.length > 0) {
    webrtc.sendInjectText(text)
    // 立即清空输入框
    e.target.value = ''
  }
}

function onKeyboardPaste(e) {
  if (isKeymapEditing.value) return
  if (!videoNaturalSize.value.width) return
  const text = e.clipboardData?.getData('text')
  if (!text) return
  e.preventDefault()
  setDeviceClipboard(text, { paste: true, source: CLIPBOARD_SOURCE_LOCAL })
  debugLog('[Keyboard] paste event routed to device clipboard')
}

let mouseDown = false
function onMouseDown(e) { 
  if (isCameraMode.value) {
    if (cameraZoom.value > 1.0) {
      isCameraPanning.value = true
      panStartPoint.x = e.clientX
      panStartPoint.y = e.clientY
      panStartOffset.x = cameraPanX.value
      panStartOffset.y = cameraPanY.value
    }
    e.preventDefault()
    return
  }
  if (e.button === 1) { // 中键 -> HOME
    webrtc.sendInjectKeycode(0, 3)
    e.preventDefault()
    return
  }
  if (e.button === 2) { // 右键 -> BACK
    webrtc.sendInjectKeycode(0, 4)
    e.preventDefault()
    return
  }
  const coord = rotateCoords(e.clientX, e.clientY)
  mouseDown = true; 
  deviceStore.focusDevice(currentId.value)
  if (import.meta.env.VITE_DEMO_MODE === 'true' && canvasElement.value) {
    const rect = canvasElement.value.getBoundingClientRect()
    const cvsX = (e.clientX - rect.left) * (canvasElement.value.width / (rect.width || 1))
    const cvsY = (e.clientY - rect.top) * (canvasElement.value.height / (rect.height || 1))
    demoRipples.value.push({ x: cvsX, y: cvsY, radius: 10, alpha: 0.8 })
  }
  webrtc.sendTouch(0, e.clientX, e.clientY, -1, coord)
  if (hiddenInput.value) {
    hiddenInput.value.focus()
    debugLog('[Keyboard] focused hidden input element. activeElement:', document.activeElement ? document.activeElement.tagName : 'none')
  }
  e.preventDefault() // 阻止默认行为，防止焦点被 video 夺走！
}
function onMouseMove(e) { 
  if (isCameraMode.value) {
    if (isCameraPanning.value) {
      const dx = e.clientX - panStartPoint.x
      const dy = e.clientY - panStartPoint.y
      cameraPanX.value = panStartOffset.x + dx
      cameraPanY.value = panStartOffset.y + dy
    }
    return
  }
  if (mouseDown) {
    const coord = rotateCoords(e.clientX, e.clientY)
    webrtc.sendTouch(2, e.clientX, e.clientY, -1, coord)
  }
}
function onMouseUp(e) { 
  if (isCameraMode.value) {
    isCameraPanning.value = false
    return
  }
  if (e.button === 1) { // 中键 -> HOME
    webrtc.sendInjectKeycode(1, 3)
    e.preventDefault()
    return
  }
  if (e.button === 2) { // 右键 -> BACK
    webrtc.sendInjectKeycode(1, 4)
    e.preventDefault()
    return
  }
  const coord = rotateCoords(e.clientX, e.clientY)
  mouseDown = false; 
  webrtc.sendTouch(1, e.clientX, e.clientY, -1, coord)
}
function onMouseLeave(e) { 
  if (isCameraMode.value) {
    isCameraPanning.value = false
    return
  }
  if (mouseDown) { 
    const coord = rotateCoords(e.clientX, e.clientY)
    mouseDown = false; 
    webrtc.sendTouch(1, e.clientX, e.clientY, -1, coord)
  }
}

function onTouchStart(e) {
  onFsUiActivity()
  if (isCameraMode.value || isKeymapEditing.value) return
  deviceStore.focusDevice(currentId.value)
  for (const { identifier, clientX, clientY } of e.changedTouches) {
    if (activeScreenTouches.has(identifier)) continue
    const [id] = touchSlots.acquire() ?? []
    if (id === undefined) continue
    activeScreenTouches.set(identifier, { id, x: clientX, y: clientY })
    webrtc.sendTouch(0, clientX, clientY, id, rotateCoords(clientX, clientY))
  }
}

function onTouchMove(e) {
  for (const { identifier, clientX, clientY } of e.changedTouches) {
    const touch = activeScreenTouches.get(identifier)
    if (!touch) continue
    touch.x = clientX
    touch.y = clientY
    webrtc.sendTouch(2, clientX, clientY, touch.id, rotateCoords(clientX, clientY))
  }
}

function finishScreenTouch(identifier, x, y) {
  const touch = activeScreenTouches.get(identifier)
  if (!touch) return
  webrtc.sendTouch(1, x, y, touch.id, rotateCoords(x, y))
  touchSlots.release(touch.id)
  activeScreenTouches.delete(identifier)
}

function onTouchEnd(e) {
  for (const { identifier, clientX, clientY } of e.changedTouches) {
    finishScreenTouch(identifier, clientX, clientY)
  }
}

defineExpose({
  toggleFullscreen,
  toggleWebFullscreen,
  togglePictureInPicture,
  isFullscreen,
  isWebFullscreen,
  isPiP,
  pictureInPictureSupported,
  isCanvasRendering,
  triggerQuickTextToast
})
</script>

<style scoped>
.window-controls { position:absolute; top:4px; left:4px; z-index:12; display:flex; gap:6px; background:var(--bg-secondary,#222); }
.window-apps { position:absolute; inset:40px 0 0; z-index:11; padding:12px; overflow:auto; background:var(--bg-secondary,#222); }
.window-apps input { width:100%; margin-bottom:8px; }
.window-apps div { display:grid; grid-template-columns:repeat(auto-fill,minmax(105px,1fr)); gap:6px; }
.window-apps button { display:grid; justify-items:center; align-content:center; gap:4px; overflow-wrap:anywhere; min-height:58px; }

.hidden-keyboard-input {
  position: absolute;
  left: 0;
  top: 0;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: 0;
  border: none;
  outline: none;
  resize: none;
  background: transparent;
  color: transparent;
  caret-color: transparent;
  z-index: 10;
  overflow: hidden;
}

.device-panel-view {
  height: 100%;
  display: flex;
  flex-direction: row;
  background: #000;
  position: relative;
  overflow: hidden;
}

.device-client-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  position: relative;
  min-width: 0;
}

.icon {
  width: 20px;
  height: 20px;
  stroke: currentColor;
  stroke-width: 2;
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.fs-exit-fab,
.fullscreen-fab {
  position: absolute;
  top: 16px;
  right: 16px;
  width: 36px;
  height: 36px;
  background: rgba(248, 81, 73, 0.85);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 50%;
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  z-index: 130;
  transition: all 0.2s;
  opacity: 0;
  pointer-events: none;
}
.fs-exit-fab.fs-ui-visible,
.fullscreen-fab.fs-ui-visible {
  opacity: 1;
  pointer-events: auto;
}
.fs-exit-fab .icon,
.fullscreen-fab .icon { width: 18px; height: 18px; }
.fs-exit-fab:hover,
.fullscreen-fab:hover { background: rgba(248, 81, 73, 1); transform: scale(1.1); }

.sidebar-btn.disabled,
.sidebar-btn:disabled,
.fab-item.disabled,
.fab-item:disabled {
  opacity: 0.35 !important;
  cursor: not-allowed !important;
  filter: grayscale(0.8);
}

.mobile-close-fab {
  position: absolute;
  top: 16px;
  right: 16px;
  width: 36px;
  height: 36px;
  background: rgba(248, 81, 73, 0.7);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 50%;
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  z-index: 100;
  font-size: 16px;
  font-weight: bold;
  transition: all 0.2s;
}
.mobile-close-fab:hover { background: rgba(248, 81, 73, 1); transform: scale(1.1); }

/* PC 且无需要返回按钮时，全屏按钮在最右边 */
@media (min-width: 1025px) {
  .fullscreen-fab {
    right: 16px;
  }
}

/* 局部独立页面全屏 (Web Fullscreen)：根节点直接 fixed 提权铺满视口，
   跳出 MultiDeviceContainer/Grid/Tabs 等所有中间容器（max-width、padding、grid 轨道均不再约束画面）。
   z-index 9000：高于应用内所有布局层（面板 200/浮窗 1000/底部导航），低于全局弹窗/Toast (9999+)。 */
.device-panel-view.is-web-fullscreen {
  position: fixed !important;
  inset: 0 !important;
  width: 100vw !important;
  height: 100vh !important;
  height: 100dvh !important;
  z-index: 9000 !important;
  background: #000 !important;
  display: flex !important;
  flex-direction: row !important;
  box-sizing: border-box !important;
  padding-top: env(safe-area-inset-top, 0px) !important;
  padding-bottom: env(safe-area-inset-bottom, 0px) !important;
  padding-left: env(safe-area-inset-left, 0px) !important;
  padding-right: env(safe-area-inset-right, 0px) !important;
}

.device-panel-view.is-web-fullscreen .device-client-main {
  width: 100% !important;
  height: 100% !important;
  flex: 1 !important;
}

.device-panel-view.is-web-fullscreen .video-wrapper {
  width: 100% !important;
  height: 100% !important;
  background: #000 !important;
}

/* 全屏时右侧工具栏改为悬浮覆盖层，限制高度居中，避免与右上角退出全屏按键重叠 */
.device-panel-view.is-web-fullscreen .control-sidebar {
  position: absolute !important;
  right: 0 !important;
  top: 50% !important;
  transform: translateY(-50%) !important;
  width: 64px !important;
  max-height: 80vh !important;
  background: rgba(17, 17, 17, 0.82) !important;
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.16) !important;
  border-right: none !important;
  border-radius: 12px 0 0 12px !important;
  z-index: 120 !important;
  opacity: 0;
  pointer-events: none;
  transition: transform 0.28s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.25s ease !important;
}

.device-panel-view.is-web-fullscreen .control-sidebar.fs-ui-visible {
  opacity: 1;
  pointer-events: auto;
}

/* 网页全屏下侧边栏折叠收起状态：向右移出视口，完全不遮挡触控 */
.device-panel-view.is-web-fullscreen .control-sidebar.is-collapsed {
  transform: translateY(-50%) translateX(100%) !important;
  pointer-events: none !important;
}

/* 侧边栏折叠/展开小把手（悬浮在侧边栏左外侧） */
.fs-sidebar-toggle-btn {
  position: absolute;
  left: -24px;
  top: 50%;
  transform: translateY(-50%);
  width: 24px;
  height: 48px;
  background: rgba(22, 27, 34, 0.88);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-right: none;
  border-radius: 8px 0 0 8px;
  color: #94a3b8;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  z-index: 125;
  pointer-events: auto !important;
  transition: all 0.2s ease;
  box-shadow: -3px 0 12px rgba(0, 0, 0, 0.4);
  padding: 0;
}

.fs-sidebar-toggle-btn:hover {
  background: rgba(30, 41, 59, 0.98);
  color: #fff;
  border-color: rgba(56, 189, 248, 0.6);
  width: 26px;
  left: -26px;
}

.fs-sidebar-toggle-btn .toggle-icon {
  width: 14px;
  height: 14px;
}

.device-panel-view.is-web-fullscreen .webfullscreen-fab {
  position: absolute !important;
  top: 20px !important;
  right: 84px !important; /* 避开右侧悬浮工具栏 (64px) 防止遮挡点击 */
  z-index: 130 !important;
  background: rgba(248, 81, 73, 0.85) !important;
  border: 1px solid rgba(255, 255, 255, 0.4) !important;
  color: #fff !important;
  width: 40px !important;
  height: 40px !important;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.7) !important;
}

.device-panel-view.is-web-fullscreen .webfullscreen-fab:hover {
  background: rgba(248, 81, 73, 1) !important;
  transform: scale(1.1) !important;
}

.device-panel-view.is-web-fullscreen .pip-fab {
  display: none !important;
}

/* 全屏状态下保持 fullscreen-fab 始终可见以供退出全屏 */
.device-panel-view.is-web-fullscreen .fullscreen-fab {
  display: flex !important;
  z-index: 130 !important;
}

.fullscreen-fab.is-active {
  background: rgba(15, 23, 42, 0.8) !important;
  border-color: rgba(56, 189, 248, 0.45) !important;
  color: #38bdf8 !important;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.5) !important;
}

.fullscreen-fab.is-active:hover {
  background: rgba(15, 23, 42, 0.95) !important;
  border-color: rgba(56, 189, 248, 0.8) !important;
  transform: scale(1.08) !important;
}

/* 移动端全屏状态下悬浮全屏退出按键与浮动菜单球自动渐隐联动，静止 2.5s 后渐隐至无感 */
.device-panel-view.is-web-fullscreen.is-mobile .fullscreen-fab,
.device-panel-view.is-web-fullscreen.is-mobile .mobile-fab-container {
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.3s ease;
}

.device-panel-view.is-web-fullscreen.is-mobile .fullscreen-fab.fs-ui-visible,
.device-panel-view.is-web-fullscreen.is-mobile .mobile-fab-container.fs-ui-visible {
  opacity: 1;
  pointer-events: auto;
}

.stats-badge {
  position: absolute;
  top: 16px;
  left: 16px;
  background: rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(8px);
  color: #0f0;
  font-family: 'Fira Code', 'Courier New', monospace;
  font-size: 11px;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 4px;
  z-index: 100;
  pointer-events: none;
  white-space: nowrap;
}

.sidebar-agent-version {
  font-size: 9px;
  color: #444;
  text-align: center;
  width: 48px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-top: 4px;
  cursor: default;
  user-select: none;
  transition: color 0.2s;
}
.sidebar-agent-version:hover {
  color: #999;
}

.fab-agent-version {
  font-size: 10px;
  color: #555;
  text-align: center;
  padding: 8px 0 2px;
  border-top: 1px solid rgba(255, 255, 255, 0.05);
  margin-top: 6px;
  user-select: none;
}

.stat-delimiter { color: #555; margin: 0 2px; }
.stat-warn { color: #f85149; }
.stat-fps, .stat-delay, .stat-bitrate, .stat-conn-type, .stat-lost {
  pointer-events: auto;
  cursor: help;
}
.ws-pill {
  color: #c084fc !important;
  font-weight: 700;
  margin-right: 4px;
}

.video-wrapper {
  flex: 1;
  background: #000;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  overflow: hidden;
  min-height: 0;
}

.video-stream {
  width: 100%;
  height: 100%;
  object-fit: contain;
  touch-action: none;
}

.panel-overlay {
  position: absolute;
  inset: 0;
  background: rgba(0,0,0,0.85);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 5;
}

.overlay-box { text-align: center; padding: 24px; }
.conn-meta { font-size: 12px; color: #8b949e; margin-bottom: 14px; }
.conn-logo { margin: 0 auto 16px; }
.loading-label { font-size: 14px; font-weight: 500; color: #f1f5f9; letter-spacing: 0.2px; }
.mini-spinner { width: 24px; height: 24px; border: 2px solid rgba(255,255,255,0.1); border-top-color: var(--accent); border-radius: 50%; animation: spin 0.8s linear infinite; margin: 0 auto 12px; }
@keyframes spin { to { transform: rotate(360deg); } }

.error-msg { color: var(--accent); font-weight: 600; }
.error-tip { font-size: 12px; color: #999; margin: 8px 0 16px; }

.retry-btn { background: var(--accent); color: white; border: none; padding: 6px 16px; border-radius: 4px; font-size: 12px; cursor: pointer; }

/* WebRTC 失败时的 WS 投屏回退引导 */
.ws-fallback-hint { margin: 14px 0 6px; color: #d29922; }
.ws-fallback-btn { background: rgba(210, 153, 34, 0.15); border: 1px solid #d29922; color: #d29922; }
.ws-fallback-btn:hover { background: rgba(210, 153, 34, 0.28); }

/* PC 右侧栏 */
.control-sidebar {
  width: 64px;
  background: #111;
  border-left: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 16px 0;
  gap: 12px;
  overflow-y: auto;
  z-index: 10;
}

.sidebar-group {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  align-items: center;
}

.sidebar-btn-wrapper {
  position: relative;
  display: flex;
  justify-content: center;
}

.sidebar-btn-delete {
  position: absolute;
  top: -6px;
  right: -6px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #dc3545;
  color: white;
  border: 1px solid #111;
  font-size: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  z-index: 11;
  padding: 0;
  line-height: 1;
  opacity: 0;
  transition: opacity 0.2s;
}

.sidebar-btn-wrapper:hover .sidebar-btn-delete {
  opacity: 1;
}

.sidebar-btn {
  background: #222;
  border: 1px solid #333;
  color: #ccc;
  width: 48px;
  height: 48px;
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.2s;
  padding: 0;
}

.sidebar-btn .icon {
  margin-bottom: 2px;
}

.sidebar-btn .btn-text {
  font-size: 10px;
  white-space: nowrap;
}

.sidebar-btn:hover { background: #333; border-color: var(--accent); color: white; }
.sidebar-btn.active { background: rgba(88, 166, 255, 0.18); border-color: var(--accent); color: white; }
.sidebar-btn.is-behind { background: rgba(255, 255, 255, 0.05); border-color: rgba(88, 166, 255, 0.4); color: #8b949e; }
.sidebar-btn.is-behind:hover { background: rgba(88, 166, 255, 0.12); border-color: var(--accent); color: white; }
.sidebar-btn.danger:hover { background: rgba(248, 81, 73, 0.2); border-color: var(--error); color: var(--error); }
.sidebar-btn.danger { color: #888; }
.sidebar-btn.add-btn { border-style: dashed; }

.sidebar-divider {
  width: 32px;
  height: 1px;
  background: #333;
  margin: 4px 0;
}

/* 悬浮菜单全屏遮罩 */
.fab-overlay {
  position: fixed;
  inset: 0;
  z-index: 99;
}

/* 手机悬浮菜单 */
.mobile-fab-container {
  position: fixed;
  z-index: 100;
  width: 56px;
  height: 56px;
}

.mobile-fab-main {
  position: absolute;
  top: 0;
  left: 0;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: var(--accent);
  color: white;
  border: none;
  box-shadow: 0 4px 12px rgba(0,0,0,0.5);
  cursor: grab;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.2s, transform 0.2s;
  touch-action: none;
  z-index: 2;
}
.mobile-fab-main .icon {
  width: 24px;
  height: 24px;
}
.mobile-fab-main:active { cursor: grabbing; transform: scale(0.95); }
.mobile-fab-main.active { background: #555; }

.mobile-fab-menu {
  position: absolute;
  bottom: 68px;
  right: 0;
  width: max-content;
  display: flex;
  flex-direction: column;
  gap: 8px;
  background: rgba(20, 20, 20, 0.9);
  backdrop-filter: blur(10px);
  padding: 12px;
  border-radius: 12px;
  border: 1px solid rgba(255,255,255,0.1);
  opacity: 0;
  pointer-events: none;
  transform: translateY(20px);
  transition: all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
  box-shadow: 0 8px 24px rgba(0,0,0,0.5);
  max-height: 60vh;
  overflow-y: auto;
  z-index: 1;
}

.mobile-fab-menu.align-left {
  right: auto;
  left: 0;
}

.mobile-fab-menu.align-top {
  bottom: auto;
  top: 68px;
  transform: translateY(-20px);
}

.mobile-fab-menu.show {
  opacity: 1;
  pointer-events: auto;
  transform: translateY(0);
}

.fab-item {
  background: #2a2a2a;
  border: 1px solid #444;
  color: #eee;
  padding: 10px 16px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  text-align: left;
  white-space: nowrap;
  display: flex;
  align-items: center;
  width: 100%;
}

.fab-item-wrapper {
  position: relative;
  display: flex;
  width: 100%;
}

.fab-item-delete {
  position: absolute;
  top: 50%;
  right: 8px;
  transform: translateY(-50%);
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #dc3545;
  color: white;
  border: none;
  font-size: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  z-index: 11;
  padding: 0;
  line-height: 1;
}

.fab-item .icon {
  margin-right: 8px;
  width: 18px;
  height: 18px;
}

.fab-item:active { background: var(--accent); }
.fab-item.danger { color: #f85149; }
.fab-item.group-active { color: #ff9f43; border-color: rgba(255, 159, 67, 0.4); background: rgba(255, 159, 67, 0.1); }
.fab-item.add-btn { background: transparent; border-style: dashed; justify-content: center; }
.fab-divider { height: 1px; background: rgba(255,255,255,0.1); margin: 4px 0; }

/* 控制台样式 */
.console-drawer {
  height: 380px;
  background: #151515;
  border-top: 2px solid var(--accent);
  display: flex;
  flex-direction: column;
  z-index: 100;
  flex-shrink: 0;
}

.console-drawer-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 16px;
  background: #161b22;
  border-bottom: 1px solid var(--border);
  height: 40px;
  flex-shrink: 0;
}

.drawer-title {
  font-size: 13px;
  font-weight: 600;
  color: #c9d1d9;
}

.close-console { background: none; border: none; color: #555; cursor: pointer; font-size: 18px; }
.close-console:hover { color: #f85149; }
.adb-placeholder { display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100%; color: #666; text-align: center; padding: 20px; }
.adb-connect-btn { background: var(--accent); color: white; border: none; padding: 10px 20px; border-radius: 6px; margin-bottom: 12px; cursor: pointer; font-weight: 600; }

/* 手机端横屏视频全屏显示 - 长边对长边 */
@media (max-width: 1024px) {
  /* 移动端右上角按钮与左上角状态栏 Safe Area 避让，彻底杜绝刘海遮挡 */
  .mobile-close-fab {
    top: calc(16px + env(safe-area-inset-top, 0px)) !important;
    right: calc(16px + env(safe-area-inset-right, 0px)) !important;
  }
  
  .fullscreen-fab {
    top: calc(16px + env(safe-area-inset-top, 0px)) !important;
    right: calc(60px + env(safe-area-inset-right, 0px)) !important;
  }
  
  .stats-badge {
    top: calc(16px + env(safe-area-inset-top, 0px)) !important;
    left: calc(16px + env(safe-area-inset-left, 0px)) !important;
  }
  
  .camera-osd-bar {
    top: calc(12px + env(safe-area-inset-top, 0px)) !important;
    left: calc(12px + env(safe-area-inset-left, 0px)) !important;
    right: calc(12px + env(safe-area-inset-right, 0px)) !important;
  }

  .device-panel-view.mobile-landscape {
    position: fixed;
    inset: 0;
    z-index: 9999;
    background: #000;
  }
  
  .device-panel-view.mobile-landscape .video-wrapper {
    position: absolute;
    inset: 0;
    z-index: 1;
  }
  
  .device-panel-view.mobile-landscape .video-stream {
    position: absolute;
    top: 50%;
    left: 50%;
    width: 100vh;
    width: 100dvh;
    height: 100vw;
    transform: translate(-50%, -50%) rotate(90deg);
    object-fit: contain;
  }
  
  .device-panel-view.mobile-landscape .fullscreen-fab {
    z-index: 101;
  }
  
  .device-panel-view.mobile-landscape .console-drawer {
    position: fixed;
    bottom: 60px;
    left: 0;
    right: 0;
    z-index: 100;
  }
  
  .device-panel-view.mobile-landscape .panel-overlay {
    z-index: 50;
  }
}

/* 群控从机侧栏布局 */
.group-control-btn.active { background: rgba(255, 159, 67, 0.18); border-color: #ff9f43; color: #ff9f43; }
.group-control-btn.active:hover { background: rgba(255, 159, 67, 0.28); }

/* =========================================================
   📷 摄像头专属安防监控控制台样式 (Surveillance Mode)
   ========================================================= */

/* --- 监控专属 OSD 水印栏 --- */
.camera-osd-bar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 42px;
  background: linear-gradient(180deg, rgba(0, 0, 0, 0.88) 0%, rgba(0, 0, 0, 0.45) 75%, transparent 100%);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  z-index: 90;
  pointer-events: none;
  font-family: 'Fira Code', 'Courier New', monospace;
  font-size: 12px;
  color: #e6edf3;
  user-select: none;
}

.osd-left, .osd-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.osd-divider {
  color: rgba(255, 255, 255, 0.25);
  font-weight: 300;
}

.live-dot {
  background: rgba(46, 160, 67, 0.2);
  color: #3fb950;
  border: 1px solid rgba(46, 160, 67, 0.4);
  padding: 2px 8px;
  border-radius: 12px;
  font-weight: 700;
  font-size: 11px;
  display: inline-flex;
  align-items: center;
}

.osd-title {
  font-weight: 700;
  color: #58a6ff;
  max-width: 140px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.osd-lens {
  color: #38bdf8;
  font-weight: 600;
}

.osd-res, .osd-fps, .osd-bitrate {
  color: #7ee787;
  font-variant-numeric: tabular-nums;
}

.osd-sub {
  font-size: 10px;
  opacity: 0.85;
  color: #a5d6ff;
  font-weight: normal;
}

.stat-sub {
  font-size: 11px;
  color: var(--text-muted, #94a3b8);
  font-weight: normal;
  margin-left: 2px;
}

.osd-clock {
  color: #8b949e;
  font-variant-numeric: tabular-nums;
}

.osd-battery {
  color: #a5d6ff;
  font-variant-numeric: tabular-nums;
}

.osd-battery.temp-warn {
  color: #f85149;
  font-weight: bold;
  animation: blink-warn 1s infinite;
}

.osd-rec-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: rgba(248, 81, 73, 0.25);
  border: 1px solid #f85149;
  color: #f85149;
  padding: 2px 10px;
  border-radius: 12px;
  font-weight: 700;
  font-size: 11px;
}

.rec-blink-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #f85149;
  animation: blink-warn 0.8s infinite ease-in-out;
}

@keyframes blink-warn {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.3; }
}

/* --- 监控专属右侧控制栏 (Camera Sidebar) --- */
.camera-sidebar {
  width: 250px;
  background: #0d1117;
  border-left: 1px solid #30363d;
  display: flex;
  flex-direction: column;
  z-index: 10;
  color: #c9d1d9;
  flex-shrink: 0;
}

.camera-sidebar-title {
  padding: 14px 16px;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 700;
  color: #58a6ff;
  border-bottom: 1px solid #21262d;
  background: #161b22;
}

.sidebar-title-icon {
  width: 18px;
  height: 18px;
  color: #58a6ff;
}

.camera-sidebar-scroll {
  flex: 1;
  overflow-y: auto;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.cam-section {
  background: #161b22;
  border: 1px solid #30363d;
  border-radius: 8px;
  padding: 10px;
}

.cam-section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
  font-size: 12px;
  font-weight: 600;
  color: #8b949e;
}

.cam-badge {
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 4px;
  background: rgba(88, 166, 255, 0.15);
  color: #58a6ff;
  border: 1px solid rgba(88, 166, 255, 0.3);
}

.cam-badge.zoom-val {
  background: rgba(63, 185, 80, 0.15);
  color: #3fb950;
  border-color: rgba(63, 185, 80, 0.3);
}

.cam-badge.audio-on {
  background: rgba(63, 185, 80, 0.15);
  color: #3fb950;
  border-color: rgba(63, 185, 80, 0.3);
}

.cam-badge.eco-badge {
  background: rgba(46, 160, 67, 0.2);
  color: #3fb950;
  border-color: rgba(63, 185, 80, 0.4);
}

.eco-toggle-btn {
  width: 100%;
  padding: 8px;
  background: #1c2128;
  border: 1px dashed #388bfd;
  color: #79c0ff;
  font-weight: 500;
}

.eco-toggle-btn.active {
  background: rgba(46, 160, 67, 0.15);
  border: 1px solid #3fb950;
  color: #3fb950;
  box-shadow: 0 0 10px rgba(63, 185, 80, 0.15);
}

.osd-badge.eco-dot {
  background: rgba(46, 160, 67, 0.35);
  color: #56d364;
  border: 1px solid rgba(63, 185, 80, 0.6);
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 4px;
}

.cam-btn-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}

.cam-btn-grid.res-grid {
  grid-template-columns: repeat(4, 1fr);
}

.cam-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  background: #21262d;
  border: 1px solid #30363d;
  border-radius: 6px;
  padding: 8px 6px;
  color: #c9d1d9;
  font-size: 11px;
  cursor: pointer;
  transition: all 0.15s ease;
  user-select: none;
}

.cam-btn:hover {
  background: #30363d;
  border-color: #8b949e;
}

.cam-btn.active {
  background: rgba(56, 189, 248, 0.15);
  border-color: #38bdf8;
  color: #38bdf8;
  font-weight: 700;
  box-shadow: 0 0 8px rgba(56, 189, 248, 0.25);
}

.cam-btn .icon {
  width: 14px;
  height: 14px;
}

.res-btn {
  padding: 6px 2px;
  font-size: 11px;
}

.zoom-slider-row {
  margin: 6px 0;
}

.zoom-range {
  width: 100%;
  accent-color: #38bdf8;
  cursor: pointer;
}

.zoom-presets {
  grid-template-columns: repeat(5, 1fr);
  gap: 4px;
}

.preset-btn {
  padding: 5px 0;
  font-size: 10px;
}

.reset-btn {
  padding: 5px 0;
  font-size: 10px;
  color: #8b949e;
}

.audio-toggle-btn {
  width: 100%;
  padding: 8px;
}

.audio-toggle-btn.active {
  background: rgba(63, 185, 80, 0.15);
  border-color: #3fb950;
  color: #3fb950;
}

.snapshot-btn:hover {
  border-color: #58a6ff;
  color: #58a6ff;
}

.record-btn.recording {
  background: rgba(248, 81, 73, 0.2);
  border-color: #f85149;
  color: #f85149;
}

.danger-btn {
  color: #f85149;
}

.danger-btn:hover {
  background: rgba(248, 81, 73, 0.15);
  border-color: #f85149;
}

/* 手机悬浮菜单监控项扩展 */
.fab-section-title {
  font-size: 11px;
  font-weight: 700;
  color: #8b949e;
  padding: 4px 10px 2px;
  user-select: none;
}

.fab-res-row {
  display: flex;
  gap: 4px;
  padding: 2px 6px;
}

.mini-res {
  flex: 1;
  padding: 4px 0 !important;
  font-size: 10px !important;
  justify-content: center;
}

.fab-item.cam-active {
  border-color: #38bdf8 !important;
  color: #38bdf8 !important;
  background: rgba(56, 189, 248, 0.15) !important;
}

.fab-item.recording {
  border-color: #f85149 !important;
  color: #f85149 !important;
  background: rgba(248, 81, 73, 0.2) !important;
}

/* 快捷文本下拉菜单与气泡浮层 */
.quick-text-dropdown-wrapper {
  position: relative;
}

.quick-text-popover-menu {
  position: absolute;
  right: 74px;
  top: 140px;
  width: 300px;
  max-width: calc(100% - 80px);
  max-height: 520px;
  background: rgba(18, 18, 30, 0.95);
  backdrop-filter: blur(16px);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 10px;
  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(88, 166, 255, 0.15);
  z-index: 1000;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  animation: popoverFadeIn 0.15s ease-out;
}

@keyframes popoverFadeIn {
  from {
    opacity: 0;
    transform: translateY(-8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.popover-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  background: rgba(255, 255, 255, 0.04);
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.popover-header-tools {
  display: flex;
  align-items: center;
  gap: 8px;
}

.popover-close-btn {
  background: transparent;
  border: none;
  color: #8b949e;
  font-size: 14px;
  cursor: pointer;
  padding: 2px 5px;
  border-radius: 4px;
  line-height: 1;
}

.popover-close-btn:hover {
  color: #f0f6fc;
  background: rgba(255, 255, 255, 0.1);
}

.popover-title {
  font-size: 12px;
  font-weight: 600;
  color: #e6edf3;
}

.popover-manage-link {
  background: transparent;
  border: none;
  color: #58a6ff;
  font-size: 11px;
  cursor: pointer;
  padding: 2px 6px;
  border-radius: 4px;
}

.popover-manage-link:hover {
  background: rgba(88, 166, 255, 0.15);
}

/* 即时输入发送区 */
.popover-input-section {
  padding: 10px 12px 8px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  background: rgba(255, 255, 255, 0.02);
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.popover-input-wrapper {
  position: relative;
  width: 100%;
}

.popover-textarea {
  width: 100%;
  box-sizing: border-box;
  background: rgba(0, 0, 0, 0.45);
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 6px;
  color: #f0f6fc;
  font-size: 12px;
  line-height: 1.45;
  padding: 8px 10px;
  resize: none;
  outline: none;
  font-family: inherit;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.popover-textarea:focus {
  border-color: #38bdf8;
  box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.2);
}

.popover-textarea::placeholder {
  color: #6e7681;
  font-size: 11px;
}

.popover-input-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.popover-auto-enter-label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: #8b949e;
  cursor: pointer;
  user-select: none;
}

.popover-auto-enter-label input[type="checkbox"] {
  margin: 0;
  cursor: pointer;
  accent-color: #38bdf8;
}

.popover-auto-enter-label:hover {
  color: #c9d1d9;
}

.popover-action-btns {
  display: flex;
  align-items: center;
  gap: 6px;
}

.popover-save-btn {
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #8b949e;
  font-size: 11px;
  padding: 4px 8px;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.12s ease;
}

.popover-save-btn:hover {
  background: rgba(255, 255, 255, 0.12);
  color: #f0f6fc;
}

.popover-send-btn {
  background: #1f6feb;
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #ffffff;
  font-size: 11px;
  font-weight: 500;
  padding: 4px 10px;
  border-radius: 4px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  transition: all 0.12s ease;
}

.popover-send-btn:hover:not(:disabled) {
  background: #388bfd;
  box-shadow: 0 2px 8px rgba(31, 111, 235, 0.4);
}

.popover-send-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
  background: #21262d;
  color: #8b949e;
}

.send-icon {
  width: 12px;
  height: 12px;
}

.popover-section-divider {
  display: flex;
  align-items: center;
  padding: 6px 12px 2px 12px;
  font-size: 10px;
  font-weight: 600;
  color: #6e7681;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.popover-items-list {
  display: flex;
  flex-direction: column;
  padding: 4px;
  overflow-y: auto;
  max-height: 220px;
}

.popover-item {
  padding: 8px 10px;
  border-radius: 6px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 2px;
  transition: all 0.12s ease;
  text-align: left;
}

.popover-item:hover {
  background: rgba(56, 189, 248, 0.12);
}

.item-title-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.item-title {
  font-size: 12px;
  font-weight: 600;
  color: #f0f6fc;
}

.item-enter-tag {
  font-size: 10px;
  background: rgba(34, 197, 94, 0.18);
  color: #4ade80;
  padding: 0 4px;
  border-radius: 3px;
}

.item-snippet {
  font-size: 11px;
  color: #8b949e;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}

.popover-empty {
  padding: 20px 10px;
  text-align: center;
  font-size: 12px;
  color: #8b949e;
  line-height: 1.6;
}

.popover-empty a {
  color: #58a6ff;
  text-decoration: underline;
}

/* 快捷文本操作轻提示 Toast */
.quick-text-toast {
  position: absolute;
  top: 24px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(15, 23, 42, 0.88);
  backdrop-filter: blur(8px);
  color: #38bdf8;
  border: 1px solid rgba(56, 189, 248, 0.3);
  padding: 8px 18px;
  border-radius: 20px;
  font-size: 13px;
  font-weight: 500;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.4);
  z-index: 2000;
  pointer-events: none;
  user-select: none;
}

/* 画中画激活状态主视窗提示遮罩 */
.pip-active-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: radial-gradient(circle at center, rgba(15, 23, 42, 0.85) 0%, rgba(3, 7, 18, 0.95) 100%);
  backdrop-filter: blur(12px);
  z-index: 80;
  cursor: pointer;
  user-select: none;
  animation: fadeIn 0.25s ease-out;
}

.pip-active-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  max-width: 320px;
  padding: 24px 20px;
  background: rgba(30, 41, 59, 0.7);
  border: 1px solid rgba(56, 189, 248, 0.25);
  border-radius: 16px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5), 0 0 24px rgba(56, 189, 248, 0.1);
  pointer-events: auto;
}

.pip-active-icon {
  width: 52px;
  height: 52px;
  border-radius: 14px;
  background: rgba(56, 189, 248, 0.15);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 14px;
  color: #38bdf8;
  border: 1px solid rgba(56, 189, 248, 0.3);
  box-shadow: 0 0 16px rgba(56, 189, 248, 0.25);
}

.pip-active-icon svg {
  width: 28px;
  height: 28px;
}

.pip-active-title {
  font-size: 16px;
  font-weight: 600;
  color: #f1f5f9;
  margin-bottom: 6px;
}

.pip-active-desc {
  font-size: 12px;
  color: #94a3b8;
  line-height: 1.5;
  margin-bottom: 18px;
}

.pip-active-restore-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 18px;
  background: #0284c7;
  color: #ffffff;
  border: none;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
  box-shadow: 0 4px 12px rgba(2, 132, 199, 0.35);
}

.pip-active-restore-btn:hover {
  background: #0369a1;
  transform: translateY(-1px);
  box-shadow: 0 6px 16px rgba(2, 132, 199, 0.5);
}

.pip-active-restore-btn:active {
  transform: translateY(0);
}

/* 移动端快捷文本弹层 */
.mobile-quick-text-card {
  max-width: 360px;
  width: 90%;
}

.mobile-qt-input-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 12px;
  background: rgba(255, 255, 255, 0.02);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 8px;
  padding: 10px;
}

.mobile-qt-textarea {
  width: 100%;
  box-sizing: border-box;
  background: #0d1117;
  border: 1px solid #30363d;
  border-radius: 6px;
  color: #f0f6fc;
  font-size: 13px;
  line-height: 1.45;
  padding: 8px 10px;
  resize: none;
  outline: none;
  font-family: inherit;
}

.mobile-qt-textarea:focus {
  border-color: #38bdf8;
}

.mobile-qt-input-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.mobile-quick-text-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 380px;
  overflow-y: auto;
}

.mobile-qt-item {
  background: #161b22;
  border: 1px solid #30363d;
  border-radius: 8px;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  cursor: pointer;
}

.mobile-qt-item:active {
  background: rgba(56, 189, 248, 0.15);
  border-color: #38bdf8;
}

.mobile-qt-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.mobile-qt-title {
  font-size: 13px;
  font-weight: 600;
  color: #f0f6fc;
}

.mobile-qt-enter {
  font-size: 10px;
  background: rgba(34, 197, 94, 0.2);
  color: #4ade80;
  padding: 1px 6px;
  border-radius: 4px;
}

.mobile-qt-content {
  font-size: 12px;
  color: #8b949e;
  word-break: break-all;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
