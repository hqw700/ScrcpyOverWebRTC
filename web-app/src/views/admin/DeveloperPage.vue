<template>
  <main class="dev-page">
    <div class="dev-shell">
      <!-- Top Status Header Card -->
      <section class="dev-card dev-header-card">
        <div class="dev-header-main">
          <div class="dev-header-info">
            <div class="dev-title-row">
              <h2>{{ t('developer.title') }}</h2>
              <span v-if="loaded" class="status-pill" :class="enabled ? 'is-on' : 'is-off'">
                <i class="status-dot" />
                {{ t(enabled ? 'developer.on' : 'developer.off') }}
              </span>
              <span v-if="loaded" class="license-pill" :class="full ? 'is-full' : 'is-free'">
                {{ t(full ? 'developer.licenseFull' : 'developer.licenseFree') }}
              </span>
            </div>
            <p class="dev-subtitle">
              {{ t('developer.subtitle') }}
              <span class="dev-subtitle-hint">{{ t(full ? 'developer.paidHint' : 'developer.hint') }}</span>
            </p>
          </div>

          <div class="dev-header-actions">
            <router-link to="/admin/audit" class="btn-ghost">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="8" y1="13" x2="16" y2="13" />
                <line x1="8" y1="17" x2="13" y2="17" />
              </svg>
              <span>{{ t('developer.audit') }}</span>
            </router-link>

            <label v-if="loaded" class="switch-control" :class="{ 'is-busy': busy }" :title="t(enabled ? 'developer.disable' : 'developer.enable')">
              <input type="checkbox" class="sr-only" :checked="enabled" :disabled="busy" @change="onToggleSwitch" />
              <span class="switch-track" :class="{ 'is-on': enabled }">
                <span class="switch-thumb" />
              </span>
            </label>

            <button class="btn-primary" :disabled="!loaded || !enabled || busy" @click="openDrawer">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              <span>{{ t('developer.newKey') }}</span>
            </button>
          </div>
        </div>

        <div v-if="error && !drawerOpen" class="banner banner-error" role="alert">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <span>{{ error }}</span>
        </div>

        <div v-if="cert && !cert.host_matches" class="banner banner-warn">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
          <span>{{ t(cert.ca_pem ? 'developer.tls.mismatch' : 'developer.tls.customMismatch', { host: hostname }) }}</span>
          <button class="banner-action" @click="activeTab = 'tls'">{{ t('developer.viewTls') }}</button>
        </div>
      </section>

      <!-- Main Tabbed Card -->
      <section class="dev-card dev-main-card">
        <nav class="tab-bar" role="tablist">
          <button
            role="tab"
            class="tab-btn"
            :class="{ 'is-active': activeTab === 'keys' }"
            :aria-selected="activeTab === 'keys'"
            @click="activeTab = 'keys'"
          >
            <span>{{ t('developer.tabs.keys') }}</span>
            <span class="tab-count">{{ keys.length }}</span>
          </button>
          <button
            role="tab"
            class="tab-btn"
            :class="{ 'is-active': activeTab === 'quickstart' }"
            :aria-selected="activeTab === 'quickstart'"
            @click="activeTab = 'quickstart'"
          >
            <span>{{ t('developer.tabs.quickstart') }}</span>
          </button>
          <button
            role="tab"
            class="tab-btn"
            :class="{ 'is-active': activeTab === 'tls' }"
            :aria-selected="activeTab === 'tls'"
            @click="activeTab = 'tls'"
          >
            <span>{{ t('developer.tabs.tls') }}</span>
            <span v-if="cert && !cert.host_matches" class="tab-warn-dot" />
          </button>
        </nav>

        <!-- Tab 1: API Keys -->
        <div v-show="activeTab === 'keys'" class="tab-panel">
          <div v-if="loaded && !enabled && !keys.length" class="empty-state">
            <div class="empty-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </div>
            <h3>{{ t('developer.disabledTitle') }}</h3>
            <p>{{ t('developer.disabledHint') }}</p>
            <button class="btn-primary" :disabled="busy" @click="togglePlatform">{{ t('developer.enable') }}</button>
          </div>

          <div v-else-if="loaded && !keys.length" class="empty-state">
            <div class="empty-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" />
              </svg>
            </div>
            <h3>{{ t('developer.noneTitle') }}</h3>
            <p>{{ t('developer.none') }}</p>
            <button class="btn-primary" :disabled="busy" @click="openDrawer">{{ t('developer.firstKey') }}</button>
          </div>

          <div v-else-if="keys.length" class="table-wrapper">
            <table class="premium-table">
              <thead>
                <tr>
                  <th>{{ t('developer.table.name') }}</th>
                  <th>{{ t('developer.table.scope') }}</th>
                  <th>{{ t('developer.table.permissions') }}</th>
                  <th>{{ t('developer.table.expires') }}</th>
                  <th class="col-actions">{{ t('developer.table.actions') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="k in keys" :key="k.id">
                  <td class="cell-name">
                    <div class="key-name">{{ k.name }}</div>
                    <div class="key-id-row">
                      <code class="key-id">{{ k.id }}</code>
                      <button class="copy-mini" @click="copyText(k.id, 'key-' + k.id)">
                        {{ copiedId === 'key-' + k.id ? t('developer.copied') : t('developer.copy') }}
                      </button>
                    </div>
                  </td>

                  <td class="cell-scope">
                    <span v-if="k.all_devices" class="pill pill-neutral">{{ t('developer.allDevices') }}</span>
                    <div v-else class="scope-devices" :title="deviceListTooltip(k.device_ids)">
                      <span class="pill pill-blue">{{ t('developer.selectedCount', { count: (k.device_ids || []).length }) }}</span>
                      <span v-if="(k.device_ids || []).length" class="scope-preview">{{ devicePreview(k.device_ids) }}</span>
                    </div>
                  </td>

                  <td class="cell-perms">
                    <div class="perm-pills" :title="permissionTooltip(k.scopes)">
                      <span v-if="!(k.scopes || []).length" class="pill pill-green">{{ t('developer.readOnly') }}</span>
                      <template v-else-if="isFullAccessKey(k.scopes)">
                        <span class="pill pill-purple">{{ t('developer.fullAccess') }}</span>
                        <span class="pill pill-amber">{{ t('developer.hasRisk') }}</span>
                      </template>
                      <template v-else>
                        <span
                          v-for="scope in (k.scopes || []).slice(0, 3)"
                          :key="scope"
                          class="pill"
                          :class="scopePillClass(scope)"
                        >
                          {{ t(scopeLabelKey[scope] || 'developer.read') }}
                        </span>
                        <span v-if="(k.scopes || []).length > 3" class="pill pill-neutral">
                          +{{ (k.scopes || []).length - 3 }}
                        </span>
                      </template>
                    </div>
                  </td>

                  <td class="cell-expiry">
                    <div class="expiry-date">{{ formatDate(k.expires_at) }}</div>
                    <span class="pill expiry-pill" :class="expiryMeta(k.expires_at).cls">
                      {{ expiryMeta(k.expires_at).text }}
                    </span>
                  </td>

                  <td class="col-actions">
                    <button class="btn-danger-ghost" :disabled="busy" @click="revokeKey(k.id)">
                      {{ t('developer.revoke') }}
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Tab 2: Quick Start -->
        <div v-show="activeTab === 'quickstart'" class="tab-panel quickstart-panel">
          <div class="qs-toolbar">
            <div class="segmented" role="tablist">
              <button :class="{ 'is-active': qsMode === 'mcp' }" @click="qsMode = 'mcp'">{{ t('developer.quickstart.mcp') }}</button>
              <button :class="{ 'is-active': qsMode === 'curl' }" @click="qsMode = 'curl'">{{ t('developer.quickstart.curl') }}</button>
              <button :class="{ 'is-active': qsMode === 'python' }" @click="qsMode = 'python'">{{ t('developer.quickstart.python') }}</button>
            </div>
            <a class="btn-ghost" href="/openapi/openapi.json" download="chuanyun-openapi.json">
              {{ t('developer.quickstart.downloadSchema') }}
            </a>
          </div>

          <label v-if="qsMode === 'mcp'" class="chip-toggle inline-toggle" :class="{ 'is-checked': qsIncludeDestructive }">
            <input type="checkbox" class="sr-only" v-model="qsIncludeDestructive" />
            <span class="check-box">
              <svg v-if="qsIncludeDestructive" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="3.5 8.5 6.5 11.5 12.5 4.5" />
              </svg>
            </span>
            <span>{{ t('developer.quickstart.includeDestructive') }}</span>
          </label>

          <div class="code-card">
            <div class="code-card-head">
              <span>{{ qsLabel }}</span>
              <button class="copy-btn" @click="copyText(qsSnippet, 'qs-main')">
                {{ copiedId === 'qs-main' ? t('developer.copied') + ' ✓' : t('developer.copy') }}
              </button>
            </div>
            <pre><code>{{ qsSnippet }}</code></pre>
          </div>

          <div class="steps-card">
            <h4>{{ t('developer.quickstart.stepsTitle') }}</h4>
            <ol>
              <li>{{ t('developer.quickstart.step1') }}</li>
              <li>{{ t('developer.quickstart.step2') }}</li>
              <li>{{ t('developer.quickstart.step3') }}</li>
            </ol>
          </div>
        </div>

        <!-- Tab 3: TLS Certificate -->
        <div v-show="activeTab === 'tls'" class="tab-panel tls-panel">
          <div v-if="cert" class="tls-grid">
            <div class="tls-meta-row">
              <span class="pill" :class="cert.ca_pem ? 'pill-blue' : 'pill-neutral'">
                {{ t(cert.ca_pem ? 'developer.tls.ca' : 'developer.tls.custom') }}
              </span>
              <span class="pill" :class="cert.host_matches ? 'pill-green' : 'pill-amber'">
                {{ t(cert.host_matches ? 'developer.tls.matched' : 'developer.tls.unmatched') }}
              </span>
              <button v-if="cert.ca_pem" class="btn-primary btn-sm push-right" @click="downloadCA">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                <span>{{ t('developer.tls.download') }}</span>
              </button>
            </div>

            <div v-if="!cert.host_matches" class="banner banner-warn">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                <line x1="12" y1="9" x2="12" y2="13" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
              <span>{{ t(cert.ca_pem ? 'developer.tls.mismatch' : 'developer.tls.customMismatch', { host: hostname }) }}</span>
            </div>

            <div class="code-card">
              <div class="code-card-head">
                <span>{{ t(cert.ca_pem ? 'developer.tls.fingerprint' : 'developer.tls.leafFingerprint') }}</span>
                <button class="copy-btn" @click="copyText(cert.sha256, 'tls-fp')">
                  {{ copiedId === 'tls-fp' ? t('developer.copied') + ' ✓' : t('developer.copy') }}
                </button>
              </div>
              <pre><code>{{ cert.sha256 }}</code></pre>
            </div>

            <template v-if="cert.ca_pem">
              <p class="tls-note">{{ t('developer.tls.verify') }} {{ t('developer.tls.trust') }}</p>
              <div class="code-card">
                <div class="code-card-head">
                  <span>{{ t('developer.tls.verifyCmd') }}</span>
                  <button class="copy-btn" @click="copyText(verifyCertCmd, 'tls-cmd')">
                    {{ copiedId === 'tls-cmd' ? t('developer.copied') + ' ✓' : t('developer.copy') }}
                  </button>
                </div>
                <pre><code>{{ verifyCertCmd }}</code></pre>
              </div>
            </template>
          </div>
          <div v-else class="empty-state">
            <p>{{ t('developer.error') }}</p>
          </div>
        </div>
      </section>
    </div>

    <!-- Right-side Create Key Drawer -->
    <Teleport to="body">
      <Transition name="drawer-fade">
        <div v-if="drawerOpen" class="drawer-backdrop" @click.self="onBackdropClick">
          <div class="drawer-panel" role="dialog" aria-modal="true" :aria-label="t(secret ? 'developer.drawer.createdTitle' : 'developer.drawer.title')">
            <header class="drawer-head">
              <h3>{{ t(secret ? 'developer.drawer.createdTitle' : 'developer.drawer.title') }}</h3>
              <button v-if="!secret" class="icon-close" :aria-label="t('developer.drawer.cancel')" @click="closeDrawer">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </header>

            <!-- Drawer State B: One-Time Secret Created -->
            <template v-if="secret">
              <div class="drawer-body">
                <div class="banner banner-success">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                    <polyline points="22 4 12 14.01 9 11.01" />
                  </svg>
                  <span>{{ t('developer.drawer.once') }}</span>
                </div>

                <div class="secret-box">
                  <code class="secret-value">{{ secret }}</code>
                  <button class="btn-primary btn-sm" @click="copyText(secret, 'new-secret')">
                    {{ copiedId === 'new-secret' ? t('developer.copied') + ' ✓' : t('developer.drawer.copySecret') }}
                  </button>
                </div>

                <div class="preview-block">
                  <div class="preview-head">
                    <span class="section-label">{{ t('developer.drawer.quickPreview') }}</span>
                    <div class="segmented segmented-sm">
                      <button :class="{ 'is-active': previewMode === 'mcp' }" @click="previewMode = 'mcp'">MCP JSON</button>
                      <button :class="{ 'is-active': previewMode === 'curl' }" @click="previewMode = 'curl'">cURL</button>
                    </div>
                  </div>

                  <label class="chip-toggle inline-toggle" :class="{ 'is-checked': embedSecret }">
                    <input type="checkbox" class="sr-only" v-model="embedSecret" />
                    <span class="check-box">
                      <svg v-if="embedSecret" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                        <polyline points="3.5 8.5 6.5 11.5 12.5 4.5" />
                      </svg>
                    </span>
                    <span>{{ t('developer.drawer.embedSecret') }}</span>
                  </label>
                  <p class="field-hint">{{ t('developer.drawer.embedHint') }}</p>

                  <div class="code-card">
                    <div class="code-card-head">
                      <span>{{ previewMode === 'mcp' ? 'mcpServers.chuanyun' : 'shell' }}</span>
                      <button class="copy-btn" @click="copyText(previewSnippet, 'preview-code')">
                        {{ copiedId === 'preview-code' ? t('developer.copied') + ' ✓' : t('developer.copy') }}
                      </button>
                    </div>
                    <pre><code>{{ previewSnippet }}</code></pre>
                  </div>
                </div>
              </div>

              <footer class="drawer-foot">
                <button class="btn-primary btn-block" @click="dismissSecretAndClose">
                  {{ t('developer.drawer.closeSaved') }}
                </button>
              </footer>
            </template>

            <!-- Drawer State A: Create Form -->
            <form v-else class="drawer-form" @submit.prevent="createKey">
              <div class="drawer-body">
                <!-- 1. Basic Info -->
                <div class="form-section">
                  <div class="section-label">{{ t('developer.drawer.sectionBasic') }}</div>
                  <div class="basic-grid">
                    <div class="field">
                      <label class="field-label" for="dev-key-name">{{ t('developer.drawer.name') }}</label>
                      <input
                        id="dev-key-name"
                        v-model.trim="name"
                        type="text"
                        maxlength="48"
                        class="text-input"
                        :placeholder="t('developer.drawer.namePlaceholder')"
                        required
                      />
                    </div>
                    <div class="field">
                      <label class="field-label">{{ t('developer.drawer.days') }}</label>
                      <div class="day-pills">
                        <button
                          v-for="opt in dayPresets"
                          :key="opt.value"
                          type="button"
                          class="day-pill"
                          :class="{ 'is-active': !customDaysMode && days === opt.value }"
                          @click="selectDayPreset(opt.value)"
                        >
                          {{ opt.label }}
                        </button>
                        <button
                          type="button"
                          class="day-pill"
                          :class="{ 'is-active': customDaysMode }"
                          @click="customDaysMode = true"
                        >
                          {{ t('developer.drawer.customDays') }}
                        </button>
                      </div>
                      <div v-if="customDaysMode" class="custom-days-row">
                        <input
                          v-model.number="days"
                          type="number"
                          min="1"
                          max="3650"
                          class="text-input num-input"
                          required
                        />
                        <span class="field-hint-inline">{{ t('developer.drawer.daysUnit') }} (1–3650)</span>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- 2. Access Tier (3 Main Cards + Collapsible Granular) -->
                <div class="form-section">
                  <div class="section-label">{{ t('developer.drawer.sectionTier') }}</div>
                  <div class="tier-grid">
                    <button
                      v-for="tier in tierCards"
                      :key="tier.id"
                      type="button"
                      class="tier-card"
                      :class="[
                        `tier-${tier.id}`,
                        {
                          'is-selected': activeTier === tier.id,
                          'is-locked': tier.paid && !full
                        }
                      ]"
                      :disabled="tier.paid && !full"
                      @click="selectTier(tier.id)"
                    >
                      <div class="tier-card-top">
                        <span class="tier-icon" v-html="tier.icon" />
                        <span v-if="tier.paid && !full" class="tier-badge badge-locked">{{ t('developer.drawer.locked') }}</span>
                        <span v-else-if="tier.id === 'automation'" class="tier-badge badge-rec">{{ t('developer.drawer.recommended') }}</span>
                        <span v-else-if="tier.id === 'all'" class="tier-badge badge-danger">{{ t('developer.drawer.dangerTag') }}</span>
                        <span v-else class="tier-badge badge-free">{{ t('developer.drawer.freeTag') }}</span>
                      </div>
                      <strong class="tier-title">{{ t(`developer.drawer.tiers.${tier.id}.title`) }}</strong>
                      <p class="tier-desc">{{ t(`developer.drawer.tiers.${tier.id}.desc`) }}</p>
                    </button>
                  </div>

                  <p v-if="!full" class="field-hint">{{ t('developer.hint') }}</p>

                  <!-- Collapsible Custom Granular Permissions -->
                  <div v-if="full" class="custom-perms-box">
                    <button type="button" class="disclosure-btn" @click="customExpanded = !customExpanded">
                      <svg class="disclosure-arrow" :class="{ 'is-open': customExpanded }" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <polyline points="6 4 10 8 6 12" />
                      </svg>
                      <span>{{ t('developer.drawer.customToggle') }}</span>
                      <span class="disclosure-count">{{ t('developer.drawer.customCount', { count: scopes.length, total: ALL_SCOPES.length }) }}</span>
                      <span v-if="activeTier === 'custom'" class="pill pill-blue pill-xs">{{ t('developer.drawer.customBadge') }}</span>
                    </button>

                    <div v-show="customExpanded" class="custom-groups">
                      <div
                        v-for="group in scopeGroups"
                        :key="group.id"
                        class="scope-group"
                        :class="{ 'is-danger': group.danger }"
                      >
                        <div class="scope-group-head">
                          <span class="scope-group-title">{{ t(`developer.drawer.groups.${group.id}`) }}</span>
                          <div class="scope-group-actions">
                            <button type="button" class="link-mini" @click="selectGroup(group)">
                              {{ t('developer.drawer.selectAll') }}
                            </button>
                            <span class="sep">·</span>
                            <button type="button" class="link-mini" @click="clearGroup(group)">
                              {{ t('developer.drawer.clearGroup') }}
                            </button>
                          </div>
                        </div>
                        <div class="scope-chips">
                          <label
                            v-for="scope in group.items"
                            :key="scope"
                            class="chip-toggle"
                            :class="{
                              'is-checked': scopes.includes(scope),
                              'is-danger': group.danger,
                              'is-disabled': ALL_DEVICES_ONLY_SCOPES.includes(scope) && !allDevices
                            }"
                          >
                            <input
                              type="checkbox"
                              class="sr-only"
                              :value="scope"
                              v-model="scopes"
                              :disabled="ALL_DEVICES_ONLY_SCOPES.includes(scope) && !allDevices"
                            />
                            <span class="check-box">
                              <svg v-if="scopes.includes(scope)" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                                <polyline points="3.5 8.5 6.5 11.5 12.5 4.5" />
                              </svg>
                            </span>
                            <span class="chip-text">{{ t(scopeLabelKey[scope]) }}</span>
                          </label>
                        </div>
                        <p v-if="(group.id === 'ops' || group.id === 'usersLeases') && !allDevices" class="field-hint">{{ t('developer.drawer.allDevicesScopeHint') }}</p>
                      </div>
                    </div>
                  </div>

                  <!-- Contextual notices -->
                  <div v-if="noticeMessage" class="banner banner-info">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <circle cx="12" cy="12" r="10" />
                      <line x1="12" y1="16" x2="12" y2="12" />
                      <line x1="12" y1="8" x2="12.01" y2="8" />
                    </svg>
                    <span>{{ noticeMessage }}</span>
                  </div>
                  <div v-if="hasSelectedRisk" class="banner banner-warn">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                      <line x1="12" y1="9" x2="12" y2="13" />
                      <line x1="12" y1="17" x2="12.01" y2="17" />
                    </svg>
                    <span>{{ t('developer.drawer.risk') }}</span>
                  </div>
                  <p v-if="scopes.includes('input.write')" class="field-hint">{{ t('developer.drawer.clipboard') }}</p>
                </div>

                <!-- 3. Device Scope -->
                <div class="form-section">
                  <div class="section-label">{{ t('developer.drawer.sectionDevices') }}</div>
                  <div class="range-grid">
                    <button
                      type="button"
                      class="range-card"
                      :class="{ 'is-selected': allDevices }"
                      @click="allDevices = true"
                    >
                      <span class="radio-dot" :class="{ 'is-on': allDevices }" />
                      <div>
                        <strong>{{ t('developer.allDevices') }}</strong>
                        <p>{{ t('developer.drawer.allDesc') }}</p>
                      </div>
                    </button>
                    <button
                      type="button"
                      class="range-card"
                      :class="{ 'is-selected': !allDevices }"
                      @click="allDevices = false"
                    >
                      <span class="radio-dot" :class="{ 'is-on': !allDevices }" />
                      <div>
                        <strong>{{ t('developer.selectedCount', { count: ids.length }) }}</strong>
                        <p>{{ t('developer.drawer.selectedDesc') }}</p>
                      </div>
                    </button>
                  </div>

                  <div v-if="!allDevices" class="device-picker">
                    <div class="device-picker-head">
                      <input
                        v-model.trim="deviceSearch"
                        type="text"
                        class="text-input search-input"
                        :placeholder="t('developer.drawer.deviceSearch')"
                      />
                      <button type="button" class="link-mini" @click="selectVisibleDevices">{{ t('developer.drawer.selectVisible') }}</button>
                      <button type="button" class="link-mini" @click="ids = []">{{ t('developer.drawer.clearGroup') }}</button>
                    </div>
                    <div class="device-list">
                      <label
                        v-for="d in filteredDevices"
                        :key="d.id"
                        class="device-row"
                        :class="{ 'is-checked': ids.includes(d.id) }"
                      >
                        <input type="checkbox" class="sr-only" :value="d.id" v-model="ids" />
                        <span class="check-box">
                          <svg v-if="ids.includes(d.id)" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="3.5 8.5 6.5 11.5 12.5 4.5" />
                          </svg>
                        </span>
                        <span class="online-dot" :class="d._online ? 'is-online' : 'is-offline'" :title="t(d._online ? 'developer.drawer.online' : 'developer.drawer.offline')" />
                        <span class="device-row-name">{{ d.alias || d.display_name || d.id }}</span>
                        <code v-if="(d.alias || d.display_name) && (d.alias || d.display_name) !== d.id" class="device-row-id">{{ d.id }}</code>
                      </label>
                      <div v-if="!allAvailableDevices.length" class="device-empty">{{ t('developer.drawer.empty') }}</div>
                      <div v-else-if="!filteredDevices.length" class="device-empty">{{ t('developer.drawer.noDeviceMatch') }}</div>
                    </div>
                  </div>
                </div>
              </div>

              <footer class="drawer-foot">
                <p v-if="error" class="drawer-error" role="alert">{{ error }}</p>
                <div class="drawer-foot-btns">
                  <button type="button" class="btn-ghost" :disabled="busy" @click="closeDrawer">{{ t('developer.drawer.cancel') }}</button>
                  <button type="submit" class="btn-primary" :disabled="busy || !canSubmit">{{ submitLabel }}</button>
                </div>
              </footer>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>
  </main>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { authHeaders } from '@/utils/api'
