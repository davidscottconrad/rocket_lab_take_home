import { defineStore } from 'pinia'

import { createTelemetry, deleteTelemetry, fetchTelemetry } from '../api.js'

// Numbers each list load. Not in state, because nothing on screen uses it.
let latestLoad = 0

export const useTelemetryStore = defineStore('telemetry', {
  state: () => ({
    items: [],
    total: 0,
    filters: { satelliteId: '', status: '' },
    error: null,
  }),

  actions: {
    async loadEntries() {
      latestLoad += 1
      const thisLoad = latestLoad
      this.error = null
      try {
        const page = await fetchTelemetry(this.filters)
        // A slow, older response must not overwrite a newer one.
        if (thisLoad !== latestLoad) return
        this.items = page.items
        this.total = page.total
      } catch (error) {
        if (thisLoad !== latestLoad) return
        this.error = error.message
      }
    },

    applyFilters(filters) {
      // A copy, so later typing in the filter form doesn't change the store.
      this.filters = { ...filters }
      return this.loadEntries()
    },

    // Returns whether the entry was saved, so the form knows when to clear.
    async addEntry(entry) {
      this.error = null
      try {
        await createTelemetry(entry)
      } catch (error) {
        this.error = error.message
        return false
      }
      // Reload so that the order, filters and total stay right. A failed
      // reload still returns true: the entry is saved.
      await this.loadEntries()
      return true
    },

    async deleteEntry(id) {
      this.error = null
      try {
        await deleteTelemetry(id)
      } catch (error) {
        this.error = error.message
        return
      }
      await this.loadEntries()
    },
  },
})
