<script>
import { mapActions, mapState } from 'pinia'

import { useTelemetryStore } from '../stores/telemetry.js'

export default {
  computed: {
    ...mapState(useTelemetryStore, ['items']),
  },

  methods: {
    ...mapActions(useTelemetryStore, ['deleteEntry']),

    // toISOString is always UTC, whatever the browser's time zone is.
    formatTime(timestamp) {
      return new Date(timestamp).toISOString().slice(0, 19).replace('T', ' ')
    },

    describe(entry) {
      return `entry for ${entry.satelliteId} at ${this.formatTime(entry.timestamp)} UTC`
    },

    confirmDelete(entry) {
      if (window.confirm(`Delete the ${this.describe(entry)}? This cannot be undone.`)) {
        this.deleteEntry(entry.id)
      }
    },
  },
}
</script>

<template>
  <!-- Focusable, so keyboard users can scroll a wide table. -->
  <div class="table-scroll" role="region" aria-label="Telemetry entries" tabindex="0">
    <table>
      <thead>
        <tr>
          <th scope="col">Satellite ID</th>
          <th scope="col">Timestamp (UTC)</th>
          <th scope="col">Altitude (km)</th>
          <th scope="col">Velocity (km/s)</th>
          <th scope="col">Health Status</th>
          <th scope="col">Actions</th>
        </tr>
      </thead>
      <tbody>
        <tr v-if="items.length === 0">
          <td colspan="6">No entries.</td>
        </tr>
        <tr v-for="entry in items" :key="entry.id">
          <td>{{ entry.satelliteId }}</td>
          <td>{{ formatTime(entry.timestamp) }}</td>
          <td>{{ entry.altitude }}</td>
          <td>{{ entry.velocity }}</td>
          <td>
            <span class="status" :class="`status-${entry.status}`">{{ entry.status }}</span>
          </td>
          <td>
            <button
              type="button"
              :aria-label="`Delete ${describe(entry)}`"
              @click="confirmDelete(entry)"
            >
              Delete
            </button>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