import { useDeviceStore } from '@/stores/devices'

const { t } = useI18n()
const store = useDeviceStore()

const CONTROL_SCOPES = ['screen.read', 'input.write', 'app.start', 'device.screen']
const OPS_SCOPES = ['device.inspect', 'device.write', 'tag.bind', 'tag.manage', 'settings.read', 'settings.write', 'share.read', 'share.manage']
const USER_LEASE_SCOPES = ['user.read', 'user.manage', 'lease.read', 'lease.manage']
const DANGER_SCOPES = ['device.disconnect', 'device.reboot', 'device.delete', 'shell.execute']
const ALL_DEVICES_ONLY_SCOPES = ['tag.manage', ...USER_LEASE_SCOPES]
const ALL_SCOPES = [...CONTROL_SCOPES, ...OPS_SCOPES, ...USER_LEASE_SCOPES, ...DANGER_SCOPES]
const AUTOMATION_SCOPES = ['screen.read', 'input.write', 'app.start', 'device.screen', 'device.inspect']

const scopeLabelKey = {
  'screen.read': 'developer.screen',
  'input.write': 'developer.input',
  'app.start': 'developer.app',
  'device.screen': 'developer.power',
  'device.inspect': 'developer.inspect',
  'device.write': 'developer.alias',
  'tag.bind': 'developer.bind',
  'tag.manage': 'developer.manage',
  'settings.read': 'developer.settingsRead',
  'settings.write': 'developer.settingsWrite',
  'share.read': 'developer.shareRead',
  'share.manage': 'developer.shareManage',
  'user.read': 'developer.userRead',
  'user.manage': 'developer.userManage',
  'lease.read': 'developer.leaseRead',
  'lease.manage': 'developer.leaseManage',
  'device.disconnect': 'developer.disconnect',
  'device.reboot': 'developer.reboot',
  'device.delete': 'developer.remove',
  'shell.execute': 'developer.shellExecute'
}

