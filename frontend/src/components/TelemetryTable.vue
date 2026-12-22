<script>
import { mapActions, mapState } from 'pinia'

import { useTelemetryStore } from '../stores/telemetry.js'

// The columns the API can sort by.
const SORT_COLUMNS = [
  { key: 'timestamp', label: 'Timestamp (UTC)' },
  { key: 'altitude', label: 'Altitude (km)' },
  { key: 'velocity', label: 'Velocity (km/s)' },
]

export default {
  data() {
    return { sortColumns: SORT_COLUMNS }
  },

  computed: {
    ...mapState(useTelemetryStore, ['items', 'loading', 'sortBy', 'order']),
  },

  methods: {
    ...mapActions(useTelemetryStore, ['deleteEntry', 'sort']),

    // null leaves the attribute off the columns that aren't sorted.
    ariaSort(column) {
      if (this.sortBy !== column) return null
      return this.order === 'asc' ? 'ascending' : 'descending'
    },

    arrow(column) {
      if (this.sortBy !== column) return ''
      return this.order === 'asc' ? '▲' : '▼'
    },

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
  <div class="table-area" :class="{ 'is-loading': loading }">
    <!-- Focusable, so keyboard users can scroll a wide table. -->
    <div
      class="table-scroll"
      role="region"
      aria-label="Telemetry entries"
      :aria-busy="loading"
      tabindex="0"
    >
      <table>
        <thead>
          <tr>
            <th scope="col">Satellite ID</th>
            <th
              v-for="column in sortColumns"
              :key="column.key"
              scope="col"
              :aria-sort="ariaSort(column.key)"
            >
              <button type="button" class="sort-button" @click="sort(column.key)">
                {{ column.label }}
                <span class="sort-arrow" aria-hidden="true">{{ arrow(column.key) }}</span>
              </button>
            </th>
            <th scope="col">Health Status</th>
            <th scope="col">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="items.length === 0 && !loading">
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

    <!-- Outside the scrolling box, so it stays centred. CSS delays it. -->
    <div v-if="loading" class="loading-overlay">
      <span class="spinner" aria-hidden="true"></span>
      <span class="loading-label">Loading</span>
    </div>
  </div>
</template>
