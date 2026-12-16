<template>
  <section
    v-if="!bare"
    class="admin-col"
  >
    <header class="admin-col-head">
      <span>{{ $t('admin.preview') }}</span>
    </header>
    <div class="admin-col-scroll admin-col-pad">
      <div
        class="admin-device-stage"
        :class="{ 'is-framed': size !== 'wide' }"
      >
        <div
          class="admin-device @container"
          :class="`is-${size}`"
        >
          <div class="admin-device-pad">
            <AdminLivePreview
              bare
              :source="source"
              :doc="doc"
              :page-title="pageTitle"
              :content-locale="contentLocale"
            />
          </div>
        </div>
      </div>
    </div>
  </section>
  <div
    v-else
    class="admin-device-stage"
    :class="{ 'is-framed': size !== 'wide' }"
  >
    <div
      class="admin-device @container"
      :class="`is-${size}`"
    >
      <div class="admin-device-pad">
        <AdminLivePreview
          bare
          :source="source"
          :doc="doc"
          :page-title="pageTitle"
          :content-locale="contentLocale"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  source: string
  doc?: Record<string, unknown>
  pageTitle?: string
  contentLocale?: 'fr' | 'en'
  size: 'wide' | 'tablet' | 'phone'
  bare?: boolean
}>()
</script>

<style scoped>
.admin-device-stage {
  display: flex;
  justify-content: center;
  width: 100%;
  min-width: 0;
}

.admin-device-stage.is-framed {
  padding-block: 0.75rem;
}

.admin-device {
  width: 100%;
  min-width: 0;
  background: var(--admin-bg);
}

.admin-device.is-tablet {
  width: min(100%, 48rem);
}

.admin-device.is-phone {
  width: min(100%, 24.375rem);
}

.admin-device-stage.is-framed .admin-device {
  border: 1px solid var(--admin-line);
  border-radius: 0.75rem;
  box-shadow: 0 10px 28px color-mix(in srgb, #000 10%, transparent);
}

.admin-device-pad {
  padding: 0.75rem 0.75rem 1.5rem;
}
</style>