const scopeGroups = [
  { id: 'control', items: CONTROL_SCOPES, danger: false },
  { id: 'ops', items: OPS_SCOPES, danger: false },
  { id: 'usersLeases', items: USER_LEASE_SCOPES, danger: false },
  { id: 'danger', items: DANGER_SCOPES, danger: true }
]

const tierCards = [
  {
    id: 'readonly',
    paid: false,
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>'
  },
  {
    id: 'automation',
    paid: true,
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="10" rx="2"/><circle cx="12" cy="5" r="2"/><path d="M12 7v4"/><line x1="8" y1="16" x2="8.01" y2="16"/><line x1="16" y1="16" x2="16.01" y2="16"/></svg>'
  },
  {
    id: 'all',
    paid: true,
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>'
  }
]

const origin = window.location.origin
const hostname = window.location.hostname.replace(/^\[|\]$/g, '')

const activeTab = ref('keys')
const qsMode = ref('mcp')
const qsIncludeDestructive = ref(false)
const previewMode = ref('mcp')
const embedSecret = ref(false)

const loaded = ref(false)
const enabled = ref(false)
const full = ref(false)
const busy = ref(false)
const keys = ref([])
const cert = ref(null)
const error = ref('')

// Drawer state
const drawerOpen = ref(false)
const name = ref('')
const days = ref(90)
const customDaysMode = ref(false)
const scopes = ref([])
const allDevices = ref(true)
const ids = ref([])
const deviceSearch = ref('')
const customExpanded = ref(false)
const secret = ref('')
const noticeMessage = ref('')
const copiedId = ref('')
let copyTimer = null

