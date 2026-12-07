export class TypingSession {
  constructor() {
    this.reset();
  }

  reset() {
    this.value = '';
    this.expectedText = '';
    this.correctAttempts = 0;
    this.incorrectAttempts = 0;
    this.totalAttempts = 0;
  }

  update(nextValue, expectedText) {
    const previousValue = this.value;
    const next = String(nextValue || '');
    this.expectedText = String(expectedText || '');
    let prefixLength = 0;

    while (
      prefixLength < previousValue.length &&
      prefixLength < next.length &&
      previousValue[prefixLength] === next[prefixLength]
    ) {
      prefixLength++;
    }

    let suffixLength = 0;
    while (
      suffixLength < previousValue.length - prefixLength &&
      suffixLength < next.length - prefixLength &&
      previousValue[previousValue.length - 1 - suffixLength] ===
        next[next.length - 1 - suffixLength]
    ) {
      suffixLength++;
    }

    const insertedText = next.slice(
      prefixLength,
      next.length - suffixLength
    );

    // Accuracy continues to use the original keystroke-attempt calculation.
    // Backspacing does not erase earlier attempts or create new attempts.
    for (let i = 0; i < insertedText.length; i++) {
      this.totalAttempts++;
      if (insertedText[i] === this.expectedText[prefixLength + i]) {
        this.correctAttempts++;
      } else {
        this.incorrectAttempts++;
      }
    }

    this.value = next;
    return this.getCounts();
  }

  restore(value = '', totalAttempts = 0, accuracy = 100, expectedText = '') {
    this.value = String(value || '');
    this.expectedText = String(expectedText || '');
    this.totalAttempts = Math.max(0, Number(totalAttempts) || 0);
    const safeAccuracy = Math.max(0, Math.min(100, Number(accuracy) || 0));
    this.correctAttempts = Math.min(
      this.totalAttempts,
      Math.round(this.totalAttempts * safeAccuracy / 100)
    );
    this.incorrectAttempts = this.totalAttempts - this.correctAttempts;
  }

  getCounts() {
    // Correct characters reflect the final text currently entered. A character
    // first mistyped and then fixed with Backspace counts as correct here.
    let correct = 0;
    const visibleLength = Math.min(this.value.length, this.expectedText.length);

    for (let i = 0; i < visibleLength; i++) {
      if (this.value[i] === this.expectedText[i]) correct++;
    }

    // Keep the original accuracy formula unchanged: it measures all typing
    // attempts, including mistakes that were later corrected.
    const accuracy = this.totalAttempts > 0
      ? (this.correctAttempts / this.totalAttempts) * 100
      : 100;

    return {
      correct,
      // Characters are the length of the text currently entered. Backspaced
      // characters are removed from this count.
      characters: this.value.length,
      // Keep total typing attempts separate for the existing accuracy and WPM calculations.
      typed: this.totalAttempts,
      incorrect: this.incorrectAttempts,
      accuracy: Math.max(0, Math.min(100, accuracy))
    };
  }

  getStats(elapsedSeconds) {
    const counts = this.getCounts();
    const minutes = Math.max(0, Number(elapsedSeconds) || 0) / 60;
    const rawWpm = minutes > 0
      ? (counts.typed / 5) / minutes
      : 0;
    const netWpm = rawWpm * (counts.accuracy / 100);

    return {
      ...counts,
      rawWpm: Math.round(rawWpm),
      netWpm: Math.round(netWpm),
      wpm: Math.round(netWpm)
    };
  }
}
