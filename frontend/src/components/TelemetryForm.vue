<script>
import { mapActions, mapState } from 'pinia'

import { useTelemetryStore } from '../stores/telemetry.js'

// What a datetime-local input produces; the seconds may be left off.
const DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/

const MAX_ID_LENGTH = 64

function emptyDraft() {
  return { satelliteId: '', timestamp: '', altitude: '', velocity: '', status: '' }
}

function isPositiveNumber(value) {
  return Number.isFinite(Number(value)) && Number(value) > 0
}

export default {
  data() {
    return {
      draft: emptyDraft(),
      errors: {},
      submitting: false,
    }
  },

  computed: {
    ...mapState(useTelemetryStore, ['addError', 'addNotice']),
  },

  // Editing a field removes its message; submitting checks everything again.
  watch: {
    'draft.satelliteId'() {
      delete this.errors.satelliteId
    },
    'draft.timestamp'() {
      delete this.errors.timestamp
    },
    'draft.altitude'() {
      delete this.errors.altitude
    },
    'draft.velocity'() {
      delete this.errors.velocity
    },
    'draft.status'() {
      delete this.errors.status
    },
  },

  methods: {
    ...mapActions(useTelemetryStore, ['addEntry', 'clearActionErrors']),

    // The same rules as the API, so mistakes show up next to their field.
    validate() {
      const errors = {}
      const satelliteId = this.draft.satelliteId.trim()
      if (!satelliteId) {
        errors.satelliteId = 'Enter a satellite ID.'
        // Spread counts characters as the API does; length counts an emoji as two.
      } else if ([...satelliteId].length > MAX_ID_LENGTH) {
        errors.satelliteId = `Satellite ID can be up to ${MAX_ID_LENGTH} characters.`
      }
      if (!DATE_TIME.test(this.draft.timestamp)) {
        errors.timestamp = 'Enter both a date and a time.'
      }
      if (!isPositiveNumber(this.draft.altitude)) {
        errors.altitude = 'Enter an altitude above 0.'
      }
      if (!isPositiveNumber(this.draft.velocity)) {
        errors.velocity = 'Enter a velocity above 0.'
      }
      if (!this.draft.status) {
        errors.status = 'Choose a health status.'
      }
      return errors
    },

    async submit() {
      if (this.submitting) return
      // Also clear them when validation stops us before addEntry.
      this.clearActionErrors()
      this.errors = this.validate()
      if (Object.keys(this.errors).length > 0) return

      this.submitting = true
      const saved = await this.addEntry({
        satelliteId: this.draft.satelliteId.trim(),
        // The input has no time zone. Appending "Z" reads it as UTC; going
        // through Date would read it as the browser's local time.
        timestamp: `${this.draft.timestamp}Z`,
        altitude: Number(this.draft.altitude),
        velocity: Number(this.draft.velocity),
        status: this.draft.status,
      })
      this.submitting = false

      // Keep what was typed if the save failed.
      if (saved) {
        this.draft = emptyDraft()
      }
    },
  },
}
</script>

<template>
  <!-- novalidate: we show our own messages instead of the browser's popups. -->
  <form class="fields" aria-label="Add entry" novalidate @submit.prevent="submit">
    <div class="field">
      <label for="satellite-id">Satellite ID</label>
      <input
        id="satellite-id"
        v-model="draft.satelliteId"
        type="text"
        :aria-invalid="Boolean(errors.satelliteId)"
        :aria-describedby="errors.satelliteId ? 'satellite-id-error' : null"
      />
      <span v-if="errors.satelliteId" id="satellite-id-error" class="error">
        {{ errors.satelliteId }}
      </span>
    </div>

    <div class="field">
      <label for="timestamp">Timestamp (UTC)</label>
      <input
        id="timestamp"
        v-model="draft.timestamp"
        type="datetime-local"
        step="1"
        :aria-invalid="Boolean(errors.timestamp)"
        :aria-describedby="errors.timestamp ? 'timestamp-error' : null"
      />
      <span v-if="errors.timestamp" id="timestamp-error" class="error">
        {{ errors.timestamp }}
      </span>
    </div>

    <div class="field">
      <label for="altitude">Altitude (km)</label>
      <input
        id="altitude"
        v-model="draft.altitude"
        type="number"
        step="any"
        :aria-invalid="Boolean(errors.altitude)"
        :aria-describedby="errors.altitude ? 'altitude-error' : null"
      />
      <span v-if="errors.altitude" id="altitude-error" class="error">
        {{ errors.altitude }}
      </span>
    </div>

    <div class="field">
      <label for="velocity">Velocity (km/s)</label>
      <input
        id="velocity"
        v-model="draft.velocity"
        type="number"
        step="any"
        :aria-invalid="Boolean(errors.velocity)"
        :aria-describedby="errors.velocity ? 'velocity-error' : null"
      />
      <span v-if="errors.velocity" id="velocity-error" class="error">
        {{ errors.velocity }}
      </span>
    </div>

    <div class="field">
      <label for="status">Health Status</label>
      <select
        id="status"
        v-model="draft.status"
        :aria-invalid="Boolean(errors.status)"
        :aria-describedby="errors.status ? 'status-error' : null"
      >
        <option value="" disabled>Choose a status</option>
        <option value="healthy">healthy</option>
        <option value="warning">warning</option>
        <option value="critical">critical</option>
      </select>
      <span v-if="errors.status" id="status-error" class="error">{{ errors.status }}</span>
    </div>

    <p v-if="addError" class="error form-error" role="alert">{{ addError }}</p>

    <div class="actions">
      <button type="submit" :disabled="submitting">Add entry</button>
    </div>
    <!-- Always present, so screen readers announce the text when it appears. -->
    <p class="notice" role="status">{{ addNotice }}</p>
  </form>
</template>