const dayPresets = computed(() => [
  { value: 7, label: t('developer.drawer.daysCount', { days: 7 }) },
  { value: 30, label: t('developer.drawer.daysCount', { days: 30 }) },
  { value: 90, label: t('developer.drawer.daysCount', { days: 90 }) },
  { value: 365, label: t('developer.drawer.daysYear') }
])

const allAvailableDevices = computed(() => {
  const online = (store.devices || []).map(d => ({ ...d, _online: true }))
  const offline = (store.offlineDevices || []).map(d => ({ ...d, _online: d.status === 'online' }))
  return [...online, ...offline]
})

const deviceMap = computed(() => {
  const map = new Map()
  for (const d of allAvailableDevices.value) {
    map.set(d.id, d.alias || d.display_name || d.id)
  }
  return map
})

const filteredDevices = computed(() => {
  const q = deviceSearch.value.toLowerCase()
  if (!q) return allAvailableDevices.value
  return allAvailableDevices.value.filter(d => {
    const label = (d.alias || d.display_name || '').toLowerCase()
    return label.includes(q) || (d.id || '').toLowerCase().includes(q)
  })
})

function sameScopeSet(a, b) {
  if (a.length !== b.length) return false
  const set = new Set(a)
  return b.every(s => set.has(s))
}

const activeTier = computed(() => {
  if (scopes.value.length === 0) return 'readonly'
  if (sameScopeSet(scopes.value, AUTOMATION_SCOPES)) return 'automation'
  if (sameScopeSet(scopes.value, ALL_SCOPES)) return 'all'
  return 'custom'
})

const hasSelectedRisk = computed(() => scopes.value.some(s => DANGER_SCOPES.includes(s)))
const validDays = computed(() => Number.isFinite(days.value) && days.value >= 1 && days.value <= 3650)
const canSubmit = computed(() => name.value.trim().length > 0 && validDays.value && (allDevices.value || ids.value.length > 0))

const submitLabel = computed(() => {
  if (activeTier.value === 'readonly') return t('developer.drawer.createReadonly')
  if (activeTier.value === 'all') return t('developer.drawer.createAll')
  return t('developer.drawer.createScoped')
})

watch(allDevices, (isAll) => {
  if (!isAll && scopes.value.some(s => ALL_DEVICES_ONLY_SCOPES.includes(s))) {
    scopes.value = scopes.value.filter(s => !ALL_DEVICES_ONLY_SCOPES.includes(s))
    noticeMessage.value = t('developer.drawer.allDevicesAutoDropped')
  }
})

function selectDayPreset(val) {
  customDaysMode.value = false
  days.value = val
}

function selectTier(tierId) {
  noticeMessage.value = ''
  if (tierId === 'readonly') {
    scopes.value = []
    return
  }
  if (!full.value) return
  if (tierId === 'automation') {
    scopes.value = [...AUTOMATION_SCOPES]
    return
  }
  if (tierId === 'all') {
    if (!allDevices.value) {
      allDevices.value = true
      noticeMessage.value = t('developer.drawer.allAutoSwitched')
    }
    scopes.value = [...ALL_SCOPES]
  }
}

