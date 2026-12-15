// Church Presenter sends no usage statistics anywhere.
// These stay as empty functions so the places that call them don't need to change.

export function startTracking() {}

export function trackScriptureUsage(_translationName: string, _apiId: string | null, _verseRef: string) {}
