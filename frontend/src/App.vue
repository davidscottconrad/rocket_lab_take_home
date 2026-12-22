<script>
import { mapActions, mapState } from 'pinia'

import TelemetryFilters from './components/TelemetryFilters.vue'
import TelemetryForm from './components/TelemetryForm.vue'
import TelemetryPagination from './components/TelemetryPagination.vue'
import TelemetryTable from './components/TelemetryTable.vue'
import { PAGE_SIZE, useTelemetryStore } from './stores/telemetry.js'

export default {
  components: { TelemetryFilters, TelemetryForm, TelemetryPagination, TelemetryTable },

  computed: {
    ...mapState(useTelemetryStore, [
      'items',
      'total',
      'shownPage',
      'loading',
      'loadError',
      'deleteError',
    ]),

    countText() {
      // Say nothing when the count isn't known.
      if (this.loadError || (this.loading && this.total === 0)) return ''
      if (this.items.length === 0) return `Showing 0 of ${this.total}`
      const first = (this.shownPage - 1) * PAGE_SIZE + 1
      const last = first + this.items.length - 1
      return `Showing ${first}–${last} of ${this.total}`
    },
  },

  created() {
    this.loadEntries()
  },

  methods: {
    ...mapActions(useTelemetryStore, ['loadEntries', 'retry']),
  },
}
</script>

<template>
  <main>
    <h1>Satellite Telemetry</h1>

    <section>
      <h2>Add entry</h2>
      <TelemetryForm />
    </section>

    <section>
      <div class="section-header">
        <h2>Entries</h2>
        <!-- The arrow is decoration, so the button's name comes from aria-label. -->
        <button
          type="button"
          class="icon-button"
          aria-label="Reload"
          title="Reload"
          :disabled="loading"
          @click="retry"
        >
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M20 12a8 8 0 1 1-2.34-5.66M20 3v5h-5" />
          </svg>
        </button>
      </div>
      <TelemetryFilters />
      <!-- Sticks to the top of the screen, so it is seen from the last row. -->
      <p v-if="deleteError" class="error banner" role="alert">{{ deleteError }}</p>

      <div v-if="loadError">
        <p class="error" role="alert">{{ loadError }}</p>
        <button type="button" @click="retry">Try again</button>
        <span v-if="loading" class="delayed"> Loading…</span>
      </div>
      <TelemetryTable v-else />

      <!-- The count stays in the page during errors, so changes are announced. -->
      <div class="table-footer">
        <p class="count" role="status">{{ countText }}</p>
        <TelemetryPagination v-if="!loadError" />
      </div>
    </section>
  </main>
</template>