function selectGroup(group) {
  const next = new Set(scopes.value)
  for (const s of group.items) {
    if (ALL_DEVICES_ONLY_SCOPES.includes(s) && !allDevices.value) continue
    next.add(s)
  }
  scopes.value = ALL_SCOPES.filter(s => next.has(s))
}

function clearGroup(group) {
  const drop = new Set(group.items)
  scopes.value = scopes.value.filter(s => !drop.has(s))
}

function selectVisibleDevices() {
  const next = new Set(ids.value)
  for (const d of filteredDevices.value) next.add(d.id)
  ids.value = [...next]
}

function buildMcpSnippet(apiKey, includeDestructive) {
  const env = {
    CY_URL: origin,
    CY_KEY: apiKey
  }
  if (cert.value?.ca_pem) {
    env.CY_CA_CERT = '/path/to/chuanyun-ca.crt'
  }
  if (includeDestructive) {
    env.CY_MCP_DESTRUCTIVE = '1'
  }
  return JSON.stringify({
    mcpServers: {
      chuanyun: {
        command: '/opt/chuanyun/chuanyun-mcp',
        args: ['stdio'],
        env
      }
    }
  }, null, 2)
}

function buildCurlSnippet(apiKey) {
  const lines = [
    `export CY_URL="${origin}"`,
    `export CY_KEY="${apiKey}"`
  ]
  if (cert.value?.ca_pem) {
    lines.push('export CY_CA_CERT="$PWD/chuanyun-ca.crt"')
    lines.push('curl --cacert "$CY_CA_CERT" -H "Authorization: Bearer $CY_KEY" "$CY_URL/openapi/v1/devices?online=true"')
  } else {
    lines.push('curl -H "Authorization: Bearer $CY_KEY" "$CY_URL/openapi/v1/devices?online=true"')
  }
  return lines.join('\n')
}

function buildPythonSnippet() {
  const verifyExpr = cert.value?.ca_pem ? 'verify=os.environ["CY_CA_CERT"]' : 'verify=True'
  return [
    'import os',
    'import requests',
    '',
    'response = requests.get(',
    `    "${origin}/openapi/v1/devices",`,
    '    headers={"Authorization": "Bearer " + os.environ["CY_KEY"]},',
    '    params={"online": "true"},',
    `    ${verifyExpr},`,
    '    timeout=10,',
    ')',
    'response.raise_for_status()',
    'for d in response.json()["data"]["devices"]:',
    '    print(d["id"], d["alias"])'
  ].join('\n')
}

const qsLabel = computed(() => {
  if (qsMode.value === 'mcp') return t('developer.quickstart.mcpLabel')
  if (qsMode.value === 'curl') return t('developer.quickstart.curlLabel')
  return t('developer.quickstart.pythonLabel')
})

const qsSnippet = computed(() => {
  if (qsMode.value === 'mcp') return buildMcpSnippet('<YOUR_API_KEY>', qsIncludeDestructive.value)
  if (qsMode.value === 'curl') return buildCurlSnippet('<YOUR_API_KEY>')
  return buildPythonSnippet()
})

const previewSnippet = computed(() => {
  const keyVal = embedSecret.value ? secret.value : '<YOUR_API_KEY>'
  if (previewMode.value === 'mcp') return buildMcpSnippet(keyVal, hasSelectedRisk.value)
  return buildCurlSnippet(keyVal)
})

const verifyCertCmd = 'openssl x509 -in chuanyun-ca.crt -noout -fingerprint -sha256'

function isFullAccessKey(keyScopes) {
  return sameScopeSet(keyScopes || [], ALL_SCOPES)
}

function scopePillClass(scope) {
  if (DANGER_SCOPES.includes(scope)) return 'pill-amber'
  if (CONTROL_SCOPES.includes(scope)) return 'pill-blue'
  return 'pill-purple'
}

function permissionTooltip(keyScopes) {
  if (!keyScopes || !keyScopes.length) return t('developer.readOnly')
  return keyScopes.map(s => t(scopeLabelKey[s] || s)).join(' · ')
}

function deviceListTooltip(deviceIds) {
  return (deviceIds || []).map(id => {
    const label = deviceMap.value.get(id)
    return label && label !== id ? `${label} (${id})` : id
  }).join('\n')
}

function devicePreview(deviceIds) {
  const list = deviceIds || []
  const first = deviceMap.value.get(list[0]) || list[0]
  return list.length > 1 ? `${first} +${list.length - 1}` : first
}

function formatDate(iso) {
  if (!iso) return '-'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString()
}

function expiryMeta(iso) {
  const ms = new Date(iso).getTime() - Date.now()
  if (Number.isNaN(ms) || ms <= 0) {
    return { text: t('developer.expired'), cls: 'pill-red' }
  }
  const daysLeft = Math.floor(ms / 86400000)
  if (daysLeft === 0) {
    return { text: t('developer.expiresToday'), cls: 'pill-amber' }
  }
  return {
    text: t('developer.daysLeft', { days: daysLeft }),
    cls: daysLeft <= 7 ? 'pill-amber' : 'pill-neutral'
  }
}

async function copyText(text, id) {
  let ok = false
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text)
      ok = true
    } catch {
      ok = false
    }
  }
  if (!ok) {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    try {
      ok = document.execCommand('copy')
    } finally {
      document.body.removeChild(ta)
    }
  }
  if (ok) {
    copiedId.value = id
    clearTimeout(copyTimer)
    copyTimer = setTimeout(() => {
      if (copiedId.value === id) copiedId.value = ''
    }, 2000)
  }
}

function downloadCA() {
  const href = URL.createObjectURL(new Blob([cert.value.ca_pem], { type: 'application/x-pem-file' }))
  const link = document.createElement('a')
  link.href = href
  link.download = 'chuanyun-ca.crt'
  link.click()
  setTimeout(() => URL.revokeObjectURL(href), 1000)
}

function resetForm() {
  name.value = ''
  days.value = 90
  customDaysMode.value = false
  scopes.value = []
  allDevices.value = true
  ids.value = []
  deviceSearch.value = ''
  customExpanded.value = false
  noticeMessage.value = ''
  embedSecret.value = false
  previewMode.value = 'mcp'
}

function openDrawer() {
  error.value = ''
  secret.value = ''
  resetForm()
  drawerOpen.value = true
  store.fetchDevices()
}

function closeDrawer() {
  if (secret.value) return
  drawerOpen.value = false
  error.value = ''
}

function dismissSecretAndClose() {
  secret.value = ''
  embedSecret.value = false
  drawerOpen.value = false
  resetForm()
}

function onBackdropClick() {
  if (!secret.value) closeDrawer()
}

function onKeydown(e) {
  if (e.key === 'Escape' && drawerOpen.value && !secret.value) {
    closeDrawer()
  }
}

async function request(change) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    const res = await fetch('/api/admin/openapi', {
      method: change ? 'POST' : 'GET',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: change ? JSON.stringify(change) : undefined,
      cache: 'no-store'
    })
    if (!res.ok) {
      const details = await res.json().catch(() => ({}))
      error.value = details.error === 'LICENSE_FEATURE_REQUIRED' ? t('developer.hint') : t('developer.error') + ' HTTP ' + res.status
      if (details.error === 'LICENSE_FEATURE_REQUIRED') {
        full.value = false
        scopes.value = []
      }
      return
    }
    const data = await res.json()
    cert.value = data.tls || null
    full.value = data.level === 'full'
    if (!full.value) {
      scopes.value = []
    }
    enabled.value = data.enabled
    keys.value = data.keys || []
    loaded.value = true
    if (data.secret) {
      secret.value = data.secret
      embedSecret.value = false
      previewMode.value = 'mcp'
      activeTab.value = 'keys'
    }
  } catch (e) {
    error.value = t('developer.error') + ' ' + e.message
  } finally {
    busy.value = false
  }
}

