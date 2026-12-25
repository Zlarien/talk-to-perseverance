// Micro vers PCM 16 bits à 16 kHz, par paquets de 40 ms (le format attendu par Gemini Live).
registerProcessor(
  'micro',
  class extends AudioWorkletProcessor {
    pas = sampleRate / 16000;
    reste = 0;
    somme = 0;
    compte = 0;
    paquet = new Int16Array(640);
    rang = 0;

    process([[canal]]) {
      if (!canal) return true;
      for (const x of canal) {
        this.somme += x;
        this.compte++;
        if (++this.reste < this.pas) continue;
        // La moyenne des échantillons sautés suffit à éviter le repliement pour une voix.
        this.paquet[this.rang++] = Math.max(-1, Math.min(1, this.somme / this.compte)) * 32767;
        this.reste -= this.pas;
        this.somme = this.compte = 0;
        if (this.rang === this.paquet.length) {
          this.port.postMessage(this.paquet.slice());
          this.rang = 0;
        }
      }
      return true;
    }
  },
);
