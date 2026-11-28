<template>
  <section class="device-drawer" :aria-label="$t('deviceDrawer.title')">
    <!-- 轻量级操作提示 Toast -->
    <transition name="drawer-toast-fade">
      <div v-if="toastMsg" class="drawer-toast">
        {{ toastMsg }}
      </div>
    </transition>

    <!-- 1. 抽屉头部 -->
    <div class="drawer-header">
      <div class="drawer-title-row">
        <div class="drawer-title-group">
          <svg class="drawer-title-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="5" y="2" width="14" height="20" rx="2" ry="2"></rect>
            <line x1="12" y1="18" x2="12.01" y2="18"></line>
          </svg>
          <span class="drawer-title-text">{{ $t('deviceDrawer.title') }}</span>
          <span class="drawer-count-badge" :title="$t('deviceDrawer.tabAll')">{{ totalCount }}</span>
        </div>

      </div>

      <!-- 2. 搜索框 -->
      <div class="drawer-search-wrap">
        <svg class="search-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="11" cy="11" r="8"></circle>
          <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
        </svg>
        <input
          v-model="searchQuery"
          type="text"
          class="drawer-search-input"
          :placeholder="$t('deviceDrawer.searchPlaceholder')"
          @keydown.esc="searchQuery = ''"
        />
        <button v-if="searchQuery" class="search-clear-btn" @click="searchQuery = ''" title="Clear">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>

      <!-- 3. 状态过滤 Tabs -->
      <div class="drawer-filter-tabs">
        <button
          v-for="tab in filterTabs"
          :key="tab.key"
          class="filter-tab-btn"
          :class="{ active: currentTab === tab.key }"
          @click="currentTab = tab.key"
        >
          <span class="tab-label">{{ tab.label }}</span>
          <span class="tab-badge" :class="tab.key">{{ tab.count }}</span>
        </button>
      </div>
    </div>

    <!-- 4. 设备列表 -->
    <div class="drawer-list-wrap custom-scrollbar">
      <div v-if="filteredDevices.length > 0" class="drawer-device-list">
        <div
          v-for="dev in filteredDevices"
          :key="dev.id"
          class="drawer-device-item"
          :class="{
            'is-active-control': isDeviceActive(dev.id),
            'is-focused': isDeviceFocused(dev.id),
            'is-offline': dev.status !== 'online'
          }"
          @click="handleDeviceClick(dev)"
        >
          <!-- 状态指示点 -->
          <div class="item-status-col">
            <span class="device-status-dot" :class="getStatusDotClass(dev)"></span>
          </div>

          <!-- 缩略图或图标 -->
          <div class="item-thumb-col">
            <img v-if="dev.snapshot" :src="dev.snapshot" class="item-snapshot" alt="" loading="lazy" />
            <div v-else class="item-thumb-placeholder">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                <rect x="5" y="2" width="14" height="20" rx="2" ry="2"></rect>
                <line x1="12" y1="18" x2="12.01" y2="18"></line>
              </svg>
            </div>
          </div>

          <!-- 信息文本 -->
          <div class="item-info-col">
            <div class="item-name-row">
              <span class="item-name" :title="dev.displayName || dev.id">{{ dev.displayName || dev.id }}</span>
              <span
                v-if="isDeviceActive(dev.id)"
                class="item-active-pill"
                :class="{ 'ws-pill': isWebSocketMode(dev.id) }"
                :title="isWebSocketMode(dev.id) ? $t('deviceCard.wsModeTitle') : $t('deviceDrawer.controlling')"
              >
                {{ isWebSocketMode(dev.id) ? $t('deviceCard.wsStreaming') : $t('deviceDrawer.controlling') }}
              </span>
            </div>
            <div class="item-sub-row">
              <span class="item-meta" :title="getDeviceMeta(dev)">{{ getDeviceMeta(dev) }}</span>
            </div>
          </div>

          <!-- 快捷操作栏：仅保留 WS 投屏按键 -->
          <div class="item-actions-col" @click.stop>
            <button
              class="quick-action-btn ws-btn"
              :class="{ active: isDeviceActive(dev.id) && isWebSocketMode(dev.id) }"
              :disabled="dev.status !== 'online'"
              @click.stop="quickWebSocket(dev)"
              :title="$t('deviceCard.wsMode')"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
              </svg>
            </button>
          </div>
        </div>
      </div>

      <!-- 空状态 -->
      <div v-else class="drawer-empty-state">
        <div class="empty-icon-wrap">🔍</div>
        <p class="empty-text">{{ $t('deviceDrawer.noDevicesFound') }}</p>
      </div>
    </div>

    <div v-if="authStore.isAdmin" class="sidebar-tags">
      <select :value="selectedFilter" :aria-label="$t('nav.tags')" @change="applyFilter($event.target.value)">
        <option value="">{{ $t('devicesAdmin.allTags') }}</option>
        <option v-if="tagStore.selectedTagIds.length > 1" value="multiple" disabled>{{ selectedTagNames }}</option>
        <option v-for="tag in tagStore.tags" :key="tag.id" :value="'tag:' + tag.id">{{ tag.name }}</option>
        <optgroup :label="$t('nav.devices')">
          <option value="recent">{{ $t('nav.recentDevices') }}</option>
          <option value="offline">{{ $t('nav.offlineDevices') }}</option>
        </optgroup>
      </select>
      <button v-if="canManageTags" class="tag-settings" :title="$t('nav.manageTags')" :aria-label="$t('nav.manageTags')" @click="openTagManager">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
          <path d="M3 4h8l10 10-8 8L3 12z"/><circle cx="7.5" cy="8" r="1.2"/>
        </svg>
      </button>
    </div>
  </section>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useDeviceStore } from '@/stores/devices'