function togglePlatform() {
  if (!enabled.value || window.confirm(t('developer.disableAsk'))) {
    request({ action: enabled.value ? 'disable' : 'enable' })
  }
}

function onToggleSwitch(e) {
  e.target.checked = enabled.value
  togglePlatform()
}

function createKey() {
  if (!canSubmit.value) return
  const payloadScopes = full.value ? [...scopes.value] : []
  const payloadDevices = allDevices.value ? [] : [...ids.value]
  request({
    action: 'create',
    scopes: payloadScopes,
    name: name.value.trim(),
    all_devices: allDevices.value,
    device_ids: payloadDevices,
    expires_at: new Date(Date.now() + days.value * 86400000).toISOString()
  })
}

function revokeKey(id) {
  if (window.confirm(t('developer.ask'))) {
    request({ action: 'revoke', id })
  }
}

onMounted(() => {
  request()
  store.fetchDevices()
  window.addEventListener('keydown', onKeydown)
})

onUnmounted(() => {
  clearTimeout(copyTimer)
  window.removeEventListener('keydown', onKeydown)
})
</script>

<style scoped>
.dev-page {
  height: 100%;
  overflow-y: auto;
  padding: 20px 24px 36px;
  box-sizing: border-box;
  background: #0d1117;
  color: #e6edf3;
}

.dev-shell {
  max-width: 1120px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.dev-card {
  background: #161b22;
  border: 1px solid #30363d;
  border-radius: 16px;
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.28);
}

/* Header Card */
.dev-header-card {
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.dev-header-main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
}

.dev-header-info {
  min-width: 240px;
  flex: 1;
}

.dev-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.dev-title-row h2 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: #e6edf3;
}

.dev-subtitle {
  margin: 6px 0 0;
  font-size: 13px;
  color: #8b949e;
  line-height: 1.5;
}

.dev-subtitle-hint {
  margin-left: 6px;
  color: #6e7681;
}

.dev-header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

/* Pills & Status */
.status-pill,
.license-pill,
.pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 500;
  line-height: 1.4;
  white-space: nowrap;
}

.pill-xs {
  padding: 1px 7px;
  font-size: 11px;
}

.status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
}

.status-pill.is-on {
  color: #3fb950;
  background: rgba(63, 185, 80, 0.14);
  border: 1px solid rgba(63, 185, 80, 0.35);
}

.status-pill.is-off {
  color: #8b949e;
  background: rgba(139, 148, 158, 0.12);
  border: 1px solid rgba(139, 148, 158, 0.3);
}

.license-pill.is-full {
  color: #58a6ff;
  background: rgba(56, 139, 253, 0.14);
  border: 1px solid rgba(56, 139, 253, 0.35);
}

.license-pill.is-free {
  color: #d29922;
  background: rgba(210, 153, 34, 0.12);
  border: 1px solid rgba(210, 153, 34, 0.32);
}

.pill-neutral {
  color: #c9d1d9;
  background: rgba(139, 148, 158, 0.14);
  border: 1px solid rgba(139, 148, 158, 0.25);
}

.pill-green {
  color: #3fb950;
  background: rgba(63, 185, 80, 0.12);
  border: 1px solid rgba(63, 185, 80, 0.3);
}

.pill-blue {
  color: #79c0ff;
  background: rgba(56, 139, 253, 0.14);
  border: 1px solid rgba(56, 139, 253, 0.32);
}

.pill-purple {
  color: #d2a8ff;
  background: rgba(163, 113, 247, 0.14);
  border: 1px solid rgba(163, 113, 247, 0.32);
}

.pill-amber {
  color: #e3b341;
  background: rgba(210, 153, 34, 0.14);
  border: 1px solid rgba(210, 153, 34, 0.34);
}

.pill-red {
  color: #ff7b72;
  background: rgba(248, 81, 73, 0.14);
  border: 1px solid rgba(248, 81, 73, 0.34);
}

/* Switch */
.switch-control {
  display: inline-flex;
  align-items: center;
  cursor: pointer;
}

.switch-control.is-busy {
  opacity: 0.5;
  cursor: not-allowed;
}

.switch-track {
  position: relative;
  width: 44px;
  height: 24px;
  border-radius: 999px;
  background: #21262d;
  border: 1px solid #30363d;
  transition: background 0.2s ease, border-color 0.2s ease;
}

.switch-track.is-on {
  background: #238636;
  border-color: #2ea043;
}

.switch-thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #f0f6fc;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.4);
  transition: transform 0.2s ease;
}

.switch-track.is-on .switch-thumb {
  transform: translateX(20px);
}

/* Buttons */
.btn-primary,
.btn-ghost,
.btn-danger-ghost {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 500;
  text-decoration: none;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
  white-space: nowrap;
}

.btn-primary svg,
.btn-ghost svg {
  width: 15px;
  height: 15px;
  flex-shrink: 0;
}

.btn-primary {
  background: #1f6feb;
  border: 1px solid rgba(240, 246, 252, 0.12);
  color: #ffffff;
}

.btn-primary:hover:not(:disabled) {
  background: #388bfd;
}

.btn-primary:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.btn-sm {
  padding: 6px 12px;
  font-size: 12.5px;
}

.btn-block {
  width: 100%;
  padding: 10px 16px;
}

.btn-ghost {
  background: #21262d;
  border: 1px solid #30363d;
  color: #c9d1d9;
}

.btn-ghost:hover:not(:disabled) {
  background: #30363d;
  border-color: #484f58;
  color: #f0f6fc;
}

.btn-ghost:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.btn-danger-ghost {
  background: transparent;
  border: 1px solid rgba(248, 81, 73, 0.3);
  color: #ff7b72;
  padding: 5px 11px;
  font-size: 12.5px;
}

.btn-danger-ghost:hover:not(:disabled) {
  background: rgba(248, 81, 73, 0.14);
  border-color: rgba(248, 81, 73, 0.6);
}

.btn-danger-ghost:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.push-right {
  margin-left: auto;
}

/* Banners */
.banner {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 10px;
  font-size: 13px;
  line-height: 1.5;
}

.banner svg {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  margin-top: 2px;
}

.banner-error {
  color: #ffa198;
  background: rgba(248, 81, 73, 0.1);
  border: 1px solid rgba(248, 81, 73, 0.32);
}

.banner-warn {
  color: #e3b341;
  background: rgba(210, 153, 34, 0.1);
  border: 1px solid rgba(210, 153, 34, 0.3);
}

.banner-info {
  color: #79c0ff;
  background: rgba(56, 139, 253, 0.1);
  border: 1px solid rgba(56, 139, 253, 0.28);
}

.banner-success {
  color: #56d364;
  background: rgba(63, 185, 80, 0.1);
  border: 1px solid rgba(63, 185, 80, 0.3);
}

.banner-action {
  margin-left: auto;
  background: transparent;
  border: 1px solid rgba(210, 153, 34, 0.45);
  color: #e3b341;
  padding: 2px 10px;
  border-radius: 6px;
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
}

.banner-action:hover {
  background: rgba(210, 153, 34, 0.18);
}

/* Main Tabbed Card */
.dev-main-card {
  overflow: hidden;
}

.tab-bar {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 20px;
  border-bottom: 1px solid #30363d;
  overflow-x: auto;
}

.tab-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 14px 12px;
  background: transparent;
  border: none;
  color: #8b949e;
  font-size: 13.5px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: color 0.15s ease;
}

.tab-btn:hover {
  color: #e6edf3;
}

.tab-btn.is-active {
  color: #f0f6fc;
}

.tab-btn.is-active::after {
  content: '';
  position: absolute;
  left: 8px;
  right: 8px;
  bottom: 0;
  height: 2px;
  border-radius: 2px 2px 0 0;
  background: #388bfd;
}

.tab-count {
  font-size: 11.5px;
  padding: 1px 7px;
  border-radius: 999px;
  color: #8b949e;
  background: rgba(139, 148, 158, 0.15);
}

