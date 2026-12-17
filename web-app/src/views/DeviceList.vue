<template>
  <div class="device-list-page">
    <!-- 移动端紧凑页头：两行高密度控件 (桌面端已合并至全局顶栏) -->
    <header v-if="isMobile" class="page-header mobile-header">
      <!-- 单行紧凑页头：批量入口（admin）/ 标签 / 排序 / 宫格 / 搜索 / 刷新 / 视图切换 -->
      <div class="mh-row">
        <!-- 批量操作弹层（admin 或多设备用户）：群控 + 预览开关 + 标签管理/全局设置 -->
        <div v-if="authStore.isAdmin || deviceStore.devices.length > 1" class="mh-dropdown">
          <button class="mh-filter-btn" @click.stop="toggleMobileMenu('batch')">{{ $t('deviceList.batch') }}</button>
          <div v-if="mobileOpenMenu === 'batch'" class="mh-panel" @click.stop>
            <button class="mh-panel-item" @click="toggleMobileGroupControl">
              {{ groupControlStore.isGroupControlActive ? $t('deviceList.exitGroupControl') : $t('deviceList.enterGroupControl') }}
            </button>
            <!-- 群控激活时的快捷操作（与桌面端群控工具栏等价） -->
            <template v-if="groupControlStore.isGroupControlActive">
              <button class="mh-panel-item" @click.stop="selectAllOnline">{{ $t('deviceList.selectAllOnline') }}</button>
              <button class="mh-panel-item" @click.stop="clearSlaves">{{ $t('deviceList.clearSelected') }}</button>
              <div class="tag-select-dropdown">
                <button class="mh-panel-item dropdown-trigger" @click.stop="showTagDropdown = !showTagDropdown">
                  {{ $t('deviceList.selectByTag') }}
                </button>
                <div v-if="showTagDropdown" class="tag-dropdown-menu" @click.stop>
                  <div
                    v-for="tag in tagStore.tags"
                    :key="tag.id"
                    class="tag-dropdown-item"
                    @click="selectByTag(tag.id)"
                  >
                    <span class="tag-color-dot" :style="{ backgroundColor: tag.color }"></span>
                    <span class="tag-name-text">{{ tag.name }}</span>
                  </div>
                  <div v-if="tagStore.tags.length === 0" class="tag-dropdown-empty">{{ $t('deviceList.noTags') }}</div>
                </div>
              </div>
              <div class="mh-panel-static">{{ $t('deviceList.selectedDevices', { count: groupControlStore.selectedSlaveIds.length }) }}</div>
              <button
                v-if="groupControlStore.selectedSlaveIds.length > 0"
                class="mh-panel-item"
                @click="openTagManager('batch'); closeMobileMenus()"
              >{{ $t('deviceList.batchTag') }}</button>
              <button
                v-if="groupControlStore.selectedSlaveIds.length > 0"
                class="mh-panel-item"
                @click="openBatchTextModal(); closeMobileMenus()"
              >{{ $t('deviceList.batchText') }}</button>
            </template>
            <div class="mh-panel-divider"></div>
            <!-- 高频预览 / 预览直控开关（v-model 绑定与桌面端一致） -->
            <label class="switch-label mh-switch" :title="$t('deviceList.previewSwitchTitle')">
              <input
                type="checkbox"
                v-model="deviceStore.globalPreviewMode"
                class="switch-checkbox"
              >
              <span class="switch-text">{{ $t('deviceList.highFreqPreview') }}</span>
            </label>
            <div v-if="deviceStore.globalPreviewMode" class="mh-scope-row">
              <span class="mh-scope-title">{{ $t('deviceList.previewScope') }}</span>
              <button 
                class="mh-scope-btn" 
                :class="{ active: deviceStore.previewScopeMode === 'visible' }"
                @click.stop="deviceStore.setPreviewScopeMode('visible')"
              >{{ $t('deviceList.scopeVisible') }}</button>
              <button 
                class="mh-scope-btn" 
                :class="{ active: deviceStore.previewScopeMode === 'all' }"
                @click.stop="deviceStore.setPreviewScopeMode('all')"
              >{{ $t('deviceList.scopeAll') }}</button>
              <button 
                class="mh-scope-btn" 
                :class="{ active: deviceStore.previewScopeMode === 'selected' }"
                @click.stop="deviceStore.setPreviewScopeMode('selected')"
              >{{ $t('deviceList.scopeSelected') }}</button>
              <button 
                class="mh-scope-btn" 
                :class="{ active: deviceStore.previewScopeMode === 'tag' }"
                @click.stop="deviceStore.setPreviewScopeMode('tag')"
              >{{ $t('deviceList.scopeTag') }}</button>
            </div>
            <label
              class="switch-label mh-switch"
              :class="{ 'disabled': !deviceStore.globalPreviewMode }"
              :title="$t('deviceList.directControlTitle')"
            >
              <input
                type="checkbox"
                v-model="deviceStore.globalInteractiveMode"
                :disabled="!deviceStore.globalPreviewMode"
                class="switch-checkbox"
              >
              <span class="switch-text">{{ $t('deviceList.directControl') }}</span>
            </label>
            <template v-if="authStore.isAdmin">
              <div class="mh-panel-divider"></div>
              <button class="mh-panel-item" @click="openTagManager('full'); closeMobileMenus()">{{ $t('deviceList.tagManager') }}</button>
              <button class="mh-panel-item" @click="openGlobalSettings(); closeMobileMenus()">{{ $t('deviceList.globalSettings') }}</button>
              <button class="mh-panel-item" @click="showLicensePanel = true; closeMobileMenus()">{{ $t('deviceList.licenseManager') }}</button>
              <button class="mh-panel-item" @click="router.push('/admin/shares'); closeMobileMenus()">{{ $t('share.adminPageTitle') }}</button>
            </template>
          </div>
        </div>
        <!-- 标签筛选（全部 / 各标签 / 离线设备） -->
        <div class="mh-dropdown">
          <button
            class="mh-filter-btn"
            :class="{ active: tagStore.selectedTagIds.length > 0 || deviceStore.showOfflineOnly }"
            @click.stop="toggleMobileMenu('tag')"
          >{{ $t('deviceList.tagsDropdown') }}</button>
          <div v-if="mobileOpenMenu === 'tag'" class="mh-panel" @click.stop>
            <button
              class="mh-panel-item"
              :class="{ active: tagStore.selectedTagIds.length === 0 && !deviceStore.showOfflineOnly }"
              @click="selectAllTags(); closeMobileMenus()"
            >
              <span class="tag-dot all"></span>
              <span class="mh-item-name">{{ $t('deviceList.allDevices') }}</span>
              <span class="mh-item-count">{{ deviceStore.devices.length }}</span>
            </button>
            <button
              v-for="tag in tagStore.tags"
              :key="tag.id"
              class="mh-panel-item"
              :class="{ active: tagStore.selectedTagIds.includes(tag.id) }"
              @click="toggleSelectedTag(tag.id); closeMobileMenus()"
            >
              <span class="tag-dot" :style="{ background: tag.color }"></span>
              <span class="mh-item-name">{{ tag.name }}</span>
              <span class="mh-item-count">{{ getTagDeviceCount(tag.id) }}</span>
            </button>
            <button
              class="mh-panel-item"
              :class="{ active: deviceStore.showOfflineOnly }"
              @click="toggleOfflineView(); closeMobileMenus()"
            >
              <span class="tag-dot offline"></span>
              <span class="mh-item-name">{{ $t('deviceList.offlineDevices') }}</span>
              <span class="mh-item-count">{{ deviceStore.offlineDevices.length }}</span>
            </button>
            <!-- 标签管理为管理员专属（标签写入口径已收口 admin），普通用户不展示写入口 -->
          </div>
        </div>
        <!-- 排序 -->
        <div class="mh-dropdown">
          <button class="mh-filter-btn" :class="{ active: sortBy !== 'default' }" @click.stop="toggleMobileMenu('sort')">{{ $t('deviceList.sortDropdown') }}</button>
          <div v-if="mobileOpenMenu === 'sort'" class="mh-panel" @click.stop>
            <button class="mh-panel-item" :class="{ active: sortBy === 'default' }" @click="setSortBy('default')">{{ $t('deviceList.sortDefault') }}</button>
            <button class="mh-panel-item" :class="{ active: sortBy === 'recent' }" @click="setSortBy('recent')">{{ $t('deviceList.sortRecent') }}</button>
          </div>
        </div>
        <!-- 宫格列数（面板右对齐防溢出） -->
        <div class="mh-dropdown drop-right" v-if="viewMode === 'grid'">
          <button class="mh-filter-btn" @click.stop="toggleMobileMenu('cols')">{{ $t('deviceList.gridDropdown') }}</button>
          <div v-if="mobileOpenMenu === 'cols'" class="mh-panel" @click.stop>
            <button
              v-for="n in [1, 2, 3, 4]"
              :key="n"
              class="mh-panel-item"
              :class="{ active: mobileCols === n }"
              @click="setMobileCols(n)"
            >{{ n === 1 ? $t('deviceList.singleCol') : $t('deviceList.cols', { n }) }}</button>
          </div>
        </div>
        <!-- 卡片方向（面板右对齐防溢出） -->
        <div class="mh-dropdown drop-right" v-if="viewMode === 'grid'">
          <button class="mh-filter-btn" @click.stop="toggleMobileMenu('orientation')">{{ $t('deviceList.orientationDropdown') }}</button>
          <div v-if="mobileOpenMenu === 'orientation'" class="mh-panel" @click.stop>
            <button
              class="mh-panel-item"
              :class="{ active: deviceStore.cardOrientation === 'auto' }"
              @click="deviceStore.setCardOrientation('auto'); closeMobileMenus()"
            >{{ $t('topBar.orientationAuto') }}</button>
            <button
              class="mh-panel-item"
              :class="{ active: deviceStore.cardOrientation === 'landscape' }"
              @click="deviceStore.setCardOrientation('landscape'); closeMobileMenus()"
            >{{ $t('topBar.orientationLandscape') }}</button>
            <button
              class="mh-panel-item"
              :class="{ active: deviceStore.cardOrientation === 'portrait' }"
              @click="deviceStore.setCardOrientation('portrait'); closeMobileMenus()"
            >{{ $t('topBar.orientationPortrait') }}</button>
          </div>
        </div>
        <!-- 账号剩余时间（仅账号设有有效期时显示） -->
        <span
          v-if="accountExpiryChip"
          class="mh-expiry-chip"
          :class="{ expired: accountExpired }"
          :title="accountExpiryTime ? $t('deviceList.accountExpiry', { time: accountExpiryTime.toLocaleString(locale === 'zh-CN' ? 'zh-CN' : 'en-US', { hour12: false }) }) : ''"
        >⏳ {{ accountExpiryChip }}</span>
        <div class="mh-actions">
          <button class="mh-icon-btn" :class="{ active: showMobileSearch }" @mousedown.prevent @click.stop="toggleMobileSearch" :title="$t('deviceList.searchHint')" :aria-label="$t('deviceList.searchHint')">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">
              <circle cx="11" cy="11" r="7"></circle>
              <path d="M20 20l-4-4"></path>
            </svg>
          </button>
          <button class="mh-icon-btn" @click="refreshDevices" :title="$t('deviceList.refreshHint')" :aria-label="$t('deviceList.refreshHint')">⟳</button>
          <button class="mh-icon-btn" @click="toggleViewMode" :title="viewMode === 'grid' ? $t('deviceList.switchToListView') : $t('deviceList.switchToCardView')" :aria-label="viewMode === 'grid' ? $t('deviceList.switchToListView') : $t('deviceList.switchToCardView')">
            <svg v-if="viewMode === 'grid'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">
              <line x1="8" y1="6" x2="21" y2="6"></line>
              <line x1="8" y1="12" x2="21" y2="12"></line>
              <line x1="8" y1="18" x2="21" y2="18"></line>
              <line x1="3" y1="6" x2="3.01" y2="6"></line>
              <line x1="3" y1="12" x2="3.01" y2="12"></line>
              <line x1="3" y1="18" x2="3.01" y2="18"></line>
            </svg>
            <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">
              <rect x="3" y="3" width="7" height="7"></rect>
              <rect x="14" y="3" width="7" height="7"></rect>
              <rect x="14" y="14" width="7" height="7"></rect>
              <rect x="3" y="14" width="7" height="7"></rect>
            </svg>
          </button>
        </div>
      </div>

      <!-- 搜索展开态：整行搜索输入框 -->
      <div v-if="showMobileSearch" class="mh-search-row">
        <div class="search-box">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">
            <circle cx="11" cy="11" r="7"></circle>
            <path d="M20 20l-4-4"></path>
          </svg>
          <input
            ref="mobileSearchInput"
            v-model="searchQuery"
            type="search"
            :placeholder="$t('deviceList.searchPlaceholder')"
            @blur="onMobileSearchBlur"
          >
        </div>
      </div>
    </header>

    <!-- 虚机数量超限警告条（本次会话可关闭，徽标保持红色） -->
    <div v-if="isLicenseFull && !limitBannerDismissed" class="license-limit-banner">
      <span class="limit-banner-text">{{ $t('deviceList.limitBanner', { used: licenseUsedCount, max: deviceStore.licenseMaxDevices }) }}</span>
      <button class="limit-upgrade-btn" @click="showLicensePanel = true">{{ $t('deviceList.upgradeLicense') }}</button>
      <button class="limit-close-btn" @click="limitBannerDismissed = true" :title="$t('deviceList.dismissTip')">✕</button>
    </div>

    <div class="content-layout">
      <section class="mobile-tag-bar">
        <button
          class="tag-filter"
          :class="{ active: tagStore.selectedTagIds.length === 0 && !deviceStore.showOfflineOnly }"
          @click="selectAllTags"
        >
          <span class="tag-dot all"></span>
          <span class="tag-name">{{ $t('nav.allDevices') }}</span>
          <span class="tag-count">{{ deviceStore.devices.length }}</span>
        </button>
        <button
          v-for="tag in tagStore.tags"
          :key="tag.id"
          class="tag-filter"
          :class="{ active: tagStore.selectedTagIds.includes(tag.id) }"
          :style="tagFilterStyle(tag)"
          @click="toggleSelectedTag(tag.id)"
        >
          <span class="tag-dot" :style="{ background: tag.color }"></span>
          <span class="tag-name">{{ tag.name }}</span>
          <span class="tag-count">{{ getTagDeviceCount(tag.id) }}</span>
        </button>
        <button
          class="tag-filter"
          :class="{ active: deviceStore.showOfflineOnly }"
          @click="toggleOfflineView"
        >
          <span class="tag-dot offline"></span>
          <span class="tag-name">{{ $t('nav.offlineDevices') }}</span>
          <span class="tag-count">{{ deviceStore.offlineDevices.length }}</span>
        </button>
      </section>

      <!-- 群控快捷操作工具条 (Group Control Toolbar) -->
      <section v-if="groupControlStore.isGroupControlActive" class="group-control-bar animate-fade-in" @click.stop>
        <div class="gc-bar-left">
          <span class="gc-brand-badge">⚡ {{ $t('topBar.groupControl') }}</span>
          <button class="gc-btn" @click.stop="selectAllOnline" :title="$t('topBar.selectAllOnline')">
            {{ $t('topBar.selectAllOnline') }}
          </button>
          <button class="gc-btn" @click.stop="clearSlaves" :title="$t('common.clear')">
            {{ $t('common.clear') }}
          </button>

          <!-- 按标签勾选下拉菜单 -->
          <div class="gc-tag-dropdown-wrap" @click.stop>
            <button class="gc-btn gc-dropdown-btn" @click.stop="showTagDropdown = !showTagDropdown">
              <span>{{ $t('deviceList.selectByTag') }}</span>
            </button>
            <div v-if="showTagDropdown" class="gc-tag-dropdown-menu" @click.stop>
              <div 
                v-for="tag in tagStore.tags" 
                :key="tag.id" 
                class="gc-tag-item"
                @click="selectByTag(tag.id)"
              >
                <span class="gc-tag-dot" :style="{ backgroundColor: tag.color }"></span>
                <span class="gc-tag-name">{{ tag.name }}</span>
              </div>
              <div v-if="tagStore.tags.length === 0" class="gc-tag-empty">{{ $t('deviceList.noTags') }}</div>
            </div>
          </div>

          <span class="gc-count-badge">{{ $t('topBar.selectedCount', { count: groupControlStore.selectedSlaveIds.length }) }}</span>

          <!-- 高频推流范围切换 -->
          <div class="gc-scope-group" :title="$t('topBar.previewScope')">
            <button 
              class="gc-scope-btn" 
              :class="{ active: deviceStore.previewScopeMode === 'visible' }" 
              @click.stop="deviceStore.setPreviewScopeMode('visible')"
              :title="$t('topBar.scopeVisibleTip')"
            >{{ $t('topBar.scopeVisible') }}</button>
            <button 
              class="gc-scope-btn" 
              :class="{ active: deviceStore.previewScopeMode === 'all' }" 
              @click.stop="deviceStore.setPreviewScopeMode('all')"
              :title="$t('topBar.scopeAllTip')"
            >{{ $t('topBar.scopeAll') }}</button>
            <button 
              class="gc-scope-btn" 
              :class="{ active: deviceStore.previewScopeMode === 'selected' }" 
              @click.stop="deviceStore.setPreviewScopeMode('selected')"
              :title="$t('topBar.scopeSelectedTip')"
            >{{ $t('topBar.scopeSelected') }}</button>
            <button 
              class="gc-scope-btn" 
              :class="{ active: deviceStore.previewScopeMode === 'tag' }" 
              @click.stop="deviceStore.setPreviewScopeMode('tag')"
              :title="$t('topBar.scopeTagTip')"
            >{{ $t('topBar.scopeTag') }}</button>
          </div>

          <!-- 预览直控按键 -->
          <button 
            class="gc-btn gc-interactive-btn"
            :class="{ active: deviceStore.globalInteractiveMode }"
            @click.stop="toggleGlobalInteractive"
            :title="$t('topBar.directTouchTip')"
          >
            <span class="gc-btn-icon">🎮</span>
            <span>{{ $t('topBar.directTouch') }} {{ deviceStore.globalInteractiveMode ? $t('common.on') : $t('common.off') }}</span>
          </button>

          <button 
            v-if="groupControlStore.selectedSlaveIds.length > 0"
            class="gc-btn gc-tag-action-btn"
            @click="openTagManager('batch')"
            :title="$t('deviceList.batchTagSelected')"
          >
            {{ $t('deviceList.batchTagBtn') }}
          </button>

          <button 
            v-if="groupControlStore.selectedSlaveIds.length > 0"
            class="gc-btn gc-text-action-btn"
            @click.stop="openBatchTextModal"
            :title="$t('batchText.desc')"
          >
            💬 {{ $t('batchText.title') }}
          </button>
        </div>

        <div class="gc-bar-right">
          <button class="gc-exit-btn" @click="groupControlStore.toggleGroupControl(false)" :title="$t('topBar.exitGroupControl')">
            {{ $t('topBar.exitGroupControl') }} ✕
          </button>
        </div>
      </section>

      <main class="grid-container">
        <div v-if="deviceStore.loading && deviceStore.devices.length === 0" class="state-view">
          <div class="spinner"></div>
          <p>{{ $t('common.loading') }}</p>
        </div>

        <div v-else-if="deviceStore.devices.length === 0 && deviceStore.offlineDevices.length === 0 && authStore.isAdmin" class="quickstart-container">
          <div class="quickstart-header">
            <div class="empty-icon">🔌</div>
            <h3 class="qs-title">{{ $t('deviceList.quickstartTitle') }}</h3>
            <p class="qs-subtitle">{{ $t('deviceList.quickstartSubtitle') }}</p>
          </div>

          <div class="quickstart-layout">
            <!-- 方式一：网页一键 USB 部署 -->
            <div class="qs-card-box highlight">
              <div class="qs-badge">{{ $t('deviceList.recommended') }}</div>
              <h4 class="qs-card-title">{{ $t('deviceList.method1Title') }}</h4>
              <p class="qs-card-desc">{{ $t('deviceList.method1Desc') }}</p>
              <p class="qs-card-desc-warn" v-html="$t('deviceList.method1Warn')"></p>
              <div class="qs-action-wrapper">
                <button class="qs-btn-primary" @click="goToDeploy">
                  <svg class="qs-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
                    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
                  </svg>
                  {{ $t('deviceList.goToUsbDeploy') }}
                </button>
              </div>
            </div>

            <!-- 方式二：手动/命令行快速部署 -->
            <div class="qs-card-box">
              <h4 class="qs-card-title">{{ $t('deviceList.method2Title') }}</h4>
              <p class="qs-card-desc">{{ $t('deviceList.method2Desc') }}</p>

              <!-- 接入前准备工作 -->
              <div class="qs-prerequisites">
                <div class="qs-prereq-title">{{ $t('deviceList.prereqTitle') }}</div>
                <ul class="qs-prereq-list">
                  <li v-html="$t('deviceList.prereqPhone')"></li>
                  <li v-html="$t('deviceList.prereqPc')"></li>
                </ul>
              </div>

              <!-- 动态参数配置区 -->
              <div class="qs-form-grid">
                <div class="qs-form-item">
                  <label class="qs-form-label">{{ $t('deviceList.signalingIpPort') }}</label>
                  <input v-model="quickstartSignaling" class="qs-form-input" :placeholder="$t('deviceList.signalingIpPortPlaceholder')">
                </div>
                <div class="qs-form-item">
                  <label class="qs-form-label">{{ $t('deviceList.assignDeviceId') }}</label>
                  <input v-model="quickstartDeviceId" class="qs-form-input" :placeholder="$t('deviceList.assignDeviceIdPlaceholder')">
                </div>
              </div>

              <!-- 核心配置展示 -->
              <div class="qs-real-config">
                <div class="qs-config-row">
                  <span class="qs-config-label">{{ $t('deviceList.signalingConn') }}</span>
                  <code class="qs-config-val">{{ signalingProtocol }}{{ quickstartSignaling }}/register_agent</code>
                  <button class="qs-config-copy" @click="copyText(`${signalingProtocol}${quickstartSignaling}/register_agent`)">{{ $t('deviceList.copy') }}</button>
                </div>
                <div class="qs-config-row">
                  <span class="qs-config-label">{{ $t('deviceList.relayIce') }}</span>
                  <code class="qs-config-val">{{ computedIceServers }}</code>
                  <button class="qs-config-copy" @click="copyText(computedIceServers)">{{ $t('deviceList.copy') }}</button>
                </div>
              </div>

              <!-- 部署模式切换按键 -->
              <div class="qs-mode-selector">
                <button 
                  class="qs-mode-btn" 
                  :class="{ active: quickstartMode === 'adb' }" 
                  @click="quickstartMode = 'adb'"
                >
                  {{ $t('deviceList.tabAdbDeploy') }}
                </button>
                <button 
                  class="qs-mode-btn magisk-qs-mode" 
                  :class="{ active: quickstartMode === 'magisk' }" 
                  @click="quickstartMode = 'magisk'"
                >
                  {{ $t('deviceList.tabMagiskDeploy') }}
                </button>
              </div>

              <!-- 模式 A：ADB 电脑一键部署 -->
              <template v-if="quickstartMode === 'adb'">
                <!-- 步骤一：下载部署包 -->
                <div class="qs-step-block">
                  <div class="qs-step-title">{{ $t('deviceList.step1AdbTitle') }}</div>
                  <div class="qs-download-row">
                    <a href="/agent/agent-deploy.pkg" download="agent-deploy.zip" class="qs-download-link">
                      <svg class="qs-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                        <polyline points="7 10 12 15 17 10"></polyline>
                        <line x1="12" y1="15" x2="12" y2="3"></line>
                      </svg>
                      {{ $t('deviceList.downloadDeployPkg') }}
                    </a>
                  </div>
                </div>

                <!-- 步骤二：运行命令 -->
                <div class="qs-step-block">
                  <div class="qs-step-title">{{ $t('deviceList.step2AdbTitle') }}</div>
                  
                  <!-- 切换 OS 平台 -->
                  <div class="qs-tabs">
                    <button class="qs-tab" :class="{ active: qsActiveOs === 'unix' }" @click="qsActiveOs = 'unix'">{{ $t('deviceList.tabUnix') }}</button>
                    <button class="qs-tab" :class="{ active: qsActiveOs === 'win' }" @click="qsActiveOs = 'win'">{{ $t('deviceList.tabWin') }}</button>
                  </div>

                  <!-- 终端视口 -->
                  <div class="qs-terminal">
                    <pre v-if="qsActiveOs === 'unix'" class="qs-code-text"># Auto-detect architecture and launch agent
