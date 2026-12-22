import { defineStore } from 'pinia'

import { createTelemetry, deleteTelemetry, fetchTelemetry } from '../api.js'

export const PAGE_SIZE = 20

// Numbers each list load. Not in state, because nothing on screen uses it.
let latestLoad = 0

// At least 1, so an empty list reads "Page 1 of 1".
function countPages(total) {
  return Math.max(1, Math.ceil(total / PAGE_SIZE))
}

export const useTelemetryStore = defineStore('telemetry', {
  state: () => ({
    items: [],
    total: 0,
    filters: { satelliteId: '', status: '' },
    // The page asked for, and the page that items came from. They differ
    // while a load is running.
    page: 1,
    shownPage: 1,
    sortBy: 'timestamp',
    order: 'desc',
    loading: false,
    loadError: null,
    addError: null,
    addNotice: null,
    deleteError: null,
  }),

  getters: {
    pageCount: (state) => countPages(state.total),
  },

  actions: {
    async loadEntries() {
      latestLoad += 1
      const thisLoad = latestLoad
      this.loading = true
      try {
        const response = await fetchTelemetry({
          ...this.filters,
          page: this.page,
          pageSize: PAGE_SIZE,
          sortBy: this.sortBy,
          order: this.order,
        })
        // A slow, older response must not overwrite a newer one.
        if (thisLoad !== latestLoad) return

        // Entries were deleted and this page no longer exists.
        const lastPage = countPages(response.total)
        if (this.page > lastPage) {
          this.page = lastPage
          return this.loadEntries()
        }

        this.items = response.items
        this.total = response.total
        this.shownPage = response.page
        // Cleared only here, so the message stays up during a retry.
        this.loadError = null
      } catch (error) {
        if (thisLoad !== latestLoad) return
        // Old rows may belong to another filter, page or sort.
        this.items = []
        this.total = 0
        this.loadError = error.message
      }
      this.loading = false
    },

    // Called whenever the user starts something new.
    clearActionErrors() {
      this.addError = null
      this.addNotice = null
      this.deleteError = null
    },

    retry() {
      this.clearActionErrors()
      return this.loadEntries()
    },

    applyFilters(filters) {
      this.clearActionErrors()
      // A copy, so later typing in the filter form doesn't change the store.
      this.filters = { ...filters }
      this.page = 1
      return this.loadEntries()
    },

    sort(column) {
      this.clearActionErrors()
      if (this.sortBy === column) {
        this.order = this.order === 'desc' ? 'asc' : 'desc'
      } else {
        this.sortBy = column
        this.order = 'desc'
      }
      this.page = 1
      return this.loadEntries()
    },

    goToPage(page) {
      this.clearActionErrors()
      this.page = page
      return this.loadEntries()
    },

    // Returns whether the entry was saved, so the form knows when to clear.
    async addEntry(entry) {
      this.clearActionErrors()
      try {
        await createTelemetry(entry)
      } catch (error) {
        this.addError = error.message
        return false
      }
      // A filter, the sorting or a later page could hide the new entry, so show
      // everything with the last added first. A failed reload still returns
      // true: it is saved.
      this.filters = { satelliteId: '', status: '' }
      this.sortBy = 'id'
      this.order = 'desc'
      this.page = 1
      await this.loadEntries()
      this.addNotice = `Added an entry for ${entry.satelliteId}.`
      return true
    },

    async deleteEntry(id) {
      this.clearActionErrors()
      try {
        await deleteTelemetry(id)
      } catch (error) {
        // 404 means someone else removed it, so the list is out of date.
        if (error.status !== 404) {
          this.deleteError = error.message
          return
        }
        this.deleteError = 'That entry was already deleted.'
      }
      await this.loadEntries()
    },
  },
})