.tab-btn.is-active .tab-count {
  color: #79c0ff;
  background: rgba(56, 139, 253, 0.16);
}

.tab-warn-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #d29922;
}

.tab-panel {
  padding: 20px 24px 24px;
}

/* Empty State */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 56px 20px;
  gap: 12px;
}

.empty-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #8b949e;
  background: #0d1117;
  border: 1px solid #30363d;
}

.empty-icon svg {
  width: 24px;
  height: 24px;
}

.empty-state h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: #e6edf3;
}

.empty-state p {
  margin: 0 0 6px;
  font-size: 13px;
  color: #8b949e;
  max-width: 420px;
}

/* Table (matching AuditLogPage.vue premium-table) */
.table-wrapper {
  overflow-x: auto;
  margin: -4px -4px 0;
}

.premium-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  min-width: 680px;
}

.premium-table th {
  color: #8b949e;
  font-weight: 600;
  font-size: 12.5px;
  padding: 10px 12px;
  border-bottom: 1px solid #30363d;
}

.premium-table td {
  padding: 14px 12px;
  border-bottom: 1px solid #21262d;
  font-size: 13px;
  vertical-align: middle;
}

.premium-table tbody tr:last-child td {
  border-bottom: none;
}

.premium-table tbody tr:hover {
  background: rgba(255, 255, 255, 0.02);
}

.col-actions {
  text-align: right;
  width: 96px;
}

.key-name {
  font-weight: 600;
  color: #e6edf3;
  margin-bottom: 4px;
}

.key-id-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.key-id {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11.5px;
  color: #8b949e;
  background: #0d1117;
  border: 1px solid #21262d;
  padding: 1px 6px;
  border-radius: 5px;
}

.copy-mini {
  background: transparent;
  border: none;
  color: #58a6ff;
  font-size: 11.5px;
  padding: 1px 4px;
  cursor: pointer;
}

.copy-mini:hover {
  text-decoration: underline;
}

.scope-devices {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.scope-preview {
  font-size: 12px;
  color: #8b949e;
}

.perm-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.expiry-date {
  font-size: 12.5px;
  color: #c9d1d9;
  margin-bottom: 4px;
}

.expiry-pill {
  padding: 1px 8px;
  font-size: 11.5px;
}

/* Quick Start */
.quickstart-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.qs-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.segmented {
  display: inline-flex;
  padding: 3px;
  background: #0d1117;
  border: 1px solid #30363d;
  border-radius: 9px;
  gap: 2px;
}

.segmented button {
  padding: 6px 14px;
  border-radius: 6px;
  border: none;
  background: transparent;
  color: #8b949e;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;
}

.segmented button:hover {
  color: #e6edf3;
}

.segmented button.is-active {
  background: #21262d;
  color: #f0f6fc;
}

.segmented-sm button {
  padding: 4px 10px;
  font-size: 12px;
}

.code-card {
  background: #0d1117;
  border: 1px solid #30363d;
  border-radius: 10px;
  overflow: hidden;
}

.code-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 14px;
  background: rgba(255, 255, 255, 0.02);
  border-bottom: 1px solid #21262d;
  font-size: 12px;
  color: #8b949e;
}

.copy-btn {
  background: #21262d;
  border: 1px solid #30363d;
  color: #c9d1d9;
  padding: 3px 10px;
  border-radius: 6px;
  font-size: 11.5px;
  cursor: pointer;
}

.copy-btn:hover {
  background: #30363d;
  color: #f0f6fc;
}

.code-card pre {
  margin: 0;
  padding: 14px;
  overflow-x: auto;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12.5px;
  line-height: 1.6;
  color: #e6edf3;
}

.steps-card {
  background: #0d1117;
  border: 1px solid #21262d;
  border-radius: 10px;
  padding: 14px 18px;
}

.steps-card h4 {
  margin: 0 0 8px;
  font-size: 13px;
  color: #e6edf3;
}

.steps-card ol {
  margin: 0;
  padding-left: 18px;
  color: #8b949e;
  font-size: 12.5px;
  line-height: 1.8;
}

/* TLS */
.tls-grid {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.tls-meta-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.tls-note {
  margin: 0;
  font-size: 13px;
  color: #8b949e;
  line-height: 1.6;
}

/* Drawer */
.drawer-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1000;
  background: rgba(1, 4, 9, 0.72);
  backdrop-filter: blur(4px);
  display: flex;
  justify-content: flex-end;
}

.drawer-panel {
  width: min(640px, 100vw);
  height: 100%;
  background: #161b22;
  border-left: 1px solid #30363d;
  display: flex;
  flex-direction: column;
  box-shadow: -12px 0 40px rgba(0, 0, 0, 0.5);
  color: #e6edf3;
}

.drawer-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18px 24px;
  border-bottom: 1px solid #30363d;
  flex-shrink: 0;
}

.drawer-head h3 {
  margin: 0;
  font-size: 17px;
  font-weight: 600;
}

.icon-close {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: transparent;
  border: 1px solid transparent;
  color: #8b949e;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.icon-close:hover {
  background: #21262d;
  border-color: #30363d;
  color: #f0f6fc;
}

.icon-close svg {
  width: 18px;
  height: 18px;
}

.drawer-form {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
}

.drawer-body {
  flex: 1;
  overflow-y: auto;
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.drawer-foot {
  padding: 14px 24px;
  border-top: 1px solid #30363d;
  background: #161b22;
  display: flex;
  flex-direction: column;
  gap: 10px;
  flex-shrink: 0;
}

.drawer-foot-btns {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.drawer-error {
  margin: 0;
  font-size: 12.5px;
  color: #ff7b72;
}

/* Form sections */
.form-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.section-label {
  font-size: 12.5px;
  font-weight: 600;
  color: #c9d1d9;
  letter-spacing: 0.01em;
}

.basic-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.field-label {
  font-size: 12.5px;
  color: #8b949e;
}

.text-input {
  width: 100%;
  box-sizing: border-box;
  padding: 9px 12px;
  background: #0d1117;
  border: 1px solid #30363d;
  border-radius: 8px;
  color: #e6edf3;
  font-size: 13px;
  outline: none;
  transition: border-color 0.15s ease;
}

.text-input:focus {
  border-color: #388bfd;
}

.text-input::placeholder {
  color: #484f58;
}

.day-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.day-pill {
  padding: 6px 10px;
  border-radius: 7px;
  background: #0d1117;
  border: 1px solid #30363d;
  color: #8b949e;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.day-pill:hover {
  color: #e6edf3;
  border-color: #484f58;
}

.day-pill.is-active {
  background: rgba(56, 139, 253, 0.16);
  border-color: #388bfd;
  color: #f0f6fc;
}

.custom-days-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 2px;
}

.num-input {
  width: 100px;
}

.field-hint {
  margin: 0;
  font-size: 12px;
  color: #8b949e;
  line-height: 1.5;
}

.field-hint-inline {
  font-size: 12px;
  color: #8b949e;
}

/* Tier Cards */
.tier-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.tier-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  text-align: left;
  gap: 6px;
  padding: 14px;
  border-radius: 12px;
  background: #0d1117;
  border: 1px solid #30363d;
  color: #e6edf3;
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease, transform 0.12s ease;
}

.tier-card:hover:not(:disabled) {
  border-color: #484f58;
}

.tier-card.is-selected {
  background: rgba(56, 139, 253, 0.1);
  border-color: #388bfd;
}

.tier-card.tier-readonly.is-selected {
  background: rgba(63, 185, 80, 0.08);
  border-color: #3fb950;
}

.tier-card.tier-all.is-selected {
  background: rgba(210, 153, 34, 0.08);
  border-color: #d29922;
}

.tier-card.is-locked {
  opacity: 0.52;
  cursor: not-allowed;
}

.tier-card-top {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 2px;
}

