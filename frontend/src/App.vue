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
      <h2>Entries</h2>
      <TelemetryFilters />
      <!-- Sticks to the top of the screen, so it is seen from the last row. -->
      <p v-if="deleteError" class="error banner" role="alert">{{ deleteError }}</p>
      <div class="toolbar">
        <p class="count" role="status">{{ countText }}</p>
        <button type="button" :disabled="loading" @click="retry">Reload</button>
      </div>

      <div v-if="loadError">
        <p class="error" role="alert">{{ loadError }}</p>
        <button type="button" @click="retry">Retry</button>
        <span v-if="loading" class="delayed"> Loading…</span>
      </div>
      <template v-else>
        <TelemetryTable />
        <TelemetryPagination />
      </template>
    </section>
  </main>
</template>
