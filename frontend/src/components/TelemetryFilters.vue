<script>
import { mapActions } from 'pinia'

import { useTelemetryStore } from '../stores/telemetry.js'

export default {
  data() {
    // What is typed here reaches the store only on Apply.
    return {
      draft: { satelliteId: '', status: '' },
    }
  },

  methods: {
    ...mapActions(useTelemetryStore, ['applyFilters']),

    apply() {
      this.draft.satelliteId = this.draft.satelliteId.trim()
      this.applyFilters(this.draft)
    },

    clear() {
      this.draft = { satelliteId: '', status: '' }
      this.applyFilters(this.draft)
    },
  },
}
</script>

<template>
  <form class="fields" aria-label="Filter entries" @submit.prevent="apply">
    <div class="field">
      <label for="filter-satellite-id">Satellite ID (exact match)</label>
      <input id="filter-satellite-id" v-model="draft.satelliteId" type="text" />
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