import { useTagStore } from '@/stores/tags'
import { useAuthStore } from '@/stores/auth'

defineProps({ canManageTags: Boolean })

const { t } = useI18n()
const deviceStore = useDeviceStore()
const authStore = useAuthStore()

const tagStore = useTagStore()
const searchQuery = ref('')
const currentTab = ref('all') // 'all' | 'online' | 'active' | 'offline'

// Toast 提示
const toastMsg = ref('')
let toastTimer = null
function showToast(msg) {
  toastMsg.value = msg
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toastMsg.value = ''
  }, 2200)
}

// 全部机器：在线机器与离线机器去重合并（在线优先）
const allDevices = computed(() => {
  const map = new Map()
  // 先置入在线设备
  for (const dev of deviceStore.devices) {
    map.set(dev.id, dev)
  }
  // 离线设备补齐
  for (const dev of deviceStore.offlineDevices) {
    if (!map.has(dev.id)) {
      map.set(dev.id, dev)
    }
  }
  return Array.from(map.values())
})

const scopedDevices = computed(() => {
  if (deviceStore.showOfflineOnly) return allDevices.value.filter(dev => dev.status !== 'online')
  if (deviceStore.showRecentOnly) {
    const recentIds = new Set(deviceStore.recentDevices.map(dev => dev.id))
    return allDevices.value.filter(dev => recentIds.has(dev.id))
  }
  return allDevices.value.filter(dev => tagStore.selectedTagIds.every(id =>
    tagStore.getTagIdsForDevice(dev.id).includes(id)))
})

// 各种状态计数
const totalCount = computed(() => allDevices.value.length)

// 过滤 Tabs
const filterTabs = computed(() => [
  { key: 'all', label: t('deviceDrawer.tabAll'), count: scopedDevices.value.length },
  { key: 'online', label: t('deviceDrawer.tabOnline'), count: scopedDevices.value.filter(dev => dev.status === 'online').length },
  { key: 'active', label: t('deviceDrawer.tabActive'), count: scopedDevices.value.filter(dev => isDeviceActive(dev.id)).length },
  { key: 'offline', label: t('deviceDrawer.tabOffline'), count: scopedDevices.value.filter(dev => dev.status !== 'online').length }
])

// 过滤后的机器列表
const filteredDevices = computed(() => {
  let list = scopedDevices.value

  // 1. Tab 过滤
  if (currentTab.value === 'online') {
    list = list.filter(d => d.status === 'online')
  } else if (currentTab.value === 'active') {
    list = list.filter(d => deviceStore.activeDeviceIds.includes(d.id))
  } else if (currentTab.value === 'offline') {
    list = list.filter(d => d.status !== 'online')
  }

  // 2. 搜索关键词过滤
  const q = searchQuery.value.trim().toLowerCase()
  if (q) {
    list = list.filter(d => {
      const name = (d.displayName || '').toLowerCase()
      const id = (d.id || '').toLowerCase()
      const model = (d.info?.model || '').toLowerCase()
      const ip = (d.info?.ip || d.ip || '').toLowerCase()
      return name.includes(q) || id.includes(q) || model.includes(q) || ip.includes(q)
    })
  }

  return list
})