.tier-icon {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: #161b22;
  border: 1px solid #30363d;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: #8b949e;
}

.tier-icon :deep(svg) {
  width: 15px;
  height: 15px;
}

.tier-readonly.is-selected .tier-icon {
  color: #3fb950;
  border-color: rgba(63, 185, 80, 0.45);
}

.tier-automation.is-selected .tier-icon {
  color: #58a6ff;
  border-color: rgba(56, 139, 253, 0.5);
}

.tier-all.is-selected .tier-icon {
  color: #e3b341;
  border-color: rgba(210, 153, 34, 0.5);
}

.tier-badge {
  font-size: 10.5px;
  padding: 2px 6px;
  border-radius: 999px;
  font-weight: 500;
  white-space: nowrap;
}

.badge-free {
  color: #3fb950;
  background: rgba(63, 185, 80, 0.14);
}

.badge-rec {
  color: #79c0ff;
  background: rgba(56, 139, 253, 0.18);
}

.badge-danger {
  color: #e3b341;
  background: rgba(210, 153, 34, 0.16);
}

.badge-locked {
  color: #8b949e;
  background: rgba(139, 148, 158, 0.16);
}

.tier-title {
  font-size: 13.5px;
  font-weight: 600;
  color: #f0f6fc;
}

.tier-desc {
  margin: 0;
  font-size: 12px;
  line-height: 1.45;
  color: #8b949e;
}

/* Custom Permissions Disclosure */
.custom-perms-box {
  background: #0d1117;
  border: 1px solid #30363d;
  border-radius: 10px;
  overflow: hidden;
}

.disclosure-btn {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  background: transparent;
  border: none;
  color: #c9d1d9;
  font-size: 12.5px;
  cursor: pointer;
  text-align: left;
}

.disclosure-btn:hover {
  background: rgba(255, 255, 255, 0.02);
}

.disclosure-arrow {
  width: 14px;
  height: 14px;
  color: #8b949e;
  transition: transform 0.15s ease;
}

.disclosure-arrow.is-open {
  transform: rotate(90deg);
}

.disclosure-count {
  margin-left: auto;
  color: #8b949e;
  font-size: 12px;
}

.custom-groups {
  border-top: 1px solid #21262d;
  padding: 12px 14px 14px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.scope-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.scope-group.is-danger {
  padding: 10px 12px;
  border-radius: 8px;
  background: rgba(248, 81, 73, 0.04);
  border: 1px solid rgba(248, 81, 73, 0.22);
}

.scope-group-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.scope-group-title {
  font-size: 12px;
  font-weight: 600;
  color: #8b949e;
}

.scope-group.is-danger .scope-group-title {
  color: #ffa198;
}

.scope-group-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.link-mini {
  background: transparent;
  border: none;
  color: #58a6ff;
  font-size: 12px;
  padding: 0;
  cursor: pointer;
  white-space: nowrap;
}

.link-mini:hover {
  text-decoration: underline;
}

.sep {
  color: #484f58;
  font-size: 12px;
}

.scope-chips {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

/* Custom Checkbox Chips */
.chip-toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 8px;
  background: #161b22;
  border: 1px solid #30363d;
  color: #9da7b3;
  font-size: 12.5px;
  cursor: pointer;
  user-select: none;
  transition: all 0.14s ease;
}

.chip-toggle:hover:not(.is-disabled) {
  border-color: #484f58;
  color: #e6edf3;
}

.chip-toggle.is-checked {
  background: rgba(56, 139, 253, 0.14);
  border-color: #388bfd;
  color: #f0f6fc;
}

.chip-toggle.is-danger.is-checked {
  background: rgba(248, 81, 73, 0.12);
  border-color: #f85149;
  color: #ffa198;
}

.chip-toggle.is-disabled {
  opacity: 0.42;
  cursor: not-allowed;
}

.inline-toggle {
  display: inline-flex;
  align-self: flex-start;
  background: #0d1117;
}

.check-box {
  width: 16px;
  height: 16px;
  border-radius: 4px;
  border: 1px solid #484f58;
  background: #0d1117;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: #ffffff;
  transition: background 0.14s ease, border-color 0.14s ease;
}

.check-box svg {
  width: 11px;
  height: 11px;
}

.chip-toggle.is-checked .check-box,
.device-row.is-checked .check-box {
  background: #1f6feb;
  border-color: #388bfd;
}

.chip-toggle.is-danger.is-checked .check-box {
  background: #da3633;
  border-color: #f85149;
}

.chip-text {
  line-height: 1.35;
  overflow-wrap: anywhere;
}

/* Range Cards */
.range-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.range-card {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 10px;
  background: #0d1117;
  border: 1px solid #30363d;
  color: #e6edf3;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease;
}

.range-card:hover {
  border-color: #484f58;
}

.range-card.is-selected {
  background: rgba(56, 139, 253, 0.1);
  border-color: #388bfd;
}

.range-card strong {
  display: block;
  font-size: 13px;
  margin-bottom: 3px;
}

.range-card p {
  margin: 0;
  font-size: 12px;
  color: #8b949e;
  line-height: 1.45;
}

.radio-dot {
  width: 16px;
  height: 16px;
  margin-top: 2px;
  border-radius: 50%;
  border: 2px solid #484f58;
  flex-shrink: 0;
  position: relative;
}

.radio-dot.is-on {
  border-color: #388bfd;
}

.radio-dot.is-on::after {
  content: '';
  position: absolute;
  inset: 3px;
  border-radius: 50%;
  background: #388bfd;
}

/* Device Picker */
.device-picker {
  background: #0d1117;
  border: 1px solid #30363d;
  border-radius: 10px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.device-picker-head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.search-input {
  flex: 1;
  padding: 7px 10px;
  font-size: 12.5px;
}

.device-list {
  max-height: 210px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.device-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 7px;
  cursor: pointer;
  font-size: 12.5px;
  color: #c9d1d9;
  border: 1px solid transparent;
  user-select: none;
}

.device-row:hover {
  background: rgba(255, 255, 255, 0.03);
}

.device-row.is-checked {
  background: rgba(56, 139, 253, 0.1);
  border-color: rgba(56, 139, 253, 0.3);
  color: #f0f6fc;
}

.online-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}

.online-dot.is-online {
  background: #3fb950;
}

.online-dot.is-offline {
  background: #484f58;
}

.device-row-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.device-row-id {
  margin-left: auto;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  color: #8b949e;
  white-space: nowrap;
}

.device-empty {
  padding: 18px;
  text-align: center;
  font-size: 12.5px;
  color: #6e7681;
}

/* Secret Success View */
.secret-box {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 10px;
  background: #0d1117;
  border: 1px solid rgba(63, 185, 80, 0.45);
}

.secret-value {
  flex: 1;
  min-width: 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12.5px;
  color: #f0f6fc;
  word-break: break-all;
  user-select: all;
}

.preview-block {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.preview-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

/* Utility */
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

/* Drawer Transition */
.drawer-fade-enter-active,
.drawer-fade-leave-active {
  transition: opacity 0.2s ease;
}

.drawer-fade-enter-active .drawer-panel,
.drawer-fade-leave-active .drawer-panel {
  transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}

.drawer-fade-enter-from,
.drawer-fade-leave-to {
  opacity: 0;
}

.drawer-fade-enter-from .drawer-panel,
.drawer-fade-leave-to .drawer-panel {
  transform: translateX(100%);
}

/* Responsive */
@media (max-width: 720px) {
  .dev-page {
    padding: 14px;
  }

  .basic-grid,
  .tier-grid,
  .range-grid,
  .scope-chips {
    grid-template-columns: 1fr;
  }

  .dev-header-card,
  .tab-panel,
  .drawer-body,
  .drawer-head,
  .drawer-foot {
    padding-left: 16px;
    padding-right: 16px;
  }
}
</style>
