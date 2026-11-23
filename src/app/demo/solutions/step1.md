# Démo 1: le piège du setTimeout

**Dire**: en zone, `setTimeout` déclenchait un rendu. Sans zone, plus rien: Angular ne sait pas que le champ a changé.

```ts
protected readonly barks = signal(0);

protected bark(): void {
  setTimeout(() => this.barks.update((n) => n + 1), 500);
}
```
Template: `{{ barks() }}`

**Piège à mentionner**: `markForCheck()` marche aussi, mais c'est un pansement. Le signal dit de quoi dépend l'écran.