chmod +x run.sh
./run.sh -id "{{ quickstartDeviceId || 'device_01' }}" -signaling "{{ signalingProtocol }}{{ quickstartSignaling }}" -ice-servers "{{ computedIceServers }}"</pre>
                    <pre v-else-if="qsActiveOs === 'win'" class="qs-code-text">:: Auto-detect architecture and launch agent
run.bat -id "{{ quickstartDeviceId || 'device_01' }}" -signaling "{{ signalingProtocol }}{{ quickstartSignaling }}" -ice-servers "{{ computedIceServers }}"</pre>
                    <button class="qs-copy-btn" @click="copyCommandText">{{ $t('deviceList.copyRunCmd') }}</button>
                  </div>
                </div>
              </template>

              <!-- 模式 B：Magisk / KSU 刷机模块部署 -->
              <template v-else-if="quickstartMode === 'magisk'">
                <!-- 步骤一：下载模块包 -->
                <div class="qs-step-block">
                  <div class="qs-step-title">{{ $t('deviceList.step1MagiskTitle') }}</div>
                  <div class="qs-download-row">
                    <a href="/agent/cloudphone-agent-magisk.pkg" download="cloudphone-agent-magisk.zip" class="qs-download-link magisk-qs-btn">
                      <svg class="qs-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <rect x="5" y="2" width="14" height="20" rx="2" ry="2"></rect>
                        <line x1="12" y1="18" x2="12.01" y2="18"></line>
                      </svg>
                      {{ $t('deviceList.downloadMagiskPkg') }}
                    </a>
                  </div>
                </div>

                <!-- 步骤二：刷入与热重载 -->
                <div class="qs-step-block">
                  <div class="qs-step-title">{{ $t('deviceList.step2MagiskTitle') }}</div>
                  
                  <!-- 终端视口 -->
                  <div class="qs-terminal">
                    <pre class="qs-code-text"># After flashing and rebooting, configure signaling address in ADB shell:
