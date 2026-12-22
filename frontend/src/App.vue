<script>
import { mapActions, mapState } from 'pinia'

import TelemetryFilters from './components/TelemetryFilters.vue'
import TelemetryForm from './components/TelemetryForm.vue'
import TelemetryTable from './components/TelemetryTable.vue'
import { useTelemetryStore } from './stores/telemetry.js'

export default {
  components: { TelemetryFilters, TelemetryForm, TelemetryTable },

  computed: {
    ...mapState(useTelemetryStore, ['items', 'total', 'error']),
  },

  created() {
    this.loadEntries()
  },

  methods: {
    ...mapActions(useTelemetryStore, ['loadEntries']),
  },
}
</script>

<template>
  <main>
    <h1>Satellite Telemetry</h1>
    <p v-if="error" class="error" role="alert">{{ error }}</p>

    <section>
      <h2>Add entry</h2>
      <TelemetryForm />
    </section>

    <section>
      <h2>Entries</h2>
      <TelemetryFilters />
      <!-- The API sends one page, so say when entries are not shown. -->
      <p>Showing {{ items.length }} of {{ total }}</p>
      <TelemetryTable />
    </section>
  </main>
</template>
