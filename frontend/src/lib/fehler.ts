/** The message the server gave for a failed request, otherwise the fallback */
export function fehlertext(err: unknown, fallback: string): string {
    const detail = (err as {response?: {data?: {error?: {message?: string}}}})
        ?.response?.data?.error?.message;
    return detail || fallback;
}
