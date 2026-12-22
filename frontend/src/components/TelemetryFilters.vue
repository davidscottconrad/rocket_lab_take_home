<script>
import { mapActions, mapState } from 'pinia'

import { useTelemetryStore } from '../stores/telemetry.js'
import SatelliteSearch from './SatelliteSearch.vue'

export default {
  components: { SatelliteSearch },

  data() {
    // What is typed here reaches the store only on Apply.
    return {
      draft: { satelliteId: '', status: '' },
    }
  },

  computed: {
    ...mapState(useTelemetryStore, ['filters']),
  },

  // The store resets the filters after an add, so the fields must follow.
  watch: {
    filters(filters) {
      this.$refs.search.close()
      this.draft = { ...filters }
    },
  },

  methods: {
    ...mapActions(useTelemetryStore, ['applyFilters']),

    apply() {
      // A search still waiting must not open the list after this.
      this.$refs.search.close()
      this.draft.satelliteId = this.draft.satelliteId.trim()
      this.applyFilters(this.draft)
    },

    clear() {
      this.$refs.search.close()
      this.draft = { satelliteId: '', status: '' }
      this.applyFilters(this.draft)
    },
  },
}
</script>

<template>
  <form class="fields" aria-label="Filter entries" @submit.prevent="apply">
    <div class="field">
      <label for="filter-satellite-id">Satellite ID</label>
      <SatelliteSearch
        id="filter-satellite-id"
        ref="search"
        v-model="draft.satelliteId"
        @choose="apply"
      />
    </div>

    <div class="field">
      <label for="filter-status">Status</label>
      <select id="filter-status" v-model="draft.status">
        <option value="">All</option>
        <option value="healthy">healthy</option>
        <option value="warning">warning</option>
        <option value="critical">critical</option>
      </select>
    </div>

    <div class="actions">
      <button type="submit">Apply</button>
      <button type="button" @click="clear">Clear</button>
    </div>
  </form>
</template>