su
cpctl set CP_AGENT_SIGNALING "{{ signalingProtocol }}{{ quickstartSignaling }}"
cpctl set CP_AGENT_ICE_SERVERS "{{ computedIceServers }}"<template v-if="quickstartDeviceId">
cpctl set CP_AGENT_ID "{{ quickstartDeviceId }}"</template>
cpctl restart</pre>
                    <button class="qs-copy-btn" @click="copyCommandText">{{ $t('deviceList.copyRunCmd') }}</button>
                  </div>
                </div>
              </template>
            </div>
          </div>
        </div>

        <div v-else-if="deviceStore.devices.length === 0 && deviceStore.offlineDevices.length === 0" class="state-view">
          <div class="empty-icon">📱</div>
          <h3>{{ $t('deviceList.noAvailablePhones') }}</h3>
          <p>{{ $t('deviceList.noAvailablePhonesHint') }}</p>
        </div>

        <div v-else-if="noVisibleDevices" class="state-view">
          <div class="empty-icon">🔎</div>
          <h3>{{ $t('deviceList.noMatchResult') }}</h3>
          <p>{{ $t('deviceList.noMatchResultHint') }}</p>
        </div>

        <div v-else>
          <!-- 高密运维数据表格视图 -->
          <template v-if="isTableView">
            <div class="device-table-container">
              <div class="device-table-header">
                <div class="th col-select">
                  <span v-if="groupControlStore.isGroupControlActive">
                    <input type="checkbox" :checked="isAllSelected" @change="toggleSelectAll" :title="$t('deviceList.selectAllCheckboxHint')" class="header-checkbox" />
                  </span>
                </div>
                <div class="th col-thumb">{{ $t('deviceList.thThumb') }}</div>
                <div class="th col-device sortable" @click="handleTableSort('id')" :title="$t('deviceList.clickToSort')">
                  {{ $t('deviceList.thDeviceId') }} <span class="sort-icon">{{ getSortIcon('id') }}</span>
                </div>
                <div class="th col-status sortable" @click="handleTableSort('status')" :title="$t('deviceList.clickToSort')">
                  {{ $t('deviceList.thStatus') }} <span class="sort-icon">{{ getSortIcon('status') }}</span>
                </div>
                <div class="th col-clients">{{ $t('deviceList.thClients') }}</div>
                <div class="th col-metrics sortable" @click="handleTableSort('cpu')" :title="$t('deviceList.clickToSortCpu')">
                  {{ $t('deviceList.thMetrics') }} <span class="sort-icon">{{ getSortIcon('cpu') }}</span>
                </div>
                <div class="th col-tags">{{ $t('deviceList.thTags') }}</div>
                <div class="th col-actions">{{ $t('deviceList.thActions') }}</div>
              </div>

              <div class="device-table-body">
                <template v-if="deviceStore.showOfflineOnly">
                  <DeviceListItem
                    v-for="device in sortedOfflineDevices"
                    :key="device.id"
                    :device="device"
                    :tags="tagStore.getTagsForDevice(device.id)"
                    @connect="connectDevice"
                    @settings="openSettings"
                    @edit-tags="id => openTagManager('single', id)"
                    @share="openShareModal"
                  />
                </template>
                <template v-else>
                  <DeviceListItem
                    v-for="device in sortedDevices"
                    :key="device.id"
                    :device="device"
                    :tags="tagStore.getTagsForDevice(device.id)"
                    @connect="connectDevice"
                    @settings="openSettings"
                    @edit-tags="id => openTagManager('single', id)"
                    @share="openShareModal"
                  />

                  <!-- 离线设备分区（在表格中直接无缝衔接） -->
                  <template v-if="sortedOfflineDevices.length > 0">
                    <div class="table-offline-divider">
                      <span>{{ $t('deviceList.offlineDevicesWithCount', { count: sortedOfflineDevices.length }) }}</span>
                    </div>
                    <DeviceListItem
                      v-for="device in sortedOfflineDevices"
                      :key="device.id"
                      :device="device"
                      :tags="tagStore.getTagsForDevice(device.id)"
                      @connect="connectDevice"
                      @settings="openSettings"
                      @edit-tags="id => openTagManager('single', id)"
                      @share="openShareModal"
                    />
                  </template>
                </template>
              </div>
            </div>
          </template>

          <!-- 卡片网格视图 -->
          <template v-else>
            <!-- 离线筛选视图：只显示离线设备 -->
            <div
              v-if="deviceStore.showOfflineOnly"
              class="device-grid offline-grid"
              :style="{ gridTemplateColumns: gridColumnsStyle }"
            >
              <DeviceCard
                v-for="device in filteredOfflineDevices"
                :key="device.id"
                :device="device"
                :tags="tagStore.getTagsForDevice(device.id)"
                @connect="connectDevice"
                @settings="openSettings"
                @edit-tags="id => openTagManager('single', id)"
              />
            </div>
            <template v-else>
              <!-- 单列整页模式（移动端）：一页一台在线虚机，左右滑动，不显示离线设备 -->
              <template v-if="isSingleColMode">
                <template v-if="filteredDevices.length > 0">
                  <div class="single-pager" @scroll.passive="onSinglePagerScroll">
                    <div
                      v-for="device in filteredDevices"
                      :key="device.id"
                      class="single-pager-page"
                    >
                      <DeviceCard
                        :device="device"
                        :tags="tagStore.getTagsForDevice(device.id)"
                        @connect="connectDevice"
                        @settings="openSettings"
                        @edit-tags="id => openTagManager('single', id)"
                        @share="openShareModal"
                      />
                    </div>
                  </div>
                  <div class="single-pager-counter">
                    {{ Math.min(singlePagerPage, filteredDevices.length - 1) + 1 }} / {{ filteredDevices.length }}
                  </div>
                </template>
                <div v-else class="single-pager-empty">
                  {{ $t('deviceList.noOnlineDevices') }}<template v-if="filteredOfflineDevices.length > 0">{{ $t('deviceList.offlineCountSuffix', { count: filteredOfflineDevices.length }) }}</template>
                </div>
              </template>
              <template v-else>
              <div 
                v-if="filteredDevices.length > 0"
                class="device-grid" 
                :style="{ gridTemplateColumns: gridColumnsStyle }"
              >
                <DeviceCard
                  v-for="device in filteredDevices"
                  :key="device.id"
                  :device="device"
                  :tags="tagStore.getTagsForDevice(device.id)"
                  @connect="connectDevice"
                  @settings="openSettings"
                  @edit-tags="id => openTagManager('single', id)"
                  @share="openShareModal"
                />
              </div>

              <!-- 离线设备区块（数据来自服务端离线记录，可折叠，默认折叠） -->
              <div v-if="filteredOfflineDevices.length > 0" class="offline-section">
                <div class="offline-section-header clickable" @click="offlineCollapsed = !offlineCollapsed">
                  <div class="offline-header-left">
                    <span class="offline-section-title">{{ $t('deviceList.offlineSection') }}</span>
                    <span class="offline-section-count">{{ filteredOfflineDevices.length }}</span>
                  </div>
                  <div class="offline-header-actions" @click.stop>
                    <button 
                      v-if="authStore.isAdmin" 
                      class="clean-offline-btn" 
                      :disabled="isCleaningOffline"
                      @click.stop="handleCleanAllOffline"
                      :title="$t('deviceList.cleanOfflineTip')"
                    >
                      <svg class="clean-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <polyline points="3 6 5 6 21 6"></polyline>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                      </svg>
                      <span>{{ isCleaningOffline ? $t('deviceList.cleaningOffline') : $t('deviceList.cleanOffline') }}</span>
                    </button>
                    <span class="offline-section-arrow">{{ offlineCollapsed ? '▸' : '▾' }}</span>
                  </div>
                </div>
                <div 
                  v-show="!offlineCollapsed"
                  class="device-grid offline-grid" 
                  :style="{ gridTemplateColumns: gridColumnsStyle }"
                >
                  <DeviceCard
                    v-for="device in filteredOfflineDevices"
                    :key="device.id"
                    :device="device"
                    :tags="tagStore.getTagsForDevice(device.id)"
                    @connect="connectDevice"
                    @settings="openSettings"
                    @edit-tags="id => openTagManager('single', id)"
                    @share="openShareModal"
                  />
                </div>
              </div>
              </template>
            </template>
          </template>
        </div>
      </main>
    </div>

    <SettingsModal configuration-status :agent-keys="deviceStore.devices.find(d => d.id === selectedDeviceId)?.info?.settings_keys"
      v-if="showSettingsModal" 
      :settings="localSettings" 
      :is-connected="false"
      :is-global="!selectedDeviceId"
      :is-custom="!!selectedDeviceId && hasCustomSettings(selectedDeviceId)"
      :locked-sections="policyLocked"
      :show-preview-tab="authStore.isAdmin"
      @close="closeSettings" 
      @save="saveSettings" 
      @reset="resetSettings"
    />

    <TagManagerModal
      v-if="showTagManager"
      :devices="tagManagerDevices"
      :mode="tagManagerMode"
      @close="closeTagManager"
    />

    <!-- 全局 ShareModal 弹窗 -->
    <ShareModal
      :visible="shareModalVisible"
      :deviceId="shareTargetDeviceId"
      @close="shareModalVisible = false"
    />

    <!-- 授权管理面板 -->
    <LicensePanel :visible="showLicensePanel" @close="showLicensePanel = false" />

    <!-- 群控批量文本下发弹窗 -->
    <BatchTextModal
      :visible="showBatchTextModal"
      :targetDeviceIds="groupControlTargetIds"
      @close="showBatchTextModal = false"
      @sent="onBatchTextSent"
    />

    <!-- 群控批量操作轻提示 Toast -->
    <transition name="fade">
      <div v-if="batchTextNotice" class="gc-toast-notice">
        {{ batchTextNotice }}
      </div>
    </transition>
  </div>
