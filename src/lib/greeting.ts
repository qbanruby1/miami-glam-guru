export function greeting(date = new Date()): string {
  const hour = date.getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

export function editorialDate(date = new Date()): { weekday: string; rest: string } {
  const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(date)
  const rest = new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric' }).format(date)
  return { weekday, rest }
}
