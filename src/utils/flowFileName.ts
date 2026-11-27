/** Имя JSON-файла, безопасное для подстановки в CLI-команду без кавычек. */
export function getFlowFileName(name: string): string {
    return `${(name || 'flow').replace(/[^a-zA-Z0-9_-]+/g, '_')}.json`;
}
