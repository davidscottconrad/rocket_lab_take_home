<script>
import { mapActions, mapState } from 'pinia'

import { useTelemetryStore } from '../stores/telemetry.js'

export default {
  computed: {
    ...mapState(useTelemetryStore, ['page', 'pageCount']),
  },

  methods: {
    ...mapActions(useTelemetryStore, ['goToPage']),
  },
}
</script>

<template>
  <nav class="pagination" aria-label="Pagination">
    <button type="button" :disabled="page <= 1" @click="goToPage(page - 1)">Previous</button>
    <span>Page {{ page }} of {{ pageCount }}</span>
    <button type="button" :disabled="page >= pageCount" @click="goToPage(page + 1)">Next</button>
  </nav>
</template>
