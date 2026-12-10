/** Pregunta en la terminal sin mostrar lo que se escribe o se pega. */
export function askHidden(question: string): Promise<string> {
  const { stdin, stdout } = process;
  if (!stdin.isTTY) return Promise.reject(new Error("Ejecuta este comando en una terminal."));
  stdout.write(question);
  stdin.setRawMode(true);
  stdin.setEncoding("utf8");
  stdin.resume();

  return new Promise((resolve) => {
    let value = "";
    const finish = () => {
      stdin.off("data", onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write("\n");
    };
    const onData = (chunk: string) => {
      // Algunas terminales rodean lo pegado con estas marcas.
      for (const char of chunk.replaceAll("\u001b[200~", "").replaceAll("\u001b[201~", "")) {
        if (char === "\r" || char === "\n") {
          finish();
          return resolve(value.trim());
        }
        if (char === "\u0003") {
          finish();
          process.exit(130); // Ctrl+C
        }
        if (char === "\u007f" || char === "\b") value = value.slice(0, -1);
        else if (char >= " ") value += char;
      }
    };
    stdin.on("data", onData);
  });
}
