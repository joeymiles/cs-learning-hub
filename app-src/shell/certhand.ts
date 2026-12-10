/* Hands certificate text from one page to "Decode a certificate" without putting it in the address or in storage:
   it waits here, in memory, until that page opens and takes it. */
let waiting = "";
export function giveCert(text: string): void { waiting = text; }
export function takeCert(): string { const t = waiting; waiting = ""; return t; }