</template>

<script setup>
import { computed, ref, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useDeviceStore } from '@/stores/devices'
import { useTagStore } from '@/stores/tags'
import DeviceCard from '@/components/DeviceCard.vue'
import DeviceListItem from '@/components/DeviceListItem.vue'
import SettingsModal from '@/components/SettingsModal.vue'
import TagManagerModal from '@/components/TagManagerModal.vue'
import ShareModal from '@/components/ShareModal.vue'
import LicensePanel from '@/components/LicensePanel.vue'
import BatchTextModal from '@/components/BatchTextModal.vue'

import { getDeviceSettings, saveDeviceSettings, hasCustomSettings, deleteDeviceSettings, applyPolicyToSettings, policyLockedSections } from '@/utils/settings'
import { useAuthStore } from '@/stores/auth'
import { useGroupControlStore } from '@/stores/groupControl'

const { t, locale } = useI18n()
const router = useRouter()
const deviceStore = useDeviceStore()
const tagStore = useTagStore()
const groupControlStore = useGroupControlStore()

const shareModalVisible = ref(false)
const shareTargetDeviceId = ref('')

// 授权管理面板与用量徽标
const showLicensePanel = ref(false)
// 超限警告条的会话内关闭标记（关闭后不再显示，但徽标保持红色）
const limitBannerDismissed = ref(false)

// 授权用量：x 用在线设备数
const licenseUsedCount = computed(() => deviceStore.onlineDevices.length)
const licenseUsagePercent = computed(() => {
  const max = deviceStore.licenseMaxDevices || 1
  return Math.round((licenseUsedCount.value / max) * 100)
})
const isLicenseFull = computed(() => deviceStore.licenseDetailsLoaded && licenseUsedCount.value >= deviceStore.licenseMaxDevices)

const licenseBadgeText = computed(() => {
  const used = licenseUsedCount.value
  const max = deviceStore.licenseMaxDevices
  if (deviceStore.licenseActivated) {
    // 普通用户拿不到详细字段（额度/剩余天数），只显示已授权状态，避免展示默认值误导
    if (!deviceStore.licenseDetailsLoaded) return t('license.authorized')
    return t('license.licensedDesc', { used, max, days: deviceStore.licenseDaysRemaining })
  }
  if (!deviceStore.licenseDetailsLoaded) return t('license.unauthorized')
  if (deviceStore.licensePromo) {
    return t('license.promoDesc', { used, max })
  }
  return t('license.freeDesc', { used, max })
})

const licenseBadgeTitle = computed(() => {
  if (!deviceStore.licenseDetailsLoaded) {
    return t('license.clickToManage')
  }
  if (deviceStore.licenseActivated) {
    return `授权到期时间: ${deviceStore.licenseExpiresAt || '-'}，点击查看授权管理`
  }
  if (deviceStore.licensePromo) {
    return `特惠至 ${deviceStore.licenseExpiresAt}，到期后恢复 ${deviceStore.licensePostPromoMaxDevices} 台`
  }
  return '免费版授权，点击查看授权管理'
})

const licenseBadgeClass = computed(() => {
  // 已过期红色；用量 =100% 红色、>=80% 橙色；已激活且剩余 <=30 天橙色
  if (deviceStore.licenseStatus === 'expired' || deviceStore.isLicenseExpired) return 'badge-danger'
  // 无详细字段时不做用量/临期阈值着色（此时相关值为默认值，不可靠）
  if (!deviceStore.licenseDetailsLoaded) return ''
  if (licenseUsagePercent.value >= 100) return 'badge-danger'
  if (licenseUsagePercent.value >= 80) return 'badge-warn'
  if (deviceStore.licenseActivated && deviceStore.licenseDaysRemaining <= 30) return 'badge-warn'
  return ''
})

function openShareModal(deviceId) {
  shareTargetDeviceId.value = deviceId
  shareModalVisible.value = true
}
const cardSize = computed(() => deviceStore.cardSize)
const searchQuery = computed({
  get: () => deviceStore.searchQuery,
  set: (v) => { deviceStore.searchQuery = v }
})
const showTagDropdown = ref(false)
const viewMode = computed(() => deviceStore.viewMode)

function toggleViewMode() {
  deviceStore.toggleViewMode()
}

function openMultiDirectControl() {
  if (deviceStore.activeDeviceIds.length === 0) {
    const online = deviceStore.onlineDevices.slice(0, 2)
    if (online.length > 0) {
      online.forEach(d => deviceStore.openDevice(d.id))
    }
  }
}

// 移动端检测（写法与 App.vue 的 isMobile 保持一致）
const isMobile = ref(window.innerWidth <= 1024)
const updateMobileMedia = () => {
  isMobile.value = window.innerWidth <= 1024
}

// 移动端宫格列数：可选 1/2/3/4（1 = 单列整页滑动模式），默认 4，持久化到 localStorage
const savedMobileCols = parseInt(localStorage.getItem('cloudphone_mobile_cols'), 10)
const mobileCols = ref([1, 2, 3, 4].includes(savedMobileCols) ? savedMobileCols : 4)
watch(mobileCols, (newVal) => {
  localStorage.setItem('cloudphone_mobile_cols', newVal.toString())
})

// 单列整页模式（仅移动端）：一页一台在线虚机，左右滑动切换，不显示离线设备
const isSingleColMode = computed(() => isMobile.value && mobileCols.value === 1)
const singlePagerPage = ref(0)
function onSinglePagerScroll(e) {
  const el = e.target
  const w = el.clientWidth
  if (w > 0) {
    singlePagerPage.value = Math.round(el.scrollLeft / w)
  }
}

// 离线设备分区折叠（卡片视图，默认折叠）
const offlineCollapsed = ref(true)

// 排序方式：default=按 id 字典序（现状），recent=最近活跃（lastSeen）优先
const savedSortBy = localStorage.getItem('cloudphone_sort_by')
const sortBy = ref(savedSortBy === 'recent' ? 'recent' : 'default')
watch(sortBy, (newVal) => {
  localStorage.setItem('cloudphone_sort_by', newVal)
})

// 网格列布局：移动端按 mobileCols 固定列数，桌面端按 cardSize 自适应（原逻辑）
const gridColumnsStyle = computed(() => {
  if (isMobile.value) {
    return `repeat(${mobileCols.value}, minmax(0, 1fr))`
  }
  return `repeat(auto-fill, minmax(${cardSize.value}px, 1fr))`
})

// 移动端页头交互状态：展开的下拉（'' = 全部收起）与搜索展开态
const mobileOpenMenu = ref('') // '' | 'batch' | 'tag' | 'sort' | 'cols' | 'orientation'
const showMobileSearch = ref(false)
const mobileSearchInput = ref(null)

function toggleMobileMenu(name) {
  mobileOpenMenu.value = mobileOpenMenu.value === name ? '' : name
}

function closeMobileMenus() {
  mobileOpenMenu.value = ''
}

function toggleMobileSearch() {
  showMobileSearch.value = !showMobileSearch.value
  if (showMobileSearch.value) {
    nextTick(() => mobileSearchInput.value?.focus())
  }
}

// 失焦收起（有搜索内容时保留展开态）
function onMobileSearchBlur() {
  if (!searchQuery.value.trim()) {
    showMobileSearch.value = false
  }
}

function refreshDevices() {
  deviceStore.fetchDevices()
}

// 进入/退出群控（不指定主控机，进入后直接在卡片上勾选从机）
function toggleMobileGroupControl() {
  groupControlStore.toggleGroupControl()
}

function setSortBy(val) {
  sortBy.value = val
  closeMobileMenus()
}

function setMobileCols(n) {
  mobileCols.value = n
  closeMobileMenus()
}

// lastSeen 时间戳（无值或非法值视为 0，排序时排最后）
function lastSeenTime(device) {
  const ts = device.lastSeen ? new Date(device.lastSeen).getTime() : 0
  return Number.isNaN(ts) ? 0 : ts
}

function selectAllOnline() {
  groupControlStore.selectAllOnline(filteredDevices.value)
}

function clearSlaves() {
  groupControlStore.clearSlaves()
}

function selectByTag(tagId) {
  groupControlStore.selectByTag(tagId, filteredDevices.value, tagStore)
  showTagDropdown.value = false
}

function toggleGlobalInteractive() {
  if (!deviceStore.globalInteractiveMode) {
    deviceStore.globalPreviewMode = true
    deviceStore.globalInteractiveMode = true
  } else {
    deviceStore.globalInteractiveMode = false
  }
}

// 群控批量文本下发状态与逻辑
const showBatchTextModal = ref(false)
const batchTextNotice = ref('')
let batchTextNoticeTimer = null

const groupControlTargetIds = computed(() => {
  const ids = new Set()
  if (groupControlStore.masterId) {
    ids.add(groupControlStore.masterId)
  }
  for (const id of groupControlStore.selectedSlaveIds) {
    ids.add(id)
  }
  return Array.from(ids)
})

