export async function run(shell, input) {
    const text = input?.text ?? 'AA';
    const id = await shell.invoke('charset/encode', { text });
    return { text, id };
}