function isDeviceActive(deviceId) {
  return deviceStore.activeDeviceIds.includes(deviceId)
}

function isDeviceFocused(deviceId) {
  return deviceStore.focusedDeviceId === deviceId
}

function getStatusDotClass(dev) {
  if (isDeviceActive(dev.id)) return 'active'
  if (dev.status === 'online') return 'online'
  return 'offline'
}

function getDeviceMeta(dev) {
  const parts = []
  if (dev.info?.model) {
    parts.push(dev.info.model)
  }
  if (dev.info?.displays?.[0]) {
    const disp = dev.info.displays[0]
    parts.push(`${disp.x_res}×${disp.y_res}`)
  } else if (dev.id) {
    parts.push(dev.id.substring(0, 14))
  }
  return parts.join(' · ') || dev.id
}

function isWebSocketMode(deviceId) {
  return deviceStore.getDeviceMode(deviceId) === 'websocket'
}

function openTagManager() {
  window.dispatchEvent(new CustomEvent('cloudphone-open-tag-manager'))
}

const selectedTagNames = computed(() => tagStore.tags.filter(tag => tagStore.selectedTagIds.includes(tag.id))
  .map(tag => tag.name).join(', '))
const selectedFilter = computed(() => {
  if (deviceStore.showOfflineOnly) return 'offline'
  if (deviceStore.showRecentOnly) return 'recent'
  if (tagStore.selectedTagIds.length > 1) return 'multiple'
  return tagStore.selectedTagIds.length ? 'tag:' + tagStore.selectedTagIds[0] : ''
})

function applyFilter(value) {
  currentTab.value = 'all'
  deviceStore.showOfflineOnly = value === 'offline'
  deviceStore.showRecentOnly = value === 'recent'
  tagStore.setSelectedTag(value.startsWith('tag:') ? value.slice(4) : '')
}

// 默认点击设备 Item：WebRTC 直连
function handleDeviceClick(dev) {
  if (dev.status !== 'online') {
    showToast(t('deviceDrawer.offlineTip'))
    return
  }

  if (isDeviceActive(dev.id)) {
    deviceStore.focusDevice(dev.id)
  } else {
    // 默认以 WebRTC 直连 (display 模式) 打开
    deviceStore.setDeviceMode(dev.id, 'display')
    deviceStore.openDevice(dev.id)
  }
}

// 快捷 WS 投屏
function quickWebSocket(dev) {
  if (dev.status !== 'online') {
    showToast(t('deviceDrawer.offlineTip'))
    return
  }

  if (isDeviceActive(dev.id) && isWebSocketMode(dev.id)) {
    deviceStore.focusDevice(dev.id)
  } else {
    deviceStore.openDeviceAsWebSocket(dev.id)
  }
}
</script>

<style scoped>
.device-drawer {
  position: relative;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: calc(var(--expanded-nav-width) - var(--nav-width));
  min-height: 0;
  background: var(--bg-secondary);
  border-right: 1px solid var(--border);
}

.sidebar-tags {
  flex: none;
  display: flex;
  gap: 6px;
  align-items: center;
  padding: 10px 12px;
  border-top: 1px solid var(--border);
}
.sidebar-tags select, .tag-settings {
  height: 32px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--bg-primary);
  color: inherit;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.sidebar-tags select { flex: 1; min-width: 0; padding: 0 8px; }
.tag-settings { display: grid; place-items: center; width: 32px; }
.tag-settings svg { width: 16px; height: 16px; }
.tag-settings:hover { color: var(--accent); }

/* 轻量 Toast */
.drawer-toast {
  position: absolute;
  top: 14px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(30, 38, 48, 0.95);
  color: #f0f6fc;
  font-size: 12px;
  padding: 6px 14px;
  border-radius: 20px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.5);
  border: 1px solid rgba(88, 166, 255, 0.4);
  z-index: 2000;
  white-space: nowrap;
  pointer-events: none;
}