function openBatchTextModal() {
  if (groupControlTargetIds.value.length === 0) {
    alert(t('license.selectSlaveAlert'))
    return
  }
  showBatchTextModal.value = true
}

function onBatchTextSent({ count }) {
  batchTextNotice.value = t('license.batchTextSuccess', { count })
  if (batchTextNoticeTimer) clearTimeout(batchTextNoticeTimer)
  batchTextNoticeTimer = setTimeout(() => {
    batchTextNotice.value = ''
  }, 2500)
}

// 点击页面空白处收起所有下拉（群控标签勾选 + 移动端页头下拉）
function closeTagDropdownMenu() {
  showTagDropdown.value = false
  closeMobileMenus()
}

onMounted(() => {
  window.addEventListener('click', closeTagDropdownMenu)
  window.addEventListener('resize', updateMobileMedia)
})

onUnmounted(() => {
  window.removeEventListener('click', closeTagDropdownMenu)
  window.removeEventListener('resize', updateMobileMedia)
  clearInterval(accountExpiryTimer)
  if (batchTextNoticeTimer) clearTimeout(batchTextNoticeTimer)
})

watch(() => deviceStore.globalPreviewMode, (newVal) => {
  if (!newVal) {
    deviceStore.globalInteractiveMode = false
  }
})

watch(cardSize, (newVal) => {
  localStorage.setItem('cloudphone_card_size', newVal.toString())
})

let refreshInterval = null
const showSettingsModal = ref(false)
const selectedDeviceId = ref('')
const showTagManager = ref(false)
const tagManagerDevices = ref([])
const tagManagerMode = ref('full')

// 用户级设置管控：管理员配置的锁定项（码率/帧率/分辨率/音频）在 UI 置灰，服务端同步强制
const authStore = useAuthStore()
const policyLocked = computed(() => policyLockedSections(authStore.userPolicy))

// 移动端页头：账号剩余时间（/api/me 下发的 expires_at；零值时间=永久则不显示）
const accountNowTick = ref(Date.now())
let accountExpiryTimer = setInterval(() => { accountNowTick.value = Date.now() }, 1000)

const accountExpiryTime = computed(() => {
  const p = authStore.userPolicy
  if (!p || !p.expires_at) return null
  const expDate = new Date(p.expires_at)
  if (Number.isNaN(expDate.getTime()) || expDate.getFullYear() <= 1) return null
  return expDate
})
const accountExpired = computed(() => !!accountExpiryTime.value && accountExpiryTime.value.getTime() <= accountNowTick.value)
const accountExpiryChip = computed(() => {
  const expTime = accountExpiryTime.value
  if (!expTime) return ''
  const ms = expTime.getTime() - accountNowTick.value
  if (ms <= 0) return t('license.expired')
  const d = Math.floor(ms / 86400000)
  const h = Math.floor((ms % 86400000) / 3600000).toString().padStart(2, '0')
  const m = Math.floor((ms % 3600000) / 60000).toString().padStart(2, '0')
  const s = Math.floor((ms % 60000) / 1000).toString().padStart(2, '0')
  return d > 0 ? t('license.daysRemaining', { d }) : `${h}:${m}:${s}`
})

const localSettings = ref(applyPolicyToSettings(getDeviceSettings(''), authStore.userPolicy))
if (!authStore.userPolicy && authStore.token) {
  authStore.fetchMe().then(() => {
    localSettings.value = applyPolicyToSettings(localSettings.value, authStore.userPolicy)
  })
}

const filteredDevices = computed(() => {
  const query = searchQuery.value.trim().toLowerCase()

  const result = deviceStore.devices.filter(device => {
    const deviceTags = tagStore.getTagsForDevice(device.id)
    const matchesTag = tagStore.selectedTagIds.length === 0 || 
      tagStore.selectedTagIds.every(id => deviceTags.some(tag => tag.id === id))
    if (!matchesTag) return false

    if (!query) return true

    const searchable = [
      device.id,
      device.displayName,
      device.info?.model,
      ...deviceTags.map(tag => tag.name)
    ].filter(Boolean).join(' ').toLowerCase()

    return searchable.includes(query)
  })

  // 排序：recent 按 lastSeen 最近优先（无 lastSeen 排最后）；default 保持原有顺序
  if (sortBy.value === 'recent') {
    return [...result].sort((a, b) => lastSeenTime(b) - lastSeenTime(a))
  }
  return result
})

// 离线设备（服务端离线记录），与在线列表使用相同的搜索/标签筛选
const filteredOfflineDevices = computed(() => {
  const query = searchQuery.value.trim().toLowerCase()

  return deviceStore.offlineDevices.filter(device => {
    const deviceTags = tagStore.getTagsForDevice(device.id)
    const matchesTag = tagStore.selectedTagIds.length === 0 ||
      tagStore.selectedTagIds.every(id => deviceTags.some(tag => tag.id === id))
    if (!matchesTag) return false

    if (!query) return true

    const searchable = [
      device.id,
      device.displayName,
      device.info?.model,
      ...deviceTags.map(tag => tag.name)
    ].filter(Boolean).join(' ').toLowerCase()

    return searchable.includes(query)
  })
})

// 视图判断（兼容 table 与 list 模式名）
const isTableView = computed(() => ['table', 'list'].includes(deviceStore.viewMode))

const tableSortField = ref('id') // 'id' | 'status' | 'cpu' | 'lastSeen'
const tableSortAsc = ref(true)

function handleTableSort(field) {
  if (tableSortField.value === field) {
    tableSortAsc.value = !tableSortAsc.value
  } else {
    tableSortField.value = field
    tableSortAsc.value = field === 'id'
  }
}

function getSortIcon(field) {
  if (tableSortField.value !== field) return '↕'
  return tableSortAsc.value ? '▲' : '▼'
}

const isAllSelected = computed(() => {
  const online = filteredDevices.value.filter(d => d.status === 'online')
  return online.length > 0 && online.every(d => groupControlStore.selectedSlaveIds.includes(d.id))
})

function toggleSelectAll() {
  if (isAllSelected.value) {
    groupControlStore.clearSlaves()
  } else {
    groupControlStore.selectAllOnline(filteredDevices.value)
  }
}

const sortedDevices = computed(() => {
  const list = [...filteredDevices.value]
  return list.sort((a, b) => {
    let res = 0
    if (tableSortField.value === 'id') {
      res = a.id.localeCompare(b.id)
    } else if (tableSortField.value === 'status') {
      const aVal = a.status === 'online' ? 1 : 0
      const bVal = b.status === 'online' ? 1 : 0
      res = bVal - aVal
    } else if (tableSortField.value === 'cpu') {
      const aVal = a.metrics?.cpu || 0
      const bVal = b.metrics?.cpu || 0
      res = aVal - bVal
    } else if (tableSortField.value === 'lastSeen') {
      res = lastSeenTime(a) - lastSeenTime(b)
    }
    return tableSortAsc.value ? res : -res
  })
})

const sortedOfflineDevices = computed(() => {
  const list = [...filteredOfflineDevices.value]
  return list.sort((a, b) => {
    let res = 0
    if (tableSortField.value === 'id') {
      res = a.id.localeCompare(b.id)
    } else {
      res = lastSeenTime(a) - lastSeenTime(b)
    }
    return tableSortAsc.value ? res : -res
  })
})

// 当前视图是否无可展示设备（离线筛选模式下只看离线列表）
const noVisibleDevices = computed(() => {
  if (deviceStore.showOfflineOnly) {
    return filteredOfflineDevices.value.length === 0
  }
  return filteredDevices.value.length === 0 && filteredOfflineDevices.value.length === 0
})

function selectAllTags() {
  tagStore.clearSelectedTags()
  deviceStore.showOfflineOnly = false
}

function toggleOfflineView() {
  deviceStore.showOfflineOnly = !deviceStore.showOfflineOnly
  if (deviceStore.showOfflineOnly) {
    // 离线筛选与标签筛选互斥
    tagStore.clearSelectedTags()
  }
}

// 离线列表清空时自动退出离线筛选视图
watch(() => deviceStore.offlineDevices.length, len => {
  if (len === 0 && deviceStore.showOfflineOnly) {
    deviceStore.showOfflineOnly = false
  }
})

// 离线设备一键批量清理
const isCleaningOffline = ref(false)

async function handleCleanAllOffline() {
  const count = filteredOfflineDevices.value.length
  if (count === 0) return
  if (!confirm(t('deviceList.confirmCleanOffline', { count }))) {
    return
  }
  isCleaningOffline.value = true
  try {
    const list = [...filteredOfflineDevices.value]
    let successCount = 0
    let failedCount = 0
    const leasedDevices = []
    for (const dev of list) {
      try {
        await deviceStore.deleteOfflineDevice(dev.id)
        successCount++
      } catch (err) {
        if (err.status === 409 && err.existingLease) {
          leasedDevices.push({ dev, lease: err.existingLease })
        } else {
          console.warn(`[CleanOffline] Failed to delete ${dev.id}:`, err)
          failedCount++
        }
      }
    }
    if (leasedDevices.length > 0) {
      const forceOk = confirm(t('deviceList.confirmForceCleanLeasedOffline', { count: leasedDevices.length }))
      if (forceOk) {
        for (const { dev } of leasedDevices) {
          try {
            await deviceStore.deleteOfflineDevice(dev.id, { force: true })
            successCount++
          } catch (err) {
            console.warn(`[CleanOffline] Failed to force delete ${dev.id}:`, err)
            failedCount++
          }
        }
      } else {
        failedCount += leasedDevices.length
      }
    }
    batchTextNotice.value = t('deviceList.cleanOfflineDone', { count: successCount })
    if (failedCount > 0) {
      batchTextNotice.value += ` (${t('deviceList.cleanOfflineFailed', { count: failedCount })})`
    }
    setTimeout(() => { batchTextNotice.value = '' }, 3500)
  } finally {
    isCleaningOffline.value = false
  }
}

function openGlobalSettings() {
  selectedDeviceId.value = ''
  localSettings.value = applyPolicyToSettings(getDeviceSettings(''), authStore.userPolicy)
  showSettingsModal.value = true
}

function goToDeploy() {
  window.dispatchEvent(new CustomEvent('cloudphone-navigate', { detail: '/deploy' }))
}

function openSettings(deviceId) {
  selectedDeviceId.value = deviceId
  localSettings.value = applyPolicyToSettings(getDeviceSettings(deviceId), authStore.userPolicy)
  showSettingsModal.value = true
}

function closeSettings() {
  showSettingsModal.value = false
  selectedDeviceId.value = ''
}

async function saveSettings(newSettings, original) {
  const id = selectedDeviceId.value
  try { await saveDeviceSettings(id, newSettings, original) } catch { window.alert(t('streamSettingsError')); return }
  
  if (id) connectDevice(id)
}

async function resetSettings() {
  if (selectedDeviceId.value) {
    try { await deleteDeviceSettings(selectedDeviceId.value) } catch { window.alert(t('streamSettingsError')); return }
    closeSettings()
  }
}

