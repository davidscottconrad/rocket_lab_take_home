<script>
// Built on the native <dialog>: showModal() blocks the page behind, keeps focus
// inside and handles Escape, so none of that is written by hand.
export default {
  props: {
    title: { type: String, required: true },
    message: { type: String, required: true },
    confirmLabel: { type: String, required: true },
  },

  emits: ['confirm', 'cancel'],

  mounted() {
    this.$refs.dialog.showModal()
  },

  methods: {
    // close() puts focus back on the button that opened the dialog.
    finish(event) {
      this.$refs.dialog.close()
      this.$emit(event)
    },
  },
}
</script>

<template>
  <!-- A click whose target is the dialog itself landed on the backdrop. -->
  <dialog
    ref="dialog"
    class="dialog"
    aria-labelledby="dialog-title"
    aria-describedby="dialog-message"
    @cancel.prevent="finish('cancel')"
    @click.self="finish('cancel')"
  >
    <div class="dialog-body">
      <h2 id="dialog-title">{{ title }}</h2>
      <p id="dialog-message">{{ message }}</p>
      <!-- Cancel comes first, so it has focus and Enter doesn't delete. -->
      <div class="dialog-actions">
        <button type="button" autofocus @click="finish('cancel')">Cancel</button>
        <button type="button" class="danger" @click="finish('confirm')">
          {{ confirmLabel }}
        </button>
      </div>
    </div>
  </dialog>
</template>
