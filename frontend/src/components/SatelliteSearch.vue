<script>
import { searchSatellites } from '../api.js'

const PAUSE_MS = 200

export default {
  props: {
    id: { type: String, required: true },
    modelValue: { type: String, required: true },
  },

  emits: ['update:modelValue', 'choose'],

  data() {
    // open means a search has answered, even if it found nothing.
    return { open: false, options: [], active: -1 }
  },

  created() {
    // Not in data(), because nothing on screen uses them.
    this.timer = null
    this.latestSearch = 0
  },

  beforeUnmount() {
    this.close()
  },

  methods: {
    type(value) {
      this.$emit('update:modelValue', value)
      if (!value.trim()) {
        this.close()
        return
      }
      this.cancel()
      // Enter must not choose from the list for the old text.
      this.active = -1
      this.timer = setTimeout(this.search, PAUSE_MS)
    },

    // Stops a waiting search, and makes a running one ignore its answer.
    cancel() {
      clearTimeout(this.timer)
      this.latestSearch += 1
    },

    close() {
      this.cancel()
      this.open = false
      this.options = []
      this.active = -1
    },

    async search() {
      this.cancel()
      const thisSearch = this.latestSearch
      try {
        const options = await searchSatellites(this.modelValue.trim())
        if (thisSearch !== this.latestSearch) return
        this.options = options
        this.active = -1
        this.open = true
      } catch {
        // No message: suggestions are only a help, and typing plus Apply still work.
        if (thisSearch === this.latestSearch) this.close()
      }
    },

    // step is 1 for down and -1 for up.
    move(step) {
      const count = this.options.length
      if (count === 0) return
      // From "none", up goes to the last option.
      const from = this.active === -1 && step === -1 ? 0 : this.active
      this.active = (from + step + count) % count
      // After the DOM update, so the highlight is where we scroll to.
      this.$nextTick(() => {
        this.$refs.list.children[this.active]?.scrollIntoView({ block: 'nearest' })
      })
    },

    down() {
      if (this.open) this.move(1)
      else this.search()
    },

    enter(event) {
      // With no active option, Enter submits the form as usual.
      if (this.active === -1) return
      event.preventDefault()
      this.choose(this.options[this.active])
    },

    choose(satelliteId) {
      this.close()
      this.$emit('update:modelValue', satelliteId)
      this.$emit('choose')
    },
  },
}
</script>

<template>
  <div class="combobox">
    <input
      :id="id"
      :value="modelValue"
      type="text"
      role="combobox"
      aria-autocomplete="list"
      :aria-expanded="options.length > 0"
      :aria-controls="`${id}-list`"
      :aria-activedescendant="active === -1 ? null : `${id}-option-${active}`"
      autocomplete="off"
      placeholder="Type to search"
      @input="type($event.target.value)"
      @click="open || search()"
      @keydown.down.prevent="down"
      @keydown.up.prevent="move(-1)"
      @keydown.enter="enter"
      @keydown.esc="close"
      @blur="close"
    />
    <!-- mousedown.prevent keeps focus in the input, so blur can't close the list
         before the click arrives. -->
    <ul
      v-show="options.length > 0"
      :id="`${id}-list`"
      ref="list"
      class="suggestions"
      role="listbox"
      aria-label="Satellite IDs"
      @mousedown.prevent
    >
      <li
        v-for="(satelliteId, index) in options"
        :id="`${id}-option-${index}`"
        :key="satelliteId"
        role="option"
        :aria-selected="index === active"
        @click="choose(satelliteId)"
      >
        {{ satelliteId }}
      </li>
    </ul>
    <!-- Always present, so screen readers announce the text when it appears. -->
    <div role="status">
      <p v-if="open && options.length === 0" class="suggestions no-matches">
        No matching satellite IDs
      </p>
    </div>
  </div>
</template>