function openTagManager(type, deviceId = '') {
  if (type === 'full') {
    tagManagerMode.value = 'full'
    tagManagerDevices.value = deviceStore.devices
  } else if (type === 'single' && deviceId) {
    tagManagerMode.value = 'assign'
    tagManagerDevices.value = deviceStore.devices.filter(d => d.id === deviceId)
  } else if (type === 'batch') {
    tagManagerMode.value = 'assign'
    const selectedIds = groupControlStore.selectedSlaveIds
    tagManagerDevices.value = deviceStore.devices.filter(d => selectedIds.includes(d.id))
  }
  showTagManager.value = true
}

function closeTagManager() {
  showTagManager.value = false
  tagManagerDevices.value = []
  tagManagerMode.value = 'full'
}

function tagFilterStyle(tag) {
  const active = tagStore.selectedTagIds.includes(tag.id)
  return {
    color: active ? '#fff' : 'var(--text-primary)',
    borderColor: `${tag.color}80`,
    background: active ? `${tag.color}35` : 'transparent'
  }
}

function getTagDeviceCount(tagId) {
  return deviceStore.devices.filter(device => tagStore.getTagIdsForDevice(device.id).includes(tagId)).length
}

const quickstartSignaling = ref('')
const quickstartDeviceId = ref('device_01')
const quickstartMode = ref('adb') // 'adb' | 'magisk'
const qsActiveOs = ref('unix')

const signalingProtocol = computed(() => {
  return window.location.protocol === 'https:' ? 'wss://' : 'ws://'
})

const fetchedIceServers = ref('')

const computedIceServers = computed(() => {
  if (fetchedIceServers.value) {
    return fetchedIceServers.value
  }
  const host = quickstartSignaling.value || window.location.host
  const ip = host.split(':')[0] || '127.0.0.1'
  return `turn:cloudphone_user:cloudphone_secure_password@${ip}:3478?transport=udp,stun:${ip}:3478`
})

// 格式化后端返回的 ICE Servers 数组为逗号分隔的参数格式
function formatIceServers(servers) {
  if (!Array.isArray(servers)) return ''
  const result = []
  servers.forEach(srv => {
    if (!srv.urls || !Array.isArray(srv.urls)) return
    srv.urls.forEach(url => {
      if ((url.startsWith('turn:') || url.startsWith('turns:')) && srv.username) {
        const prefix = url.startsWith('turn:') ? 'turn:' : 'turns:'
        const hostPart = url.substring(prefix.length)
        result.push(`${prefix}${srv.username}:${srv.credential || ''}@${hostPart}`)
      } else {
        result.push(url)
      }
    })
  })
  return result.join(',')
}

// 从后端接口动态拉取已配置的 ICE 服务器列表
async function fetchIceServers() {
  try {
    const res = await fetch('/api/ice_servers')
    if (res.ok) {
      const data = await res.json()
      if (Array.isArray(data) && data.length > 0) {
        const formatted = formatIceServers(data)
        if (formatted) {
          fetchedIceServers.value = formatted
        }
      }
    }
  } catch (err) {
    console.error('获取 ICE Servers 失败:', err)
  }
}

function copyText(text) {
  navigator.clipboard.writeText(text).then(() => {
    alert(t('license.copySuccess'))
  }).catch(err => {
    console.error('复制失败:', err)
    alert(t('license.copyFailed'))
  })
}

function copyCommandText() {
  let cmd = ''
  if (quickstartMode.value === 'adb') {
    if (qsActiveOs.value === 'unix') {
      cmd = `./run.sh -id "${quickstartDeviceId.value || 'device_01'}" -signaling "${signalingProtocol.value}${quickstartSignaling.value}" -ice-servers "${computedIceServers.value}"`
    } else if (qsActiveOs.value === 'win') {
      cmd = `run.bat -id "${quickstartDeviceId.value || 'device_01'}" -signaling "${signalingProtocol.value}${quickstartSignaling.value}" -ice-servers "${computedIceServers.value}"`
    }
  } else if (quickstartMode.value === 'magisk') {
    const iceCmd = computedIceServers.value ? `\ncpctl set CP_AGENT_ICE_SERVERS "${computedIceServers.value}"` : ''
    const devIdCmd = quickstartDeviceId.value ? `\ncpctl set CP_AGENT_ID "${quickstartDeviceId.value}"` : ''
    cmd = `su\ncpctl set CP_AGENT_SIGNALING "${signalingProtocol.value}${quickstartSignaling.value}"${iceCmd}${devIdCmd}\ncpctl restart`
  }
  copyText(cmd)
}

function toggleSelectedTag(tagId) {
  tagStore.toggleSelectedTag(tagId)
  // 选择标签时退出离线筛选视图
  deviceStore.showOfflineOnly = false
}

function handleOpenGlobalSettingsEvent() {
  openGlobalSettings()
}

function handleOpenTagManagerEvent(e) {
  openTagManager(e?.detail?.mode || 'full')
}

onMounted(async () => {
  quickstartSignaling.value = window.location.host
  deviceStore.fetchDevices()
  if (authStore.isLoggedIn && (!deviceStore.globalWs || deviceStore.globalWs.readyState !== WebSocket.OPEN)) {
    deviceStore.initSignaling()
  }
  refreshInterval = setInterval(() => {
    deviceStore.fetchDevices()
  }, 10000)
  window.addEventListener('cloudphone-open-tag-manager', handleOpenTagManagerEvent)
  window.addEventListener('open-tag-manager', handleOpenTagManagerEvent)
  window.addEventListener('open-global-settings', handleOpenGlobalSettingsEvent)
  await fetchIceServers()
})

onUnmounted(() => {
  if (refreshInterval) clearInterval(refreshInterval)
  window.removeEventListener('cloudphone-open-tag-manager', handleOpenTagManagerEvent)
  window.removeEventListener('open-tag-manager', handleOpenTagManagerEvent)
  window.removeEventListener('open-global-settings', handleOpenGlobalSettingsEvent)
})

function connectDevice(deviceId) {
  // 默认卡片或列表点击均以屏幕直连为主
  deviceStore.setDeviceMode(deviceId, 'display')
  deviceStore.setActiveDevice(deviceId)
}
</script>

<style scoped>
.device-list-page {
  padding: 16px 20px;
  min-height: 100%;
}

/* 虚机数量超限警告条 */
.license-limit-banner {
  display: flex;
  align-items: center;
  gap: 12px;
  background: rgba(248, 81, 73, 0.08);
  border: 1px solid rgba(248, 81, 73, 0.4);
  border-radius: 8px;
  padding: 10px 14px;
  margin-bottom: 16px;
  font-size: 13px;
  color: #f85149;
}

.limit-banner-text {
  flex: 1;
  font-weight: 500;
}

.limit-upgrade-btn {
  background: #238636;
  border: 1px solid #2ea44f;
  border-radius: 6px;
  color: #ffffff;
  padding: 5px 14px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.2s;
}

.limit-upgrade-btn:hover {
  background: #2ea44f;
}

.limit-close-btn {
  background: transparent;
  border: none;
  color: #8b949e;
  font-size: 14px;
  cursor: pointer;
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  transition: all 0.2s ease;
}

.limit-close-btn:hover {
  color: #c9d1d9;
  background: rgba(255, 255, 255, 0.08);
}

.deploy-btn.secondary {
  background: rgba(255, 255, 255, 0.035);
  color: #d0d7de;
}

.deploy-btn.primary {
  color: #fff;
  background: rgba(88, 166, 255, 0.18);
  border-color: rgba(88, 166, 255, 0.35);
}

.mobile-tag-action {
  display: none;
}

.deploy-btn:hover {
  background: rgba(255, 255, 255, 0.06);
  border-color: rgba(255, 255, 255, 0.16);
}

.deploy-btn.primary:hover {
  background: rgba(88, 166, 255, 0.26);
  border-color: rgba(88, 166, 255, 0.5);
}

.size-control {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 36px;
  padding: 0 12px;
  background: rgba(255, 255, 255, 0.035);
  border: 1px solid var(--border);
  border-radius: 7px;
}

.preview-switches {
  display: contents;
}

.preview-mode-switch {
  display: flex;
  align-items: center;
  height: 36px;
  padding: 0 12px;
  background: rgba(255, 255, 255, 0.035);
  border: 1px solid var(--border);
  border-radius: 7px;
}

.switch-label {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  user-select: none;
}

.switch-label.disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.switch-label.disabled .switch-checkbox {
  cursor: not-allowed;
}

.switch-checkbox {
  cursor: pointer;
  accent-color: var(--accent);
}

.switch-text {
  font-size: 13px;
  color: var(--text-secondary);
}

.size-control .label {
  font-size: 13px;
  color: var(--text-secondary);
}

.size-slider {
  width: 96px;
  height: 4px;
  -webkit-appearance: none;
  background: var(--border);
  border-radius: 2px;
  outline: none;
}

.size-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 14px;
  height: 14px;
  background: var(--accent);
  border-radius: 50%;
  cursor: pointer;
  transition: transform 0.1s;
}

.size-slider::-webkit-slider-thumb:hover {
  transform: scale(1.2);
}

