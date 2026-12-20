export const preferences: Record<string, any> = (() => {
  try {
    const preferences = window.localStorage
    preferences.getItem('size')
    return preferences
  } catch {
    return {}
  }
})()