.drawer-toast-fade-enter-active,
.drawer-toast-fade-leave-active {
  transition: opacity 0.2s, transform 0.2s;
}
.drawer-toast-fade-enter-from,
.drawer-toast-fade-leave-to {
  opacity: 0;
  transform: translate(-50%, -8px);
}

/* 1. 头部 */
.drawer-header {
  padding: 16px 12px 10px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(22, 27, 34, 0.5);
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex-shrink: 0;
}

.drawer-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.drawer-title-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.drawer-title-icon {
  width: 17px;
  height: 17px;
  color: var(--accent, #58a6ff);
  stroke-width: 2.2;
}

.drawer-title-text {
  font-size: 14px;
  font-weight: 600;
  color: #f0f6fc;
  letter-spacing: 0.2px;
}

.drawer-count-badge {
  font-size: 11px;
  font-weight: 600;
  background: rgba(88, 166, 255, 0.15);
  color: var(--accent, #58a6ff);
  padding: 1px 7px;
  border-radius: 10px;
  border: 1px solid rgba(88, 166, 255, 0.25);
}

/* 2. 搜索框 */
.drawer-search-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.drawer-search-wrap .search-svg {
  position: absolute;
  left: 10px;
  width: 13px;
  height: 13px;
  color: #8b949e;
  pointer-events: none;
}

.drawer-search-input {
  width: 100%;
  height: 32px;
  background: rgba(13, 17, 23, 0.7);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 6px;
  color: #f0f6fc;
  font-size: 12px;
  padding: 0 28px 0 30px;
  box-sizing: border-box;
  outline: none;
  transition: border-color 0.15s, background-color 0.15s, box-shadow 0.15s;
}

.drawer-search-input:focus {
  border-color: var(--accent, #58a6ff);
  background: rgba(13, 17, 23, 0.95);
  box-shadow: 0 0 0 2px rgba(88, 166, 255, 0.2);
}

.drawer-search-input::placeholder {
  color: #6e7681;
}

.search-clear-btn {
  position: absolute;
  right: 8px;
  background: transparent;
  border: none;
  color: #8b949e;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  transition: color 0.15s, background 0.15s;
}

.search-clear-btn svg {
  width: 12px;
  height: 12px;
}

.search-clear-btn:hover {
  color: #f0f6fc;
  background: rgba(255, 255, 255, 0.12);
}

/* 3. 状态过滤 Tabs */
.drawer-filter-tabs {
  display: flex;
  background: rgba(13, 17, 23, 0.5);
  border-radius: 6px;
  padding: 2px;
  gap: 2px;
  border: 1px solid rgba(255, 255, 255, 0.06);
}

.filter-tab-btn {
  flex: 1;
  background: transparent;
  border: none;
  color: #8b949e;
  font-size: 11px;
  font-weight: 500;
  padding: 4px 4px;
  border-radius: 4px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  transition: all 0.15s ease;
  white-space: nowrap;
}

.filter-tab-btn:hover {
  color: #f0f6fc;
}

.filter-tab-btn.active {
  background: rgba(255, 255, 255, 0.1);
  color: #f0f6fc;
  font-weight: 600;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
}

.filter-tab-btn .tab-badge {
  font-size: 10px;
  padding: 0 4px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.08);
  color: #8b949e;
  line-height: 14px;
}

.filter-tab-btn.active .tab-badge {
  background: rgba(88, 166, 255, 0.2);
  color: var(--accent, #58a6ff);
}

.filter-tab-btn.active .tab-badge.active {
  background: rgba(56, 189, 248, 0.25);
  color: #38bdf8;
}

/* 4. 列表区 */
.drawer-list-wrap {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 6px 8px;
}

.drawer-device-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

/* 列表单项 */
.drawer-device-item {
  display: flex;
  align-items: center;
  padding: 7px 8px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.02);
  border: 1px solid transparent;
  cursor: pointer;
  gap: 8px;
  transition: background-color 0.15s, border-color 0.15s, transform 0.12s;
  position: relative;
}

.drawer-device-item:hover {
  background: rgba(255, 255, 255, 0.06);
  border-color: rgba(255, 255, 255, 0.08);
}

/* 直控中样式高亮 */
.drawer-device-item.is-active-control {
  background: rgba(56, 189, 248, 0.08);
  border-color: rgba(56, 189, 248, 0.35);
}

/* 聚焦窗口样式高亮 */
.drawer-device-item.is-focused {
  background: rgba(88, 166, 255, 0.12);
  border-color: var(--accent, #58a6ff);
  box-shadow: inset 3px 0 0 var(--accent, #58a6ff);
}

/* 离线项置灰 */
.drawer-device-item.is-offline {
  opacity: 0.6;
}
.drawer-device-item.is-offline:hover {
  opacity: 0.85;
}

/* 状态圆点 */
.item-status-col {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.device-status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #6e7681;
}

.device-status-dot.online {
  background: #2ea043;
  box-shadow: 0 0 6px rgba(46, 160, 67, 0.8);
}

.device-status-dot.active {
  background: #38bdf8;
  box-shadow: 0 0 8px rgba(56, 189, 248, 0.9);
  animation: pulse-glow 2s infinite ease-in-out;
}

@keyframes pulse-glow {
  0%, 100% { transform: scale(1); opacity: 1; }
  50% { transform: scale(1.25); opacity: 0.85; }
}

.device-status-dot.offline {
  background: #484f58;
}

/* 缩略图 */
.item-thumb-col {
  width: 30px;
  height: 38px;
  border-radius: 4px;
  overflow: hidden;
  background: rgba(0, 0, 0, 0.3);
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.item-snapshot {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.item-thumb-placeholder {
  color: #6e7681;
  display: flex;
  align-items: center;
  justify-content: center;
}

.item-thumb-placeholder svg {
  width: 16px;
  height: 16px;
}

/* 信息文本列 */
.item-info-col {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.item-name-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.item-name {
  font-size: 13px;
  font-weight: 500;
  color: #f0f6fc;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.item-active-pill {
  font-size: 9px;
  font-weight: 600;
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(56, 189, 248, 0.2);
  color: #38bdf8;
  border: 1px solid rgba(56, 189, 248, 0.4);
  white-space: nowrap;
  flex-shrink: 0;
  line-height: 13px;
}

.item-sub-row {
  display: flex;
  align-items: center;
}

.item-meta {
  font-size: 11px;
  color: #8b949e;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 快捷操作栏：仅保留 WS 投屏按钮 */
.item-actions-col {
  display: flex;
  align-items: center;
  gap: 4px;
  opacity: 0.35;
  transition: opacity 0.15s ease;
  flex-shrink: 0;
}

.drawer-device-item:hover .item-actions-col {
  opacity: 1;
}

.quick-action-btn.ws-btn {
  background: transparent;
  border: none;
  color: #8b949e;
  width: 26px;
  height: 26px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  padding: 0;
  transition: all 0.15s ease;
}

.quick-action-btn.ws-btn svg {
  width: 14px;
  height: 14px;
}

.quick-action-btn.ws-btn:hover:not(:disabled) {
  color: #f2c744;
  background: rgba(227, 179, 65, 0.16);
  box-shadow: 0 0 8px rgba(227, 179, 65, 0.25);
}

.quick-action-btn.ws-btn.active {
  color: #e3b341;
  background: rgba(227, 179, 65, 0.22);
  box-shadow: 0 0 10px rgba(227, 179, 65, 0.45);
}

.quick-action-btn.ws-btn:disabled {
  opacity: 0.25;
  cursor: not-allowed;
}

.item-active-pill.ws-pill {
  background: rgba(227, 179, 65, 0.18);
  color: #f2c744;
  border-color: rgba(227, 179, 65, 0.4);
}

/* 空状态 */
.drawer-empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 10px;
  color: #8b949e;
  text-align: center;
  gap: 8px;
}

.empty-icon-wrap {
  font-size: 26px;
  opacity: 0.6;
}

.empty-text {
  font-size: 12px;
  margin: 0;
}

/* 滚动条极简处理 */
.custom-scrollbar::-webkit-scrollbar {
  width: 5px;
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.1);
  border-radius: 3px;
}
.custom-scrollbar::-webkit-scrollbar-thumb:hover {
  background: rgba(255, 255, 255, 0.2);
}
</style>