.size-value {
  font-size: 12px;
  color: var(--text-secondary);
  min-width: 40px;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.content-layout {
  display: block;
}

.mobile-tag-bar {
  display: none;
}

.tag-filter {
  width: 100%;
  min-width: 0;
  height: 34px;
  display: grid;
  grid-template-columns: 10px minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
  padding: 0 8px;
  border: 1px solid transparent;
  border-radius: 6px;
  color: var(--text-primary);
  background: transparent;
  text-align: left;
  font-size: 12px;
}

.tag-filter:hover {
  background: rgba(255, 255, 255, 0.06);
}

.tag-filter.active {
  border-color: var(--accent);
  background: rgba(233, 69, 96, 0.16);
}

.tag-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.tag-dot.all {
  background: var(--accent);
}

.tag-dot.offline {
  background: #8b949e;
}

.tag-name {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.tag-count {
  min-width: 22px;
  padding: 1px 6px;
  border-radius: 999px;
  color: var(--text-secondary);
  background: rgba(255, 255, 255, 0.08);
  font-size: 11px;
  text-align: center;
}

.btn-refresh-icon {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 18px;
  padding: 4px;
  border-radius: 4px;
  transition: background 0.2s;
}

.btn-refresh-icon:hover {
  background: rgba(255, 255, 255, 0.05);
}

.grid-container {
  min-width: 0;
  width: 100%;
}

/* 群控模式快捷工具条 */
.group-control-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  background: linear-gradient(90deg, rgba(255, 159, 67, 0.12) 0%, rgba(26, 115, 232, 0.08) 100%);
  border: 1px solid rgba(255, 159, 67, 0.35);
  border-radius: 8px;
  padding: 8px 14px;
  margin-bottom: 12px;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  position: relative;
  z-index: 50;
}

.gc-bar-left {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.gc-brand-badge {
  font-size: 12px;
  font-weight: 700;
  color: #ff9f43;
  display: flex;
  align-items: center;
  gap: 4px;
}

.gc-btn {
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.15);
  color: var(--text-primary, #f1f5f9);
  font-size: 12px;
  font-weight: 500;
  padding: 4px 10px;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s ease;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.gc-btn:hover {
  background: rgba(255, 255, 255, 0.18);
  border-color: rgba(255, 255, 255, 0.3);
}

.gc-btn.gc-interactive-btn.active {
  background: rgba(56, 189, 248, 0.2);
  border-color: rgba(56, 189, 248, 0.5);
  color: #38bdf8;
  font-weight: 600;
}

.gc-scope-group {
  display: inline-flex;
  align-items: center;
  background: rgba(0, 0, 0, 0.35);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 6px;
  padding: 2px;
  gap: 2px;
}

.gc-scope-btn {
  background: transparent;
  border: none;
  color: var(--text-muted, #94a3b8);
  font-size: 11px;
  font-weight: 500;
  padding: 3px 8px;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.15s ease;
  white-space: nowrap;
}

.gc-scope-btn:hover {
  color: var(--text-primary, #f1f5f9);
  background: rgba(255, 255, 255, 0.08);
}

.gc-scope-btn.active {
  background: rgba(56, 189, 248, 0.22);
  color: #38bdf8;
  font-weight: 600;
}

.mh-scope-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  background: rgba(255, 255, 255, 0.03);
  border-radius: 6px;
  margin: 4px 0;
}

.mh-scope-title {
  font-size: 11px;
  color: #8b949e;
  white-space: nowrap;
}

.mh-scope-btn {
  background: #21262d;
  border: 1px solid #30363d;
  color: #8b949e;
  font-size: 11px;
  padding: 2px 6px;
  border-radius: 4px;
  cursor: pointer;
  flex: 1;
  text-align: center;
}

.mh-scope-btn.active {
  background: rgba(56, 189, 248, 0.2);
  border-color: #38bdf8;
  color: #38bdf8;
  font-weight: 600;
}

.gc-tag-dropdown-wrap {
  position: relative;
  z-index: 60;
}

.gc-tag-dropdown-menu {
  position: absolute;
  top: 100%;
  left: 0;
  margin-top: 6px;
  background: #161b22;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 8px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.8);
  z-index: 1000;
  min-width: 150px;
  padding: 6px 0;
  max-height: 240px;
  overflow-y: auto;
}

.gc-tag-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  cursor: pointer;
  transition: background 0.15s ease;
  font-size: 12px;
  color: #f1f5f9;
}

.gc-tag-item:hover {
  background: rgba(255, 255, 255, 0.1);
}

.gc-tag-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.gc-tag-name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.gc-tag-empty {
  padding: 8px 12px;
  color: #94a3b8;
  font-size: 12px;
  text-align: center;
}

.gc-count-badge {
  font-size: 11px;
  color: #38bdf8;
  background: rgba(56, 189, 248, 0.12);
  border: 1px solid rgba(56, 189, 248, 0.25);
  padding: 3px 8px;
  border-radius: 999px;
  font-weight: 600;
}

.gc-tag-action-btn {
  background: rgba(56, 189, 248, 0.15);
  border-color: rgba(56, 189, 248, 0.4);
  color: #38bdf8;
}

.gc-text-action-btn {
  background: rgba(168, 85, 247, 0.15);
  border-color: rgba(168, 85, 247, 0.4);
  color: #c084fc;
}

.gc-text-action-btn:hover {
  background: rgba(168, 85, 247, 0.28);
  border-color: rgba(168, 85, 247, 0.6);
  color: #f3e8ff;
}

.gc-toast-notice {
  position: fixed;
  top: 76px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 3000;
  background: rgba(15, 23, 42, 0.95);
  color: #c084fc;
  border: 1px solid rgba(168, 85, 247, 0.5);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5), 0 0 20px rgba(168, 85, 247, 0.25);
  backdrop-filter: blur(12px);
  border-radius: 999px;
  padding: 8px 24px;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.3px;
  pointer-events: none;
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.gc-exit-btn {
  background: rgba(248, 81, 73, 0.12);
  border: 1px solid rgba(248, 81, 73, 0.3);
  color: #f85149;
  font-size: 12px;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.gc-exit-btn:hover {
  background: rgba(248, 81, 73, 0.25);
  border-color: rgba(248, 81, 73, 0.5);
}

.device-grid {
  display: grid;
  gap: 16px;
  grid-auto-flow: dense;
}

/* 高密运维数据表格 */
.device-table-container {
  background: var(--bg-secondary, #161b22);
  border: 1px solid var(--border, rgba(255, 255, 255, 0.1));
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.25);
  width: 100%;
}

.device-table-header {
  display: flex;
  align-items: center;
  padding: 8px 12px;
  background: rgba(13, 17, 23, 0.85);
  border-bottom: 1px solid var(--border, rgba(255, 255, 255, 0.12));
  font-size: 11px;
  font-weight: 700;
  color: var(--text-secondary, #94a3b8);
  letter-spacing: 0.04em;
  user-select: none;
}

.th {
  display: flex;
  align-items: center;
  padding: 0 6px;
  box-sizing: border-box;
  overflow: hidden;
}

.th.sortable {
  cursor: pointer;
  transition: color 0.15s;
}

.th.sortable:hover {
  color: #f1f5f9;
}

.sort-icon {
  font-size: 9px;
  margin-left: 4px;
  opacity: 0.7;
}

.header-checkbox {
  width: 15px;
  height: 15px;
  cursor: pointer;
  accent-color: var(--accent, #388bfd);
}

.table-offline-divider {
  padding: 8px 16px;
  background: rgba(15, 23, 42, 0.6);
  border-top: 1px dashed rgba(255, 255, 255, 0.1);
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  font-size: 11px;
  font-weight: 700;
  color: var(--text-secondary, #94a3b8);
  display: flex;
  align-items: center;
  gap: 6px;
}

/* 列表视图向后兼容 */
.device-list-view {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.offline-section {
  margin-top: 28px;
  padding-top: 16px;
  border-top: 1px dashed var(--border);
}

.offline-section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
  padding: 6px 10px;
  border-radius: 8px;
  transition: background 0.2s ease;
}

.offline-section-header:hover {
  background: rgba(255, 255, 255, 0.04);
}

.offline-header-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.offline-header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.clean-offline-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 8px;
  font-size: 11px;
  font-weight: 500;
  color: #f87171;
  background: rgba(239, 68, 68, 0.1);
  border: 1px solid rgba(239, 68, 68, 0.25);
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.clean-offline-btn:hover:not(:disabled) {
  background: rgba(239, 68, 68, 0.2);
  border-color: rgba(239, 68, 68, 0.45);
  color: #fca5a5;
  transform: translateY(-1px);
}

.clean-offline-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.clean-offline-btn .clean-icon {
  width: 12px;
  height: 12px;
}

.offline-section-header.clickable {
  cursor: pointer;
  user-select: none;
}

.offline-section-arrow {
  font-size: 12px;
  color: var(--text-secondary, #94a3b8);
}

/* 单列整页模式（移动端）：一页一台，scroll-snap 横向滑动 */
.single-pager {
  display: flex;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: none;
  padding: 2px 0;
}

.single-pager::-webkit-scrollbar {
  display: none;
}

.single-pager-page {
  min-width: 100%;
  box-sizing: border-box;
  padding: 0 8px;
  scroll-snap-align: center;
}

.single-pager-page :deep(.device-card) {
  width: 100%;
  aspect-ratio: 9 / 16;
}

.single-pager-counter {
  text-align: center;
  font-size: 12px;
  color: var(--text-secondary, #94a3b8);
  padding: 6px 0 12px;
}

.single-pager-empty {
  text-align: center;
  font-size: 14px;
  color: var(--text-secondary, #94a3b8);
  padding: 60px 20px;
}

.offline-section-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-secondary, #94a3b8);
}

.offline-section-count {
  font-size: 12px;
  padding: 1px 8px;
  border-radius: 10px;
  background: rgba(148, 163, 184, 0.15);
  color: var(--text-secondary, #94a3b8);
}

.offline-grid :deep(.device-card) {
  filter: grayscale(0.55);
  opacity: 0.72;
  transition: filter 0.2s ease, opacity 0.2s ease;
}

.offline-grid :deep(.device-card:hover) {
  filter: grayscale(0.2);
  opacity: 0.95;
}

.state-view {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 100px 0;
  color: var(--text-secondary);
  text-align: center;
}

.spinner {
  width: 32px;
  height: 32px;
  border: 2px solid var(--border);
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin-bottom: 16px;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.empty-icon {
  font-size: 48px;
  margin-bottom: 16px;
  opacity: 0.5;
}

.state-view h3 {
  margin: 0 0 8px 0;
  color: var(--text-primary);
}

/* 移动端适配 */
@media (max-width: 1024px) {
  .device-list-page {
    padding: 8px 10px;
    height: 100%;
    display: flex;
    flex-direction: column;
  }

  .page-header {
    margin-bottom: 8px;
    padding-bottom: 8px;
  }

  /* 移动端紧凑页头：两行高密度控件 */
  .mobile-header {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .mh-row {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  /* 宫格等靠右下拉的面板右对齐，防止溢出屏幕右缘 */
  .mh-dropdown.drop-right .mh-panel {
    left: auto;
    right: 0;
  }

  /* 账号剩余时间胶囊（移动端页头） */
  .mh-expiry-chip {
    flex: 0 0 auto;
    font-size: 10px;
    font-weight: 600;
    color: #d29922;
    border: 1px solid rgba(210, 153, 34, 0.4);
    border-radius: 999px;
    padding: 3px 7px;
    white-space: nowrap;
  }

  .mh-expiry-chip.expired {
    color: #f85149;
    border-color: rgba(248, 81, 73, 0.5);
  }

  .mh-actions {
    display: flex;
    align-items: center;
    gap: 4px;
    margin-left: auto;
  }

  /* 行 1 右侧图标按钮 */
  .mh-icon-btn {
    width: 30px;
    height: 30px;
    flex: 0 0 auto;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.035);
    color: var(--text-primary);
    font-size: 14px;
    cursor: pointer;
  }

  .mh-icon-btn svg {
    width: 15px;
    height: 15px;
  }

  .mh-icon-btn.active,
  .mh-icon-btn:hover {
    border-color: var(--accent);
    color: var(--accent);
  }

  /* 行内紧凑下拉触发按钮（单行排布，尺寸压到最小可用） */
  .mh-dropdown {
    position: relative;
  }

  .mh-filter-btn {
    height: 28px;
    padding: 0 8px;
    border: 1px solid var(--border);
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.035);
    color: var(--text-primary);
    font-size: 11px;
    cursor: pointer;
    white-space: nowrap;
  }

  .mh-filter-btn.active {
    border-color: var(--accent);
    color: var(--accent);
  }

  /* 下拉面板：宽度用 min() 限制，避免小屏溢出（风格参考群控"按标签勾选"下拉） */
  .mh-panel {
    position: absolute;
    top: 100%;
    left: 0;
    margin-top: 6px;
    min-width: 140px;
    max-width: min(72vw, 240px);
    max-height: 60vh;
    overflow-y: auto;
    background: #161b22;
    border: 1px solid rgba(255, 255, 255, 0.15);
    border-radius: 10px;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);
    z-index: 200;
    padding: 6px;
  }

  .mh-panel-item {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    padding: 8px 10px;
    border: none;
    border-radius: 6px;
    background: transparent;
    color: var(--text-primary);
    font-size: 12px;
    text-align: left;
    cursor: pointer;
    white-space: nowrap;
  }

  .mh-panel-item:hover {
    background: rgba(255, 255, 255, 0.06);
  }

  .mh-panel-item.active {
    color: var(--accent);
    background: rgba(88, 166, 255, 0.12);
  }

  .mh-item-name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .mh-item-count {
    margin-left: auto;
    min-width: 20px;
    padding: 1px 6px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.08);
    color: var(--text-secondary);
    font-size: 11px;
    text-align: center;
    flex: 0 0 auto;
  }

  .mh-panel-static {
    padding: 4px 10px;
    font-size: 11px;
    color: var(--text-secondary);
  }

  .mh-panel-divider {
    height: 1px;
    margin: 4px 6px;
    background: var(--border);
  }

  /* 批量弹层内的预览开关行 */
  .mh-switch {
    padding: 8px 10px;
  }

  /* 搜索展开态：整行输入框 */
  .mh-search-row .search-box {
    width: 100%;
    height: 34px;
  }

  .content-layout {
    min-height: 0;
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  /* 移动端主区域改为垂直滚动，设备网格/列表均自然向下滚动浏览 */
  .grid-container {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
  }

  /* 列数由内联样式按 mobileCols 输出（2/3/4 列），此处只控制间距 */
  .device-grid {
    gap: 8px;
    padding: 2px 2px 12px;
  }

  .device-grid > * {
    min-width: 0;
    height: auto;
    aspect-ratio: var(--aspect-ratio, 3 / 4);
  }

  .device-list-view {
    gap: 8px;
    padding-bottom: 12px;
  }
}

/* 群控开关样式 */
/* 群控快捷操作面板 */
.group-quick-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 8px;
  padding: 4px 10px;
  margin-right: 12px;
}

.action-btn-mini {
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: var(--text-primary);
  font-size: 12px;
  padding: 4px 8px;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.action-btn-mini:hover {
  background: rgba(255, 255, 255, 0.15);
  border-color: rgba(255, 255, 255, 0.2);
}

.action-btn-mini.dropdown-trigger {
  position: relative;
}

/* 标签下拉菜单 */
.tag-select-dropdown {
  position: relative;
}

.tag-dropdown-menu {
  position: absolute;
  top: 100%;
  left: 0;
  margin-top: 6px;
  background: #161b22;
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 8px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);
  z-index: 100;
  min-width: 130px;
  padding: 6px 0;
  max-height: 200px;
  overflow-y: auto;
}

.tag-dropdown-menu::-webkit-scrollbar {
  width: 4px;
}

.tag-dropdown-menu::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.2);
  border-radius: 2px;
}

.tag-dropdown-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  cursor: pointer;
  transition: background 0.2s ease;
  font-size: 12px;
  color: var(--text-primary);
}

.tag-dropdown-item:hover {
  background: rgba(255, 255, 255, 0.06);
}

.tag-color-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.tag-dropdown-empty {
  padding: 8px 12px;
  color: var(--text-secondary);
  font-size: 12px;
  text-align: center;
}

.selected-count-badge {
  font-size: 11px;
  color: var(--accent);
  background: rgba(26, 115, 232, 0.12);
  padding: 2px 6px;
  border-radius: 4px;
  font-weight: 500;
}

.group-mode-badge {
  font-size: 11px;
  color: #ff9f43;
  background: rgba(255, 159, 67, 0.12);
  border: 1px solid rgba(255, 159, 67, 0.25);
  padding: 2px 8px;
  border-radius: 4px;
  font-weight: 600;
  white-space: nowrap;
  max-width: 120px;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 简单淡入动画 */
.animate-fade-in {
  animation: fadeIn 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(-4px); }
  to { opacity: 1; transform: translateY(0); }
}

/* Quickstart 接入指引样式 */
.quickstart-container {
  max-width: 1200px;
  margin: 30px auto;
  padding: 0 24px;
  color: var(--text-primary);
}

.quickstart-header {
  text-align: center;
  margin-bottom: 32px;
}

.quickstart-header .empty-icon {
  font-size: 56px;
  margin-bottom: 16px;
}

.qs-title {
  font-size: 24px;
  font-weight: 600;
  margin: 0 0 12px 0;
  background: linear-gradient(135deg, #58a6ff 0%, #bc8cff 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

.qs-subtitle {
  font-size: 14px;
  color: var(--text-secondary);
  line-height: 1.6;
  max-width: 680px;
  margin: 0 auto;
  opacity: 0.85;
}

.quickstart-layout {
  display: grid;
  grid-template-columns: 1fr;
  gap: 24px;
}

@media (min-width: 768px) {
  .quickstart-layout {
    grid-template-columns: 1fr 1fr;
  }
}

.qs-card-box {
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 24px;
  position: relative;
  transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
  display: flex;
  flex-direction: column;
}

.qs-card-box:hover {
  transform: translateY(-2px);
  border-color: rgba(88, 166, 255, 0.4);
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.3);
}

.qs-card-box.highlight {
  background: rgba(88, 166, 255, 0.03);
  border-color: rgba(88, 166, 255, 0.25);
}

.qs-card-box.highlight:hover {
  border-color: rgba(88, 166, 255, 0.6);
}

.qs-badge {
  position: absolute;
  top: 16px;
  right: 16px;
  background: #238636;
  color: #fff;
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 99px;
  text-transform: uppercase;
}

.qs-card-title {
  font-size: 16px;
  font-weight: 600;
  margin: 0 0 12px 0;
  color: #c9d1d9;
}

.qs-card-box.highlight .qs-card-title {
  color: #58a6ff;
}

.qs-card-desc {
  font-size: 13px;
  color: var(--text-secondary);
  line-height: 1.6;
  margin: 0 0 24px 0;
  flex: 1;
}

.qs-action-wrapper {
  margin-top: auto;
}

.qs-btn-primary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  height: 42px;
  background: #238636;
  color: #fff;
  border: none;
  border-radius: 8px;
  font-weight: 600;
  font-size: 14px;
  cursor: pointer;
  transition: background 0.2s;
}

.qs-btn-primary:hover {
  background: #2ea043;
}

.qs-btn-icon {
  width: 16px;
  height: 16px;
}

/* 方式二：手动配置与命令行样式 */
.qs-form-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 12px;
  margin-bottom: 18px;
}

@media (min-width: 480px) {
  .qs-form-grid {
    grid-template-columns: 1.2fr 1fr;
  }
}

.qs-form-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.qs-form-label {
  font-size: 12px;
  color: var(--text-secondary);
}

.qs-form-input {
  height: 34px;
  padding: 0 10px;
  background: rgba(0, 0, 0, 0.2);
  border: 1px solid var(--border);
  border-radius: 6px;
  color: var(--text-primary);
  font-size: 12px;
  outline: none;
}

.qs-form-input:focus {
  border-color: var(--accent);
}

/* 真实配置列表 */
.qs-real-config {
  background: rgba(0, 0, 0, 0.15);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 10px 14px;
  margin-bottom: 18px;
}

.qs-config-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  padding: 6px 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
}

.qs-config-row:last-child {
  border-bottom: none;
}

.qs-config-label {
  color: var(--text-secondary);
  font-weight: 500;
  width: 120px;
  flex-shrink: 0;
}

.qs-config-val {
  font-family: 'SF Mono', 'Fira Code', monospace;
  color: #58a6ff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1;
}

.qs-config-copy {
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid var(--border);
  color: var(--text-secondary);
  font-size: 11px;
  padding: 2px 6px;
  border-radius: 4px;
  cursor: pointer;
}

.qs-config-copy:hover {
  background: rgba(255, 255, 255, 0.12);
  color: var(--text-primary);
}

/* 步骤块 */
.qs-step-block {
  margin-bottom: 18px;
}

.qs-step-title {
  font-size: 12px;
  font-weight: 600;
  color: #8b949e;
  margin-bottom: 10px;
}

.qs-download-row {
  display: flex;
}

.qs-download-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 10px 16px;
  background: rgba(88, 166, 255, 0.1);
  border: 1px solid rgba(88, 166, 255, 0.25);
  color: #58a6ff;
  border-radius: 8px;
  text-decoration: none;
  font-size: 13px;
  font-weight: 600;
  transition: all 0.2s;
  width: 100%;
}

.qs-download-link:hover {
  background: rgba(88, 166, 255, 0.18);
  border-color: rgba(88, 166, 255, 0.5);
}

/* 终端/代码切换 */
.qs-tabs {
  display: flex;
  gap: 6px;
  margin-bottom: 10px;
  border-bottom: 1px solid var(--border);
  padding-bottom: 8px;
}

.qs-tab {
  background: none;
  border: none;
  color: var(--text-secondary);
  font-size: 12px;
  padding: 4px 10px;
  cursor: pointer;
  border-radius: 4px;
  transition: all 0.2s;
}

.qs-tab:hover {
  background: rgba(255, 255, 255, 0.05);
  color: var(--text-primary);
}

.qs-tab.active {
  background: rgba(88, 166, 255, 0.15);
  color: #58a6ff;
  font-weight: 600;
}

.qs-mode-selector {
  display: flex;
  gap: 8px;
  background: rgba(0, 0, 0, 0.2);
  padding: 4px;
  border-radius: 8px;
  border: 1px solid var(--border);
  margin-bottom: 20px;
}

.qs-mode-btn {
  flex: 1;
  padding: 8px 12px;
  border-radius: 6px;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
  text-align: center;
}

.qs-mode-btn:hover {
  color: var(--text-primary);
}

.qs-mode-btn.active {
  background: var(--bg-surface, rgba(88, 166, 255, 0.15));
  color: #58a6ff;
  font-weight: 600;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
}

.qs-mode-btn.magisk-qs-mode.active {
  background: rgba(168, 85, 247, 0.2);
  color: #c084fc;
}

.qs-terminal {
  position: relative;
  background: #0d1117;
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 14px;
  padding-bottom: 40px;
}

.qs-code-text {
  margin: 0;
  font-family: 'SF Mono', 'Fira Code', monospace;
  font-size: 11.5px;
  color: #c9d1d9;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-all;
  overflow-x: auto;
}

.qs-copy-btn {
  position: absolute;
  bottom: 10px;
  right: 10px;
  background: #21262d;
  border: 1px solid #30363d;
  color: #c9d1d9;
  font-size: 11px;
  font-weight: 500;
  padding: 4px 10px;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;
}

.qs-copy-btn:hover {
  background: #30363d;
  border-color: #8b949e;
}

.qs-download-link.magisk-qs-btn {
  background: rgba(168, 85, 247, 0.1);
  border-color: rgba(168, 85, 247, 0.4);
  color: #c084fc;
}

.qs-download-link.magisk-qs-btn:hover {
  background: rgba(168, 85, 247, 0.2);
  border-color: #a855f7;
  color: #e9d5ff;
}

/* 警告提示及准备条件样式 */
.qs-card-desc-warn {
  font-size: 11.5px;
  color: #ff7675;
  margin-top: -12px;
  margin-bottom: 20px;
  line-height: 1.5;
  background: rgba(255, 118, 117, 0.08);
  padding: 8px 12px;
  border-radius: 6px;
  border: 1px solid rgba(255, 118, 117, 0.15);
}

.qs-prerequisites {
  background: rgba(255, 255, 255, 0.015);
  border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: 8px;
  padding: 12px 14px;
  margin-bottom: 20px;
}

.qs-prereq-title {
  font-size: 12px;
  font-weight: 600;
  color: #ff9f43;
  margin-bottom: 6px;
}

.qs-prereq-list {
  margin: 0;
  padding-left: 18px;
  font-size: 11.5px;
  color: var(--text-secondary);
  line-height: 1.5;
}

.qs-prereq-list li {
  margin-bottom: 4px;
}

.qs-prereq-list li:last-child {
  margin-bottom: 0;
}
</style>
